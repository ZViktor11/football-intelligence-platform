import { colors } from './theme';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { API_URL } from './config';

export function EntityImage({ kind, id, name, size = 34 }: {
  kind: 'team' | 'player'; id: number; name: string; size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  const borderRadius = kind === 'player' ? size / 2 : Math.max(8, size * 0.2);
  const frame = {
    width: size, height: size, borderRadius,
    backgroundColor: colors.greenTint, alignItems: 'center' as const,
    justifyContent: 'center' as const, overflow: 'hidden' as const,
    marginRight: 9,
  };
  return <View style={frame}>
    {failed ? <Text style={{ color: colors.greenDeep, fontWeight: '700', fontSize: Math.max(10, size / 3) }}>{initials}</Text>
      : <Image
          accessibilityLabel={kind === 'team' ? `${name} badge` : `${name} portrait`}
          source={{ uri: `${API_URL}/media/${kind === 'team' ? 'teams' : 'players'}/${id}` }}
          style={{ width: size, height: size, borderRadius }}
          resizeMode={kind === 'team' ? 'contain' : 'cover'}
          onError={() => setFailed(true)}
        />}
  </View>;
}
