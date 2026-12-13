import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';
import { authenticatedFetch, SessionExpiredError } from './apiClient';
import { API_URL } from './config';

export type Statistics = {
  shotsOnTargetEnabled: boolean;
  possessionEnabled: boolean;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePossessionPercent: number | null;
  awayPossessionPercent: number | null;
  possessionSide: 'HOME' | 'AWAY' | null;
};
type StatEvent = {
  type: 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | 'SUBSTITUTION';
  teamId: number | null;
  playerId?: number | null;
  isSecondYellow?: boolean;
  minute?: number | null;
};
type MatchData = {
  id: number;
  status: string;
  homeScore: number;
  awayScore: number;
  homeTeam: { id: number; name: string };
  awayTeam: { id: number; name: string };
  events?: StatEvent[];
  statistics?: Statistics;
};

function Comparison({ label, home, away, suffix = '', indicator }: {
  label: string;
  home: number | null;
  away: number | null;
  suffix?: string;
  indicator?: 'goal' | 'yellow' | 'red';
}) {
  const valid = home !== null && away !== null;
  const total = Math.max(0, home ?? 0) + Math.max(0, away ?? 0);
  const ratio = valid && total > 0 ? Math.max(0, home ?? 0) / total * 100 : 0;
  const color = indicator === 'red' ? colors.danger : indicator === 'yellow' ? colors.warning : colors.accent;
  return <View style={[styles.statRow, { borderLeftColor: indicator ? color : colors.border }]}>
    <View style={styles.statValues}>
      <Text style={styles.statValue}>{home === null ? '—' : `${home}${suffix}`}</Text>
      <View style={styles.statLabelRow}>
        {indicator && <View style={[styles.indicator, { backgroundColor: color, borderRadius: indicator === 'goal' ? 8 : 2 }]} />}
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={[styles.statValue, styles.awayValue]}>{away === null ? '—' : `${away}${suffix}`}</Text>
    </View>
    <View style={styles.bar} accessibilityLabel={`${label}: home ${home ?? 'unknown'}, away ${away ?? 'unknown'}`}>
      {valid && total > 0 && <>
        <View style={{ width: `${ratio}%` as `${number}%`, height: '100%', backgroundColor: colors.accent }} />
        <View style={{ flex: 1, height: '100%', backgroundColor: colors.silver }} />
      </>}
    </View>
  </View>;
}

export function MatchStatistics({ match, token, onChanged, onSessionExpired }: {
  match: MatchData;
  token: string | null;
  onChanged: () => Promise<void>;
  onSessionExpired: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const stats = match.statistics;
  const cards = { home: { yellow: 0, red: 0 }, away: { yellow: 0, red: 0 } };
  const yellowsByPlayer = new Map<number, number>();
  for (const event of [...(match.events ?? [])].sort((a, b) => (a.minute ?? 0) - (b.minute ?? 0))) {
    const side = event.teamId === match.homeTeam.id ? 'home'
      : event.teamId === match.awayTeam.id ? 'away' : null;
    if (!side) continue;
    if (event.type === 'YELLOW_CARD') {
      cards[side].yellow++;
      if (event.playerId != null) {
        const yellows = (yellowsByPlayer.get(event.playerId) ?? 0) + 1;
        yellowsByPlayer.set(event.playerId, yellows);
        if (event.isSecondYellow || yellows === 2) cards[side].red++;
      } else if (event.isSecondYellow) cards[side].red++;
    }
    if (event.type === 'RED_CARD') cards[side].red++;
  }

  async function change(action: string, data: object) {
    if (!token || busy) return;
    setBusy(true);
    try {
      const res = await authenticatedFetch(API_URL + '/matches/' + match.id + '/statistics/' + action, token, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(await res.text());
      await onChanged();
    } catch (err) {
      if (err instanceof SessionExpiredError) onSessionExpired();
      else Alert.alert('Statistics', String(err));
    } finally { setBusy(false); }
  }
  const actionButton = (label: string, action: () => void, disabled = false, key = label) =>
    <Pressable key={key} disabled={busy || disabled} onPress={action} accessibilityRole="button"
      style={[styles.actionButton, { opacity: busy || disabled ? 0.45 : 1 }]}>
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>;

  return <View style={styles.panel}>
    <View style={styles.panelHeader}>
      <Text style={styles.heading}>▥  Match statistics</Text>
      <Text style={styles.chip}>Head to head</Text>
    </View>
    <View style={styles.inner}>
      <View style={styles.teams}>
        <Text style={[styles.teamTitle, { flex: 1 }]} numberOfLines={2}>{match.homeTeam.name}</Text>
        <Text style={styles.versus}>VS</Text>
        <Text style={[styles.teamTitle, { flex: 1, textAlign: 'right' }]} numberOfLines={2}>{match.awayTeam.name}</Text>
      </View>
      <Comparison label="Goals" indicator="goal" home={match.homeScore} away={match.awayScore} />
      {stats?.possessionEnabled && <Comparison label="Possession" home={stats.homePossessionPercent}
        away={stats.awayPossessionPercent} suffix="%" />}
      {stats?.shotsOnTargetEnabled && <Comparison label="Shots on target" home={stats.homeShotsOnTarget}
        away={stats.awayShotsOnTarget} />}
      <Comparison label="Yellow cards" indicator="yellow" home={cards.home.yellow} away={cards.away.yellow} />
      <Comparison label="Red cards" indicator="red" home={cards.home.red} away={cards.away.red} />
      {token && stats && ['SCHEDULED', 'PRE_MATCH'].includes(match.status) && <View style={styles.adminControls}>
        <Text style={styles.subheading}>Statistics configuration</Text>
        {actionButton((stats.shotsOnTargetEnabled ? '✓ ' : '') + 'Track shots on target', () => void change('settings', { shotsOnTargetEnabled: !stats.shotsOnTargetEnabled, possessionEnabled: stats.possessionEnabled }))}
        {actionButton((stats.possessionEnabled ? '✓ ' : '') + 'Track possession', () => void change('settings', { shotsOnTargetEnabled: stats.shotsOnTargetEnabled, possessionEnabled: !stats.possessionEnabled }))}
      </View>}
      {token && stats?.shotsOnTargetEnabled && ['LIVE', 'HALF_TIME'].includes(match.status) &&
        <View style={styles.adminControls}>
          <Text style={styles.subheading}>Shots on target · live counters</Text>
          {(['HOME', 'AWAY'] as const).map(side => {
            const count = side === 'HOME' ? stats.homeShotsOnTarget : stats.awayShotsOnTarget;
            return <View style={styles.controlRow} key={side}>
              <Text style={styles.controlTeam}>{side === 'HOME' ? match.homeTeam.name : match.awayTeam.name}: {count}</Text>
              {actionButton('−', () => void change('shots', { side, delta: -1 }), count === 0, side + '-')}
              {actionButton('+', () => void change('shots', { side, delta: 1 }), false, side + '+')}
            </View>;
          })}
        </View>}
      {token && stats?.possessionEnabled && match.status === 'LIVE' &&
        <View style={styles.adminControls}>
          <Text style={styles.subheading}>Possession · live timer</Text>
          <View style={styles.buttonWrap}>
            {(['HOME', 'AWAY', null] as const).map(side => actionButton(
              side === 'HOME' ? match.homeTeam.name : side === 'AWAY' ? match.awayTeam.name : 'Pause',
              () => void change('possession', { side }), stats.possessionSide === side, side ?? 'pause'
            ))}
          </View>
        </View>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', marginBottom: 14 },
  panelHeader: { backgroundColor: colors.surfaceAlt, padding: 17, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { color: colors.text, fontSize: 18, fontWeight: '800', flexShrink: 1 },
  chip: { color: colors.accentSoft, fontSize: 10, fontWeight: '700', backgroundColor: colors.greenTint, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 20 },
  inner: { padding: 13, gap: 9 },
  teams: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 10, backgroundColor: colors.surfaceAlt, borderRadius: 10, borderWidth: 1, borderColor: colors.border, marginBottom: 3 },
  teamTitle: { color: colors.text, fontSize: 12, fontWeight: '700' },
  versus: { color: colors.muted, fontSize: 10, fontWeight: '800' },
  statRow: { backgroundColor: colors.surfaceAlt, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 3, gap: 10 },
  statValues: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800', width: 43 },
  awayValue: { textAlign: 'right' },
  statLabelRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  statLabel: { color: colors.mutedLight, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  indicator: { width: 10, height: 12 },
  bar: { height: 8, borderRadius: 5, flexDirection: 'row', backgroundColor: colors.cardMuted, overflow: 'hidden' },
  adminControls: { paddingTop: 16, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border, gap: 9 },
  subheading: { color: colors.text, fontWeight: '700', fontSize: 14 },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  controlTeam: { flex: 1, minWidth: 110, color: colors.mutedLight, fontSize: 12 },
  actionButton: { backgroundColor: colors.greenDeep, borderColor: colors.accent, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 9 },
  actionText: { color: colors.text, fontWeight: '700', fontSize: 12 },
  buttonWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
