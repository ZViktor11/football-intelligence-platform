import { Stack } from 'expo-router';
import { colors } from '../theme';
import { SessionProvider } from '../sessionContext';

export default function RootLayout() {
  return <SessionProvider><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} /></SessionProvider>;
}
