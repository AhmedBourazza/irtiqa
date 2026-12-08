/** S21 — Coran : objectif du jour, reprise au marque-page, liste des 114 sourates (hors ligne). */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { dayKey, pagesReadOn } from '@irtiqa/core';
import { Button, EmptyState, Field, Hero, Icon, Ring, Row, Screen, Section, T, radius, shadow, space } from '../../ui';
import { useApp } from '../../state/store';
import { firstPageOf, suras } from '../../lib/quran';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';

export default function QuranTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const reading = useApp((s) => s.reading);
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return suras().filter((s) => !n || String(s.index) === n || s.tname.toLowerCase().includes(n) || s.ename.toLowerCase().includes(n) || s.name.includes(q.trim()));
  }, [q]);
  const today = dayKey(now());
  const done = reading ? pagesReadOn(reading, today) : 0;
  const target = reading?.pages_per_day ?? 1;
  const bookmark = reading?.bookmark_page ?? 1;

  const header = (
    <Hero photo="quran" height={190} overlap={56} label={t('quran.title')}>
      <T onPhoto style={{ fontFamily: th.font.quran, fontSize: 20 * th.scale }}>القرآن الكريم</T>
      <T v="display" onPhoto>{t('quran.title')}</T>
    </Hero>
  );

  return (
    <Screen testID="screen-s21" tabbed header={header} gap={space.xxl}>
      <View style={{ marginTop: -56, backgroundColor: th.c.surface, borderRadius: radius.xl, padding: space.xl, gap: space.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, ...shadow(2, th.dark) }}>
        <Row gap={space.l}>
          <Ring value={done / target} size={72} stroke={7} label={t('quran.todayTarget', { done, target })}>
            <T v="h2" style={{ fontFamily: th.font.bold }}>{`${done}/${target}`}</T>
          </Ring>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="eyebrow">{t('home.todayGoal')}</T>
            <T testID="quran-today">{t('quran.todayTarget', { done, target })}</T>
            <Row gap={6}>
              <Icon name="bookmark" size={14} color={th.c.accent} />
              <T v="small">{t('quran.page', { n: bookmark })}</T>
            </Row>
          </View>
        </Row>
        <Button testID="quran-resume" icon="book" title={t('quran.resume', { n: bookmark })} onPress={() => router.push(`/reader/${bookmark}`)} />
      </View>

      <Section title={t('quran.surahs')}>
        <Field label={t('ui.searchSurah')} icon="search" testID="sura-search" value={q} onChangeText={setQ} />
        {list.length === 0 ? <EmptyState icon="search" title={t('onboarding.city.noResult')} /> : null}
        <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, overflow: 'hidden' }}>
          {list.map((s, i) => (
            <Pressable
              key={s.index}
              testID={`sura-${s.index}`}
              onPress={() => router.push(`/reader/${firstPageOf(s.index)}`)}
              accessibilityRole="button"
              accessibilityLabel={s.tname}
              style={({ pressed }) => ({ backgroundColor: pressed ? th.c.surfaceAlt : 'transparent' })}
            >
              <Row gap={space.m} style={{ paddingHorizontal: space.l, paddingVertical: space.m, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: th.c.hairline }}>
                <View style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ position: 'absolute', width: 30, height: 30, borderRadius: 8, borderWidth: 1.25, borderColor: th.c.gold, transform: [{ rotate: '45deg' }] }} />
                  <T v="small" style={{ fontFamily: th.font.bold, color: th.c.text }}>{String(s.index)}</T>
                </View>
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: th.font.medium }}>{th.locale === 'ar' ? s.name : s.tname}</T>
                  <T v="small">{`${th.locale === 'en' ? `${s.ename} · ` : ''}${t('quran.verses', { n: s.ayas })}`}</T>
                </View>
                <T style={{ fontFamily: th.font.quran, fontSize: 21 * th.scale, color: th.c.primary }}>{s.name}</T>
              </Row>
            </Pressable>
          ))}
        </View>
      </Section>
    </Screen>
  );
}
