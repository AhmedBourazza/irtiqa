/**
 * S07 — Accueil (v3, ton « chill & casual »).
 * Héros photo selon la prochaine prière (salut, date grégorienne + hégirienne, ville, profil) et compte à rebours ;
 * coach bienveillant (habitude de la prière, sans culpabilisation) ; « Ta journée » en tuiles pastel
 * (prières, dhikr, Coran, objectif 12/14) ; proposition d'adaptation ; focus du jour ; inspiration
 * (verset Tanzil, mot du jour, hadith marqué « à valider ») ; raccourcis ; aide.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  HIJRI_MONTHS, PRAYERS, STABILIZE_SUCCESS, STABILIZE_WINDOW, addDays, coachMessage, displayedStatus, nextPrayer, pagesReadOn, prayerStreak, toHijri, type Proposal,
} from '@irtiqa/core';
import { hadithForDay } from '@irtiqa/content';
import {
  Appear, Badge, Card, Hero, Icon, IconButton, PhotoBand, Progress, PressScale, Row, Screen, Section, T, Tile, radius, space, type IconName,
} from '../../ui';
import { currentTasbih, evaluations, runProposalEngine, useApp } from '../../state/store';
import { useNow, usePrayerDays } from '../../features/prayers/hooks';
import { ProposalCard } from '../../features/prayers/ProposalCard';
import { successByType } from '../../features/goals/success';
import { useCityName } from '../../features/city/useCityName';
import { wordOfDay } from '../../lib/aiPack';
import { formatDate, formatTime } from '../../lib/time';
import { dayIndex } from '../../lib/day';
import { localizeHadithRef } from '../../lib/refs';
import { suras, verseOfDay } from '../../lib/quran';
import { useTheme } from '../../lib/theme';

function moment(d: Date): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = d.getHours();
  return h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : h < 22 ? 'evening' : 'night';
}

export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const t0 = useNow();
  const { days, today } = usePrayerDays(2);
  const practice = useApp((s) => s.practice);
  const prayerDays = useApp((s) => s.prayerDays);
  const row = prayerDays[today] ?? null;
  const tasbih = useApp((s) => s.tasbih);
  const reading = useApp((s) => s.reading);
  const goals = useApp((s) => s.goals);
  const createdAt = useApp((s) => s.profile?.createdAt);
  const hijriOffset = useApp((s) => s.settings.hijriOffset);
  const city = useCityName();
  const [proposal, setProposal] = useState<Proposal | null>(null);

  useEffect(() => {
    currentTasbih();
    setProposal(runProposalEngine());
  }, [today]);

  const next = useMemo(() => nextPrayer(days, t0), [days, t0]);
  const todayWindows = days[0]?.windows ?? [];
  const done = todayWindows.filter((w) => {
    const s = displayedStatus(row, w, t0);
    return s !== null && s > 0;
  }).length;
  const openNow = todayWindows.some((w) => t0 >= w.start && t0 < w.end && displayedStatus(row, w, t0) === null);
  const idx = dayIndex(today);
  const word = wordOfDay(idx);
  const hadith = hadithForDay(idx);
  const verse = verseOfDay(idx);
  const active = goals.find((g) => g.status === 'active');
  const target = practice?.objectives.quranPagesPerDay ?? 0;
  const pagesToday = reading ? pagesReadOn(reading, today) : 0;
  const mins = next ? Math.max(0, Math.round((next.start.getTime() - t0.getTime()) / 60_000)) : 0;
  const h = toHijri(today, hijriOffset);
  const mode = practice?.activeMode ?? 'none';

  // progression vers la prochaine prière : depuis le début du dernier créneau commencé (ou minuit)
  const prevStart = useMemo(() => {
    let p = new Date(t0);
    p.setHours(0, 0, 0, 0);
    for (const d of days) for (const w of d.windows) if (w.start <= t0 && w.start > p) p = w.start;
    return p;
  }, [days, t0]);
  const toNext = next ? (t0.getTime() - prevStart.getTime()) / Math.max(1, next.start.getTime() - prevStart.getTime()) : 0;

  // objectif en cours : jours réussis sur la fenêtre de stabilisation (12 sur 14)
  const goalDays = useMemo(() => {
    if (!active) return 0;
    const m = successByType()[active.type];
    let n = 0;
    for (let i = 0; i < STABILIZE_WINDOW; i++) if (m?.get(addDays(today, -i))) n++;
    return n;
  }, [active, today, row, tasbih, reading]);

  // coach : habitude de la prière (prières d'hier seulement si l'app était déjà utilisée hier)
  const yesterday = addDays(today, -1);
  const usedYesterday = !!createdAt && createdAt.slice(0, 10) <= yesterday;
  const yRow = prayerDays[yesterday];
  const doneYesterday = usedYesterday ? (yRow?.statuses ?? []).filter((s) => s !== null && s > 0).length : null;
  const streak = useMemo(() => prayerStreak(evaluations(), today), [prayerDays, today]);
  const coach = practice && mode !== 'pause'
    ? coachMessage({ level: practice.level, q1: practice.questionnaire?.q1 ?? null, doneToday: done, totalToday: todayWindows.length, doneYesterday, streak, openNow })
    : null;

  const priorityKey = mode === 'pause' || mode === 'travel' || mode === 'exams' ? mode : active?.type ?? 'prayer';
  const priorityText = t(`ui.priority.${priorityKey}`, { n: active?.target ?? 0 });
  const nextName = next ? t(next.jumuah ? 'prayer.jumuah' : `prayer.${next.name}`) : null;
  const countdown = mins < 60 ? t('ui.inMinutes', { m: mins }) : t('prayers.countdown', { h: Math.floor(mins / 60), m: mins % 60 });

  const header = (
    <Hero
      photo={next?.name ?? 'makkahArch'}
      height={330}
      testID="home-hero"
      top={
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="small" onPhoto>{t(`ui.moment.${moment(t0)}`)}</T>
            <T v="title" onPhoto>{t('ui.greeting')}</T>
            <Row gap={6} style={{ marginTop: 2 }}>
              <Icon name="calendar" size={14} color="rgba(255,255,255,0.85)" />
              <T v="small" onPhoto numberOfLines={1} style={{ flexShrink: 1 }}>{`${formatDate(t0, th.locale)} · ${h.day} ${t(`hijri.${HIJRI_MONTHS[h.month - 1]}`)}`}</T>
            </Row>
            {city ? (
              <Row gap={6}>
                <Icon name="pin" size={14} color="rgba(255,255,255,0.85)" />
                <T v="small" onPhoto numberOfLines={1}>{city}</T>
              </Row>
            ) : null}
          </View>
          <IconButton glass icon="user" label={t('ui.openProfile')} testID="home-profile" onPress={() => router.push('/profile')} />
        </Row>
      }
    >
      <PressScale testID="next-prayer" onPress={() => router.push('/prayers')} label={nextName ? t('prayers.next', { name: nextName, time: formatTime(next!.start, th.locale) }) : t('prayers.noCity')}>
        {next && nextName ? (
          <View style={{ gap: space.s }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="eyebrow" onPhoto>{t('ui.nextPrayer')}</T>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
                <T v="small" onPhoto style={{ color: '#FFFFFF', fontFamily: th.font.bold }}>{countdown}</T>
              </View>
            </Row>
            <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <T v="display" onPhoto style={{ fontSize: 46 * th.scale, lineHeight: 52 * th.scale }}>{nextName}</T>
              <T v="title" onPhoto style={{ fontFamily: th.font.heavy }}>{formatTime(next.start, th.locale)}</T>
            </Row>
            <Progress value={toNext} onPhoto height={6} testID="next-progress" />
            {todayWindows.length ? <T v="small" onPhoto testID="home-prayers-count">{t('home.todayPrayers', { done, total: PRAYERS.length })}</T> : null}
          </View>
        ) : (
          <View style={{ gap: space.s }}>
            <T v="h1" onPhoto>{t('prayers.noCity')}</T>
            <Badge tone="photo" icon="pin" label={t('onboarding.step3.chooseCity')} />
          </View>
        )}
      </PressScale>
    </Hero>
  );

  return (
    <Screen testID="screen-s07" tabbed header={header} gap={space.x3}>
      {practice ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge icon="leaf" testID="home-level" label={t('home.level', { level: t(`levels.${practice.level}`) })} />
          {mode !== 'none' ? <Badge tone="gold" icon={mode === 'travel' ? 'plane' : mode === 'pause' ? 'pause' : 'book'} label={t(`modes.${mode}`)} /> : null}
        </Row>
      ) : null}

      {coach ? <CoachCard k={coach.key} n={coach.n} onPress={() => router.push('/prayers')} /> : null}

      <Section title={t('ui.myProgress')} testID="home-progress">
        <View style={{ gap: space.m }}>
          <Row gap={space.m} style={{ alignItems: 'stretch' }}>
            <Tile tone="prayer" icon="prayer" value={`${done}/${PRAYERS.length}`} label={t('ui.ringPrayers')} progress={done / PRAYERS.length} onPress={() => router.push('/prayers')} testID="home-ring-prayers" />
            <Tile
              tone="dhikr"
              icon="beads"
              value={String(tasbih?.count ?? 0)}
              label={t('ui.ringDhikr')}
              progress={tasbih ? tasbih.count / Math.max(1, tasbih.target) : 0}
              onPress={() => router.push('/tasbih')}
              testID="home-tasbih"
              a11y={t('home.tasbihShortcut', { count: tasbih?.count ?? 0, target: tasbih?.target ?? practice?.objectives.istighfarPerDay ?? 33 })}
            />
          </Row>
          <Row gap={space.m} style={{ alignItems: 'stretch' }}>
            <Tile
              tone="quran"
              icon="book"
              value={target > 0 ? `${pagesToday}/${target}` : String(pagesToday)}
              label={t('ui.ringQuran')}
              progress={target > 0 ? pagesToday / target : 0}
              onPress={() => router.push('/quran')}
              testID="home-quran"
              a11y={t('home.quranShortcut', { n: pagesToday, target })}
            />
            <Tile
              tone="goal"
              icon="target"
              value={active ? `${goalDays}/${STABILIZE_SUCCESS}` : '—'}
              label={t('ui.ringGoal')}
              progress={active ? goalDays / STABILIZE_SUCCESS : 0}
              onPress={() => router.push('/goals')}
              testID="home-goal-ring"
            />
          </Row>
        </View>
      </Section>

      {proposal && proposal.decision === 'pending' ? <ProposalCard proposal={proposal} /> : null}

      <Appear delay={120}>
        <PressScale testID="home-priority" onPress={() => router.push('/goals')} label={priorityText}>
          <View style={{ backgroundColor: th.c.deep, borderRadius: radius.xl, padding: space.xl, gap: space.m, overflow: 'hidden' }}>
            {/* formes décoratives pleines (menthe / soleil) */}
            <View style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: th.c.sage, opacity: 0.22, top: -50, end: -40 }} />
            <View style={{ position: 'absolute', width: 70, height: 70, borderRadius: 35, backgroundColor: th.c.gold, opacity: 0.35, bottom: -20, end: 40 }} />
            <Row gap={space.s}>
              <Icon name="sparkle" size={18} color={th.c.gold} />
              <T v="eyebrow" color={th.c.gold}>{t('ui.priorityEyebrow')}</T>
            </Row>
            <T v="h1" color={th.c.onDeep} style={{ lineHeight: 30 * th.scale }}>{priorityText}</T>
            {active ? (
              <T v="small" color={th.c.onDeep} style={{ opacity: 0.85 }}>{`${t('home.todayGoal')} · ${t(`goals.target.${active.type}`, { n: active.target })}`}</T>
            ) : null}
            <Row gap={6}>
              <T v="accent" color={th.c.onDeep} style={{ fontSize: 14 * th.scale, fontFamily: th.font.bold }}>{t('ui.priorityCta')}</T>
              <Icon name="arrow" size={16} color={th.c.onDeep} flipRtl />
            </Row>
          </View>
        </PressScale>
      </Appear>

      <Section title={t('ui.inspiration')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.m, paddingEnd: space.xs }} style={{ marginHorizontal: -20, paddingHorizontal: 20 }}>
          <PhotoBand strong photo="quranWindow" height={250} style={{ width: 290 }} onPress={() => router.push(`/reader/${verse.page}`)} testID="verse-of-day" label={t('ui.verseOfDay')}>
            <T v="eyebrow" onPhoto>{t('ui.verseOfDay')}</T>
            <T onPhoto numberOfLines={4} style={{ fontFamily: th.font.quran, fontSize: 21 * th.scale, lineHeight: 38 * th.scale, textAlign: 'right', writingDirection: 'rtl' }}>{verse.text}</T>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="small" onPhoto>{t('ui.verseRef', { sura: th.locale === 'ar' ? suras()[verse.sura - 1]!.name : suras()[verse.sura - 1]!.tname, aya: verse.aya })}</T>
              <Icon name="arrow" size={16} color="#FFFFFF" flipRtl />
            </Row>
          </PhotoBand>
          <Card testID="word-of-day" tone="dhikr" style={{ width: 260, minHeight: 250, justifyContent: 'space-between' }} padding={space.xl}>
            <View style={{ gap: space.m }}>
              <Icon name="quote" size={26} color={th.dark ? '#B9A8FF' : '#5B45C2'} />
              <T v="eyebrow" color={th.dark ? '#B9A8FF' : '#5B45C2'}>{t('home.wordOfDay')}</T>
              <T testID="word-text" style={{ fontFamily: th.font.bold, fontSize: 20 * th.scale, lineHeight: 28 * th.scale }}>{word.text}</T>
            </View>
          </Card>
          <PhotoBand strong photo="mihrab" height={250} style={{ width: 290 }} testID="hadith-of-day">
            <T v="eyebrow" onPhoto>{t('home.hadithOfDay')}</T>
            <T onPhoto numberOfLines={5} style={{ fontSize: 15 * th.scale, lineHeight: 22 * th.scale }}>{hadith.text[th.locale]}</T>
            <T v="small" onPhoto>{localizeHadithRef(hadith.source, th.locale)}</T>
            <Badge tone="photo" icon="info" label={t('common.toValidate')} />
          </PhotoBand>
        </ScrollView>
      </Section>

      <Section title={t('ui.shortcuts')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Shortcut icon="compass" tone="prayer" label={t('ui.qibla')} onPress={() => router.push('/qibla')} testID="home-qibla" />
          <Shortcut icon="calendar" tone="quran" label={t('ui.calendar')} onPress={() => router.push('/calendar')} testID="home-calendar" />
          <Shortcut icon="lock" tone="goal" label={t('ui.challenges')} onPress={() => router.push('/struggles')} testID="home-struggles" />
          <Shortcut icon="chat" tone="dhikr" label={t('ui.assistant')} onPress={() => router.push('/assistant')} testID="home-assistant" />
        </Row>
      </Section>

      <PressScale testID="home-help" onPress={() => router.push('/help')} label={t('profile.help')}>
        <Row gap={space.m} style={{ backgroundColor: th.c.surfaceAlt, borderRadius: radius.l, padding: space.l }}>
          <Icon name="lifebuoy" size={22} color={th.c.primary} />
          <T style={{ flex: 1, fontFamily: th.font.medium }}>{t('profile.help')}</T>
          <Icon name="chevron" size={18} color={th.c.textMuted} flipRtl />
        </Row>
      </PressScale>
    </Screen>
  );
}

/** Carte du coach : ton grand frère / grande sœur, couleur selon le message. */
function CoachCard({ k, n, onPress }: { k: string; n?: number; onPress: () => void }) {
  const { t } = useTranslation();
  const th = useTheme();
  const good = k === 'firstToday' || k === 'habit' || k === 'allDone';
  const icon: IconName = k === 'allDone' ? 'check' : k === 'habit' ? 'flame' : k === 'restart' ? 'sunrise' : k === 'firstToday' ? 'sparkle' : 'heart';
  const ink = th.dark ? (good ? '#6FE3AE' : '#F2C66B') : good ? '#0E6E4E' : '#8A5A00';
  return (
    <Appear>
      <PressScale testID="home-coach" onPress={onPress} label={t(`coach.${k}Title`, { n })}>
        <View style={{ backgroundColor: good ? th.c.tintPrayer : th.c.tintQuran, borderRadius: radius.xl, padding: space.xl, gap: space.s }}>
          <Row gap={space.s}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: th.dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={icon} size={18} color={ink} stroke={2} />
            </View>
            <T v="eyebrow" color={ink}>{t('coach.eyebrow')}</T>
          </Row>
          <T v="h1" testID="home-coach-title">{t(`coach.${k}Title`, { n })}</T>
          <T style={{ color: th.c.text }}>{t(`coach.${k}`, { n })}</T>
        </View>
      </PressScale>
    </Appear>
  );
}

/** Raccourci : pastille ronde colorée + libellé. */
function Shortcut({ icon, label, onPress, testID, tone }: { icon: IconName; label: string; onPress: () => void; testID?: string; tone: 'prayer' | 'dhikr' | 'quran' | 'goal' }) {
  const th = useTheme();
  const bg = { prayer: th.c.tintPrayer, dhikr: th.c.tintDhikr, quran: th.c.tintQuran, goal: th.c.tintGoal }[tone];
  const ink = th.dark ? { prayer: '#6FE3AE', dhikr: '#B9A8FF', quran: '#F2C66B', goal: '#FF9F7A' }[tone] : { prayer: '#0E6E4E', dhikr: '#5B45C2', quran: '#8A5A00', goal: '#B4471C' }[tone];
  return (
    <PressScale testID={testID} onPress={onPress} label={label} style={{ alignItems: 'center', gap: space.s, width: 76 }}>
      <View style={{ width: 62, height: 62, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={26} color={ink} stroke={2} />
      </View>
      <T v="small" center numberOfLines={2} style={{ color: th.c.text, fontFamily: th.font.medium }}>{label}</T>
    </PressScale>
  );
}
