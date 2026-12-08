/** S13 — Mes défis : liste privée, protection par PIN, ajout. Données uniquement sur ce téléphone (C0). */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TRACKING } from '@irtiqa/core';
import { Badge, Button, Card, EmptyState, Field, Hero, Icon, PressScale, Row, Screen, Section, T, TopBar, radius, shadow, space } from '../../ui';
import { checkinStats, setPin, streakOf, useM4 } from '../../features/struggles/store';
import { useTheme } from '../../lib/theme';

export default function Struggles() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const struggles = useM4((s) => s.struggles);
  useM4((s) => s.relapses);
  useM4((s) => s.checkins);
  const hasPin = useM4((s) => !!s.lock.pinHash);
  const [pin, setPinValue] = useState('');
  const [pinErr, setPinErr] = useState(false);
  const active = struggles.filter((s) => s.active);

  const savePin = async () => {
    try {
      await setPin(pin);
      setPinValue('');
      setPinErr(false);
    } catch {
      setPinErr(true);
    }
  };

  const header = (
    <Hero photo="forestPath" height={210} top={<TopBar onPhoto />} label={t('struggles.title')}>
      <Badge tone="photo" icon="lock" label={t('ui.onThisPhone')} />
      <T v="display" onPhoto>{t('struggles.title')}</T>
    </Hero>
  );

  return (
    <Screen testID="screen-s13" header={header} gap={space.xxl}>
      <Row gap={space.m} style={{ alignItems: 'flex-start' }}>
        <Icon name="shield" size={20} color={th.c.primary} />
        <T v="small" testID="m4-private" style={{ flex: 1 }}>{t('struggles.private')}</T>
      </Row>

      {active.length === 0 ? <EmptyState icon="leaf" title={t('ui.emptyStrugglesTitle')} body={t('ui.emptyStrugglesBody')} /> : null}

      <View style={{ gap: space.m }}>
        {active.map((s) => {
          const mode = TRACKING[s.type];
          const st = checkinStats(s.id);
          const n = mode === 'streak' ? streakOf(s) : mode === 'cumulative' ? st.cumulative : mode === 'checkin_streak' ? st.streak : null;
          const value = mode === 'streak' ? t('struggles.days', { n: streakOf(s) }) : mode === 'cumulative' ? t('struggles.cumulative', { n: st.cumulative }) : mode === 'checkin_streak' ? t('struggles.days', { n: st.streak }) : t('struggles.mood');
          const name = s.label ?? t(`struggleType.${s.type}`);
          return (
            <PressScale key={s.id} testID={`struggle-${s.type}`} onPress={() => router.push(`/struggles/${s.id}`)} label={name}>
              <Row gap={space.l} style={{ backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, ...shadow(1, th.dark) }}>
                <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: th.c.chip, alignItems: 'center', justifyContent: 'center' }}>
                  {n !== null ? <T v="h1" style={{ fontFamily: th.font.display }}>{String(n)}</T> : <Icon name="heart" size={24} color={th.c.primary} />}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="h2">{name}</T>
                  <T v="accent" style={{ fontSize: 14 * th.scale }}>{value}</T>
                  {mode === 'streak' ? <T v="small">{t('struggles.record', { n: s.record_days })}</T> : null}
                </View>
                <Icon name="chevron" size={18} color={th.c.textMuted} flipRtl />
              </Row>
            </PressScale>
          );
        })}
      </View>

      <Button testID="m4-add" icon="plus" title={t('struggles.add')} onPress={() => router.push('/struggles/new')} />

      {!hasPin ? (
        <Section>
          <Card tone="alt" padding={space.xl}>
            <Row gap={space.m}>
              <Icon name="lock" size={22} color={th.c.primary} />
              <T v="h2" style={{ flex: 1 }}>{t('struggles.setPin')}</T>
            </Row>
            <Field testID="m4-setpin" label={t('struggles.pin')} secureTextEntry keyboardType="number-pad" maxLength={6} value={pin} onChangeText={(v) => setPinValue(v.replace(/\D/g, ''))} error={pinErr ? t('struggles.pin') : null} />
            <Button small kind="secondary" testID="m4-setpin-save" title={t('common.save')} onPress={savePin} disabled={pin.length < 4} />
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
