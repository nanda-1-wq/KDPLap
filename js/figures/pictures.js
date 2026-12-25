/* ═══════════════════════════════════════════════════
   NicheInk · the figures of a book as pictures, for the EPUB, 08's Kindle preview and the DOCX (v4 Part 8b)
   /js/figures/pictures.js   (browser; used by js/format/build.js, js/book-format.js and js/export-dialog.js; needs
                              js/shared/figures.js, js/shared/zip.js, js/shared/png.js, js/figures/layout.js, icons.js,
                              paint-svg.js, paint-canvas.js and print.js (the list, the fonts, the icon set), and what
                              those need; tested by tests/figures-pictures.test.js and tests/browser/figures/t-pictures.mjs)

   The builders (js/format/epub.js, js/export-build.js) are pure and wait for nothing. So the pictures are made here
   first, and the builders only place them. js/figures/print.js does the same for the Print PDF.

   kdpFigurePictures.prepare({ model, style, page, live }) → Promise of { figures, made }, or of null: no figure at all,
                                                            and then nothing is loaded
     style   the text style of 08 (its font is the font of the picture)
     page    { width, height } in pt: the print drawing for this page (the DOCX). Without it: the narrow drawing
             (the EPUB), where a Comparison has no picture, because it is a table there
     live    asked between two pictures; false stops the run with kind 'stopped' (a newer preview, Cancel)
     figures [chapter][section] → one for each figure line, in order: { label, figure, picture }, or null: it cannot
             be read or drawn, is left out and keeps its number, as in print. picture { bytes, w, h }: a PNG (one gray
             channel, or RGB when a label has a colour emoji), w and h in pixels; null for a Comparison without page
     made    how many pictures were drawn now; the others were kept from before
   kdpFigurePictures.why(e)    → the reason in words, for the screens; '' for any other error
   kdpFigurePictures.kept()    → { pictures, bytes }: what is kept now
   kdpFigurePictures.KEEP      → the most bytes kept from earlier runs

   KEPT: a picture is kept in the memory of this tab by its type, its words, the style and the page, never by its
   place, its caption or its alt text. So a change draws only what changed. The oldest go when KEEP is passed, but
   never one of the run that is going on.

   THE FONT: the pinned files of the Print PDF, checked by their sha384, as FontFaces with a name of our own. The page's
   own fonts have other names, so another font can never take their place without an error.

   ERRORS have .kind, and no file is made: 'download' (a font), 'icons' (09's icon set), 'picture' (the browser could
   not draw one; .label is its name), 'stopped' (live said no).
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const KEEP = 48 * 1024 * 1024;
  const P = () => root.kdpFigurePrint;
  const fail = (kind, message, more) => Object.assign(new Error(message), { kind }, more || {});

  /* ── The font ── */

  const families = new Map();   // style → Promise of the family name
  function family(style, faces) {
    if (!families.has(style)) {
      const name = `NicheInk figure ${style}`, doc = root.document;
      const p = (async () => {
        const set = [[faces.regular.bytes, '400'], [faces.bold.bytes, '700']].map(([bytes, weight]) => new root.FontFace(name, bytes, { weight }));
        try { await Promise.all(set.map((f) => f.load())); } catch (e) { throw fail('download', 'The font of the figures did not load.'); }
        set.forEach((f) => doc.fonts.add(f));
        return name;
      })();
      p.catch(() => families.delete(style));
      families.set(style, p);
    }
    return families.get(style);
  }

  /* ── The pictures ── */

  const kept = new Map();   // key → { bytes, w, h }, the oldest first
  const size = () => [...kept.values()].reduce((n, x) => n + x.bytes.length, 0);

  function tidy(using) {
    let n = size();
    for (const [key, x] of kept) {
      if (n <= KEEP) return;
      if (using.has(key)) continue;
      kept.delete(key);
      n -= x.bytes.length;
    }
  }

  async function prepare({ model, style, page = null, live = () => true }) {
    const all = P().list(model);
    if (!all.length) return null;
    const figures = model.chapters.map((c) => c.sections.map(() => []));
    const drawn = (f) => f.figure && (page || f.figure.type !== 'comparison');
    let faces = null, name = null, made = 0;
    if (all.some(drawn)) {
      [faces] = await Promise.all([P().faces(style), P().icons(all)]);
      name = await family(style, faces);
    }
    const using = new Set(), pace = P().pacer();
    for (const f of all) {
      if (pace.due()) await pace.rest();   // very many figures: the page answers between them (print.js)
      const put = (picture) => figures[f.c][f.s].push(picture === undefined ? null : { label: f.label, figure: f.figure, picture });
      if (!f.figure) { put(undefined); continue; }
      if (!drawn(f)) { put(null); continue; }
      if (!live()) throw fail('stopped', 'A newer run took over.');
      const key = JSON.stringify([style, page && [page.width, page.height], f.figure.type, f.figure.items]);
      let pic = kept.get(key);
      if (pic) kept.delete(key);   // it goes to the end again: the newest
      else {
        let d = null;
        try { d = root.kdpFigureLayout.layout(f.figure, { mode: page ? 'print' : 'narrow', ...(page || {}), fonts: faces }); } catch (e) { d = null; }
        if (!d) { put(undefined); continue; }
        try { pic = await root.kdpFigurePng.make(d, { font: name }); } catch (e) {
          throw e && e.code === 'figure_font' ? fail('download', 'The font of the figures did not load.') : fail('picture', `The picture of ${f.label} could not be made.`, { label: f.label, cause: e });
        }
        made++;
      }
      kept.set(key, pic);
      using.add(key);
      put(pic);
    }
    tidy(using);
    return { figures, made };
  }

  function why(e) {
    const kind = e && e.kind;
    if (kind === 'download') return 'The font of the figures did not load. Check your connection.';
    if (kind === 'icons') return 'The icons of a figure did not load. Check your connection.';
    if (kind === 'picture') return `The picture of ${e.label} could not be made.`;
    return '';
  }

  root.kdpFigurePictures = Object.freeze({ prepare, why, kept: () => ({ pictures: kept.size, bytes: size() }), KEEP });
})(globalThis);
