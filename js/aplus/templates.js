/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: the 5 story pictures (v3 stage 3, Part 4)
   /js/aplus/templates.js   (pure, no DOM; tested by tests/aplus-templates.test.js)

   Plan section 4. Each picture is a 970 x 600 header picture made of 09 layers, built only from the book:
     01 promise   dark   headline + line + the cover standing    book: the title, the reader promise
     02 method    light  heading + up to 3 icon cards            book: the approach (first sentence), selling points 1 to 3
     03 benefits  dark   heading + up to 4 icon tiles            book: selling points 4 to 7, 2 at least (never the focus tags)
     04 inside    light  heading + up to 4 chapter cards         book: the chapter titles
     05 change    dark   heading + line + book, tablet, phone    book: the reader promise
   The AI words (stage aplus_words, Part 3) take the place of the book's words when given; a chapter title always
   comes from the outline. Fewer facts, fewer cards; an empty text or card is never drawn; nothing is made up:
   no label, no number, no sample word. A picture needs its book facts: the AI words alone are not enough.
   Colors come from the cover (no cover: 09's Charcoal palette); text is 4.5 : 1 or more on what is under it.
   A text shrinks to 28 px at most, wraps, then is cut at a whole word with "…" and an amber note.

   kdpAplus.templates
     BOARD                                → { w: 970, h: 600 }
     page(facts, words, { ids })         → { modules, notes, missing: [{ role, why }] }
     make(role, facts, words, { ids, size })   → { pic, notes } | { pic: null, why: 'facts' }
                                           role: one of the 5, or a choice of Change picture (Part 7, design 99e):
                                           author       dark   the pen name and the bio as written, in the middle
                                           cover_flat, cover_standing   light   the live cover
                                           size (default BOARD): the module's picture size, for the last three only
     key(role, facts)                    → 16 hex: the facts the template reads, the cover's colors and fonts;
                                           author: the pen name and the bio only; the covers: always the same
     look(cover)                         → the colors and fonts of the pictures
     fit({ text, font, weight, w, maxH, start })   → { text, px, size, lines, h, cut } | null
     contrasts(pic)                      → { layerId: ratio } of each text on the card or background under it
                                           (no ratio for a text on a picture)
   facts: { title, subtitle, pen, bio, promise, approach, points: [], tags: [], chapters: [{ n, title }], cover }
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = root.kdpCover;
  const A = (root.kdpAplus = root.kdpAplus || {});
  const M = A.model;
  const P = C.palettes;

  const BOARD = M.SIZES.image_header;
  const PAD = 60;
  const MIN_PX = 28;
  const WHITE = '#FFFFFF', BLACK = '#000000', INK = '#1C1C1A';
  const CHARCOAL = P.PALETTES.find((p) => p[0] === 'Charcoal')[1];
  /** The fixed headings of design 99 for 03 and 04 when the AI gives none: labels, the same for every book. */
  const LABELS = Object.freeze({ benefits: 'What This Book Helps You Do', inside: 'What’s Inside the Book' });
  const ICONS = { method: ['compass', 'bulb', 'flag'], benefits: ['circle-check', 'heart', 'sun', 'key'], inside: ['book', 'book', 'book', 'book'] };

  const s = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
  const list = (v) => (Array.isArray(v) ? v.map(s).filter(Boolean) : []);
  const pt = (px) => Math.round(px * 72 / 70 * 100) / 100;

  /** The facts a template may read, cleaned: empty strings are no facts. */
  function clean(f) {
    const x = f || {};
    const chapters = (Array.isArray(x.chapters) ? x.chapters : [])
      .map((c) => ({ n: c && Number.isInteger(c.n) ? c.n : null, title: s(c && c.title) })).filter((c) => c.n !== null && c.title);
    return { title: s(x.title), pen: s(x.pen), bio: s(x.bio), promise: s(x.promise), approach: s(x.approach), points: list(x.points), tags: list(x.tags), chapters,
      cover: x.cover && typeof x.cover === 'object' && Array.isArray(x.cover.layers) ? x.cover : null };
  }
  const firstSentence = (t) => { const m = /^.*?[.!?](?=\s|$)/.exec(t); return m ? m[0] : t; };

  // ── colors ──
  const mix = (a, b, t) => { const x = P.hexToRgb(a), y = P.hexToRgb(b); return P.rgbToHex(...x.map((v, i) => v + (y[i] - v) * t)); };
  const best = (under) => (P.contrast(WHITE, under) >= P.contrast(BLACK, under) ? WHITE : BLACK);
  /** The first ink that reaches 4.5 : 1 on under; else white or black, the better one (always 4.58 or more). */
  const inkOn = (under, ...tries) => tries.find((c) => c && P.contrast(c, under) >= 4.5) || best(under);
  const HEXRE = /^#[0-9A-F]{6}$/;

  /** The cover's colors and fonts, as the pictures use them. */
  function look(cover) {
    const cols = [];
    const add = (c) => { const u = typeof c === 'string' ? c.toUpperCase() : ''; if (HEXRE.test(u) && !cols.includes(u)) cols.push(u); };
    if (cover) {
      add(cover.bg);
      for (const l of cover.layers || []) {
        if (l.hidden || l.noExport) continue;
        if (l.type === 'text') add(l.color);
        if (l.type === 'shape' && l.fillMode !== 'none') { add(l.fill); if (l.fillMode === 'grad') add(l.fill2); }
      }
    } else CHARCOAL.forEach(add);
    const byLum = cols.slice().sort((a, b) => P.lum(a) - P.lum(b));
    let dark = byLum[0] || CHARCOAL[0];
    for (let i = 0; i < 30 && P.contrast(WHITE, dark) < 4.5; i++) dark = mix(dark, BLACK, 0.1);   // a dark board takes light text
    let light = byLum.slice().reverse().find((c) => c !== WHITE && P.lum(c) >= 0.6) || mix(dark, WHITE, 0.92);
    for (let i = 0; i < 30 && P.contrast(INK, light) < 4.5; i++) light = mix(light, WHITE, 0.15);
    const sat = (c) => P.hexToHsv(c).sat * P.hexToHsv(c).val;
    // the most colorful cover color; a cover of grays and one dark color gives its dark color
    const accent = cols.filter((c) => c !== dark && c !== light && sat(c) >= 0.15).sort((a, b) => sat(b) - sat(a))[0] || dark;
    const card = mix(light, WHITE, 0.6), tile = mix(dark, WHITE, 0.1);
    const onDark = inkOn(dark, light, WHITE), onLight = inkOn(light, dark, INK);
    const font = (src, d, w) => { const l = cover && (cover.layers || []).find((x) => x.type === 'text' && x.src === src); return { font: (l && l.font) || d, weight: (l && l.weight) || w }; };
    return { colors: cols, dark, light, accent, card, tile, onDark, onLight, onCard: inkOn(card, dark, INK), onTile: inkOn(tile, onDark, light, WHITE),
      iconOnCard: P.contrast(accent, card) >= 3 ? accent : inkOn(card, dark, INK), iconOnTile: P.contrast(accent, tile) >= 3 ? accent : inkOn(tile, light, WHITE),
      title: font('title', 'Source Serif 4', 700), body: font('subtitle', 'IBM Plex Sans', 400) };
  }

  // ── text ──
  const TL = () => C.textlayout;
  function probe(text, o, px) {
    const l = { text, font: o.font, weight: o.weight, size: pt(px), w: o.w, ls: 0, caps: false };
    const ls = TL().lines(l);
    // a word never breaks between letters: every word must fit the width
    const whole = text.split(' ').every((wd) => TL().runW(l, wd) <= o.w + 1e-9);
    return { ok: whole && ls.length * TL().lineH(l) <= o.maxH + 1e-9, lines: ls.length, h: ls.length * TL().lineH(l) };
  }
  /** The largest whole px from start down to 28 that fits; at 28, the longest whole-word start with "…". */
  function fit(o) {
    const text = s(o.text);
    if (!text) return null;
    const start = Math.max(MIN_PX, Math.round(o.start));
    for (let px = start; px >= MIN_PX; px--) {
      const r = probe(text, o, px);
      if (r.ok) return { text, px, size: px === MIN_PX ? M.MIN_PT : pt(px), lines: r.lines, h: r.h, cut: false };
    }
    const at = [];
    for (let i = text.indexOf(' '); i > 0; i = text.indexOf(' ', i + 1)) at.push(i);
    for (let k = at.length - 1; k >= 0; k--) {
      const shown = text.slice(0, at[k]).replace(/[\s,;:\-–—]+$/u, '') + '…';
      const r = shown.length > 1 && probe(shown, o, MIN_PX);
      if (r && r.ok) return { text: shown, px: MIN_PX, size: M.MIN_PT, lines: r.lines, h: r.h, cut: true };
    }
    return null;   // not one word fits: the text is left out (never broken inside a word)
  }

  // ── a picture under construction ──
  function board(role, bg) {
    let n = 0;
    const layers = [], notes = [], cardsOut = [];
    const id = () => ++n;
    const text = (t, o) => {
      const r = fit({ text: t, font: o.font, weight: o.weight, w: o.w, maxH: o.maxH, start: o.start });
      if (!r) return null;
      const l = C.model.normalizeLayer({ id: id(), type: 'text', text: r.text, font: o.font, weight: o.weight, size: r.size, color: o.color,
        align: o.align || 'left', x: o.x, y: o.y, w: o.w });
      layers.push(l);
      if (r.cut) notes.push({ level: 'amber', code: 'text_cut', role, layer: l.id, text: s(t), shown: r.text });
      return { l, h: r.h };
    };
    const shape = (o) => { const l = C.model.normalizeLayer(Object.assign({ id: id(), type: 'shape', fillMode: 'solid' }, o)); layers.push(l); return l; };
    const icon = (name, o) => {
      const row = C.iconSet.rows.find((r) => r[0] === name);
      if (!row) return null;
      return shape(Object.assign({ kind: 'icon', icon: name, paths: row[3].slice(), name }, o));
    };
    return { bg, layers, notes, cards: cardsOut, id, text, shape, icon };
  }

  /** Lay out a headline (title font) and a line (body font) in a column, from y down. Returns the bottom of the
      last text drawn, or null when none was. */
  function heads(b, L, ink, items, x, y, w, align) {
    let at = y, last = null;
    for (const it of items) {
      if (!it.text) continue;
      const r = b.text(it.text, { font: it.titleFont ? L.title.font : L.body.font, weight: it.titleFont ? L.title.weight : (it.weight || L.body.weight),
        w, maxH: it.maxH, start: it.start, color: ink, align, x, y: at });
      if (r) { last = r.l.y + r.h; at = last + (it.gap || 18); }
    }
    return last;
  }
  /** Where the cards start: under the heading, or at the top when there is none. */
  const below = (bottom) => (bottom == null ? 48 : bottom + 26);

  /** Cards in a row (or a 2 x 2 grid): each with an icon and one or two texts; a card with no text is not drawn. */
  function cardRow(b, L, o) {
    const n = o.cards.length;
    if (!n) return;
    const cols = o.grid && n > 2 ? 2 : n, rows = Math.ceil(n / cols), gap = o.gap;
    const w = o.grid ? (BOARD.w - 2 * PAD - gap) / 2 : (BOARD.w - 2 * PAD - (n - 1) * gap) / Math.max(n, o.slots);
    const h = (o.bottom - o.top - (rows - 1) * gap) / rows;
    const x0 = PAD;   // under the heading, which starts at the left; a full row fills the width anyway
    const bold = o.cards.some((c) => c.line);   // the titles of one row share one weight
    const placed = [];
    // every card has the same box: the same text width and room
    const pad = 22, iconS = o.grid ? 44 : 52;
    const tw = o.grid ? w - 2 * pad - iconS - 18 : w - 2 * pad, top = o.grid ? pad : pad + iconS + 18, room = h - pad - top;
    // the title takes what it needs, keeping two lines at 28 px for the line under it; the line has the rest
    const two28 = 2 * MIN_PX * C.textlayout.LINE + 8;
    const titleFace = { font: L.body.font, weight: bold ? 600 : L.body.weight, w: tw };
    const lineFace = { font: L.body.font, weight: L.body.weight, w: tw };
    const titles = o.cards.map((c) => ({ ...titleFace, text: c.title, maxH: c.line ? Math.max(room * 0.4, room - two28) : room }));
    // one size for all the titles, then one for all the lines: the largest at which every card fits
    const titlePx = sharedPx(titles, bold ? 32 : 30);
    const lines = o.cards.map((c, i) => {
      const t = fit({ ...titles[i], start: titlePx });
      return { ...lineFace, text: c.line, maxH: room - (t ? t.h + 8 : 0) };
    });
    const linePx = sharedPx(lines, 28);
    o.cards.forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols), x = x0 + col * (w + gap), y = o.top + row * (h + gap);
      const card = b.shape({ kind: 'rounded', radius: 16, x, y, w, h, fill: o.fill, name: 'card' });
      const at = b.layers.length;
      const tx = o.grid ? x + pad + iconS + 18 : x + pad, ty = y + top;
      const t = b.text(c.title, { ...titles[i], start: titlePx, color: o.ink, x: tx, y: ty });
      const used = t ? t.h + 8 : 0;
      if (c.line) b.text(c.line, { ...lines[i], start: linePx, color: o.ink, x: tx, y: ty + used });
      if (b.layers.length === at) { b.layers.pop(); return; }   // nothing fitted: no empty card
      const inner = bottomOf(b.layers.slice(at)) + pad - y;
      b.icon(o.icons[i % o.icons.length], { x: x + pad, y: y + pad, w: iconS, h: iconS, fill: o.iconFill });
      b.cards.push(card);
      placed.push({ card, row, inner, layers: b.layers.slice(at - 1) });
    });
    // each row is as tall as its fullest card (never taller than the room), and the rows close up
    let y = o.top;
    for (let r = 0; r < rows; r++) {
      const mine = placed.filter((p) => p.row === r);
      if (!mine.length) continue;
      const rh = Math.round(Math.min(h, Math.max(o.grid ? 110 : 200, ...mine.map((p) => p.inner))) * 100) / 100;
      const dy = y - (o.top + r * (h + gap));
      for (const p of mine) {
        for (const l of p.layers) l.y = Math.round((l.y + dy) * 100) / 100;
        p.card.h = rh;
      }
      y += rh + gap;
    }
  }
  /** The largest whole px from start down to 28 at which every text of the list fits its box; 28 when none
      does (then the cut rule of fit applies to the texts that still do not fit). An empty text has no say. */
  function sharedPx(list, start) {
    const items = list.filter((o) => s(o.text));
    for (let px = Math.max(MIN_PX, Math.round(start)); px > MIN_PX; px--) {
      if (items.every((o) => probe(s(o.text), o, px).ok)) return px;
    }
    return MIN_PX;
  }
  /** The lowest edge of some layers (a text's height from its lines). */
  const bottomOf = (layers) => Math.max(...layers.map((l) => l.y + (l.type === 'text' ? C.textlayout.height(l) : l.h)));

  // ── what each template shows ──
  const W = (words, role) => (words && words[role] && typeof words[role] === 'object' ? words[role] : null);
  const SPEC = {
    promise: {
      has: (f) => !!f.title,
      draw(b, f, w, L) {
        b.bg = L.dark;
        const cover = !!f.cover, tw = cover ? 500 : BOARD.w - 2 * PAD;
        // headline and line, then the column is centered on the board
        const at = b.layers.length;
        const bottom = heads(b, L, L.onDark, [{ text: s(w && w.headline) || f.title, titleFont: true, start: 56, maxH: 260, gap: 24 },
          { text: s(w && w.line) || f.promise, start: 30, maxH: 180 }], PAD, 0, tw, 'left');
        if (bottom == null) return false;
        center(b.layers.slice(at), bottom);
        if (cover) b.layers.push(M.marker(b.id(), 'standing', { x: 600, y: 50, w: 320, h: 500 }));
      },
    },
    method: {
      has: (f) => !!(f.approach || f.points.length),
      draw(b, f, w, L) {
        b.bg = L.light;
        const ai = w ? (w.items || []).filter((c) => c && s(c.title)).slice(0, 3).map((c) => ({ title: s(c.title), line: s(c.line) })) : [];
        const cards = ai.length ? ai : f.points.slice(0, 3).map((t) => ({ title: t, line: '' }));
        const top = heads(b, L, L.onLight, [{ text: s(w && w.headline) || firstSentence(f.approach), titleFont: true, start: 44, maxH: 112, gap: 10 },
          { text: s(w && w.line), start: 28, maxH: 66 }], PAD, 44, BOARD.w - 2 * PAD, 'left');
        cardRow(b, L, { cards, top: below(top), bottom: BOARD.h - 48, gap: 30, slots: 3, fill: L.card, ink: L.onCard, icons: ICONS.method, iconFill: L.iconOnCard });
        center(b.layers, bottomOf(b.layers));
      },
    },
    benefits: {
      has: (f) => f.points.length > 0,
      // the selling points 02 does not use, never the focus tags (STOP 4 review, item 4)
      book: (f) => f.points.slice(3, 7),
      draw(b, f, w, L) {
        b.bg = L.dark;
        const ai = w ? (w.items || []).filter((c) => c && s(c.title)).slice(0, 4).map((c) => ({ title: s(c.title), line: s(c.line) })) : [];
        const cards = ai.length ? ai : SPEC.benefits.book(f).map((t) => ({ title: t, line: '' }));
        if (!ai.length && cards.length < 2) return false;   // fewer than 2 left: no 03
        const top = heads(b, L, L.onDark, [{ text: s(w && w.headline) || LABELS.benefits, titleFont: true, start: 44, maxH: 112, gap: 10 },
          { text: s(w && w.line), start: 28, maxH: 66 }], PAD, 44, BOARD.w - 2 * PAD, 'left');
        cardRow(b, L, { cards, top: below(top), bottom: BOARD.h - 48, gap: 24, slots: 4, fill: L.tile, ink: L.onTile, icons: ICONS.benefits, iconFill: L.iconOnTile });
        center(b.layers, bottomOf(b.layers));
      },
    },
    inside: {
      has: (f) => f.chapters.length > 0,
      draw(b, f, w, L) {
        b.bg = L.light;
        const byN = new Map(f.chapters.map((c) => [c.n, c.title]));
        const ai = w ? (w.items || []).filter((it) => it && byN.has(it.chapter)).slice(0, 4).map((it) => ({ title: byN.get(it.chapter), line: s(it.line) })) : [];
        const cards = ai.length ? ai : f.chapters.slice(0, 4).map((c) => ({ title: c.title, line: '' }));
        const top = heads(b, L, L.onLight, [{ text: s(w && w.headline) || LABELS.inside, titleFont: true, start: 44, maxH: 112, gap: 10 },
          { text: s(w && w.line), start: 28, maxH: 66 }], PAD, 44, BOARD.w - 2 * PAD, 'left');
        cardRow(b, L, { cards, top: below(top), bottom: BOARD.h - 48, gap: 24, slots: 2, grid: true, fill: L.card, ink: L.onCard, icons: ICONS.inside, iconFill: L.iconOnCard });
        center(b.layers, bottomOf(b.layers));
      },
    },
    change: {
      has: (f) => !!f.promise,
      draw(b, f, w, L) {
        b.bg = L.dark;
        const cover = !!f.cover, at = b.layers.length;
        const bottom = heads(b, L, L.onDark, [{ text: s(w && w.headline) || f.promise, titleFont: true, start: 48, maxH: cover ? 130 : 300, gap: 12 },
          { text: s(w && w.line), start: 30, maxH: cover ? 76 : 160 }], PAD, 40, BOARD.w - 2 * PAD, 'center');
        if (bottom == null) return false;
        if (cover) b.layers.push(M.marker(b.id(), 'devices', { x: 160, y: bottom + 24, w: 650, h: BOARD.h - 30 - bottom - 24 }));
        else center(b.layers.slice(at), bottom);
      },
    },
    // Part 7: the choices of Change picture that are made of layers. page() never makes them.
    author: {
      has: (f) => !!(f.pen && f.bio),
      draw(b, f, w, L, sz) {
        b.bg = L.dark;
        const bottom = heads(b, L, L.onDark, [{ text: f.pen, titleFont: true, start: 48, maxH: 120, gap: 22 },
          { text: f.bio, start: 32, maxH: sz.h - 2 * PAD - 142 }], PAD, 0, sz.w - 2 * PAD, 'center');
        if (bottom == null) return false;
        center(b.layers, bottom, sz.h);
      },
    },
    cover_flat: { has: (f) => !!f.cover, wordless: true, draw: (b, f, w, L, sz) => { coverOn(b, L, 'flat', sz); } },
    cover_standing: { has: (f) => !!f.cover, wordless: true, draw: (b, f, w, L, sz) => { coverOn(b, L, 'standing', sz); } },
  };
  /** The live cover alone, in the middle of a light board. */
  function coverOn(b, L, look, sz) {
    b.bg = L.light;
    b.layers.push(M.marker(b.id(), look, { x: PAD, y: 50, w: sz.w - 2 * PAD, h: sz.h - 100 }));
  }

  /** Move a column of texts so it sits in the middle of the board, top to bottom. */
  function center(layers, bottom, H = BOARD.h) {
    if (!layers.length) return;
    const top = Math.min(...layers.map((l) => l.y)), dy = (H - (bottom - top)) / 2 - top;
    for (const l of layers) l.y = Math.round((l.y + dy) * 100) / 100;
  }

  // ── the key: "Your book changed since" ──
  const READS = {
    promise: (f) => [f.title, f.promise],
    method: (f) => [f.approach, f.points.slice(0, 3)],
    benefits: (f) => f.points.slice(3, 7),
    inside: (f) => [f.chapters.map((c) => [c.n, c.title])],
    change: (f) => [f.promise],
  };
  function key(role, facts) {
    const f = clean(facts), L = look(f.cover);
    // "Your pen name or bio changed" must be true when it is said: the cover's colors are not in this key.
    if (role === 'author') return root.kdpSectionCheckKey.hash(JSON.stringify(['aplus', 1, role, f.pen, f.bio]));
    if (!READS[role]) return root.kdpSectionCheckKey.hash(JSON.stringify(['aplus', 1, role]));   // the live cover, or a kept page
    return root.kdpSectionCheckKey.hash(JSON.stringify(['aplus', 1, role, READS[role](f), !!f.cover, L.colors, L.title, L.body]));
  }

  function make(role, facts, words, opt) {
    const f = clean(facts), spec = SPEC[role];
    if (!spec || !spec.has(f)) return { pic: null, why: 'facts' };
    const ids = (opt && opt.ids) || { picture: M.newId };
    const L = look(f.cover), w = W(words, role), b = board(role, L.light);
    const drawn = spec.draw(b, f, w, L, (opt && opt.size) || BOARD);
    if (drawn === false || !(spec.wordless || b.layers.some((l) => l.type === 'text'))) return { pic: null, why: 'facts' };
    const pic = M.picture({ id: ids.picture(), bg: b.bg, layers: b.layers, made: { template: role, key: key(role, facts) },
      alt: w ? [...s(w.alt)].slice(0, M.CAPS.alt).join('') : '', prompt: w ? [...s(w.prompt)].slice(0, M.CAPS.prompt).join('') : '' });
    return { pic, notes: b.notes.map((n) => Object.assign({ picture: pic.id }, n)), cards: b.cards.length };
  }

  function page(facts, words, opt) {
    const ids = (opt && opt.ids) || { module: M.newId, picture: M.newId };
    const modules = [], notes = [], missing = [];
    for (const role of M.ROLES) {
      const r = make(role, facts, words, { ids });
      if (!r.pic) { missing.push({ role, why: r.why }); continue; }
      const m = M.module({ id: ids.module(), type: 'image_header', role });
      m.pics.push(r.pic);
      modules.push(m);
      const where = `Module ${String(modules.length).padStart(2, '0')}`;
      for (const n of r.notes) notes.push(Object.assign(n, { words: `${where}: the text was too long, so it ends at “${n.shown.slice(-21, -1).trim()}”. Make it shorter here or in your book.` }));
    }
    return { modules, notes, missing };
  }

  /** Each text's contrast on the topmost card or block under its middle, else on the background. A text on a picture
      has none: its colors are not known. */
  function contrasts(pic) {
    const out = {};
    pic.layers.forEach((l, i) => {
      if (l.type !== 'text' || l.hidden || l.noExport) return;
      const cx = l.x + l.w / 2, cy = l.y + C.textlayout.height(l) / 2;
      let under = pic.own ? null : pic.bg;
      for (let j = i - 1; j >= 0; j--) {
        const u = pic.layers[j];
        if (u.hidden || u.noExport || !(cx >= u.x && cx <= u.x + u.w && cy >= u.y && cy <= u.y + u.h)) continue;
        if (u.type === 'image') { under = null; break; }
        if (u.type === 'shape' && (u.kind === 'rect' || u.kind === 'rounded') && u.fillMode === 'solid') { under = u.fill; break; }
      }
      if (under) out[l.id] = Math.round(P.contrast(l.color, under) * 100) / 100;
    });
    return out;
  }

  A.templates = { BOARD, LABELS, ICONS, page, make, key, look, fit, contrasts };
})(globalThis);
