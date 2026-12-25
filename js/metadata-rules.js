/* ═══════════════════════════════════════════════════
   NicheInk · Metadata rules (step 10)
   /js/metadata-rules.js   (load js/title-checks.js first; tested by tests/metadata-rules.test.js)

   Pure rules, no DOM: they run in the browser and in Deno. The KDP rules and
   their help pages are in docs/reviews/2026-12-15-v3-stage1-plan.md. The limits,
   the codes and the "missing" list are the same as migration 0042
   (tests/limits-parity.test.js reads both).

   Every check returns [{ code, level: 'red' | 'amber' | 'info', text }], red first.
   A check never changes the text. "No result" is not a promise that KDP accepts it.

   kdpMetadataRules
     LIMITS                        keyword and description are KDP's numbers; the _db ones are
                                   the caps of 0042 (text over the limit is kept, plan D6)
     AI_TEXT, AI_IMAGES, AI_TRANSLATIONS, RIGHTS, ISBN_CHOICE, CONTRIBUTOR_ROLES,
     REVIEW_REASONS, MISSING       [[code, words], …]: the only place with KDP's words
     wordsFor(list, code)
     KEYWORD_LISTS                 { SALES_MORE, TIME, QUALITY, BEST_OK, PROGRAMS, FREE_CLAIM }, frozen copies of
                                   the red keyword lists, for the parity test with generate (META_WORDS)
     checkKeyword(text, { title, subtitle, categories, competitors, keywords, index })
     checkDescription(html)        descriptionLength(html) counts the tags, as KDP does
     stillUnsourced(list, html)    the numbers with no source that are still in the text
     previewText(html, max)        { text, more }: the start of it as plain words
     checkCategory(text, { categories, index })
     checkName(first, last, { penName })
     splitName(penName)            { first, last }, null when empty (book_metadata_guard)
     cleanHtml(html)               only p br b i h4 ul ol li, balanced, no attributes
     missingForFinish(state)       codes of metadata_missing(); null without a book
     readyRows(state)              the 7 rows of "Ready for 11 Publish"
     aiSuggestion(ai)              shown next to the AI question, never saved
     aiFiguresHint(ai)             the line under it when AI wrote the words of a figure, or ""
     TEXT_PATTERNS, bookNames      the patterns of checkDescription and the names of checkKeyword, for js/aplus-rules.js

   state is what metadata_json() returns: { book, metadata, print, ai }. The screen
   puts its unsaved values in metadata, and adds competitors: [{ title, author }] from 02.
   Finish works when every row is done. missingForFinish alone is not enough: the
   red checks that SQL cannot make (sales words, emojis, phones) are only in the rows.
═══════════════════════════════════════════════════ */

(function (root) {
  const LIMITS = {
    keyword: 50, keyword_db: 100, keywords: 7,
    description: 4000, description_db: 12000,
    categories: 3, category: 250,
    contributors: 10, name: 100, edition: 50, ai_tools: 300,
  };

  // ── The codes of 0042 with their words. KDP can change its form: change the words here only. ──
  const PARTS = [
    ['none', 'None'],
    ['some_minimal', 'Some sections, with minimal or no editing'],
    ['some_extensive', 'Some sections, with extensive editing'],
    ['entire_minimal', 'Entire work, with minimal or no editing'],
    ['entire_extensive', 'Entire work, with extensive editing'],
  ];
  const LISTS = {
    AI_TEXT: PARTS,
    AI_IMAGES: [
      ['none', 'None'],
      ['few_minimal', 'One or a few AI-generated images, with minimal or no editing'],
      ['few_extensive', 'One or a few AI-generated images, with extensive editing'],
      ['many_minimal', 'Many AI-generated images, with minimal or no editing'],
      ['many_extensive', 'Many AI-generated images, with extensive editing'],
    ],
    AI_TRANSLATIONS: PARTS,
    RIGHTS: [
      ['own', 'I own the copyright and I hold the publishing rights'],
      ['public_domain', 'This is a public domain work'],
    ],
    ISBN_CHOICE: [
      ['kdp', 'Get a free ISBN from KDP'],
      ['own', 'Use my own ISBN'],
    ],
    CONTRIBUTOR_ROLES: [['editor', 'Editor'], ['illustrator', 'Illustrator'], ['translator', 'Translator']],
    REVIEW_REASONS: [
      ['title', 'the title changed in 04'],
      ['subtitle', 'the subtitle changed in 04'],
      ['pen_name', 'the pen name changed in 01'],
      ['pen_name_renamed', 'the pen name was renamed in Pen Names'],
    ],
    // What Finish still needs, in the order of metadata_missing().
    MISSING: [
      ['title', 'Add a title in 04 Title'],
      ['pen_name', 'Choose a pen name in 01 Brief'],
      ['author_last', 'Add the last name of the author'],
      ['description_empty', 'Write the description'],
      ['description_long', 'Shorten the description to 4,000 characters'],
      ['description_contact', 'Take the web or email address out of the description'],
      ['keyword_long', 'Shorten the keywords over 50 characters'],
      ['keyword_chars', 'Take quotation marks and HTML out of the keywords'],
      ['categories', 'Add at least 1 category'],
      ['explicit', 'Answer the question about explicit images or title'],
      ['rights', 'Choose the publishing rights'],
      ['ai_used', 'Answer the AI question'],
      ['ai_text', 'Answer the AI question for text'],
      ['ai_images', 'Answer the AI question for images'],
      ['ai_translations', 'Answer the AI question for translations'],
      ['ai_answers_conflict', 'You said Yes to AI, then None for text, images and translations. Change one of them'],
      ['ai_tools', 'Name the AI tools you used'],
      ['isbn_choice', 'Choose the ISBN for the paperback'],
      ['needs_review', 'Mark the step as reviewed'],
    ],
  };
  const wordsFor = (list, code) => (list.find(([c]) => c === code) || ['', ''])[1];

  const T = () => root.kdpTitleChecks;
  const str = (s) => String(s === null || s === undefined ? '' : s);
  /** Characters as Postgres char_length counts them: an emoji is one. */
  const size = (s) => [...str(s)].length;
  const num = (n) => n.toLocaleString('en-US');
  const chars = (n) => `${num(n)} character${n === 1 ? '' : 's'}`;
  const red = (code, text) => ({ code, level: 'red', text });
  const amber = (code, text) => ({ code, level: 'amber', text });
  const info = (code, text) => ({ code, level: 'info', text });
  const RANK = { red: 0, amber: 1, info: 2 };
  const ordered = (list) => list.sort((a, b) => RANK[a.level] - RANK[b.level]);   // sort is stable
  const quoted = (list) => list.map((x) => `“${x}”`).join(', ');

  /** The phrases of a list (plain words) that are in the text, any case, with or without hyphens. */
  const phrasesIn = (text, list) => { const hay = ` ${T().plain(text)} `; return list.filter((p) => hay.includes(` ${p} `)); };

  // ── The SQL helpers of 0019 and 0042, the same way ──
  const isBlank = (s) => /^[ \t\n\r\f\v]*$/.test(str(s));
  const metadataPlain = (s) => str(s).replace(/<[^>]*>|&nbsp;|\u00a0/g, ' ');
  // "www." not after a letter, a digit or _ (\m in Postgres)
  const WEB = /https?:\/\/|(?<![\p{L}\p{N}_])www\./iu;
  // {1,64}, not +: the same answer as 0042, and fast on a very long word
  const EMAIL = /[a-z0-9._%+-]{1,64}@[a-z0-9-]+\.[a-z]{2,}/i;
  const hasContact = (t) => WEB.test(t) || (t.includes('@') && EMAIL.test(t));

  // ── Keywords (help pages G201298500, G201097560) ──
  // Red stops Finish, so these lists hold only phrases that are a claim in any keyword.
  // "new", "Amazon" and "Kindle" alone are not here ("new moms", "amazon rainforest").
  const SALES_MORE = ['best sellers', 'sales rank', 'amazon rank', 'number 1', 'hot new release'];
  const TIME = ['available now', 'new release', 'new releases', 'just released', 'out now', 'coming soon', 'today only',
    'order now', 'buy now', 'order today', 'buy today', 'pre order', 'latest edition'];
  const QUALITY = ['must read', 'must have', 'highest quality', 'top quality', 'highly rated', 'highly recommended', 'greatest ever'];
  // "best" is a claim, but not in "best practices" or "best friend". "best seller" is already a sales claim.
  const BEST_OK = new Set(['practice', 'practices', 'friend', 'friends', 'man', 'self', 'interest', 'interests', 'seller', 'sellers', 'selling']);
  const PROGRAMS = ['kindle unlimited', 'kindle select', 'kdp select', 'kindle direct publishing', 'kdp', 'kindle vella', 'kindle countdown',
    'kindle owners lending library', 'great on kindle', 'prime reading', 'amazon prime', 'amazon charts'];
  // "free" after one of these is still a claim ("get free recipes"), not "get-free". "100%" is a number: a claim already.
  const FREE_CLAIM = ['get', 'download', 'totally', 'completely', 'absolutely', 'all'];
  // Copies for the parity test (the server's META_WORDS in generate lib/limits.ts). The checks use the lists above.
  const KEYWORD_LISTS = Object.freeze({
    SALES_MORE: Object.freeze([...SALES_MORE]), TIME: Object.freeze([...TIME]), QUALITY: Object.freeze([...QUALITY]),
    BEST_OK: Object.freeze([...BEST_OK]), PROGRAMS: Object.freeze([...PROGRAMS]), FREE_CLAIM: Object.freeze([...FREE_CLAIM]),
  });

  /** "free" after a real word ("gluten free") is most likely "gluten-free". First, or after a small word, a claim word or a number, it is a claim. */
  function freeUse(text) {
    const w = T().rawWords(text), out = { claim: '', after: '' };
    w.forEach((x, i) => {
      if (x.toLowerCase() !== 'free') return;
      const before = w[i - 1] || '';
      if (/^\p{L}/u.test(before) && !T().SMALL.has(before.toLowerCase()) && !FREE_CLAIM.includes(before.toLowerCase())) out.after = out.after || before;
      else out.claim = out.claim || x;
    });
    return out;
  }

  /** "The Complete Study Plan: …" → "Complete Study Plan". A one-word title is a plain word, so it is left out. */
  function bookNames(competitors, ownTitle) {
    const own = ` ${T().plain(ownTitle)} `, out = [];
    for (const c of competitors) {
      const name = T().mainTitle(str(c && c.title)).trim().replace(/^(?:the|a|an)\s+/i, '');
      const key = T().plain(name);
      if (key.includes(' ') && !own.includes(` ${key} `) && !out.some((x) => x.key === key)) out.push({ name, key });
    }
    return out;
  }

  const singular = (w) => T().stem(w).replace(/ie?$|y$/, 'y');   // stories, story; movies, movie
  const repeatKey = (s) => T().words(str(s)).map(singular).join('');

  /** Where the words of a box are used already: the fewest of title, subtitle and categories that hold them all. */
  function usedIn(text, c) {
    const need = T().words(text).filter((w) => !T().SMALL.has(w));
    if (!need.length) return null;
    const src = [['title', c.title], ['subtitle', c.subtitle], ['categories', (c.categories || []).join(' ')]].map(([k, s]) => [k, new Set(T().words(str(s)))]);
    for (const pick of [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]]) {
      if (need.every((w) => pick.some((i) => src[i][1].has(w)))) {
        const names = pick.map((i) => src[i][0]);
        return { one: need.length === 1, where: names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] };
      }
    }
    return null;
  }

  function checkKeyword(text, ctx) {
    const s = str(text), c = ctx || {}, out = [];
    if (isBlank(s)) return out;
    const comps = Array.isArray(c.competitors) ? c.competitors : [];

    const over = size(s) - LIMITS.keyword;
    if (over > 0) out.push(red('long', `${chars(over)} too long. KDP keeps ${LIMITS.keyword}.`));
    if (/[<>]|&(?:#\w+|[a-z]\w*);/i.test(s)) out.push(red('html', 'Remove the HTML and the < and > signs. KDP does not allow them in keywords.'));
    if (/["“”]/.test(s)) out.push(red('quotes', 'Remove the quotation marks. KDP does not allow them in keywords.'));

    const free = freeUse(s);
    const sales = T().salesClaims(s).filter((x) => x.toLowerCase() !== 'free' || free.claim);
    for (const p of phrasesIn(s, SALES_MORE)) if (!sales.includes(p)) sales.push(p);
    if (sales.length) out.push(red('sales', `Remove ${quoted(sales)}. KDP does not allow sales claims in keywords.`));
    if (free.after) out.push(amber('free_word', `KDP can read “free” as a sales claim. If you mean “${free.after}-free”, write it with a hyphen.`));
    const time = phrasesIn(s, TIME);
    if (time.length) out.push(red('time', `Remove ${quoted(time)}. KDP does not allow words about time in keywords.`));
    const w = T().words(s), quality = phrasesIn(s, QUALITY);
    if (w.some((x, i) => x === 'best' && !BEST_OK.has(w[i + 1]))) quality.unshift('best');
    if (quality.length) out.push(red('quality', `Remove ${quoted(quality)}. KDP does not allow claims about quality in keywords.`));
    // "kdp" is in "kdp select": name the longer one only
    const programs = phrasesIn(s, PROGRAMS).filter((p, _, all) => !all.some((q) => q !== p && q.includes(p)));
    if (programs.length) out.push(red('program', `Remove ${quoted(programs)}. KDP does not allow Amazon program names in keywords.`));

    for (const a of T().authorNames(s, comps)) out.push(amber('author', `“${a}” is an author from your Research. KDP can remove keywords that name other authors.`));
    const hay = ` ${T().plain(s)} `;
    for (const b of bookNames(comps, str(c.title))) {
      if (hay.includes(` ${b.key} `)) out.push(amber('book', `“${b.name}” is another author’s book. KDP can remove keywords that name other books.`));
    }

    const key = repeatKey(s), before = (c.keywords || []).slice(0, c.index || 0).findIndex((k) => key && repeatKey(k) === key);
    if (before >= 0) out.push(info('repeat', `This repeats keyword ${before + 1}. Use this box for something new.`));
    const used = usedIn(s, c);
    if (used) out.push(info('used', `${used.one ? 'This word is' : 'These words are'} already in your ${used.where}, so this box can carry something new.`));
    return ordered(out);
  }

  // ── Description (help page G201189630) ──
  const descriptionLength = (html) => size(html);

  // As in js/qc-rules.js: a character that shows as a picture. ©, ™, ✓ and ★ do not.
  const EMOJI = /\p{RI}\p{RI}|[0-9#*]\ufe0f?\u20e3|\p{Emoji_Presentation}|\p{Extended_Pictographic}\ufe0f/u;
  // mysite.com and shop.mysite.com. After a letter or a dot it is not the start of an address.
  const DOMAIN = /(?<![\p{L}\p{N}_@.-])(?:[a-z0-9-]{1,63}\.){1,10}(?:com|net|org)(?![\p{L}\p{N}_-])/iu;
  const PHONES = [
    /(?<!\d)(?:\(\d{3}\) ?|\d{3}[ .-])\d{3}[ .-]\d{4}(?!\d)/,               // (555) 123-4567
    /\+\d[\d ().-]{6,20}\d/,                                                 // +92 300 1234567
    /(?<![\d.,-])0\d{9,10}(?!\d)/,                                           // 03001234567
    /\b(?:call|phone|tel|telephone|mobile|whatsapp|sms|text|fax)\b[^\d\n]{0,15}\d[\d ().-]{5,20}\d/i,
  ];
  const ISBN = /\bISBN(?:-1[03])?:?\s*[\dXx][\dXx -]{8,20}/gi;
  const MONEY = /[$£€¥]\s?\d|\b\d[\d,.]{0,15}\s?(?:dollars|euros|usd|eur)\b/i;
  const PRICE_WORDS = new Set(['on sale', 'discount', 'discounted', 'special offer']);
  const QUOTE = /[“"][^”"]{10,600}[”"]\s*(?:[-–—]|by\b)|★\s?★|\b(?:5|five)[- ]stars?\b/i;
  const REVIEW = /\b(?:leave|post|write|give)(?:\s+(?:me|us|a|an|your|honest|quick|short|amazon|star|5-star|five-star)){1,5}\s+(?:reviews?|ratings?)\b|\brate (?:this|the|my|our) book\b/i;

  function checkDescription(html) {
    const out = [], over = descriptionLength(html) - LIMITS.description;
    if (over > 0) out.push(red('long', `${chars(over)} over. KDP stops the description at ${num(LIMITS.description)}, so the end would be cut.`));

    const t = readEntities(metadataPlain(html));
    const noEmail = t.includes('@') ? t.replace(new RegExp(EMAIL.source, 'gi'), ' ') : t;
    if (WEB.test(noEmail) || DOMAIN.test(noEmail)) out.push(red('web', 'Remove the web address. KDP does not allow links in the description.'));
    if (noEmail !== t) out.push(red('email', 'Remove the email address. KDP does not allow contact details in the description.'));
    const noIsbn = t.replace(ISBN, ' ');
    if (PHONES.some((re) => re.test(noIsbn))) out.push(red('phone', 'Remove the phone number. KDP does not allow contact details in the description.'));
    if (EMOJI.test(t)) out.push(red('emoji', 'Remove the emojis. KDP does not allow them in the description.'));

    const claims = T().salesClaims(t);
    if (MONEY.test(t) || claims.some((x) => PRICE_WORDS.has(x.toLowerCase()))) out.push(amber('price', 'This looks like a price or an offer. KDP does not want prices in the description.'));
    const time = [...claims.filter((x) => x === 'limited time'), ...phrasesIn(t, TIME)];
    if (time.length) out.push(amber('time', `${quoted(time)} will go out of date. KDP does not want words about time in the description.`));
    if (QUOTE.test(t)) out.push(amber('quote', 'This looks like a review or a quote about the book. KDP does not want reviews in the description.'));
    if (REVIEW.test(t)) out.push(amber('review', 'This looks like a request for a review. KDP does not want them in the description.'));
    return out;
  }

  // book_metadata.unsourced: text_items_ok(unsourced, 10, 20).
  const UNSOURCED = { items: 10, chars: 20 };
  /** The numbers with no source that are still in the text. They come as generate writes them: "1200" for 1,200, "1 in 4" for 1 out of 4 too. */
  function stillUnsourced(list, html) {
    const t = readEntities(str(html).replace(/<(?:br|\/(?:p|h4|li))>/g, ' ').replace(/<[^>]*>/g, '')).replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
    const out = [];
    for (const n of Array.isArray(list) ? list : []) {
      if (typeof n !== 'string' || out.includes(n) || n.length > UNSOURCED.chars || !/^\d+(?:[.,]\d+)*(?: in \d+)?$/.test(n)) continue;
      const re = n.replace(/[.,]/g, '\\$&').replace(' in ', '\\s+(?:in|out of)\\s+');
      if (new RegExp(`(?<![\\d.,])${re}(?!\\d|[.,]\\d)`, 'i').test(t)) out.push(n);
    }
    return out.slice(0, UNSOURCED.items);
  }

  /** The start of the description as plain words, for the Listing preview: at most `max` characters, cut between words. */
  function previewText(html, max = 200) {
    const t = readEntities(str(html).replace(/<li>/g, ' • ').replace(/<(?:br|\/?(?:p|h4|ul|ol)|\/li)>/g, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
    const all = [...t];
    if (all.length <= max) return { text: t, more: false };
    const cut = all.slice(0, max).join(''), at = all[max] === ' ' ? cut.length : cut.lastIndexOf(' ');
    return { text: `${(at > 0 ? cut.slice(0, at) : cut).replace(/[\s,;:.•–—-]+$/, '')}…`, more: true };
  }

  // ── Categories and names ──
  function checkCategory(text, ctx) {
    const s = str(text), c = ctx || {}, out = [], list = c.categories || [], at = c.index || 0;
    if (isBlank(s)) return out;
    const over = size(s) - LIMITS.category;
    if (over > 0) out.push(red('long', `${chars(over)} too long. Keep it to ${LIMITS.category}.`));
    if (at >= LIMITS.categories) out.push(red('count', `KDP takes ${LIMITS.categories} categories.`));
    const before = list.slice(0, at).findIndex((x) => T().plain(str(x)) === T().plain(s));
    if (before >= 0) out.push(amber('repeat', `This is the same as category ${before + 1}.`));
    if (!/[›>]/.test(s)) out.push(info('levels', 'Type it the way KDP shows it, with › between levels.'));
    return out;
  }

  // \s as the live database reads it. Checked on live on Dec 15, 2026 (en_US.UTF-8, locale provider ICU):
  // exactly these 29 code points, hard spaces too. A local Postgres with another locale can differ.
  const PG_SPACE = /[\t-\r\u001c-\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/g;
  const oneSpace = (s) => str(s).replace(PG_SPACE, ' ').replace(/^ | $/g, '');

  function splitName(penName) {
    const name = oneSpace(penName), cut = name.lastIndexOf(' ');
    return { first: cut > 0 ? name.slice(0, cut) : null, last: name.slice(cut + 1) || null };
  }

  function checkName(first, last, ctx) {
    const out = [], pen = oneSpace(ctx && ctx.penName);
    if (isBlank(last)) out.push(red('last', 'Add a last name. KDP needs it. A one-word name goes here.'));
    for (const [code, v] of [['first_long', first], ['last_long', last]]) {
      const over = size(v) - LIMITS.name;
      if (over > 0) out.push(red(code, `${chars(over)} too long. Keep it to ${LIMITS.name}.`));
    }
    const full = oneSpace(`${str(first)} ${str(last)}`);
    if (pen && !isBlank(last) && full.normalize('NFC') !== pen.normalize('NFC')) out.push(amber('cover', `The cover says “${pen}”. KDP checks that the author matches the cover.`));
    return out;
  }

  // ── cleanHtml: read the tokens as a browser does, build a new document from 8 tags ──
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', AMP: '&', LT: '<', GT: '>', QUOT: '"', commat: '@', period: '.', colon: ':', sol: '/', num: '#',
    ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', middot: '·', copy: '©', reg: '®', trade: '™' };
  const ENTITY = /&#x([0-9a-f]+);?|&#(\d+);?|&([a-z][a-z0-9]{1,31});/gi;
  const ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

  function fromCode(n) {
    if (n >= 128 && n < 160) return new TextDecoder('windows-1252').decode(new Uint8Array([n]));   // &#146; from Word is ’
    return n > 0 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : '';
  }
  /** The character of an entity; null for a name we do not know. */
  const entity = (hex, dec, name) => (name ? (Object.hasOwn(NAMED, name) ? NAMED[name] : null) : fromCode(hex ? parseInt(hex, 16) : Number(dec)));
  function readEntities(s) {
    return s.replace(ENTITY, (m, h, d, n) => { const c = entity(h, d, n); return c === null ? m : c; });
  }

  /** Text between tags, safe to write: entities read, & < > escaped, white space made one space. */
  function safeText(s) {
    let out = '', at = 0;
    const esc = (x) => x.replace(/[&<>]/g, (c) => ESCAPE[c]);
    for (const m of s.matchAll(ENTITY)) {
      const c = entity(m[1], m[2], m[3]);
      out += esc(s.slice(at, m.index)) + (c === null ? m[0] : esc(c));   // an unknown name stays an entity, never a tag
      at = m.index + m[0].length;
    }
    return (out + esc(s.slice(at)))
      .replace(/[\t\n\v\f\r \u0085\u00a0\u2028\u2029]+/g, ' ')
      .replace(/[\u0000-\u001f\u007f-\u009f\ufeff\ufffe\uffff]|\p{Cs}/gu, '')   // Postgres refuses U+0000 and half a pair
      .replace(/ {2,}/g, ' ');
  }

  const INLINE = { b: 'b', strong: 'b', i: 'i', em: 'i' };
  const LIST = new Set(['ul', 'ol']);
  // Tags that start a new line in a browser. They become p, so that words never run together.
  const BLOCK = new Set(('p div section article aside header footer main nav blockquote pre address figure figcaption '
    + 'dl dt dd table caption tr form fieldset center hr').split(' '));
  const NOT_STYLED = /font-weight:\s*(?:normal|[1-4]00)|font-style:\s*normal/i;   // Google Docs wraps a whole copy in such a <b>
  const MAX_DEPTH = 4, MAX_BREAKS = 2;

  function cleanHtml(html) {
    const s = str(html), doc = [], lists = [], want = { b: 0, i: 0 };
    let tgt = null, open = [], space = false, breaks = 0, tooDeep = 0;
    // tgt is where words go: a paragraph, a heading, loose text, or a piece of a list item.

    const end = () => {
      if (tgt) tgt.was = { html: tgt.html, open: [...open] };
      while (open.length) tgt.html += `</${open.pop()}>`;
      tgt = null; space = false; breaks = 0;
    };
    /** Leave a list. An empty one goes, and the words of the item above go on, on a new line. */
    const leaveList = () => {
      end();
      const list = lists.pop(), up = lists.at(-1);
      if (!up || list.items.some((li) => li.parts.length)) return;
      const parts = up.items.at(-1).parts;
      parts.pop();
      const last = parts.at(-1);
      if (up.li && last && !last.items) { tgt = last; tgt.html = last.was.html; open = last.was.open; breaks = 1; }
    };
    const block = (tag) => { end(); tgt = { tag, html: '' }; doc.push(tgt); };
    const write = (raw) => {
      const t = safeText(raw), core = t.replace(/^ | $/g, '');
      if (t.startsWith(' ')) space = true;
      if (!core) return;
      if (!tgt) {
        tgt = { tag: '', html: '' };
        const top = lists.at(-1);
        if (!top) doc.push(tgt);
        else {
          if (!top.li) top.items.push(top.li = { parts: [] });
          top.li.parts.push(tgt);
        }
      }
      while (open.some((x) => !want[x])) tgt.html += `</${open.pop()}>`;
      if (tgt.html) tgt.html += breaks ? '<br>'.repeat(Math.min(breaks, MAX_BREAKS)) : space ? ' ' : '';
      for (const x of ['b', 'i']) if (want[x] && !open.includes(x)) { open.push(x); tgt.html += `<${x}>`; }
      tgt.html += core;
      space = t.endsWith(' '); breaks = 0;
    };

    const tag = (name, closing, attrs) => {
      const inl = Object.hasOwn(INLINE, name) && INLINE[name];
      if (inl) {
        if (closing) want[inl] = Math.max(0, want[inl] - 1);
        else if (!NOT_STYLED.test(attrs)) want[inl] += 1;
      } else if (name === 'br') { if (tgt) breaks += 1; }
      else if (name === 'td' || name === 'th') space = true;
      else if (LIST.has(name)) {
        const top = lists.at(-1);
        if (closing) {
          if (tooDeep) tooDeep -= 1; else if (top) leaveList();
        } else if (top && (lists.length >= MAX_DEPTH || !top.items.length)) tooDeep += 1;   // its words go into the list above
        else {
          end();
          const list = { tag: name, items: [], li: null };
          if (top) top.items.at(-1).parts.push(list); else doc.push(list);
          lists.push(list);
        }
      } else if (name === 'li' && lists.length) {
        end();
        const top = lists.at(-1);
        top.li = null;
        if (!closing) top.items.push(top.li = { parts: [] });
      } else if (name === 'li' || BLOCK.has(name) || /^h[1-6]$/.test(name)) {
        if (lists.length) { if (tgt && !breaks) breaks = 1; }   // a paragraph in a list item is a new line
        else if (closing) end();
        else block(name[0] === 'h' && name.length === 2 && name !== 'hr' ? 'h4' : 'p');
      }
    };

    // Where a tag ends: the first > outside a quoted attribute value.
    const tagEnd = (from) => {
      for (let j = from; j < s.length; j++) {
        if (s[j] === '>') return j;
        if (s[j] !== '=') continue;
        let k = j + 1;
        while (k < s.length && ' \t\n\f\r'.includes(s[k])) k++;
        if (s[k] !== '"' && s[k] !== "'") { j = k - 1; continue; }
        const close = s.indexOf(s[k], k + 1);
        if (close < 0) return s.indexOf('>', k);
        j = close;
      }
      return -1;
    };
    // Not found once is never found later: no second search, so a hostile input stays fast.
    const gone = new Set();
    const find = (what, from) => {
      if (gone.has(what)) return -1;
      const k = s.indexOf(what, from);
      if (k < 0) gone.add(what);
      return k;
    };
    const NAME = /[^\t\n\f\r />]+/y;

    let i = 0;
    while (i < s.length) {
      const lt = s.indexOf('<', i);
      if (lt < 0) { write(s.slice(i)); break; }
      if (lt > i) write(s.slice(i, lt));
      const next = s[lt + 1];

      if (next === '!' || next === '?') {
        if (s.startsWith('<!--', lt)) {
          const e = find('-->', lt + 4);
          if (e < 0) break;                      // as in a browser: the comment takes the rest
          i = e + 3; continue;
        }
        if (s.startsWith('<![CDATA[', lt)) {
          const e = find(']]>', lt + 9);
          if (e >= 0) { i = e + 3; continue; }
        }
        const e = find('>', lt);
        if (e < 0) { write(s.slice(lt)); break; }
        i = e + 1; continue;
      }

      const closing = next === '/', from = lt + (closing ? 2 : 1);
      if (closing && s[from] === '>') { i = from + 1; continue; }
      if (!/^[a-z]/i.test(s[from] || '')) { write('<'); i = lt + 1; continue; }   // a lone <
      const e = find('>', from) < 0 ? -1 : tagEnd(from);
      if (e < 0) { write(s.slice(lt)); break; }   // no tag ends after this: the rest is text
      NAME.lastIndex = from;
      const m = NAME.exec(s)[0], name = m.toLowerCase();
      i = e + 1;
      if (!closing && (name === 'script' || name === 'style')) {
        const re = name === 'script' ? /<\/script(?=[\t\n\f\r />])/gi : /<\/style(?=[\t\n\f\r />])/gi;
        re.lastIndex = i;
        const stop = re.exec(s);
        if (!stop) break;
        i = stop.index;
        continue;
      }
      tag(name, closing, s.slice(from + m.length, e));
    }
    end();

    const listHtml = (l) => {
      const items = l.items.map((li) => li.parts.map((p) => (p.items ? listHtml(p) : p.html)).join('')).filter(Boolean);
      return items.length ? `<${l.tag}>${items.map((x) => `<li>${x}</li>`).join('')}</${l.tag}>` : '';
    };
    const parts = doc.map((d) => ({ tag: d.tag, list: !!d.items, html: d.items ? listHtml(d) : d.html })).filter((d) => d.html);
    if (parts.length === 1 && !parts[0].tag) return parts[0].html;   // only loose text: no paragraph around it
    return parts.map((d) => (d.list ? d.html : `<${d.tag || 'p'}>${d.html}</${d.tag || 'p'}>`)).join('');
  }

  // ── Finish ──
  function missingForFinish(state) {
    const b = state && state.book, m = (state && state.metadata) || {};
    if (!b) return null;
    const yes = m.ai_used === 'yes', none = (v) => v === null || v === undefined;
    const plain = metadataPlain(m.description), keywords = m.keywords || [];
    const is = {
      title: isBlank(b.title),
      pen_name: !b.pen_name_id,
      author_last: isBlank(m.author_last),
      description_empty: isBlank(plain),
      description_long: descriptionLength(m.description) > LIMITS.description,
      description_contact: hasContact(plain),
      keyword_long: keywords.some((k) => size(k) > LIMITS.keyword),
      keyword_chars: keywords.some((k) => /[<>"“”]/.test(k)),
      categories: !(m.categories || []).length,
      explicit: none(m.explicit),
      rights: none(m.rights),
      ai_used: none(m.ai_used),
      ai_text: yes && none(m.ai_text),
      ai_images: yes && none(m.ai_images),
      ai_translations: yes && none(m.ai_translations),
      ai_answers_conflict: yes && m.ai_text === 'none' && m.ai_images === 'none' && m.ai_translations === 'none',
      ai_tools: yes && isBlank(m.ai_tools),
      isbn_choice: none(m.isbn_choice),
      needs_review: !!m.needs_review,
    };
    return LISTS.MISSING.map(([code]) => code).filter((code) => is[code]);
  }

  // ── The AI question: what NicheInk knows, not the answer ──
  function aiSuggestion(ai) {
    const a = ai || {}, all = a.sections || 0, drafted = a.sections_ai || 0, parts = a.parts_ai || 0, cover = !!a.back_cover_ai, figures = a.figures_ai || 0;
    const text = all > 0 && drafted >= all ? 'entire' : drafted || parts || cover || figures ? 'some' : 'none';
    const facts = [`${num(drafted)} of ${num(all)} section${all === 1 ? '' : 's'}`];
    if (parts) facts.push(`${num(parts)} book part${parts === 1 ? '' : 's'}`);
    if (cover) facts.push('the back cover text');
    if (figures) facts.push(`the words of ${num(figures)} figure${figures === 1 ? '' : 's'}`);
    return {
      used: text === 'none' ? 'no' : 'yes',
      text,
      codes: LISTS.AI_TEXT.map(([c]) => c).filter((c) => c.split('_')[0] === text),   // minimal or extensive: the author knows
      line: `AI wrote a first draft in ${facts.length > 1 ? `${facts.slice(0, -1).join(', ')} and ${facts.at(-1)}` : facts[0]}.`,
    };
  }

  /** v4, owner Q9: why figures count as AI text. '' for a book with no figure of the AI (or a reply from before 0045). */
  const aiFiguresHint = (ai) => ((ai || {}).figures_ai > 0
    ? 'NicheInk drew these figures. AI suggested their words. KDP does not name this case, so this is the careful answer. You can change it.' : '');

  // ── Ready for 11 Publish (designs 97, 97b) ──
  const ROW_OF = { title: 'title', pen_name: 'title', author_last: 'title', needs_review: 'title', categories: 'categories', explicit: 'audience', rights: 'audience', isbn_choice: 'print' };
  const rowOf = (code) => ROW_OF[code] || code.split('_')[0].replace('keyword', 'keywords');

  function readyRows(state) {
    const missing = missingForFinish(state);
    if (!missing) return [];
    const b = state.book, m = state.metadata || {}, print = state.print || {}, ai = aiSuggestion(state.ai);
    // checks: what the rules above found. bad: a text for the missing codes. warn, ok: the text without them.
    const row = (code, label, { checks = [], bad, conflict, warn, ok }) => {
      const mine = missing.filter((x) => rowOf(x) === code), reds = checks.filter((x) => x.level === 'red').length;
      const warning = warn || (checks.some((x) => x.level === 'amber') ? `${ok} · check it` : '');
      return {
        code, label,
        done: !mine.length && !reds,
        level: reds || conflict ? 'red' : mine.length || warning ? 'amber' : null,
        text: mine.length || reds ? bad(mine, reds) : warning || ok,
        missing: mine,
      };
    };

    const name = isBlank(m.author_last) ? [] : checkName(m.author_first, m.author_last, { penName: b.pen_name });
    const length = descriptionLength(m.description), desc = checkDescription(m.description);
    const keywords = m.keywords || [], categories = m.categories || [];
    const kw = keywords.map((k, index) => checkKeyword(k, { title: b.title, subtitle: b.subtitle, categories, competitors: state.competitors, keywords, index }));
    const kwRed = kw.filter((list) => list.some((x) => x.level === 'red')).length;
    const conflict = missing.includes('ai_answers_conflict');
    const doubt = ai.used === 'yes' && (m.ai_used === 'no' || (m.ai_used === 'yes' && m.ai_text === 'none'));
    const toFix = (n) => `${n} to fix`;

    return [
      row('title', 'Title, subtitle, author', {
        checks: name, ok: 'Done', warn: name.some((x) => x.level === 'amber') ? 'Check the name' : '',
        bad: ([first]) => ({ title: 'Add a title', pen_name: 'Choose a pen name', author_last: 'Add the last name', needs_review: 'Needs review' }[first] || 'Check the name'),
      }),
      row('description', 'Description', {
        checks: desc, ok: chars(length),
        bad: (codes, n) => (codes.includes('description_empty') ? 'Not written' : length > LIMITS.description ? `${chars(length - LIMITS.description)} over` : toFix(n)),
      }),
      row('keywords', 'Keywords', {
        checks: kw.flat(), ok: `${keywords.filter((k) => !isBlank(k)).length} of ${LIMITS.keywords} · optional`,
        bad: () => toFix(kwRed),
      }),
      row('categories', 'Categories', {
        checks: categories.flatMap((x, index) => checkCategory(x, { categories, index })), ok: `${categories.length} of ${LIMITS.categories}`,
        bad: (codes, n) => (codes.length ? `0 of ${LIMITS.categories}` : toFix(n)),
      }),
      row('audience', 'Audience and rights', { ok: 'Done', bad: (codes) => (codes.length > 1 ? 'Not answered' : 'Not finished') }),
      row('ai', 'AI-generated content', {
        ok: 'Answered', conflict, warn: doubt ? 'Check your answer' : '',
        bad: (codes) => (conflict ? 'Answers do not agree' : codes.includes('ai_used') ? 'Not answered' : 'Not finished'),
      }),
      row('print', 'Print details and ISBN', {
        ok: 'Done', bad: () => 'Choose the ISBN',
        // 11 Publish checks the files. Here it is a mark only, and Finish still works.
        warn: m.isbn_choice === 'own' && !print.isbn ? 'Add your ISBN in 08' : !print.pdf ? 'No Print PDF yet' : print.pdf.current === false ? 'Print PDF out of date' : '',
      }),
    ];
  }

  root.kdpMetadataRules = {
    LIMITS, ...LISTS, wordsFor, KEYWORD_LISTS,
    checkKeyword, checkDescription, descriptionLength, stillUnsourced, previewText, checkCategory, checkName, splitName,
    cleanHtml, missingForFinish, readyRows, aiSuggestion, aiFiguresHint,
    // for js/aplus-rules.js (A+ Content): one set of patterns and one way to read other people's book names
    TEXT_PATTERNS: Object.freeze({ EMAIL, WEB, DOMAIN, PHONES: Object.freeze([...PHONES]), ISBN, EMOJI, MONEY, QUOTE, REVIEW }), bookNames,
  };
})(typeof window !== 'undefined' ? window : globalThis);
