/**
 * Textes fixes de l'assistant (SFG M8-F2, M8-F3). FR = texte exact de la SFG.
 * EN / AR du disclaimer = textes exacts de la SFG (M8-F2). Phrase « sans source » EN / AR : traduction « à valider 🔍 ».
 */
export type Locale = 'ar' | 'fr' | 'en';

export const DISCLAIMER: Readonly<Record<Locale, string>> = {
  fr: 'Ceci est une aide, consultez un savant pour les questions complexes.',
  en: 'This is guidance only — consult a qualified scholar for complex questions.',
  ar: 'هذه مجرد مساعدة، استشر عالِمًا في المسائل المعقدة.',
};

export const NO_SOURCE: Readonly<Record<Locale, string>> = {
  fr: "Je n'ai pas de source fiable là-dessus, demande à un savant.",
  en: "I don't have a reliable source on this — please ask a scholar.", // 🔍 à valider
  ar: 'ليس لدي مصدر موثوق في هذا، اسأل عالِمًا.', // 🔍 à valider
};

/** M10-F4 : refus neutre, sans juger la personne. 🔍 à valider */
export const NEUTRAL_REFUSAL: Readonly<Record<Locale, string>> = {
  fr: "Je ne peux pas t'aider sur ce sujet. Si tu as une question sur la pratique (prière, dhikr, Coran), je suis là.",
  en: "I can't help with this topic. If you have a question about practice (prayer, dhikr, Quran), I'm here.",
  ar: 'لا أستطيع مساعدتك في هذا الموضوع. إن كان لديك سؤال عن العبادة (الصلاة، الذكر، القرآن) فأنا هنا.',
};

/** Divergence : jamais de fatwa, renvoi vers un savant (M8-F3). 🔍 à valider */
export const REFER_SCHOLAR: Readonly<Record<Locale, string>> = {
  fr: 'Les écoles divergent sur ce point : pour ta situation précise, demande à un savant de confiance.',
  en: 'The schools differ on this point: for your specific situation, ask a trusted scholar.',
  ar: 'اختلفت المذاهب في هذه المسألة: لحالتك الخاصة، اسأل عالِمًا تثق به.',
};
