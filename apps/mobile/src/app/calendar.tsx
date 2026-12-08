/** S10 — Calendrier hégirien (M7) : date du jour, mois en cours, événements, jeûnes recommandés (opt-in). */
import { rowDir } from '../ui/direction';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIJRI_MONTHS, addDays, dayKey, fastsForDay, isEidAlAdha, isEidAlFitr, isRamadan, toHijri, validateOffset } from '@irtiqa/core';
import { Badge, Chip, Hero, Icon, Notice, Row, Screen, Section, T, Toggle, TopBar, radius, shadow, space } from '../ui';
import { setFasted, updateSettings, useApp } from '../state/store';
import { formatDate, now } from '../lib/time';
import { useTheme } from '../lib/theme';

export default function Calendar() {
  const { t } = useTranslation();
  const th = useTheme();
  const settings = useApp((s) => s.settings);
  const level = useApp((s) => s.practice?.level ?? 'beginner');
  const paused = useApp((s) => s.practice?.activeMode === 'pause');
  const fasting = useApp((s) => s.fasting);
  const today = dayKey(now());
  const offset = settings.hijriOffset;
  const h = toHijri(today, offset);
  const monthName = (m: number) => t(`hijri.${HIJRI_MONTHS[m - 1]}`);

  // jours du mois hégirien en cours
  const days = useMemo(() => {
    const out: { day: string; hd: number }[] = [];
    const first = addDays(today, -(h.day - 1));
    for (let i = 0; i < 30; i++) {
      const d = addDays(first, i);
      const hh = toHijri(d, offset);
      if (hh.month !== h.month) break;
      out.push({ day: d, hd: hh.day });
    }
    return out;
  }, [today, offset, h.day, h.month]);

  const todaysFasts = fastsForDay(today, h, level, settings.fastingOptIn, paused);
  const ev = isRamadan(h) ? t('calendar.ramadan') : isEidAlFitr(h) ? t('calendar.eidFitr') : isEidAlAdha(h) ? t('calendar.eidAdha') : null;

  const header = (
    <Hero photo="nightMinaret" height={250} top={<TopBar onPhoto />} label={t('calendar.title')}>
      <T v="eyebrow" onPhoto>{t('calendar.title')}</T>
      <T v="display" onPhoto testID="hijri-today">{t('calendar.today', { date: `${h.day} ${monthName(h.month)} ${h.year}` })}</T>
      <T onPhoto v="small">{formatDate(now(), th.locale)}</T>
      {ev ? <Badge tone="photo" icon="moon" testID="hijri-event" label={ev} /> : null}
    </Hero>
  );

  return (
    <Screen testID="screen-s10" header={header} gap={space.xxl}>
      <Section title={`${monthName(h.month)} ${h.year}`}>
        <View style={{ backgroundColor: th.c.surface, borderRadius: radius.xl, padding: space.m, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, ...shadow(1, th.dark) }}>
          <View style={{ flexDirection: rowDir(th.rtl), flexWrap: 'wrap' }}>
            {days.map((d) => {
              const hh = toHijri(d.day, offset);
              const f = fastsForDay(d.day, hh, level, settings.fastingOptIn, paused);
              const isToday = d.day === today;
              const fasted = Object.keys(fasting).some((k) => k.startsWith(`${d.day}|`) && fasting[k]?.done);
              return (
                <View key={d.day} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 3 }}>
                  <View
                    testID={`hday-${d.hd}`}
                    style={{
                      flex: 1, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center',
                      backgroundColor: isToday ? th.c.primary : f.length ? th.c.chip : 'transparent',
                    }}
                  >
                    <T v="small" style={{ color: isToday ? th.c.onPrimary : th.c.text, fontFamily: isToday ? th.font.bold : th.font.regular }}>{String(d.hd)}</T>
                    {fasted ? <View style={{ position: 'absolute', bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: isToday ? th.c.onPrimary : th.c.gold }} /> : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </Section>

      {todaysFasts.map((k) => {
        const done = !!fasting[`${today}|${k}`]?.done;
        return (
          <Row key={k} testID={`fast-${k}`} gap={space.m} style={{ backgroundColor: th.c.deep, borderRadius: radius.l, padding: space.l }}>
            <Icon name="moon" size={22} color={th.c.gold} />
            <T color={th.c.onDeep} style={{ flex: 1 }}>{t(`calendar.fast.${k}`)}</T>
            <Chip testID={`fasted-${k}`} label={done ? t('calendar.fastedDone') : t('calendar.fasted')} selected={done} onPress={() => setFasted(today, k, !done)} />
          </Row>
        );
      })}

      <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, paddingHorizontal: space.l, paddingVertical: space.s, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
        <Toggle testID="fasting-optin" icon="moon" label={t('calendar.optIn')} value={settings.fastingOptIn} onChange={(v) => updateSettings({ fastingOptIn: v })} disabled={level === 'beginner'} />
      </View>

      <Section title={t('calendar.offset', { n: offset })}>
        <Row wrap>
          {[-2, -1, 0, 1, 2].filter(validateOffset).map((o) => (
            <Chip key={o} testID={`offset-${o}`} label={o > 0 ? `+${o}` : String(o)} selected={offset === o} onPress={() => updateSettings({ hijriOffset: o })} />
          ))}
        </Row>
        <Notice>{t('calendar.approx')}</Notice>
      </Section>
    </Screen>
  );
}
