import React from 'react';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui';
import { CityPicker } from '../../features/city/CityPicker';
import { patchDraft } from '../../features/onboarding/draft';

export default function OnboardingCity() {
  const router = useRouter();
  return (
    <Screen testID="screen-s04">
      <CityPicker
        onPick={(c) => {
          patchDraft({ city: c });
          router.back();
        }}
      />
    </Screen>
  );
}
