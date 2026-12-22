/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: Download, the pictures and the text in one zip (designs 99 and 99d card 9; v3 stage 3, Part 10)
   /js/aplus/download.js   (plan, moved, wordsFor: pure, tested by tests/aplus-download.test.js; start needs a browser)

   Used by js/book-aplus.js. 11's pattern (js/publish-zip.js): one file at a time, Stop at any moment, and the book is
   read again right before the zip is made. It only reads: no row and no file is written, and nothing is uploaded. It
   shows nothing and saves nothing: the caller does.

   1. Read the book again. It must be the page that is shown (moved).
   2. Each picture in the order of the page, at KDP's size, under 2 MB (js/aplus/export.js), then a-plus-text.txt with
      the real file names (a picture that is too big as a PNG is a JPG). The pictures are opened at full size, one
      module picture at a time; the cover's stay open until the last picture that shows the cover.
   3. Read the book once more. If the page or the book moved, stop: no zip.
   4. The zip.

   kdpAplus.download
     TEXT                              'a-plus-text.txt'
     plan(modules, title)              → { name: the zip's, files: [{ id, name, i, j }] }: ext is png until it is made.
                                       The last one is the text (i and j null)
     moved(before, after)              → null, or what changed in words. Both are kdp.getAplus replies; before.aplus is
                                       the page as it is on the screen, with the rev of its last save
     wordsFor(error, module, i, j)     → { title, text, picture }: 99d "The zip could not be made"
                                       picture: { key, name } of the one to edit, or null
     start({ bookId, data, facts, still, onFile }) → { done, stop }
       data        the page and the book as shown: before, for moved. Copied: an edit meanwhile does not reach the files
       facts       { cover }           the cover of the page (js/book-aplus.js factsOf)
       still()     null while the writer changed nothing meanwhile, else the words to stop with
       onFile(i)   the file being made
       done        → Promise of { bytes, name, files: [name] }
       stop()      ends it at once; done then fails with { stopped: true }
     done fails with { stopped: true }, { changed: text, data } (data: the newest read, or null after an edit here)
     or wordsFor's object.
     test                              tests only: { hold(id), fail(id) } before a file
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const A = (root.kdpAplus = root.kdpAplus || {});
  const R = () => root.kdpAplusRules, C = () => root.kdpCover;

  const TEXT = 'a-plus-text.txt';
  const STOPPED = { stopped: true };
  const test = { hold: null, fail: null };
  const TITLE = 'The zip could not be made';   // 99d card 9
  const READ = { title: TITLE, text: 'We couldn’t read your book. Check your connection, then try again.', picture: null };
  const AGAIN = 'Try again for files that match.';
  const two = (i) => String(i + 1).padStart(2, '0');
  const many = (m) => R().MODULES[m.type].pics > 1;
  const picsOf = (m) => (m.pics || []).slice(0, R().MODULES[m.type].pics);
  const listed = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

  function plan(modules, title) {
    const files = [];
    modules.forEach((m, i) => picsOf(m).forEach((p, j) => {
      const name = R().fileName(m, i, j);
      files.push({ id: name.replace(/\.png$/, ''), name, i, j });
    }));
    files.push({ id: 'text', name: TEXT, i: null, j: null });
    return { name: `${C().names.slug(title)}-a-plus-content.zip`, files };
  }

  /* ── What moved ── */

  /** A module without the times of its "no words" ticks: the database puts its own clock there (0043, 0044). */
  const bare = (m) => JSON.stringify(m, (k, v) => (k === 'no_words_at' ? !!v : v));

  function movedPage(before, after) {
    if (!after.aplus) return 'The page is gone. It was removed in another tab, so we stopped.';
    if (after.aplus.rev === before.aplus.rev) return null;
    const [was, now] = [before, after].map((d) => A.model.readPage(d.aplus.modules));   // both read the same way: the same order of keys
    if (was.map((m) => m.id).join() !== now.map((m) => m.id).join()) return `The modules were moved, added or removed in another tab, so we stopped. ${AGAIN}`;
    const at = was.map((m, i) => (bare(m) === bare(now[i]) ? null : two(i))).filter(Boolean);
    if (at.length) return `Module${at.length > 1 ? 's' : ''} ${listed(at)} ${at.length > 1 ? 'were' : 'was'} edited in another tab, so we stopped. ${AGAIN}`;
    // Saved again with the same modules: a Mark as OK or an Undo there, or nothing at all.
    const [m0, m1] = [before, after].map((d) => (d.aplus.marks || []).map((k) => [k.rule, k.module, k.hash].join()).sort().join());
    return m0 === m1 ? null : 'The marks as OK changed in another tab, so we stopped. Look at KDP’s A+ rules, then try again.';
  }

  /** The facts of the book the pictures and the rules read, with their name for the writer. */
  const BOOK = [
    ['title', (d) => [d.book.title, d.book.subtitle]],
    ['pen name', (d) => [d.book.pen_name, d.book.bio_text]],
    ['positioning', (d) => d.positioning],
    ['chapters', (d) => (d.chapters || []).map((c) => [c.kind, c.title])],
    ['cover', (d) => d.cover && [d.cover.fmt, d.cover.bg, d.cover.layers]],
    ['books in 02 Research', (d) => (d.competitors || []).map((c) => [c.title, c.author])],
  ];
  /** The uploads the page shows that are gone now. */
  function lost(before, after) {
    const have = new Set((after.assets || []).map((r) => r.id)), had = new Set((before.assets || []).map((r) => r.id));
    const used = before.aplus.modules.flatMap((m) => m.pics || [])
      .flatMap((p) => [p.own && p.own.asset, ...p.layers.filter((l) => l.type === 'image' && !l.hidden).map((l) => l.asset)]).filter(Boolean);
    return used.some((id) => had.has(id) && !have.has(id));
  }

  function moved(before, after) {
    const page = movedPage(before, after);
    if (page) return page;
    const what = BOOK.filter(([, of]) => JSON.stringify(of(before)) !== JSON.stringify(of(after))).map(([name]) => name);
    if (what.length) return `Your ${listed(what)} changed in another tab, so we stopped. Look at your pictures, then try again.`;
    if (lost(before, after)) return 'A picture was removed from Uploads, so we stopped. Choose another picture, then try again.';
    return null;
  }

  /* ── What went wrong ── */

  function wordsFor(e, m, i, j) {
    if (i === null || !m) return { title: TITLE, text: 'Try again. If it happens again, reload the page.', picture: null };
    const name = many(m) ? `Picture ${j + 1} of module ${two(i)}` : `Picture ${two(i)}`;
    const picture = { key: many(m) ? m.pics[j].id : m.id, name };
    if (e && e.code === 'file_size') return { title: TITLE, text: `${name} is over 2 MB even as a JPG. Make it simpler, then try again.`, picture };
    if (e && e.exKind === 'picture') return { title: TITLE, text: `${name} needs a file that did not load. Check your connection, then try again.`, picture: null };
    return { title: TITLE, text: `${name} could not be made. Check your connection, then try again.`, picture: null };
  }

  /* ── The work (browser) ── */

  // The step list is painted before work that runs on the main thread.
  const breathe = () => new Promise((r) => setTimeout(r, 30));

  function start({ bookId, data, facts, still, onFile }) {
    const before = JSON.parse(JSON.stringify(data)), modules = before.aplus.modules, assets = { data: { assets: before.assets || [] } };
    const cover = facts.cover;
    let stopped = false, coverPics = null, mine = null;
    const check = () => { if (stopped) throw STOPPED; };
    const endMine = () => { if (mine) mine.close(); mine = null; };
    const endCover = () => { if (coverPics) coverPics.close(); coverPics = null; };
    const same = () => { const words = still(); if (words) throw { changed: words, data: null }; };

    async function read() {
      let res;
      try { res = await root.kdp.getAplus(bookId); } catch (e) { res = { error: e }; }
      check();
      if (res.error || !res.data) throw READ;
      same();   // first: an edit here that is saved already is not "another tab"
      const words = moved(before, res.data);
      if (words) throw { changed: words, data: res.data };
    }

    const showsCover = (p) => p.layers.some((l) => A.model.isMarker(l) && !l.hidden && !l.noExport);

    async function picture(m, i, j) {
      const pic = m.pics[j], own = A.own.layerOf(pic, A.export.size(m), before.assets);
      const files = [...(own ? [own] : []), ...pic.layers.filter((l) => l.type === 'image' && !A.model.isMarker(l))];
      if (files.length) mine = await C().images.full(assets, files, check);
      if (cover && showsCover(pic) && !coverPics) coverPics = await C().images.full(assets, cover.layers, check);
      const images = (l) => (mine && mine.get(l)) || (coverPics && coverPics.get(l)) || null;
      try { return await A.export.picture(m, i, j, { cover, own, images }); } finally { endMine(); }
    }

    async function run() {
      onFile(0);
      await read();
      const todo = plan(modules, before.book.title), out = [], made = {};
      for (const [n, f] of todo.files.entries()) {
        const m = f.i === null ? null : modules[f.i];
        onFile(n);
        await breathe();
        if (test.hold) await test.hold(f.id);
        check();
        same();
        try {
          const bad = test.fail && test.fail(f.id);
          if (bad) throw bad;
          if (!m) out.push({ name: TEXT, bytes: new TextEncoder().encode(R().textFile(modules, { pictures: made })) });
          else {
            const r = await picture(m, f.i, f.j);
            made[m.pics[f.j].id] = { ext: r.ext };
            out.push({ name: r.name, bytes: r.bytes });
          }
        } catch (e) {
          check();   // Stop closes the pictures under the painter: what it throws then is not an error
          throw wordsFor(e, m, f.i, f.j);
        }
        check();
        if (!todo.files.slice(n + 1).some((x) => x.i !== null && showsCover(modules[x.i].pics[x.j]))) endCover();
      }
      await read();
      return { bytes: root.kdpZip.make(out, new Date()), name: todo.name, files: out.map((f) => f.name) };
    }

    const done = run().catch((e) => { throw stopped ? STOPPED : e; }).finally(() => { endMine(); endCover(); });
    return { done, stop() { stopped = true; endMine(); endCover(); } };
  }

  A.download = { TEXT, plan, moved, wordsFor, start, test };
})(globalThis);
