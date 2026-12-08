import React, { useEffect, useState } from 'react';
import { AppState as RNAppState, Platform } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular';
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium';
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold';
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold';
import { Rubik_800ExtraBold } from '@expo-google-fonts/rubik/800ExtraBold';
import { Amiri_400Regular } from '@expo-google-fonts/amiri/400Regular';
import { hydrate, recordOpen, touchDay, useApp } from '../state/store';
import { hydrateM4, lockM4 } from '../features/struggles/store';
import { initI18n, systemLocale } from '../lib/i18n';
import { mustUpdate, refreshRemoteConfig } from '../lib/config';
import { reschedule, setupNotifications } from '../lib/notifications';
import { refreshPack } from '../lib/aiPack';
import { syncNow } from '../lib/sync';
import { useTheme } from '../lib/theme';

hydrate();
hydrateM4();
initI18n(useApp.getState().profile?.locale ?? systemLocale());

function Gate() {
  const router = useRouter();
  const segments = useSegments();
  const onboarded = useApp((s) => !!s.profile?.onboarded);
  const [update, setUpdate] = useState(false);

  useEffect(() => {
    void refreshRemoteConfig().then(({ config }) => setUpdate(mustUpdate(config)));
    void setupNotifications();
  }, []);

  useEffect(() => {
    if (!onboarded) return;
    touchDay();
    void reschedule();
    void refreshPack();
    void syncNow();
    const sub = RNAppState.addEventListener('change', (st) => {
      if (st === 'active') {
        recordOpen();
        touchDay();
        void reschedule();
        void syncNow();
      } else {
        lockM4(); // Mes défis se reverrouille en arrière-plan
      }
    });
    return () => sub.remove();
  }, [onboarded]);

  useEffect(() => {
    const first = segments[0] as string | undefined;
    if (update) {
      if (first !== 'update') router.replace('/update');
      return;
    }
    if (!onboarded && first !== 'onboarding') router.replace('/onboarding');
    else if (onboarded && first === 'onboarding' && (segments as string[])[1] !== 'profile-card') router.replace('/');
  }, [onboarded, segments, update, router]);

  return null;
}

export default function RootLayout() {
  const th = useTheme();
  const [fontsLoaded] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_600SemiBold, Rubik_700Bold, Rubik_800ExtraBold, Amiri_400Regular });
  const locale = useApp((s) => s.profile?.locale);
  useEffect(() => {
    if (locale) initI18n(locale);
  }, [locale]);
  if (!fontsLoaded && Platform.OS !== 'web') return null;
  return (
    <SafeAreaProvider>
      <StatusBar style={th.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 260, contentStyle: { backgroundColor: th.c.background } }} />
      <Gate />
    </SafeAreaProvider>
  );
}
