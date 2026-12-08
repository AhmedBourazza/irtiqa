/**
 * Célébration d'un badge débloqué : confettis + carte en haut de l'écran (non bloquante), avec partage.
 * Se ferme seule après quelques secondes ; les badges suivants s'enchaînent.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { BADGES } from '@irtiqa/core';
import { Button, Confetti, Row, T, layout, nativeDriver, radius, shadow, space } from '../../ui';
import { useTheme } from '../../lib/theme';
import { dismissCelebration, useBadges } from './store';
import { StoryCard, shareStory } from './Share';

const AUTO_CLOSE_MS = 8000;

export function BadgeCelebration() {
  const id = useBadges((s) => s.queue[0]);
  if (!id) return null;
  return <CelebrationCard key={id} id={id} />;
}

function CelebrationCard({ id }: { id: string }) {
  const { t } = useTranslation();
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const def = BADGES.find((b) => b.id === id)!;
  const story = useRef<React.ComponentRef<typeof View>>(null);
  const enter = useRef(new Animated.Value(0)).current;
  const sharing = useRef(false);
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, speed: 14, bounciness: 9, useNativeDriver: nativeDriver }).start();
    const timer = setTimeout(() => {
      if (!sharing.current) dismissCelebration();
    }, AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [enter]);
  const name = t(`badge.${id}.name`);
  const share = async () => {
    sharing.current = true;
    await shareStory(story, t(`badge.${id}.share`));
    dismissCelebration();
  };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Confetti testID="confetti" />
      <View style={{ position: 'absolute', left: -4000, top: 0 }} pointerEvents="none">
        <StoryCard cardRef={story} emoji={def.emoji} title={t('share.badgeLine', { name })} line={t(`badge.${id}.desc`)} />
      </View>
      <Animated.View
        testID="badge-celebration"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{
          marginTop: insets.top + space.m,
          marginHorizontal: layout.gutter,
          alignSelf: 'center',
          width: '100%',
          maxWidth: layout.maxWidth,
          backgroundColor: th.c.surface,
          borderRadius: radius.l,
          padding: space.l,
          gap: space.m,
          ...shadow(3, th.dark),
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }, { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
        }}
      >
        <Row gap={space.m}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: th.c.tintQuran, alignItems: 'center', justifyContent: 'center' }}>
            <T style={{ fontSize: 30, lineHeight: 38 }}>{def.emoji}</T>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="eyebrow" color={th.c.accent}>{t('badges.unlockedTitle')}</T>
            <T v="h2" testID="badge-celebration-name">{name}</T>
            <T v="small" color={th.c.textMuted}>{t(`badge.${id}.desc`)}</T>
          </View>
        </Row>
        <Row>
          <Button grow small testID="badge-share" icon="sparkle" title={t('badges.share')} onPress={() => void share()} />
          <Button grow small testID="badge-close" kind="soft" title={t('badges.close')} onPress={dismissCelebration} />
        </Row>
      </Animated.View>
    </View>
  );
}
