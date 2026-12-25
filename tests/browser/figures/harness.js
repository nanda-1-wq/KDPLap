/* NicheInk · tests: the in-page side of the figure PDF and PNG tests (v4 Create image, Part 3b).
   /tests/browser/figures/harness.js   (figures.html; driven by t-pdf, t-png, t-same, t-safari and make-sheet-3b)
   Made-up books only.

   figLab.fonts(style)                      → figFonts(style), once for each style
   figLab.draw(figure, { style, mode, trim }) → the drawing
   figLab.pdf({ style, trim, figs })        → a real book (js/format/book.typ) with one page for each figure:
                                              { b64, pages, figures: [{ type, alt, d }], diagnostics, ms, margin, src }
   figLab.book({ style, trim, settings, chapters, book_parts, book }) → a whole book as 08 makes it (Part 8a):
                                              { b64, pages, meta, diagnostics, margin, ms, labels }, or { error, kind, tall }
        chapters: [{ kind, title, sections: [{ title, content }] }], all Final
   figLab.png(figure,{ style, mode, trim }) → { b64, w, h, ms, d }
   figLab.pixels(b64)                       → { w, h, coloured, worst: [x, y, r, g, b], clear, dark } of a PNG, in pixels
   figLab.gray(png or canvas, w, h), figLab.compare(a, b, w, h, shift) → { lost, mean }: how far two pictures differ
   figLab.b64(bytes), figLab.bytes(b64) */
(function (root) {
  'use strict';
  const H = {};
  H.b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  H.bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const loaded = new Map();
  H.fonts = (style) => { if (!loaded.has(style)) loaded.set(style, root.figFonts(style)); return loaded.get(style); };
  H.draw = async (f, { style = 'modern', mode = 'print', trim = '5x8' } = {}) => root.kdpFigureLayout.layout(f, { mode, ...root.kdpFigureLayout.page(trim), fonts: await H.fonts(style) });

  let eng = null;
  H.pdf = async ({ style = 'modern', trim = '5x8', figs, alts = true }) => {
    const R = root.kdpFormatRules, T = root.kdpFormatTypst;
    const st = R.normalize({ ...R.defaults(), style, recto_start: false, parts: { title: false, copyright: false, contents: false, intro: true, conclusion: true } });
    const data = root.kdpPlaceholderBook.make({ chapters: 1, sections: 1 });
    data.book.trim = trim;
    const main = T.mainTyp(R.modelOf(data, st), st, { year: 2026, trim });
    const figures = [];
    const pages = [];
    for (const [i, f] of figs.entries()) {
      const d = await H.draw(f, { style, trim });
      figures.push({ type: f.type, alt: f.alt, d });
      pages.push(['#pagebreak()', ...(d.room === 'half' ? [`This line of the book's own text stands before figure ${i + 1}.`] : []),
        root.kdpFigureTypst.source(d, { style, alt: alts ? f.alt : '' }), `#align(center, text(size: 9pt)[${T.escapeText(`Figure 1.${i + 1} · ${f.caption}`)}])`].join('\n\n'));
    }
    const at = main.lastIndexOf('\n]');   // the end of the last chapter
    const src = `${main.slice(0, at)}\n\n${pages.join('\n\n')}\n${main.slice(at)}`;
    eng = eng || root.kdpFormatEngine.create({});
    const t0 = performance.now();
    try {
      await eng.load(style);
      const r = await eng.buildSource({ bookId: 'figures', style, mainTyp: src });
      const m = R.layout(trim).margin;
      return { b64: H.b64(r.pdf), pages: r.pages, figures, diagnostics: r.diagnostics, ms: performance.now() - t0, margin: m, src };
    } catch (e) { return { error: `${e.message} ${(e.diagnostics || []).join('; ')}`, src }; }
  };

  /** Part 8a: a whole book, made as 08 makes it (engine.build), its figures from the figure lines of its text. */
  H.book = async ({ style = 'classic', trim = '6x9', settings = {}, chapters, book_parts = null, book = {} }) => {
    const R = root.kdpFormatRules;
    const st = R.normalize({ ...R.defaults(), recto_start: false, ...settings, style, parts: { title: false, copyright: false, contents: false, intro: true, conclusion: true, ...(settings.parts || {}) } });
    const data = {
      book: { id: 'figure-book', title: 'A Made-Up Book', subtitle: 'For the tests', pen_name: 'Sample Author', trim, ...book },
      known: { brief: {}, research: { sources: [], competitors: [], insights: null } }, now: '2026-12-25T12:00:00Z',
      chapters: chapters.map((c, i) => ({ id: `c${i}`, position: i + 1, ...c, sections: c.sections.map((s, k) => ({
        id: `c${i}s${k}`, position: k + 1, status: 'final', title: s.title || '', version: { id: `v${i}-${k}`, version_no: 1, content: s.content, partial: false, word_count: 0 } })) }))
    };
    if (book_parts) data.book_parts = book_parts;
    const model = R.modelOf(data, st), t0 = performance.now();
    eng = eng || root.kdpFormatEngine.create({});
    try {
      await eng.load(style);
      const t1 = performance.now();
      await root.kdpFigurePrint.prepare({ model, style, trim });
      const t2 = performance.now();
      const r = await eng.build({ bookId: 'figure-book', style, model, settings: st, extras: { year: 2026, trim } });
      return { b64: H.b64(r.pdf), pages: r.pages, meta: r.meta, diagnostics: r.diagnostics, margin: R.layout(trim).margin,
        ms: { load: t1 - t0, figures: t2 - t1, build: performance.now() - t2, ...r.ms }, labels: root.kdpFigurePrint.list(model).map((x) => x.label) };
    } catch (e) { return { error: `${e.message} ${(e.diagnostics || []).join('; ')}`, kind: e.kind, tall: (e.figures || []).map((f) => f.label) }; }
  };

  H.png = async (f, o = {}) => {
    const d = await H.draw(f, { mode: 'narrow', ...o });
    const t0 = performance.now(), r = await root.kdpFigurePng.make(d, { font: `fig-${o.style || 'modern'}` });
    return { b64: H.b64(r.bytes), w: r.w, h: r.h, ms: performance.now() - t0, d };
  };
  H.pixels = async (b64) => {
    const bm = await createImageBitmap(new Blob([H.bytes(b64)], { type: 'image/png' }), { colorSpaceConversion: 'none' });
    const cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, 0, 0);
    const p = g.getImageData(0, 0, cv.width, cv.height).data, r = { w: cv.width, h: cv.height, coloured: 0, worst: null, clear: 0, dark: 0 };
    let most = 0;
    for (let i = 0; i < p.length; i += 4) {
      const far = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
      if (far) { r.coloured++; if (far > most) { most = far; r.worst = [(i / 4) % cv.width, Math.floor(i / 4 / cv.width), p[i], p[i + 1], p[i + 2]]; } }
      if (p[i + 3] !== 255) r.clear++;
      if (p[i] < 128) r.dark++;
    }
    return r;
  };
  /** A picture (base64 PNG, or a canvas) as one gray byte for each pixel. */
  H.gray = async (source, w, h) => {
    const bm = typeof source === 'string' ? await createImageBitmap(new Blob([H.bytes(source)])) : source;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bm, 0, 0);
    const p = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = p[i * 4 + 1];
    return out;
  };
  /** lost: the share of the ink of a and b that has no ink in the other within 1 pixel. mean: of all pixels.
      shift: moves b that many pixels, as a control. */
  H.compare = (a, b, w, h, shift = 0) => {
    let ink = 0, lost = 0, sum = 0;
    const one = (p, q) => {
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1 - shift; x++) {
        const v = p[y * w + x]; if (v > 160) continue;
        ink++; let near = 255;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) near = Math.min(near, q[(y + j) * w + x + i + shift]);
        if (near > v + 64) lost++;
      }
    };
    one(a, b); one(b, a);
    for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
    return { lost: lost / ink, mean: sum / a.length / 255 };
  };
  root.figLab = H;
})(globalThis);
