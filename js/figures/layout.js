/* ═══════════════════════════════════════════════════
   NicheInk · where everything in a figure goes (v4 Create image, Part 3a)
   /js/figures/layout.js   (pure, no DOM; tested by tests/figures-layout.test.js)

   One drawing source for the screen, the PNG and the Print PDF. It takes a
   figure (kdpFigures.decode) and gives a list of simple shapes. A painter
   (paint-svg.js) only draws the list: it decides nothing.
   The same input always gives the same output.

   kdpFigureLayout.layout(figure, { mode, width, height, fonts, icon }) → a drawing, or null
     mode "print":  width and height are the text area of the page, in pt (page(trim) gives them).
                    Labels 9 pt down to 7 pt. These are the printed sizes on EVERY trim: the 1.1 type
                    scale of the large trims is never put on top of them.
     mode "narrow": 360 units wide, at most 576 tall. Labels 16 down to 14 units. For the Kindle picture.
                    A comparison gives null: in the EPUB it is an HTML table (owner Q8).
     fonts: { regular, bold }, each with advance(codePoint) → em, or null for a missing character
            (kdpFontCmap.widths). icon: name → { paths } (kdpFigureIcons.get).
   A drawing: { type, mode, w, h, size, room, fits, broken, shapes, boxes }
     size    the label size used · broken: a word was too long for its box and runs on in the next line
     room    "half" (at most half a page; narrow: inside 576), "page" (at most a full page), or "over"
     fits    false for "over": h is then the real height. Nothing is cut or hidden, so the caller decides
     boxes   [{ x, y, w, h, entry }]: the place of each label; entry is its number in reading order
     shapes, in the order to paint them (ink: 0 = white … 100 = black):
       { t: "rect", x, y, w, h, r, fill, ink, sw }     fill or ink null: no fill or no line
       { t: "line", pts: [[x, y], …], ink, sw }        open, never filled
       { t: "polygon", pts, fill, ink, sw }            closed
       { t: "circle", x, y, r, fill, ink, sw }
       { t: "icon", x, y, s, paths, fill }             24 × 24 units drawn in s × s
       { t: "text", x, y, text, size, bold, anchor, w, entry }   ONE line; y is the baseline; w our own width;
                                                       anchor "start" or "middle"
   kdpFigureLayout.page(trim) → { width, height } of the text area in pt (kdpFormatRules)
   kdpFigureLayout.measure(text, face) → em, as the layout counts it
   kdpFigureLayout.wrap(text, max, face) → { lines: [{ text, em }], broken }: lines of at most max em
   kdpFigureLayout.ROOM, CAPTION, NARROW, MODES → the numbers below

   THE ORDER for long labels (owner Q5): rows wrap first, then the type gets smaller, and only then may a
   figure pass half a page. It is never taller than a full page less CAPTION, the room for its caption
   (200 characters, 4 lines), which stays on the same page. The caption is NOT in the drawing.

   CURLY QUOTES (Part 8b): the layout curls a copy of the labels, values and cells before it measures them, with the
   one rule of js/shared/md-grammar.js (needed when layout() runs, not when this file loads). So 06, print, Kindle
   and Word show the same marks. The fields of the card, the saved text and the numbers check keep the text as typed.

   KDP's print rules (help topic G201857950): lines at least 0.75 pt, text at least 7 pt, no fill between
   white and 10% gray, nothing see-through. So the overlaps of a Venn are shapes of their own.

   CHARACTERS A FONT LACKS (Arabic, Chinese, emoji in the book fonts) count as SAFE em each, so their boxes
   are large enough. What is drawn is up to the reader's screen: a browser takes the letters from another
   font and joins and orders them inside each line. A PDF has no other font and prints empty boxes.
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const ROOM = 0.02;        // a line stays 2% shorter than its box: kerning can make it a little wider than our sum
  const TWIN = 0.06;        // em, for two equal capitals side by side: Lora sets "WW" that much apart
  const LOOSE = 0.13;       // em, for the pairs these fonts set apart, "f)" the most common one (measured in Chrome)
  const PAIR = /^(?:f[A-Z)\]'"\u2019\u201C\u201D?!]|[QOqg([][jJ]|[QO][)\]/])$/;
  const SAFE = 1.3;         // em, for a character the font does not have (an emoji is about 1.25)
  const CAPTION = 56;       // pt kept free under a full-page figure
  const NARROW = Object.freeze({ width: 360, height: 576 });
  const LEAD = 1.25;        // line height
  const BASE = (LEAD - 1) / 2 + 0.78;   // from the top of a line to its baseline

  const deep = (o) => { Object.values(o).forEach((v) => { if (v && typeof v === 'object') deep(v); }); return Object.freeze(o); };
  const MODES = deep({
    // line: boxes; thin: rules inside; r: corner; padX, padY: inside a box; gap: room for an arrow; row: between rows; head: arrow head
    print: { sizes: [9, 8.5, 8, 7.5, 7], line: 1, thin: 0.75, r: 3.5, padX: 6, padY: 5, gap: 16, row: 7, head: 4.5, icon: 18, dot: 3, bar: 9 },
    narrow: { sizes: [16, 15, 14], line: 1.5, thin: 1, r: 6, padX: 10, padY: 5, gap: 18, row: 7, head: 7, icon: 28, dot: 5, bar: 14 }
  });
  const INK = 100, SOFT = 70, TINT = 12, TINT2 = 30;   // lines and text; arrows and bars; a header and an overlap; a double overlap

  /* ── Text ── */

  const ZERO = /[\p{Default_Ignorable_Code_Point}\p{Mn}\p{Me}]/u;
  function measure(text, face) {
    let em = 0, last = '';
    for (const ch of text) {
      const own = face.advance(ch.codePointAt(0));
      em += own === null ? (ZERO.test(ch) ? 0 : SAFE) : own;
      if (ch === last && ch >= 'A' && ch <= 'Z') em += TWIN;
      else if (PAIR.test(last + ch)) em += LOOSE;
      last = ch;
    }
    return em;
  }

  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
  const clusters = (s) => (seg ? Array.from(seg.segment(s), (x) => x.segment) : [...s]);

  /** Lines of at most max em. A word that is too long breaks after its - or /, then between characters. */
  function wrap(text, max, face) {
    const lines = [], space = measure(' ', face);
    let line = '', w = 0, broken = false;
    const push = () => { lines.push({ text: line, em: w }); line = ''; w = 0; };
    const add = (piece, pw, gap) => {
      if (line && w + (gap ? space : 0) + pw > max) push();
      w += (line && gap ? space : 0) + pw;
      line += (line && gap ? ' ' : '') + piece;
    };
    for (const word of text.split(' ')) {
      if (!word) continue;
      const ww = measure(word, face);
      if (ww <= max) { add(word, ww, true); continue; }
      word.split(/(?<=[-/\u2010\u2013\u2014])/).forEach((part, i) => {
        const pw = measure(part, face);
        if (pw <= max) { add(part, pw, i === 0); return; }
        broken = true;
        if (line) push();
        let run = '';                       // measured as one run, so the doubled capitals count
        for (const c of clusters(part)) {
          const rw = measure(run + c, face);
          if (run && rw > max) { line = run; w = measure(run, face); push(); run = c; } else run += c;
        }
        line = run; w = measure(run, face);
      });
    }
    if (line) push();
    return { lines, broken };
  }

  /* ── The sheet: one try at one size ── */

  function sheet(M, W, size, fonts, cap) {
    const s = { M, w: W - M.line, size, cap: cap - M.line, bad: false, shapes: [], boxes: [], lh: LEAD * size };
    const face = (bold) => fonts[bold ? 'bold' : 'regular'];
    /** The width a text takes on one line, with its room. */
    s.natural = (text, bold, at) => measure(text, face(bold)) * (at || size) / (1 - ROOM) + 0.01;
    s.widest = (texts, bold) => Math.max(0, ...texts.map((t) => s.natural(t, bold)));
    /** Wrapped to max pt. h: its height; H: at least one line, for a box. */
    s.wrap = (text, max, o = {}) => {
      const at = o.size || size;
      const r = wrap(text, max * (1 - ROOM) / at, face(o.bold));
      return { ...r, size: at, bold: !!o.bold, h: r.lines.length * LEAD * at, H: Math.max(1, r.lines.length) * LEAD * at };
    };
    /** A wrapped text from its top y. x: the left edge ("start") or the middle. */
    s.text = (r, x, y, anchor, entry) => {
      if (r.broken) s.bad = s.broken = true;
      r.lines.forEach((l, k) => s.shapes.push({ t: 'text', x, y: y + (k * LEAD + BASE) * r.size, text: l.text, size: r.size, bold: r.bold, anchor, w: l.em * r.size, entry }));
    };
    s.rect = (x, y, w, h, o) => s.shapes.push({ t: 'rect', x, y, w, h, r: o.r || 0, fill: o.fill ?? null, ink: o.ink ?? null, sw: o.sw || 0 });
    s.line = (pts, sw = M.line, ink = INK) => s.shapes.push({ t: 'line', pts, ink, sw });
    s.poly = (pts, fill, ink = null, sw = 0) => s.shapes.push({ t: 'polygon', pts, fill, ink, sw });
    s.circle = (x, y, r, fill, ink = INK, sw = M.line) => s.shapes.push({ t: 'circle', x, y, r, fill, ink, sw });
    s.place = (x, y, w, h, entry) => s.boxes.push({ x, y, w, h, entry });
    /** A box with its label in the middle. */
    s.box = (r, x, y, w, h, entry) => {
      s.rect(x, y, w, h, { r: M.r, fill: 0, ink: INK, sw: M.line });
      s.place(x, y, w, h, entry);
      s.text(r, x + w / 2, y + (h - r.h) / 2, 'middle', entry);
    };
    /** A line along pts with a head at its end. */
    s.arrow = (pts) => {
      const end = pts[pts.length - 1], out = pts.slice(0, -1);
      let p = end, left = M.head;
      while (out.length) {
        const q = out[out.length - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d > left) { p = [p[0] + (q[0] - p[0]) * left / d, p[1] + (q[1] - p[1]) * left / d]; break; }
        left -= d; p = q; out.pop();
      }
      if (out.length) s.line([...out, p], M.line, SOFT);
      const d = Math.hypot(end[0] - p[0], end[1] - p[1]) || 1, ux = (end[0] - p[0]) / d, uy = (end[1] - p[1]) / d, hw = M.head * 0.5;
      s.poly([end, [p[0] - uy * hw, p[1] + ux * hw], [p[0] + uy * hw, p[1] - ux * hw]], SOFT);
    };
    return s;
  }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const max = (a) => Math.max(0, ...a);
  const inBox = (p, b, e) => p[0] > b.x - e && p[0] < b.x + b.w + e && p[1] > b.y - e && p[1] < b.y + b.h + e;

  /* ── The types. Each gives its ways to draw, best first: (sheet) → height, or null when it cannot. ── */

  /** How many boxes in a row: never one box alone in the last row, if there is another way. */
  function columns(n, most) {
    const all = [];
    for (let c = Math.min(n, most); c > 1; c--) all.push(c);
    return [...all.filter((c) => n % c !== 1), ...all.filter((c) => n % c === 1), 1];
  }

  function rowsOfBoxes(s, labels, c) {
    const { gap, padX, padY } = s.M, n = labels.length;
    const bw = c > 1 ? (s.w - (c - 1) * gap) / c : clamp(s.widest(labels) + 2 * padX, 0.7 * s.w, s.w);
    const x0 = (s.w - c * bw - (c - 1) * gap) / 2;
    let y = 0;
    for (let i = 0; i < n; i += c) {
      const row = labels.slice(i, i + c).map((t) => s.wrap(t, bw - 2 * padX));
      if (c > 2 && row.some((r) => r.lines.length > 4)) s.bad = true;
      const h = max(row.map((r) => r.H)) + 2 * padY;
      if (i > 0) {   // from the row above: down, back to the left, down
        const from = x0 + (c - 1) * (bw + gap) + bw / 2, to = x0 + bw / 2, mid = y - gap / 2 - 1.5;
        s.arrow(c === 1 ? [[to, y - gap + 2], [to, y - 2]] : [[from, y - gap + 1], [from, mid], [to, mid], [to, y - 1.5]]);
      }
      row.forEach((r, k) => {
        const x = x0 + k * (bw + gap);
        s.box(r, x, y, bw, h, i + k);
        if (k > 0) s.arrow([[x - gap + 2, y + h / 2], [x - 2, y + h / 2]]);
      });
      y += h + gap;
    }
    return y - gap;
  }

  /** Boxes on a ring, clockwise from the top (two: left and right), with an arrow along the ring between them. */
  function ring(s, labels, part) {
    const { padX, padY, gap } = s.M, n = labels.length;
    const bw = clamp(s.widest(labels) + 2 * padX, 0.2 * s.w, part * s.w);
    const texts = labels.map((t) => s.wrap(t, bw - 2 * padX));
    if (texts.some((r) => r.lines.length > 5)) s.bad = true;
    const bh = max(texts.map((r) => r.H)) + 2 * padY;
    const at = (i) => (n === 2 ? Math.PI : -Math.PI / 2) + i * 2 * Math.PI / n;
    const rx = (s.w - bw) / 2 / Math.max(...labels.map((_, i) => Math.abs(Math.cos(at(i)))));
    const build = (ry) => {
      const boxes = labels.map((_, i) => ({ x: s.w / 2 + rx * Math.cos(at(i)) - bw / 2, y: ry * Math.sin(at(i)) - bh / 2, w: bw, h: bh }));
      if (boxes.some((a, i) => boxes.some((b, j) => j > i && Math.abs(a.x - b.x) < bw + 8 && Math.abs(a.y - b.y) < bh + 8))) return null;
      const arcs = [];
      for (let i = 0; i < n; i++) {
        const pts = Array.from({ length: 121 }, (_, k) => { const t = at(i) + k / 120 * 2 * Math.PI / n; return [s.w / 2 + rx * Math.cos(t), ry * Math.sin(t)]; });
        const a = boxes[i], b = boxes[(i + 1) % n];
        const from = pts.findLastIndex((p) => inBox(p, a, 2.5)) + 1, to = pts.findIndex((p) => inBox(p, b, 2.5));
        const arc = pts.slice(from, to);
        if (arc.length < 3 || arc.some((p) => boxes.some((x) => inBox(p, x, 2)))) return null;
        if (sum(arc.slice(1).map((p, k) => Math.hypot(p[0] - arc[k][0], p[1] - arc[k][1]))) < gap - 2) return null;
        arcs.push(arc);
      }
      const ys = [...boxes.flatMap((b) => [b.y, b.y + bh]), ...arcs.flat().map((p) => p[1])];
      return { boxes, arcs, top: Math.min(...ys), h: Math.max(...ys) - Math.min(...ys) };
    };
    let ry = 4, r = null;
    while (!r && ry < 3000) { ry += 3; r = build(ry); }
    if (!r) return null;
    // A rounder ring when there is room for it.
    for (let round = Math.min(rx, 0.27 * s.w); round > ry; round -= 4) { const x = build(round); if (x && x.h <= s.cap) { r = x; break; } }
    r.arcs.forEach((a) => s.arrow(a.map((p) => [p[0], p[1] - r.top])));
    r.boxes.forEach((b, i) => s.box(texts[i], b.x, b.y - r.top, bw, bh, i));
    return r.h;
  }

  /** Narrow: the boxes go down the page, and a line at the right goes back to the first one. */
  function loop(s, labels) {
    const { padX, padY, gap } = s.M, side = 24;
    const bw = clamp(s.widest(labels) + 2 * padX, 0.7 * s.w, s.w - side), x0 = (s.w - bw - side) / 2;
    let y = 0; const mids = [];
    labels.forEach((t, i) => {
      const r = s.wrap(t, bw - 2 * padX), h = r.H + 2 * padY;
      if (i) { s.arrow([[x0 + bw / 2, y + 2], [x0 + bw / 2, y + gap - 2]]); y += gap; }
      s.box(r, x0, y, bw, h, i);
      mids.push(y + h / 2); y += h;
    });
    const right = x0 + bw, out = right + side;
    s.arrow([[right + 2, mids[mids.length - 1]], [out, mids[mids.length - 1]], [out, mids[0]], [right + 2, mids[0]]]);
    return y;
  }

  /** fitted: columns as wide as their words need, else all equal. tight: less room around the words. */
  function table(s, rows, fitted, tight) {
    const pad = s.M.padX * (tight ? 0.6 : 0.8), padY = s.M.padY - (tight ? 2 : 0.5), n = rows[0].length;
    let cols = rows[0].map(() => s.w / n);
    if (fitted) {   // each column takes its longest word, and the rest goes by how much text it has
      const least = cols.map((_, c) => max(rows.map((r, i) => s.widest(r[c].split(' '), i === 0))) + 2 * pad);
      const rest = s.w - sum(least);
      if (rest < 0) return null;
      const text = cols.map((_, c) => sum(rows.map((r) => s.natural(r[c]))));
      cols = cols.map((_, c) => least[c] + rest * text[c] / sum(text));
    }
    const xs = [0]; cols.forEach((c) => xs.push(xs[xs.length - 1] + c));
    const cells = rows.map((r, i) => r.map((t, c) => s.wrap(t, cols[c] - 2 * pad, { bold: i === 0 })));
    const hs = cells.map((r) => max(r.map((x) => x.H)) + 2 * padY), h = sum(hs);
    s.rect(0, 0, s.w, h, { r: s.M.r, fill: 0 });
    s.rect(0, 0, s.w, hs[0], { r: s.M.r, fill: TINT });
    s.rect(0, hs[0] / 2, s.w, hs[0] / 2, { fill: TINT });
    xs.slice(1, -1).forEach((x) => s.line([[x, 0], [x, h]], s.M.thin));
    let y = 0;
    cells.forEach((r, i) => {
      if (i) s.line([[0, y], [s.w, y]], s.M.thin);
      r.forEach((x, c) => { s.place(xs[c], y, cols[c], hs[i], i * n + c); s.text(x, xs[c] + pad, y + padY, 'start', i * n + c); });
      y += hs[i];
    });
    s.rect(0, 0, s.w, h, { r: s.M.r, ink: INK, sw: s.M.line });
    return h;
  }

  /** Points on a line across the page: the time above, the words below. */
  function across(s, points) {
    const n = points.length, { dot } = s.M, cw = s.w / n, inner = cw - 6;
    const when = points.map((p) => s.wrap(p.when, inner, { bold: true })), label = points.map((p) => s.wrap(p.label, inner));
    if (when.some((r) => r.lines.length > 2) || label.some((r) => r.lines.length > 4)) s.bad = true;
    const top = max(when.map((r) => r.H)), y = top + 3 + dot, under = y + dot + 3, h = under + max(label.map((r) => r.H));
    s.line([[0, y], [s.w, y]]);
    points.forEach((_, i) => {
      const x = (i + 0.5) * cw;
      s.circle(x, y, dot, 0);
      s.place(i * cw, 0, cw, h, i);
      s.text(when[i], x, top - when[i].h, 'middle', i);
      s.text(label[i], x, under, 'middle', i);
    });
    return h;
  }

  /** Words beside a column of marks. side: the width of the marks; need: the longest words on one line.
      Short words: the whole block stands in the middle. Long words: they get all the width there is.
      No words yet: a place for them. */
  function centred(s, side, need) {
    const words = Math.min(need > 1 ? need : 0.3 * s.w, s.w - side);
    return { x0: (s.w - side - words) / 2, words };
  }

  /** Points on a line down the page. beside: the time on the left of the line; else it is over the words. row: between two points. */
  function down(s, points, beside, row) {
    const { dot } = s.M, whens = s.widest(points.map((p) => p.when), true), wide = beside ? whens : 0;
    if (wide > 0.3 * s.w) return null;
    const before = wide + (wide > 1 ? 8 : 0) + dot, side = before + dot + 8;
    const { x0, words } = centred(s, side, Math.max(s.widest(points.map((p) => p.label)), beside ? 0 : whens));
    const x = x0 + before, left = x0 + side;
    let y = 0; const ys = [];
    const out = points.map((p, i) => {
      const when = s.wrap(p.when, beside ? wide : words, { bold: true }), label = s.wrap(p.label, words);
      const h = beside ? Math.max(when.H, label.H) : Math.max(s.lh, when.h + label.h);
      const o = { when, label, y, h };
      ys.push(y + s.lh / 2); y += h + row;
      return o;
    });
    s.line([[x, ys[0]], [x, ys[ys.length - 1]]]);
    out.forEach((o, i) => {
      s.circle(x, ys[i], dot, 0);
      if (beside) { s.place(x0, o.y, side + words, o.h, i); s.text(o.when, x0, o.y, 'start', i); s.text(o.label, left, o.y, 'start', i); }
      else { s.place(left, o.y, words, o.h, i); s.text(o.when, left, o.y, 'start', i); s.text(o.label, left, o.y + o.when.h, 'start', i); }
    });
    return y - row;
  }

  /** Boxes over boxes, at most 4 beside each other. */
  function chart(s, tops) {
    const { padX, padY, gap, thin } = s.M, between = 8;
    const leaves = sum(tops.map((t) => Math.max(1, t.children.length)));
    if (leaves > 4) return null;
    const cw = Math.min((s.w - (leaves - 1) * between) / leaves, 0.45 * s.w), x0 = (s.w - leaves * cw - (leaves - 1) * between) / 2;
    let col = 0, entry = 0; const heads = [], kids = [];
    for (const t of tops) {
      const n = Math.max(1, t.children.length), span = n * cw + (n - 1) * between, x = x0 + col * (cw + between);
      const w = clamp(s.natural(t.label, true) + 2 * padX, cw, span), head = { r: s.wrap(t.label, w - 2 * padX, { bold: true }), x: x + (span - w) / 2, w, entry: entry++, kids: [] };
      heads.push(head);
      t.children.forEach((c, k) => { const kid = { r: s.wrap(c, cw - 2 * padX), x: x + k * (cw + between), entry: entry++ }; head.kids.push(kid); kids.push(kid); });
      col += n;
    }
    if (leaves > 2 && [...heads, ...kids].some((b) => b.r.lines.length > 4)) s.bad = true;
    const hh = max(heads.map((b) => b.r.H)) + 2 * padY, kh = max(kids.map((b) => b.r.H)) + 2 * padY, y = hh + gap;
    for (const b of heads) {
      if (b.kids.length) {
        const mid = hh + gap / 2, xs = b.kids.map((k) => k.x + cw / 2);
        s.line([[b.x + b.w / 2, hh], [b.x + b.w / 2, mid]], thin);
        if (xs.length > 1) s.line([[xs[0], mid], [xs[xs.length - 1], mid]], thin);
        xs.forEach((x) => s.line([[x, mid], [x, y]], thin));
      }
      s.box(b.r, b.x, 0, b.w, hh, b.entry);
      b.kids.forEach((k) => s.box(k.r, k.x, y, cw, kh, k.entry));
    }
    return kids.length ? y + kh : hh;
  }

  /** An indented list of boxes, each child on a short branch. */
  function branches(s, tops) {
    const { padY, thin, row } = s.M, padX = 0.8 * s.M.padX, step = 2.4 * s.M.padX, tight = padY - 1.5;
    const need = Math.max(s.widest(tops.map((t) => t.label), true), s.widest(tops.flatMap((t) => t.children)) + step) + 2 * padX;
    const w = clamp(need, 0.6 * s.w, s.w), x0 = (s.w - w) / 2;
    let y = 0, entry = 0;
    tops.forEach((t, i) => {
      if (i) y += row + 2;
      const r = s.wrap(t.label, w - 2 * padX, { bold: true }), h = r.H + 2 * tight, stem = x0 + step / 2, from = y + h;
      const draw = (x, rr, hh) => {
        s.rect(x, y, x0 + w - x, hh, { r: s.M.r, fill: 0, ink: INK, sw: s.M.line });
        s.place(x, y, x0 + w - x, hh, entry);
        s.text(rr, x + padX, y + (hh - rr.h) / 2, 'start', entry++);
        y += hh;
      };
      draw(x0, r, h);
      let last = 0;
      t.children.forEach((c) => {
        y += row - 2;
        const k = s.wrap(c, w - step - 2 * padX), kh = k.H + 2 * tight;
        last = y + kh / 2;
        s.line([[stem, last], [x0 + step, last]], thin);
        draw(x0 + step, k, kh);
      });
      if (last) s.line([[stem, from], [stem, last]], thin);
    });
    return y;
  }

  /** Two axes and a cross, a label in each quarter. */
  function quarters(s, labels) {
    const { padX, padY, line, thin } = s.M, cw = s.w / 2;
    const r = labels.map((t) => s.wrap(t, cw - 2 * padX - 2));
    const h = Math.max(max(r.map((x) => x.H)) + 2 * padY + 4, 0.24 * s.w);
    s.line([[0, 0], [0, 2 * h], [s.w, 2 * h]], line * 1.5);
    s.line([[cw, 0], [cw, 2 * h - 5]], thin);
    s.line([[5, h], [s.w, h]], thin);
    r.forEach((x, i) => { const X = (i % 2) * cw, Y = i < 2 ? 0 : h; s.place(X, Y, cw, h, i); s.text(x, X + cw / 2, Y + (h - x.h) / 2, 'middle', i); });
    return 2 * h;
  }

  /** The pyramid at the left, each level's words at the right, with a line to them. */
  function pyramid(s, labels, part) {
    const { thin, line } = s.M, n = labels.length, pw = part * s.w, wide = clamp(s.widest(labels), 0.3 * s.w, s.w - pw - 12);
    const x0 = (s.w - pw - 12 - wide) / 2, x = x0 + pw + 12, cx = x0 + pw / 2;   // in the middle of the page when the words are short
    const r = labels.map((t) => s.wrap(t, wide));
    const h = Math.max(max(r.map((q) => q.H)) + 6, 0.8 * pw / n), H = n * h;
    s.poly([[cx, 0], [x0 + pw, H], [x0, H]], 0, INK, line);
    r.forEach((q, i) => {
      const y = i * h, half = (v) => pw / 2 * v / H;
      if (i) s.line([[cx - half(y), y], [cx + half(y), y]], line);
      s.line([[cx + half(y + h / 2), y + h / 2], [x - 4, y + h / 2]], thin, SOFT);
      s.place(x, y, wide, h, i);
      s.text(q, x, y + (h - q.h) / 2, 'start', i);
    });
    return H;
  }

  /** What all of these circles share, as one closed shape. */
  function shared(list) {
    const pts = [], within = (p, skip) => list.every((c, i) => skip.includes(i) || Math.hypot(p[0] - c.x, p[1] - c.y) <= c.r + 1e-6);
    list.forEach((c, i) => {
      for (let k = 0; k < 180; k++) { const a = k * Math.PI / 90, p = [c.x + c.r * Math.cos(a), c.y + c.r * Math.sin(a)]; if (within(p, [i])) pts.push(p); }
      list.forEach((d, j) => {
        if (j <= i) return;
        const dx = d.x - c.x, dy = d.y - c.y, D = Math.hypot(dx, dy), m = D / 2, k = Math.sqrt(c.r * c.r - m * m);   // equal circles
        for (const side of [1, -1]) { const p = [c.x + dx / 2 - side * k * dy / D, c.y + dy / 2 + side * k * dx / D]; if (within(p, [i, j])) pts.push(p); }
      });
    });
    const mx = sum(pts.map((p) => p[0])) / pts.length, my = sum(pts.map((p) => p[1])) / pts.length;
    return pts.sort((a, b) => Math.atan2(a[1] - my, a[0] - mx) - Math.atan2(b[1] - my, b[0] - mx));
  }

  /** Circles that overlap. part: the radius as a part of the width, at most (null: as large as the page lets it).
      key: numbers in the circles and the words in a list below them. */
  function circles(s, labels, part, key) {
    const n = labels.length, APART = 1.25, tall = n === 3 ? APART * 0.866 : 0;
    const R = Math.min(s.w / (2 + APART), (key ? 0.3 * s.w : s.cap) / (2 + tall), part ? part * s.w : Infinity), d = APART * R, cx = s.w / 2;
    const C = n === 3 ? [[cx, R], [cx - d / 2, R + tall * R], [cx + d / 2, R + tall * R]] : [[cx - d / 2, R], [cx + d / 2, R]];
    const list = C.map(([x, y]) => ({ x, y, r: R }));
    const gx = sum(C.map((c) => c[0])) / n, gy = sum(C.map((c) => c[1])) / n, spot = [];
    for (let i = 0; i < n; i++) {
      const c = list[i], D = Math.hypot(c.x - gx, c.y - gy), ux = (c.x - gx) / D, uy = (c.y - gy) / D;
      let best = null;
      const text = key ? String(i + 1) : labels[i];
      for (let k = 30; k >= 4; k--) {
        const tw = k / 20 * R, r = s.wrap(text, tw);
        const w = max(r.lines.map((l) => l.em * r.size)) / (1 - ROOM) + 2, h = r.H;
        if (best && r.lines.length > best.r.lines.length) break;   // the widest place with the fewest lines
        for (let j = 0; j <= 40; j++) {
          const X = c.x + ux * R * j / 40, Y = c.y + uy * R * j / 40;
          const out = R - Math.hypot(Math.abs(X - c.x) + w / 2, Math.abs(Y - c.y) + h / 2);   // to its own circle
          const off = Math.min(...list.map((o, m) => (m === i ? Infinity : Math.hypot(Math.max(0, Math.abs(X - o.x) - w / 2), Math.max(0, Math.abs(Y - o.y) - h / 2)) - R)));
          const free = Math.min(out, off);
          if (free >= 3 && (!best || free > best.free)) best = { free, r, X, Y, w, h };
        }
      }
      if (!best || (part && best.r.lines.length > 2)) return null;   // smaller circles are for short words
      spot.push(best);
    }
    list.forEach((c) => s.circle(c.x, c.y, R, 0, null, 0));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) s.poly(shared([list[i], list[j]]), TINT);
    if (n === 3) s.poly(shared(list), TINT2);
    list.forEach((c) => s.circle(c.x, c.y, R, null));
    spot.forEach((b, i) => { if (!key) s.place(b.X - b.w / 2, b.Y - b.h / 2, b.w, b.h, i); s.text(b.r, b.X, b.Y - b.r.h / 2, 'middle', i); });
    let y = 2 * R + tall * R;
    if (key) {
      const left = 1.6 * s.size;
      labels.forEach((t, i) => {
        y += s.M.row;
        const r = s.wrap(t, s.w - left);
        s.place(left, y, s.w - left, r.H, i);
        s.text(s.wrap(String(i + 1), left, { bold: true }), 0, y, 'start', i); s.text(r, left, y, 'start', i);
        y += r.H;
      });
    }
    return y;
  }

  const inkOf = (value, most, length) => (value > 0 && most > 0 ? Math.max(0.75, value / most * length) : 0);

  function columnsUp(s, { unit, bars }) {
    const n = bars.length;
    if (n > 6) return null;
    const cw = s.w / n, bw = Math.min(0.55 * cw, 4 * s.size), most = max(bars.map((b) => b.value)), plot = Math.min(0.33 * s.w, 0.45 * s.cap);
    const value = bars.map((b) => root.kdpFigures.valueText(b.value, unit)), label = bars.map((b) => s.wrap(b.label, cw - 6));
    if (s.widest(value, true) > cw - 4 || label.some((r) => r.lines.length > 3)) return null;
    const base = s.lh + 1 + plot;
    bars.forEach((b, i) => {
      const x = (i + 0.5) * cw, h = inkOf(b.value, most, plot);
      if (h) s.rect(x - bw / 2, base - h, bw, h, { fill: SOFT });
      s.place(i * cw, 0, cw, base + 4 + max(label.map((r) => r.H)), i);
      s.text(s.wrap(value[i], cw, { bold: true }), x, base - h - s.lh - 1, 'middle', i);
      s.text(label[i], x, base + 4, 'middle', i);
    });
    s.line([[0, base], [s.w, base]]);
    return base + 4 + max(label.map((r) => r.H));
  }

  /** Bars to the right. beside: the words on the left of the bars; else over each bar. */
  function barsRight(s, { unit, bars }, beside) {
    const { bar, row, line } = s.M, value = bars.map((b) => root.kdpFigures.valueText(b.value, unit)), most = max(bars.map((b) => b.value));
    const wide = beside ? s.widest(bars.map((b) => b.label)) : 0;
    const x = beside ? Math.min(wide, 0.42 * s.w) + 8 : line / 2, room = s.w - x - 5 - s.widest(value, true);
    if (room < 20) { if (beside) return null; s.bad = true; }
    let y = 0;
    const axis = [];
    bars.forEach((b, i) => {
      const label = s.wrap(b.label, beside ? x - 8 : s.w);
      if (beside && label.lines.length > 2) s.bad = true;
      const own = Math.max(s.lh, bar), top = beside ? 0 : label.h, h = beside ? Math.max(own, label.H) : top + own, mid = beside ? y + h / 2 : y + top + own / 2;
      const len = inkOf(b.value, most, Math.max(20, room));
      if (len) s.rect(x, mid - bar / 2, len, bar, { fill: SOFT });
      s.place(0, y, s.w, h, i);
      s.text(label, 0, beside ? mid - label.h / 2 : y, 'start', i);
      s.text(s.wrap(value[i], s.w - x - 5 - len, { bold: true }), x + len + 5, mid - s.lh / 2, 'start', i);
      axis.push([mid - own / 2, mid + own / 2]);
      y += h + (beside ? row - 2 : row);
    });
    if (beside) s.line([[x, axis[0][0]], [x, axis[axis.length - 1][1]]]);
    else axis.forEach(([a, b]) => s.line([[x, a], [x, b]]));
    return y - (beside ? row - 2 : row);
  }

  /** Cards with a large value over its words. */
  function cards(s, items, c) {
    const { padX, padY, row, r: corner, line } = s.M, gap = row + 1, big = 2.2 * s.size;
    const bw = c > 1 ? (s.w - (c - 1) * gap) / c : clamp(Math.max(s.widest(items.map((x) => x.label)), max(items.map((x) => s.natural(x.value, true, big)))) + 2 * padX, 0.6 * s.w, s.w);
    const x0 = (s.w - c * bw - (c - 1) * gap) / 2, inner = bw - 2 * padX;
    const need = max(items.map((x) => s.natural(x.value, true, 1)));   // at 1 pt
    const vs = clamp(Math.floor((inner - 0.02) / (need || 1) * 4) / 4, s.size, big);
    if (c > 1 && vs < 1.4 * s.size) s.bad = true;
    let y = 0;
    for (let i = 0; i < items.length; i += c) {
      const cells = items.slice(i, i + c).map((x) => ({ v: s.wrap(x.value, inner, { bold: true, size: vs }), l: s.wrap(x.label, inner) }));
      if (c > 2 && cells.some((q) => q.l.lines.length > 4)) s.bad = true;
      const vh = max(cells.map((q) => q.v.H)), h = vh + max(cells.map((q) => q.l.H)) + 2 * padY + 2;
      cells.forEach((q, k) => {
        const x = x0 + k * (bw + gap), top = y + padY;   // the values of one row stand on one line
        s.rect(x, y, bw, h, { r: corner, fill: 0, ink: INK, sw: line });
        s.place(x, y, bw, h, i + k);
        s.text(q.v, x + bw / 2, top + vh - q.v.H, 'middle', i + k);
        s.text(q.l, x + bw / 2, top + vh, 'middle', i + k);
      });
      y += h + gap;
    }
    return y - gap;
  }

  function iconList(s, items, icon) {
    const { icon: side, row } = s.M, { x0, words } = centred(s, side + 9, s.widest(items.map((x) => x.label))), left = x0 + side + 9;
    let y = 0;
    items.forEach((x, i) => {
      const r = s.wrap(x.label, words), h = Math.max(side, r.H);
      s.shapes.push({ t: 'icon', x: x0, y: y + (h - side) / 2, s: side, paths: icon(x.icon).paths, fill: INK });
      s.place(left, y, words, h, i);
      s.text(r, left, y + (h - r.h) / 2, 'start', i);
      y += h + row;
    });
    return y - row;
  }

  const WAYS = {
    steps: (v, narrow) => (narrow ? [1] : columns(v.length, 4)).map((c) => (s) => rowsOfBoxes(s, v, c)),
    cycle: (v, narrow) => (narrow ? [(s) => loop(s, v)] : [0.3, 0.36, 0.42, 0.46].map((p) => (s) => ring(s, v, p))),
    comparison: (v) => [[false, false], [true, false], [false, true], [true, true]].map(([f, t]) => (s) => table(s, v, f, t)),
    timeline: (v, narrow) => [...(narrow || v.length > 5 ? [] : [(s) => across(s, v)]), (s) => down(s, v, true, s.M.row), (s) => down(s, v, false, s.M.row), (s) => down(s, v, false, 5)],
    tree: (v, narrow) => [...(narrow ? [] : [(s) => chart(s, v)]), (s) => branches(s, v)],
    matrix: (v) => [(s) => quarters(s, v)],
    pyramid: (v) => [0.42, 0.32].map((p) => (s) => pyramid(s, v, p)),
    venn: (v) => [...[0.22, 0.25, null].map((p) => (s) => circles(s, v, p, false)), Object.assign((s) => circles(s, v, null, true), { last: true })],
    bars: (v) => [(s) => columnsUp(s, v), (s) => barsRight(s, v, true), (s) => barsRight(s, v, false)],
    numbers: (v) => columns(v.length, v.length === 4 ? 2 : 3).map((c) => (s) => cards(s, v, c)),
    icons: (v, narrow, icon) => [(s) => iconList(s, v, icon)]
  };

  /* ── Curly quotes ── */

  /**
   * A copy of the items with curly quotes: the one rule of js/shared/md-grammar.js, each text a paragraph of its own.
   * The figure itself never changes. The name of an icon is no text. A unit stands after a number, so it is read
   * after a digit: 12" keeps its straight mark, as in the text of the book.
   */
  function curled(type, items) {
    const curl = root.kdpMdGrammar.curl;
    if (type === 'bars') return { unit: curl(`0${items.unit}`).slice(1), bars: items.bars.map((b) => ({ ...b, label: curl(b.label) })) };
    const deepCurl = (v) => (typeof v === 'string' ? curl(v) : Array.isArray(v) ? v.map(deepCurl)
      : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'icon' ? x : deepCurl(x)])));
    return deepCurl(items);
  }

  /* ── The choice ── */

  function layout(figure, { mode = 'print', width, height, fonts, icon }) {
    const narrow = mode === 'narrow', M = MODES[narrow ? 'narrow' : 'print'];
    if (!figure || !Object.prototype.hasOwnProperty.call(WAYS, figure.type) || (narrow && figure.type === 'comparison')) return null;
    const W = narrow ? NARROW.width : width, full = narrow ? NARROW.height : height - CAPTION, half = narrow ? full : height / 2;
    const get = icon || root.kdpFigureIcons.get;
    const ways = WAYS[figure.type](curled(figure.type, figure.items), narrow, get), least = M.sizes[M.sizes.length - 1];
    const cache = new Map();
    const run = (way, size, cap) => {
      const key = `${ways.indexOf(way)} ${size} ${cap}`;
      if (!cache.has(key)) {
        const s = sheet(M, W, size, fonts, cap), h = way(s);
        cache.set(key, h === null ? null : { s, h: h + M.line, size, rank: s.bad ? 2 : way.last ? 1 : 0 });
      }
      return cache.get(key);
    };
    const done = (r, room) => finish(figure.type, mode, W, r, room);
    // rank 0: every word whole and in its own place; 1: a Venn with its words in a list; 2: words that break, many short lines.
    for (const rank of [0, 1, 2]) {
      for (const size of M.sizes) for (const way of ways) { const r = run(way, size, half); if (r && r.rank <= rank && r.h <= half) return done(r, 'half'); }
      const tall = ways.map((way) => run(way, least, full)).filter((r) => r && r.rank <= rank && r.h <= full).sort((a, b) => a.h - b.h)[0];
      if (tall) return done(tall, 'page');
    }
    return done(ways.map((way) => run(way, least, full)).filter(Boolean).sort((a, b) => a.h - b.h)[0], 'over');
  }

  const q = (v) => Math.round(v * 1000) / 1000 + 0;
  /** Half a line of room on every side, and short numbers. */
  function finish(type, mode, W, { s, h, size }, room) {
    const e = s.M.line / 2, at = (v) => q(v + e);
    const shapes = s.shapes.map((x) => (x.pts ? { ...x, pts: x.pts.map((p) => [at(p[0]), at(p[1])]) }
      : { ...x, x: at(x.x), y: at(x.y), ...(x.w === undefined ? {} : { w: q(x.w) }), ...(x.h === undefined ? {} : { h: q(x.h) }), ...(x.t === 'circle' ? { r: q(x.r) } : {}) }));
    return { type, mode, w: q(W), h: q(h), size, room, fits: room !== 'over', broken: !!s.broken, shapes,
      boxes: s.boxes.map((b) => ({ x: at(b.x), y: at(b.y), w: q(b.w), h: q(b.h), entry: b.entry })) };
  }

  function page(trim) {
    const F = root.kdpFormatRules, { w, h } = F.trimSize(trim), m = F.layout(trim).margin;
    return { width: q((w - m.inside - m.outside) * 72), height: q((h - m.top - m.bottom) * 72) };
  }

  root.kdpFigureLayout = Object.freeze({ layout, page, measure, wrap, ROOM, CAPTION, NARROW, MODES });
})(globalThis);
