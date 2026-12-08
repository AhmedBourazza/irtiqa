/** S01 — Bienvenue : langue, année de naissance, genre (facultatif), pays (M1-F1). */
import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { evaluateAge, consentAgeFor } from '@irtiqa/core';
import { Button, Chip, Field, Icon, Row, Section, Segmented, T, space } from '../../ui';
import { patchDraft, useDraft } from '../../features/onboarding/draft';
import { OnboardingShell } from '../../features/onboarding/Shell';
import { initI18n } from '../../lib/i18n';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';
import type { Locale } from '../../state/store';

export default function Welcome() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const d = useDraft();
  const [err, setErr] = useState<string | null>(null);
  const [editCountry, setEditCountry] = useState(false);

  const setLocale = (l: Locale) => {
    patchDraft({ locale: l });
    initI18n(l);
  };
  const next = () => {
    const y = Number(d.birthYear);
    if (!/^\d{4}$/.test(d.birthYear) || y < 1900 || y > now().getFullYear()) {
      setErr(t('onboarding.step1.birthYearInvalid'));
      return;
    }
    setErr(null);
    const decision = evaluateAge(y, d.country, now());
    if (decision.kind === 'refused') router.push('/onboarding/refused');
    else router.push('/onboarding/questionnaire');
  };

  return (
    <OnboardingShell
      testID="screen-s01"
      step={1}
      photo="suleymaniye"
      height={300}
      title={t('onboarding.step1.title')}
      subtitle={t('onboarding.step1.subtitle')}
      footer={<Button testID="s01-continue" icon="arrow" title={t('common.continue')} onPress={next} />}
    >
      <Section eyebrow={t('onboarding.step1.language')}>
        <Segmented testIDPrefix="lang-" value={d.locale} onChange={setLocale} options={(['ar', 'fr', 'en'] as const).map((l) => ({ key: l, label: t(`languages.${l}`) }))} />
      </Section>
      <Field testID="birth-year" icon="calendar" label={t('onboarding.step1.birthYear')} placeholder={t('onboarding.step1.birthYearPlaceholder')} keyboardType="number-pad" maxLength={4} value={d.birthYear} onChangeText={(v) => patchDraft({ birthYear: v.replace(/\D/g, '') })} error={err} />
      <Section eyebrow={t('onboarding.step1.gender')}>
        <Row wrap>
          <Chip testID="gender-brother" label={t('onboarding.step1.genderBrother')} selected={d.gender === 'brother'} onPress={() => patchDraft({ gender: 'brother' })} />
          <Chip testID="gender-sister" label={t('onboarding.step1.genderSister')} selected={d.gender === 'sister'} onPress={() => patchDraft({ gender: 'sister' })} />
          <Chip testID="gender-none" label={t('onboarding.step1.genderNone')} selected={d.gender === null} onPress={() => patchDraft({ gender: null })} />
        </Row>
        <T v="small">{t('onboarding.step1.genderHint')}</T>
      </Section>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={6}>
          <Icon name="globe" size={16} color={th.c.textMuted} />
          <T v="muted">{t('onboarding.step1.country', { country: d.country })}</T>
          <T v="small">{`· ≥ ${consentAgeFor(d.country)}`}</T>
        </Row>
        <Chip testID="country-edit" label={t('onboarding.step1.countryChange')} onPress={() => setEditCountry(!editCountry)} />
      </Row>
      {editCountry ? (
        <Field testID="country" label={t('onboarding.step1.countryPlaceholder')} autoCapitalize="characters" maxLength={2} value={d.country} onChangeText={(v) => patchDraft({ country: v.toUpperCase().replace(/[^A-Z]/g, '') })} />
      ) : null}
    </OnboardingShell>
  );
}
