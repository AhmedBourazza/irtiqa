/**
 * Modèles VALIDÉS embarqués (repli de M14 : quota, erreur, filtre, interrupteur) — `text_source = template`.
 * Ton « pote bienveillant » (jeunes 15-25 ans), tutoyé, aucun reproche, aucun texte religieux généré. À valider 🔍 (Q20).
 */
import type { Locale } from './locale';

type L10n = Readonly<Record<Locale, string>>;

export type ProposalKind = 'step_up' | 'level_up' | 'lighten' | 'recovery_plan';

export const PROPOSAL_TEMPLATES: Readonly<Record<ProposalKind, { title: L10n; body: L10n }>> = {
  step_up: {
    title: { fr: 'On monte d’un cran ?', en: 'Level up a notch?', ar: 'نرفع المستوى قليلًا؟' },
    body: {
      fr: 'Deux semaines que tu tiens le rythme, tu gères 🔥 On ajoute {{prayer}} à tes rappels ? Si c’est non, aucun souci.',
      en: 'Two weeks holding the rhythm, you got this 🔥 Add {{prayer}} to your reminders? If not, no worries.',
      ar: 'أسبوعان وأنت محافظ على الإيقاع، ما شاء الله عليك 🔥 نضيف {{prayer}} إلى تذكيراتك؟ وإن لم ترد، لا مشكلة.',
    },
  },
  level_up: {
    title: { fr: 'Prêt pour le next level ?', en: 'Ready for the next level?', ar: 'جاهز للمستوى التالي؟' },
    body: {
      fr: 'T’es régulier, c’est solide 💪 On passe au niveau {{level}} ? Rien ne bouge sans ton « oui ».',
      en: 'You’re consistent, that’s solid 💪 Move up to {{level}}? Nothing changes without your “yes”.',
      ar: 'انتظامك قوي 💪 ننتقل إلى مستوى {{level}}؟ لا شيء يتغيّر دون موافقتك.',
    },
  },
  lighten: {
    title: { fr: 'On lève un peu le pied ?', en: 'Ease off a little?', ar: 'نخفّف قليلًا؟' },
    body: {
      fr: 'Grosse période, ça arrive à tout le monde. On allège tes objectifs pour repartir tranquille ?',
      en: 'Busy stretch, happens to everyone. Lighten your goals and restart chill?',
      ar: 'فترة مزدحمة، يحدث هذا للجميع. نخفّف أهدافك لنعود بهدوء؟',
    },
  },
  recovery_plan: {
    title: { fr: 'Trop content de te revoir', en: 'So good to see you back', ar: 'سعداء جدًا بعودتك' },
    body: {
      fr: 'On repart ensemble, un objectif à la fois. Pas de pression.',
      en: 'We go again together, one goal at a time. No pressure.',
      ar: 'نعود معًا، هدفًا بعد هدف. بلا ضغط.',
    },
  },
};

/** Mots du jour validés (repli de M14-F1). */
export const WORD_OF_DAY: readonly L10n[] = [
  { fr: 'Un petit pas aujourd’hui, c’est mieux qu’un grand pas jamais fait.', en: 'A small step today beats a big step never taken.', ar: 'خطوة صغيرة اليوم أفضل من خطوة كبيرة لا تأتي أبدًا.' },
  { fr: 'Mieux vaut peu mais régulier que beaucoup une fois.', en: 'A little every day beats a lot once.', ar: 'قليل دائم خير من كثير منقطع.' },
  { fr: 'Chaque prière, c’est un reset ✨', en: 'Every prayer is a reset ✨', ar: 'كل صلاة بداية جديدة ✨' },
  { fr: 'Souffle un coup, puis on avance.', en: 'Take a breath, then let’s move.', ar: 'خذ نفسًا، ثم يلا نكمل.' },
  { fr: 'Tu fais de ton mieux, et ça compte grave.', en: 'You’re doing your best, and that really counts.', ar: 'أنت تبذل جهدك، وهذا مهم جدًا.' },
  { fr: 'Commence par le plus simple, le reste va suivre.', en: 'Start with the easy part, the rest will follow.', ar: 'ابدأ بالأسهل، والباقي سيأتي.' },
  { fr: 'Même si personne te voit, Lui Il te voit.', en: 'Even when no one sees you, He sees you.', ar: 'حتى لو لم يرك أحد، فهو سبحانه يراك.' },
];

export const ENCOURAGEMENTS: readonly L10n[] = [
  { fr: 'Tu gères aujourd’hui 🔥', en: 'You crushed it today 🔥', ar: 'أبدعت اليوم 🔥' },
  { fr: 'Lâche rien, t’es sur la bonne voie 💪', en: 'Keep going, you’re on the right track 💪', ar: 'لا تستسلم، أنت على الطريق الصحيح 💪' },
  { fr: 'Un jour de plus, un niveau de plus.', en: 'One more day, one more level. That’s a W.', ar: 'يوم إضافي، مستوى إضافي.' },
];

export const fillTemplate = (tpl: string, vars: Record<string, string | number>): string => tpl.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? ''));
