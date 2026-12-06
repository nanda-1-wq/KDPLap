/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: "Suggest a cover" recipes (E20 Part 2, plan §3 and §4)
   /js/cover/suggest.js   (pure, no DOM; tested by tests/cover-suggest.test.js)

   The AI returns recipes, never words: { layout, palette, font, break, picture } (generate stage
   cover_suggest; the server already dropped every idea outside the lists below). Our code builds each
   cover with the ready layout and palette code, so the cover's words are always the book's own.

   FONT_GROUPS / FONTS / CONDENSED / BREAK_LAYOUTS / PHOTO_LAYOUTS / MAX_BREAK equal generate's
   SUGGEST lists (tests/limits-parity.test.js); each font is in js/cover/font-catalog.js
   (tests/cover-fonts.test.js).

   kdpCover.suggest.build(idea, book, fmt, startId, blurbText) → { fmt, bg, layers, nextId, layout } or null
       layouts.build(layout, …, { split: break }) → palettes.swap → the title's font (weight snapped to a
       file) → fitTitle. null for a recipe outside the lists, or one fitTitle cannot fit (F3).
   kdpCover.suggest.fitTitle(layers, fmt, opt) → layers (copies) or null
       From the layout's size down by 0.5 pt, not under 60% of it (nor 7 pt): the first size where no title
       word (and no rest line word) is wider than its box, and the title, the rest line and the subtitle, each
       moved down as layouts' addRest does, end above the next text layer of the front (or the front's
       0.375 in layout margin). None: null (F3). opt.subY: the subtitle's own place in the layout (build reads
       it from the layout with no title words, because Stack and Bold already moved it under their default title);
       default, where it is now.
   kdpCover.suggest.keep(ideas, book, fmt, startId, blurbText) → { kept: [{ idea, cover }], dropped, note }
       Builds each idea; drops a null and a title contrast under 4.5 : 1 (checks.titleContrast; a photo
       has no ratio and stays). note = leftOut(dropped).
   kdpCover.suggest.leftOut(n) → '' or "N idea(s) … left out because … hard to read."
   kdpCover.suggest.confirmText(layers) → the Use this confirm line, or null when no own picture
       (an image layer with an asset) and no spine text would leave the cover (Q6)
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});

  // generate lib/limits.ts SUGGEST (plan §3): one line per group in the prompt, in this order.
  const FONT_GROUPS = [
    ['Serif', ['Source Serif 4', 'EB Garamond', 'Lora', 'Playfair Display', 'Merriweather', 'Libre Baskerville', 'Crimson Pro', 'DM Serif Display']],
    ['Slab', ['Roboto Slab', 'Zilla Slab']],
    ['Sans', ['IBM Plex Sans', 'Inter', 'Montserrat', 'Poppins', 'Work Sans', 'Libre Franklin']],
    ['Condensed', ['Bebas Neue', 'Anton', 'Oswald', 'Barlow Condensed']]
  ];
  const FONTS = FONT_GROUPS.flatMap(([, f]) => f);
  const CONDENSED = FONT_GROUPS[3][1];            // F2: the only fonts stack and bold take
  const BREAK_LAYOUTS = ['stack', 'bold'];
  const PHOTO_LAYOUTS = ['picfull', 'picband', 'arch'];
  const MAX_BREAK = 4;
  const MIN_RATIO = 4.5;                          // C12's line (Q8)
  const FIT = { step: 0.5, least: 0.6 };          // F3: 0.5 pt steps, not under 60% of the layout's size
  const MARGIN = 17.5;                            // the 0.375 in layout margin inside the safe line (checks.js M, C8)

  const one = (L, src) => L.find((l) => l.src === src && !l.hidden && !l.noExport);

  /** The pieces a line can break between without cutting a word (textlayout breakPara: spaces, a hyphen between letters). */
  const pieces = (l) => (l.caps ? String(l.text).toUpperCase() : String(l.text)).split(/\s+/).filter(Boolean).flatMap((w) => w.split(/(?<=[^\s-]-)(?=\p{L})/u));
  const fitsBox = (l) => pieces(l).every((p) => C.textlayout.runW(l, p) <= l.w + 1e-9);

  function fitTitle(layers, fmt, opt) {
    const TL = C.textlayout, g = C.geo.geo(fmt), R0 = C.layouts.REST;
    const L = layers.map((l) => Object.assign({}, l));
    const t = one(L, 'title');
    if (!t) return L;
    const rest = one(L, 'titlerest'), sub = one(L, 'subtitle');
    const subY = sub ? (opt && Number.isFinite(opt.subY) ? opt.subY : sub.y) : 0;
    const movers = [t, rest, sub].filter(Boolean);
    const front = (l) => l.x + l.w / 2 > g.foldR;
    // the next text layer that stays where the layout put it (the pen name on every ready layout), else the margin
    const floor = L.filter((l) => l.type === 'text' && !l.hidden && !l.noExport && !movers.includes(l) && front(l) && l.y > t.y)
      .reduce((y, l) => Math.min(y, l.y), g.liveFront.y1 - MARGIN);
    /** addRest's places for this title size; the bottom of the last one. */
    const place = () => {
      let y = t.y + TL.height(t);
      if (rest) { rest.y = y + R0.gap; y = rest.y + TL.height(rest); }
      if (sub) { sub.y = Math.max(subY, y + R0.subGap); y = sub.y + TL.height(sub); }
      return y;
    };
    const s0 = t.size, least = Math.max(TL.MIN_PT, s0 * FIT.least);
    for (let k = 0; s0 - k * FIT.step >= least - 1e-9; k++) {
      t.size = s0 - k * FIT.step;
      if (fitsBox(t) && (!rest || fitsBox(rest)) && place() <= floor + 1e-9) return L;
    }
    return null;
  }

  function build(idea, book, fmt, startId, blurbText) {
    const x = idea || {}, key = x.layout;
    if (key === 'blank' || !C.layouts.KEYS.includes(key) || !FONTS.includes(x.font)) return null;
    const pal = C.palettes.PALETTES.find((p) => p[0] === x.palette);
    if (!pal) return null;
    let opt;
    if (BREAK_LAYOUTS.includes(key)) {
      if (!Number.isInteger(x.break) || x.break < 1 || x.break > MAX_BREAK) return null;
      opt = { split: x.break };
    }
    const b = C.layouts.build(key, book, fmt, startId, blurbText, opt);
    const s = C.palettes.swap(b.layers, b.bg, pal[1]);
    const t = one(s.layers, 'title');
    if (t) { t.font = x.font; t.weight = C.fonts.snap(x.font, t.weight); }
    const home = one(C.layouts.build(key, Object.assign({}, book, { title: '' }), fmt, startId, blurbText).layers, 'subtitle');
    const layers = fitTitle(s.layers, fmt, { subY: home ? home.y : undefined });
    return layers ? { fmt, bg: s.bg, layers, nextId: b.nextId, layout: key } : null;
  }

  const leftOut = (n) => (!n ? '' : n === 1 ? '1 idea was left out because its title was hard to read.' : n + ' ideas were left out because their titles were hard to read.');

  function keep(ideas, book, fmt, startId, blurbText) {
    const kept = [];
    let dropped = 0;
    for (const idea of ideas || []) {
      const cover = build(idea, book, fmt, startId, blurbText);
      const c = cover && C.checks.titleContrast(cover);
      if (!cover || (c && c.ratio != null && c.ratio < MIN_RATIO)) { dropped++; continue; }
      kept.push({ idea, cover });
    }
    return { kept, dropped, note: leftOut(dropped) };
  }

  function confirmText(layers) {
    const n = (layers || []).filter((l) => l.type === 'image' && l.asset != null).length;
    const spine = (layers || []).some((l) => l.src === 'spine');
    if (!n && !spine) return null;
    if (!n) return 'The spine text leaves the cover. Undo brings it back.';
    const pics = n === 1 ? 'Your own picture' : 'Your ' + n + ' own pictures';
    if (spine) return pics + ' and the spine text leave the cover. Undo brings them back.';
    return n === 1 ? pics + ' leaves the cover. Undo brings it back.' : pics + ' leave the cover. Undo brings them back.';
  }

  C.suggest = { FONT_GROUPS, FONTS, CONDENSED, BREAK_LAYOUTS, PHOTO_LAYOUTS, MAX_BREAK, MIN_RATIO, FIT, build, fitTitle, keep, leftOut, confirmText };
})(globalThis);
