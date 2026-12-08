/**
 * S08 — Prières du jour (M2), version simplifiée (v3).
 * Une liste de 5 prières : gros bouton rond à cocher (= « J'ai prié », statut calculé selon l'heure, M2-F3),
 * appui long sur la ligne = correction (M2-F4). Les options avancées (modes Voyage / Pause / Examens M2-F5,
 * regroupement, Qibla, calendrier) sont repliées sous « Plus d'options » (ouvertes d'office si un mode est actif).
 * Shaf' et Witr, avertissement polaire. Aucun compteur de prières dues (M2-F6).
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { addDays, coachMessage, dayKey, displayedStatus, nextPrayer, prayerStreak, type ActiveMode, type PrayerName, type PrayerStatus, type PrayerWindow } from '@irtiqa/core';
import {
  Appear, Button, Chip, EmptyState, Hero, Icon, LinkRow, ListGroup, Notice, PressScale, Row, Screen, Section, T, Toggle, radius, shadow, space, type IconName,
} from '../../ui';
import { evaluations, markPrayer, setMode, setShafWitr, useApp } from '../../state/store';
import { useNow, usePrayerDays } from '../../features/prayers/hooks';
import { useCityName } from '../../features/city/useCityName';
import { formatDate, formatTime } from '../../lib/time';
import { useTheme } from '../../lib/theme';

const MODES: ActiveMode[] = ['none', 'travel', 'pause', 'exams'];
const MODE_ICON: Record<ActiveMode, IconName> = { none: 'leaf', travel: 'plane', pause: 'pause', exams: 'book' };
const STATUSES: PrayerStatus[] = [3, 2, 1, 0, 4];
const PRAYER_ICON: Record<PrayerName, IconName> = { fajr: 'sunrise', dhuhr: 'sun', asr: 'sun', maghrib: 'sunset', isha: 'moon' };

export default function Prayers() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const t0 = useNow();
  const { days, today } = usePrayerDays(2);
  const practice = useApp((s) => s.practice);
  const prayerDays = useApp((s) => s.prayerDays);
  const city = useCityName();
  const [correcting, setCorrecting] = useState<string | null>(null);
  const [combine, setCombine] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const mode = practice?.activeMode ?? 'none';
  const [more, setMore] = useState(mode !== 'none');

  const dayT = days[0];
  // Isha d'hier reste validable jusqu'à Fajr (créneau Isha → Fajr du lendemain)
  const yesterday = addDays(today, -1);
  const next = useMemo(() => nextPrayer(days, t0), [days, t0]);
  const streak = useMemo(() => prayerStreak(evaluations(), today), [prayerDays, today]);

  if (!dayT) {
    return (
      <Screen testID="screen-s08" tabbed>
        <T v="title">{t('prayers.title')}</T>
        <EmptyState
          icon="pin"
          title={t('prayers.noCity')}
          action={<Button testID="prayers-choose-city" icon="search" title={t('onboarding.step3.chooseCity')} onPress={() => router.push('/settings/city')} />}
        />
      </Screen>
    );
  }

  const validate = (w: PrayerWindow, day: string) => {
    const st = markPrayer(w, day, { combined: mode === 'travel' && combine });
    setNotice(st === 0 ? t('prayers.noReproach') : null);
  };

  const info = dayT.windows.map((w) => {
    const day = dayKey(w.start) < today ? yesterday : today;
    const status = displayedStatus(prayerDays[day] ?? null, w, t0);
    return { w, day, status, started: t0 >= w.start, current: t0 >= w.start && t0 < w.end };
  });
  const done = info.filter((x) => x.status !== null && x.status > 0).length;
  const openNow = info.some((x) => x.current && x.status === null);
  const coach = practice && mode !== 'pause'
    ? coachMessage({ level: practice.level, q1: practice.questionnaire?.q1 ?? null, doneToday: done, totalToday: info.length, doneYesterday: null, streak, openNow })
    : null;

  const rowFor = ({ w, day, status, started, current }: (typeof info)[number]) => {
    const key = `${day}-${w.name}`;
    const label = t(w.jumuah ? 'prayer.jumuah' : `prayer.${w.name}`);
    const isDone = status !== null && status > 0;
    const isNext = next?.name === w.name && dayKey(next.start) === dayKey(w.start);
    const highlight = current && !isDone;
    return (
      <View
        key={key}
        style={[
          { backgroundColor: highlight ? th.c.tintPrayer : th.c.surface, borderRadius: radius.l, padding: space.m, paddingStart: space.l },
          highlight ? shadow(1, th.dark) : { borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline },
        ]}
      >
        <Row gap={space.m}>
          <Pressable
            testID={`prayer-${w.name}`}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${formatTime(w.start, th.locale)} ${status === null ? t('status.none') : t(`status.${status}`)}`}
            accessibilityHint={t('prayers.swipeHint')}
            onPress={() => started && status === null && validate(w, day)}
            onLongPress={() => setCorrecting(correcting === key ? null : key)}
            style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1, minHeight: 52, justifyContent: 'center' })}
          >
            <Row gap={space.m}>
              <Icon name={PRAYER_ICON[w.name]} size={22} color={isDone ? th.c.primary : th.c.textMuted} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row gap={space.s}>
                  <T v="h2" style={{ fontSize: 19 * th.scale }}>{label}</T>
                  {highlight ? (
                    <View style={{ backgroundColor: th.c.primary, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <T v="small" color={th.c.onPrimary} style={{ fontFamily: th.font.bold }}>{t('ui.now')}</T>
                    </View>
                  ) : null}
                  {isNext && !current ? (
                    <View style={{ backgroundColor: th.c.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <T v="small">{t('ui.upcoming')}</T>
                    </View>
                  ) : null}
                </Row>
                {status !== null ? (
                  <T v="small" testID={`status-${w.name}`} color={status >= 2 ? th.c.success : th.c.textMuted} style={{ fontFamily: th.font.medium }}>{t(`status.${status}`)}</T>
                ) : started ? (
                  <T v="small">{formatTime(w.start, th.locale)}</T>
                ) : null}
              </View>
            </Row>
          </Pressable>
          <CheckButton
            done={isDone}
            missed={status === 0}
            enabled={started && status === null}
            testID={started && status === null ? `mark-${w.name}` : undefined}
            time={formatTime(w.start, th.locale)}
            label={t('prayers.checkA11y', { name: label })}
            onPress={() => validate(w, day)}
            onLongPress={() => setCorrecting(correcting === key ? null : key)}
          />
        </Row>
        {correcting === key ? (
          <Appear>
            <View testID={`correct-${w.name}`} style={{ marginTop: space.m, gap: space.s, padding: space.m, borderRadius: radius.m, backgroundColor: th.c.surfaceAlt }}>
              <T v="small">{t('prayers.correctTitle', { name: label })}</T>
              <Row wrap>
                {STATUSES.map((s) => (
                  <Chip key={s} testID={`set-${w.name}-${s}`} label={t(`status.${s}`)} selected={status === s} onPress={() => { markPrayer(w, day, { status: s }); setCorrecting(null); }} />
                ))}
                <Chip testID={`clear-${w.name}`} icon="undo" label={t('prayers.clear')} onPress={() => { markPrayer(w, day, { status: null }); setCorrecting(null); }} />
              </Row>
            </View>
          </Appear>
        ) : null}
      </View>
    );
  };

  const header = (
    <Hero photo="archesLight" height={190} overlay="full" label={t('prayers.title')}>
      <T v="small" onPhoto>{`${formatDate(t0, th.locale)}${city ? ` · ${city}` : ''}`}</T>
      <T v="display" onPhoto>{t('prayers.title')}</T>
      {next ? (
        <Row gap={6}>
          <Icon name="clock" size={16} color="#FFFFFF" />
          <T onPhoto testID="next-line">{t('prayers.next', { name: t(next.jumuah ? 'prayer.jumuah' : `prayer.${next.name}`), time: formatTime(next.start, th.locale) })}</T>
        </Row>
      ) : null}
    </Hero>
  );

  const coachText =
    coach && (coach.key === 'basics' || coach.key === 'startOne' || coach.key === 'restart')
      ? { tone: 'gold' as const, icon: 'heart' as IconName, text: `${t(`coach.${coach.key}Title`)} ${t(`coach.${coach.key}`)}` }
      : coach?.key === 'allDone'
        ? { tone: 'success' as const, icon: 'check' as IconName, text: `${t('coach.allDoneTitle')} ${t('coach.allDone')}` }
        : null;

  return (
    <Screen testID="screen-s08" tabbed header={header} gap={space.xl}>
      {dayT.fallbackLat !== null ? <Notice testID="polar-notice" icon="globe">{t('prayers.polar', { lat: dayT.fallbackLat })}</Notice> : null}
      {notice ? <Notice tone="gold" icon="heart" testID="no-reproach">{notice}</Notice> : null}

      {/* compteur du jour : 5 pastilles */}
      <Row style={{ justifyContent: 'space-between' }} testID="prayers-today">
        <T v="h1">{t('ui.prayedOf', { done, total: info.length })}</T>
        <Row gap={6}>
          {info.map((x) => (
            <View key={x.w.name} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: x.status !== null && x.status > 0 ? th.c.primary : th.c.surfaceAlt }} />
          ))}
        </Row>
      </Row>

      {coachText ? <Notice tone={coachText.tone} icon={coachText.icon} testID="prayers-coach">{coachText.text}</Notice> : null}

      <View style={{ gap: space.s }}>
        {info.map(rowFor)}
        <T v="small" center>{t('prayers.swipeHint')}</T>
      </View>

      {practice?.objectives.shafWitr ? (
        <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, paddingHorizontal: space.l, paddingVertical: space.s, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
          <Toggle testID="shaf-witr" icon="moon" label={t('prayers.shafWitr')} value={!!prayerDays[today]?.shaf_witr} onChange={(v) => setShafWitr(today, v)} />
        </View>
      ) : null}

      <PressScale testID="prayers-more" onPress={() => setMore(!more)} label={t(more ? 'ui.lessOptions' : 'ui.moreOptions')}>
        <Row gap={space.s} style={{ justifyContent: 'center', paddingVertical: space.s }}>
          <T style={{ color: th.c.primary, fontFamily: th.font.bold }}>{t(more ? 'ui.lessOptions' : 'ui.moreOptions')}</T>
          <View style={{ transform: [{ rotate: more ? '-90deg' : '90deg' }] }}>
            <Icon name="chevron" size={18} color={th.c.primary} />
          </View>
        </Row>
      </PressScale>

      {more ? (
        <Appear>
          <View style={{ gap: space.xl }}>
            <Section title={t('ui.situation')}>
              <T v="muted">{t('prayers.mode', { mode: t(`modes.${mode}`) })}</T>
              <Row wrap>
                {MODES.map((m) => (
                  <Chip key={m} testID={`mode-${m}`} icon={MODE_ICON[m]} label={t(`modes.${m}`)} selected={mode === m} onPress={() => setMode(m, m === 'none' ? null : addDays(today, m === 'pause' ? 7 : 3))} />
                ))}
              </Row>
              {mode === 'pause' ? <Notice>{t('modes.pauseHint')}</Notice> : null}
              {mode !== 'none' && practice?.modeUntil ? <T v="small">{t('modes.until', { date: practice.modeUntil })}</T> : null}
              {mode === 'travel' ? <Toggle testID="combine" icon="layers" label={t('prayers.combine')} value={combine} onChange={setCombine} /> : null}
            </Section>
            <ListGroup>
              <LinkRow testID="open-qibla" icon="compass" label={t('prayers.qibla')} onPress={() => router.push('/qibla')} />
              <LinkRow testID="open-calendar" icon="calendar" label={t('prayers.calendar')} onPress={() => router.push('/calendar')} />
              <LinkRow icon="settings" label={t('profile.prayerSettings')} onPress={() => router.push('/settings/prayer')} />
            </ListGroup>
          </View>
        </Appear>
      ) : null}
    </Screen>
  );
}

/** Gros bouton rond à cocher : vide (à faire), coché (fait), « pas prié » (correction) ; heure si pas encore l'heure. */
function CheckButton({ done, missed, enabled, testID, time, label, onPress, onLongPress }: { done: boolean; missed: boolean; enabled: boolean; testID?: string; time: string; label: string; onPress: () => void; onLongPress: () => void }) {
  const th = useTheme();
  const { t } = useTranslation();
  if (!done && !enabled && !missed) {
    // à venir : on affiche l'heure, pas de bouton (une prière future n'est pas validable)
    return (
      <View accessible accessibilityLabel={`${t('prayers.notYet')} · ${time}`} style={{ minWidth: 56, alignItems: 'center' }}>
        <T style={{ fontFamily: th.font.heavy, fontSize: 18 * th.scale }}>{time}</T>
      </View>
    );
  }
  const bg = done ? th.c.primary : missed ? th.c.surfaceAlt : th.c.surface;
  return (
    <PressScale testID={testID} onPress={enabled ? onPress : onLongPress} onLongPress={onLongPress} label={label}>
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: done ? 0 : 2.5, borderColor: missed ? th.c.border : th.c.primary }}>
        {done ? <Icon name="check" size={28} color={th.c.onPrimary} stroke={2.8} /> : missed ? <Icon name="undo" size={20} color={th.c.textMuted} /> : null}
      </View>
    </PressScale>
  );
}
