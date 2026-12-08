/** S05 — moins de 15 ans : refus bienveillant, aucune donnée conservée (M1-F1). */
import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, T } from '../../ui';
import { clearDraft } from '../../features/onboarding/draft';
import { OnboardingShell } from '../../features/onboarding/Shell';

export default function Refused() {
  const { t } = useTranslation();
  const router = useRouter();
  useEffect(() => clearDraft(), []);
  return (
    <OnboardingShell testID="screen-s05" photo="mistyPines" title={t('onboarding.refused.title')} footer={<Button kind="secondary" icon="back" title={t('common.back')} onPress={() => router.replace('/onboarding')} />}>
      <T style={{ fontSize: 17 }}>{t('onboarding.refused.body')}</T>
    </OnboardingShell>
  );
}
