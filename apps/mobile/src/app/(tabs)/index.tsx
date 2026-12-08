/**
 * S07 — Accueil (v3, ton « chill & casual »).
 * Héros photo selon la prochaine prière (salut, date grégorienne + hégirienne, ville, profil) et compte à rebours ;
 * coach bienveillant (habitude de la prière, sans culpabilisation) ; « Ta journée » en tuiles pastel
 * (prières, dhikr, Coran, objectif 12/14) ; proposition d'adaptation ; focus du jour ; inspiration
 * (verset Tanzil, mot du jour, hadith marqué « à valider ») ; raccourcis ; aide.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  BADGES, HIJRI_MONTHS, PRAYERS, addDays, coachMessage, displayedStatus, nextPrayer, pagesReadOn, prayerStreak, toHijri, type Proposal,
} from '@irtiqa/core';
import { hadithForDay } from '@irtiqa/content';
import {
  Appear, Badge, Card, Hero, Icon, IconButton, PhotoBand, Progress, PressScale, Row, Screen, Section, T, radius, space, type IconName,
} from '../../ui';
import { currentTasbih, evaluations, runProposalEngine, useApp } from '../../state/store';
import { useNow, usePrayerDays } from '../../features/prayers/hooks';
import { ProposalCard } from '../../features/prayers/ProposalCard';
import { useCityName } from '../../features/city/useCityName';
import { homeMissions, useM4Version } from '../../features/struggles/selectors';
import { useBadges } from '../../features/badges/store';
import { useGratitude } from '../../features/gratitude/store';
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
  const badgeCount = useBadges((s) => s.unlocked.length);
  const shukrToday = useGratitude((s) => s.entries.some((e) => e.day === today));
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


  // coach : habitude de la prière (prières d'hier seulement si l'app était déjà utilisée hier)
  const yesterday = addDays(today, -1);
  const usedYesterday = !!createdAt && createdAt.slice(0, 10) <= yesterday;
  const yRow = prayerDays[yesterday];
  const doneYesterday = usedYesterday ? (yRow?.statuses ?? []).filter((s) => s !== null && s > 0).length : null;
  const streak = useMemo(() => prayerStreak(evaluations(), today), [prayerDays, today]);
  const coach = practice && mode !== 'pause'
    ? coachMessage({ level: practice.level, q1: practice.questionnaire?.q1 ?? null, doneToday: done, totalToday: todayWindows.length, doneYesterday, streak, openNow })
    : null;

  useM4Version();
  const challenges = homeMissions();
  const dhikrTarget = tasbih?.target ?? practice?.objectives.istighfarPerDay ?? 33;
  const dhikrCount = tasbih?.count ?? 0;
  const missions: MissionProps[] = [
    { testID: 'home-ring-prayers', icon: 'prayer', tone: 'prayer', title: t('missions.prayers'), sub: t('missions.prayersSub', { done }), done: done >= PRAYERS.length, progress: done / PRAYERS.length, onPress: () => router.push('/prayers') },
    ...challenges.map((c): MissionProps => ({
      testID: `home-challenge-${c.type}`,
      icon: 'shield',
      tone: 'goal',
      title: c.locked ? t('missions.locked') : c.type === 'masturbation_porn' ? t(c.direct ? 'missions.cleanDirect' : 'missions.cleanDiscreet') : t('missions.challenge'),
      sub: c.locked ? '🔒' : c.left !== null ? t('missions.left', { n: c.left }) : t('missions.streak', { n: c.streak }),
      done: c.cleanToday,
      ongoing: true,
      onPress: () => router.push(c.locked ? '/struggles' : `/struggles/${c.id}`),
    })),
    { testID: 'home-tasbih', icon: 'beads', tone: 'dhikr', title: t('missions.dhikr', { n: dhikrTarget }), sub: t('missions.dhikrSub', { count: dhikrCount, n: dhikrTarget }), done: dhikrCount >= dhikrTarget, progress: dhikrCount / Math.max(1, dhikrTarget), onPress: () => router.push('/tasbih'), a11y: t('home.tasbihShortcut', { count: dhikrCount, target: dhikrTarget }) },
    ...(target > 0 ? [{ testID: 'home-quran', icon: 'book', tone: 'quran', title: t('missions.quran', { n: target }), sub: t('missions.quranSub', { done: pagesToday, n: target }), done: pagesToday >= target, progress: pagesToday / target, onPress: () => router.push('/quran'), a11y: t('home.quranShortcut', { n: pagesToday, target }) } as MissionProps] : []),
  ];
  const missionsDone = missions.filter((m) => m.done).length;
  const nextName = next ? t(next.jumuah ? 'prayer.jumuah' : `prayer.${next.name}`) : null;
  const countdown = mins < 60 ? t('ui.inMinutes', { m: mins }) : t('prayers.countdown', { h: Math.floor(mins / 60), m: mins % 60 });

  const header = (
    <Hero
      photo="homeNight"
      focus={0.72}
      height={300}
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
          <View style={{ alignItems: 'center', gap: space.s }}>
            <IconButton glass icon="user" label={t('ui.openProfile')} testID="home-profile" onPress={() => router.push('/profile')} />
            {streak > 0 ? (
              <View testID="home-streak" style={{ backgroundColor: 'rgba(12,20,17,0.42)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
                <T v="small" onPhoto style={{ color: '#FFFFFF', fontFamily: th.font.heavy }}>{`🔥 ${streak}`}</T>
              </View>
            ) : null}
          </View>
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
      <MissionsCard missions={missions} done={missionsDone} onAdd={challenges.length === 0 ? () => router.push('/struggles/new') : undefined} />

      <Section title={t('space.title')}>
        <Row gap={space.m} style={{ alignItems: 'stretch' }}>
          <SpaceTile testID="home-badges" tone="quran" emoji="🏆" title={t('space.badges')} sub={t('space.badgesSub', { n: badgeCount, total: BADGES.length })} onPress={() => router.push('/badges')} />
          <SpaceTile testID="home-gratitude" tone="prayer" emoji="🤲" title={t('space.gratitude')} sub={shukrToday ? t('space.gratitudeDone') : t('space.gratitudeTodo')} onPress={() => router.push('/gratitude')} />
          <SpaceTile testID="home-faq" tone="dhikr" emoji="💬" title={t('space.faq')} sub={t('space.faqSub')} onPress={() => router.push('/faq')} />
        </Row>
      </Section>

      {practice ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge icon="leaf" testID="home-level" label={t('home.level', { level: t(`levels.${practice.level}`) })} />
          {mode !== 'none' ? <Badge tone="gold" icon={mode === 'travel' ? 'plane' : mode === 'pause' ? 'pause' : 'book'} label={t(`modes.${mode}`)} /> : null}
        </Row>
      ) : null}

      {coach ? <CoachCard k={coach.key} n={coach.n} onPress={() => router.push('/prayers')} /> : null}

      {proposal && proposal.decision === 'pending' ? <ProposalCard proposal={proposal} /> : null}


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

interface MissionProps {
  testID: string; icon: IconName; tone: 'prayer' | 'dhikr' | 'quran' | 'goal'; title: string; sub: string; done: boolean; ongoing?: boolean; progress?: number; onPress: () => void; a11y?: string;
}

/** « Tes missions du jour » : la liste directe et simple de ce qu'il y a à faire aujourd'hui. */
function MissionsCard({ missions, done, onAdd }: { missions: MissionProps[]; done: number; onAdd?: () => void }) {
  const { t } = useTranslation();
  const th = useTheme();
  const all = done === missions.length;
  return (
    <View testID="home-missions" style={{ gap: space.m }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <T v="h1" style={{ fontFamily: th.font.display, flexShrink: 1 }}>{t('missions.title')}</T>
        <View style={{ backgroundColor: all ? th.c.primary : th.c.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 }}>
          <T v="small" testID="home-missions-count" color={all ? th.c.onPrimary : th.c.text} style={{ fontFamily: th.font.heavy }}>{all ? t('missions.allDone') : t('missions.progress', { done, total: missions.length })}</T>
        </View>
      </Row>
      <Progress value={done / Math.max(1, missions.length)} height={10} />
      <View style={{ gap: space.s }}>
        {missions.map((m) => <MissionRow key={m.testID} {...m} />)}
        {onAdd ? (
          <PressScale testID="home-add-challenge" onPress={onAdd} label={t('missions.addChallenge')}>
            <Row gap={space.m} style={{ borderRadius: radius.l, padding: space.l, borderWidth: 1.5, borderStyle: 'dashed', borderColor: th.c.hairline }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: th.c.tintGoal, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={20} color={th.dark ? '#FF9F7A' : '#B4471C'} stroke={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: th.font.bold }}>{t('missions.addChallenge')}</T>
                <T v="small">{t('missions.addChallengeSub')}</T>
              </View>
            </Row>
          </PressScale>
        ) : null}
      </View>
    </View>
  );
}

function MissionRow({ testID, icon, tone, title, sub, done, ongoing, progress, onPress, a11y }: MissionProps) {
  const { t } = useTranslation();
  const th = useTheme();
  const bg = { prayer: th.c.tintPrayer, dhikr: th.c.tintDhikr, quran: th.c.tintQuran, goal: th.c.tintGoal }[tone];
  const ink = th.dark ? { prayer: '#4CF0A8', dhikr: '#B9A8FF', quran: '#FFCB5C', goal: '#FF9F7A' }[tone] : { prayer: '#0A7350', dhikr: '#5B45C2', quran: '#8A5300', goal: '#9E3A12' }[tone];
  return (
    <PressScale testID={testID} onPress={onPress} label={`${a11y ?? title}, ${done ? t('missions.a11yDone') : t('missions.a11yTodo')}`}>
      <Row gap={space.m} style={{ backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.m, paddingEnd: space.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
        <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={22} color={ink} stroke={2} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontFamily: th.font.bold, textDecorationLine: done && !ongoing ? 'line-through' : 'none', opacity: done && !ongoing ? 0.75 : 1 }}>{title}</T>
          <T v="small">{sub}</T>
          {progress !== undefined && !done ? <View style={{ marginTop: 4 }}><Progress value={progress} height={4} color={ink} /></View> : null}
        </View>
        <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: done ? th.c.primary : th.c.hairline, backgroundColor: done ? th.c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {done ? <Icon name="check" size={17} color={th.c.onPrimary} stroke={2.6} /> : null}
        </View>
      </Row>
    </PressScale>
  );
}

/** Carte du coach : ton grand frère / grande sœur, couleur selon le message. */
function CoachCard({ k, n, onPress }: { k: string; n?: number; onPress: () => void }) {
  const { t } = useTranslation();
  const th = useTheme();
  const good = k === 'firstToday' || k === 'habit' || k === 'allDone';
  const icon: IconName = k === 'allDone' ? 'check' : k === 'habit' ? 'flame' : k === 'restart' ? 'sunrise' : k === 'firstToday' ? 'sparkle' : 'heart';
  const ink = th.dark ? (good ? '#4CF0A8' : '#FFCB5C') : good ? '#0A7350' : '#8A5300';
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

/** « Ton espace » : badges, journal de shukr, questions sans jugement. */
function SpaceTile({ emoji, title, sub, onPress, testID, tone }: { emoji: string; title: string; sub: string; onPress: () => void; testID: string; tone: 'prayer' | 'dhikr' | 'quran' }) {
  const th = useTheme();
  const bg = { prayer: th.c.tintPrayer, dhikr: th.c.tintDhikr, quran: th.c.tintQuran }[tone];
  return (
    <PressScale testID={testID} onPress={onPress} label={`${title} · ${sub}`} outerStyle={{ flex: 1 }} style={{ flex: 1, backgroundColor: bg, borderRadius: radius.l, padding: space.m, gap: space.xs, minHeight: 112 }}>
      <T style={{ fontSize: 26, lineHeight: 34 }}>{emoji}</T>
      <T style={{ fontFamily: th.font.bold }} numberOfLines={1}>{title}</T>
      <T v="small" color={th.c.textMuted} numberOfLines={2}>{sub}</T>
    </PressScale>
  );
}

/** Raccourci : pastille ronde colorée + libellé. */
function Shortcut({ icon, label, onPress, testID, tone }: { icon: IconName; label: string; onPress: () => void; testID?: string; tone: 'prayer' | 'dhikr' | 'quran' | 'goal' }) {
  const th = useTheme();
  const bg = { prayer: th.c.tintPrayer, dhikr: th.c.tintDhikr, quran: th.c.tintQuran, goal: th.c.tintGoal }[tone];
  const ink = th.dark ? { prayer: '#4CF0A8', dhikr: '#B9A8FF', quran: '#FFCB5C', goal: '#FF9F7A' }[tone] : { prayer: '#0A7350', dhikr: '#5B45C2', quran: '#8A5300', goal: '#9E3A12' }[tone];
  return (
    <PressScale testID={testID} onPress={onPress} label={label} style={{ alignItems: 'center', gap: space.s, width: 76 }}>
      <View style={{ width: 62, height: 62, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={26} color={ink} stroke={2} />
      </View>
      <T v="small" center numberOfLines={2} style={{ color: th.c.text, fontFamily: th.font.medium }}>{label}</T>
    </PressScale>
  );
}
