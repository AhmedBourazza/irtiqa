/** S15 — ajouter un défi : type, nom affiché, date de départ (≤ 90 jours en arrière), règle (numérique). */
import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { dayKey, type StruggleType } from '@irtiqa/core';
import { Button, Chip, Field, Icon, Row, Screen, Section, T, TopBar, space } from '../../ui';
import { addStruggle } from '../../features/struggles/store';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';

const TYPES: StruggleType[] = ['masturbation_porn', 'screen_time', 'sleep_fajr', 'procrastination', 'self_esteem', 'gossip', 'music', 'digital', 'motivation', 'social_pressure', 'bad_company', 'anger', 'anxiety', 'free'];

export default function NewStruggle() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const [type, setType] = useState<StruggleType>('masturbation_porn');
  const [label, setLabel] = useState('');
  const [start, setStart] = useState(dayKey(now()));
  const [rule, setRule] = useState('');
  const [err, setErr] = useState(false);
  const save = () => {
    const s = addStruggle({ type, label: label || t('struggles.defaultLabel'), startedAt: start, ruleText: rule || null });
    if (!s) {
      setErr(true);
      return;
    }
    router.replace(`/struggles/${s.id}`);
  };
  return (
    <Screen testID="screen-s15" gap={space.xxl}>
      <TopBar />
      <T v="title">{t('struggles.add')}</T>
      <Section>
        <Row wrap>
          {TYPES.map((k) => (
            <Chip key={k} testID={`type-${k}`} label={t(`struggleType.${k}`)} selected={type === k} onPress={() => setType(k)} />
          ))}
        </Row>
      </Section>
      <Field testID="m4-label" icon="bookmark" label={t('struggles.label')} placeholder={t('struggles.defaultLabel')} value={label} onChangeText={setLabel} maxLength={40} />
      <Field testID="m4-start" icon="calendar" label={t('struggles.startDate')} value={start} onChangeText={setStart} placeholder="YYYY-MM-DD" maxLength={10} error={err ? t('struggles.startInvalid') : null} />
      {type === 'digital' || type === 'screen_time' ? <Field testID="m4-rule" icon="clock" label={t('struggles.rule')} value={rule} onChangeText={setRule} maxLength={80} /> : null}
      <Row gap={space.s} style={{ alignItems: 'flex-start' }}>
        <Icon name="lock" size={16} color={th.c.textMuted} />
        <T v="small" style={{ flex: 1 }}>{t('struggles.private')}</T>
      </Row>
      <Button testID="m4-save" icon="check" title={t('common.save')} onPress={save} />
    </Screen>
  );
}
