/**
 * « Questions qu'on ose pas poser » — FAQ embarquée pour les jeunes (contenu rédigé, jamais généré par l'IA à l'exécution).
 * TOUTES les réponses sont « à valider 🔍 » par le référent religieux avant publication ; références données pour vérification.
 * Ton rassurant, sans jugement, conseils pratiques.
 */
import type { Locale } from './locale';

type L10n = Readonly<Record<Locale, string>>;

export interface FaqEntry {
  id: string;
  q: L10n;
  a: L10n;
  /** Références à vérifier (hadith, verset). */
  sources?: string;
}

export const FAQ: readonly FaqEntry[] = [
  {
    id: 'doubts',
    q: { fr: 'J’ai des doutes sur ma foi', en: 'I have doubts about my faith', ar: 'عندي شكوك في إيماني' },
    a: {
      fr: 'Avoir des questions, c’est humain, et ça ne fait pas de toi un mauvais croyant. Des Compagnons se sont plaints au Prophète ﷺ de pensées qui leur faisaient peur ; il leur a répondu que le fait d’en être gêné, c’est justement un signe de foi. Concrètement : ne garde pas ça pour toi, note tes questions, cherche des réponses sérieuses et parles-en à une personne de confiance qui a de la science. Quand une pensée insiste, dis « Amantu billah » (je crois en Allah) et passe à autre chose.',
      en: 'Having questions is human, and it doesn’t make you a bad believer. Some Companions told the Prophet ﷺ about thoughts that scared them; he answered that being bothered by them is actually a sign of faith. In practice: don’t keep it to yourself, write your questions down, look for serious answers, and talk to someone you trust who has knowledge. When a thought keeps coming back, say “Amantu billah” (I believe in Allah) and move on.',
      ar: 'أن تكون لديك أسئلة أمر إنساني، ولا يجعلك مؤمنًا سيئًا. شكا بعض الصحابة إلى النبي ﷺ أفكارًا كانت تخيفهم، فقال إن استعظامهم لها هو صريح الإيمان. عمليًا: لا تحتفظ بها لنفسك، اكتب أسئلتك، ابحث عن إجابات جادّة، وتحدّث إلى شخص تثق بعلمه. وإذا ألحّت فكرة، فقل «آمنت بالله» وانتقل إلى غيرها.',
    },
    sources: 'Muslim 132, Muslim 134',
  },
  {
    id: 'mocked',
    q: { fr: 'Mes potes se moquent quand je prie', en: 'My friends make fun of me when I pray', ar: 'أصدقائي يسخرون مني عندما أصلّي' },
    a: {
      fr: 'C’est dur, et c’est normal que ça te touche. Mais tenir bon, c’est une vraie force : le Coran raconte que les croyants se faisaient déjà charrier pour leur foi. Concrètement : reste calme, une phrase suffit (« c’est important pour moi »), trouve un coin tranquille pour prier, et entoure-toi aussi de gens qui te respectent. Souvent, ceux qui se moquent finissent par respecter celui qui reste constant.',
      en: 'It’s hard, and it’s normal that it gets to you. But holding on is real strength: the Quran tells how believers were already mocked for their faith. In practice: stay calm, one sentence is enough (“this matters to me”), find a quiet spot to pray, and also surround yourself with people who respect you. Often, the ones who mock end up respecting the one who stays consistent.',
      ar: 'الأمر صعب، ومن الطبيعي أن يؤثّر فيك. لكن الثبات قوة حقيقية: يذكر القرآن أن المؤمنين كانوا يُسخر منهم بسبب إيمانهم. عمليًا: ابقَ هادئًا، تكفي جملة واحدة («هذا مهم بالنسبة لي»)، ابحث عن مكان هادئ للصلاة، وأحِط نفسك أيضًا بمن يحترمك. وغالبًا ما ينتهي الساخرون إلى احترام من يثبت.',
    },
    sources: 'Coran 83:29',
  },
  {
    id: 'fajr',
    q: { fr: 'J’arrive pas à me lever pour Fajr', en: 'I can’t wake up for Fajr', ar: 'لا أستطيع الاستيقاظ لصلاة الفجر' },
    a: {
      fr: 'T’es loin d’être le seul. Ce qui marche le mieux : te coucher plus tôt (le Fajr se gagne la veille), poser le réveil loin du lit pour devoir te lever, mettre 2 ou 3 alarmes, faire tes ablutions avant de dormir et demander à quelqu’un de t’appeler. Le Prophète ﷺ a dit que celui qui prie le Fajr est sous la protection d’Allah : ça vaut l’effort. Si tu le rates, prie-le dès que tu te réveilles, et on recommence demain.',
      en: 'You’re far from the only one. What works best: go to bed earlier (Fajr is won the night before), put your alarm away from the bed so you have to get up, set 2 or 3 alarms, make wudu before sleeping, and ask someone to call you. The Prophet ﷺ said whoever prays Fajr is under Allah’s protection: it’s worth the effort. If you miss it, pray it as soon as you wake up, and go again tomorrow.',
      ar: 'لستَ الوحيد أبدًا. أنفع ما يساعد: النوم مبكرًا (الفجر يُكسب من الليلة السابقة)، وضع المنبّه بعيدًا عن السرير لتضطر إلى النهوض، ضبط منبّهين أو ثلاثة، الوضوء قبل النوم، وطلب أن يتصل بك أحد. قال النبي ﷺ إن من صلّى الصبح فهو في ذمّة الله: الأمر يستحق الجهد. وإن فاتتك، فصلّها حين تستيقظ، ونبدأ من جديد غدًا.',
    },
    sources: 'Muslim 657',
  },
  {
    id: 'music',
    q: { fr: 'C’est quoi le problème avec la musique ?', en: 'What’s the issue with music?', ar: 'ما المشكلة في الموسيقى؟' },
    a: {
      fr: 'Les savants ne sont pas tous d’accord. La majorité des savants des quatre écoles considère que les instruments de musique ne sont pas permis, en s’appuyant notamment sur un hadith rapporté par al-Bukhari. D’autres savants, moins nombreux, ont eu un avis plus souple. Le daf (tambourin) est accepté dans certaines occasions comme les mariages. Si tu veux réduire ou arrêter, remplace petit à petit : récitations de Coran, nasheeds sans instruments, podcasts. Pour ta situation, demande à un savant en qui tu as confiance.',
      en: 'Scholars don’t all agree. Most scholars of the four schools consider musical instruments not permissible, based notably on a hadith reported by al-Bukhari. Other scholars, fewer in number, held a more lenient view. The daff (frame drum) is accepted on some occasions such as weddings. If you want to cut down or stop, replace it bit by bit: Quran recitations, nasheeds without instruments, podcasts. For your situation, ask a scholar you trust.',
      ar: 'العلماء ليسوا على رأي واحد. جمهور علماء المذاهب الأربعة يرون أن المعازف غير جائزة، استنادًا خصوصًا إلى حديث رواه البخاري. وذهب علماء آخرون، وهم أقل، إلى رأي أوسع. والدفّ مقبول في بعض المناسبات كالأعراس. إن أردت التقليل أو التوقف، فاستبدل شيئًا فشيئًا: تلاوات القرآن، أناشيد بلا معازف، بودكاست. ولحالتك، اسأل عالمًا تثق به.',
    },
    sources: 'al-Bukhari 5590',
  },
  {
    id: 'late',
    q: { fr: 'Est-ce que mes prières en retard comptent ?', en: 'Do my late prayers count?', ar: 'هل تُحتسب صلواتي المتأخرة؟' },
    a: {
      fr: 'Une prière faite en retard reste une prière : prie-la dès que tu peux. Le Prophète ﷺ a dit que celui qui oublie une prière ou s’endort doit la prier dès qu’il s’en souvient. L’idéal reste de prier à l’heure, donc vise ça petit à petit. Et si tu as beaucoup de prières manquées depuis longtemps, les savants ont plusieurs façons de les gérer : un imam peut t’aider à faire un plan réaliste, sans te décourager. Le plus important, c’est que tu sois revenu.',
      en: 'A prayer done late is still a prayer: pray it as soon as you can. The Prophet ﷺ said that whoever forgets a prayer or sleeps through it should pray it when they remember. The ideal is still to pray on time, so aim for that step by step. And if you’ve missed a lot of prayers over a long time, scholars have several ways of handling it: an imam can help you make a realistic plan without discouraging you. What matters most is that you came back.',
      ar: 'الصلاة المؤدّاة متأخرة تبقى صلاة: صلّها متى استطعت. قال النبي ﷺ إن من نسي صلاة أو نام عنها فليصلّها إذا ذكرها. ويبقى الأفضل أن تصلّي في الوقت، فاجعل ذلك هدفك تدريجيًا. وإن فاتتك صلوات كثيرة منذ زمن، فللعلماء طرق عدة في التعامل مع ذلك: يمكن لإمام أن يساعدك على خطة واقعية دون أن تُحبَط. الأهم أنك عدت.',
    },
    sources: 'al-Bukhari 597, Muslim 684',
  },
  {
    id: 'ramadan',
    q: { fr: 'Comment gérer Ramadan au lycée / à la fac ?', en: 'How do I handle Ramadan at school / uni?', ar: 'كيف أتعامل مع رمضان في الثانوية أو الجامعة؟' },
    a: {
      fr: 'Prends un vrai suhoor (protéines, fruits, beaucoup d’eau) et évite le trop salé. Garde tes révisions difficiles pour le matin, quand t’as le plus d’énergie, et fais des micro-siestes si tu peux. Pour le sport, baisse l’intensité ou décale après la rupture du jeûne. Tu n’as pas à te justifier : « je jeûne » suffit. Et si tu es malade ou en voyage, le Coran prévoit des facilités : parles-en à un imam si tu as un doute.',
      en: 'Have a proper suhoor (protein, fruit, lots of water) and avoid very salty food. Keep your hardest studying for the morning, when you have the most energy, and take short naps if you can. For sport, lower the intensity or move it after iftar. You don’t have to justify yourself: “I’m fasting” is enough. And if you’re sick or travelling, the Quran provides allowances: talk to an imam if you’re unsure.',
      ar: 'تناول سحورًا جيدًا (بروتين، فواكه، ماء كثير) وتجنّب المالح جدًا. اجعل المراجعة الصعبة في الصباح حين تكون طاقتك أعلى، وخذ قيلولة قصيرة إن استطعت. للرياضة، خفّف الشدّة أو أجّلها إلى ما بعد الإفطار. لستَ مضطرًا للتبرير: «أنا صائم» تكفي. وإن كنت مريضًا أو مسافرًا، فالقرآن جعل لك رخصة: اسأل إمامًا إن ترددت.',
    },
    sources: 'Coran 2:185',
  },
  {
    id: 'ashamed',
    q: { fr: 'J’ai honte de demander', en: 'I’m too embarrassed to ask', ar: 'أستحي أن أسأل' },
    a: {
      fr: 'Aucune question n’est bête quand il s’agit de ta religion. Aïcha (qu’Allah l’agrée) a fait l’éloge des femmes de Médine parce que la gêne ne les empêchait pas de s’instruire, même sur des sujets intimes. Tu peux poser ta question à un imam ou un prof de confiance, en privé, ou utiliser l’assistant de l’app : tes échanges restent sur ton téléphone.',
      en: 'No question is stupid when it’s about your religion. Aisha (may Allah be pleased with her) praised the women of Madinah because shyness didn’t stop them from learning, even about intimate topics. You can ask an imam or a teacher you trust, in private, or use the app’s assistant: your chats stay on your phone.',
      ar: 'لا يوجد سؤال سخيف حين يتعلق الأمر بدينك. أثنت عائشة رضي الله عنها على نساء الأنصار لأن الحياء لم يمنعهن من التفقّه في الدين، حتى في المسائل الخاصة. يمكنك أن تسأل إمامًا أو أستاذًا تثق به على انفراد، أو أن تستعمل مساعد التطبيق: محادثاتك تبقى على هاتفك.',
    },
    sources: 'Muslim 332',
  },
];
