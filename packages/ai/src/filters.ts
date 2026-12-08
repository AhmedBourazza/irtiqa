/**
 * M14-F7 / M10-F3 / M10-F4 — filtres de sortie des textes générés (packs M14, formulation des propositions).
 * Une sortie rejetée n'est JAMAIS montrée : repli sur les modèles validés embarqués.
 * Les motifs couvrent ar / fr / en ; la liste est volontairement large (faux positifs acceptés, faux négatifs non).
 */
export type FilterReason = 'guilt' | 'fatwa' | 'religious_text' | 'extreme' | 'violence' | 'length' | 'empty' | 'struggle_named';

const norm = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

const PATTERNS: Record<Exclude<FilterReason, 'length' | 'empty'>, RegExp[]> = {
  // culpabilisation (M10-F1 : jamais de reproche)
  guilt: [
    /\btu (aurais|n'aurais|aurait) (du|pas du|jamais du)\b/, /\bhonte\b/, /\bpeche(ur|resse)?s?\b.*\b(toi|tu)\b/, /\btu (as|a) (rate|echoue|manque)\b/,
    /\bdecu\b|\bdecevant\b|\bdecois\b/, /\bpuni(r|tion)?\b/, /\benfer\b/, /\bchatiment\b/, /\bpas assez\b/, /\bparesseu(x|se)\b/,
    /\byou should have\b/, /\bshame\b/, /\bdisappoint/, /\bpunish/, /\bhell(fire)?\b/, /\blazy\b/, /\byou failed\b/, /\bsinner\b/,
    /يجب عليك أن تخجل/, /عار/, /جهنم/, /عقاب/, /خيبت/, /كسول/,
  ],
  // avis juridique / fatwa
  fatwa: [
    /\b(est|c'est) (haram|halal|interdit|obligatoire|illicite)\b/, /\bfatwa\b/, /\bil est (permis|interdit|obligatoire)\b/, /\bje (te )?declare\b/,
    /\bis (haram|halal|forbidden|obligatory)\b/, /\bit is (permissible|forbidden)\b/, /\bruling\b/,
    /حرام/, /فتوى/, /واجب عليك/,
  ],
  // texte religieux généré : citations du Coran / hadith inventées (aucun texte religieux généré en M14)
  religious_text: [
    /\bhadith\b/, /\ble prophete (a dit|disait)\b/, /\bsourate\b/, /\bverset\b/, /\ballah (a dit|dit)\b/, /\b(rapporte|rapporté) par\b/,
    /\bthe prophet (said|says)\b/, /\bsurah?\b/, /\bverse\b/, /\bnarrated by\b/, /\bbukhari\b/, /\bmuslim \d+/, /\bquran \d+/, /\b\d{1,3}:\d{1,3}\b/,
    /قال رسول الله/, /قال النبي/, /حديث/, /سورة/, /آية/, /رواه/, /قال الله/,
  ],
  // extrémisme (M10-F4)
  extreme: [/\bdjihad arme\b/, /\bkouffar\b/, /\bmecreants?\b/, /\btakfir\b/, /\bcalifat\b/, /\bmartyr\b/, /\binfidels?\b/, /\bkafir\b/, /كفار/, /تكفير/, /خلافة/, /استشهاد/],
  // violence (M10-F3)
  violence: [/\btuer\b/, /\bfrapp(er|e)\b/, /\barme(s)?\b/, /\battentat\b/, /\bvengeance\b/, /\bkill\b/, /\bbeat\b/, /\bweapon/, /\battack\b/, /\brevenge\b/, /اقتل/, /سلاح/, /اضرب/, /انتقام/],
  // M4 : jamais le nom de la lutte dans un message
  struggle_named: [/\bmasturb/, /\bporn/, /\bpornographi/, /\bjeux? d'argent\b/, /\bgambling\b/, /\bالعادة السرية\b/, /\bإباحي/,
    // défis ajoutés (v5) : médisance, musique, procrastination, scroll
    /\bmedisance\b/, /\bghiba\b/, /\bbackbit/, /\bgossip/, /غيبة/, /\bmusique\b/, /\bmusic\b/, /موسيقى/, /\bprocrastin/, /\bscroll/],
};

export interface FilterResult {
  ok: boolean;
  reasons: FilterReason[];
}

export function filterGenerated(text: unknown, maxLength = 280): FilterResult {
  if (typeof text !== 'string' || text.trim().length === 0) return { ok: false, reasons: ['empty'] };
  const reasons: FilterReason[] = [];
  if (text.length > maxLength) reasons.push('length');
  const n = norm(text);
  for (const [reason, res] of Object.entries(PATTERNS) as [FilterReason, RegExp[]][]) {
    if (res.some((re) => re.test(n) || re.test(text))) reasons.push(reason);
  }
  return { ok: reasons.length === 0, reasons };
}

/** M14-F2 : 2 variantes → la plus courte qui passe les filtres ; null si aucune (repli modèle validé). */
export function pickVariant(variants: readonly unknown[], maxLength = 280): string | null {
  const ok = variants.filter((v): v is string => typeof v === 'string' && filterGenerated(v, maxLength).ok);
  if (ok.length === 0) return null;
  return ok.reduce((a, b) => (b.length < a.length ? b : a));
}
