/**
 * Programme « Rester clean » (MOD-07, local uniquement) : choix du plan (réduction par paliers ou arrêt direct),
 * palier de la semaine, SOS envie, guide de blocage 18+, tâches concrètes par étape, affichage sur l'accueil.
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PROGRAM_STEPS, PROGRAM_TASKS, dayKey, programStatus, stepCaps, type ProgramPlan, type ProgramTask, type Struggle } from '@irtiqa/core';
import { Button, Card, Chip, Icon, PressScale, Progress, Row, Section, T, radius, space, type IconName } from '../../ui';
import { occurrenceDays, setLabelMode, startProgram, toggleProgramTask, useM4 } from './store';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';

const BASELINES = [
  { v: 1, label: '1' },
  { v: 2, label: '2' },
  { v: 3, label: '3–4' },
  { v: 5, label: '5–6' },
  { v: 7, label: '7+' },
];

const STEP_KEY = { environment: 'stepEnvironment', triggers: 'stepTriggers', replace: 'stepReplace' } as const;

export function ProgramPanel({ struggle }: { struggle: Struggle }) {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const program = useM4((s) => s.programs.find((p) => p.struggle_id === struggle.id) ?? null);
  useM4((s) => s.relapses);
  const [editing, setEditing] = useState(false);

  if (!program || editing) return <ProgramSetup onStart={(plan, baseline) => { startProgram(struggle.id, plan, baseline); setEditing(false); }} />;

  const status = programStatus(program, occurrenceDays(struggle.id), dayKey(now()));
  const done = program.tasks_done.length;
  const path = status.caps.join(th.rtl ? ' ← ' : ' → ');
  const ink = th.dark ? '#FF9F7A' : '#B4471C';

  return (
    <View style={{ gap: space.xl }} testID="program">
      {!status.final ? (
        <Card tone="goal" padding={space.xl} testID="program-week">
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="eyebrow" color={ink}>{t('program.step', { i: status.phase + 1, n: status.caps.length })}</T>
            <T v="small">{t('program.path', { list: path })}</T>
          </Row>
          <T v="h1" testID="program-cap">{t('program.capWeek', { n: status.cap })}</T>
          <Progress value={status.cap > 0 ? status.used / status.cap : 0} color={status.onTrack ? th.c.primary : th.c.danger} />
          <T v="small" testID="program-used">{t('program.used', { used: status.used, cap: status.cap })}</T>
          <T>{status.onTrack ? t('program.onTrack') : t('program.offTrack')}</T>
          <T v="small">{t('program.advanceHint')}</T>
        </Card>
      ) : null}

      <Row gap={space.m} style={{ alignItems: 'stretch' }}>
        <BigAction icon="lifebuoy" tone="danger" title={t('program.sos')} sub={t('program.sosHint')} testID="program-sos" onPress={() => router.push(`/struggles/sos?id=${struggle.id}`)} />
        <BigAction icon="shield" tone="calm" title={t('program.block')} sub={t('program.blockHint')} testID="program-block" onPress={() => router.push(`/struggles/block?id=${struggle.id}`)} />
      </Row>

      {program.wins > 0 ? (
        <Row gap={6} style={{ justifyContent: 'center' }}>
          <Icon name="sparkle" size={16} color={th.c.accent} />
          <T v="small" testID="program-wins">{t('program.wins', { n: program.wins })}</T>
        </Row>
      ) : null}

      <Section title={`${t('program.tasks')} · ${t('program.tasksDone', { done, total: PROGRAM_TASKS.length })}`}>
        <View style={{ gap: space.l }}>
          {PROGRAM_STEPS.map((step) => (
            <View key={step.id} style={{ gap: space.s }}>
              <T v="eyebrow">{t(`program.${STEP_KEY[step.id]}`)}</T>
              {step.tasks.map((task) => (
                <TaskRow key={task} task={task} done={program.tasks_done.includes(task)} onToggle={() => toggleProgramTask(struggle.id, task)} onOpen={task === 'block' || task === 'feed' || task === 'code' ? () => router.push(`/struggles/block?id=${struggle.id}`) : task === 'sos' ? () => router.push(`/struggles/sos?id=${struggle.id}`) : undefined} />
              ))}
            </View>
          ))}
        </View>
      </Section>

      <Section title={t('program.labelMode')}>
        <Row wrap>
          <Chip testID="label-discreet" label={t('program.discreet')} selected={program.label_mode === 'discreet'} onPress={() => setLabelMode(struggle.id, 'discreet')} />
          <Chip testID="label-direct" label={t('program.direct')} selected={program.label_mode === 'direct'} onPress={() => setLabelMode(struggle.id, 'direct')} />
        </Row>
        <T v="small">{t('program.labelHint')}</T>
      </Section>

      <Row gap={space.s} style={{ alignItems: 'flex-start' }}>
        <Icon name="info" size={16} color={th.c.textMuted} />
        <T v="small" style={{ flex: 1 }}>{t('program.science')}</T>
      </Row>
      <Button kind="ghost" small testID="program-change" title={t('program.changePlan')} onPress={() => setEditing(true)} />
    </View>
  );
}

function ProgramSetup({ onStart }: { onStart: (plan: ProgramPlan, baseline: number) => void }) {
  const { t } = useTranslation();
  const th = useTheme();
  const [baseline, setBaseline] = useState<number | null>(null);
  const [plan, setPlan] = useState<ProgramPlan>('stepdown');
  const caps = plan === 'stop' ? null : baseline !== null ? stepCaps(plan, baseline) : null;
  const ready = plan === 'stop' || baseline !== null;
  return (
    <Card tone="goal" padding={space.xl} testID="program-setup">
      <T v="h1">{t('program.title')}</T>
      <T>{t('program.intro')}</T>
      <View style={{ gap: space.s, marginTop: space.s }}>
        <PlanOption selected={plan === 'stepdown'} title={t('program.planStepdown')} hint={t('program.planStepdownHint')} testID="plan-stepdown" onPress={() => setPlan('stepdown')} />
        <PlanOption selected={plan === 'stop'} title={t('program.planStop')} hint={t('program.planStopHint')} testID="plan-stop" onPress={() => setPlan('stop')} />
      </View>
      {plan === 'stepdown' ? (
        <>
          <T v="small" style={{ marginTop: space.s, fontFamily: th.font.bold, color: th.c.text }}>{t('program.howOften')}</T>
          <Row wrap>
            {BASELINES.map((b) => (
              <Chip key={b.v} testID={`baseline-${b.v}`} label={b.label} selected={baseline === b.v} onPress={() => setBaseline(b.v)} />
            ))}
          </Row>
        </>
      ) : null}
      {caps ? <T v="small" testID="program-path">{t('program.path', { list: caps.join(th.rtl ? ' ← ' : ' → ') })}</T> : null}
      <Button testID="program-start" icon="flame" disabled={!ready} title={t('program.start')} onPress={() => ready && onStart(plan, baseline ?? 0)} style={{ marginTop: space.s }} />
    </Card>
  );
}

function PlanOption({ selected, title, hint, onPress, testID }: { selected: boolean; title: string; hint: string; onPress: () => void; testID: string }) {
  const th = useTheme();
  return (
    <PressScale testID={testID} onPress={onPress} label={title} selected={selected} role="radio">
      <Row gap={space.m} style={{ backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, borderWidth: 2, borderColor: selected ? th.c.primary : 'transparent' }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: selected ? th.c.primary : th.c.textMuted, alignItems: 'center', justifyContent: 'center' }}>
          {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: th.c.primary }} /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontFamily: th.font.bold }}>{title}</T>
          <T v="small">{hint}</T>
        </View>
      </Row>
    </PressScale>
  );
}

function TaskRow({ task, done, onToggle, onOpen }: { task: ProgramTask; done: boolean; onToggle: () => void; onOpen?: () => void }) {
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <Row gap={space.m} style={{ alignItems: 'flex-start', backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, opacity: done ? 0.7 : 1 }}>
      <PressScale testID={`task-${task}`} onPress={onToggle} label={t(`program.task.${task}.title`)} role="checkbox" selected={done}>
        <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: done ? th.c.primary : th.c.textMuted, backgroundColor: done ? th.c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {done ? <Icon name="check" size={18} color={th.c.onPrimary} stroke={2.5} /> : null}
        </View>
      </PressScale>
      <View style={{ flex: 1, gap: 4 }}>
        <T style={{ fontFamily: th.font.bold, textDecorationLine: done ? 'line-through' : 'none' }}>{t(`program.task.${task}.title`)}</T>
        <T v="small">{t(`program.task.${task}.body`)}</T>
        {onOpen && !done ? (
          <PressScale onPress={onOpen} label={t(`program.task.${task}.title`)} testID={`task-open-${task}`}>
            <Row gap={4}>
              <T v="small" color={th.c.primary} style={{ fontFamily: th.font.bold }}>{t(task === 'sos' ? 'program.sos' : 'program.block')}</T>
              <Icon name="arrow" size={14} color={th.c.primary} flipRtl />
            </Row>
          </PressScale>
        ) : null}
      </View>
    </Row>
  );
}

function BigAction({ icon, title, sub, onPress, testID, tone }: { icon: IconName; title: string; sub: string; onPress: () => void; testID: string; tone: 'danger' | 'calm' }) {
  const th = useTheme();
  const bg = tone === 'danger' ? th.c.deep : th.c.tintDhikr;
  const fg = tone === 'danger' ? th.c.onDeep : th.c.text;
  return (
    <PressScale testID={testID} onPress={onPress} label={title} outerStyle={{ flex: 1 }} style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: bg, borderRadius: radius.xl, padding: space.l, gap: space.s, minHeight: 130 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={22} color={tone === 'danger' ? th.c.gold : th.dark ? '#B9A8FF' : '#5B45C2'} stroke={2} />
        </View>
        <T style={{ fontFamily: th.font.display, fontSize: 17 * th.scale, color: fg }}>{title}</T>
        <T v="small" color={fg} style={{ opacity: 0.85 }}>{sub}</T>
      </View>
    </PressScale>
  );
}
