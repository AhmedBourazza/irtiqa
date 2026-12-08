/**
 * Contenus religieux embarqués — TOUS « à valider 🔍 » par le référent religieux (SFG Q20, plan §11 lot 9.1).
 * Aucun de ces textes n'est généré par l'IA. Les références sont données pour vérification.
 */
import type { Locale } from './locale';

type L10n = Readonly<Record<Locale, string>>;

export interface DhikrFormula {
  id: 'astaghfirullah' | 'subhanallah' | 'alhamdulillah' | 'allahu_akbar' | 'la_ilaha_illallah' | 'salawat';
  arabic: string;
  transliteration: string;
  meaning: L10n;
}

/** M3-F2 — formules validées (SFG Q20). */
export const DHIKR_FORMULAS: readonly DhikrFormula[] = [
  { id: 'astaghfirullah', arabic: 'أَسْتَغْفِرُ اللّٰه', transliteration: 'Astaghfirullah', meaning: { fr: 'Je demande pardon à Allah', en: 'I seek forgiveness from Allah', ar: 'أطلب المغفرة من الله' } },
  { id: 'subhanallah', arabic: 'سُبْحَانَ اللّٰه', transliteration: 'SubhanAllah', meaning: { fr: 'Gloire à Allah', en: 'Glory be to Allah', ar: 'تنزيه الله' } },
  { id: 'alhamdulillah', arabic: 'الْحَمْدُ لِلّٰه', transliteration: 'Alhamdulillah', meaning: { fr: 'Louange à Allah', en: 'Praise be to Allah', ar: 'الثناء على الله' } },
  { id: 'allahu_akbar', arabic: 'اللّٰهُ أَكْبَر', transliteration: 'Allahu Akbar', meaning: { fr: 'Allah est le plus grand', en: 'Allah is the Greatest', ar: 'الله أعظم من كل شيء' } },
  { id: 'la_ilaha_illallah', arabic: 'لَا إِلٰهَ إِلَّا اللّٰه', transliteration: 'La ilaha illa Allah', meaning: { fr: "Il n'y a de divinité qu'Allah", en: 'There is no god but Allah', ar: 'لا معبود بحق إلا الله' } },
  { id: 'salawat', arabic: 'اللّٰهُمَّ صَلِّ عَلَى مُحَمَّد', transliteration: 'Allahumma salli ʿala Muhammad', meaning: { fr: 'Ô Allah, prie sur Muhammad', en: 'O Allah, send blessings upon Muhammad', ar: 'الصلاة على النبي ﷺ' } },
];

export interface HadithOfDay {
  id: string;
  text: L10n;
  source: string;
}

/** M9-F4 — banque « hadith du jour » (traductions de sens ; références à vérifier 🔍). */
export const HADITH_BANK: readonly HadithOfDay[] = [
  { id: 'h1', source: 'Bukhari 1 · Muslim 1907', text: { fr: 'Les actions ne valent que par les intentions.', en: 'Actions are only by intentions.', ar: 'إنما الأعمال بالنيات.' } },
  { id: 'h2', source: 'Bukhari 6464 · Muslim 783', text: { fr: "Les actions les plus aimées d'Allah sont les plus régulières, même si elles sont peu nombreuses.", en: 'The most beloved deeds to Allah are the most consistent, even if they are small.', ar: 'أحب الأعمال إلى الله أدومها وإن قل.' } },
  { id: 'h3', source: 'Bukhari 69', text: { fr: 'Facilitez et ne rendez pas les choses difficiles.', en: 'Make things easy and do not make them difficult.', ar: 'يسروا ولا تعسروا.' } },
  { id: 'h4', source: 'Muslim 2564', text: { fr: 'Allah ne regarde ni vos corps ni vos apparences, mais Il regarde vos cœurs.', en: 'Allah does not look at your bodies or your forms, but He looks at your hearts.', ar: 'إن الله لا ينظر إلى أجسادكم ولا إلى صوركم، ولكن ينظر إلى قلوبكم.' } },
  { id: 'h5', source: 'Tirmidhi 2499', text: { fr: "Tout fils d'Adam commet des fautes, et les meilleurs de ceux qui commettent des fautes sont ceux qui se repentent.", en: 'Every son of Adam sins, and the best of those who sin are those who repent.', ar: 'كل ابن آدم خطاء، وخير الخطائين التوابون.' } },
  { id: 'h6', source: 'Tirmidhi 1956', text: { fr: 'Ton sourire à ton frère est une aumône.', en: 'Your smile to your brother is charity.', ar: 'تبسمك في وجه أخيك لك صدقة.' } },
  { id: 'h7', source: 'Bukhari 6114 · Muslim 2609', text: { fr: "Le fort n'est pas celui qui terrasse les gens, mais celui qui se maîtrise dans la colère.", en: 'The strong one is not the one who overcomes people, but the one who controls himself when angry.', ar: 'ليس الشديد بالصرعة، إنما الشديد الذي يملك نفسه عند الغضب.' } },
];

/** Hadith du jour déterministe (même hadith pour tous un jour donné, hors ligne). */
export function hadithForDay(dayIndex: number): HadithOfDay {
  const n = HADITH_BANK.length;
  return HADITH_BANK[((dayIndex % n) + n) % n]!;
}
