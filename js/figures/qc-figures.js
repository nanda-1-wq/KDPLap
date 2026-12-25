/* ═══════════════════════════════════════════════════
   NicheInk · 07 Quality Control: what is wrong with a figure (v4 Create image, Part 7; design 100c S12)
   /js/figures/qc-figures.js   (pure, no DOM; used by js/qc-rules.js and js/write-qc.js; needs js/shared/figures.js,
                                js/shared/figure-numbers.js, js/figures/card-rules.js, js/figures/layout.js and
                                js/text-checks.js; tested by tests/qc-figures.test.js)

   One row for each figure and each problem. A row names the figure as it prints ("Figure 2.3"), the first place,
   and how many more there are. Every row is a warning.

     rule                 group             Mark as OK
     figure_no_source     2 Sources         yes   the check of the card, kdpFigureNumbers.unsourced: the section's
                                                  text without its figures, and 02 Research
     figure_empty_label   1 Complete        no    a label, a cell, a "when" or a value with no words. The first cell
                                                  of a comparison's header may be empty. Unit, icon, caption: may be too
     figure_alt           1 Complete        no
     figure_unreadable    1 Complete        no    we cannot read it, or the layout cannot draw it. "Too tall" is none
     figure_label_long    1 Complete        yes   over kdpFigures.labelWarn(type): the card's own number. This limit
                                                  and the next are ours, not KDP's, so they are not in group 7
     figure_many          1 Complete        yes   one row for the section, at its sixth figure
     emoji, missing_char  7 KDP rules       yes   the old rules, on labels, values and the caption: they print
     missing_char         7 KDP rules       yes   the alt text: only characters that no reader can say (private use,
                                                  U+FFFD). It never prints, and readers say emoji and every script

   THE KEY of a row is "<section id>|fig:<hash of the token>", with the numbers or characters behind it where the
   problem is not in the figure alone. So a mark holds until the figure changes, and its number is not in the key.
   Two equal figures of a section share a key, as two equal sentences do. The token itself is never in a row.

   kdpFigureQc
     rows(section, o) → [{ g, rule, key, message, start, end }]   start and end are the token's
        section: { id, content }. o: { chapter, first, research, style, font, has, tools }
          chapter: its number, or null · first: the number of its first figure · research(): the keys of 02 Research
          has(cp): the font of the 08 style has it · tools: { EMOJI, SKIP_CHAR, shown, code, hash } of qc-rules.js
     refOf(item)   → { hash } or { nth }, what an item of a saved run points at, or null: not a figure's
     pick(md, ref, near) → the index of that figure in md: the same content, the nearest to `near`; -1 when it is gone
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const F = () => root.kdpFigures;
  const R = () => root.kdpFigureCardRules;
  const NOT_SAID = /[\p{Co}\uFFFD]/u;
  const FIG_KEY = /\|fig:([0-9a-f]{16})(?:\||$)/, MANY_KEY = /\|many:\d+$/;

  const inWords = (name) => (name === 'Caption' || name === 'Alt text' || name === 'Unit' ? `the ${name.toLowerCase()}` : name);
  const more = (n) => (n > 0 ? `, and ${n} more` : '');

  /* ── Can it be drawn ── */

  // Very thin letters: this asks whether the drawing works at all, not whether the words fit (the card and 08 do that).
  const THIN = { advance: () => 0.05 }, NO_ICON = () => ({ paths: [] });
  function draws(figure) {
    if (!root.kdpFigureLayout || !root.kdpFormatRules) return true;
    try {
      return !!root.kdpFigureLayout.layout(figure, { mode: 'print', ...root.kdpFigureLayout.page('6x9'), fonts: { regular: THIN, bold: THIN }, icon: NO_ICON });
    } catch (err) { return false; }
  }

  /* ── The rows ── */

  const MUST = new Set(['label', 'when', 'value']);
  const isCorner = (figure, f) => figure.type === 'comparison' && f.path[1] === 0 && f.path[2] === 0;

  function ofFigure(id, f, ownKeys, o) {
    const { shown, code, hash, EMOJI, SKIP_CHAR } = o.tools;
    const out = [], key = `${id}|fig:${hash(f.token)}`, name = f.label, figure = f.figure;
    const row = (g, rule, message, tail = '') => out.push({ g, rule, key: key + tail, message, start: f.start, end: f.end });
    if (!figure || !draws(figure)) {
      row(1, 'figure_unreadable', `${name} can't be shown, so it does not print. Remove it, and make it again.`);
      return out;
    }
    const fields = R().fields(figure).filter((x) => x.kind !== 'icon' && typeof x.value === 'string');
    const places = fields.filter((x) => x.path[0] === 'items'), printed = fields.filter((x) => x.kind !== 'alt');

    const empty = places.filter((x) => MUST.has(x.kind) && !x.value.trim() && !isCorner(figure, x));
    if (empty.length) row(1, 'figure_empty_label', `${name}: ${empty[0].name} is empty${more(empty.length - 1)}. Fill ${empty.length > 1 ? 'them' : 'it'} in.`);
    if (!figure.alt.trim()) row(1, 'figure_alt', `${name} has no alt text. Write what it shows. It is read aloud on Kindle.`);

    let none = root.kdpFigureNumbers.unsourced(figure, [ownKeys()]);
    if (none.length) none = root.kdpFigureNumbers.unsourced(figure, [ownKeys(), o.research()]);
    if (none.length) {
      row(2, 'figure_no_source', `${name}: no source for "${shown(none[0].text)}" in ${inWords(R().nameOf(figure, none[0].place))}${more(none.length - 1)}. Add a source in 02 Research, or change the number.`,
        `|${hash(JSON.stringify(none.map((x) => [x.place, x.text])))}`);
    }

    const most = F().labelWarn(figure.type), long = places.filter((x) => x.kind === 'label' && R().size(x.value) > most);
    if (long.length) row(1, 'figure_label_long', `${name}: ${long[0].name} is over ${most} characters${more(long.length - 1)}. Make ${long.length > 1 ? 'them' : 'it'} shorter.`);

    const emoji = printed.flatMap((x) => [...x.value.matchAll(EMOJI)].map(() => x));
    if (emoji.length) row(7, 'emoji', `${name}: an emoji in ${inWords(emoji[0].name)}${more(emoji.length - 1)}. ${emoji.length > 1 ? 'They print as empty boxes' : 'It prints as an empty box'}. Use words.`);

    const lost = printed.flatMap((x) => [...new Set(x.value.replace(EMOJI, ' ').match(/[^\x00-\x7F]/gu) || [])]
      .filter((ch) => !SKIP_CHAR.test(ch) && !o.has(ch.codePointAt(0))).map((ch) => ({ ch, x })));
    // The 08 style is in the key: with another font the same figure is another problem.
    if (lost.length) {
      row(7, 'missing_char', `${name}: "${lost[0].ch}" (${code(lost[0].ch.codePointAt(0))}) in ${inWords(lost[0].x.name)}${more(lost.length - 1)}. Not in ${o.font}, the font of your 08 style, so ${lost.length > 1 ? 'they print as empty boxes' : 'it prints as an empty box'}.`, `|${o.style}`);
    }
    const dumb = figure.alt.match(NOT_SAID);
    if (dumb) row(7, 'missing_char', `${name}: the alt text has a character that cannot be read aloud (${code(dumb[0].codePointAt(0))}). Type it again.`, '|alt');
    return out;
  }

  function rows(section, o) {
    const list = F().numbered(section.content, o.chapter, o.first);
    if (!list.length) return [];
    let own = null;
    const ownKeys = () => own || (own = root.kdpFigureNumbers.known(root.kdpTextChecks.stripLabels(F().drop(section.content))));
    const out = list.flatMap((f) => ofFigure(section.id, f, ownKeys, o));
    const most = F().CAPS.perSection, sixth = list[most];
    if (sixth) {
      out.push({ g: 1, rule: 'figure_many', key: `${section.id}|many:${list.length}`, start: sixth.start, end: sixth.end,
        message: `This section has ${list.length} figures. Keep ${most} or fewer: move one to another section, or remove one.` });
    }
    return out;
  }

  /* ── Open in 06 ── */

  function refOf(item) {
    const key = item && typeof item.key === 'string' ? item.key : '';
    if (item && item.rule === 'figure_many' && MANY_KEY.test(key)) return { nth: F().CAPS.perSection };
    const m = key.match(FIG_KEY);
    return m ? { hash: m[1] } : null;
  }

  function pick(md, ref, near) {
    const list = F().find(md);
    if (ref.nth != null) return ref.nth < list.length ? ref.nth : -1;
    let best = -1;
    list.forEach((f, i) => {
      if (root.kdpSectionCheckKey.hash(f.token) !== ref.hash) return;
      if (best < 0 || Math.abs(f.start - near) < Math.abs(list[best].start - near)) best = i;
    });
    return best;
  }

  root.kdpFigureQc = Object.freeze({ rows, refOf, pick });
})(globalThis);
