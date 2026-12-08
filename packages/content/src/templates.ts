/**
 * Modèles VALIDÉS embarqués (repli de M14 : quota, erreur, filtre, interrupteur) — `text_source = template`.
 * Ton tutoyé, bienveillant, aucun reproche, aucun texte religieux généré. À valider 🔍 (Q20).
 */
import type { Locale } from './locale';

type L10n = Readonly<Record<Locale, string>>;

export type ProposalKind = 'step_up' | 'level_up' | 'lighten' | 'recovery_plan';

export const PROPOSAL_TEMPLATES: Readonly<Record<ProposalKind, { title: L10n; body: L10n }>> = {
  step_up: {
    title: { fr: 'On ajoute une prière ?', en: 'Add one more prayer?', ar: 'نضيف صلاة؟' },
    body: {
      fr: "Tu tiens bien ton rythme depuis deux semaines. On ajoute {{prayer}} à tes rappels ? Tu peux dire non, rien ne change.",
      en: "You've kept your rhythm for two weeks. Shall we add {{prayer}} to your reminders? You can say no, nothing changes.",
      ar: 'حافظت على وتيرتك منذ أسبوعين. هل نضيف {{prayer}} إلى تذكيراتك؟ يمكنك الرفض ولن يتغير شيء.',
    },
  },
  level_up: {
    title: { fr: 'Prêt pour le niveau suivant ?', en: 'Ready for the next level?', ar: 'مستعد للمستوى التالي؟' },
    body: {
      fr: 'Ta régularité est solide. On te propose de passer au niveau {{level}}. Rien ne change sans ton « oui ».',
      en: 'Your consistency is solid. We suggest moving to the {{level}} level. Nothing changes without your "yes".',
      ar: 'انتظامك قوي. نقترح عليك الانتقال إلى مستوى {{level}}. لن يتغير شيء دون موافقتك.',
    },
  },
  lighten: {
    title: { fr: 'On allège un peu ?', en: 'Lighten things a little?', ar: 'نخفف قليلًا؟' },
    body: {
      fr: "Ces derniers jours ont été chargés, c'est normal. On allège tes objectifs pour repartir tranquillement ?",
      en: "The last few days have been busy, that's normal. Shall we lighten your goals to restart gently?",
      ar: 'كانت الأيام الأخيرة مزدحمة، وهذا طبيعي. هل نخفف أهدافك لنبدأ بهدوء؟',
    },
  },
  recovery_plan: {
    title: { fr: 'Content de te revoir', en: 'Good to see you', ar: 'سعداء برؤيتك' },
    body: {
      fr: "On reprend tranquillement, avec un seul objectif à la fois, à ton rythme.",
      en: 'We restart gently, with one goal at a time, at your pace.',
      ar: 'نبدأ بهدوء، بهدف واحد في كل مرة، على راحتك.',
    },
  },
};

/** Mots du jour validés (repli de M14-F1). */
export const WORD_OF_DAY: readonly L10n[] = [
  { fr: "Un petit pas aujourd'hui vaut mieux qu'un grand pas jamais fait.", en: 'A small step today beats a big step never taken.', ar: 'خطوة صغيرة اليوم خير من خطوة كبيرة لا تُخطى أبدًا.' },
  { fr: 'La régularité compte plus que la quantité.', en: 'Consistency matters more than quantity.', ar: 'الاستمرار أهم من الكثرة.' },
  { fr: 'Chaque prière est un nouveau départ.', en: 'Every prayer is a fresh start.', ar: 'كل صلاة بداية جديدة.' },
  { fr: "Prends un moment pour souffler, puis avance.", en: 'Take a moment to breathe, then move forward.', ar: 'خذ لحظة لتتنفس، ثم تقدّم.' },
  { fr: 'Tu fais de ton mieux, et ça compte.', en: "You're doing your best, and that counts.", ar: 'أنت تبذل جهدك، وهذا مهم.' },
  { fr: 'Commence par ce qui est facile, le reste suivra.', en: 'Start with what is easy, the rest will follow.', ar: 'ابدأ بالسهل، وسيتبعه الباقي.' },
  { fr: 'Ton effort est vu, même quand personne ne le voit.', en: 'Your effort is seen, even when no one sees it.', ar: 'جهدك مرئي، حتى عندما لا يراه أحد.' },
];

export const ENCOURAGEMENTS: readonly L10n[] = [
  { fr: 'Bien joué pour aujourd’hui.', en: 'Well done today.', ar: 'أحسنت اليوم.' },
  { fr: 'Continue, tu es sur la bonne voie.', en: "Keep going, you're on the right track.", ar: 'واصل، أنت على الطريق الصحيح.' },
  { fr: 'Une journée de plus, une force de plus.', en: 'One more day, one more strength.', ar: 'يوم إضافي، قوة إضافية.' },
];

export const fillTemplate = (tpl: string, vars: Record<string, string | number>): string => tpl.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? ''));
