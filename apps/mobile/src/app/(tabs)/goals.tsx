/**
 * S12 — Objectifs : hiérarchie Prière → Dhikr → Coran → Sunna présentée comme un chemin (étapes),
 * progression vers la stabilisation (12 jours réussis sur 14), série, accès Mes défis, statistiques, tasbih (M5).
 */
import { rowDir } from '../../ui/direction';
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { STABILIZE_SUCCESS, STABILIZE_WINDOW, addDays, dayKey, prayerStreak, type Goal } from '@irtiqa/core';
import { Hero, Icon, ListGroup, LinkRow, Notice, PhotoBand, Progress, Row, Screen, Section, T, radius, shadow, space, type IconName } from '../../ui';
import { evaluations, refreshGoals, useApp } from '../../state/store';
import { successByType } from '../../features/goals/success';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';

const TYPE_ICON: Record<Goal['type'], IconName> = { prayer: 'prayer', dhikr: 'beads', quran: 'book', sunna: 'moon' };

export default function Goals() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const goals = useApp((s) => s.goals);
  const prayerDays = useApp((s) => s.prayerDays);
  const today = dayKey(now());
  useEffect(() => refreshGoals(successByType()), [today]);
  const streak = useMemo(() => prayerStreak(evaluations(), today), [prayerDays, today]);
  const success = useMemo(() => successByType(), [goals, prayerDays, today]);
  const okDays = (type: Goal['type']) => {
    let n = 0;
    for (let i = 0; i < STABILIZE_WINDOW; i++) if (success[type]?.get(addDays(today, -i))) n++;
    return n;
  };

  const header = (
    <Hero photo="pathFlowers" height={250} label={t('goals.title')}>
      <T v="display" onPhoto>{t('goals.title')}</T>
      <Row gap={space.s}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="flame" size={18} color="#FFFFFF" />
        </View>
        <T onPhoto v="h2" testID="prayer-streak">{t('goals.streak', { n: streak })}</T>
      </Row>
    </Hero>
  );

  return (
    <Screen testID="screen-s12" tabbed header={header} gap={space.xxl}>
      <Notice icon="layers">{t('goals.hierarchy')}</Notice>

      <View>
        {goals.map((g, i) => {
          const last = i === goals.length - 1;
          const active = g.status === 'active';
          const stable = g.status === 'stabilized';
          const locked = g.status === 'locked';
          const n = okDays(g.type);
          const node = stable ? th.c.primary : active ? th.c.surface : th.c.surfaceAlt;
          return (
            <View key={g.id} style={{ flexDirection: rowDir(th.rtl), gap: space.m }}>
              <View style={{ alignItems: 'center', width: 44 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: node, alignItems: 'center', justifyContent: 'center', borderWidth: active ? 2 : 0, borderColor: th.c.primary }}>
                  <Icon name={stable ? 'check' : locked ? 'lock' : TYPE_ICON[g.type]} size={20} color={stable ? th.c.onPrimary : active ? th.c.primary : th.c.textMuted} stroke={stable ? 2.4 : 1.75} />
                </View>
                {!last ? <View style={{ flex: 1, width: 2, backgroundColor: stable ? th.c.primary : th.c.hairline, marginVertical: 4, minHeight: 20 }} /> : null}
              </View>
              <View
                testID={`goal-${g.type}`}
                style={[
                  { flex: 1, borderRadius: radius.l, padding: space.l, marginBottom: last ? 0 : space.m, gap: space.s },
                  active ? { backgroundColor: th.c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, ...shadow(2, th.dark) } : { backgroundColor: 'transparent', opacity: locked ? 0.7 : 1 },
                ]}
              >
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="h2">{t(`goals.type.${g.type}`)}</T>
                  <View style={{ backgroundColor: active ? th.c.chip : stable ? th.c.chip : th.c.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
                    <T v="small" color={active || stable ? th.c.onChip : th.c.textMuted} testID={`goal-status-${g.type}`}>{t(`goals.status.${g.status}`)}</T>
                  </View>
                </Row>
                {!locked ? <T v="muted">{t(`goals.target.${g.type}`, { n: g.target })}</T> : null}
                {active ? (
                  <View style={{ gap: 6 }}>
                    <Progress value={n / STABILIZE_SUCCESS} />
                    <T v="small">{`${n} / ${STABILIZE_SUCCESS} · ${t('ui.last14')}`}</T>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      <Row gap={space.m}>
        <View style={{ flex: 1 }}>
          <PhotoBand photo="forestPath" height={170} onPress={() => router.push('/struggles')} testID="goals-struggles" label={t('goals.challenges')}>
            <Icon name="lock" size={20} color="#FFFFFF" />
            <T v="h2" onPhoto>{t('goals.challenges')}</T>
            <T v="small" onPhoto>{t('ui.privateLabel')}</T>
          </PhotoBand>
        </View>
        <View style={{ flex: 1 }}>
          <PhotoBand photo="mountainTrail" height={170} onPress={() => router.push('/stats')} testID="goals-stats" label={t('goals.stats')}>
            <Icon name="chart" size={20} color="#FFFFFF" />
            <T v="h2" onPhoto>{t('goals.stats')}</T>
            <T v="small" onPhoto>{t('ui.thisWeek')}</T>
          </PhotoBand>
        </View>
      </Row>

      <Section>
        <ListGroup>
          <LinkRow testID="goals-tasbih" icon="beads" label={t('tasbih.title')} onPress={() => router.push('/tasbih')} />
        </ListGroup>
      </Section>
    </Screen>
  );
}
