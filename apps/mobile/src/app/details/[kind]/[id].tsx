import { router, useLocalSearchParams } from 'expo-router';
import { PublicDetail, type DetailKind } from '../../../PublicDetail';

export default function DetailRoute() {
  const { kind, id, seasonId } = useLocalSearchParams<{ kind: string; id: string; seasonId?: string }>();
  const validKind = kind === 'player' || kind === 'team' || kind === 'competition';
  return <PublicDetail key={kind + ':' + id + ':' + (seasonId ?? '')} kind={validKind ? kind as DetailKind : null} id={Number(id)}
    initialSeasonId={seasonId ? Number(seasonId) : null}
    onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />;
}
