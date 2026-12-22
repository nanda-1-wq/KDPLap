/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: the card "KDP's A+ rules" (design 99; 99d card 8; v3 stage 3, Part 10)
   /js/aplus/rules-card.js   (browser; load after js/aplus-rules.js; used by js/book-aplus.js)

   It shows what kdpAplusRules says about the page now, and decides nothing itself. In this order: the rules to fix
   (red), the ones marked as OK, the notes (amber), then the rules with nothing to say (green, in 99's two groups).
   A row names the rule, the words and the place, and has a link to that field or picture. Mark as OK is only on red
   rules that can be marked (0043's 10 codes); a marked row has Undo. A note has neither: it never stops Download.

   kdpAplus.rulesCard
     keysOf(findings)  → the findings with a key each, the same after a redraw while the finding is the same
     placeOf(finding, modules, nameOf) → 'The method' | 'Standard Three Images & Text, picture 2'
     make(o) → { html(j), click(t), forget() }
       o: { nameOf(module), modules(), go(finding), mark(finding) → false when 100 are kept, undo(finding), focus(selector),
            say(text), stepLink(step, words, describedby) → the html of a link to a step }
       html(j)     the card. j: what js/book-aplus.js judge() returns
       click(t)    → true when it was the card's
       forget()    the "100 marks" line goes (the page changed)
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const { esc, ICON } = root.kdpUi;
  const A = (root.kdpAplus = root.kdpAplus || {});
  const R = () => root.kdpAplusRules;

  const READS = 'NicheInk reads the words on pictures it made. For your own pictures, you confirm.';   // 99
  const NOTES = 'Notes never stop Download. A changed text brings a marked rule back.';                // 99d card 8
  const EMPTY = 'No modules yet. The rules are checked when this page has one.';
  // Design 99's list: [the codes it stands for, its title, what it means]. Shown while none of them has a finding.
  const CLEAR = [
    ['Words, on pictures and in text', [
      [['price'], 'No prices or promotions', 'Words like free, bonus or cheap'],
      [['buy'], 'No buying words', 'Like buy now or get your copy'],
      [['reviews', 'quotes', 'quote_source'], 'No reviews or customer quotes', 'Up to four quotes from known publications'],
      [['contact'], 'No links or contact details', 'No web addresses'],
      [['boast'], 'No boasts or guarantees', 'Like bestselling or #1'],
      [['time', 'time_word'], 'No time words', 'Like new, now or latest, or holidays'],
      [['other_book'], 'No comparing with other authors’ books', 'The books in 02 Research are not named'],
      [['health'], 'No health claims', 'Nothing that claims to cure or treat'],
      [['caps'], 'No all-caps strings', 'Headlines in Title Case'],
      [['digits'], 'Numbers under 10 spelled out', 'Ten minutes, three moves']
    ]],
    ['Pictures', [
      [['text_small', 'page_picture'], 'Words readable on phones', 'Every text layer is 28 px or more'],
      [['alt_missing', 'alt_long', 'alt_weak', 'picture_missing'], 'Alt text on every picture', null],
      [['file_size'], 'JPG or PNG, RGB, under 2 MB', 'Download makes the files this way']
    ]]
  ];

  function keysOf(findings) {
    const seen = new Map();
    return findings.map((f) => {
      const base = [f.rule, f.module, f.picture, f.layer, f.field].map((x) => x || '').join('|'), n = seen.get(base) || 0;
      seen.set(base, n + 1);
      return Object.assign({}, f, { key: n ? `${base}|${n}` : base });
    });
  }

  function placeOf(f, modules, nameOf) {
    const m = modules.find((x) => x.id === f.module);
    if (!m) return '';
    const j = R().MODULES[m.type].pics > 1 && f.picture ? (m.pics || []).findIndex((p) => p.id === f.picture) : -1;
    return `${nameOf(m)}${j >= 0 ? `, picture ${j + 1}` : ''}`;
  }

  function make(o) {
    let full = null;       // the key of the row whose Mark as OK found 100 marks
    let rows = new Map();  // key → finding, of the card as it is drawn
    const title = new Map(R().RULES.map((r) => [r.code, r.title]));

    function rowHtml(f, kind) {
      const key = esc(f.key), id = `ap-r-${kind}-${[...rows.keys()].indexOf(f.key)}`;
      const icon = { red: ICON.x(16), marked: ICON.check(16), note: ICON.warn(16) }[kind];
      const chip = kind === 'marked' ? '<span class="ap-chip" data-level="none">Marked as OK</span>' : kind === 'note' ? '<span class="ap-chip" data-level="warn">Note</span>' : '';
      const act = kind === 'marked' ? `<button type="button" class="link-btn" data-ap-unmark="${key}" aria-describedby="${id}">Undo</button>`
        : kind === 'red' && f.markable ? `<button type="button" class="btn btn-secondary btn-sm" data-ap-mark="${key}" aria-describedby="${id}">Mark as OK</button>` : '';
      // Part 12b: what helps with a missing cover is 09, not the picture.
      const go = f.rule === 'no_cover' ? o.stepLink(9, 'Open 09 Cover', id)
        : `<button type="button" class="link-btn" data-ap-go="${key}" aria-describedby="${id}">Go to ${esc(placeOf(f, o.modules(), o.nameOf))}</button>`;
      return `<li class="ap-rule" data-ap-rule="${f.rule}" data-ap-kind="${kind}"><span class="ap-rule-icon">${icon}</span>
        <div class="ap-rule-body"><div class="ap-rule-head"><p class="ap-rule-t">${esc(title.get(f.rule))}</p>${chip}</div>
          <p class="ap-rule-w" id="${id}">${esc(f.words)}</p>
          ${full === f.key ? `<p class="ap-rule-full" data-ap-rule-full>${ICON.warn(14)}<span>${fullWords()}</span></p>` : ''}
          <div class="ap-rule-acts">${go}${act}</div></div></li>`;
    }
    const fullWords = () => `This page has ${R().LIMITS.marks} marks as OK, the most it can keep. Undo one, or change the text.`;

    function clearHtml(found) {
      const hit = new Set(found.map((f) => f.rule));
      const n = o.modules().reduce((k, m) => k + R().MODULES[m.type].pics, 0);
      return CLEAR.map(([head, list], i) => {
        const free = list.filter(([codes, , what]) => !codes.some((c) => hit.has(c)) && (what !== null || n));
        return free.length ? `<h3 class="ap-rules-h" id="ap-rules-h-${i}">${head}</h3><ul class="ap-rules" aria-labelledby="ap-rules-h-${i}">${free.map(([codes, t, what]) => `<li class="ap-rule" data-ap-rule="${codes[0]}" data-ap-kind="clear">
          <span class="ap-rule-icon">${ICON.check(16)}</span><div class="ap-rule-body"><p class="ap-rule-t"><span class="sr-only">All clear: </span>${t}</p><p class="ap-rule-w">${what || `${n} of ${n}`}</p></div></li>`).join('')}</ul>` : '';
      }).join('');
    }

    const LEVEL = { fix: ['error', () => ICON.x(13)], ready: ['ok', () => ICON.check(13)], started: ['none', () => ''] };

    function html(j) {
      const { card } = j.verdict, [level, icon] = LEVEL[card.state] || [];
      const list = [...j.red.map((f) => [f, 'red']), ...j.marked.map((f) => [f, 'marked']), ...j.notes.map((f) => [f, 'note'])];
      rows = new Map(list.map(([f]) => [f.key, f]));
      return `<section class="ap-card" data-ap-rules aria-labelledby="ap-h-rules">
        <div class="ap-side-head"><h2 id="ap-h-rules" class="ap-label" tabindex="-1" data-ap-rules-title>KDP’s A+ rules</h2>${level ? `<span class="ap-chip" data-level="${level}" data-ap-verdict>${icon()} ${esc(card.text)}</span>` : ''}</div>
        ${level ? `${list.length ? `<ul class="ap-rules" data-ap-found>${list.map(([f, kind]) => rowHtml(f, kind)).join('')}</ul>` : ''}${clearHtml(j.found)}<p class="hint">${READS}</p><p class="hint">${NOTES}</p>` : `<p class="hint">${EMPTY}</p>`}</section>`;
    }

    function click(t) {
      const key = t.dataset.apGo || t.dataset.apMark || t.dataset.apUnmark, f = key && rows.get(key);
      if (!f) return false;
      full = null;
      if (t.dataset.apGo) o.go(f);
      else if (t.dataset.apMark) {
        if (o.mark(f)) o.focus(`[data-ap-unmark="${CSS.escape(key)}"]`);
        else { full = key; o.focus(`[data-ap-mark="${CSS.escape(key)}"]`); o.say(fullWords()); }
      } else { o.undo(f); o.focus(`[data-ap-mark="${CSS.escape(key)}"]`); }
      return true;
    }

    return { html, click, forget() { full = null; } };
  }

  A.rulesCard = { keysOf, placeOf, make };
})(globalThis);
