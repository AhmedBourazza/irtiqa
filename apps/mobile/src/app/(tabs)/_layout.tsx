/**
 * Barre d'onglets (5 onglets, M11) : Accueil, Prières, Coran, Objectifs, Profil.
 * Barre flottante arrondie, icônes au trait, onglet actif en pastille avec libellé ; animation de sélection.
 * Respecte la zone sûre basse et le sens RTL.
 */
import { rowDir } from '../../ui/direction';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../lib/theme';
import { Icon, layout, nativeDriver, radius, shadow, type IconName } from '../../ui';

/** Sous-ensemble des props de la barre d'onglets (types de react-navigation embarqués par expo-router). */
interface BottomTabBarProps {
  state: { index: number; routes: { key: string; name: string; params?: object }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  navigation?: { emit: (e: { type: string; target: string; canPreventDefault?: boolean }) => { defaultPrevented?: boolean }; navigate: (name: string, params?: object) => void };
}

const ICONS: Record<string, IconName> = { index: 'home', prayers: 'prayer', quran: 'book', goals: 'target', profile: 'user' };

function TabItem({ name, label, focused, onPress, onLongPress }: { name: string; label: string; focused: boolean; onPress: () => void; onLongPress: () => void }) {
  const th = useTheme();
  const a = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: focused ? 1 : 0, useNativeDriver: false, speed: 18, bounciness: 6 }).start();
  }, [a, focused]);
  const color = focused ? th.c.onPrimary : th.c.textMuted;
  return (
    <Pressable
      testID={`tab-${name}`}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={{ flex: focused ? 1.7 : 1, alignItems: 'center', justifyContent: 'center', minHeight: 48 }}
    >
      <Animated.View
        style={{
          flexDirection: rowDir(th.rtl),
          alignItems: 'center',
          gap: 6,
          height: 44,
          paddingHorizontal: a.interpolate({ inputRange: [0, 1], outputRange: [8, 14] }),
          borderRadius: radius.pill,
          backgroundColor: a.interpolate({ inputRange: [0, 1], outputRange: [th.dark ? 'rgba(167,203,178,0)' : 'rgba(30,74,55,0)', th.c.primary] }),
        }}
      >
        <Icon name={ICONS[name] ?? 'home'} size={22} color={color} stroke={focused ? 2 : 1.75} />
        {focused ? (
          <Text numberOfLines={1} style={{ color, fontFamily: th.font.bold, fontSize: 13 }}>{label}</Text>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const th = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const routes = state.routes; // le sens RTL est appliqué par la plateforme (dir web, I18nManager natif)
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: Math.max(insets.bottom, layout.tabBarInset), paddingHorizontal: layout.tabBarInset, alignItems: 'center' }}>
      <View
        accessibilityRole="tablist"
        style={[
          {
            flexDirection: rowDir(th.rtl),
            width: '100%',
            maxWidth: 520,
            height: layout.tabBarHeight,
            borderRadius: radius.pill,
            paddingHorizontal: 8,
            alignItems: 'center',
            backgroundColor: th.dark ? 'rgba(20,31,26,0.96)' : 'rgba(255,252,246,0.97)',
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: th.c.hairline,
          },
          shadow(3, th.dark),
          Platform.OS === 'web' ? ({ backdropFilter: 'blur(16px)' } as object) : null,
        ]}
      >
        {routes.map((route) => {
          const focused = state.routes[state.index]?.key === route.key;
          const label = descriptors[route.key]?.options.title ?? route.name;
          return (
            <TabItem
              key={route.key}
              name={route.name}
              label={label}
              focused={focused}
              onPress={() => {
                // Selon la version d'expo-router, `navigation` peut manquer dans les props de la barre : repli sur le routeur.
                const ev = navigation?.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !ev?.defaultPrevented) {
                  if (Platform.OS !== 'web') void Haptics.selectionAsync();
                  if (navigation) navigation.navigate(route.name, route.params);
                  else router.navigate((route.name === 'index' ? '/' : `/${route.name}`) as Href);
                }
              }}
              onLongPress={() => navigation?.emit({ type: 'tabLongPress', target: route.key })}
            />
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs tabBar={(p) => <FloatingTabBar {...(p as unknown as BottomTabBarProps)} />} screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="prayers" options={{ title: t('tabs.prayers') }} />
      <Tabs.Screen name="quran" options={{ title: t('tabs.quran') }} />
      <Tabs.Screen name="goals" options={{ title: t('tabs.goals') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
