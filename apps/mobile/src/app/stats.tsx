/** S19 — statistiques (M10) : taux par prière, dhikr et Coran de la semaine. 30 jours gratuits, sans classement. */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PRAYERS, addDays, dailyTotals, dayKey, pagesReadOn, prayerRates } from '@irtiqa/core';
import { Card, EmptyState, Hero, Icon, Progress, Row, Screen, Section, Stat, T, TopBar, WeekBars, radius, shadow, space } from '../ui';
import { useApp } from '../state/store';
import { now } from '../lib/time';
import { useTheme } from '../lib/theme';

export default function Stats() {
  const { t } = useTranslation();
  const th = useTheme();
  const prayerDays = useApp((s) => s.prayerDays);
  const dhikr = useApp((s) => s.dhikrDays);
  const reading = useApp((s) => s.reading);
  const level = useApp((s) => s.practice?.level ?? 'beginner');
  const today = dayKey(now());
  const rates = useMemo(() => prayerRates(Object.values(prayerDays), today, level), [prayerDays, today, level]);
  const week = dailyTotals(dhikr, today, 7);
  const pages = reading ? [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + pagesReadOn(reading, addDays(today, -i)), 0) : 0;
  const empty = Object.keys(prayerDays).length === 0 && dhikr.length === 0;
  const avg = Math.round(PRAYERS.reduce((a, p) => a + (rates[p] ?? 0), 0) / PRAYERS.length);
  const dhikrTotal = week.reduce((a, w) => a + w.count, 0);
  const dayLabel = (d: string) => new Intl.DateTimeFormat(th.locale === 'ar' ? 'ar-u-nu-latn' : th.locale, { weekday: 'narrow' }).format(new Date(`${d}T12:00:00`));

  const header = (
    <Hero photo="mountainTrail" height={190} overlap={40} top={<TopBar onPhoto />} label={t('stats.title')}>
      <T v="display" onPhoto>{t('stats.title')}</T>
    </Hero>
  );

  return (
    <Screen testID="screen-s19" header={header} gap={space.xxl}>
      <Row gap={space.m} style={{ marginTop: -52, backgroundColor: th.c.surface, borderRadius: radius.xl, padding: space.xl, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, ...shadow(2, th.dark) }}>
        <Stat icon="prayer" value={`${avg} %`} label={t('ui.ringPrayers')} />
        <Stat icon="beads" value={String(dhikrTotal)} label={t('ui.ringDhikr')} />
        <Stat icon="book" value={String(pages)} label={t('ui.pagesWeek')} />
      </Row>

      {empty ? <EmptyState testID="stats-empty" icon="chart" title={t('stats.noData')} /> : null}

      <Section title={t('stats.prayerRate')}>
        <Card padding={space.xl}>
          <View style={{ gap: space.l }}>
            {PRAYERS.map((p) => (
              <View key={p} style={{ gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T style={{ fontFamily: th.font.medium }}>{t(`prayer.${p}`)}</T>
                  <T testID={`rate-${p}`} style={{ fontFamily: th.font.bold }}>{`${rates[p] ?? 0} %`}</T>
                </Row>
                <Progress value={(rates[p] ?? 0) / 100} />
              </View>
            ))}
          </View>
        </Card>
      </Section>

      <Section title={t('stats.dhikrWeek')}>
        <Card padding={space.xl}>
          <WeekBars values={week.map((w) => w.count)} labels={week.map((w) => dayLabel(w.day))} />
        </Card>
      </Section>

      <Card tone="alt">
        <Row gap={space.m}>
          <Icon name="book" size={22} color={th.c.primary} />
          <T testID="stats-quran" style={{ flex: 1 }}>{t('stats.quranWeek', { n: pages })}</T>
        </Row>
      </Card>
      <T v="small" center>{t('stats.free30')}</T>
    </Screen>
  );
}
