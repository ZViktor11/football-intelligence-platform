import { colors } from './src/theme';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { API_URL } from './src/config';
import { EntityImage } from './src/EntityImage';
import { authenticatedFetch, SessionExpiredError } from './src/apiClient';
import { deleteMatchEvent } from './src/matchEvents';
import { RecordGoal } from './src/RecordGoal';
import { RecordCard } from './src/RecordCard';
import { RecordSubstitution } from './src/RecordSubstitution';
import MatchSquadEditor from './src/MatchSquadEditor';
import { FavoriteStar, FavoritesPanel, type FavoritesState, type Kind } from './src/FavoritesPanel';
import { useSession } from './src/sessionContext';
import { MatchStatistics, type Statistics } from './src/MatchStatistics';

type MatchStatus =
  | 'SCHEDULED'
  | 'PRE_MATCH'
  | 'LIVE'
  | 'HALF_TIME'
  | 'FINISHED';

type Player = {
  id: number;
  firstName: string;
  lastName: string;
  teamId?: number | null;
};

type MatchEvent = {
  isSecondYellow?: boolean;
  id: number;
  type: 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | 'SUBSTITUTION';
  minute: number | null;
  teamId: number | null;
  player: Player | null;
  playerId: number | null;
  assistPlayerId?: number | null;
  playerOutId: number | null;
  playerInId: number | null;
  isOwnGoal: boolean;
};

type SquadEntry = {
  playerId: number;
  teamId: number;
  role: 'STARTER' | 'SUBSTITUTE';
  player?: Player;
};

type Match = {
  statistics?: Statistics;
  id: number;
  events?: MatchEvent[];
  date: string;
  status: MatchStatus;
  matchMinute?: number | null;
  secondHalfStartedAt?: string | null;
  homeScore: number;
  awayScore: number;
  homeTeam: { id: number; name: string };
  awayTeam: { id: number; name: string };
  season?: {
    id: number;
    name: string;
    competition?: { id: number; name: string };
  };
};

function statusLabel(status: MatchStatus): string {
  switch (status) {
    case 'LIVE':
      return 'LIVE';
    case 'HALF_TIME':
      return 'HALF-TIME';
    case 'FINISHED':
      return 'FULL-TIME';
    case 'PRE_MATCH':
      return 'PRE-MATCH';
    default:
      return 'UPCOMING';
  }
}

function MatchCard({ match }: { match: Match }) {
  const active = match.status === 'LIVE' || match.status === 'HALF_TIME';

  const showScore = active || match.status === 'FINISHED';

  const competition = match.season?.competition?.name ?? 'Football';

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.competition}>{competition}</Text>
        <Text style={[styles.status, active && styles.liveStatus]}>
          {statusLabel(match.status)}
        </Text>
      </View>

      <View style={styles.scoreRow}>
        <View style={styles.teams}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <EntityImage kind="team" id={match.homeTeam.id} name={match.homeTeam.name} size={28} />
            <Text style={styles.teamName}>{match.homeTeam.name}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <EntityImage kind="team" id={match.awayTeam.id} name={match.awayTeam.name} size={28} />
            <Text style={styles.teamName}>{match.awayTeam.name}</Text>
          </View>
        </View>

        <View style={styles.scores}>
          <Text style={styles.score}>
            {showScore ? match.homeScore : '–'}
          </Text>
          <Text style={styles.score}>
            {showScore ? match.awayScore : '–'}
          </Text>
        </View>
      </View>

      <Text style={styles.date}>
        {new Date(match.date).toLocaleString()}
      </Text>
    </View>
  );
}

export function MatchDetail({
  matchId,
  onBack,
  token,
  favorites,
  onSessionExpired,
}: {
  matchId: number;
  onBack: () => void;
  token: string | null;
  favorites: FavoritesState | null;
  onSessionExpired: () => void;
}) {
  const [match, setMatch] = useState<Match | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [squad, setSquad] = useState<SquadEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusUpdating, setStatusUpdating] = useState(false);
  const [deletingEventId, setDeletingEventId] = useState<number | null>(null);
  const [canAdministerMatch, setCanAdministerMatch] = useState(false);
  const adminToken = canAdministerMatch ? token : null;
  const [activeTab, setActiveTab] = useState<'overview' | 'statistics' | 'events' | 'lineups'>('statistics');

  useEffect(() => {
    let active = true;
    setCanAdministerMatch(false);
    if (!token) return () => { active = false; };

    void (async () => {
      try {
        const response = await authenticatedFetch(`${API_URL}/auth/admin-context`, token);
        if (!response.ok) return;
        const context: { matchIds?: number[] } = await response.json();
        if (active) {
          setCanAdministerMatch(Array.isArray(context.matchIds) && context.matchIds.includes(matchId));
        }
      } catch (err) {
        if (active && err instanceof SessionExpiredError) onSessionExpired();
      }
    })();

    return () => { active = false; };
  }, [matchId, token, onSessionExpired]);

  const nextStatus: MatchStatus | null = !match
    ? null
    : match.status === 'SCHEDULED'
      ? 'PRE_MATCH'
      : match.status === 'PRE_MATCH'
        ? 'LIVE'
        : match.status === 'HALF_TIME'
          ? 'LIVE'
          : match.status === 'LIVE'
            ? match.secondHalfStartedAt
              ? 'FINISHED'
              : 'HALF_TIME'
            : null;

  async function changeMatchStatus(status: MatchStatus) {
    if (!match || !adminToken || statusUpdating) return;

    setStatusUpdating(true);

    try {
      const response = await authenticatedFetch(
        `${API_URL}/matches/${match.id}/status`,
        adminToken,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status }),
        },
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      await loadMatch();
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        onSessionExpired();
        return;
      }

      Alert.alert(
        'Status update failed',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setStatusUpdating(false);
    }
  }


  const loadMatch = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/matches/${matchId}`);

      if (!response.ok) {
        throw new Error(`API returned HTTP ${response.status}`);
      }

      const data: Match = await response.json();
      setMatch(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load match',
      );
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadMatch();

    const interval = setInterval(() => {
      void loadMatch();
    }, 15000);

    return () => clearInterval(interval);
  }, [loadMatch]);

  const loadSquad = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/match-squads/match/${matchId}`);

      if (!response.ok) {
        throw new Error(`Squad API returned HTTP ${response.status}`);
      }

      const data: SquadEntry[] = await response.json();
      setSquad(data);
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        onSessionExpired();
        return;
      }

      setSquad([]);
      setError(
        err instanceof Error ? err.message : 'Could not load match squad',
      );
    }
  }, [matchId, onSessionExpired]);

  useEffect(() => {
    void loadSquad();
    const interval = setInterval(() => void loadSquad(), 15000);
    return () => clearInterval(interval);
  }, [loadSquad, match?.status]);

  useEffect(() => {
    let active = true;

    async function loadPlayers() {
      try {
        const response = await fetch(`${API_URL}/players`);
        if (!response.ok) return;

        const data: unknown = await response.json();
        if (!active) return;

        if (Array.isArray(data)) {
          setPlayers(data as Player[]);
        } else if (
          data !== null &&
          typeof data === 'object' &&
          'value' in data &&
          Array.isArray(data.value)
        ) {
          setPlayers(data.value as Player[]);
        }
      } catch {
        // Match details remain usable without player lookup.
      }
    }

    void loadPlayers();

    return () => {
      active = false;
    };
  }, []);

  async function removeEvent(eventId: number) {
    if (!adminToken || deletingEventId !== null) return;

    setDeletingEventId(eventId);

    try {
      await deleteMatchEvent(adminToken, eventId);
      await loadMatch();
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        onSessionExpired();
        return;
      }

      Alert.alert(
        'Could not delete event',
        err instanceof Error ? err.message : 'Unknown error',
      );
    } finally {
      setDeletingEventId(null);
    }
  }

  function confirmDeleteEvent(event: MatchEvent) {
    if (!adminToken || deletingEventId !== null) return;

    Alert.alert(
      'Delete match event?',
      `Delete ${eventLabel(event)} at minute ${event.minute ?? '?'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void removeEvent(event.id);
          },
        },
      ],
    );
  }

  function eventLabel(event: MatchEvent): string {
    const playerName = event.player
      ? `${event.player.firstName} ${event.player.lastName}`
      : 'Unknown player';

    switch (event.type) {
      case 'GOAL':
        return `${event.isOwnGoal ? 'Own goal' : 'Goal'} - ${playerName}`;
      case 'YELLOW_CARD':
        return `${event.isSecondYellow ? 'Second yellow - sent off' : 'Yellow card'} - ${playerName}`;
      case 'RED_CARD':
        return `Red card - ${playerName}`;
      case 'SUBSTITUTION': {
        const playerOut = players.find(
          (player) => player.id === event.playerOutId,
        );
        const playerIn = players.find(
          (player) => player.id === event.playerInId,
        );

        const outName = playerOut
          ? `${playerOut.firstName} ${playerOut.lastName}`
          : `Player ${event.playerOutId ?? '?'}`;

        const inName = playerIn
          ? `${playerIn.firstName} ${playerIn.lastName}`
          : `Player ${event.playerInId ?? '?'}`;

        return `Substitution - ${outName} → ${inName}`;
      }
    }
  }

  function openCompetition(match: Match) {
    const competitionId = match.season?.competition?.id;
    if (competitionId == null) return;
    router.push({
      pathname: '/details/[kind]/[id]',
      params: { kind: 'competition', id: String(competitionId), ...(match.season?.id != null ? { seasonId: String(match.season.id) } : {}) },
    });
  }

  function openStandings(match: Match) {
    if (match.season?.id == null) return;
    router.push({
      pathname: '/standings/[id]',
      params: {
        id: String(match.season.id),
        season: match.season.name,
        competition: match.season.competition?.name ?? 'Competition',
        ...(match.season.competition?.id != null ? { competitionId: String(match.season.competition.id) } : {}),
      },
    });
  }

  function playerLink(id: number | null | undefined, fallback = 'Unknown player') {
    const player = players.find(p => p.id === id);
    const name = player ? `${player.firstName} ${player.lastName}` : fallback;
    return id != null ? <Text accessibilityRole="link" style={styles.detailLink} onPress={() => openDetail('player', id)}>{name}</Text> : <Text>{name}</Text>;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      {loading && !match ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={activeTab === 'events' ? [...(match?.events ?? [])].sort(
            (a, b) => (a.minute ?? 0) - (b.minute ?? 0),
          ) : []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshing={false}
          onRefresh={() => void loadMatch()}
          ListHeaderComponent={
            <>
              <View style={styles.matchDetailHeader}>
                <View style={styles.matchDetailHeaderRow}>
                  <Pressable onPress={onBack} accessibilityRole="button" style={styles.matchDetailBack}>
                    <Text style={styles.backButton}>← Back to matches</Text>
                  </Pressable>
                  {favorites && <FavoriteStar state={favorites} kind="match" id={matchId} />}
                </View>
                <Text style={styles.matchDetailTitle}>Match details</Text>
              </View>
              {error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                  <Pressable
                    onPress={() => void loadMatch()}
                    accessibilityRole="button"
                    style={styles.retryButton}
                  >
                    <Text style={styles.retryButtonText}>Retry</Text>
                  </Pressable>
                </View>
              )}

              {match && (
                <View style={styles.matchScoreCard}>
                  <View style={styles.matchScoreHeader}>
                    {match.season?.competition?.id != null ? (
                      <Pressable onPress={() => openCompetition(match)} accessibilityRole="link"
                        accessibilityLabel={`Open ${match.season.competition.name} competition`} style={styles.competitionLink}>
                        <Text style={styles.scoreCompetition} numberOfLines={1}>{match.season.competition.name}</Text>
                        <Text style={styles.competitionLinkArrow} accessibilityElementsHidden>›</Text>
                      </Pressable>
                    ) : <Text style={styles.scoreCompetition}>Football</Text>}
                    <View style={[styles.statusChip, ['LIVE', 'HALF_TIME'].includes(match.status) && styles.liveChip]}>
                      <Text style={styles.statusChipText}>{statusLabel(match.status)}{match.matchMinute != null && match.status === 'LIVE' ? ` · ${match.matchMinute}'` : ''}</Text>
                    </View>
                  </View>
                  <View style={styles.matchQuickLinks}>
                    <Pressable onPress={() => openCompetition(match)}
                      disabled={match.season?.competition?.id == null} accessibilityRole="button"
                      accessibilityLabel="Open competition" style={[styles.matchQuickLink, match.season?.competition?.id == null && styles.quickLinkDisabled]}>
                      <Text style={styles.matchQuickLinkText}>Competition ›</Text>
                    </Pressable>
                    <Pressable onPress={() => openStandings(match)}
                      disabled={match.season?.id == null} accessibilityRole="button"
                      accessibilityLabel="View league standings" style={[styles.matchQuickLink, styles.matchQuickLinkEmphasis, match.season?.id == null && styles.quickLinkDisabled]}>
                      <Text style={styles.matchQuickLinkText}>League table ›</Text>
                    </Pressable>
                  </View>
                  <View style={styles.scoreBoard}>
                    <Pressable onPress={() => openDetail('team', match.homeTeam.id)} accessibilityRole="link" style={styles.scoreSide}>
                      <EntityImage kind="team" id={match.homeTeam.id} name={match.homeTeam.name} size={48} />
                      <Text style={styles.scoreTeam} numberOfLines={3}>{match.homeTeam.name}</Text>
                    </Pressable>
                    <View style={styles.scoreCentre}>
                      <Text style={styles.scoreBig}>{['SCHEDULED', 'PRE_MATCH'].includes(match.status) ? '– : –' : `${match.homeScore} : ${match.awayScore}`}</Text>
                      <Text style={styles.scoreDate}>{new Date(match.date).toLocaleDateString()}</Text>
                    </View>
                    <Pressable onPress={() => openDetail('team', match.awayTeam.id)} accessibilityRole="link" style={styles.scoreSide}>
                      <EntityImage kind="team" id={match.awayTeam.id} name={match.awayTeam.name} size={48} />
                      <Text style={styles.scoreTeam} numberOfLines={3}>{match.awayTeam.name}</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {match && <View style={styles.matchTabs} accessibilityRole="tablist">
                {(['overview', 'statistics', 'events', 'lineups'] as const).map(tab => (
                  <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: activeTab === tab }}
                    onPress={() => setActiveTab(tab)} style={[styles.matchTab, activeTab === tab && styles.matchTabActive]}>
                    <Text style={[styles.matchTabIcon, activeTab === tab && styles.matchTabIconActive]}>
                      {tab === 'overview' ? '◉' : tab === 'statistics' ? '▥' : tab === 'events' ? '◷' : '♙'}
                    </Text>
                    <Text style={[styles.matchTabText, activeTab === tab && styles.matchTabTextActive]}>
                      {tab === 'overview' ? 'Overview' : tab === 'statistics' ? 'Statistics' : tab === 'events' ? 'Events' : 'Line-ups'}
                    </Text>
                  </Pressable>
                ))}
              </View>}

              {match && activeTab === 'overview' && <>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Match information</Text>
                  <View style={styles.infoRow}><Text style={styles.infoLabel}>Competition</Text>
                    <Pressable disabled={match.season?.competition?.id == null} onPress={() => openCompetition(match)}
                      accessibilityRole="link" style={styles.infoValuePressable}>
                      <Text style={styles.infoValueLink}>{match.season?.competition?.name ?? 'Football'} ›</Text>
                    </Pressable></View>
                  <Pressable disabled={match.season?.id == null} onPress={() => openStandings(match)}
                    accessibilityRole="button" style={styles.overviewStandingsLink}>
                    <Text style={styles.matchQuickLinkText}>View full standings ›</Text>
                  </Pressable>
                  <View style={styles.infoRow}><Text style={styles.infoLabel}>Season</Text>
                    <Text style={styles.infoValue}>{match.season?.name ?? 'Not specified'}</Text></View>
                  <View style={styles.infoRow}><Text style={styles.infoLabel}>Date</Text>
                    <Text style={styles.infoValue}>{new Date(match.date).toLocaleString()}</Text></View>
                  <View style={styles.infoRow}><Text style={styles.infoLabel}>Status</Text>
                    <Text style={styles.infoValue}>{statusLabel(match.status)}</Text></View>
                  <View style={styles.infoRow}><Text style={styles.infoLabel}>Events</Text>
                    <Text style={styles.infoValue}>{match.events?.length ?? 0}</Text></View>
                </View>
                {adminToken && <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Match administration</Text>
                  {match &&
                adminToken &&
                match.status === 'PRE_MATCH' && (
                  <MatchSquadEditor
                    matchId={match.id}
                    homeTeamId={match.homeTeam.id}
                    awayTeamId={match.awayTeam.id}
                    token={adminToken}
                    onChanged={async () => { await loadMatch(); await loadSquad(); }}
                    onSessionExpired={onSessionExpired}
                  />
                )}
              {match && adminToken && nextStatus && (
                <Pressable
                  disabled={statusUpdating}
                  onPress={() =>
                    Alert.alert(
                      'Change match status',
                      `Change status to ${statusLabel(nextStatus)}?`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Confirm',
                          onPress: () => void changeMatchStatus(nextStatus),
                        },
                      ],
                    )
                  }
                  style={{
                    backgroundColor: colors.greenDeep,
                    padding: 14,
                    borderRadius: 12,
                    marginBottom: 12,
                    opacity: statusUpdating ? 0.5 : 1,
                  }}
                >
                  <Text style={{
                    color: colors.text,
                    fontWeight: '700',
                    textAlign: 'center',
                  }}>
                    {statusUpdating
                      ? 'Updating...'
                      : `Next status: ${statusLabel(nextStatus)}`}
                  </Text>
                </Pressable>
              )}
                  {match &&
                adminToken &&
                (match.status === 'LIVE' ||
                  match.status === 'HALF_TIME') && (
                  <RecordGoal
  matchId={match.id}
  currentMinute={match.matchMinute ?? null}
  homeTeam={match.homeTeam}
  awayTeam={match.awayTeam}
  players={players}
  squad={squad}
  events={match.events ?? []}
  token={adminToken}
  onSaved={async () => {
    await loadMatch();
    await loadSquad();
  }}
    onSessionExpired={onSessionExpired}
/>
                )}

              {match &&
                adminToken &&
                (match.status === 'LIVE' ||
                  match.status === 'HALF_TIME') && (
                  <RecordCard
  matchId={match.id}
  currentMinute={match.matchMinute ?? null}
  homeTeam={match.homeTeam}
  awayTeam={match.awayTeam}
  players={players}
  squad={squad}
  events={match.events ?? []}
  token={adminToken}
  onSaved={loadMatch}
    onSessionExpired={onSessionExpired}
/>
                )}

              {match &&
                adminToken &&
                (match.status === 'LIVE' ||
                  match.status === 'HALF_TIME') && (
                  <RecordSubstitution
                    matchId={match.id}
                    currentMinute={match.matchMinute ?? null}
                    homeTeam={match.homeTeam}
                    awayTeam={match.awayTeam}
                    events={match.events ?? []}
                    token={adminToken}
                    onSaved={loadMatch}
    onSessionExpired={onSessionExpired}
                  />
                )}
                </View>}
              </>}

              {match && activeTab === 'statistics' && <MatchStatistics match={match} token={adminToken}
                onChanged={loadMatch} onSessionExpired={onSessionExpired} />}

              {match && activeTab === 'lineups' && <>
                {match && <View style={styles.card}>
                <Text style={styles.sectionTitle}>Lineups</Text>
                {squad.length === 0 && <Text style={styles.helper}>No lineup available.</Text>}
                {[match.homeTeam, match.awayTeam].map(team => (
                  <View key={team.id}>
                    <Text style={[styles.teamName, styles.detailLink]} accessibilityRole="link" onPress={() => openDetail('team', team.id)}>{team.name}</Text>
                    {(['STARTER', 'SUBSTITUTE'] as const).map(role => (
                      <View key={role}>
                        <Text style={styles.competition}>{role === 'STARTER' ? 'Starting lineup' : 'Substitutes'}</Text>
                        {squad.filter(entry => entry.teamId === team.id && entry.role === role).map(entry => (
                          <View key={entry.playerId} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36 }}>
                            <EntityImage kind="player" id={entry.playerId} name={entry.player ? entry.player.firstName + ' ' + entry.player.lastName : 'Player'} size={28} />
                            <Text style={{ flex: 1, color: colors.text }}>{playerLink(entry.playerId, entry.player ? `${entry.player.firstName} ${entry.player.lastName}` : `Player ${entry.playerId}`)}</Text>
                            {favorites && <FavoriteStar state={favorites} kind="player" id={entry.playerId} />}
                          </View>
                        ))}
                      </View>
                    ))}
                  </View>
                ))}
              </View>}
              </>}

              {match && activeTab === 'events' && <Text style={styles.sectionTitle}>Match events</Text>}
            </>
          }
          renderItem={({ item }) => {
            const isHome = item.teamId === match?.homeTeam.id;
            const isAway = item.teamId === match?.awayTeam.id;

            const teamLabel = isHome
              ? `${match?.homeTeam.name} · HOME`
              : isAway
                ? `${match?.awayTeam.name} · AWAY`
                : 'Team not specified';

            return (
              <View style={styles.eventRow}>
                <Text style={styles.eventMinute}>
                  {item.minute ?? '–'}'
                </Text>
                <View style={styles.eventContent}>
                  <View style={styles.eventTitleRow}>
                    <View
                      style={[
                        styles.eventIndicator,
                        item.type === 'GOAL'
                          ? styles.goalIndicator
                          : item.type === 'YELLOW_CARD'
                            ? (item.isSecondYellow ? styles.redIndicator : styles.yellowIndicator)
                            : item.type === 'RED_CARD'
                              ? styles.redIndicator
                              : styles.substitutionIndicator,
                      ]}
                    />
                    <Text style={styles.eventText}>
                      {item.type === 'SUBSTITUTION' ? <>Substitution · {playerLink(item.playerOutId)} → {playerLink(item.playerInId)}</>
                        : <>{item.type === 'GOAL' ? (item.isOwnGoal ? 'Own goal' : 'Goal') : item.type === 'RED_CARD' ? 'Red card' : item.isSecondYellow ? 'Second yellow · sent off' : 'Yellow card'} · {playerLink(item.playerId, item.player ? `${item.player.firstName} ${item.player.lastName}` : 'Unknown player')}
                          {item.assistPlayerId != null && <> · Assist: {playerLink(item.assistPlayerId)}</>}</>}
                    </Text>
                  </View>
                  <Text style={styles.eventTeam}>
                    {teamLabel}
                  </Text>
                </View>
                {favorites && item.playerId != null && <FavoriteStar state={favorites} kind="player" id={item.playerId} />}
                {adminToken && (
                  <Pressable
                    disabled={deletingEventId !== null}
                    onPress={() => confirmDeleteEvent(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete event ${item.id}`}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      alignSelf: 'center',
                      opacity: deletingEventId !== null ? 0.5 : 1,
                    }}
                  >
                    <Text style={{ color: colors.danger, fontWeight: '700' }}>
                      {deletingEventId === item.id ? 'Deleting...' : 'Delete'}
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          }}
          ListEmptyComponent={activeTab === 'events' ? (
            <Text style={styles.helper}>No events recorded.</Text>
          ) : null}
        />
      )}
    </SafeAreaView>
  );
}
function openDetail(kind: Kind, id: number) {
  if (kind === 'match') router.push({ pathname: '/matches/[id]', params: { id } });
  else router.push({ pathname: '/details/[kind]/[id]', params: { kind, id } });
}

export default function App() {
  const [matches, setMatches] = useState<Match[]>([]);
  const { session, setSession, favorites } = useSession();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);

    try {
      const response = await fetch(`${API_URL}/matches`);

      if (!response.ok) {
        throw new Error(`API returned HTTP ${response.status}`);
      }

      const data: Match[] = await response.json();

      if (!Array.isArray(data)) {
        throw new Error('Unexpected matches response');
      }

      setMatches(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load matches',
      );
    } finally {
      setLoading(false);
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();

    const interval = setInterval(() => {
      void loadMatches();
    }, 15000);

    return () => clearInterval(interval);
  }, [loadMatches]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <Text style={styles.eyebrow}>FOOTBALL INTELLIGENCE</Text>
        <Text style={styles.title}>Matches</Text>
        <Text style={styles.subtitle}>Live scores and fixtures</Text>
        {session ? (
          <View style={styles.accountRow}>
            <Text style={styles.accountText}>
              Signed in: {session.user.email}
            </Text>
            <Pressable
              onPress={() => setSession(null)}
              accessibilityRole="button"
              style={styles.accountButton}
            >
              <Text style={styles.accountButtonText}>Sign out</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => router.push('/login')}
            accessibilityRole="button"
            style={styles.accountButton}
          >
            <Text style={styles.accountButtonText}>Sign in / Register</Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.helper}>Loading matches...</Text>
        </View>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable style={{ flex: 1 }} onPress={() => openDetail('match', item.id)}>
                <MatchCard match={item} />
              </Pressable>
              {session && <FavoriteStar state={favorites} kind="match" id={item.id} />}
            </View>
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadMatches(true)}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            error ? null : (
              <Text style={styles.helper}>No matches available.</Text>
            )
          }
          ListHeaderComponent={
            <>
            {session && <FavoritesPanel state={favorites} onOpen={openDetail} />}
            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable
                  onPress={() => void loadMatches(true)}
                  accessibilityRole="button"
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
            </>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  matchDetailHeader: {
    gap: 5,
    paddingHorizontal: 2,
    paddingTop: 1,
    paddingBottom: 13,
  },
  matchDetailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 34,
  },
  matchDetailBack: {
    justifyContent: 'center',
    minHeight: 38,
    flexShrink: 1,
  },
  matchDetailTitle: {
    color: colors.text,
    fontSize: 23,
    fontWeight: '800',
    marginTop: 0,
    marginBottom: 1,
  },
  competitionLink: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 7, minHeight: 34 },
  competitionLinkArrow: { color: colors.accentSoft, fontSize: 24, fontWeight: '700' },
  matchQuickLinks: { paddingHorizontal: 13, paddingTop: 13, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  matchQuickLink: { flexGrow: 1, flexBasis: 105, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  matchQuickLinkEmphasis: { backgroundColor: colors.greenTint, borderColor: colors.greenDeep },
  matchQuickLinkText: { color: colors.accentSoft, fontWeight: '700', fontSize: 13 },
  quickLinkDisabled: { opacity: 0.45 },
  infoValuePressable: { flex: 1.4, alignItems: 'flex-end', justifyContent: 'center', minHeight: 30 },
  infoValueLink: { color: colors.accentSoft, textAlign: 'right', fontWeight: '700', fontSize: 13 },
  overviewStandingsLink: { borderWidth: 1, borderColor: colors.greenDeep, padding: 12, borderRadius: 10, backgroundColor: colors.greenTint, marginTop: 10, alignItems: 'center' },
  matchScoreCard: {
    borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.border, marginBottom: 10,
  },
  matchScoreHeader: {
    backgroundColor: colors.greenTint, paddingVertical: 13, paddingHorizontal: 15,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  },
  scoreCompetition: { color: colors.text, fontSize: 12, fontWeight: '700', flexShrink: 1 },
  statusChip: { backgroundColor: colors.cardMuted, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10 },
  liveChip: { backgroundColor: colors.greenDeep },
  statusChipText: { color: colors.text, fontWeight: '800', fontSize: 11 },
  scoreBoard: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, paddingVertical: 22, gap: 5 },
  scoreSide: { flex: 1, alignItems: 'center', gap: 9, minWidth: 0 },
  scoreTeam: { color: colors.text, textAlign: 'center', fontWeight: '700', fontSize: 12, lineHeight: 17 },
  scoreCentre: { alignItems: 'center', gap: 7, minWidth: 102 },
  scoreBig: { color: colors.text, fontSize: 29, fontWeight: '800', textAlign: 'center', backgroundColor: colors.cardMuted, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, overflow: 'hidden' },
  scoreDate: { color: colors.muted, fontSize: 11 },
  matchTabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.border, marginBottom: 16 },
  matchTab: { flex: 1, minHeight: 52, borderBottomWidth: 3, borderBottomColor: 'transparent', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8 },
  matchTabActive: { borderBottomColor: colors.accent },
  matchTabIcon: { color: colors.muted, fontSize: 16, fontWeight: '700' },
  matchTabIconActive: { color: colors.accent },
  matchTabText: { color: colors.mutedLight, fontSize: 11, fontWeight: '700' },
  matchTabTextActive: { color: colors.accentSoft },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: colors.border, paddingVertical: 12, gap: 12 },
  infoLabel: { color: colors.muted, flex: 1, fontSize: 13 },
  infoValue: { color: colors.text, flex: 1.4, textAlign: 'right', fontWeight: '600', fontSize: 13 },

  detailLink: { color: colors.accentSoft, fontWeight: '600' },
  accountRow: {
    gap: 8,
    marginTop: 12,
  },
  accountText: {
    color: colors.mutedLight,
    fontSize: 13,
  },
  accountButton: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.cardMuted,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  accountButtonText: {
    color: colors.accent,
    fontWeight: '700',
  },
  backButton: {
    color: colors.accent,
    fontSize: 15,
    marginBottom: 16,
  },
  detailTeams: {
    color: colors.text,
    fontSize: 18,
    textAlign: 'center',
    marginTop: 20,
  },
  detailScore: {
    color: colors.text,
    fontSize: 42,
    fontWeight: '800',
    textAlign: 'center',
    marginVertical: 18,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  eventRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  eventMinute: {
    color: colors.accent,
    fontWeight: '700',
    width: 48,
  },
  eventText: {
    color: colors.text,
    flex: 1,
  },
  eventContent: {
    flex: 1,
  },
  eventTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eventIndicator: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  goalIndicator: {
    backgroundColor: colors.accentSoft,
  },
  yellowIndicator: {
    backgroundColor: colors.warning,
  },
  redIndicator: {
    backgroundColor: colors.error,
  },
  substitutionIndicator: {
    backgroundColor: colors.accent,
  },
  eventTeam: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 6,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingTop: 48,
    paddingHorizontal: 24,
    paddingBottom: 24,
    backgroundColor: colors.header,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  title: {
    color: colors.text,
    fontSize: 34,
    fontWeight: '800',
    marginTop: 8,
  },
  subtitle: {
    color: colors.muted,
    marginTop: 4,
  },
  list: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  competition: {
    color: colors.muted,
    fontSize: 12,
    flexShrink: 1,
  },
  status: {
    color: colors.mutedLight,
    fontSize: 11,
    fontWeight: '800',
  },
  liveStatus: {
    color: colors.accentSoft,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  teams: {
    flex: 1,
    gap: 12,
  },
  teamName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '600',
  },
  scores: {
    alignItems: 'flex-end',
    gap: 12,
    paddingLeft: 16,
  },
  score: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  date: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 18,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  helper: {
    color: colors.muted,
    textAlign: 'center',
    marginTop: 16,
  },
  errorBox: {
    backgroundColor: colors.errorSurface,
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
  },
  errorText: {
    color: colors.error,
  },
  retryButton: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
    marginTop: 12,
  },
  retryButtonText: {
    color: colors.background,
    fontWeight: '700',
  },
});
