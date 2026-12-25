/* ═══════════════════════════════════════════════════
   NicheInk · Step 11 Publish: make the zip (design 98c; v3 stage 2 Part 6)
   /js/publish-zip.js   (used by js/book-publish.js; needs js/publish-rules.js,
                         js/format/engine.js, js/format/build.js,
                         js/cover/images.js, js/cover/build.js,
                         js/cover/export-dialog.js and js/shared/zip.js)

   Makes the author's files again, one at a time, with the builders 08 and 09
   use, and puts them in one zip with the metadata sheet. It only reads: no
   export record, no row and no file is written, and nothing is uploaded. It
   shows nothing and saves nothing: the caller does.

   1. Read the book again. It must be what the page shows (zipMoved).
   2. Each file of zipPlan, in its order: the files the page named, so one
      exported elsewhere since then is not added. Only files whose export is
      current are in it. The copyright year is the year of the export record, never
      today's. The Print PDF must have the pages its record says.
      The cover pictures are opened at full size, and let go after the last
      cover file; the engine ends after the cover PDF (memory).
   3. Read the book once more. If a key, a record or a word of 10 moved, stop.
   4. The zip.

   kdpPublishZip.start({ bookId, data, onFile }) → { done, stop }
     data        the kdp.getPublish reply the page shows
     onFile(i)   the file being made, its place in the zip
     done        → Promise of { bytes, name, count }
     stop()      ends it at once; done then fails with { stopped: true }
   done fails with:
     { stopped: true }                        stop() was called
     { changed: { text, links }, data }       zipMoved's words, and the newest read
     { title, text, checks, link }            a file could not be made, or the book could not be read: the
                                              builder's own words (checks: the KDP checks that failed)
   kdpPublishZip.test → tests only: { hold(id), fail(id) } before a file, as in 09
═══════════════════════════════════════════════════ */

(function () {
  const STOPPED = { stopped: true };
  const test = { hold: null, fail: null };
  const NAMES = { pdf: 'The Print PDF', cover: 'The cover PDF', epub: 'The EPUB', kindle: 'The Kindle cover JPG', sheet: 'The metadata sheet' };   // 98c: "The cover PDF could not be made"
  const READ = { title: 'We couldn’t read your book', text: 'Check your connection, then try again.' };
  // The step list is painted before work that runs on the main thread.
  const breathe = () => new Promise((r) => setTimeout(r, 30));

  /** The words for what a builder threw: the words 08 and 09 have for it. */
  function wordsFor(id, e) {
    const title = `${NAMES[id]} could not be made`;
    if (e && e.words) return { title, ...e.words };
    if (id === 'pdf' || id === 'epub') {
      const w = kdpFormatBuild.errorText(id, e);
      // v4 Part 8a: a figure taller than a page: 08 has the link to each one.
      const link = e && e.kind === 'tall' ? { link: { label: 'Open 08 Format', step: 8 } } : {};
      return { title, text: e && e.kind === 'check' ? `${w.title}. ${w.text}` : w.text, ...link };
    }
    if (id === 'sheet') return { title, text: 'Try again. If it happens again, reload the page.' };
    const X = kdpCover.exportDialog, err = X.classify(e);
    return { title, text: X.errorText(err), checks: (err.checks || []).map((c) => [c.name, c.detail].filter(Boolean).join(': ')) };
  }

  function start({ bookId, data, onFile }) {
    let stopped = false, engine = null, pics = null;
    const check = () => { if (stopped) throw STOPPED; };
    const endEngine = () => { if (engine) engine.terminate(); engine = null; };
    const endPics = () => { if (pics) pics.close(); pics = null; };
    const theEngine = () => (engine = engine || kdpFormatEngine.create({}));

    async function read(get) {
      let res;
      try { res = await get(); } catch (e) { res = { error: e }; }
      check();
      if (res.error || !res.data) throw READ;
      return res.data;
    }
    const readBook = () => read(() => kdp.getPublish(bookId));

    async function run() {
      onFile(0);
      const now = await readBook(), early = kdpPublishRules.zipMoved(data, now);
      if (early) throw { changed: early, data: now };
      const exp = await read(() => kdp.getExportData(bookId));
      const plan = kdpPublishRules.zipPlan(data), list = plan.files.filter((f) => f.inZip);
      const fmt = now.format, { design } = now.cover;
      const cover = JSON.parse(JSON.stringify({ fmt: design.fmt, bg: design.bg, layers: design.layers, layout: design.layout || null }));
      const openPics = async () => {
        if (!pics) pics = await kdpCover.images.full({ data: now.cover }, cover.layers, check);
        check();
        return pics.get;
      };
      const make = {
        async pdf(f) {
          const r = await kdpFormatBuild.pdf({ fmt, exp, bookId, year: f.year, engine: theEngine, onStep: check });
          const was = fmt.last_pdf.page_count;
          if (r.pages !== was) throw { words: { text: `It has ${r.pages} pages now, and your last export has ${was}. Export it again in 08, then download.`, link: { label: 'Open 08 Format', step: 8 } } };
          return r.bytes;
        },
        async cover() {
          const images = await openPics();
          return (await kdpCoverBuild.print({ cover, engine: theEngine(), images, bookId, onStep: check })).bytes;
        },
        epub: async (f) => (await kdpFormatBuild.epub({ fmt, exp, bookId, year: f.year, onStep: check })).bytes,
        kindle: async () => (await kdpCoverBuild.kindle({ cover, images: await openPics() })).bytes,
        sheet: async () => new TextEncoder().encode(kdpPublishRules.metadataSheet(data))
      };
      const files = [];
      for (const [i, f] of list.entries()) {
        onFile(i);
        await breathe();
        if (test.hold) await test.hold(f.id);
        check();
        try {
          const bad = test.fail && test.fail(f.id);
          if (bad) throw bad;
          files.push({ name: f.name, bytes: await make[f.id](f) });
        } catch (e) {
          check();   // Stop closes the pictures and the engine under a builder: what it throws then is not an error
          throw wordsFor(f.id, e);
        }
        check();
        if (f.id === 'cover') endEngine();
        if (!list.slice(i + 1).some((x) => x.id === 'kindle' || x.id === 'cover')) endPics();
      }
      const last = await readBook(), moved = kdpPublishRules.zipMoved(data, last);
      if (moved) throw { changed: moved, data: last };
      return { bytes: kdpZip.make(files, new Date()), name: plan.name, count: files.length };
    }

    const done = run().catch((e) => { throw stopped ? STOPPED : e; }).finally(() => { endPics(); endEngine(); });
    return { done, stop() { stopped = true; endPics(); endEngine(); } };
  }

  window.kdpPublishZip = { start, test };
})();
