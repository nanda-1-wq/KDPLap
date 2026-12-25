/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: a picture of the book's own pages (design 99e card 13, "a page picture being made";
   v3 stage 3, Part 7)
   /js/aplus/page-picture.js   (browser; load after js/format/build.js, js/format/typst-run.js and js/aplus/own.js)

   Makes the Print PDF in the browser with 08's own builder (js/format/build.js), finds the page, and draws it on a
   board of the cover's light color, at twice the module's size. It reads the book (export_json, format_json) and
   writes nothing: js/aplus/change-picture.js keeps the file.
     page_spread    the first two facing pages after the first chapter's opening page (left even, right odd)
     page_contents  the first page of the contents
     page_chapter   the first page of the first chapter

   kdpAplus.pagePicture
     KINDS { kind: { name, busy } }
     find(model, meta, textOf)      → { contents, chapter, spread: [left, right] }   pure; textOf(n) → a page's text
     start({ kind, bookId, size, bg }) → { done: Promise of { bytes, mime, w, h, name }, stop() }
                                      done throws { words: { title, text } }; after stop(), { stopped: true }
     last                           tests: the pages of the last picture, and the words on them
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const A = (root.kdpAplus = root.kdpAplus || {});

  const KINDS = {
    page_spread: { name: 'Page spread', busy: 'Building the page spread from your Print PDF…' },
    page_contents: { name: 'Contents page', busy: 'Building the contents page from your Print PDF…' },
    page_chapter: { name: 'A chapter’s first page', busy: 'Building the chapter’s first page from your Print PDF…' }
  };
  const NOTHING = 'Nothing was saved.';
  const FAILED = 'The picture could not be made';
  const fail = (text) => ({ words: { title: FAILED, text: `${text} ${NOTHING}` } });
  const STOPPED = { stopped: true };

  /** The pages of the book. A part (introduction, chapter, conclusion) starts at meta.starts, in the model's order. */
  async function find(model, meta, textOf) {
    const starts = meta.starts || [], at = model.chapters.findIndex((c) => c.kind === 'chapter');
    const chapter = at >= 0 ? starts[at] || null : null;
    const end = meta.contentEnd || meta.lastPage || 0;
    const left = chapter ? (chapter % 2 ? chapter + 1 : chapter + 2) : 0;
    let contents = null;
    for (let n = 2; n < (starts[0] || 0); n++) if (/^\s*contents\b/i.test(await textOf(n))) { contents = n; break; }
    return { contents, chapter, spread: left && left + 1 <= end ? [left, left + 1] : null };
  }

  /** The pages on the board, all the same height, side by side when two. */
  function board(size, bg, pages) {
    const cv = document.createElement('canvas');
    cv.width = size.w * 2; cv.height = size.h * 2;
    const g = cv.getContext('2d', { alpha: false });
    g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
    const total = pages.reduce((n, p) => n + p.width / p.height, 0);
    const h = Math.min(cv.height * 0.88, cv.width * 0.92 / total), y = (cv.height - h) / 2;
    let x = (cv.width - total * h) / 2;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.28)'; g.shadowBlur = cv.height * 0.025; g.shadowOffsetY = cv.height * 0.008;
    g.fillStyle = '#FFFFFF'; g.fillRect(x, y, total * h, h);
    g.restore();
    pages.forEach((p, i) => {
      const w = h * p.width / p.height;
      g.drawImage(p, x, y, w, h);
      if (i) {   // the fold between two pages
        const f = w * 0.06, sh = g.createLinearGradient(x - f, 0, x + f, 0);
        sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.5, 'rgba(0,0,0,0.16)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sh; g.fillRect(x - f, y, 2 * f, h);
      }
      x += w;
    });
    return cv;
  }

  function start({ kind, bookId, size, bg }) {
    let stopped = false, engine = null, task = null;
    const end = () => { if (engine) engine.terminate(); engine = null; if (task) task.destroy().catch(() => {}); task = null; };
    const check = () => { if (stopped) throw STOPPED; };

    async function read(get) {
      let res;
      try { res = await get(); } catch (e) { res = { error: e }; }
      check();
      if (res.error || !res.data) throw fail('We couldn’t read your book. Check your connection, then try again.');
      return res.data;
    }

    async function run() {
      const [exp, fmt] = await Promise.all([read(() => root.kdp.getExportData(bookId)), read(() => root.kdp.getFormat(bookId))]);
      const F = root.kdpFormatRules, B = root.kdpFormatBuild;
      if (F.modelOf(exp, F.fromRow(fmt.settings)).empty) throw fail('No section is Final yet. Mark sections Final in 06 Write.');
      let pdf;
      try {
        pdf = await B.pdf({ fmt, exp, bookId, year: new Date().getFullYear(), engine: () => (engine = engine || root.kdpFormatEngine.create({})), onStep: check });
      } catch (e) {
        check();
        const w = B.errorText('pdf', e);
        throw { words: { title: FAILED, text: `${w.why || `${w.title}.`} ${NOTHING}` } };
      }
      check();
      const kept = [];
      let found, words;
      try {
        const lib = await root.kdpTypstRun.loadPdfjs();
        check();
        task = lib.getDocument({ data: pdf.bytes.slice(), verbosity: 0 });
        const doc = await task.promise;
        const textOf = async (n) => (await (await doc.getPage(n)).getTextContent()).items.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim();
        found = await find(pdf.model, pdf.meta, textOf);
        check();
        const want = kind === 'page_spread' ? found.spread : kind === 'page_contents' ? found.contents && [found.contents] : found.chapter && [found.chapter];
        if (want) {
          for (const n of want) {
            const page = await doc.getPage(n), one = page.getViewport({ scale: 1 });
            const vp = page.getViewport({ scale: size.h * 2 / one.height });
            const cv = document.createElement('canvas');
            cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
            await page.render({ canvasContext: cv.getContext('2d', { alpha: false }), viewport: vp, background: '#FFFFFF' }).promise;
            check();
            kept.push(cv);
          }
        }
        words = { contents: found.contents ? await textOf(found.contents) : '', chapter: found.chapter ? await textOf(found.chapter) : '' };
      } catch (e) {
        check();
        throw fail('The pages could not be drawn. Check your connection, then try again.');
      }
      check();
      if (!kept.length) {
        throw fail(kind === 'page_contents' ? 'Your Print PDF has no contents page. Turn it on in 08 Format.'
          : kind === 'page_chapter' ? 'No chapter is in your Print PDF yet. Mark its sections Final in 06 Write.' : 'Your first chapter is too short for a page spread.');
      }
      const cv = board(size, bg, kept);
      const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.92));
      const out = { mime: 'image/jpeg', w: cv.width, h: cv.height, name: KINDS[kind].name };
      for (const c of [cv, ...kept]) c.width = 0;
      check();
      if (!blob) throw fail('The pages could not be drawn. Try again.');
      out.bytes = new Uint8Array(await blob.arrayBuffer());
      check();
      A.pagePicture.last = Object.assign({}, found, { words });
      return out;
    }

    const done = run().catch((e) => { throw stopped ? STOPPED : e; }).finally(end);
    return { done, stop() { stopped = true; end(); } };
  }

  A.pagePicture = { KINDS, find, start, last: null };
})(globalThis);
