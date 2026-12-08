/** Brouillon d'onboarding (C0, `onboarding_draft`, Q08) : reprise si l'app est fermée en cours de route. */
import { create } from 'zustand';
import * as Localization from 'expo-localization';
import type { QuestionnaireAnswers } from '@irtiqa/core';
import type { City } from '@irtiqa/content';
import { kv } from '../../lib/kv';
import { systemLocale } from '../../lib/i18n';
import type { Locale } from '../../state/store';

export interface Draft {
  locale: Locale;
  birthYear: string;
  gender: 'brother' | 'sister' | null;
  country: string;
  answers: Partial<QuestionnaireAnswers>;
  struggle: boolean | null;
  city: City | null;
  notifications: boolean | null;
  consents: { sync_religious: boolean; ai_personalization: boolean; analytics: boolean };
}

const initial = (): Draft => ({
  locale: systemLocale(),
  birthYear: '',
  gender: null,
  country: (Localization.getLocales()[0]?.regionCode ?? 'FR').toUpperCase(),
  answers: {},
  struggle: null,
  city: null,
  notifications: null,
  consents: { sync_religious: false, ai_personalization: false, analytics: false },
});

const load = (): Draft => {
  const raw = kv.get('onboarding_draft');
  return raw ? { ...initial(), ...(JSON.parse(raw) as Partial<Draft>) } : initial();
};

export const useDraft = create<Draft>(() => load());
useDraft.subscribe((d) => kv.set('onboarding_draft', JSON.stringify(d)));
export const patchDraft = (p: Partial<Draft>): void => useDraft.setState(p);
export const clearDraft = (): void => {
  kv.remove('onboarding_draft');
  useDraft.setState(initial());
};
