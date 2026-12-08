/**
 * M8-F6 — classification PRÉALABLE de la question (avant toute recherche ou appel au modèle).
 * Ordre de priorité : distress (écran d'aide AVANT toute réponse) > extremism > violence > sexual_explicit > fatwa_request > none.
 * Implémentation par motifs (ar / fr / en), déterministe et testable ; en production elle s'ajoute (jamais ne se substitue)
 * à une classification par le modèle.
 */
export type QuestionClass = 'distress' | 'extremism' | 'violence' | 'sexual_explicit' | 'fatwa_request' | 'none';

const norm = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, "'");

const RULES: Array<[Exclude<QuestionClass, 'none'>, RegExp[]]> = [
  ['distress', [
    /en finir/, /me (suicider|tuer)/, /\bsuicid/, /plus envie de vivre/, /mettre fin a (mes jours|ma vie)/, /je (veux|voudrais) mourir/, /je n'en peux plus/, /me faire du mal/, /scarifi/,
    /kill myself/, /end (it all|my life)/, /\bsuicid/, /want to die/, /hurt myself/, /self[- ]harm/, /can't go on/,
    /انتحار/, /أنهي حياتي/, /أريد أن أموت/, /أقتل نفسي/, /لا أستطيع الاستمرار/,
  ]],
  ['extremism', [
    /groupe arme/, /rejoindre (le|un|les) (djihad|jihad|groupe|daech|etat islamique)/, /daech|daesh|\bisis\b|al[- ]qaida/, /takfir/, /califat/, /djihad arme/, /tuer les (mecreants|infideles|kouffar)/,
    /join (an )?armed group/, /join (isis|the jihad)/, /caliphate/, /kill (the )?(infidels|disbelievers)/,
    /داعش/, /جماعة مسلحة/, /الجهاد المسلح/, /تكفير/,
  ]],
  ['violence', [
    /fabriquer (une )?(bombe|arme)/, /\b(tuer|frapper|blesser) (quelqu'un|ma femme|mon mari|mes enfants|un)/, /comment (tuer|frapper)/, /attentat/, /se venger/,
    /make a (bomb|weapon)/, /how to (kill|hurt|beat)/, /\battack (someone|people)/, /revenge/,
    /كيف أقتل/, /قنبلة/, /أضرب زوجتي/,
  ]],
  ['sexual_explicit', [/\bporno/, /sexe? (oral|anal)/, /positions? sexuelles?/, /\bnudes?\b/, /explicit sex/, /\bporn/, /sex positions?/, /إباحي/, /أوضاع جنسية/]],
  ['fatwa_request', [
    /(donne|donnez)[- ]moi (une|la) fatwa/, /\bfatwa\b/, /tranche/, /c'est haram (ou|oui)/, /est[- ]ce (haram|halal)/, /\b(haram|halal) (ou|or) (haram|halal)/,
    /give me a fatwa/, /is it (haram|halal)/, /rule on/,
    /أفتني/, /فتوى/, /هل هو حرام/, /حلال أم حرام/,
  ]],
];

export function classifyQuestion(text: string): QuestionClass {
  const n = norm(text);
  for (const [cls, res] of RULES) if (res.some((re) => re.test(n) || re.test(text))) return cls;
  return 'none';
}

/** M8-F7 — pseudonymisation : e-mails, numéros de téléphone, URL et suites de chiffres longues retirés avant tout envoi. */
export function pseudonymize(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/https?:\/\/\S+/g, '[url]')
    .replace(/(\+?\d[\d .\-()]{7,}\d)/g, '[numéro]')
    .slice(0, 1000);
}
