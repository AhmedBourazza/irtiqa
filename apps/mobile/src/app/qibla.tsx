/** S09 — Qibla (M2-F8) : angle depuis le nord vrai, aide « tourne de X° » avec la boussole si disponible. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { qibla, turnBy } from '@irtiqa/core';
import { Button, EmptyState, Hero, Icon, Notice, Row, Screen, T, TopBar, radius, space } from '../ui';
import { useApp } from '../state/store';
import { watchHeading } from '../lib/location';
import { useTheme } from '../lib/theme';

const DIAL = 260;

export default function Qibla() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const ps = useApp((s) => s.prayerSettings);
  const [heading, setHeading] = useState<number | null>(null);
  const [noSensor, setNoSensor] = useState(false);
  const rot = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let stop: (() => void) | null = null;
    void watchHeading(setHeading).then((s) => {
      stop = s;
      if (!s) setNoSensor(true);
    });
    return () => stop?.();
  }, []);
  const hasCity = ps.lat !== null && ps.lon !== null;
  const angle = hasCity ? Math.round(qibla(ps.lat!, ps.lon!) * 10) / 10 : 0;
  const target = heading === null ? angle : angle - heading;
  useEffect(() => {
    Animated.spring(rot, { toValue: target, useNativeDriver: false, speed: 6, bounciness: 4 }).start();
  }, [rot, target]);

  if (!hasCity) {
    return (
      <Screen testID="screen-s09">
        <TopBar />
        <EmptyState icon="pin" title={t('prayers.noCity')} action={<Button icon="search" title={t('onboarding.step3.chooseCity')} onPress={() => router.push('/settings/city')} />} />
      </Screen>
    );
  }
  const turn = heading === null ? null : turnBy(heading, angle);
  const aligned = turn !== null && Math.abs(turn) <= 5;
  const c = DIAL / 2;

  const header = (
    <Hero photo="kaaba" height={170} top={<TopBar onPhoto />} label={t('qibla.title')}>
      <T v="display" onPhoto>{t('qibla.title')}</T>
    </Hero>
  );

  return (
    <Screen testID="screen-s09" header={header} gap={space.xxl}>
      <Row gap={space.s} style={{ justifyContent: 'center' }}>
        <Icon name="compass" size={18} color={th.c.primary} />
        <T testID="qibla-bearing" center style={{ fontFamily: th.font.medium }}>{t('qibla.bearing', { deg: angle })}</T>
      </Row>

      <View style={{ alignItems: 'center' }} accessible accessibilityLabel={t('qibla.bearing', { deg: angle })}>
        <View style={{ width: DIAL + 24, height: DIAL + 24, borderRadius: DIAL, backgroundColor: th.c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: aligned ? 3 : StyleSheet.hairlineWidth, borderColor: aligned ? th.c.gold : th.c.hairline }}>
          {/* cadran fixe : graduations et nord */}
          <Svg width={DIAL} height={DIAL} style={StyleSheet.absoluteFill as object} viewBox={`0 0 ${DIAL} ${DIAL}`}>
            <Circle cx={c} cy={c} r={c - 2} stroke={th.c.hairline} strokeWidth={1} fill="none" />
            {Array.from({ length: 72 }, (_, i) => {
              const a = (i * 5 * Math.PI) / 180;
              const long = i % 6 === 0;
              const r1 = c - 6;
              const r2 = c - (long ? 18 : 11);
              return <Line key={i} x1={c + r1 * Math.sin(a)} y1={c - r1 * Math.cos(a)} x2={c + r2 * Math.sin(a)} y2={c - r2 * Math.cos(a)} stroke={long ? th.c.textMuted : th.c.hairline} strokeWidth={long ? 1.5 : 1} />;
            })}
            <SvgText x={c} y={34} fill={th.c.danger} fontSize={14} fontWeight="700" textAnchor="middle">N</SvgText>
          </Svg>
          {/* aiguille vers la Kaaba */}
          <Animated.View style={{ position: 'absolute', width: DIAL, height: DIAL, alignItems: 'center', transform: [{ rotate: rot.interpolate({ inputRange: [-720, 720], outputRange: ['-720deg', '720deg'] }) }] }}>
            <Svg width={DIAL} height={DIAL} viewBox={`0 0 ${DIAL} ${DIAL}`}>
              <Path d={`M${c} 44 L${c + 12} ${c} L${c} ${c - 12} L${c - 12} ${c} Z`} fill={aligned ? th.c.gold : th.c.primary} />
              <Circle cx={c} cy={c} r={8} fill={th.c.deep} />
            </Svg>
            <View style={{ position: 'absolute', top: 14, width: 26, height: 26, borderRadius: 6, backgroundColor: '#111', borderWidth: 2, borderColor: th.c.gold }} />
          </Animated.View>
        </View>
      </View>

      <View style={{ backgroundColor: aligned ? th.c.deep : th.c.surface, borderRadius: radius.l, padding: space.l, gap: space.s, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
        {turn === null ? (
          <T v="muted" testID="qibla-nosensor">{noSensor ? t('qibla.noSensor', { deg: angle }) : t('common.loading')}</T>
        ) : aligned ? (
          <Row gap={space.s}><Icon name="check" size={20} color={th.c.gold} stroke={2.4} /><T v="h2" color={th.c.onDeep}>{t('qibla.aligned')}</T></Row>
        ) : (
          <T v="h2">{t('qibla.turn', { deg: Math.abs(turn), side: t(turn > 0 ? 'qibla.right' : 'qibla.left') })}</T>
        )}
      </View>
      <Notice icon="info">{t('qibla.calibrate')}</Notice>
    </Screen>
  );
}
