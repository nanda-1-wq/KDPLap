/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content rules (step 11, A+ page)
   /js/aplus-rules.js   (tested by tests/aplus-rules.test.js, corpus in tests/fixtures/aplus-corpus.js)

   Pure rules, no DOM and no network: they run in the browser and in Deno. KDP's help pages are
   G4WB7VPPEAREHAAD and GHL7P99B7AA543CN; the plan is docs/reviews/2026-12-17-v3-stage3-plan.md, section 5.
   "Nothing found" is not a promise that KDP accepts the page. A check never changes a text.

   It uses, and does not copy: js/title-checks.js and js/metadata-rules.js (the word lists, the patterns),
   js/sentences.js and js/text-checks.js (numbers with no source), js/section-check-key.js (the hash).
   Load them first. Where an A+ text needs another answer than a keyword, IN_A_SENTENCE says why.

   modules = book_aplus.modules, as 0043 and 0044 store it. facts = what the page knows, every part optional:
     book         { title, pen }        your own names are never "another book"
     competitors  [{ title, author }]   from 02 (aplus_json)
     sources      text                  kdpTextChecks.knownOf(brief, research, chapters). null: they could not be read,
                                        so no number is called unsourced
     missing      Set or array          the asset ids that are no longer in Uploads
     cover        false                 when the book has no cover
     pictures     { [picture id]: { bytes, ext, px: { [layer id]: n }, contrast: { [layer id]: n }, key } }
                                        bytes and ext of the file made; px on a 970 px wide picture;
                                        key: what made.key would be today

   kdpAplusRules
     LIMITS, RULES [{ code, level, markable, title }], MODULES { type: { name, pics } }
     moduleName(module)         → KDP's own name of it; an image_overlay has two, by its look (0044)
     check(modules, facts)      → [{ rule, level: 'red' | 'amber', module, picture, layer, text, words, markable, hash }],
                                  red first, then the order of the page. module, picture and layer are ids (null when
                                  it is not about one). text: the whole text that broke the rule. hash: its key, only when
                                  it can be marked as OK. One finding for each rule and text.
                                  field: 'heading', 'body' or 'alt', only when it is about that field of the page
     coverless(modules)         → { nums: ['01', '05'], words } of the story pictures with no cover on them, or null.
                                  Ask it only for a book with no cover (Part 12b)
     addMark(marks, finding)    → the marks with this one, or null when it cannot be marked (or 100 are kept already)
     dropMark(marks, finding)   → the marks without this one (Undo)
     applyMarks(findings, marks)→ { open, marked, marks }: marks without the ones that match nothing any more. Save
                                  those only when all facts were read
     verdict(modules, findings, marks) → { canDownload, red, marked, amber, rules, card: { state, text, button, hint } }
                                  red and amber count findings; rules counts the different rules to fix. card: 11's (99d, 19)
     fileName(module, i, j, ext) → "01-core-promise.png"
     textFile(modules, facts)    → a-plus-text.txt
═══════════════════════════════════════════════════ */

(function (root) {
  const LIMITS = Object.freeze({ alt: 100, fileBytes: 2000000, textPx: 28, quotes: 4, contrast: 4.5, marks: 100 });

  // The 10 markable codes are those of aplus_marks_ok (0043). Titles: design 99, "KDP's A+ rules".
  const RED = [
    ['price', 'No prices or promotions'], ['buy', 'No buying words'], ['reviews', 'No customer reviews'],
    ['quotes', 'Up to four quotes from known publications'], ['contact', 'No links or contact details'],
    ['boast', 'No boasts or guarantees'], ['health', 'No health claims'],
    ['other_book', 'No comparing with other authors’ books'], ['caps', 'No all-caps strings'], ['time', 'No time words'],
  ];
  const FIX = [
    ['alt_missing', 'Alt text on every picture'], ['alt_long', 'Alt text of 100 characters at most'], ['picture_missing', 'Every picture is there'],
    ['no_words', 'You confirmed: no words on your picture'], ['file_size', 'JPG or PNG, RGB, under 2 MB'], ['text_on_picture', 'No words on three-image and overlay pictures'],
  ];
  const NOTE = [
    ['text_small', 'Words readable on phones'], ['time_word', 'New, now and yet'], ['digits', 'Numbers under 10 spelled out'],
    ['quote_source', 'Quotes are from known publications'], ['contrast', 'Words easy to read'], ['unsourced', 'Numbers have a source'],
    ['book_changed', 'Pictures match the book'], ['alt_weak', 'Alt text says what the picture shows'], ['emoji', 'No emojis'],
    ['page_picture', 'Book pages readable on phones'], ['no_cover', 'Your cover on the pictures'],
  ];
  // The story pictures that show the cover (js/aplus/templates.js): with no cover they are made of words only.
  const COVER_STORY = /^(?:promise|change)$/;
  // A picture made from pages of the book (js/aplus/page-picture.js KINDS): the rules cannot read its words.
  const PAGE_PICTURE = /^page_(?:spread|contents|chapter)$/;
  const table = (list, level, markable) => list.map(([code, title]) => Object.freeze({ code, level, markable, title }));
  const RULES = Object.freeze([...table(RED, 'red', true), ...table(FIX, 'red', false), ...table(NOTE, 'amber', false)]);
  const RULE = new Map(RULES.map((r) => [r.code, r]));

  const SAYS = {
    price: 'KDP rejects prices and promotions.', buy: 'KDP rejects calls to buy.', reviews: 'KDP does not allow customer reviews.',
    contact: 'KDP does not allow links or contact details.', boast: 'KDP rejects boasts and guarantees.', health: 'KDP rejects health claims.',
    other_book: 'KDP rejects other authors and their books.', time: 'KDP rejects words about time.',
  };
  // Part 9 (owner, Dec 22): a boast that only names a test or an approval is fine with its source.
  const SAYS_CERTIFIED = 'Add who certified it and the year, then Mark as OK.';

  // KDP has two overlay modules and no plain one (names checked in KDP, Dec 22): the look of 0044 says which.
  const OVERLAY = Object.freeze({ dark: 'Standard Image & Dark Text Overlay', light: 'Standard Image & Light Text Overlay' });
  // pics: how many pictures KDP's module takes. slug: the file name of a module that has no story role.
  // Read a module's name with moduleName(m), never from this table: an overlay has two.
  const MODULES = Object.freeze({
    image_header: { name: 'Standard Image Header With Text', pics: 1, slug: 'image-header' },
    single_left: { name: 'Standard Single Left Image', pics: 1, slug: 'left-image' },
    single_right: { name: 'Standard Single Right Image', pics: 1, slug: 'right-image' },
    three_images: { name: 'Standard Three Images & Text', pics: 3, slug: 'three-images', noText: 'Put the words in the caption.' },
    image_overlay: { name: OVERLAY.dark, names: OVERLAY, pics: 1, slug: 'image-overlay', noText: 'Put the words in the overlay box.' },
    standard_text: { name: 'Standard Text', pics: 0, slug: 'text' },
  });
  /** KDP's name of this module, to find it in KDP's "Add module" list. An overlay's name depends on its look. */
  const moduleName = (m) => { const M0 = MODULES[m.type]; return M0.names && Object.hasOwn(M0.names, m.look) ? M0.names[m.look] : M0.name; };
  const ROLE_SLUG = { promise: 'core-promise', method: 'method', benefits: 'benefits', inside: 'inside', change: 'transformation' };

  const T = () => root.kdpTitleChecks;
  const M = () => root.kdpMetadataRules;
  const str = (s) => String(s === null || s === undefined ? '' : s);
  const line = (s) => str(s).replace(/\s+/g, ' ').trim();
  const size = (s) => [...s].length;   // characters as Postgres char_length counts them
  const clip = (s, n = 60) => { const c = [...line(s)]; return c.length > n ? `${c.slice(0, n - 1).join('').trim()}…` : c.join(''); };
  const quoted = (list) => list.map((x) => `“${clip(x)}”`).join(', ');
  const two = (i) => String(i + 1).padStart(2, '0');
  /** How a reader sees a text: full-width letters as plain ones, invisible characters gone (the server's seen()). */
  const seen = (s) => str(s).normalize('NFKC').replace(/\p{Cf}/gu, '');

  // ── Finding the words ──
  // A pattern is [rule, regex, fine?]. fine({ before, after, prev, next, hit }) is true when the words mean something else here.
  const rx = (source) => new RegExp(source, 'giu');
  const all = (re) => new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  const oneOf = (words) => new RegExp(`^(?:${words})$`, 'iu');

  /** A phrase of a list: any case, its words next to each other. A full stop between them is not allowed: "in order. Now". */
  const phrase = (p) => rx(`(?<![\\p{L}\\p{N}])${p.split(/[\s-]+/).map((w) => w.replace(/\./g, '\\.')).join('[\\s\\p{Pd}]+')}(?![\\p{L}\\p{N}])`);

  const BOOKS = '(?:books?|guides?|workbooks?|cookbooks?|handbooks?|manuals?|titles?)';
  const NOT = /\b(?:no|not|never|nor|cannot|can['’]?t|won['’]?t|doesn['’]?t|don['’]?t|without|nothing|nobody)\s+(?:\p{L}+\s+){0,3}$/iu;
  const opens = (before) => /(?:^|[.!?:…])[\s"“”'’()]*$/u.test(before);

  // "free" is red only when something is given away. These nouns are what a book gives away.
  const GIFT = oneOf('(?:books?|e-?books?|audio(?:book)?|copy|copies|gifts?|downloads?|shipping|delivery|chapters?|samples?|trial|guides?|workbooks?|worksheets?|printables?|pdfs?|templates?|access|videos?|courses?|resources?|extras?|planners?|checklists?|journals?|apps?|bonus|lessons?|membership|preview|with)');
  const FREE_OF = oneOf('(?:sugar|gluten|dairy|lactose|fat|nut|egg|meat|grain|oil|salt|debt|stress|guilt|pain|drug|smoke|clutter|plastic|screen|worry|fear|judg[e]?ment)');
  const FREE_NEXT = oneOf('(?:up|from|of|to|time|your|yourself|his|her|their|our|my|the|hours?|minutes?|mornings?|afternoons?|evenings?|nights?|weekends?|days?|weeks?|hands?|space|spot|moments?|will|weights?|range|seat|chair|table|corner|wall|choice|speech|writing|play|and|enough)');

  function fineFree({ before, prev, next }) {
    const p = prev.toLowerCase(), claim = M().KEYWORD_LISTS.FREE_CLAIM.includes(p);
    if (/^\p{L}/u.test(p) && !T().SMALL.has(p) && !claim) {
      if (FREE_OF.test(p)) return true;                                             // "guilt free breaks"
      return !(GIFT.test(next) || (!next && p === 'one') || /^(?:includ(?:es?|ed|ing)|plus|offers?|extra|ships?)$/.test(p));   // "includes free …", "get one free"
    }
    return FREE_NEXT.test(next) || /\b(?:you|we|they|i)\s+are\s+$/iu.test(before);
  }
  const fineSale = ({ prev, next }) => /^(?:first|next|last|an?|the|each|every|one|per|any|this|that|your|for|garage|yard|estate|single)$/i.test(prev)
    && !/^(?:prices?|ends?|now|on|today|starts?|event|is)$/i.test(next);
  const fineOut = ({ before, prev }) => !opens(before) && !/^(?:is|are|it['’]s|also|books?|workbook|guide|edition|volume|paperback|audiobook|e-?book)$/iu.test(prev);
  const fineToBuy = ({ before }) => /\b(?:what|which|when|whether|how)\b[^.!?]{0,20}\bto\s+$/iu.test(before);   // "what to buy now and what to buy later"
  const fineOrder = (c) => /^in$/i.test(c.prev) || fineToBuy(c);                                                // "put your desk in order today"
  const fineMust = ({ before, prev, hit }) => !/\p{Pd}/u.test(hit) && !opens(before) && !/^(?:an?|the|this|your|our|another|one|real|true)$/i.test(prev);   // "you must have a plan"
  const fineFirst = ({ after }) => !new RegExp(`^\\s+(?:\\p{L}+\\s+){0,2}?(?:${BOOKS}|(?:best)?sellers?|choice|rated|authors?|pick|resource)\\b`, 'iu').test(after);   // "your number one job"
  // Why these differ from the keyword rule of 10: a keyword is a search phrase, where the word is nearly always a claim. An A+ text
  // is a sentence, and these phrases have a plain meaning there. Every other phrase of the lists is red as it stands.
  const IN_A_SENTENCE = {
    free: fineFree, sale: fineSale, 'out now': fineOut, 'order now': fineOrder, 'order today': fineOrder, 'buy now': fineToBuy, 'buy today': fineToBuy,
    'must have': fineMust, 'must read': fineMust, 'number one': fineFirst, 'number 1': fineFirst, 'no. 1': fineFirst, 'no 1': fineFirst,
    discount: ({ before }) => /\b(?:asks?|asked|asking|wants?|wanted|begs?)\s+(?:(?:you|me|us|him|her|them)\s+)?(?:for\s+)?(?:an?|the)\s+$/iu.test(before),   // "when a client asks for a discount"
    'today only': ({ next }) => /^(?:what|the|one|if|when|an?)$/i.test(next),                                  // "do today only what you can"
    'just released': ({ next }) => /^(?:from|the|her|his|it|them)$/i.test(next),
  };
  const PRICE = new Set(['free', 'bonus', 'sale', 'discount', 'discounted', 'cheap', 'cheapest', 'on sale', 'special offer']);
  const TIMED = new Set(['limited time', 'hot new release']);

  // "$500 a month" in a budget book is not a price. The amount is one with .99, next to a price word, or near the book.
  function fineMoney({ before, after, hit, whole }) {
    const amount = `${hit}${after}`.match(/^(?:[$£€¥]\s?)?\d[\d,.]*/u)[0].replace(/[.,]+$/, ''), rest = `${hit}${after}`.slice(amount.length);
    if (/[.,](?:99|95|49)$/.test(amount) || whole.length < 60 && line(whole).replace(/[\s.!]/g, '').length <= amount.length) return false;
    const rate = /^\s*(?:dollars|euros|usd|eur)?\s*(?:an?|per|each|every|left|to|in|of|and|or)\b/iu.test(rest);   // "just $5 a day"
    if (!rate && /\b(?:only|just|now|was|price[sd]?)\s*(?:at|is|:)?\s*$/iu.test(before)) return false;
    const near = `${before.split(/[.!?]/).at(-1)} ${rest.split(/[.!?](?!\d)/)[0]}`;
    return !/\b(?:paperback|hardcover|kindle|e-?book|workbook|edition|(?:this|the|my|our)\s+book|(?:this|your|a|per|each|every)\s+copy)\b/iu.test(near);
  }

  // "Under ten dollars" standing alone is what the book costs. "Weeknight dinners under $10" and "dinner for under $10" are a budget.
  const AMOUNT = '(?:[$£€¥]\\s?\\d[\\d,.]*|(?:\\d[\\d,.]*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|twenty[\\s-]five|thirty|forty|fifty|a\\s+hundred)\\s+(?:dollars|bucks|euros|pounds))';
  const fineUnder = ({ before }) => {
    const start = before.replace(/\b(?:(?:for|at|all|now|only|just)\s+)+$/iu, '');
    return !opens(start) && !new RegExp(`\\b(?:yours|this|priced|chapters|pages|${BOOKS})\\s+$`, 'iu').test(start);
  };

  // Readers and buyers can only mean the book. Parents, students and teachers name many things ("Teachers call it wait time"),
  // so with them it takes a word of praise or a book.
  const CALL = '(?:call(?:s|ed)?|(?:are|is)\\s+calling|describe[sd]?)\\s+(?:it|this(?:\\s+\\p{L}+)?)\\b(?!\\s+a\\s+day\\b)';
  const PRAISE = `(?:life[\\s-]?(?:sav|chang)ing|life[\\s-]?savers?|life[\\s-]?changers?|game[\\s-]?chang(?:ers?|ing)|must|best|clearest|brilliant|amazing|essential|invaluable|indispensable|priceless|perfect|${BOOKS})`;
  const fineCall = ({ before }) => /\b(?:when|if|what|whatever|why|how|where)\s+(?:\p{L}+\s+){0,2}$/iu.test(before);   // "when customers call it a defect, listen"

  const CONDITIONS = '(?:diabetes|cancer|arthritis|insomnia|anxiety|depression|adhd|autism|asthma|migraines?|headaches?|eczema|psoriasis|acne|allerg(?:y|ies)|hypertension'
    + '|(?:high\\s+)?blood\\s+pressure|cholesterol|dementia|alzheimer[\'’]?s|parkinson[\'’]?s|epilepsy|obesity|vertigo|sciatica|tinnitus|ptsd|infections?|infertility|panic\\s+attacks?'
    + '|sleep\\s+apnea|(?:heart|liver|kidney|lung|gum|thyroid|autoimmune|chronic|mental)\\s+(?:disease|illness)|pain(?!\\s+(?:points?|of)\\b))';
  const HEALS = '(?:cur(?:e|es|ed|ing)|treat(?:s|ed|ing)?|heal(?:s|ed|ing)?|revers(?:e|es|ed|ing)|prevent(?:s|ed|ing)?|mitigat(?:e|es|ed|ing)|eliminat(?:e|es|ed|ing)'
    + '|reliev(?:e|es|ed|ing)|ends?|beats?|stops?|fights?|banish(?:es)?|fix(?:es)?|get(?:s|ting)?\\s+rid\\s+of)';
  // "does not treat or cure arthritis"; "treat your anxiety as a signal"
  const fineHealth = ({ before, after, hit }) => /\b(?:no|not|never|nor|cannot|can['’]?t|won['’]?t|doesn['’]?t|don['’]?t)\s+(?:(?:diagnose|cure|treat|heal|prevent|mitigate|claim|promise|try|aim|meant|intended|to|or|and),?\s+){0,6}$/iu.test(before)
    || (/^treat/i.test(hit) && /^\s+(?:as|like)\b/iu.test(after));

  const VERBS = '(?:leave|miss|skip|forget|ignore|get|tell|fail|promise|assume|say|start|stop|make|give|are|do|don[\'’]t|never|only|won[\'’]t)';
  const fineOwnBooks = ({ before }) => /\b(?:my|our)\s+$/iu.test(before);

  // ── Part 3b: the lines that got through at STOP 3 ──
  // "Take 20% off your next order" is an offer. "Cut 50 percent off your screen time" and "cut the top half off" are not.
  const PERCENT = '(?:\\d+|five|ten|fifteen|twenty(?:[\\s-]five)?|thirty|forty|fifty|sixty|seventy(?:[\\s-]five)?|eighty|ninety)\\s*(?:%|percent\\b|per\\s+cent\\b)';
  const SOLD = `(?:orders?|purchases?|prices?|cop(?:y|ies)|carts?|baskets?|totals?|sets?|bundles?|series|checkout|paperbacks?|hardcovers?|e-?books?|editions?|${BOOKS})`;
  const fineOff = ({ hit, before, after }) => {
    if (/\blights?\s+$/iu.test(before)) return true;
    if (/\bprices?\b/iu.test(before) || new RegExp(`^\\s+(?:[\\p{L}'’]+\\s+){0,3}?${SOLD}\\b`, 'iu').test(after)) return false;
    const cut = /\b(?:cut|cuts|cutting|trim|slice|saw|snip|chop|shave|scrape|wipe|break)\s+(?:\p{L}+\s+){0,3}$/iu.test(before);
    if (cut && /^half/i.test(hit)) return !/^\s+(?:today|now|at\s+checkout|this|when)\b/iu.test(after);
    return (cut || /\b(?:take|takes|taking|knock|leave)\s+(?:\p{L}+\s+){0,3}$/iu.test(before)) && /^\s+(?:your|the|each|every|an?|his|her|their|my|our)\s+\p{L}/iu.test(after);
  };
  // "Save ten percent every month", "save 20 percent for taxes": what the reader puts aside
  const fineSave = ({ after }) => /^\s+(?:(?:each|every|per|a)\s+(?:month|week|year|day|pay\w*)|(?:from|for|towards?)\s+(?:(?:each|every|your|the|an?)\s+)?(?:tax(?:es)?|retirement|savings|emergenc\w+|later|college|pay\w*|rainy|future|goals?|debts?))\b/iu.test(after);

  const BODY = '(?:(?:your|my|the|back|neck|knee|hip|joint|shoulder|foot|tooth|muscle|nerve|lower|chronic|severe|daily|constant|tension|cluster|morning)\\s+){0,3}';
  // The condition ends the thought. "No more anxiety about money" and "no more ADHD guilt" go on, and are no claim.
  const ENDS = '(?=\\s*(?:$|\\n|[.,!?;:&\\u2013\\u2014]|\\s\\p{Pd}|(?:and|or|in(?!\\s+the\\s+neck)|after|for|by|ever|tonight|again|with|when|while|at\\s+night)\\b))';
  const fineRelief = ({ before }) => NOT.test(before) || /\b(?:ask|asks|asking|talk|about|what|which|whether)\b[^.!?\n]{0,40}$/iu.test(before);

  // "what proven by science means", "research backed her up", "is it backed by research?"
  const fineProof = ({ before, after }) => NOT.test(before) || (/(?:^|[.!?\n])\s*(?:is|are|was|were)\s[^.!?\n]{0,40}$/iu.test(before) && /^[^.!\n]{0,40}\?/u.test(after)) || /\b(?:whether|if|what|which)\b[^.!?\n]{0,40}$/iu.test(before) || /^\s+(?:by|her|him|them|it|me|us|up|the|this|that|an?)\b/iu.test(after);

  // "Students love this plan" is a review, "students love short breaks" is not.
  const FANS = '(?:readers|customers|buyers|reviewers|students|parents|teachers|learners|families|people|adults|beginners)';
  const LOVE = '(?:(?:really|all|just|simply|absolutely|still|already)\\s+)?(?:loved?|adored?|rave\\s+about|swear\\s+by|recommend)';
  const fineLove = ({ before }) => /\b(?:when|if|until|whether)\s+(?:\p{L}+\s+){0,2}$/iu.test(before);
  const fineLoveIt = (c) => fineLove(c) || /\b(?:your|so|make)\s+$/iu.test(c.before);

  const ANSWER = '(?:plan|method|system|program|routine|approach|strategy|formula|technique|solution|workout|diet)';
  // "the only plan that works is the one you keep", "the only method you need to learn first", "pick the only routine that works for you"
  const fineOnly = ({ before, after }) => NOT.test(before) || /^\s+(?:(?:today|tonight|now)\s+)?(?:is|are|to)\b/iu.test(after)
    || (/^\s+for\s+(?:you|me|us|them|some)\b/iu.test(after) && /\b(?:pick|find|choose|keep)\s+(?:the\s+)?$/iu.test(before));

  // Part 9 (owner, Dec 22): words that say who tested or approved the book. KDP wants to know who and when. "Not tested yet" and
  // "what tested means" claim nothing; "nothing but proven steps" does.
  const CERTIFIED = '(?:recommended\\s+by|certified|tested|approved|proven|validated)';
  const fineCertified = ({ before }) => /\b(?:(?:not|never|isn['’]?t|aren['’]?t|wasn['’]?t|weren['’]?t)\s+(?:(?:been|be|yet)\s+)?|(?:what|whether)\s+)$/iu.test(before);

  // Words the keyword lists do not have: KDP names them for A+ (help page G4WB7VPPEAREHAAD), or they only appear in running text.
  const MORE = [
    ['price', rx('\\baffordabl[ey]\\b')], ['price', rx('\\bhalf\\s+price\\b')], ['price', rx('\\bbuy\\s+(?:one|two|1|2),?\\s+get\\b')],
    ['price', rx(`(?<![\\p{L}\\p{N}])${PERCENT}\\s+off\\b`), fineOff], ['price', rx('\\bhalf\\s+off\\b'), fineOff],
    ['price', rx(`\\bsave\\s+(?:up\\s+to\\s+|over\\s+|more\\s+than\\s+|an?\\s+extra\\s+)?${PERCENT}(?!\\s+of\\b)`), fineSave], ['price', rx('\\b(?:promo|coupon|discount)\\s+codes?\\b')],
    ['health', rx(`\\bno\\s+more\\s+${BODY}${CONDITIONS}(?:\\s+pain)?\\b${ENDS}`)], ['health', rx(`\\bgood[\\s-]?bye,?\\s+(?:to\\s+)?${BODY}${CONDITIONS}(?:\\s+pain)?\\b${ENDS}`)],
    ['health', rx(`\\b(?:kiss|wave)\\s+${BODY}${CONDITIONS}\\s+good[\\s-]?bye\\b`)],
    ['health', rx(`\\b${CONDITIONS}\\s+relief\\b(?=\\s*(?:$|\\n|[.!]|(?:in|that|now|today|tonight|fast|without|at\\s+last|for\\s+good|you\\s+can)\\b))`), fineRelief],
    ['health', rx(`\\brelief\\s+(?:from|for|of)\\s+${BODY}${CONDITIONS}\\b`), fineRelief],
    ['boast', rx('\\b(?:proven|backed|supported)\\s+by\\s+(?:(?:real|modern|the)\\s+)?(?:science|research|studies|scientists)\\b'), fineProof],
    ['boast', rx('\\bscientifically\\s+(?:proven|tested|backed|supported)\\b'), fineProof], ['boast', rx('\\b(?:science|research|evidence)[\\s\\p{Pd}]+(?:backed|proven)\\b'), fineProof],
    ['boast', rx(`\\bonly\\s+(?!an?\\s)(?:\\p{L}+\\s+){0,2}?(?:${ANSWER}|way|${BOOKS})\\s+(?:that|which)\\s+(?:(?:really|actually|truly|ever)\\s+)?works?\\b`), fineOnly],
    ['boast', rx(`\\bonly\\s+(?!an?\\s)(?:\\p{L}+\\s+){0,2}?${ANSWER}\\s+(?:that\\s+)?you(?:\\s+will|['’]ll)?(?:\\s+ever)?\\s+need\\b`), fineOnly],
    ['reviews', rx(`\\b(?:${FANS}\\s+${LOVE}|every(?:one|body)\\s+loves)\\s+(?:this|these|our|my)\\s+(?:\\p{L}+\\s+){0,2}?(?:${ANSWER}s?|${BOOKS}|edition|series)\\b`), fineLove],
    ['reviews', rx(`\\b(?:readers|customers|buyers|reviewers|students)\\s+${LOVE}\\s+it\\b(?!\\s+(?:when|if|that)\\b)`), fineLoveIt],
    ['buy', rx('\\b(?:get|grab|claim|order|buy|purchase|reserve|pick\\s+up)\\s+(?:your|my|our|this)\\s+(?:own\\s+)?cop(?:y|ies)\\b')],
    ['buy', rx('\\b(?:get|grab|claim|order|buy|purchase|reserve|pick\\s+up)\\s+a\\s+copy\\b(?=\\s*(?:$|[.!]|today\\b|now\\b|here\\b|of\\s+(?:this|the|my|our)\\s+book\\b))')],
    ['buy', rx(`\\b(?:buy|order|purchase)\\s+(?:this|the|my|our|your)\\s+(?:\\p{L}+\\s+)?(?:${BOOKS}|paperback|e-?book|edition)\\b`), fineToBuy],
    ['buy', rx('\\b(?:get|grab|claim|order|buy)\\s+yours\\b')], ['buy', rx('\\badd\\s+(?:it\\s+|this\\s+)?to\\s+(?:your\\s+)?(?:cart|basket)\\b')],
    ['buy', rx('\\b(?:get|grab|order|buy)\\s+(?:it|one)\\s+(?:now|today)\\b')], ['buy', rx('\\bavailable\\s+(?:now\\s+)?(?:on|at|from)\\s+amazon\\b')], ['buy', rx('\\bdon[\'’]?t\\s+miss\\s+out(?=\\s*(?:$|[.!]))')],
    ['buy', rx('\\bshop\\s+(?:now|today|here|with\\s+us)\\b')], ['buy', rx('\\b(?:purchase|download|act)\\s+(?:now|today)\\b')], ['buy', rx('\\bpreorder\\b')],
    ['buy', rx('\\bclick\\s+(?:here|below|buy)\\b')], ['buy', rx('\\bscroll\\s+up\\s+(?:and|to)\\s+(?:click|buy|order|get|grab|tap)\\b')], ['buy', rx('\\bbuy\\s+button\\b')],
    ['reviews', /[★⭐]\s?[★⭐]/gu], ['reviews', rx('\\brated\\s+\\d')], ['reviews', rx('\\b\\d(?:\\.\\d)?\\s*(?:out\\s+of\\s+5|/\\s?5)\\b')], ['reviews', rx('\\b\\d\\.\\d\\s+stars?\\b')],
    ['reviews', rx('\\b\\d[\\d,]{2,}\\+?\\s+(?:\\p{L}+\\s+)?(?:reviews|ratings)\\b')], ['reviews', rx('\\bverified\\s+(?:purchase|buyer|reviewe?r?)\\b')],
    ['reviews', rx('\\bloved\\s+by\\s+(?:(?:our|many|over|more|than|thousands|hundreds|millions|of|\\d[\\d,]*\\+?)\\s+){0,4}(?:readers|customers|students|parents|teachers|buyers)\\b')],
    ['price', rx(`\\b(?:under|below|less\\s+than)\\s+${AMOUNT}(?=\\s*(?:$|[.!,;:](?:\\s|$)|today\\b|now\\b|only\\b))`), fineUnder],
    ['reviews', rx(`\\b(?:readers|customers|buyers|reviewers)\\s+${CALL}`), fineCall],
    ['reviews', rx(`\\b(?:parents|students|teachers|learners|families|people)\\s+${CALL}\\s+(?:\\p{L}+\\s+){0,2}?${PRAISE}\\b`), fineCall],
    ['reviews', rx('\\b(?:read|see|check)\\s+(?:our|my)\\s+reviews\\b')],
    ['reviews', rx('\\b(?:see|hear|read)\\s+what\\s+(?:(?:our|my|other)\\s+)?(?:readers|customers|buyers)\\s+(?:say|think|are\\s+saying)\\b')],
    ['reviews', rx('\\b(?:our|my|happy)\\s+(?:readers|customers)\\s+(?:say|love|loved|rave|agree|are\\s+saying)\\b')], ['reviews', /^\s*(?:readers|customers)\s+(?:say|love|agree)\b/giu],
    ['reviews', rx('[”"]\\s*(?:\\p{Pd}+|by\\b)?\\s*(?:an?\\s+)?(?:(?:amazon|verified|happy|real|early|satisfied)\\s+)*(?:customer|reader|reviewer|buyer)\\b')],
    ['contact', rx('\\bQR[\\s\\p{Pd}]*(?:bar)?codes?\\b')], ['contact', rx('\\bdot\\s+(?:com|net|org)\\b')], ['contact', rx('\\blink\\s+in\\s+(?:my\\s+|the\\s+)?bio\\b')],
    // .com, .net and .org are in DOMAIN; these ends are only used by addresses
    ['contact', rx('(?<![\\p{L}\\p{N}_@.-])(?:[a-z0-9-]{1,63}\\.){0,10}[a-z0-9-]{2,63}\\.(?:io|co|app|info|shop|store|online|site|xyz|biz|link|edu|gov)(?![\\p{L}\\p{N}_-])')],
    ['contact', rx('(?<![\\p{L}\\p{N}._%+-])@[a-z0-9_.]{3,30}')], ['contact', rx('\\b(?:follow|email|e-mail|contact|message|text)\\s+(?:me|us)\\b')],
    ['contact', rx('\\b(?:find|join|reach|visit|tag)\\s+(?:me|us)\\s+(?:on|at|via)\\s+(?:@|instagram|facebook|tiktok|youtube|twitter|x\\b|linkedin|pinterest|my\\b|our\\b)')],
    ['contact', rx('\\b(?:join|subscribe\\s+to|sign\\s+up\\s+(?:for|to))\\s+(?:my|our|the)\\s+(?:\\p{L}+\\s+)?(?:newsletter|mailing\\s+list|email\\s+list)\\b')],
    ['contact', rx('\\b(?:my|our)\\s+(?:website|web\\s+site|web\\s+page|newsletter|online\\s+store)\\b')],
    ['boast', rx(`\\bbest\\s+(?!of\\b)(?:\\p{L}+\\s+){0,2}?${BOOKS}\\b`)], ['boast', rx('\\bworld[\'’]s\\s+best\\b')],
    ['boast', rx('\\bbest\\b(?:\\s+\\p{L}+){0,2}\\s+(?:yet(?!\\s+to\\b)|on\\s+the\\s+market|in\\s+the\\s+world|ever(?=\\s*(?:$|[.!,]|(?:written|made|published)\\b)))')],
    ['boast', rx(`\\bonly\\s+${BOOKS}\\s+(?:that\\s+)?you(?:\\s+will|['’]ll)?(?:\\s+ever)?\\s+need\\b`)], ['boast', rx('\\b\\d[\\d,]*\\+?\\s+copies\\s+sold\\b')],
    ['boast', rx('\\bas\\s+seen\\s+(?:on|in)\\s+(?:tv|the\\s+press|the\\s+news)\\b')],
    ['boast', rx('\\bguarante(?:es?|ed|eing)\\b(?!\\s+yourself\\b)'), ({ before }) => NOT.test(before)], ['boast', rx('\\bmoney[\\s\\p{Pd}]+back\\b(?!\\s+(?:in|into)\\s+your\\b)')], ['boast', rx('\\brisk[\\s\\p{Pd}]+free\\b')],
    // "stop if you feel pain" and "stop letting anxiety win" are not claims: no such word may stand in between
    ['health', rx(`\\b${HEALS}\\s+(?:(?!(?:when|if|before|at|once|as|and|or|with|without|because|for|until|\\p{L}+ing)\\s)[\\p{L}\\p{N}'’-]+\\s+){0,3}?${CONDITIONS}\\b`), fineHealth],
    ['health', rx('\\bcur(?:e|es|ing)\\s+(?:\\p{L}+\\s+){0,2}?(?:diseases?|illness(?:es)?|sickness)\\b'), fineHealth], ['health', rx('\\bmiracle\\s+cure\\b')],
    ['health', rx('\\b(?:clinically|medically)\\s+(?:proven|tested|approved)\\b')], ['health', rx('\\b(?:doctor|physician)s?[\\s\\p{Pd}]+(?:recommended|approved)\\b')], ['health', rx('\\brecommended\\s+by\\s+(?:doctors|physicians)\\b')],
    ['health', rx('\\blose\\s+(?:up\\s+to\\s+)?(?:\\d+|five|ten|fifteen|twenty|thirty)\\s*(?:pounds?|lbs?|kilos?|kg|inches|stone)\\b')], ['health', rx('\\bboost\\w*\\s+(?:\\p{L}+\\s+)?immun\\p{L}+')],
    ['other_book', rx(`\\b(?:unlike|than|like|beats?)\\s+(?:(?:any|all|every|most|the|many)\\s+)?other\\s+(?:\\p{L}+\\s+){0,2}?(?:${BOOKS}|authors?)\\b`)],
    ['other_book', rx(`\\b(?:other|most)\\s+(?:\\p{L}+\\s+){0,2}?(?:${BOOKS}|authors?)\\s+${VERBS}\\b`), fineOwnBooks],
    ['time', rx('\\b(?:the\\s+)?latest\\b'), ({ before, hit }) => /\bat\s+$/iu.test(before) && /^the/i.test(hit)],   // "by May at the latest"
    ['time', rx('\\b(?:offer|deal)\\s+ends\\b')], ['time', rx('\\bon\\s+sale\\s+now\\b')], ['time', rx('\\bnow\\s+available\\b')], ['time', rx('\\bnew\\s+edition\\b')], ['time', rx('\\bnewly\\s+(?:released|published)\\b')],
    ['time', rx('\\bjust\\s+(?:published|launched)\\b')], ['time', rx('\\bthis\\s+(?:week|weekend|month)\\s+only\\b')], ['time', rx('\\bwhile\\s+(?:supplies|stocks?)\\s+lasts?\\b')],
    // KDP: no holiday references
    ['time', rx('\\b(?:christmas|xmas|hanukkah|thanksgiving|halloween|easter|black\\s+friday|cyber\\s+monday|prime\\s+day|(?:valentine|mother|father)[\'’]?s[\'’]?\\s+day|new\\s+year[\'’]s(?:\\s+(?:day|eve))?)\\b')],
    ['time', rx('\\bholiday\\s+(?:season|gifts?|sales?|deals?|offers?|shopping)\\b')],
    // Part 9 (owner, Dec 22): a book can leave these programs. Prime Reading has no rule.
    ['time', rx('\\bkindle[\\s\\p{Pd}]+unlimited\\b')], ['time', rx('\\bkindle\\+(?![\\p{L}\\p{N}])')],
    ['boast', rx(`\\b${CERTIFIED}\\b`), fineCertified],
  ];

  let memo = null;
  /** The shared lists and patterns with their rule, then MORE. Made at the first check, when the other files are loaded. */
  function patterns() {
    if (memo) return memo;
    const K = M().KEYWORD_LISTS, P = M().TEXT_PATTERNS;
    const ruleOf = (p) => (/^(?:buy|order|pre)\b/.test(p) ? 'buy' : K.TIME.includes(p) || TIMED.has(p) ? 'time' : PRICE.has(p) ? 'price' : 'boast');
    const lists = [...new Set([...T().SALES_WORDS, ...T().SALES_PHRASES, ...K.SALES_MORE, ...K.TIME, ...K.QUALITY])];
    memo = [
      // "Pain-Free" is one word (title-checks.js)
      ...lists.map((p) => [ruleOf(p), p === 'free' ? rx('(?<![\\p{L}\\p{N}-])free(?![\\p{L}\\p{N}-])') : phrase(p), IN_A_SENTENCE[p]]),
      ['price', all(P.MONEY), fineMoney],
      // QUOTE also holds quotes with a name: those are counted in quotesIn, only its stars are a review
      ['reviews', all(P.QUOTE), ({ hit }) => /^[“"]/.test(hit)],
      // "write a quick review of what you learned" is study advice
      ['reviews', all(P.REVIEW), ({ hit, after }) => /^(?:write|give)/i.test(hit) && /^\s+(?:of\s+(?!(?:this|the|my|our)\s+book)|each|every|before|after|at|to)\b/iu.test(after)],
      ['contact', all(P.EMAIL)], ['contact', rx(`(?:${P.WEB.source})\\S*`)], ['contact', all(P.DOMAIN)],
      ...P.PHONES.map((re) => ['contact', all(re)]),
      ...MORE,
    ];
    return memo;
  }

  const NEAR = 120;
  const LAST = /([\p{L}\p{N}'’-]+)\s+$/u, FIRST = /^\s+([\p{L}\p{N}'’-]+)/u;

  /** Other people's books and authors from 02, as names: [regex, fine?]. Your own are left out. */
  function namesOf(facts) {
    const { title, pen } = facts.book || {}, mine = T().plain(str(pen));
    const list = (Array.isArray(facts.competitors) ? facts.competitors : []).filter((c) => c && (!mine || T().plain(str(c.author)) !== mine));
    // Written as a title ("Gentle Seated Stretching"). In plain words it is the topic (the server's titlesIn).
    const plainWords = ({ hit }) => hit.split(/[^\p{L}\p{N}]+/u).some((w) => w && !T().SMALL.has(w.toLowerCase()) && !/^[\p{Lu}\p{N}]/u.test(w));
    const named = (key) => rx(`(?<![\\p{L}\\p{N}])${key.split(' ').join('[^\\p{L}\\p{N}]+')}(?![\\p{L}\\p{N}])`);
    const authors = (text) => T().authorNames(text, list).filter((a) => T().plain(a) !== mine);
    const books = M().bookNames(list, str(title)).map((b) => [named(b.key), plainWords]);
    return (text) => [...books, ...authors(text).map((a) => [named(T().plain(a))])];
  }

  /** The red words in a text: Map rule → [the words as written]. A phrase inside a longer one counts once ("on sale" in "on sale now"). */
  function redWords(raw, names) {
    const t = seen(raw), isbn = M().TEXT_PATTERNS.ISBN, digits = t.replace(isbn, (x) => ' '.repeat(x.length)), spans = [];
    const look = (rule, re, fine, text) => {
      for (const m of text.matchAll(re)) {
        const hit = m[0], at = m.index, end = at + hit.length, before = text.slice(Math.max(0, at - NEAR), at), after = text.slice(end, end + NEAR);
        if (fine && fine({ hit, before, after, whole: t, prev: (before.match(LAST) || ['', ''])[1], next: (after.match(FIRST) || ['', ''])[1] })) continue;
        spans.push({ rule, at, end, hit });
      }
    };
    for (const [rule, re, fine] of patterns()) look(rule, re, fine, rule === 'contact' ? digits : t);
    for (const [re, fine] of names(t)) look('other_book', re, fine, t);
    spans.sort((a, b) => a.at - b.at || b.end - a.end);
    const out = new Map();
    let reach = -1;
    const kept = [];
    for (const s of spans) if (s.end > reach) { kept.push(s); reach = s.end; }   // sorted, so a span that ends inside is held by an earlier one
    for (const s of kept) {
      const list = out.get(s.rule) || [];
      if (!list.some((x) => line(x).toLowerCase() === line(s.hit).toLowerCase())) list.push(s.hit);
      out.set(s.rule, list);
    }
    return { words: out, spans: kept, text: t };
  }

  const ACRONYM = 4;
  /** The first run of two or more all-caps words. "ADHD", "PLAN A" and "ADHD, OCD" are not one. */
  function capsRun(text) {
    let from = -1, to = -1, n = 0, last = null;
    const done = () => n >= 2;
    for (const m of text.matchAll(/[\p{L}\p{N}]+(?:['’&]\p{L}+)*/gu)) {
      const w = m[0], letters = (w.match(/\p{L}/gu) || []).length, upper = w === w.toUpperCase() && w !== w.toLowerCase();
      if (letters && !upper) { if (done()) break; n = 0; last = null; continue; }
      if (letters < 2) continue;   // a number or one letter goes along, and counts for nothing
      const list = last && /^\s*[,/&(]\s*$/.test(text.slice(to, m.index)) && letters <= ACRONYM && last.length <= ACRONYM;
      if (list) { if (done()) break; n = 0; }
      if (!n) from = m.index;
      n += 1; to = m.index + w.length; last = w;
    }
    return done() ? text.slice(from, to) : '';
  }

  const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const LABEL = /\b(?:steps?|chapters?|days?|weeks?|months?|years?|parts?|types?|phases?|levels?|rules?|no\.?|numbers?|modules?|pages?|stages?|grades?|acts?|sections?|volumes?|vol\.|books?|lessons?|units?|tables?|figures?|pictures?|images?|photos?|versions?|tips?)\s+$/iu;
  /** Digits under 10 that count something: [{ shown: "3 habits", word: "three" }]. Not a label, a time or a part of a number. */
  function smallDigits(t) {
    if (/^\P{L}*$/u.test(t)) return [];   // a card's own number
    const out = [];
    for (const m of t.matchAll(/(?<![\p{L}\p{N}.,:/⁄#$£€¥@+&'’\p{Pd}])[1-9](?![\p{L}\p{N}:/⁄%°]|[.,]\d|\p{Pd}\d)/gu)) {
      const before = t.slice(Math.max(0, m.index - 20), m.index), after = t.slice(m.index + 1);
      if (LABEL.test(before) || /^\s*(?:[ap]\.?m\b|o['’]clock)/iu.test(after) || (/(?:^|\n)\s*$/.test(before) && /^[.)]\s/.test(after))) continue;
      out.push({ shown: m[0] + (after.match(/^[\s\p{Pd}]+\p{L}+/u) || [''])[0], word: WORDS[Number(m[0])] });
    }
    return out;
  }

  /**
   * How many quotes: four words or more in quotation marks, with nothing, a new line, a dash, "by" or a name after them.
   * Wider than QUOTE of 10, which wants a dash: on a picture the source often stands on its own line or in its own layer.
   */
  const quotesIn = (t) => [...t.matchAll(/[“"]([^”"]{10,600})[”"](?=\s*$|[ \t]*\n|\s*(?:\p{Pd}|by\b|\p{Lu}))/gu)].filter((m) => T().words(m[1]).length >= 4).length;

  const GENERIC = new Set(('picture image photo photograph graphic illustration screenshot icon drawing logo cover book alt text untitled module '
    + 'a an the of my our for in on this here').split(' '));
  function weakAlt(alt) {
    return /\.(?:jpe?g|png|webp|gif|heic|tiff?|bmp)$/i.test(alt) || /^(?:img|dscn?|image|photo|picture|screenshot|scan|pxl)[\s_-]*\d+$/i.test(alt)
      || T().words(alt).every((w) => GENERIC.has(w) || /^\d+$/.test(w));
  }

  /** The sentences with a number the sources do not have, by the number rule of 06. */
  function unsourced(text, known) {
    const flat = line(text), C = root.kdpTextChecks;
    if (!/\d/.test(flat) || !C.mark(flat, known).flagged) return [];
    return root.kdpSentences.split(flat).filter((s) => C.mark(s, known).flagged).map((s) => s.trim());
  }

  // ── The page ──
  const printed = (p) => (Array.isArray(p.layers) ? p.layers : []).filter((l) => l && !l.hidden && !l.noExport);
  const picsOf = (m) => (m.pics || []).slice(0, MODULES[m.type].pics);
  const known = (modules) => (Array.isArray(modules) ? modules : []).filter((m) => m && Object.hasOwn(MODULES, m.type));
  const keyOf = (text) => root.kdpSectionCheckKey.hash(line(text));

  function pictureGone(p, gone, hasCover) {
    if (p.own) return gone.has(p.own.asset);
    const layers = printed(p);
    return !layers.length || layers.some((l) => l.type === 'image' && (l.part === 'cover' ? !hasCover : !l.asset || gone.has(l.asset)));
  }

  /** Part 12b: the pictures made with words in place of the cover. The page's note and the amber rule say the same. */
  const isBare = (p) => !p.own && !!p.made && COVER_STORY.test(p.made.template) && printed(p).length > 0 && !printed(p).some((l) => l.part === 'cover');
  function coverless(modules) {
    const nums = known(modules).flatMap((m, i) => (picsOf(m).some(isBare) ? [two(i)] : []));
    if (!nums.length) return null;
    const last = nums.at(-1), many = nums.length > 1;
    return { nums, words: `${many ? `Pictures ${nums.slice(0, -1).join(', ')} and ${last} show` : `Picture ${last} shows`} words in place of the cover. Make one in 09 Cover, then Remake from the book.` };
  }

  function check(modules, facts) {
    const f = facts || {}, gone = new Set(f.missing || []), names = namesOf(f), list = known(modules);
    const found = list.map(() => []), quotes = [];
    const add = (i, rule, words, { picture = null, layer = null, text = '', field } = {}) => {
      const { level, markable } = RULE.get(rule);
      found[i].push({ rule, level, module: list[i].id, picture, layer, text, words, markable, hash: markable ? keyOf(text) : null, ...(field ? { field } : {}) });
    };

    /** What to do about these words. A word of a certification has its own answer (Part 9); with another boast, both. */
    const certified = oneOf(CERTIFIED);
    const advice = (rule, hits) => (rule !== 'boast' ? SAYS[rule]
      : [hits.some((h) => !certified.test(h)) && SAYS.boast, hits.some((h) => certified.test(h)) && SAYS_CERTIFIED].filter(Boolean).join(' '));

    /** Every rule about words, for one text. shown: as it stands on the picture (the All caps switch). */
    const words = (i, place, raw, at, shown = raw) => {
      if (!line(raw)) return;
      const say = (rule, text, whole = raw) => add(i, rule, `${place}: ${text}`, { ...at, text: whole }), { words: red, spans, text: t } = redWords(raw, names);
      for (const [rule] of RED) if (red.has(rule)) say(rule, `${quoted(red.get(rule).slice(0, 3))}. ${advice(rule, red.get(rule))}`);
      const run = capsRun(seen(shown));
      if (run) say('caps', `“${clip(run)}” is in all caps. KDP can reject it.`, shown);

      const free = t.split('');   // the text without the red phrases: "new" in "new release" is not a note too
      for (const s of spans) free.fill(' ', s.at, s.end);
      const soft = [...new Set([...free.join('').matchAll(/(?<![\p{L}\p{N}])(?:new|now|yet)(?![\p{L}\p{N}])/giu)].map((m) => m[0].toLowerCase()))];
      if (soft.length) say('time_word', `${quoted(soft)}. KDP can read ${soft.length > 1 ? 'them as words' : 'it as a word'} about time.`);
      const digits = smallDigits(t).slice(0, 3);
      if (digits.length) say('digits', `${quoted(digits.map((d) => d.shown))}. KDP asks for ${quoted(digits.map((d) => d.word))}.`);
      if (M().TEXT_PATTERNS.EMOJI.test(str(raw))) say('emoji', 'an emoji. KDP does not allow emojis in the description, so leave them out here too.');
      if (at.field === 'alt') return;   // alt text repeats what is on the picture: its numbers and quotes are checked there
      for (const s of f.sources === null ? [] : unsourced(raw, str(f.sources))) say('unsourced', `“${clip(s, 120)}” Verify: no source.`);
      const n = quotesIn(t);
      if (n) quotes.push({ i, n, place, at, text: raw });
    };

    // One note for the page, on its first picture without the cover. Never red: such a page can be downloaded.
    const bare = f.cover === false ? coverless(list) : null;
    if (bare) {
      const i = list.findIndex((m) => picsOf(m).some(isBare));
      add(i, 'no_cover', `Your book has no cover yet. ${bare.words}`, { picture: picsOf(list[i]).find(isBare).id });
    }

    list.forEach((m, i) => {
      const M0 = MODULES[m.type], many = M0.pics > 1, mod = `Module ${two(i)}`, pics = picsOf(m);
      if (pics.length < M0.pics) add(i, 'picture_missing', many ? `${mod} has ${pics.length} of ${M0.pics} pictures.` : `${mod} has no picture.`);
      pics.forEach((p, j) => {
        const place = `${mod} picture${many ? ` ${j + 1}` : ''}`, at = { picture: p.id }, fact = (f.pictures || {})[p.id] || {};
        if (pictureGone(p, gone, f.cover !== false)) add(i, 'picture_missing', `${place} is missing.`, at);
        if (p.own && !p.own.no_words_at) add(i, 'no_words', `${place}: confirm that there are no words on it.`, at);
        if (fact.bytes >= LIMITS.fileBytes) add(i, 'file_size', `${place} is ${Number((fact.bytes / 1e6).toFixed(1))} MB. KDP takes files under 2 MB.`, at);
        for (const l of printed(p)) {
          if (l.type !== 'text' || !line(l.text)) continue;
          const here = { ...at, layer: l.id }, name = `“${clip(l.text)}”`, px = (fact.px || {})[l.id], ratio = (fact.contrast || {})[l.id];
          if (M0.noText) add(i, 'text_on_picture', `${place}: ${name}. KDP allows no words on this picture. ${M0.noText}`, { ...here, text: l.text });
          words(i, place, l.text, here, l.caps ? l.text.toUpperCase() : l.text);
          const shown = Math.round(px * 10) / 10;   // 28.8 pt is 28 px, whatever the last digits say
          if (shown < LIMITS.textPx) add(i, 'text_small', `${place}: ${name} is ${shown} px, small on phones. Make it ${LIMITS.textPx} px.`, { ...here, text: l.text });
          if (typeof ratio === 'number' && ratio < LIMITS.contrast) add(i, 'contrast', `${place}: ${name} is hard to read (${Math.floor(ratio * 10) / 10} : 1). Aim for ${LIMITS.contrast} : 1.`, { ...here, text: l.text });
        }
        if (!p.own && p.made && fact.key && fact.key !== p.made.key) add(i, 'book_changed', `${place}: your book changed after it was made.`, at);
        if (!p.own && p.made && PAGE_PICTURE.test(p.made.template)) add(i, 'page_picture', `${place} shows a page of your book. Its small text can be hard to read on phones, and KDP may reject it.`, at);

        if (many && p.text) {   // 0044: Three Images has a headline and a text under each picture
          words(i, `${mod} headline ${j + 1}`, p.text.heading, { ...at, field: 'heading' });
          words(i, `${mod} body text ${j + 1}`, p.text.body, { ...at, field: 'body' });
        }

        const alt = line(p.alt), altPlace = `${mod} alt text${many ? ` ${j + 1}` : ''}`, inAlt = { ...at, field: 'alt' };
        if (!alt) { add(i, 'alt_missing', `${place} has no alt text.`, inAlt); return; }
        if (size(alt) > LIMITS.alt) add(i, 'alt_long', `${altPlace} has ${size(alt)} characters. Keep it to ${LIMITS.alt}.`, { ...inAlt, text: p.alt });
        if (weakAlt(alt)) add(i, 'alt_weak', `${altPlace}: “${clip(alt)}”. Say what the picture shows.`, { ...inAlt, text: p.alt });
        words(i, altPlace, p.alt, inAlt);
      });
      const text = m.text || {};
      words(i, `${mod} headline`, text.heading, { field: 'heading' });
      words(i, `${mod} body text`, text.body, { field: 'body' });
    });

    // KDP counts the quotes of the whole page. The finding stands where the limit is passed, and its mark holds all of them.
    const total = quotes.reduce((n, q) => n + q.n, 0);
    if (total > LIMITS.quotes) {
      let n = 0;
      const { i, at } = quotes.find((q) => (n += q.n) > LIMITS.quotes);
      add(i, 'quotes', `The page has ${total} quotes. KDP allows up to four, from known publications.`, { ...at, text: quotes.map((q) => q.text).join('\n') });
    } else for (const q of quotes) add(q.i, 'quote_source', `${q.place}: ${q.n === 1 ? 'a quote. Is it' : `${q.n} quotes. Are they`} from a known publication?`, { ...q.at, text: q.text });

    const flat = found.flat();
    return [...flat.filter((x) => x.level === 'red'), ...flat.filter((x) => x.level === 'amber')];
  }

  // ── Mark as OK: book_aplus.marks ──
  const ID = /^[A-Za-z0-9_-]{1,64}$/;   // module and hash, as aplus_marks_ok
  const isMark = (k) => !!k && !!RULE.get(k.rule) && RULE.get(k.rule).markable && ID.test(str(k.module)) && ID.test(str(k.hash));
  const markKey = (k) => `${k.rule} ${k.module} ${k.hash}`;

  function addMark(marks, finding) {
    const list = Array.isArray(marks) ? marks : [];
    if (!isMark(finding)) return null;
    const { rule, module, hash } = finding, key = markKey(finding);
    if (list.some((k) => isMark(k) && markKey(k) === key)) return list;
    return list.length >= LIMITS.marks ? null : [...list, { rule, module, hash }];
  }

  function dropMark(marks, finding) {
    const key = markKey(finding);
    return (Array.isArray(marks) ? marks : []).filter((k) => !k || markKey(k) !== key);
  }

  function applyMarks(findings, marks) {
    const list = findings || [], can = new Set(list.filter(isMark).map(markKey));
    const kept = (Array.isArray(marks) ? marks : []).filter((k) => isMark(k) && can.has(markKey(k)));
    const ok = new Set(kept.map(markKey)), marked = (x) => isMark(x) && ok.has(markKey(x));
    return { open: list.filter((x) => !marked(x)), marked: list.filter(marked), marks: kept };
  }

  // ── The verdict, and 11's card (99d, card 19) ──
  function verdict(modules, findings, marks) {
    const list = known(modules), { open, marked } = applyMarks(findings, marks), red = open.filter((x) => x.level === 'red');
    const rules = new Set(red.map((x) => x.rule)).size;
    const total = list.reduce((n, m) => n + MODULES[m.type].pics, 0);
    const gone = new Set(red.filter((x) => x.rule === 'picture_missing' && x.picture).map((x) => x.picture));
    const ready = list.reduce((n, m) => n + picsOf(m).length, 0) - gone.size;
    const open11 = (state, text) => ({ state, text, button: 'Open A+ Content', hint: '' });
    const card = !list.length ? { state: 'none', text: '', button: 'Make A+ Content', hint: 'Pictures and text for the From the Publisher part of the book page. Optional.' }
      : ready < total ? open11('started', `${ready} of ${total} pictures`)
        : rules ? open11('fix', `${rules} ${rules === 1 ? 'rule' : 'rules'} to fix`) : open11('ready', 'Ready to download');
    return { canDownload: !!list.length && !red.length, red: red.length, marked: marked.length, amber: open.length - red.length, rules, card };
  }

  // ── The files ──
  const fileName = (m, i, j = 0, ext = 'png') => `${two(i)}-${ROLE_SLUG[m.role] || MODULES[m.type].slug}${MODULES[m.type].pics > 1 ? `-${j + 1}` : ''}.${ext}`;

  /** Plain text with LF: every kind of line end is one, the other control characters go. */
  const plainLines = (s) => str(s).replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim();

  function textFile(modules, facts) {
    const made = (facts && facts.pictures) || {}, EMPTY = '(leave empty)';
    /** The headline and the text of a module (n: '') or of one picture of Three Images (n: ' 1'). */
    const under = (text, n) => {
      const { heading, body } = text || {}, b = plainLines(body);
      return [`Headline${n}: ${line(plainLines(heading)) || EMPTY}`, `Body text${n}:${b.includes('\n') ? '\n' : ' '}${b || EMPTY}`];
    };
    const blocks = known(modules).map((m, i) => {
      const { pics } = MODULES[m.type], out = [`Module ${two(i)}: ${moduleName(m)}`];
      for (let j = 0; j < pics; j++) {
        const p = (m.pics || [])[j] || {}, n = pics > 1 ? ` ${j + 1}` : '';
        out.push(`Picture${n}: ${fileName(m, i, j, (made[p.id] || {}).ext)}`, `Alt text${n}: ${line(plainLines(p.alt)) || '(missing)'}`, ...(n ? under(p.text, n) : []));
      }
      out.push(...under(m.text, ''));
      return out.join('\n');
    });
    return blocks.length ? `${blocks.join('\n\n')}\n` : '';
  }

  root.kdpAplusRules = Object.freeze({ LIMITS, RULES, MODULES, moduleName, check, coverless, addMark, dropMark, applyMarks, verdict, fileName, textFile });
})(typeof window !== 'undefined' ? window : globalThis);
