import { Stack } from 'expo-router';
import { useTheme } from '../../lib/theme';

export default function SettingsLayout() {
  const th = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: th.c.background } }} />;
}
