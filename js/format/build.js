/* ═══════════════════════════════════════════════════
   NicheInk · 08 Format: make the Print PDF and the EPUB (v3 stage 2 Part 3)
   /js/format/build.js   (used by js/format-export.js, the 08 Export files
                          panel, and by 11 Publish; needs js/format-rules.js,
                          js/format/pdf-check.js, js/format/epub.js and
                          js/format/epub-check.js; tested by
                          tests/format-build.test.js)

   Moved out of js/format-export.js, so 08 and 11 make the same files. Each
   function takes all it needs, builds the file, runs the checks before a
   download, and gives the bytes back. It shows nothing, records nothing and
   downloads nothing: the caller does.

   kdpFormatBuild.pdf({ fmt, exp, bookId, year, engine, onMainThread, onStep })
                                → Promise of { bytes, pages, settings, model, meta }
                                  meta: the engine's page numbers (where each part
                                  starts), for the A+ page pictures
   kdpFormatBuild.epub({ fmt, exp, bookId, year, onStep, wellFormed })
                                → Promise of { bytes, settings, model }
     fmt, exp       format_json and export_json, read by the caller
     year           the copyright year, a whole number. Always an input: no
                    key holds it, so a file made again for an older export must
                    print that export's year. 08 passes the year of today
     engine         a function that gives the engine (js/format/engine.js),
                    asked after step 'build'
     onMainThread   as engine.build
     onStep(step)   'build' before the work, 'check' before the checks. It is
                    waited for; what it throws ends the run and comes out as
                    it is (the caller's Cancel)
     wellFormed     the XML check; default the browser's
                    (kdpEpubCheck.domWellFormed)
   Errors: the engine's own (kind 'download' when its files did not load) as
   they are, and from here:
     kind 'check'   a check failed; check = its name
     kind 'tall'    PDF (v4 Part 8a, from the engine): figures = the figures that
                    are taller than a page; kind 'icons': their icons did not load
     kind 'empty'   EPUB: nothing is Final
     kind 'build'   EPUB: it could not be built
     kind 'download', 'icons', 'picture'   EPUB (v4 Part 8b, from
                    js/figures/pictures.js): the font, the icons or one picture
                    of the figures failed. No file is made
   kdpFormatBuild.extrasOf(fmt, year) → what the book prints besides the model
   kdpFormatBuild.errorText(file, e)  → { title, text }: the words for an error of
                                pdf() (file 'pdf') or epub() (file 'epub'), the
                                same in 08 and 11; for 'tall' and 'icons' (and an
                                EPUB's figure errors) also why, the reason alone
                                (the A+ page pictures)
═══════════════════════════════════════════════════ */

(function (root) {
  'use strict';
  const F = () => root.kdpFormatRules;
  const stop = (kind, more) => Object.assign(new Error(kind), { kind }, more || {});

  /** What the book prints besides the model, for the PDF and the EPUB (as book-format.js extrasFor).
      Also by and About come from model.bookParts (E18.2: the old 0027 fields are never read). */
  function extrasOf(fmt, year) {
    if (!Number.isInteger(year)) throw new TypeError('kdpFormatBuild: year must be a whole number');
    return { year, trim: fmt.book.trim };
  }

  async function pdf(o) {
    const step = o.onStep || (() => {});
    const { fmt, exp } = o;
    const settings = F().fromRow(fmt.settings);
    const model = F().modelOf(exp, settings);
    const extras = extrasOf(fmt, o.year);
    await step('build');
    const r = await o.engine().build({ bookId: o.bookId, style: settings.style, model, settings, extras, onMainThread: o.onMainThread });
    await step('check');
    let list;
    try {
      const info = await root.kdpPdfCheck.read(r.pdf, { inflate: root.kdpPdfCheck.inflate });
      list = root.kdpPdfCheck.checks(info, { trim: fmt.book.trim, pages: r.pages });
    } catch (e) { list = [{ key: 'read', name: 'Reading the PDF', pass: false }]; }
    const bad = list.find((c) => !c.pass);
    if (bad) throw stop('check', { check: bad.name });
    return { bytes: r.pdf, pages: r.pages, settings, model, meta: r.meta };
  }

  async function epub(o) {
    const step = o.onStep || (() => {});
    const { fmt, exp } = o;
    const C = root.kdpEpubCheck;
    const settings = F().fromRow(fmt.settings);
    const model = F().modelOf(exp, settings);
    if (model.empty) throw stop('empty');
    const extras = { ...extrasOf(fmt, o.year), bookId: o.bookId, now: fmt.now };
    await step('build');
    // v4 Part 8b: the pictures of the figures first, then the zip. One that fails: no file at all, with its own words.
    let bytes;
    try {
      const drawn = root.kdpFigurePictures ? await root.kdpFigurePictures.prepare({ model, style: settings.style }) : null;
      bytes = root.kdpEpub.make(model, settings, drawn ? { ...extras, figures: drawn.figures } : extras);
    } catch (e) { throw root.kdpFigurePictures && root.kdpFigurePictures.why(e) ? e : stop('build', { cause: e }); }
    await step('check');
    let list;
    try {
      const info = C.read(bytes);
      list = C.checks(info, {
        expect: { title: fmt.book.title, subtitle: fmt.book.subtitle, author: fmt.book.pen_name, isbn: settings.isbn },
        wellFormed: o.wellFormed || C.domWellFormed
      });
    } catch (e) { list = [{ key: 'structure', name: C.NAMES.structure, pass: false }]; }
    const bad = list.find((c) => !c.pass);
    if (bad) throw stop('check', { check: bad.name });
    return { bytes, settings, model };
  }

  const EPUB_KEPT = 'Nothing was saved. Your last EPUB is still the current one.';
  /** What the screen says about an error of pdf() or epub(): a title and the text under it. */
  function errorText(file, e) {
    const kind = (e && e.kind) || '';
    if (file === 'pdf') {
      if (kind === 'check') return { title: `The PDF failed a check: ${e.check}`, text: 'Nothing was downloaded. Try again. If it fails again, change the text style and export.' };
      // v4 Part 8a: the figures of the book. why: the reason alone, for a screen that ends it with its own words.
      const why = kind === 'tall' ? root.kdpFigurePrint.tallLines(e.figures).map((x) => x.text).join(' ')
        : kind === 'icons' ? 'The icons of a figure did not load. Check your connection.' : '';
      if (why) return { title: 'Print PDF could not be built', text: `${why} Nothing was downloaded.`, why };
      return {
        title: 'Print PDF could not be built',
        text: kind === 'download' ? 'The page engine did not load. We tried twice, from two servers. Check your connection. Nothing was downloaded.'
          : 'The page engine stopped. Your settings are saved. Nothing was downloaded.'
      };
    }
    if (kind === 'check') return { title: `The EPUB failed a check: ${e.check}`, text: EPUB_KEPT };
    const why = root.kdpFigurePictures ? root.kdpFigurePictures.why(e) : '';   // v4 Part 8b: a font, the icons, a picture
    if (why) return { title: 'EPUB could not be built', text: `${why} ${EPUB_KEPT}`, why };
    return { title: 'EPUB could not be built', text: kind === 'empty' ? 'Nothing to format yet. Mark sections Final in 06 Write.' : EPUB_KEPT };
  }

  root.kdpFormatBuild = { pdf, epub, extrasOf, errorText };
})(typeof window !== 'undefined' ? window : globalThis);
