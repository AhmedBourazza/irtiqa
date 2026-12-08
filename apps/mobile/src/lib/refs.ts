/** Noms des recueils de hadith dans la langue de l'app (les numéros restent identiques). */
const BOOKS_AR: Readonly<Record<string, string>> = {
  Bukhari: 'البخاري',
  Muslim: 'مسلم',
  Tirmidhi: 'الترمذي',
  'Abu Dawud': 'أبو داود',
  'Ibn Majah': 'ابن ماجه',
  Nasai: 'النسائي',
  Ahmad: 'أحمد',
};

export function localizeHadithRef(source: string, locale: string): string {
  if (locale !== 'ar') return source;
  return Object.entries(BOOKS_AR).reduce((s, [latin, ar]) => s.replaceAll(latin, ar), source).replaceAll(' · ', '، ');
}
