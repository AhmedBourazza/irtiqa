/** Mes défis : verrou, capture d'écran bloquée et aperçu masqué dans le sélecteur d'apps (S13 / S14). */
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';
import { useM4 } from '../../features/struggles/store';
import { LockScreen } from '../../features/struggles/Lock';
import { useTheme } from '../../lib/theme';

export default function StrugglesLayout() {
  const th = useTheme();
  const unlocked = useM4((s) => s.unlocked);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    void ScreenCapture.preventScreenCaptureAsync('m4');
    void ScreenCapture.enableAppSwitcherProtectionAsync?.(0.9).catch(() => undefined);
    return () => {
      void ScreenCapture.allowScreenCaptureAsync('m4');
      void ScreenCapture.disableAppSwitcherProtectionAsync?.().catch(() => undefined);
    };
  }, []);
  if (!unlocked) return <LockScreen />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: th.c.background } }} />;
}
