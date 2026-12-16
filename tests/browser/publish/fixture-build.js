// A book the publish suite can really build (v3 stage 2 Part 6): the mock's own book (design 98) with the text of its
// chapters, the 08 settings, and a cover design with a picture. Made-up words; the picture is drawn in the page.
// BUILD.book(page) changes store.d, so 08, 09 and 11 read the same book. The records say 48 pages, which is what the
// page engine makes of this text (t-zip-same checks it with a real 08 export).
// store.files: the storage path of the picture → its name in the bytes the mock keeps (globalThis.__pics). store.now: the server time every read answers
// with, pinned, because an EPUB holds it.
const BUILD = {
  PAGES: 48,
  ASSET: 'a5a5a5a5-0000-4000-8000-000000000005',
  async book(page) {
    const st = globalThis.__store, d = st.d, id = (a, n) => `${a}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    await page.context().setOffline(false);   // a test that stopped while offline leaves the browser so
    let seq = 100;
    const day = (n) => new Date(Date.now() - n * 86400e3).toISOString();
    const words = (n) => Array.from({ length: n }, (_, i) => ['study', 'small', 'daily', 'habit', 'focus', 'review', 'quiet', 'notes'][i % 8]).join(' ');
    // Six paragraphs in a chapter's section, five in the introduction and the conclusion: 48 pages.
    const sec = (position, title) => { const content = Array.from({ length: title ? 6 : 5 }, () => `${words(title ? 130 : 120)}.`).join('\n\n'); return { id: id('a', ++seq), position, title, status: 'final', needs_review: false, ai: 'draft', unsaved: false, run: null, word_target: 300,
      version: { id: id('b', seq), version_no: 1, content, partial: false, word_count: content.split(/\s+/).length, source: 'manual', label: null, created_at: day(3) } }; };
    const chap = (position, kind, title, sections) => ({ id: id('c', ++seq), position, kind, title, objective: null, needs_review: false, sections });
    st.now = day(1);
    const { title, subtitle, pen_name } = d.book10, bio = 'A teacher of adult learners.';
    st.exp = {
      book: { id: d.book.id, title, subtitle, pen_name, bio, trim: '6x9', status: 'in_progress', updated_at: d.book.updated_at },
      known: { brief: { topic_text: 'Study habits for adults', target_reader: 'Busy adult learners', reader_problem: 'No time to study', promise_draft: 'Study in ten minutes a day', trim_size: '6x9' } },
      chapters: [chap(0, 'intro', 'Introduction', [sec(1, '')]),
        ...['Start small', 'Five minute reviews', 'Spaced practice', 'Quiet corners', 'Busy weeks'].map((t, i) => chap(i + 1, 'chapter', t, [1, 2, 3].map((n) => sec(n, `${t} part ${n}`)))),
        chap(6, 'conclusion', 'Conclusion', [sec(1, '')])],
      book_parts: []
    };
    d.format.book = { id: d.book.id, title, subtitle, pen_name_id: d.book10.pen_name_id, pen_name, trim: '6x9' };
    d.format.settings = { book_id: d.book.id, style: 'classic', parts: { title: true, copyright: true, contents: true, intro: true, conclusion: true }, contents_sections: false, chapter_label: 'chapter',
      drop_cap: false, recto_start: true, running_header: true, header_title: null, paper: 'white', isbn: null, created_at: day(5), updated_at: day(5) };
    d.format.book_parts = [];
    d.format.key = '1'.repeat(32); d.format.epub_key = '2'.repeat(32); d.cover.key = '3'.repeat(32);

    // The Band layout (js/cover/layouts.js) with a picture on the front, made by the app's own code in a plain page.
    if (!globalThis.__built) {
      await page.goto('http://localhost:5500/tests/browser/cover/engine.html', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.kdpCover && window.kdpCover.layouts, null, { timeout: 10000 });
      globalThis.__built = await page.evaluate(async ({ book, fmt }) => {
        const r = kdpCover.layouts.build('band', book, fmt, 1, 'Short study routines for people who work all day.');
        const c = document.createElement('canvas'); c.width = 1600; c.height = 1200;
        const g = c.getContext('2d');
        g.fillStyle = '#6FA8DC'; g.fillRect(0, 0, 1600, 1200); g.fillStyle = '#FFD966'; g.fillRect(900, 200, 300, 300); g.fillStyle = '#3B6E3B'; g.fillRect(0, 800, 1600, 400);
        const blob = await new Promise((f) => c.toBlob(f, 'image/jpeg', 0.9));
        await fetch('https://cover-files.test/desk.jpg', { method: 'POST', body: blob });   // the mock keeps the bytes: a test file has no Buffer of its own
        return { layers: r.layers, bg: r.bg, size: blob.size };
      }, { book: { title, subtitle, pen: pen_name }, fmt: { trim: '6x9', pages: BUILD.PAGES, paper: 'white' } });
    }
    const b = JSON.parse(JSON.stringify(globalThis.__built)), path = `${U}/assets/desk.jpg`;
    b.layers.splice(1, 0, { id: 900, type: 'image', name: 'Desk photo', asset: BUILD.ASSET, natW: 1600, natH: 1200, transparent: false, x: 470, y: 380, w: 300, h: 160, px: 0, py: 0, pw: 300, ph: 225,
      flipH: false, flipV: false, bri: 100, con: 100, sat: 100, blur: 0, op: 100, rot: 0, locked: false, hidden: false, noExport: false });
    d.cover.design = { book_id: d.book.id, fmt: { trim: '6x9', pages: BUILD.PAGES, paper: 'white' }, bg: b.bg, rev: 7, layout: 'band', last_remap: null, layers: b.layers, created_at: day(4), updated_at: day(3) };
    d.cover.assets = [{ id: BUILD.ASSET, source: 'upload', mime: 'image/jpeg', path, remote: null, width: 1600, height: 1200, bytes: b.size, transparent: false, rights_at: day(4), credit: null, origin_book_id: d.book.id, name: 'desk.jpg', created_at: day(4) }];
    d.cover.pdf = { export_id: 'e1', page_count: BUILD.PAGES, created_at: day(2), current: true };
    st.files = { [path]: 'desk.jpg' };
  }
};

// Reads a .zip in the page: [{ name, size, sha, head, text }], in its own order, from the central directory. And the
// last file the page made for a download, by its type. Both work on window.__blobs (the mock's init script).
const ZIP = {
  install: (page) => page.evaluate(() => {
    const hex = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const about = async (name, b) => ({ name, size: b.length, sha: await hex(b), head: String.fromCharCode(...b.slice(0, 5)) });
    const last = (type) => window.__blobs.filter((b) => b.type === type).pop();
    window.__unzip = async (bytes) => {
      const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), out = [], td = new TextDecoder();
      let end = bytes.length - 22;
      while (v.getUint32(end, true) !== 0x06054b50) end--;
      for (let i = 0, p = v.getUint32(end + 16, true); i < v.getUint16(end + 10, true); i++) {
        const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
        const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
        let b = bytes.slice(start, start + size);
        if (method === 8) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
        out.push({ name: td.decode(bytes.slice(p + 46, p + 46 + n)), bytes: b });
        p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      }
      return out;
    };
    window.__made = async (type) => { const b = last(type); return b ? about('', new Uint8Array(await b.arrayBuffer())) : null; };
    window.__zip = async () => {
      const b = last('application/zip');
      if (!b) return null;
      const list = [];
      for (const f of await window.__unzip(new Uint8Array(await b.arrayBuffer()))) {
        const one = await about(f.name, f.bytes);
        if (/\.txt$/.test(f.name)) one.text = new TextDecoder().decode(f.bytes);
        if (/\.pdf$/.test(f.name)) { const i = await kdpPdfCheck.read(f.bytes, { inflate: kdpPdfCheck.inflate }); one.pages = i.pageCount.tree; one.box = JSON.stringify(i.pages ? i.pages[0] : null); }
        if (/\.epub$/.test(f.name)) one.copyright = (await window.__unzip(f.bytes)).filter((x) => /copyright/.test(x.name)).map((x) => new TextDecoder().decode(x.bytes)).join('');
        list.push(one);
      }
      return list;
    };
  }),
  made: (page, type) => page.evaluate((t) => window.__made(t), type),
  read: (page) => page.evaluate(() => window.__zip())
};
