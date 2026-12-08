/**
 * M10-F2 — écran d'aide : numéros EMBARQUÉS HORS LIGNE selon le pays (SFG Q22).
 * Liste à revérifier à chaque release 🔍 (psychologue, plan §11 lot 9.1).
 */
import type { Locale } from './locale';


export interface Helpline {
  /** Nom officiel (langue du pays). */
  name: string;
  /** Libellé traduit facultatif (affiché dans la langue de l'app quand il existe). */
  label?: Partial<Readonly<Record<Locale, string>>>;
  number: string;
  hours: Readonly<Record<Locale, string>>;
}

export interface CountryHelp {
  helpline: Helpline | null;
  emergency: string;
}

const H24: Readonly<Record<Locale, string>> = { fr: 'gratuit, 24 h/24', en: 'free, 24/7', ar: 'مجاني، على مدار الساعة' };

export const HELPLINES: Readonly<Record<string, CountryHelp>> = {
  FR: { helpline: { name: '3114 — numéro national de prévention du suicide', label: { en: '3114 — national suicide prevention line (France)', ar: '3114 — الرقم الوطني للوقاية من الانتحار (فرنسا)' }, number: '3114', hours: H24 }, emergency: '112' },
  BE: { helpline: { name: 'Centre de Prévention du Suicide', label: { ar: 'مركز الوقاية من الانتحار (بلجيكا)' }, number: '0800 32 123', hours: H24 }, emergency: '112' },
  CH: { helpline: { name: 'La Main Tendue', label: { ar: 'خط الدعم «La Main Tendue» (سويسرا)' }, number: '143', hours: H24 }, emergency: '112' },
  CA: { helpline: { name: '988 — Suicide Crisis Helpline', number: '988', hours: H24 }, emergency: '911' },
  US: { helpline: { name: '988 Suicide & Crisis Lifeline', number: '988', hours: H24 }, emergency: '911' },
  GB: { helpline: { name: 'Samaritans', number: '116 123', hours: H24 }, emergency: '999' },
};

/** Pays d'Europe utilisant le 112 (repli sans ligne dédiée). */
const EU_112 = new Set(['AT', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'IS', 'LI']);

export const FIND_A_HELPLINE = 'https://findahelpline.com';

/** Pays sans numéro dans la liste → numéro d'urgence local (si connu) + findahelpline.com. */
export function helpFor(country: string | null | undefined): CountryHelp & { directory: string } {
  const c = (country ?? '').toUpperCase();
  const known = HELPLINES[c];
  if (known) return { ...known, directory: FIND_A_HELPLINE };
  return { helpline: null, emergency: EU_112.has(c) ? '112' : c === 'MA' ? '15' : c === 'DZ' ? '14' : c === 'TN' ? '190' : '112', directory: FIND_A_HELPLINE };
}

/** M4-F3 — message de rechute IMPOSÉ (SFG). FR = texte exact ; EN / AR = traductions à valider 🔍. `{{record}}` = jours. */
export const RELAPSE_MESSAGE: Readonly<Record<Locale, string>> = {
  fr: "C'est ok, va prendre une douche, fais tes ablutions, fais istighfar, et on recommence. Ton record est de {{record}} jours, tu peux le battre.",
  en: "It's okay, go take a shower, make your ablutions, do istighfar, and we start again. Your record is {{record}} days, you can beat it.",
  ar: 'لا بأس، اذهب واستحم، توضأ، استغفر، ولنبدأ من جديد. رقمك القياسي {{record}} يومًا، يمكنك تجاوزه.',
};

/** M4-F4 — encouragements aux paliers (ton « grand frère / grande sœur », tutoiement) 🔍. */
export const STRUGGLE_MESSAGES: Readonly<Record<'milestone' | 'record_equaled' | 'record_beaten' | 'after_relapse', Readonly<Record<Locale, string>>>> = {
  milestone: {
    fr: '{{days}} jour(s) ! Chaque jour compte, continue comme ça.',
    en: '{{days}} day(s)! Every day counts, keep going.',
    ar: '{{days}} يوم! كل يوم له قيمته، واصل.',
  },
  record_equaled: {
    fr: 'Tu as égalé ton record : {{days}} jours. Demain, tu le bats.',
    en: "You've matched your record: {{days}} days. Tomorrow you beat it.",
    ar: 'لقد عادلت رقمك القياسي: {{days}} يومًا. غدًا تتجاوزه.',
  },
  record_beaten: {
    fr: 'Nouveau record : {{days}} jours. Bravo, sincèrement.',
    en: 'New record: {{days}} days. Well done, truly.',
    ar: 'رقم قياسي جديد: {{days}} يومًا. أحسنت حقًا.',
  },
  after_relapse: {
    fr: "Tu es revenu, c'est ce qui compte. On repart ensemble.",
    en: "You came back, that's what matters. We start again together.",
    ar: 'لقد عدت، وهذا هو المهم. نبدأ من جديد معًا.',
  },
};

/** Libellé de notification NEUTRE (M4-F5) — jamais le nom de la lutte. */
export const NEUTRAL_STRUGGLE_NOTIFICATION: Readonly<Record<Locale, string>> = { fr: 'Ton défi du jour 💪', en: 'Your daily challenge 💪', ar: 'تحدّيك اليومي 💪' };

export const fill = (tpl: string, vars: Record<string, string | number>): string => tpl.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? ''));
