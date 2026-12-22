/* generate lib: the word rules of A+ Content (v3 stage 3, Part 3). Pure, no I/O.

   The server copy of the red word rules in js/aplus-rules.js. The part between "const rx" and "the end of
   the shared rules" is the same code with types: change a rule in both files. tests/aplus-parity.test.js
   compares the code, and the answers for every line of both corpora.

     aplusRed(text, who)   the red rules of a text, as the page finds them, in APLUS_RED order
     aplusWhy(text, who)   why our code drops a line of the AI: a tag, a red rule, an emoji, or a chapter
                           the book does not have. null = it may stay
     namesCover(text)      the text names a book cover or the book as a thing (a book with no cover, Part 12b)
     chapterWrong(text, n) the text names chapter n + 1 or later, or counts more chapters than n

   It uses, and does not copy: the lists in lib/limits.ts (META_WORDS), and findings, contactsIn and
   competitorNamed of lib/metadata_words.ts. "quotes" is not here: KDP counts the quotes of the whole page.
   Text from the model is untrusted: nothing here runs it. */

import { META_WORDS } from "./limits.ts";
import { competitorNamed, contactsIn, findings, FREE_CLAIM, ISBN, type Named, plain, seen, SMALL } from "./metadata_words.ts";

/** pen: your own name and the books under it are never "another book". chapters: how many the outline has. */
export type AplusWho = { title: string; pen: string; competitors: readonly Named[]; chapters: number };

/** What stands around a hit. prev and next: the word before and after. whole: the whole text. */
type Near = { hit: string; before: string; after: string; whole: string; prev: string; next: string };
type Fine = (near: Near) => boolean;
type Pattern = readonly [AplusRed, RegExp, Fine?];

/** The red rules about words, in the order of js/aplus-rules.js. */
export const APLUS_RED = ["price", "buy", "reviews", "contact", "boast", "health", "other_book", "caps", "time"] as const;
export type AplusRed = (typeof APLUS_RED)[number];

// As in js/metadata-rules.js TEXT_PATTERNS.
export const MONEY = /[$£€¥]\s?\d|\b\d[\d,.]{0,15}\s?(?:dollars|euros|usd|eur)\b/i;
export const QUOTE = /[“"][^”"]{10,600}[”"]\s*(?:[-–—]|by\b)|★\s?★|\b(?:5|five)[- ]stars?\b/i;
export const REVIEW = /\b(?:leave|post|write|give)(?:\s+(?:me|us|a|an|your|honest|quick|short|amazon|star|5-star|five-star)){1,5}\s+(?:reviews?|ratings?)\b|\brate (?:this|the|my|our) book\b/i;

const line = (s: string) => s.replace(/\s+/g, " ").trim();

/* ── The shared rules: js/aplus-rules.js, the same code ── */

  const rx = (source: string) => new RegExp(source, 'giu');
  const all = (re: RegExp) => new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  const oneOf = (words: string) => new RegExp(`^(?:${words})$`, 'iu');

  const phrase = (p: string) => rx(`(?<![\\p{L}\\p{N}])${p.split(/[\s-]+/).map((w) => w.replace(/\./g, '\\.')).join('[\\s\\p{Pd}]+')}(?![\\p{L}\\p{N}])`);

  const BOOKS = '(?:books?|guides?|workbooks?|cookbooks?|handbooks?|manuals?|titles?)';
  const NOT = /\b(?:no|not|never|nor|cannot|can['’]?t|won['’]?t|doesn['’]?t|don['’]?t|without|nothing|nobody)\s+(?:\p{L}+\s+){0,3}$/iu;
  const opens = (before: string) => /(?:^|[.!?:…])[\s"“”'’()]*$/u.test(before);

  const GIFT = oneOf('(?:books?|e-?books?|audio(?:book)?|copy|copies|gifts?|downloads?|shipping|delivery|chapters?|samples?|trial|guides?|workbooks?|worksheets?|printables?|pdfs?|templates?|access|videos?|courses?|resources?|extras?|planners?|checklists?|journals?|apps?|bonus|lessons?|membership|preview|with)');
  const FREE_OF = oneOf('(?:sugar|gluten|dairy|lactose|fat|nut|egg|meat|grain|oil|salt|debt|stress|guilt|pain|drug|smoke|clutter|plastic|screen|worry|fear|judg[e]?ment)');
  const FREE_NEXT = oneOf('(?:up|from|of|to|time|your|yourself|his|her|their|our|my|the|hours?|minutes?|mornings?|afternoons?|evenings?|nights?|weekends?|days?|weeks?|hands?|space|spot|moments?|will|weights?|range|seat|chair|table|corner|wall|choice|speech|writing|play|and|enough)');

  function fineFree({ before, prev, next }: Near) {
    const p = prev.toLowerCase(), claim = FREE_CLAIM.includes(p);
    if (/^\p{L}/u.test(p) && !SMALL.has(p) && !claim) {
      if (FREE_OF.test(p)) return true;
      return !(GIFT.test(next) || (!next && p === 'one') || /^(?:includ(?:es?|ed|ing)|plus|offers?|extra|ships?)$/.test(p));
    }
    return FREE_NEXT.test(next) || /\b(?:you|we|they|i)\s+are\s+$/iu.test(before);
  }
  const fineSale = ({ prev, next }: Near) => /^(?:first|next|last|an?|the|each|every|one|per|any|this|that|your|for|garage|yard|estate|single)$/i.test(prev)
    && !/^(?:prices?|ends?|now|on|today|starts?|event|is)$/i.test(next);
  const fineOut = ({ before, prev }: Near) => !opens(before) && !/^(?:is|are|it['’]s|also|books?|workbook|guide|edition|volume|paperback|audiobook|e-?book)$/iu.test(prev);
  const fineToBuy = ({ before }: Near) => /\b(?:what|which|when|whether|how)\b[^.!?]{0,20}\bto\s+$/iu.test(before);
  const fineOrder = (c: Near) => /^in$/i.test(c.prev) || fineToBuy(c);
  const fineMust = ({ before, prev, hit }: Near) => !/\p{Pd}/u.test(hit) && !opens(before) && !/^(?:an?|the|this|your|our|another|one|real|true)$/i.test(prev);
  const fineFirst = ({ after }: Near) => !new RegExp(`^\\s+(?:\\p{L}+\\s+){0,2}?(?:${BOOKS}|(?:best)?sellers?|choice|rated|authors?|pick|resource)\\b`, 'iu').test(after);
  // Why these differ from the keyword rule of 10: see js/aplus-rules.js.
  const IN_A_SENTENCE: Record<string, Fine> = {
    free: fineFree, sale: fineSale, 'out now': fineOut, 'order now': fineOrder, 'order today': fineOrder, 'buy now': fineToBuy, 'buy today': fineToBuy,
    'must have': fineMust, 'must read': fineMust, 'number one': fineFirst, 'number 1': fineFirst, 'no. 1': fineFirst, 'no 1': fineFirst,
    discount: ({ before }) => /\b(?:asks?|asked|asking|wants?|wanted|begs?)\s+(?:(?:you|me|us|him|her|them)\s+)?(?:for\s+)?(?:an?|the)\s+$/iu.test(before),
    'today only': ({ next }) => /^(?:what|the|one|if|when|an?)$/i.test(next),
    'just released': ({ next }) => /^(?:from|the|her|his|it|them)$/i.test(next),
  };
  const PRICE = new Set(['free', 'bonus', 'sale', 'discount', 'discounted', 'cheap', 'cheapest', 'on sale', 'special offer']);
  const TIMED = new Set(['limited time', 'hot new release']);

  function fineMoney({ before, after, hit, whole }: Near) {
    const amount = `${hit}${after}`.match(/^(?:[$£€¥]\s?)?\d[\d,.]*/u)![0].replace(/[.,]+$/, ''), rest = `${hit}${after}`.slice(amount.length);
    if (/[.,](?:99|95|49)$/.test(amount) || whole.length < 60 && line(whole).replace(/[\s.!]/g, '').length <= amount.length) return false;
    const rate = /^\s*(?:dollars|euros|usd|eur)?\s*(?:an?|per|each|every|left|to|in|of|and|or)\b/iu.test(rest);
    if (!rate && /\b(?:only|just|now|was|price[sd]?)\s*(?:at|is|:)?\s*$/iu.test(before)) return false;
    const near = `${before.split(/[.!?]/).at(-1)} ${rest.split(/[.!?](?!\d)/)[0]}`;
    return !/\b(?:paperback|hardcover|kindle|e-?book|workbook|edition|(?:this|the|my|our)\s+book|(?:this|your|a|per|each|every)\s+copy)\b/iu.test(near);
  }

  const AMOUNT = '(?:[$£€¥]\\s?\\d[\\d,.]*|(?:\\d[\\d,.]*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|twenty[\\s-]five|thirty|forty|fifty|a\\s+hundred)\\s+(?:dollars|bucks|euros|pounds))';
  const fineUnder = ({ before }: Near) => {
    const start = before.replace(/\b(?:(?:for|at|all|now|only|just)\s+)+$/iu, '');
    return !opens(start) && !new RegExp(`\\b(?:yours|this|priced|chapters|pages|${BOOKS})\\s+$`, 'iu').test(start);
  };

  const CALL = '(?:call(?:s|ed)?|(?:are|is)\\s+calling|describe[sd]?)\\s+(?:it|this(?:\\s+\\p{L}+)?)\\b(?!\\s+a\\s+day\\b)';
  const PRAISE = `(?:life[\\s-]?(?:sav|chang)ing|life[\\s-]?savers?|life[\\s-]?changers?|game[\\s-]?chang(?:ers?|ing)|must|best|clearest|brilliant|amazing|essential|invaluable|indispensable|priceless|perfect|${BOOKS})`;
  const fineCall = ({ before }: Near) => /\b(?:when|if|what|whatever|why|how|where)\s+(?:\p{L}+\s+){0,2}$/iu.test(before);

  const CONDITIONS = '(?:diabetes|cancer|arthritis|insomnia|anxiety|depression|adhd|autism|asthma|migraines?|headaches?|eczema|psoriasis|acne|allerg(?:y|ies)|hypertension'
    + '|(?:high\\s+)?blood\\s+pressure|cholesterol|dementia|alzheimer[\'’]?s|parkinson[\'’]?s|epilepsy|obesity|vertigo|sciatica|tinnitus|ptsd|infections?|infertility|panic\\s+attacks?'
    + '|sleep\\s+apnea|(?:heart|liver|kidney|lung|gum|thyroid|autoimmune|chronic|mental)\\s+(?:disease|illness)|pain(?!\\s+(?:points?|of)\\b))';
  const HEALS = '(?:cur(?:e|es|ed|ing)|treat(?:s|ed|ing)?|heal(?:s|ed|ing)?|revers(?:e|es|ed|ing)|prevent(?:s|ed|ing)?|mitigat(?:e|es|ed|ing)|eliminat(?:e|es|ed|ing)'
    + '|reliev(?:e|es|ed|ing)|ends?|beats?|stops?|fights?|banish(?:es)?|fix(?:es)?|get(?:s|ting)?\\s+rid\\s+of)';
  const fineHealth = ({ before, after, hit }: Near) => /\b(?:no|not|never|nor|cannot|can['’]?t|won['’]?t|doesn['’]?t|don['’]?t)\s+(?:(?:diagnose|cure|treat|heal|prevent|mitigate|claim|promise|try|aim|meant|intended|to|or|and),?\s+){0,6}$/iu.test(before)
    || (/^treat/i.test(hit) && /^\s+(?:as|like)\b/iu.test(after));

  const VERBS = '(?:leave|miss|skip|forget|ignore|get|tell|fail|promise|assume|say|start|stop|make|give|are|do|don[\'’]t|never|only|won[\'’]t)';
  const fineOwnBooks = ({ before }: Near) => /\b(?:my|our)\s+$/iu.test(before);

  // Part 3b, the lines that got through at STOP 3. Why each one is fine: see js/aplus-rules.js.
  const PERCENT = '(?:\\d+|five|ten|fifteen|twenty(?:[\\s-]five)?|thirty|forty|fifty|sixty|seventy(?:[\\s-]five)?|eighty|ninety)\\s*(?:%|percent\\b|per\\s+cent\\b)';
  const SOLD = `(?:orders?|purchases?|prices?|cop(?:y|ies)|carts?|baskets?|totals?|sets?|bundles?|series|checkout|paperbacks?|hardcovers?|e-?books?|editions?|${BOOKS})`;
  const fineOff = ({ hit, before, after }: Near) => {
    if (/\blights?\s+$/iu.test(before)) return true;
    if (/\bprices?\b/iu.test(before) || new RegExp(`^\\s+(?:[\\p{L}'’]+\\s+){0,3}?${SOLD}\\b`, 'iu').test(after)) return false;
    const cut = /\b(?:cut|cuts|cutting|trim|slice|saw|snip|chop|shave|scrape|wipe|break)\s+(?:\p{L}+\s+){0,3}$/iu.test(before);
    if (cut && /^half/i.test(hit)) return !/^\s+(?:today|now|at\s+checkout|this|when)\b/iu.test(after);
    return (cut || /\b(?:take|takes|taking|knock|leave)\s+(?:\p{L}+\s+){0,3}$/iu.test(before)) && /^\s+(?:your|the|each|every|an?|his|her|their|my|our)\s+\p{L}/iu.test(after);
  };
  const fineSave = ({ after }: Near) => /^\s+(?:(?:each|every|per|a)\s+(?:month|week|year|day|pay\w*)|(?:from|for|towards?)\s+(?:(?:each|every|your|the|an?)\s+)?(?:tax(?:es)?|retirement|savings|emergenc\w+|later|college|pay\w*|rainy|future|goals?|debts?))\b/iu.test(after);

  const BODY = '(?:(?:your|my|the|back|neck|knee|hip|joint|shoulder|foot|tooth|muscle|nerve|lower|chronic|severe|daily|constant|tension|cluster|morning)\\s+){0,3}';
  const ENDS = '(?=\\s*(?:$|\\n|[.,!?;:&\\u2013\\u2014]|\\s\\p{Pd}|(?:and|or|in(?!\\s+the\\s+neck)|after|for|by|ever|tonight|again|with|when|while|at\\s+night)\\b))';
  const fineRelief = ({ before }: Near) => NOT.test(before) || /\b(?:ask|asks|asking|talk|about|what|which|whether)\b[^.!?\n]{0,40}$/iu.test(before);

  const fineProof = ({ before, after }: Near) => NOT.test(before) || (/(?:^|[.!?\n])\s*(?:is|are|was|were)\s[^.!?\n]{0,40}$/iu.test(before) && /^[^.!\n]{0,40}\?/u.test(after)) || /\b(?:whether|if|what|which)\b[^.!?\n]{0,40}$/iu.test(before) || /^\s+(?:by|her|him|them|it|me|us|up|the|this|that|an?)\b/iu.test(after);

  const FANS = '(?:readers|customers|buyers|reviewers|students|parents|teachers|learners|families|people|adults|beginners)';
  const LOVE = '(?:(?:really|all|just|simply|absolutely|still|already)\\s+)?(?:loved?|adored?|rave\\s+about|swear\\s+by|recommend)';
  const fineLove = ({ before }: Near) => /\b(?:when|if|until|whether)\s+(?:\p{L}+\s+){0,2}$/iu.test(before);
  const fineLoveIt = (c: Near) => fineLove(c) || /\b(?:your|so|make)\s+$/iu.test(c.before);

  const ANSWER = '(?:plan|method|system|program|routine|approach|strategy|formula|technique|solution|workout|diet)';
  const fineOnly = ({ before, after }: Near) => NOT.test(before) || /^\s+(?:(?:today|tonight|now)\s+)?(?:is|are|to)\b/iu.test(after)
    || (/^\s+for\s+(?:you|me|us|them|some)\b/iu.test(after) && /\b(?:pick|find|choose|keep)\s+(?:the\s+)?$/iu.test(before));

  // Part 9 (owner, Dec 22): words that say who tested or approved the book. Why some are fine: see js/aplus-rules.js.
  const CERTIFIED = '(?:recommended\\s+by|certified|tested|approved|proven|validated)';
  const fineCertified = ({ before }: Near) => /\b(?:(?:not|never|isn['’]?t|aren['’]?t|wasn['’]?t|weren['’]?t)\s+(?:(?:been|be|yet)\s+)?|(?:what|whether)\s+)$/iu.test(before);

  const MORE: readonly Pattern[] = [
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
    ['health', rx(`\\b${HEALS}\\s+(?:(?!(?:when|if|before|at|once|as|and|or|with|without|because|for|until|\\p{L}+ing)\\s)[\\p{L}\\p{N}'’-]+\\s+){0,3}?${CONDITIONS}\\b`), fineHealth],
    ['health', rx('\\bcur(?:e|es|ing)\\s+(?:\\p{L}+\\s+){0,2}?(?:diseases?|illness(?:es)?|sickness)\\b'), fineHealth], ['health', rx('\\bmiracle\\s+cure\\b')],
    ['health', rx('\\b(?:clinically|medically)\\s+(?:proven|tested|approved)\\b')], ['health', rx('\\b(?:doctor|physician)s?[\\s\\p{Pd}]+(?:recommended|approved)\\b')], ['health', rx('\\brecommended\\s+by\\s+(?:doctors|physicians)\\b')],
    ['health', rx('\\blose\\s+(?:up\\s+to\\s+)?(?:\\d+|five|ten|fifteen|twenty|thirty)\\s*(?:pounds?|lbs?|kilos?|kg|inches|stone)\\b')], ['health', rx('\\bboost\\w*\\s+(?:\\p{L}+\\s+)?immun\\p{L}+')],
    ['other_book', rx(`\\b(?:unlike|than|like|beats?)\\s+(?:(?:any|all|every|most|the|many)\\s+)?other\\s+(?:\\p{L}+\\s+){0,2}?(?:${BOOKS}|authors?)\\b`)],
    ['other_book', rx(`\\b(?:other|most)\\s+(?:\\p{L}+\\s+){0,2}?(?:${BOOKS}|authors?)\\s+${VERBS}\\b`), fineOwnBooks],
    ['time', rx('\\b(?:the\\s+)?latest\\b'), ({ before, hit }) => /\bat\s+$/iu.test(before) && /^the/i.test(hit)],
    ['time', rx('\\b(?:offer|deal)\\s+ends\\b')], ['time', rx('\\bon\\s+sale\\s+now\\b')], ['time', rx('\\bnow\\s+available\\b')], ['time', rx('\\bnew\\s+edition\\b')], ['time', rx('\\bnewly\\s+(?:released|published)\\b')],
    ['time', rx('\\bjust\\s+(?:published|launched)\\b')], ['time', rx('\\bthis\\s+(?:week|weekend|month)\\s+only\\b')], ['time', rx('\\bwhile\\s+(?:supplies|stocks?)\\s+lasts?\\b')],
    ['time', rx('\\b(?:christmas|xmas|hanukkah|thanksgiving|halloween|easter|black\\s+friday|cyber\\s+monday|prime\\s+day|(?:valentine|mother|father)[\'’]?s[\'’]?\\s+day|new\\s+year[\'’]s(?:\\s+(?:day|eve))?)\\b')],
    ['time', rx('\\bholiday\\s+(?:season|gifts?|sales?|deals?|offers?|shopping)\\b')],
    ['time', rx('\\bkindle[\\s\\p{Pd}]+unlimited\\b')], ['time', rx('\\bkindle\\+(?![\\p{L}\\p{N}])')],
    ['boast', rx(`\\b${CERTIFIED}\\b`), fineCertified],
  ];
/* the end of the shared rules */

  const ACRONYM = 4;
  /** The first run of two or more all-caps words. "ADHD", "PLAN A" and "ADHD, OCD" are not one. */
  export function capsRun(text: string) {
    let from = -1, to = -1, n = 0, last: string | null = null;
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
/* the end of the shared caps rule */

/* ── A book with no cover (Part 12b). Only here: the page asks nothing of this ── */

const COVER_WORD = /(?<![\p{L}\p{N}])covers?(?![\p{L}\p{N}])/giu;
/** What covers something else: a duvet, the snow, the ground. */
const OTHER_COVER = /(?:bed|duvet|quilt|pillow|cushion|sofa|couch|chair|seat|table|blanket|snow|cloud|ground|forest|tree|leaf|grass)\s+$/iu;
/** "covers the chair", "cover sleep, food and light", "cover up": the verb. */
const COVERS_IT = /^\s+(?:the|an?|all|each|every|both|your|their|its|his|her|our|my|this|that|these|those|it|them|up|what|how|one|two|three|four|five|six|seven|eight|nine|ten|\d+)(?![\p{L}\p{N}])/iu;
const THEY = /(?<![\p{L}\p{N}])(?:to|that|which|who|can|will|may|must|they|we|you|cards|steps|chapters|pages|lines|sections|not|also)\s+$/iu;
const BOOK_THING = /(?<![\p{L}\p{N}])(?:paperbacks?|hardcovers?|hardbacks?|mock-?ups?|books?\s+(?:as\s+an?|beside|next\s+to|on\s+an?\s+(?:tablet|phone|screen|e-?reader)))(?![\p{L}\p{N}])/iu;

/** The text names a book cover, or the book as a thing in the picture. Asked only for a book that has no cover. */
export function namesCover(raw: string): boolean {
  const t = seen(raw);
  if (BOOK_THING.test(t)) return true;
  for (const m of t.matchAll(COVER_WORD)) {
    const before = t.slice(0, m.index), after = t.slice(m.index + m[0].length);
    if (!OTHER_COVER.test(before) && !COVERS_IT.test(after) && !THEY.test(before)) return true;
  }
  return false;
}

/* ── The shared lists with their rule, as patterns() of js/aplus-rules.js ── */

const W = META_WORDS;
const ruleOf = (p: string): AplusRed =>
  /^(?:buy|order|pre)\b/.test(p) ? "buy" : (W.time as readonly string[]).includes(p) || TIMED.has(p) ? "time" : PRICE.has(p) ? "price" : "boast";
const LISTS = [...new Set<string>([...W.salesWords, ...W.salesPhrases, ...W.salesMore, ...W.time, ...W.quality])];
const PATTERNS: readonly Pattern[] = [
  ...LISTS.map((p): Pattern => [ruleOf(p), p === "free" ? rx("(?<![\\p{L}\\p{N}-])free(?![\\p{L}\\p{N}-])") : phrase(p), Object.hasOwn(IN_A_SENTENCE, p) ? IN_A_SENTENCE[p] : undefined]),
  ["price", all(MONEY), fineMoney],
  ["reviews", all(QUOTE), ({ hit }) => /^[“"]/.test(hit)],
  ["reviews", all(REVIEW), ({ hit, after }) => /^(?:write|give)/i.test(hit) && /^\s+(?:of\s+(?!(?:this|the|my|our)\s+book)|each|every|before|after|at|to)\b/iu.test(after)],
  ...MORE,
];

const NEAR = 120;
const LAST = /([\p{L}\p{N}'’-]+)\s+$/u, FIRST = /^\s+([\p{L}\p{N}'’-]+)/u;
type Span = { rule: AplusRed; at: number; end: number };

/** Other people's books and authors: a book under your pen name is yours, and you are never "another author" of a shared one. */
function othersOf({ pen, competitors }: AplusWho): Named[] {
  const mine = plain(pen);
  if (!mine) return [...competitors];
  return competitors
    .filter((c) => plain(String(c.author ?? "")) !== mine)
    .map((c) => ({ ...c, author: String(c.author ?? "").split(/\s*(?:,|&|\band\b)\s*/i).filter((a) => plain(a) !== mine).join(", ") }));
}

/** Where these words are in the text. contactsIn and findings give the words, and the merge below needs the places. */
function placesOf(rule: AplusRed, words: string[], text: string, pattern: (w: string) => string): Span[] {
  return [...new Set(words)].flatMap((w) => {
    const at = [...text.matchAll(rx(pattern(w)))].map((m) => ({ rule, at: m.index, end: m.index + m[0].length }));
    return at.length ? at : [{ rule, at: text.length, end: text.length + 1 }];   // not found again (a letter that changes its length): it still counts
  });
}
const literal = (w: string) => w.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
const apart = (w: string) => `(?<![\\p{L}\\p{N}])${w.split(" ").join("[^\\p{L}\\p{N}]+")}(?![\\p{L}\\p{N}])`;

/** The red rules a text breaks, in APLUS_RED order. A phrase inside a longer one counts once ("on sale" in "on sale now"). */
export function aplusRed(raw: string, who: AplusWho): AplusRed[] {
  const t = seen(raw), digits = t.replace(ISBN, (x) => " ".repeat(x.length)), spans: Span[] = [];
  for (const [rule, re, fine] of PATTERNS) {
    const text = rule === "contact" ? digits : t;
    for (const m of text.matchAll(re)) {
      const hit = m[0], at = m.index, end = at + hit.length, before = text.slice(Math.max(0, at - NEAR), at), after = text.slice(end, end + NEAR);
      if (fine?.({ hit, before, after, whole: t, prev: before.match(LAST)?.[1] ?? "", next: after.match(FIRST)?.[1] ?? "" })) continue;
      spans.push({ rule, at, end });
    }
  }
  spans.push(...placesOf("contact", contactsIn(digits), digits, literal));
  const others = othersOf(who);
  if (competitorNamed(t, others, who.title)) {
    spans.push(...placesOf("other_book", findings(t, others, who.title).filter((f) => f.why === "name").map((f) => f.what), t, apart));
  }
  spans.sort((a, b) => a.at - b.at || b.end - a.end);
  const found = new Set<AplusRed>();
  let reach = -1;
  for (const s of spans) if (s.end > reach) { found.add(s.rule); reach = s.end; }   // sorted, so a span that ends inside is held by an earlier one
  if (capsRun(t)) found.add("caps");
  return APLUS_RED.filter((r) => found.has(r));
}

/* ── Chapters: only here, the page has no such rule ── */

const COUNTS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
  "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const ORDINALS = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth",
  "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
const VALUE = new Map<string, number>([...COUNTS.map((w, i) => [w, i] as const), ...ORDINALS.map((w, i) => [w, i] as const), ["dozen", 12], ["thirty", 30], ["forty", 40], ["fifty", 50], ["hundred", 100]]);
const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10, l: 50 };
const romanOf = (w: string) => [...w].reduce((sum, c, i) => sum + (ROMAN[c] < (ROMAN[w[i + 1]] ?? 0) ? -ROMAN[c] : ROMAN[c]), 0);
const valueOf = (raw: string) => {
  const w = raw.toLowerCase();
  return VALUE.get(w) ?? (/^[ivxl]+$/.test(w) ? romanOf(w) : parseInt(w, 10));
};

const NUMBER = `(?:\\d+|[ivxl]{1,8}|${COUNTS.join("|")})(?![\\p{L}\\p{N}])`;
// "one chapter 10 minutes a day": the number belongs to the minutes.
const NOT_TIME = "(?!\\s*\\p{Pd}?\\s*(?:minutes?|hours?|days?|weeks?|times|pages?)\\b)";
const ONE_CHAPTER = rx(`(?<![\\p{L}\\p{N}])(?:chapter|ch\\.?)\\s*(?:no\\.?\\s*|number\\s+|#\\s*)?(${NUMBER})${NOT_TIME}`);
const MANY_CHAPTERS = rx(`(?<![\\p{L}\\p{N}])chapters\\s+(${NUMBER}(?:\\s*(?:,\\s*(?:and\\s+)?|&|\\p{Pd}|and\\b|or\\b|to\\b|through\\b)\\s*${NUMBER})*)`);
// Up to 2 words may stand between: "12 easy chapters". Not a thing of its own: "30 recipes across chapters".
const COUNT_OF = rx(`(?<![\\p{L}\\p{N}.,])(\\d+|${COUNTS.slice(1).join("|")}|dozen|thirty|forty|fifty|hundred)\\s+(?:(?!(?:${W.small.join("|")}|between|across|through|per|all|these|those|this|that|minutes?|hours?|days?|weeks?|months?|years?|pages?|steps?)\\s)\\p{L}[\\p{L}\\p{Pd}]*\\s+){0,2}chapters(?![\\p{L}\\p{N}])`);
const N_CHAPTER = rx(`(?<![\\p{L}\\p{N}.,])(\\d+|${COUNTS.slice(1).join("|")}|thirty|forty|fifty)\\s*\\p{Pd}\\s*chapters?(?![\\p{L}\\p{N}])`);   // "a 12-chapter plan"
const THE_NTH =rx(`(?<![\\p{L}\\p{N}])(\\d+(?=st|nd|rd|th)|${ORDINALS.slice(1).join("|")})(?:st|nd|rd|th)?\\s+chapter(?![\\p{L}\\p{N}])`);

/** True when the text names a chapter the book does not have, or says it has more chapters than it has. */
export function chapterWrong(text: string, chapters: number): boolean {
  const t = seen(text), bad = (w: string) => { const n = valueOf(w); return n < 1 || n > chapters; };
  for (const re of [ONE_CHAPTER, COUNT_OF, N_CHAPTER, THE_NTH]) for (const m of t.matchAll(re)) if (bad(m[1])) return true;
  for (const m of t.matchAll(MANY_CHAPTERS)) if ((m[1].match(/\d+|\p{L}+/gu) ?? []).some((w) => !/^(?:and|or|to|through)$/i.test(w) && bad(w))) return true;
  return false;
}

/* ── Why a line is dropped ── */

export type AplusWhy = "tag" | AplusRed | "emoji" | "chapter";

export function aplusWhy(text: string, who: AplusWho): AplusWhy | null {
  const marks = new Set(findings(text).map((f) => f.why));
  if (marks.has("tag")) return "tag";
  const red = aplusRed(text, who)[0];
  if (red) return red;
  if (marks.has("emoji")) return "emoji";
  return chapterWrong(text, who.chapters) ? "chapter" : null;
}
