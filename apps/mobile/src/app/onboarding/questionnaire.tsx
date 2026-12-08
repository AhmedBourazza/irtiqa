/** S02 — questionnaire de niveau (5 questions, M1-F2). */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FREQUENCY, PRAYERS_PER_DAY, PUNCTUALITY } from '@irtiqa/core';
import { Button, Chip, Notice, Row, T, radius, space } from '../../ui';
import { patchDraft, useDraft } from '../../features/onboarding/draft';
import { OnboardingShell } from '../../features/onboarding/Shell';
import { useTheme } from '../../lib/theme';

export default function Questionnaire() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const answers = useDraft((d) => d.answers);
  const [err, setErr] = useState(false);
  const set = (k: string, v: string) => patchDraft({ answers: { ...answers, [k]: v } });

  const q = (k: 'q1' | 'q2' | 'q3' | 'q4' | 'q5', n: number, opts: readonly string[], label: (o: string) => string) => {
    const answered = !!(answers as Record<string, unknown>)[k];
    return (
      <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, gap: space.m, borderWidth: StyleSheet.hairlineWidth, borderColor: answered ? th.c.sage : th.c.hairline }}>
        <Row gap={space.s} style={{ alignItems: 'flex-start' }}>
          <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: answered ? th.c.primary : th.c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <T v="small" color={answered ? th.c.onPrimary : th.c.textMuted} style={{ fontFamily: th.font.bold }}>{String(n)}</T>
          </View>
          <T v="h2" style={{ flex: 1 }}>{t(`onboarding.step2.${k}`)}</T>
        </Row>
        <Row wrap>
          {opts.map((o) => (
            <Chip key={o} testID={`${k}-${o}`} label={label(o)} selected={answers[k] === o} onPress={() => set(k, o)} />
          ))}
        </Row>
      </View>
    );
  };
  const next = () => {
    if (['q1', 'q2', 'q3', 'q4', 'q5'].some((k) => !(answers as Record<string, unknown>)[k])) {
      setErr(true);
      return;
    }
    router.push('/onboarding/choices');
  };
  return (
    <OnboardingShell
      testID="screen-s02"
      step={2}
      photo="fajr"
      title={t('onboarding.step2.title')}
      subtitle={t('onboarding.step2.subtitle')}
      footer={
        <>
          {err ? <Notice tone="danger">{t('onboarding.step2.incomplete')}</Notice> : null}
          <Row gap={space.m}>
            <Button kind="secondary" icon="back" title={t('common.back')} onPress={() => router.back()} grow />
            <Button testID="s02-continue" title={t('common.continue')} onPress={next} grow />
          </Row>
        </>
      }
    >
      {q('q1', 1, PRAYERS_PER_DAY, (o) => t(`onboarding.step2.q1_${o}`))}
      {q('q2', 2, PUNCTUALITY, (o) => t(`onboarding.step2.q2_${o}`))}
      {q('q3', 3, FREQUENCY, (o) => t(`onboarding.step2.freq_${o}`))}
      {q('q4', 4, FREQUENCY, (o) => t(`onboarding.step2.freq_${o}`))}
      {q('q5', 5, FREQUENCY, (o) => t(`onboarding.step2.freq_${o}`))}
    </OnboardingShell>
  );
}
