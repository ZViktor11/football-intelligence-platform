import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../../theme';
import { API_URL } from '../../config';
import { EntityImage } from '../../EntityImage';

type Standing = {
  teamId: number;
  teamName: string;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
};

export default function StandingsRoute() {
  const { id, competition, season, competitionId } = useLocalSearchParams<{
    id: string;
    competition?: string;
    season?: string;
    competitionId?: string;
  }>();
  const seasonId = Number(id);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  const refresh = useCallback(() => setRetry(current => current + 1), []);

  useEffect(() => {
    if (!Number.isSafeInteger(seasonId) || seasonId <= 0) return;
    const controller = new AbortController();
    fetch(`${API_URL}/seasons/${seasonId}/standings`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error(`Standings unavailable (HTTP ${response.status})`);
        return response.json() as Promise<Standing[]>;
      })
      .then(rows => {
        if (!controller.signal.aborted) {
          setStandings(rows);
          setLoading(false);
          setError('');
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Could not load standings');
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [seasonId, retry]);

  return <SafeAreaView style={styles.container}>
    <StatusBar style="light" />
    <ScrollView contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
        accessibilityRole="button" style={styles.back}>
        <Text style={styles.backText}>‹  Back to match</Text>
      </Pressable>
      <View style={styles.head}>
        <Text style={styles.kicker}>SEASON TABLE</Text>
        <Text style={styles.title}>League standings</Text>
        <Text style={styles.subtitle}>{competition ?? 'Competition'}{season ? ' · ' + season : ''}</Text>
        {competitionId && Number.isSafeInteger(Number(competitionId)) && Number(competitionId) > 0 &&
          <Pressable accessibilityRole="link" style={styles.competitionButton}
            onPress={() => router.push({
              pathname: '/details/[kind]/[id]',
              params: { kind: 'competition', id: competitionId, seasonId: id },
            })}>
            <Text style={styles.competitionButtonText}>Competition details ›</Text>
          </Pressable>}
      </View>
      {(!Number.isSafeInteger(seasonId) || seasonId <= 0) ? (
        <Text style={styles.info}>Invalid season.</Text>
      ) : loading ? (
        <ActivityIndicator color={colors.accent} size="large" style={styles.loading} />
      ) : error ? (
        <View style={styles.panel}>
          <Text style={styles.info}>{error}</Text>
          <Pressable accessibilityRole="button" style={styles.competitionButton} onPress={refresh}>
            <Text style={styles.competitionButtonText}>Retry</Text>
          </Pressable>
        </View>
      ) : standings.length === 0 ? (
        <Text style={styles.info}>No standings recorded for this season yet.</Text>
      ) : (
        <View style={styles.panel}>
          <View style={styles.tableHead}>
            <Text style={[styles.column, styles.rank]}>#</Text>
            <Text style={[styles.column, styles.team]}>TEAM</Text>
            <Text style={[styles.column, styles.narrow]}>P</Text>
            <Text style={[styles.column, styles.narrow]}>GD</Text>
            <Text style={[styles.column, styles.points]}>PTS</Text>
          </View>
          {standings.map((row, i) => <Pressable key={row.teamId}
            onPress={() => router.push({ pathname: '/details/[kind]/[id]', params: { kind: 'team', id: String(row.teamId) } })}
            accessibilityRole="link"
            style={[styles.tableRow, i === 0 && styles.leaderRow]}>
            <View style={[styles.rankBadge, i === 0 && styles.leaderBadge]}>
              <Text style={[styles.rankText, i === 0 && styles.leaderText]}>{row.position}</Text>
            </View>
            <View style={styles.teamCell}>
              <EntityImage kind="team" id={row.teamId} name={row.teamName} size={29} />
              <Text style={styles.teamName} numberOfLines={2}>{row.teamName}</Text>
            </View>
            <Text style={[styles.value, styles.narrow]}>{row.played}</Text>
            <Text style={[styles.value, styles.narrow, row.goalDifference > 0 && styles.positive, row.goalDifference < 0 && styles.negative]}>{row.goalDifference > 0 ? '+' : ''}{row.goalDifference}</Text>
            <View style={styles.pointsBadge}><Text style={styles.pointsText}>{row.points}</Text></View>
          </Pressable>)}
          <Text style={styles.legend}>P = Played · GD = Goal difference · PTS = Points</Text>
        </View>
      )}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, minHeight: 40, justifyContent: 'center' },
  backText: { color: colors.accentSoft, fontWeight: '700', fontSize: 14 },
  head: { padding: 20, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 7 },
  kicker: { color: colors.accentSoft, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: colors.text, fontSize: 25, fontWeight: '800' },
  subtitle: { color: colors.mutedLight, fontSize: 14 },
  competitionButton: { backgroundColor: colors.greenTint, borderWidth: 1, borderColor: colors.greenDeep, borderRadius: 9, padding: 12, marginTop: 6, alignSelf: 'flex-start' },
  competitionButtonText: { color: colors.accentSoft, fontWeight: '700', fontSize: 13 },
  panel: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 10, overflow: 'hidden' },
  loading: { margin: 28 },
  info: { color: colors.mutedLight, padding: 15 },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  column: { color: colors.mutedLight, fontSize: 10, fontWeight: '800' },
  rank: { width: 35 },
  team: { flex: 1 },
  narrow: { width: 35, textAlign: 'center' },
  points: { width: 44, textAlign: 'center' },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: colors.border, minHeight: 63 },
  leaderRow: { backgroundColor: colors.greenTint },
  rankBadge: { width: 29, height: 29, borderRadius: 9, backgroundColor: colors.cardMuted, justifyContent: 'center', alignItems: 'center', marginRight: 6 },
  leaderBadge: { backgroundColor: colors.greenDeep },
  rankText: { color: colors.mutedLight, fontWeight: '800' },
  leaderText: { color: colors.text },
  teamCell: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  teamName: { flex: 1, color: colors.text, fontWeight: '700', fontSize: 12 },
  value: { color: colors.mutedLight, fontWeight: '600', fontSize: 12 },
  positive: { color: colors.accentSoft },
  negative: { color: colors.error },
  pointsBadge: { width: 39, height: 32, backgroundColor: colors.greenTint, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginLeft: 5 },
  pointsText: { color: colors.accentSoft, fontWeight: '800', textAlign: 'center' },
  legend: { color: colors.muted, fontSize: 11, padding: 13 },
});
