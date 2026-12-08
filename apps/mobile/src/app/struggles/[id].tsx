/** S14 — détail d'un défi : compteur, record, palier, rechute (message imposé + annulation 10 min), aide. */
import { rowDir } from '../../ui/direction';
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TRACKING, canUndo, dayKey, encouragement, lastNDays } from '@irtiqa/core';
import { RELAPSE_MESSAGE, STRUGGLE_MESSAGES, fill } from '@irtiqa/content';
import { Appear, Button, Card, Icon, Notice, Ring, Row, Screen, Section, T, TopBar, radius, space } from '../../ui';
import { ProgramPanel } from '../../features/struggles/Program';
import { StoryCard, shareStory } from '../../features/badges/Share';
import { checkinStats, deactivate, declareRelapse, streakOf, undoRelapse, useM4 } from '../../features/struggles/store';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';

export default function StruggleDetail() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useM4((st) => st.struggles.find((x) => x.id === id));
  const program = useM4((st) => st.programs.find((p) => p.struggle_id === id));
  const allRelapses = useM4((st) => st.relapses);
  const relapses = useMemo(() => allRelapses.filter((r) => r.struggle_id === id), [allRelapses, id]);
  useM4((st) => st.checkins);
  const story = useRef<React.ComponentRef<typeof View>>(null);
  const [lastRelapse, setLastRelapse] = useState<{ id: string; record: number } | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  if (!s) return null;
  const mode = TRACKING[s.type];
  const streak = streakOf(s);
  const stats = checkinStats(s.id);
  const msg = encouragement(streak, s.record_days, relapses.some((r) => !r.undone_at));
  const today = dayKey(now());
  const relapseDays = new Set(relapses.filter((r) => !r.undone_at).map((r) => dayKey(new Date(r.occurred_at))));
  const undoable = lastRelapse && relapses.find((r) => r.id === lastRelapse.id && canUndo(r, now()));
  const days = lastNDays(today, 28);
  const hasProgram = s.type === 'masturbation_porn';

  return (
    <Screen testID="screen-s14" gap={space.xxl}>
      <TopBar title={s.label ?? t(`struggleType.${s.type}`)} onBack={() => router.replace('/struggles')} />
      {hasProgram && !program ? <ProgramPanel struggle={s} /> : null}

      <View style={{ alignItems: 'center', gap: space.l }}>
        {mode === 'streak' ? (
          <>
            <Ring value={streak / Math.max(1, s.tier)} size={210} stroke={10} label={t('struggles.nextTier', { n: s.tier })}>
              <View style={{ alignItems: 'center' }}>
                <T v="display" center style={{ fontSize: 56 * th.scale, lineHeight: 62 * th.scale }}>{String(streak)}</T>
                <T v="muted" center testID="m4-streak">{t('struggles.days', { n: streak })}</T>
              </View>
            </Ring>
            <Row gap={space.m}>
              <Pill icon="star" text={t('struggles.record', { n: s.record_days })} testID="m4-record" />
              {program ? null : <Pill icon="target" text={t('struggles.nextTier', { n: s.tier })} />}
            </Row>
          </>
        ) : mode === 'cumulative' ? (
          <Ring value={1} size={190} stroke={8} color={th.c.sage}>
            <T v="title" center>{t('struggles.cumulative', { n: stats.cumulative })}</T>
          </Ring>
        ) : mode === 'checkin_streak' ? (
          <Ring value={Math.min(1, stats.streak / 7)} size={190} stroke={8}>
            <T v="title" center>{t('struggles.days', { n: stats.streak })}</T>
          </Ring>
        ) : null}
        {s.rule_text ? <T v="muted" center>{s.rule_text}</T> : null}
        {msg.key ? (
          <Notice tone="gold" icon="sparkle">
            <T testID="m4-encouragement" color={th.c.accent}>{fill(STRUGGLE_MESSAGES[msg.key][th.locale], { days: msg.days })}</T>
            {msg.key === 'record_beaten' ? (
              <>
                <Button small kind="soft" icon="sparkle" testID="m4-share-record" title={t('share.recordButton')} onPress={() => void shareStory(story, t('share.record', { n: msg.days }))} />
                {/* image neutre : jamais le type ni le nom du défi */}
                <View style={{ position: 'absolute', left: -4000, top: 0 }} pointerEvents="none">
                  <StoryCard cardRef={story} emoji="💪" title={t('share.record', { n: msg.days }).replace(' #Irtiqa', '')} line={t('coach.habit')} />
                </View>
              </>
            ) : null}
          </Notice>
        ) : null}
      </View>

      {lastRelapse ? (
        <Appear>
          <Card testID="relapse-message" tone="tint" padding={space.xl}>
            <Icon name="heart" size={22} color={th.c.primary} />
            <T>{fill(RELAPSE_MESSAGE[th.locale], { record: lastRelapse.record })}</T>
            <Row wrap style={{ marginTop: space.s }}>
              {undoable ? <Button small kind="secondary" icon="undo" testID="relapse-undo" title={t('struggles.undo')} onPress={() => { undoRelapse(lastRelapse.id); setLastRelapse(null); }} /> : null}
              <Button small icon="beads" testID="relapse-istighfar" title={t('struggles.istighfar')} onPress={() => router.push('/tasbih')} />
            </Row>
          </Card>
        </Appear>
      ) : null}

      {mode === 'streak' ? (
        <Button kind="secondary" testID="m4-relapse" title={program ? t('program.log') : t('struggles.relapse')} onPress={() => {
          const r = declareRelapse(s.id);
          if (r) setLastRelapse({ id: r.relapse.id, record: r.record });
        }} />
      ) : null}
      {hasProgram && program ? <ProgramPanel struggle={s} /> : null}
      {mode !== 'streak' ? <Button testID="m4-checkin" icon="moon" title={t('struggles.checkin')} onPress={() => router.push(`/struggles/checkin?id=${s.id}`)} /> : null}

      <Section title={t('struggles.calendar')}>
        <Card padding={space.l}>
          <View style={{ flexDirection: rowDir(th.rtl), flexWrap: 'wrap', gap: 6 }}>
            {days.map((d) => {
              const before = d < s.started_at;
              const relapse = relapseDays.has(d);
              return (
                <View
                  key={d}
                  style={{
                    width: '12%', aspectRatio: 1, borderRadius: radius.xs,
                    backgroundColor: relapse ? th.c.surfaceAlt : before ? 'transparent' : th.c.primary,
                    borderWidth: before ? StyleSheet.hairlineWidth : d === today ? 2 : 0,
                    borderColor: d === today ? th.c.gold : th.c.hairline,
                    opacity: before ? 0.5 : 1,
                  }}
                />
              );
            })}
          </View>
        </Card>
      </Section>

      <Button kind="ghost" icon="lifebuoy" testID="m4-help" title={t('struggles.needHelp')} onPress={() => router.push('/help')} />
      {confirmOff ? (
        <Card tone="outline">
          <Row wrap>
            <Button small kind="secondary" testID="m4-keep" title={t('struggles.keepData')} onPress={() => { deactivate(s.id, false); router.replace('/struggles'); }} />
            <Button small kind="danger" icon="trash" testID="m4-wipe" title={t('struggles.wipeData')} onPress={() => { deactivate(s.id, true); router.replace('/struggles'); }} />
          </Row>
        </Card>
      ) : (
        <Button kind="ghost" testID="m4-deactivate" title={t('struggles.deactivate')} onPress={() => setConfirmOff(true)} />
      )}
      <Row gap={space.s} style={{ justifyContent: 'center' }}>
        <Icon name="lock" size={14} color={th.c.textMuted} />
        <T v="small" style={{ flexShrink: 1 }}>{t('struggles.private')}</T>
      </Row>
    </Screen>
  );
}

function Pill({ icon, text, testID }: { icon: 'star' | 'target'; text: string; testID?: string }) {
  const th = useTheme();
  return (
    <Row gap={6} style={{ backgroundColor: th.c.surface, borderRadius: radius.pill, paddingHorizontal: space.m, paddingVertical: space.s, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
      <Icon name={icon} size={15} color={th.c.accent} />
      <T v="small" testID={testID} color={th.c.text}>{text}</T>
    </Row>
  );
}
