/**
 * S11 — Tasbih (M3) : grande zone tactile circulaire, vibration, annulation, objectif, formule, 7 derniers jours.
 * Retour visuel à chaque appui (onde + légère compression), anneau de progression, état « objectif atteint ».
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { addDays, dailyTotals, dayKey } from '@irtiqa/core';
import { DHIKR_FORMULAS } from '@irtiqa/content';
import { Button, Card, Chip, Field, Hero, Icon, Notice, Ring, Row, Screen, Section, T, TopBar, WeekBars, nativeDriver, space } from '../ui';
import { currentTasbih, tasbihSetFormula, tasbihSetTarget, tasbihTap, tasbihUndo, useApp } from '../state/store';
import { now } from '../lib/time';
import { useTheme } from '../lib/theme';

const SIZE = 264;

export default function Tasbih() {
  const { t } = useTranslation();
  const th = useTheme();
  const state = useApp((s) => s.tasbih);
  const rows = useApp((s) => s.dhikrDays);
  const [reached, setReached] = useState(false);
  const [target, setTarget] = useState('');
  const [err, setErr] = useState(false);
  const press = useRef(new Animated.Value(1)).current;
  const wave = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    currentTasbih();
  }, []);
  const goal = !!state && (reached || state.count >= state.target);
  useEffect(() => {
    Animated.timing(glow, { toValue: goal ? 1 : 0, duration: 500, useNativeDriver: nativeDriver }).start();
  }, [glow, goal]);
  if (!state) return null;
  const formula = DHIKR_FORMULAS.find((f) => f.id === state.formula)!;
  const today = dayKey(now());
  const week = dailyTotals(rows, today, 7);

  const tap = () => {
    const g = tasbihTap();
    if (Platform.OS !== 'web') void Haptics.impactAsync(g ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
    if (g) setReached(true);
    wave.setValue(0);
    Animated.timing(wave, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }).start();
    Animated.sequence([
      Animated.timing(press, { toValue: 0.96, duration: 70, useNativeDriver: nativeDriver }),
      Animated.spring(press, { toValue: 1, speed: 30, bounciness: 8, useNativeDriver: nativeDriver }),
    ]).start();
  };
  const saveTarget = () => {
    const ok = tasbihSetTarget(Number(target));
    setErr(!ok);
    if (ok) setTarget('');
  };
  const dayLabel = (d: string) => new Intl.DateTimeFormat(th.locale === 'ar' ? 'ar-u-nu-latn' : th.locale, { weekday: 'narrow' }).format(new Date(`${d}T12:00:00`));

  const header = (
    <Hero photo="tasbih" height={150} top={<TopBar onPhoto />}>
      <T v="eyebrow" onPhoto>{t('ui.dhikr')}</T>
      <T v="display" onPhoto>{t('tasbih.title')}</T>
    </Hero>
  );

  return (
    <Screen testID="screen-s11" header={header} gap={space.xxl}>
      <View style={{ alignItems: 'center', gap: space.l, paddingTop: space.s }}>
        <T center style={{ fontFamily: th.font.quran, fontSize: 32 * th.scale, lineHeight: 56 * th.scale }}>{formula.arabic}</T>
        <T center v="muted">{th.locale === 'ar' ? formula.meaning.ar : `${formula.transliteration} — ${formula.meaning[th.locale]}`}</T>

        <Pressable testID="tasbih-tap" onPress={tap} accessibilityRole="button" accessibilityLabel={t('tasbih.tap')} accessibilityHint={t('tasbih.count', { count: state.count, target: state.target })}>
          <Animated.View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', transform: [{ scale: press }] }}>
            {/* onde de validation */}
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute', width: SIZE - 30, height: SIZE - 30, borderRadius: SIZE, borderWidth: 2, borderColor: th.c.primary,
                opacity: wave.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
                transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.18] }) }],
              }}
            />
            {/* halo doré quand l'objectif est atteint */}
            <Animated.View pointerEvents="none" style={{ position: 'absolute', width: SIZE + 16, height: SIZE + 16, borderRadius: SIZE, backgroundColor: th.c.gold, opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.14] }) }} />
            <Ring value={state.count / Math.max(1, state.target)} size={SIZE} stroke={10} color={goal ? th.c.gold : th.c.primary}>
              <View style={{ width: SIZE - 44, height: SIZE - 44, borderRadius: SIZE, backgroundColor: th.c.surface, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                {goal ? <Icon name="check" size={26} color={th.c.accent} stroke={2.4} /> : <Icon name="beads" size={24} color={th.c.sage} />}
                <T center v="display" testID="tasbih-count" style={{ fontSize: 46 * th.scale, lineHeight: 56 * th.scale }}>{t('tasbih.count', { count: state.count, target: state.target })}</T>
                <T center v="small">{t('tasbih.tap')}</T>
              </View>
            </Ring>
          </Animated.View>
        </Pressable>

        {goal ? <Notice tone="gold" icon="sparkle" testID="tasbih-goal">{t('tasbih.goalReached')}</Notice> : null}
        <Button kind="soft" icon="undo" testID="tasbih-undo" title={t('tasbih.undo')} onPress={tasbihUndo} disabled={state.count === 0} />
      </View>

      <Section title={t('tasbih.formula')}>
        <Row wrap>
          {DHIKR_FORMULAS.map((f) => (
            <Chip key={f.id} testID={`formula-${f.id}`} label={th.locale === 'ar' ? f.arabic : f.transliteration} selected={state.formula === f.id} onPress={() => tasbihSetFormula(f.id)} />
          ))}
        </Row>
        <Row style={{ alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Field testID="tasbih-target" icon="target" label={t('tasbih.target')} keyboardType="number-pad" value={target} placeholder={String(state.target)} onChangeText={(v) => setTarget(v.replace(/\D/g, ''))} error={err ? t('tasbih.targetInvalid') : null} />
          </View>
          <View style={{ paddingBottom: err ? 30 : 0 }}>
            <Button small testID="tasbih-target-save" title={t('common.save')} onPress={saveTarget} />
          </View>
        </Row>
      </Section>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h2">{t('tasbih.week')}</T>
          <Icon name="chart" size={20} color={th.c.textMuted} />
        </Row>
        <WeekBars values={week.map((w) => w.count)} labels={week.map((w, i) => dayLabel(w.day ?? addDays(today, i - 6)))} />
      </Card>
    </Screen>
  );
}
