/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: Split cover, the mapper (E21 Part 3: geometry; Part 4: text; E21.1 Part 1: any size)
   /js/cover/import-map.js   (pure, no DOM; tested by tests/cover-import-map.test.js)

   Turns the reader's parts (import-pdf.js) and the book's size into 09 layers.
   Plan §2 mapper rules (Claude chat F2, F4, F6):
   - crop marks: a page larger than trim + bleed with the same margin on all 4 sides
     (±1 pt, judged by the page size) is cut; every part fully outside the bleed box is
     dropped, so crop-mark lines never become shapes;
   - E21.1 any size (plan docs/reviews/2026-12-09-e21-1-plan.md §2): fitOf picks exact (the book's size ±1 pt, or the
     crop marks above; both kept as they were, but the marks must agree when they can be read), else crop marks of any size (marksCut: the
     trim from the marks, + 9 pt bleed), else a fit: front or full by the page's shape, one scale s = cover height /
     page height. Full: the PDF's spine after scaling clamped to 0 to bSp + 18 pt, each half anchored at its fold,
     the spine stretched; extra width goes past the outer edges. Front: centered on the front panel with bleed.
     In a fit, circles, rings, text, pictures and baked parts move by their center and scale by s; rects and free
     shapes crossing the spine stretch. Notes (warn), in order: pages, margins, size, front, bleed, spine;
   - spine: when the PDF's spine differs, an own x map: the back stays, the front moves by
     the difference, only shapes that cross into the spine stretch, text centered on the
     spine stays centered and is never stretched, pictures keep their crop; an amber
     warning with the PDF's page count;
   - shapes: grouped by MCID (else form XObject, else one per path), only parts painted one
     after the other, one layer per group and fill; rect, circle, ring (a stroke clipped to
     its own circle: half the width, box inset a quarter), else a free shape (`path`)
     through kdpCover.shapes.pathSplit;
   - pictures: a circle clip → mask 'circle' + crop; a rect clip that cuts → crop; other
     clips and soft masks → baked; Canva shadow rasters removed (find-out §4);
   - parts 09 can't hold (gradients, patterns, skewed text…) → baked, counted;
   - a full-page flat fill painted first → the Background color; z-order = paint order;
   - caps: 200 layers, model.fits (512 KB).
   E21.2 (plan docs/reviews/2026-12-09-e21-2-plan.md §2, §3; review F1, F2, R1 to R5), after the drops above:
   - hidden: a part with alpha 0 (the reader's ca, or CA for a stroke-only path) is dropped and counted (summary.hidden,
     only when > 0); an all-transparent picture (alphaMax 0) is not;
   - spaces: a text run of only white space is dropped (Canva paints each space as its own run, in another font);
   - lines (`lines`): word runs on one line join in paint order (rules at `lines`); a joined line is one text item at its
     first member, `jobs.text.parts` = its members; a line 09 cannot hold is baked whole; marks see whole lines;
   - the net (`net`): over 200 items, runs of small items (≤ 1 % of the bleed box, same MCID or form, one side of
     the folds) become baked pictures until 180 or fewer; text-free runs first; never pictures, baked parts or marked
     text. Note `{ code: 'net', n, m }` last in warn; net pictures are not in summary.baked. Still over 200: the caps
     error. The 512 KB cap stays an error.
   Text (Part 4) keeps its baseline. Its font: the same family when it is one of our 300
   (font-catalog.js); else the name stem (Condensed, Ethiopic, Display, Text, Pro… dropped);
   else, of the first 5 families of the same group (Serif, Sans…, from the name; Sans when
   the name says nothing), the one whose measured runs are closest to the PDF widths
   (Claude chat, STOP 4 point 1; ties: catalog order). Its size is lowered (never raised, never
   under 7 pt unless the PDF's was) in 0.1 pt steps until the measured run fits the PDF
   width; within 0.5 % the size stays and the box takes the measured width. placeText puts
   the baseline back after the swap. summary.swaps: one line per swapped PDF font,
   "<PDF font> → <our font>." with " (smaller size to keep the width)" before the stop when a
   run of it got smaller. Marks: a run (or 2 adjacent runs, same font and color → title +
   titlerest) whose folded words (checks.fold, as C1b) are the book's title, subtitle or pen
   name gets that src (one each; the larger run first); else src null. summary.src lists them.
   opts.measure(font, weight, sizePx, text) → px (fixed widths in Deno, kdpCover.fonts.measure
   in the browser, after fontsNeeded's faces are loaded). Without it: no size fit, and the
   first candidate.

   Baked parts and pictures carry no pixels here: `jobs` tells the panel (Part 5) what to
   draw and upload. jobs.pics: { id, pix } (the reader's picture index); jobs.bake: { id,
   parts (reader part indices), box (PDF page pt, before the cut) }; jobs.text: { id, part,
   font (the reader's font key), base [x, y] (baseline start, board px), w, rot, match
   ('exact' | 'stem' | 'group' | 'none'), size0 (the PDF size) }.

   kdpCover.importMap.map(read, book, opts) →
     { ok: true, layers, bg, summary, warn, jobs } or { ok: false, error, … }
     error: a reader error (passed on), 'broken' (a page side 0 or not a number), 'empty', 'caps' (reason, n | bytes)
     warn: { code: 'pages', n } | { code: 'margins' } (gate 2 G3) | { code: 'size', pdf: { w, h }, cover: { w, h } } (in) | { code: 'front' } | { code: 'bleed' }
       | { code: 'spine', pdfPages, bookPages } | { code: 'net', n, m } (E21.2); summary.page: { pages, w, h (in, after the cut), bleed }
     book: { fmt: { trim, pages, paper }, title, subtitle, pen }; opts.firstId: the first layer id (default 1),
     opts.measure (above)
   kdpCover.importMap.fontsNeeded(read)    → [{ family, weight }]: every face the text may get (load before measuring)
   kdpCover.importMap.fitOf(page, fmt, parts) → { cut: [x0, y0, x1, y1], mode: 'exact' | 'wrap' | 'front', s, fL, fR, pSp, notes }
                                             (pt; fL, fR, pSp: the PDF's spine after the cut and the scale; null for front) or { error: 'broken' }
   kdpCover.importMap.inches(pt)           → inches, 2 decimals (String() drops a trailing zero)
   kdpCover.importMap.shadows(read, ref)   → the reader indices of the shadow rasters (ref: the area "5 %" is of; default the page)
   kdpCover.importMap.placeText(l, base)   → l with x, y set so its baseline starts at base
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});

  const PT = 70 / 72;            // board px per pt
  const BLEED = 9;               // pt, 0.125 in
  const TOL = 1;                 // pt, size checks and crop margins
  const SW_MAX = 20;             // pt, the 09 border range
  const SIZE = [6, 160];         // pt, the 09 text size range
  const BAKE_PPI = 300;
  const HEX = /^#[0-9A-F]{6}$/;   // a text layer's color (model.js normalize)
  const PLACEHOLDER_FONT = 'IBM Plex Sans';   // only when the font catalog is not loaded
  const MIN_PT = 7;              // KDP: no text under 7 pt (a run already smaller keeps its size)
  const FIT_TOL = 0.005;         // within 0.5 % the size stays; the box takes the measured width
  const CANDIDATES = 5;          // the first families of a group, by popularity (catalog order)
  // KDP paperback trims (in), for naming the PDF's trim when it is wrong
  const KDP_TRIMS = ['5x8', '5.06x7.81', '5.25x8', '5.5x8.5', '6x9', '6.14x9.21', '6.69x9.61', '7x10', '7.44x9.69', '7.5x9.25',
    '8x10', '8.25x6', '8.25x8.25', '8.5x8.5', '8.5x11', '8.27x11.69', '8.25x11'];

  const r3 = (v) => { const x = Math.round(v * 1000) / 1000; return x === 0 ? 0 : x; };
  const near = (a, b, t) => Math.abs(a - b) <= t;
  const area = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const meet = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  const perPagePt = (paper) => root.kdpFormatRules.SPINE_PER_PAGE[paper === 'cream' ? 'cream' : 'white'] * 72;

  const inches = (pt) => Math.round(pt / 72 * 100) / 100;   // the inch words: 2 decimals, String() drops a trailing zero
  const kdpH = (h) => KDP_TRIMS.some((t) => near(h, Number(t.split('x')[1]) * 72, TOL));

  /* ── E21.1 crop marks of any size (plan §2.2, R1): thin straight lines (width ≤ 2 pt, length ≤ 72 pt, level or
     upright) fully outside the box of every other part; at least 4 of them in 2 or more of its corners (within 72 pt
     of a corner both ways). Their positions are the trim: x from the upright ones, y from the level ones, the same on
     each side within 1 pt. The cut is the trim plus KDP's 9 pt bleed when the other parts reach past the trim on all
     4 sides, else the trim; every mark must lie fully outside it. E21.1 3b (S1): the trim must lie inside the page
     (0 ≤ x0 < x1 ≤ page w, 0 ≤ y0 < y1 ≤ page h), so the cut is always a real box. → { cut: [x0, y0, x1, y1], n } or null ── */
  function marksCut(page, parts) {
    const NUM = '(-?\\d+(?:\\.\\d+)?(?:e-?\\d+)?)', LINE = new RegExp(`^M ${NUM} ${NUM} L ${NUM} ${NUM}$`);
    const cand = [], other = [];
    for (const p of parts) {
      const m = p.kind === 'path' && p.stroke && !p.fill && !p.pat && p.lw <= 2 ? LINE.exec(String(p.d).trim()) : null;
      const [x0, y0, x1, y1] = m ? m.slice(1).map(Number) : [];
      const up = m && x0 === x1, level = m && y0 === y1;
      if (m && (up !== level) && Math.hypot(x1 - x0, y1 - y0) <= 72) cand.push({ up, at: up ? x0 : y0, box: p.box });
      else other.push(p);
    }
    if (cand.length < 4 || !other.length) return null;
    const O = other.reduce((b, p) => [Math.min(b[0], p.box[0]), Math.min(b[1], p.box[1]), Math.max(b[2], p.box[2]), Math.max(b[3], p.box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
    const out = (b, x) => b[2] <= x[0] + 0.01 || b[0] >= x[2] - 0.01 || b[3] <= x[1] + 0.01 || b[1] >= x[3] - 0.01;
    const marks = cand.filter((c) => out(c.box, O));
    const side = { l: [], r: [], t: [], b: [] }, corners = new Set();
    for (const c of marks) {
      const cx = (c.box[0] + c.box[2]) / 2, cy = (c.box[1] + c.box[3]) / 2;
      const k = [[0, 1, 'tl'], [2, 1, 'tr'], [0, 3, 'bl'], [2, 3, 'br']].find(([i, j]) => Math.abs(cx - O[i]) <= 72 && Math.abs(cy - O[j]) <= 72);
      if (!k) continue;
      corners.add(k[2]);
      side[c.up ? k[2][1] : k[2][0]].push(c.at);
    }
    const n = side.l.length + side.r.length + side.t.length + side.b.length;
    const one = (v) => (v.length && Math.max(...v) - Math.min(...v) <= TOL ? v[0] : null);
    const T = [one(side.l), one(side.t), one(side.r), one(side.b)];
    if (n < 4 || corners.size < 2 || T.some((v) => v == null) || T[0] >= T[2] || T[1] >= T[3]) return null;
    if (!(T.every(Number.isFinite) && T[0] >= 0 && T[1] >= 0 && T[2] <= page.w && T[3] <= page.h)) return null;   // 3b S1: a trim outside the page is no trim
    const b = O[0] < T[0] - TOL && O[1] < T[1] - TOL && O[2] > T[2] + TOL && O[3] > T[3] + TOL ? BLEED : 0;
    const cut = [Math.max(0, T[0] - b), Math.max(0, T[1] - b), Math.min(page.w, T[2] + b), Math.min(page.h, T[3] + b)];
    return marks.every((c) => out(c.box, cut)) ? { cut, n: marks.length } : null;
  }

  /* ── E21.1 the fit (plan §2): exact (today's two branches, kept), then crop marks of any size, then the fit ── */
  function fitOf(page, fmt, parts) {
    const f = C.geo.normalizeFmt(fmt);
    const [tw, th] = f.trim.split('x').map(Number);
    const TW = tw * 72, TH = th * 72, per = perPagePt(f.paper), sp = f.pages * per, spMax = C.geo.PAGES_MAX * per;
    const W = page && page.w, H = page && page.h;
    if (!(Number.isFinite(W) && Number.isFinite(H) && W > 0 && H > 0)) return { error: 'broken' };
    const Hb = TH + 2 * BLEED, Wb = 2 * TW + 2 * BLEED + sp, foldL = BLEED + TW;
    const spineOk = (s) => s >= -TOL && s <= spMax + TOL;
    const ps = parts || [], mc = marksCut(page, ps);
    // gate 2 G3: a cut at crop marks whose margins differ by more than 1 pt gets the margins note
    const mg = mc ? [mc.cut[0], mc.cut[1], W - mc.cut[2], H - mc.cut[3]] : [0];
    const uneven = Math.max(...mg) - Math.min(...mg) > TOL ? [{ code: 'margins' }] : [];
    const exact = (cut, s, first) => {
      const pSp = Math.max(0, s), notes = first || [];
      if (Math.abs(sp - pSp) > 0.01) {   // the spine note (93b), as the E21 map gave it
        const pages = Math.round(pSp / per);
        if (pages !== f.pages) notes.push({ code: 'spine', pdfPages: pages, bookPages: f.pages });
      }
      return { cut, mode: 'exact', s: 1, fL: foldL, fR: foldL + pSp, pSp, notes };
    };
    // 1. exact: today's code. The equal-margin crop marks now also need the marks, when they can be read, to agree.
    if (near(H, TH + 2 * BLEED, TOL)) {
      const s = W - 2 * TW - 2 * BLEED;
      if (spineOk(s)) return exact([0, 0, W, H], s);
    } else if (H > TH + 2 * BLEED + TOL) {
      // crop marks: the same margin on all 4 sides; the height gives it, the spine must still fit.
      // The size alone can't tell a margin from a bigger trim, so the page must also show marks:
      // at least 1 part fully outside the bleed box, and no part reaching more than half the margin past it.
      const m = (H - TH - 2 * BLEED) / 2, s = W - 2 * m - 2 * TW - 2 * BLEED, bb = [m, m, W - m, H - m];
      const out = (b) => b[2] <= bb[0] + 0.01 || b[0] >= bb[2] - 0.01 || b[3] <= bb[1] + 0.01 || b[1] >= bb[3] - 0.01;
      const within = (b) => b[0] >= bb[0] - m / 2 && b[1] >= bb[1] - m / 2 && b[2] <= bb[2] + m / 2 && b[3] <= bb[3] + m / 2;
      const agree = !mc || mc.cut.every((v, i) => near(v, bb[i], TOL));
      if (spineOk(s) && agree && ps.some((p) => out(p.box)) && ps.every((p) => out(p.box) || within(p.box))) return exact([m, m, W - m, H - m], s);
    }
    // 2. crop marks of any size: the cut page goes through 1, then 3
    const cut = mc ? mc.cut : [0, 0, W, H], Wp = cut[2] - cut[0], Hp = cut[3] - cut[1];
    if (!(cut.every(Number.isFinite) && Wp > 0 && Hp > 0)) return { error: 'broken' };   // 3b S1: never a cut that is not a real box
    if (mc && near(Hp, Hb, TOL) && spineOk(Wp - 2 * TW - 2 * BLEED)) return exact(cut, Wp - 2 * TW - 2 * BLEED, uneven);
    // 3. the fit: front or full by the shape; one scale from the height (a page without bleed is fitted to the bleed edge)
    const r = Wp / Hp, s = Hb / Hp, notes = uneven;
    if (!(Number.isFinite(s) && s > 0)) return { error: 'broken' };   // 3b S1: one scale, finite and above 0
    const front = Math.abs(r - (TW + BLEED) / Hb) < Math.abs(r - Wb / Hb);
    let fL = null, fR = null, pSp = null;
    if (front) notes.push({ code: 'front' });
    else {
      const raw = Wp * s - 2 * (TW + BLEED);
      pSp = Math.min(Math.max(raw, 0), sp + 2 * BLEED);   // F1: the extra width goes past the outer edges, never into the spine
      fL = (Wp * s - pSp) / 2; fR = fL + pSp;
      // the size note, unless the page is the book's trim without bleed and its spine needs no clamp
      if (!(near(Hp, TH, TOL) && raw >= -TOL && raw <= sp + 2 * BLEED + TOL)) notes.push({ code: 'size', pdf: { w: inches(Wp), h: inches(Hp) }, cover: { w: inches(Wb), h: inches(Hb) } });
    }
    if (near(Hp, TH, TOL) || (!kdpH(Hp - 2 * BLEED) && kdpH(Hp))) notes.push({ code: 'bleed' });   // today's no-bleed rule
    return { cut, mode: front ? 'front' : 'wrap', s, fL, fR, pSp, notes };
  }

  /* ── Shadow rasters (find-out §4): RGBA, alpha ≤ 50 %, about 96 ppi, no clip, under 5 % of the
     page, covering > 50 % of the text run painted right after it. ── */
  function shadows(read, ref) {
    const P = read.parts, out = [];
    P.forEach((p, i) => {
      if (p.kind !== 'image' || !p.rgba || p.alphaMax > 128 || Math.abs(p.ppi - 96) > 12 || p.clip.length) return;
      if (area(p.box) >= (ref ? 0.05 * ref : 0.05 * read.page.w * read.page.h)) return;   // E21.1: ref = the cover's area in PDF pt (a fit)
      const t = P[i + 1];
      if (!t || t.kind !== 'text') return;
      if (area(meet(p.box, t.box)) > 0.5 * area(t.box)) out.push(i);
    });
    return out;
  }

  /* ── Path geometry (the reader writes absolute M L C Z, 2 decimals) ── */
  function segs(d) {
    const tok = String(d).match(/[MLCQZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || [];
    const need = { M: 2, L: 2, C: 6, Q: 4 };
    const out = [];
    let op = null, k = 0;
    while (k < tok.length) {
      const t = tok[k];
      if (/^[MLCQZ]$/i.test(t)) { op = t.toUpperCase(); k++; if (op === 'Z') { out.push({ op: 'Z', pts: [] }); op = null; } continue; }
      if (!op || k + need[op] > tok.length) break;   // a number with no command, or a cut-off command: stop
      const n = tok.slice(k, k + need[op]).map(Number), pts = [];
      for (let j = 0; j < n.length; j += 2) pts.push([n[j], n[j + 1]]);
      out.push({ op, pts });
      k += need[op];
      if (op === 'M') op = 'L';   // numbers after a move are lines
    }
    return out;
  }
  function segBox(s) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const g of s) for (const p of g.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    return [x0, y0, x1, y1];
  }
  /** An axis-aligned 4-line closed path → its box, else null. */
  function rectOf(d) {
    const s = segs(d);
    if (!s.length || s[0].op !== 'M' || s.filter((g) => g.op === 'M').length !== 1) return null;
    const pts = [s[0].pts[0]];
    for (const g of s.slice(1)) { if (g.op === 'L') pts.push(g.pts[0]); else if (g.op !== 'Z') return null; }
    if (pts.length === 5 && near(pts[4][0], pts[0][0], 0.01) && near(pts[4][1], pts[0][1], 0.01)) pts.pop();
    if (pts.length !== 4) return null;
    for (let i = 0; i < 4; i++) {
      const a = pts[i], b = pts[(i + 1) % 4];
      if (!near(a[0], b[0], 0.01) && !near(a[1], b[1], 0.01)) return null;
    }
    const b = segBox(s);
    return b[2] - b[0] > 0.01 && b[3] - b[1] > 0.01 ? b : null;
  }
  /** A 4-cubic circle or ellipse → its box, else null: each end on the middle of a box side, each control on a side. */
  function circleOf(d) {
    const s = segs(d);
    if (s.length < 5 || s[0].op !== 'M' || s.slice(1, 5).some((g) => g.op !== 'C') || s.slice(5).some((g) => g.op !== 'Z')) return null;
    const b = segBox(s), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, t = Math.max(0.05, 0.01 * Math.max(b[2] - b[0], b[3] - b[1]));
    if (!(b[2] - b[0] > 0.01 && b[3] - b[1] > 0.01)) return null;
    const mid = (p) => (near(p[0], cx, t) && (near(p[1], b[1], t) || near(p[1], b[3], t))) || (near(p[1], cy, t) && (near(p[0], b[0], t) || near(p[0], b[2], t)));
    const side = (p) => near(p[0], b[0], t) || near(p[0], b[2], t) || near(p[1], b[1], t) || near(p[1], b[3], t);
    const ends = [s[0].pts[0], ...s.slice(1, 5).map((g) => g.pts[2])];
    if (!ends.every(mid) || !near(ends[4][0], ends[0][0], t) || !near(ends[4][1], ends[0][1], t)) return null;
    return s.slice(1, 5).every((g) => side(g.pts[0]) && side(g.pts[1])) ? b : null;
  }
  /** A path string in a box → the same path in 24 × 24 units of that box (3 decimals). */
  function toUnits(d, b) {
    const sx = 24 / Math.max(1e-6, b[2] - b[0]), sy = 24 / Math.max(1e-6, b[3] - b[1]);
    const f = (v) => { const x = +v.toFixed(3); return Object.is(x, -0) ? 0 : x; };
    return segs(d).map((g) => (g.op === 'Z' ? 'Z' : g.op + g.pts.map((p) => f((p[0] - b[0]) * sx) + ' ' + f((p[1] - b[1]) * sy)).join(' '))).join(' ');
  }

  /* ── Text position ── */
  /** The layer's box so that its one line's baseline starts at base (board px), turned by l.rot about the box center. */
  function placeText(l, base) {
    const m = C.textlayout.metricsOf(l.font, l.weight), p = l.size * PT, h = p * C.textlayout.LINE;
    const lead = (h - (m.asc + m.desc) * p) / 2, off = lead + m.asc * p;
    const a = (l.rot || 0) * Math.PI / 180, ux = -l.w / 2, uy = off - h / 2;
    const cx = base[0] - (ux * Math.cos(a) - uy * Math.sin(a)), cy = base[1] - (ux * Math.sin(a) + uy * Math.cos(a));
    return Object.assign(l, { x: r3(cx - l.w / 2), y: r3(cy - h / 2) });
  }

  /* ── Text: font match (E21 Part 4) ── */
  // words a family name loses on the way to its stem: widths, scripts, optical sizes, styles
  const STEM = new Set(('condensed semicondensed extracondensed ultracondensed compressed narrow expanded extended wide semi extra ultra '
    + 'display text pro std lt mt sc caption subhead book ethiopic armenian georgian hebrew arabic thai lao khmer myanmar sinhala devanagari '
    + 'bengali tamil telugu kannada malayalam gujarati gurmukhi cherokee jp kr tc hk cjk').split(' '));
  const STYLE = new Set('thin hairline extralight ultralight light regular normal medium semibold demibold bold extrabold ultrabold black heavy italic oblique'.split(' '));
  const WEIGHT_WORD = { 400: '', 600: ' Semibold', 700: ' Bold' };   // as the 09 text bar names them
  const camel = (s) => String(s || '').replace(/^[A-Z]{6}\+/, '').split('-')[0].replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  /** The PDF font's family, without style words at its end ("Lora SemiBold" → "Lora"); a PostScript name split at capitals. */
  function pdfFamily(f) {
    const w = String(f.family || f.tfamily || camel(f.ps) || camel(f.pdf) || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    while (w.length > 1 && STYLE.has(w[w.length - 1].toLowerCase())) w.pop();
    return w.join(' ');
  }
  /** The name shown in the swap list: the full name, without a trailing "Regular". */
  const pdfName = (f) => String(f.full || [pdfFamily(f), f.sub].filter(Boolean).join(' ') || f.ps || 'A PDF font').replace(/\s+/g, ' ').replace(/ Regular$/i, '').trim();
  function pdfWeight(f) {
    const s = [f.sub, f.full, f.ps].filter(Boolean).join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').toLowerCase()
      .replace(/\b(semi|demi|extra|ultra) bold\b/g, '$1bold');
    if (/\b(semibold|demibold)\b/.test(s)) return 600;
    if (/\b(bold|extrabold|ultrabold|black|heavy)\b/.test(s)) return 700;
    if (/\bmedium\b/.test(s)) return 500;
    return f.bold ? 700 : 400;
  }
  function groupOf(name) {
    const n = String(name);
    if (/\bmono\b|code|courier|typewriter/i.test(n)) return 'Mono';
    if (/\bsans\b|grotesk|grotesque|gothic|helvetica|arial/i.test(n)) return 'Sans';
    if (/serif|slab|times|garamond|baskerville|georgia|roman|caslon|bodoni|didot|antiqua/i.test(n)) return 'Serif';
    if (/script|hand|brush|callig/i.test(n)) return 'Script';
    if (/display|poster|headline/i.test(n)) return 'Display';
    return 'Sans';
  }
  let CAT = null, CAT_SRC = null;
  function catalog() {
    if (!Array.isArray(C.fontCatalog)) return null;
    if (CAT_SRC !== C.fontCatalog) { CAT = new Map(C.fontCatalog.map((r) => [r[0].toLowerCase(), r])); CAT_SRC = C.fontCatalog; }
    return CAT;
  }
  /** The nearest weight the family has (500 and up: the heavier on a tie, as kdpCover.fonts.snap). */
  function snapW(row, w) {
    const ws = Object.keys(row[4]).map(Number);
    if (ws.includes(w)) return w;
    return ws.sort((a, b) => (Math.abs(a - w) - Math.abs(b - w)) || (w >= 500 ? b - a : a - b))[0];
  }
  /** The catalog rows a PDF font may become: one (exact, stem) or the first CANDIDATES of its group. */
  function candidates(f) {
    const cat = catalog();
    if (!cat) return null;
    const fam = pdfFamily(f), words = fam.split(' ').filter(Boolean), w0 = pdfWeight(f);
    const get = (ws) => (ws.length ? cat.get(ws.join(' ').toLowerCase()) : null);
    let row = get(words);
    if (row) return { match: 'exact', rows: [row], w0 };
    const stem = (x) => STEM.has(x.toLowerCase());
    const ws = words.slice();
    while (ws.length > 1 && stem(ws[ws.length - 1])) { ws.pop(); if ((row = get(ws))) return { match: 'stem', rows: [row], w0 }; }
    if ((row = get(words.filter((x) => !stem(x))))) return { match: 'stem', rows: [row], w0 };
    const g = groupOf(fam);
    return { match: 'group', rows: C.fontCatalog.filter((r) => r[1] === g).slice(0, CANDIDATES), w0 };
  }
  /** Every face the text of a read may get: load them before measuring. */
  function fontsNeeded(read) {
    const out = [], seen = new Set(), keys = new Set();
    for (const p of (read && read.parts) || []) if (p.kind === 'text' && p.font != null) keys.add(p.font);
    for (const k of keys) {
      const c = candidates((read.fonts && read.fonts[k]) || {});
      if (!c) continue;
      for (const r of c.rows) {
        const w = snapW(r, c.w0), id = r[0] + '|' + w;
        if (!seen.has(id)) { seen.add(id); out.push({ family: r[0], weight: w }); }
      }
    }
    return out;
  }
  /** One match per PDF font: the candidate whose measured runs (their own text, at the PDF size) are closest to the PDF
      widths (the sum of the differences over its runs; ties: catalog order); without a measure, the first. */
  function chooseFonts(read, runs, meas) {
    const out = new Map();
    for (const p of runs) {
      if (out.has(p.font)) continue;
      const f = (read.fonts && read.fonts[p.font]) || {}, c = candidates(f);
      if (!c) { out.set(p.font, { family: PLACEHOLDER_FONT, weight: 400, match: 'none', pdf: pdfName(f) }); continue; }
      const mine = runs.filter((q) => q.font === p.font);
      let best = c.rows[0], bestW = Infinity;
      if (meas && c.rows.length > 1) {
        for (const r of c.rows) {
          const w = snapW(r, c.w0), sum = mine.reduce((n, q) => n + Math.abs(meas(r[0], w, q.size * PT, String(q.str).replace(/ +$/, '')) / PT - Math.max(0, q.w - (q.trail || 0))), 0);
          if (sum < bestW - 1e-9) { best = r; bestW = sum; }
        }
      }
      out.set(p.font, { family: best[0], weight: snapW(best, c.w0), match: c.match, pdf: pdfName(f) });
    }
    return out;
  }
  /** Size fit: the PDF size, or the largest 0.1 pt step under it whose measured run fits the PDF width. */
  function fitSize(p, font, weight, meas) {
    const s0 = String(p.str).replace(/ +$/, ''), target = Math.max(0, p.w - (p.trail || 0));
    if (!meas || !s0) return { size: p.size, need: 0 };
    const at = (z) => meas(font, weight, z * PT, s0) / PT;
    let size = p.size;
    const w0 = at(size);
    if (w0 > target * (1 + FIT_TOL) && w0 > 0) {
      const floor = Math.min(p.size, MIN_PT), r1 = (z) => Math.round(z * 10) / 10;
      let z = Math.min(r1(Math.floor(size * target / w0 * 10) / 10), r1(size - 0.1));
      while (z > floor && at(z) > target) z = r1(z - 0.1);
      while (r1(z + 0.1) < size && at(r1(z + 0.1)) <= target) z = r1(z + 0.1);
      size = Math.max(floor, z);
    }
    return { size, need: Math.ceil(at(size) * PT * 1000) / 1000 };
  }
  /** Marks: which text item gets title, titlerest, subtitle or pen (C1b's fold: case and white space). */
  function marksFor(texts, book) {
    const fold = (C.checks && C.checks.fold) || ((s) => String(s == null ? '' : s).toUpperCase().replace(/\s+/g, ' ').trim());
    const src = new Map(), B = book || {}, taken = (t) => src.has(t);
    const one = (k) => {
      const want = fold(B[k]);
      if (!want) return false;
      const hit = texts.filter((t) => !taken(t) && fold(t.p.str) === want).sort((a, b) => b.p.size - a.p.size)[0];
      if (hit) src.set(hit, k);
      return !!hit;
    };
    if (!one('title') && fold(B.title)) {
      for (let i = 0; i + 1 < texts.length; i++) {
        const a = texts[i], b = texts[i + 1];
        if (taken(a) || taken(b) || a.p.font !== b.p.font || String(a.p.color).toUpperCase() !== String(b.p.color).toUpperCase()) continue;
        if (fold(String(a.p.str) + ' ' + String(b.p.str)) === fold(B.title)) { src.set(a, 'title'); src.set(b, 'titlerest'); break; }
      }
    }
    one('subtitle');
    one('pen');
    return src;
  }
  const rotN = (r) => { let x = ((Number(r) || 0) % 360 + 360) % 360; if (x > 180) x -= 360; return r3(x); };

  /* ── E21.2 text lines (plan docs/reviews/2026-12-09-e21-2-plan.md §2) ── */
  const isSpace = (p) => p.kind === 'text' && /^\s+$/.test(String(p.str));
  const dirOf = (p) => { const a = (Number(p.rot) || 0) * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };
  /** From the end of line q to the start of run p, on q's direction (pt): [along, across]. */
  function gapOf(q, p) {
    const [ux, uy] = dirOf(q), dx = p.x - q.x2, dy = p.y - q.y2;
    return [dx * ux + dy * uy, Math.abs(dx * uy - dy * ux)];
  }
  /** One space's width from a space-only run, or null (no width). */
  const spaceW = (s) => { const v = s.w / String(s.str).length; return Number.isFinite(v) && v > 0 ? v : null; };
  /**
   * Drops the space-only runs (into drop) and joins word runs on one line, in paint order: run p joins line q when q is
   * the kept part just before it, with the same font, size (±0.01), color, mode, skew, alpha, clips, hs, mirror and
   * angle (±0.1°), its start within 0.5 pt of q's baseline, and its gap along the line ≥ −0.15 em and under 3 × sw when
   * a space run lay between them, else under 1.5 × sw. sw: the space run's width when it has p's size (±0.01), else
   * the line's last space run of its size (review P1-a), else 0.25 em. The text stays ≤ CAPS.text characters.
   * Returns Map(first member's index → the line: the reader's run with str, x2, y2, w, trail, box, ops, oi and
   * members joined); only lines of 2 or more members; the other members go into drop.
   */
  function lines(P, drop) {
    const out = new Map(), MAX = C.model.CAPS.text;
    let q = null, sp = null;   // the current line; the space run painted after it (on its line)
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (drop.has(i)) continue;
      if (isSpace(p)) {
        drop.add(i);
        if (q && Math.abs(q.rot - p.rot) <= 0.1) {
          const [along, across] = gapOf(q, p);
          if (across <= 0.5 && along >= -0.15 * q.size) { sp = p; if (Math.abs(p.size - q.size) <= 0.01 && spaceW(p)) q.sw = spaceW(p); }
        }
        continue;
      }
      if (q && p.kind === 'text' && p.font === q.font && Math.abs(p.size - q.size) <= 0.01 && p.color === q.color && p.mode === q.mode
        && p.skew === q.skew && p.alpha === q.alpha && p.clip.join() === q.clip.join() && Math.abs((p.hs || 1) - (q.hs || 1)) <= 0.001
        && !!p.mirror === !!q.mirror && Math.abs(p.rot - q.rot) <= 0.1) {
        const [along, across] = gapOf(q, p);
        const sw = (sp && Math.abs(sp.size - p.size) <= 0.01 && spaceW(sp)) || q.sw || 0.25 * p.size;
        const gap = (sp || along > 0.1 * p.size) && !/\s$/.test(q.str) && !/^\s/.test(p.str) ? ' ' : '';
        const str = q.str + gap + p.str;
        if (across <= 0.5 && along >= -0.15 * p.size && along < (sp ? 3 : 1.5) * sw && str.length <= MAX) {
          Object.assign(q, { str, x2: p.x2, y2: p.y2, w: Math.round((q.w + along + p.w) * 100) / 100, trail: p.trail, ops: q.ops + p.ops,
            box: [Math.min(q.box[0], p.box[0]), Math.min(q.box[1], p.box[1]), Math.max(q.box[2], p.box[2]), Math.max(q.box[3], p.box[3])].map(r3) });
          if (q.oi) q.oi = q.oi.concat(p.oi || []);
          q.members.push(i); drop.add(i); sp = null;
          continue;
        }
      }
      q = p.kind === 'text' ? Object.assign({}, p, { members: [i], sw: null }) : null;
      sp = null;
      if (q) out.set(i, q);
    }
    for (const [i, l] of [...out]) { if (l.members.length < 2) out.delete(i); else delete l.sw; }
    return out;
  }

  /* ── E21.2 the safety net (plan §3, review F2) ── */
  const NET_TO = 180;
  /**
   * Over CAPS.layers items (each item is 1 layer): joins runs of small items into baked pictures until 180 or fewer,
   * or no run is left. Never joined: pictures, baked parts, marked text (srcOf). Small: the box of its reader parts at
   * most 1 % of the bleed box. A run: items painted one after the other with the same gkey (MCID, else form), on one
   * side of the PDF's folds, cut at every never-joined item; picked when it holds 2 or more small items. Without one:
   * runs of small items, whatever their key. Pick (F2): text-free runs first, the most small items (ties: the first
   * painted); a run with text only when none is left. The run becomes one bake item at its place, marked net.
   * Changes items in place; returns { n: items joined, m: pictures made }.
   */
  function net(items, srcOf, { P, bb, side, gkey }) {
    const res = { n: 0, m: 0 };
    if (items.length <= C.model.CAPS.layers) return res;
    const smallMax = 0.01 * area(bb);
    const partsOf = (it) => (it.t === 'text' ? (it.p.members || [it.i]) : it.t === 'pic' ? [it.i] : it.parts);
    const infoOf = (it) => {
      const ps = partsOf(it), b = ps.reduce((u, j) => [Math.min(u[0], P[j].box[0]), Math.min(u[1], P[j].box[1]), Math.max(u[2], P[j].box[2]), Math.max(u[3], P[j].box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
      return { never: it.t === 'pic' || it.t === 'bake' || (it.t === 'text' && srcOf.has(it)), small: area(b) <= smallMax, key: gkey(P[ps[0]]), side: side(b), text: it.t === 'text', box: b, parts: ps };
    };
    const runs = (info, keyed) => {
      const out = [];
      for (let a = 0; a < info.length;) {
        const x = info[a];
        if (x.never || (keyed ? x.key == null : !x.small)) { a++; continue; }
        let b = a;
        while (b + 1 < info.length && !info[b + 1].never && info[b + 1].side === x.side && (keyed ? info[b + 1].key === x.key : info[b + 1].small)) b++;
        const small = info.slice(a, b + 1).filter((y) => y.small).length;
        if (small >= 2) out.push({ a, b, small, text: info.slice(a, b + 1).some((y) => y.text) });
        a = b + 1;
      }
      return out;
    };
    while (items.length > NET_TO) {
      const info = items.map(infoOf);
      let cand = runs(info, true);
      if (!cand.length) cand = runs(info, false);
      const free = cand.filter((r) => !r.text), pool = free.length ? free : cand;
      if (!pool.length) break;
      const pick = pool.reduce((best, r) => (r.small > best.small ? r : best));
      const span = info.slice(pick.a, pick.b + 1);
      const box = span.reduce((u, y) => [Math.min(u[0], y.box[0]), Math.min(u[1], y.box[1]), Math.max(u[2], y.box[2]), Math.max(u[3], y.box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
      items.splice(pick.a, pick.b - pick.a + 1, { t: 'bake', parts: [...new Set(span.flatMap((y) => y.parts))], box: meet(box, bb), net: true });
      res.n += span.length; res.m++;
    }
    return res;
  }

  /* ── The mapper ── */
  function map(read, book, opts) {
    if (!read || !read.ok) return { ok: false, error: (read && read.error) || 'broken' };
    const o = opts || {};
    const fmt = C.geo.normalizeFmt(book && book.fmt);
    const sz = fitOf(read.page, fmt, read.parts);
    if (sz.error) return Object.assign({ ok: false }, sz);
    const ex = sz.mode === 'exact', wrap = sz.mode === 'wrap', s = sz.s;
    const [ox, oy] = sz.cut, bb = sz.cut;
    const g = C.geo.geo(fmt);
    const [tw] = fmt.trim.split('x').map(Number);
    const foldL = BLEED + tw * 72, pSp = ex ? sz.pSp : 0, bSp = fmt.pages * perPagePt(fmt.paper);
    // exact: today's spine map, kept literally (plan §2.1: (x − fL) + foldL is not always bit-equal to x)
    const foldR = foldL + pSp, dSp = bSp - pSp, mapSpine = ex && Math.abs(dSp) > 0.01;
    const spineCX = ex ? foldL + pSp / 2 : wrap ? (sz.fL + sz.fR) / 2 : null;
    const bookR = foldL + bSp, Ws = (bb[2] - bb[0]) * s;   // the book's right fold; the PDF's width after the cut and the scale
    const mapX = ex ? (x) => (!mapSpine || x <= foldL ? x : x >= foldR ? x + dSp : foldL + (pSp > 0 ? (x - foldL) * bSp / pSp : bSp / 2))
      // E21.1 wrap: each half anchored at its fold, the PDF's spine (fL to fR) stretched onto the book's (pSp 0: its center)
      : wrap ? (x) => (x <= sz.fL ? x - sz.fL + foldL : x >= sz.fR ? x - sz.fR + bookR : foldL + (sz.pSp > 0 ? (x - sz.fL) * bSp / sz.pSp : bSp / 2))
      // E21.1 front: the page centered on the front panel with bleed
      : ((d) => (x) => x + d)(bookR + (tw * 72 + BLEED) / 2 - Ws / 2);
    const xL = ex ? foldL : wrap ? sz.fL : null, xR = ex ? foldR : wrap ? sz.fR : null;   // the PDF's spine, for crossing shapes
    const P = read.parts, clipOf = (id) => read.clips[id];
    const cutBox = (b) => [(b[0] - ox) * s, (b[1] - oy) * s, (b[2] - ox) * s, (b[3] - oy) * s];   // pt after the cut, × s (1 when exact)

    // dropped: fully outside the bleed box (crop marks), clipped away, invisible text, shadows
    const outside = (b) => b[2] <= bb[0] + 0.01 || b[0] >= bb[2] - 0.01 || b[3] <= bb[1] + 0.01 || b[1] >= bb[3] - 0.01;
    const shadowSet = new Set(ex ? shadows(read) : shadows(read, (2 * tw * 72 + 2 * BLEED + bSp) * (g.H / PT) / (s * s)));
    const drop = new Set(), cutting = bb[0] > 0 || bb[1] > 0 || bb[2] < read.page.w || bb[3] < read.page.h;
    let marks = 0;
    P.forEach((p, i) => {
      if (outside(p.box)) { drop.add(i); if (cutting) marks++; }
      else if (p.hidden || (p.kind === 'text' && p.mode === 3) || shadowSet.has(i)) drop.add(i);
    });
    // E21.2 (plan §2): fully transparent parts (alpha 0) after the drops above, counted; then the space-only runs and the lines
    let hidden = 0;
    P.forEach((p, i) => { if (!drop.has(i) && p.alpha === 0) { drop.add(i); hidden++; } });
    const lineOf = lines(P, drop);

    // the Background color: a full-page flat fill painted first
    let bg = null;
    const first = P.findIndex((p, i) => !drop.has(i));
    if (first >= 0) {
      const p = P[first], r = p.kind === 'path' && p.fill && !p.stroke && !p.pat && !p.clip.length && p.alpha === 1 ? rectOf(p.d) : null;
      if (r && r[0] <= bb[0] + TOL && r[1] <= bb[1] + TOL && r[2] >= bb[2] - TOL && r[3] >= bb[3] - TOL) { bg = p.fill; drop.add(first); }
    }

    // items in paint order, in pt with the cut taken off (spine map and board px come after)
    const items = [];
    // E21 Part 8b L2: a baked part is drawn only inside the bleed box (outside it adds no ink)
    const bake = (parts, box) => items.push({ t: 'bake', parts, box: meet(box, bb) });
    const gkey = (p) => (p.mcid != null ? 'm' + p.mcid : p.form != null ? 'f' + p.form : null);
    const style = (p) => [p.fill, p.stroke, p.stroke ? p.lw : 0, p.rule, p.alpha, p.smask, p.pat].join('|');
    const plain = (p) => p.kind === 'path' && !p.pat && !p.smask && !p.clip.length && !(p.stroke && p.lw * s > SW_MAX);
    for (let i = 0; i < P.length; i++) {
      if (drop.has(i)) continue;
      const p = P[i];
      if (p.kind === 'shade') { bake([i], p.box); continue; }
      if (p.kind === 'text') {
        const ln = lineOf.get(i), t = ln || p, f = read.fonts[t.font] || {};
        // E21 Part 8b L3: a color that is not #RRGGBB (null after setFillTransparent) is baked
        const can = HEX.test(t.color) && !t.skew && !t.mirror && !t.type3 && !f.type3 && !f.vertical && !t.pat && t.mode === 0 && !t.clip.length && !t.smask
          && Math.abs((t.hs || 1) - 1) <= 0.01 && t.size * s >= SIZE[0] && t.size * s <= SIZE[1];   // E21.1: the size after the fit
        if (can) items.push({ t: 'text', i, p: t }); else bake(ln ? ln.members.slice() : [i], t.box);   // E21.2: a line is baked whole
        continue;
      }
      if (p.kind === 'image') {
        const cl = p.clip.map(clipOf);
        let frame = null, mask = 'none';
        if (!p.skew && !p.smask && !p.stencil) {
          if (!cl.length) frame = 'self';
          else if (cl.length === 1 && !p.rot) {
            const cb = circleOf(cl[0].d) ? cl[0].box : null;
            if (cb && cb[0] >= p.box[0] - 0.5 && cb[1] >= p.box[1] - 0.5 && cb[2] <= p.box[2] + 0.5 && cb[3] <= p.box[3] + 0.5) { frame = cb; mask = 'circle'; }
            else if (cl[0].rect) { const m = meet(p.box, cl[0].box); if (area(m) > 0) frame = m; }
          }
        }
        if (frame) items.push({ t: 'pic', i, p, frame, mask });
        else bake([i], cl.reduce((b, c) => meet(b, c.box), p.box));
        continue;
      }
      if (p.kind !== 'path') continue;
      // a ring: a stroke clipped to its own circle (an inside stroke)
      if (p.stroke && !p.fill && !p.pat && !p.smask && p.clip.length === 1) {
        const c = clipOf(p.clip[0]), pb = circleOf(p.d), cb = c && circleOf(c.d);
        if (pb && cb && [0, 1, 2, 3].every((k) => near(pb[k], cb[k], 0.5)) && p.lw * s / 2 <= SW_MAX) { items.push({ t: 'ring', parts: [i], p, box: pb }); continue; }
      }
      if (!plain(p)) { bake([i], p.clip.reduce((b, id) => meet(b, clipOf(id).box), p.box)); continue; }
      const parts = [i], k = gkey(p);
      while (k != null && i + 1 < P.length && !drop.has(i + 1) && plain(P[i + 1]) && gkey(P[i + 1]) === k && style(P[i + 1]) === style(p)) parts.push(++i);
      const geo = segBox(parts.flatMap((j) => segs(P[j].d)));
      if (parts.length === 1) {
        const r = rectOf(p.d); if (r) { items.push({ t: 'rect', parts, p, box: r }); continue; }
        const c = circleOf(p.d); if (c) { items.push({ t: 'circle', parts, p, box: c }); continue; }
      }
      // a free shape: its box at least 1 pt each way (a straight line has no width)
      const box = geo.slice();
      for (const [a, b] of [[0, 2], [1, 3]]) if (box[b] - box[a] < 1) { const m = (box[a] + box[b]) / 2; box[a] = m - 0.5; box[b] = m + 0.5; }
      const split = C.shapes.pathSplit(parts.map((j) => toUnits(P[j].d, box)));
      if (split.bake) bake(parts, parts.reduce((b, j) => [Math.min(b[0], P[j].box[0]), Math.min(b[1], P[j].box[1]), Math.max(b[2], P[j].box[2]), Math.max(b[3], P[j].box[3])], [Infinity, Infinity, -Infinity, -Infinity]));
      else for (const paths of split.groups) items.push({ t: 'path', parts, p, box, paths });
    }

    // text: the marks (E21.2: before the net, which never joins them), the net, then one font per PDF font
    const meas = typeof o.measure === 'function' ? o.measure : null;
    const srcOf = marksFor(items.filter((x) => x.t === 'text'), book);
    const netted = net(items, srcOf, { P, bb, side: (b) => { if (xL == null) return 0; const c = cutBox(b); return c[2] <= xL + 0.01 ? -1 : c[0] >= xR - 0.01 ? 1 : 0; }, gkey });
    const texts = items.filter((x) => x.t === 'text');
    const fontOf = chooseFonts(read, texts.map((x) => x.p), meas);
    const swaps = new Map();
    // the spine map, then board px
    const panelCX = ex ? [BLEED + tw * 36, spineCX, foldR + tw * 36] : wrap ? [sz.fL - tw * 36, spineCX, sz.fR + tw * 36] : [Ws / 2];
    const layers = [], jobs = { pics: [], bake: [], text: [] };
    const sum = { text: 0, pictures: 0, shapes: 0, rect: 0, circle: 0, ring: 0, path: 0, baked: 0, shadows: shadowSet.size, marks, bg: bg || null,
      swaps: [], src: ['title', 'titlerest', 'subtitle', 'pen'].filter((k) => [...srcOf.values()].includes(k)) };
    if (hidden) sum.hidden = hidden;   // E21.2: only when > 0, so the summary of a clean PDF is as before
    let id = Number.isInteger(o.firstId) ? o.firstId : 1;
    const px = (b) => ({ x: r3(b[0] * PT), y: r3(b[1] * PT), w: r3((b[2] - b[0]) * PT), h: r3((b[3] - b[1]) * PT) });
    const moveBox = (b, stretch) => {
      if (stretch && xL != null && b[0] < xR - 0.01 && b[2] > xL + 0.01) return [mapX(b[0]), b[1], mapX(b[2]), b[3]];
      const cx = (b[0] + b[2]) / 2, dx = mapX(cx) - cx;
      return [b[0] + dx, b[1], b[2] + dx, b[3]];
    };
    const op = (p) => Math.round(Math.max(0, Math.min(1, p.alpha == null ? 1 : p.alpha)) * 100);
    for (const it of items) {
      if (it.t === 'bake') {
        const b = moveBox(cutBox(it.box), false), wIn = (b[2] - b[0]) / 72, hIn = (b[3] - b[1]) / 72;
        // the long side at most natPx, and the area at most E16.pdfMaxArea as image-prep.js caps a PDF page (L2)
        const k = Math.min(1, C.model.CAPS.natPx / Math.max(1, wIn * BAKE_PPI, hIn * BAKE_PPI),
          Math.sqrt(C.imagePrep.E16.pdfMaxArea / Math.max(1, wIn * BAKE_PPI * hIn * BAKE_PPI)));
        const f = px(b), AREA = C.imagePrep.E16.pdfMaxArea;
        let natW = Math.max(1, Math.round(wIn * BAKE_PPI * k)), natH = Math.max(1, Math.round(hIn * BAKE_PPI * k));
        if (natW * natH > AREA) { natW = Math.max(1, Math.floor(wIn * BAKE_PPI * k)); natH = Math.max(1, Math.floor(hIn * BAKE_PPI * k)); }   // rounding never passes the cap
        layers.push(Object.assign({ id, type: 'image', name: 'Picture', asset: null, natW, natH,
          transparent: true }, f, { px: 0, py: 0, pw: f.w, ph: f.h, flipH: false, flipV: false, bri: 100, con: 100, sat: 100, blur: 0, dark: 0, look: 'none', bw: 0, bcolor: '#1C1C1A', mask: 'none' }, C.model.common()));
        jobs.bake.push({ id, parts: it.parts.slice(), box: it.box.map(r3) });
        if (!it.net) sum.baked++;   // E21.2 R5: net pictures have their own note
        id++;
        continue;
      }
      if (it.t === 'text') {
        const p = it.p, b = cutBox(p.box), cx = (b[0] + b[2]) / 2, rot = rotN(p.rot);
        const onSpine = spineCX != null && Math.abs(Math.abs(rot) - 90) < 0.5 && near(cx, spineCX, TOL);
        const align = panelCX.some((c) => near(cx, c, TOL)) ? 'center' : 'left';
        const dx = onSpine ? 0 : mapX(cx) - cx;
        // E21.1: the size fit and the box on the scaled run (Q5: under 7 pt after the fit it keeps its size)
        const ps = s === 1 ? p : Object.assign({}, p, { size: p.size * s, w: p.w * s, trail: (p.trail || 0) * s });
        const fo = fontOf.get(p.font), fit = fitSize(ps, fo.family, fo.weight, meas);
        let w = r3(ps.w * PT), bx = ((p.x - ox) * s + dx) * PT, by = (p.y - oy) * s * PT;
        if (fit.need > w) {   // the run stays on one line: the box widens (a centered run keeps its center)
          if (align === 'center') { const h = (fit.need - w) / 2, a = rot * Math.PI / 180; bx -= h * Math.cos(a); by -= h * Math.sin(a); }
          w = fit.need;
        }
        const base = [r3(bx), r3(by)];
        const L = C.model.textLayer(id, { src: srcOf.get(it) || null, text: String(p.str), font: fo.family, size: fit.size, weight: fo.weight, color: p.color, align, caps: false, ls: 0, rot, op: op(p), w });
        placeText(L, base);
        if (onSpine) L.x = r3(g.spineCX - L.w / 2);   // centered on the new spine, never stretched (F4)
        layers.push(L);
        jobs.text.push(Object.assign({ id, part: it.i }, p.members ? { parts: p.members.slice() } : {}, { font: p.font, base, w: L.w, rot, match: fo.match, size0: p.size }));
        if (fo.match !== 'exact' && fo.match !== 'none') {
          const k = fo.pdf + ' → ' + fo.family + WEIGHT_WORD[fo.weight], was = swaps.get(k);
          swaps.set(k, !!was || fit.size < ps.size);
        }
        sum.text++; id++;
        continue;
      }
      if (it.t === 'pic') {
        const p = it.p, iw = Math.hypot(p.m[0], p.m[1]) * s, ih = Math.hypot(p.m[2], p.m[3]) * s;
        let fb, pic;
        if (it.frame === 'self') {
          const b = cutBox(p.box), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
          fb = moveBox([cx - iw / 2, cy - ih / 2, cx + iw / 2, cy + ih / 2], false);
          pic = { px: 0, py: 0 };
        } else {
          const ib = cutBox(p.box), f0 = cutBox(it.frame);
          fb = moveBox(f0, false);
          pic = { px: r3((ib[0] - f0[0]) * PT), py: r3((ib[1] - f0[1]) * PT) };   // the crop moves with its frame
        }
        layers.push(Object.assign({ id, type: 'image', name: 'Picture', asset: null, natW: p.w, natH: p.h, transparent: !!p.rgba }, px(fb), pic,
          { pw: r3(iw * PT), ph: r3(ih * PT), flipH: !!p.mirror, flipV: false, bri: 100, con: 100, sat: 100, blur: 0, dark: 0, look: 'none', bw: 0, bcolor: '#1C1C1A', mask: it.mask },
          C.model.common(), { rot: it.frame === 'self' ? rotN(p.rot) : 0, op: op(p) }));
        jobs.pics.push({ id, pix: p.pix });
        sum.pictures++; id++;
        continue;
      }
      // shapes
      // E21.1: in a fit, circles and rings move by their center and stay round; rects and free shapes stretch across the spine
      const p = it.p, b = moveBox(cutBox(it.box), ex || it.t === 'rect' || it.t === 'path');
      const kind = it.t === 'rect' ? 'rect' : it.t === 'path' ? 'path' : 'ellipse';
      const o2 = { kind, name: kind, fillMode: p.fill ? 'solid' : 'none', fill: p.fill || '#1F3A5F', sw: p.stroke ? p.lw * s : 0, scolor: p.stroke || '#1C1C1A', op: op(p) };
      let bx = b;
      if (it.t === 'ring') { const q = p.lw * s / 4; bx = [b[0] + q, b[1] + q, b[2] - q, b[3] - q]; Object.assign(o2, { fillMode: 'none', sw: p.lw * s / 2 }); }
      if (it.t === 'path') Object.assign(o2, { paths: it.paths.slice(), rule: p.rule === 'eo' ? 'eo' : 'nz' });
      layers.push(C.model.shapeLayer(id, Object.assign(o2, px(bx))));
      sum[it.t]++; sum.shapes++; id++;
    }

    sum.swaps = [...swaps].map(([k, smaller]) => k + (smaller ? ' (smaller size to keep the width).' : '.'));
    // E21.1 notes, in this order: pages, margins, size, front, bleed, spine (fitOf gives all but pages)
    const pages = Number.isInteger(read.pages) && read.pages > 1 ? read.pages : 1;
    const warn = (pages > 1 ? [{ code: 'pages', n: pages }] : []).concat(sz.notes);
    if (netted.m) warn.push({ code: 'net', n: netted.n, m: netted.m });   // E21.2: last
    sum.page = { pages, w: inches(bb[2] - bb[0]), h: inches(bb[3] - bb[1]), bleed: !sz.notes.some((x) => x.code === 'bleed') };
    if (!layers.length && !bg) return { ok: false, error: 'empty' };
    if (layers.length > C.model.CAPS.layers) return { ok: false, error: 'caps', reason: 'layers', n: layers.length };
    const fit = C.model.fits({ layers });
    if (!fit.ok) return { ok: false, error: 'caps', reason: fit.reason, bytes: fit.bytes };
    return { ok: true, layers, bg: bg || '#FFFFFF', summary: sum, warn, jobs };
  }

  C.importMap = { KDP_TRIMS, PLACEHOLDER_FONT, map, fitOf, inches, shadows, placeText, fontsNeeded,
    _pure: { segs, rectOf, circleOf, toUnits, rotN, pdfFamily, pdfName, pdfWeight, groupOf, candidates, fitSize } };
})(globalThis);
