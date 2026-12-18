/* ═══════════════════════════════════════════════════
   NicheInk · tests: the in-page side of the A+ picture goldens (v3 stage 3, Part 4)
   /tests/browser/aplus/harness.js   (engine.html; driven by t-templates-real.mjs)

   kdpAplusHarness.ready
   kdpAplusHarness.goldens()   → the 5 templates of the fixed test book (kdpAplusBooks.full with the Band
                                 cover), with the AI words and from the book only: each picture's file
                                 (b64, sha256, size, the export tries) and what the rules say about it
   kdpAplusHarness.ladder()    → a seeded noise picture of 1940 x 600 through kdpAplus.export.fit with the
                                 real encoders: the PNG and JPG tries
═══════════════════════════════════════════════════ */
(function (root) {
  const C = root.kdpCover, A = root.kdpAplus, B = root.kdpAplusBooks, R = root.kdpAplusRules;
  const H = { ready: true };

  H.b64 = (bytes) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const sha = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const ids = () => { let m = 0, p = 0; return { module: () => `m${++m}`, picture: () => `p${++p}` }; };
  const texts = (pic) => pic.layers.filter((l) => l.type === 'text');

  H.goldens = async () => {
    const cover = B.cover(C);
    await A.export.ready(null, cover);   // the real fonts and measure before any layout
    const out = [];
    for (const [variant, words] of [['words', B.words()], ['book', null]]) {
      const facts = B.full(cover), page = A.templates.page(facts, words, { ids: ids() });
      const pictures = {};
      for (let i = 0; i < page.modules.length; i++) {
        const m = page.modules[i], pic = m.pics[0];
        const r = await A.export.picture(m, i, 0, { cover, images: {} });
        const contrast = A.templates.contrasts(pic);
        pictures[pic.id] = { key: A.templates.key(m.role, facts), contrast, bytes: r.bytes.length, ext: r.ext,
          px: Object.fromEntries(texts(pic).map((l) => [l.id, A.model.textPx(l)])) };
        out.push({ variant, role: m.role, name: r.name, ext: r.ext, w: r.w, h: r.h, bytes: r.bytes.length, sha256: await sha(r.bytes), b64: H.b64(r.bytes),
          tries: r.tries, sniff: C.imagePrep.sniff(r.bytes), texts: texts(pic).map((l) => ({ text: l.text, px: Math.round(A.model.textPx(l) * 10) / 10, contrast: contrast[l.id] })),
          cards: pic.layers.filter((l) => l.name === 'card').length, markers: pic.layers.filter((l) => A.model.isMarker(l)).map((l) => l.look) });
      }
      const found = R.check(page.modules, { book: { title: facts.title, pen: facts.pen }, pictures });
      out.push({ variant, summary: true, pageOk: A.model.pageOk(page.modules), notes: page.notes, missing: page.missing,
        red: [...new Set(found.filter((f) => f.level === 'red').map((f) => f.rule))], amber: [...new Set(found.filter((f) => f.level === 'amber').map((f) => f.rule))] });
    }
    return out;
  };

  H.ladder = async () => {
    const w = 1940, h = 600, cv = C.render.canvas(w, h), ctx = cv.getContext('2d', { alpha: false });
    const img = ctx.createImageData(w, h);
    let a = 12345;
    for (let i = 0; i < img.data.length; i++) { a = (Math.imul(a, 1103515245) + 12345) >>> 0; img.data[i] = (i & 3) === 3 ? 255 : a >>> 24; }
    ctx.putImageData(img, 0, 0);
    const m = A.model.module({ id: 'n1', type: 'image_overlay', role: null });
    const encode = async (ext, q) => {
      if (ext === 'png') return A.export.pngOf(w, h, ctx.getImageData(0, 0, w, h).data);
      const blob = await cv.convertToBlob({ type: 'image/jpeg', quality: q });
      return new Uint8Array(await blob.arrayBuffer());
    };
    try {
      const r = await A.export.fit(encode, A.export.where(m, 1, 0));
      return { ok: true, ext: r.ext, quality: r.quality, tries: r.tries, size: A.export.size(m), sniff: C.imagePrep.sniff(r.bytes) };
    } catch (e) { return { ok: false, code: e.code, message: e.message, tries: e.tries }; }
    finally { cv.width = 0; }
  };

  root.kdpAplusHarness = H;
})(globalThis);
