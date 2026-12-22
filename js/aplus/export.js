/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: a picture to a file at KDP's size (v3 stage 3, Part 4)
   /js/aplus/export.js   (fit, where, name, size, pngOf: pure; paint, ready, picture: need a canvas)

   One size table (kdpAplus.model.SIZES): header 970 x 600, single and three images 600 x 600, overlay 1940 x 600.
   A picture is painted by 09's own painter (kdpCover.render.paint, the layers in order) with the cover marker
   drawn in its place (kdpAplus.coverPart), then written by 09's PNG writer (kdpCover.export.png: RGB, 300 DPI).
   KDP takes files under 2 MB: PNG first; at 2,000,000 bytes or more, JPG at 0.92, then 0.85, then 0.8;
   still too big is an error that names the module.

   kdpAplus.export
     LIMIT, STEPS
     size(module)                       → { w, h } | null (a text module has no picture)
     where(module, i, j)                → 'Module 01' | 'Module 04 picture 2', as the A+ rules name them
     name(module, i, j, ext)            → kdpAplusRules.fileName
     fit(encode, where)                 → { bytes, ext, quality, tries }: encode(ext, quality) → bytes; throws { code: 'file_size' }
     pngOf(w, h, rgba)                  → PNG bytes of one RGBA buffer, by 09's writer
     ready(pic, cover)                  (browser) the fonts of the picture and of the cover, and the real measure
     paint(ctx, pic, { cover, images, own, scale })   (browser) the picture onto a canvas; own: kdpAplus.own.layerOf,
                                        the writer's own picture, drawn on the background and under the layers
     picture(module, i, j, { cover, images, own })    (browser) → { bytes, ext, quality, w, h, name, tries }
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = root.kdpCover;
  const A = (root.kdpAplus = root.kdpAplus || {});
  const M = A.model;

  const LIMIT = 2000000;   // kdpAplusRules.LIMITS.fileBytes: a file passes when it is under this
  const STEPS = [['png', null], ['jpg', 0.92], ['jpg', 0.85], ['jpg', 0.8]];
  const MANY = (type) => !!(root.kdpAplusRules.MODULES[type] && root.kdpAplusRules.MODULES[type].pics > 1);   // as the rules say it
  const two = (n) => String(n).padStart(2, '0');

  const size = (m) => (m && M.SIZES[m.type]) || null;
  const where = (m, i, j) => `Module ${two(i + 1)}` + (MANY(m.type) ? ` picture ${(j || 0) + 1}` : '');
  const name = (m, i, j, ext) => root.kdpAplusRules.fileName(m, i, j || 0, ext);

  async function fit(encode, at) {
    const tries = [];
    for (const [ext, quality] of STEPS) {
      const bytes = await encode(ext, quality);
      tries.push({ ext, quality, bytes: bytes.length });
      if (bytes.length < LIMIT) return { bytes, ext, quality, tries };
    }
    const e = new Error(`${at} is 2 MB or more, also as a JPG. KDP takes files under 2 MB. Make the picture simpler, then try again.`);
    e.code = 'file_size'; e.where = at; e.tries = tries;
    throw e;
  }

  function pngOf(w, h, rgba) {
    return C.export.png(w, h, async (y0, y1) => rgba.subarray(y0 * w * 4, y1 * w * 4));
  }

  // ── browser ──
  // 09's painter needs a cover format for its geometry; the A+ layers are in board px and never read it.
  const FMT = { trim: '6x9', pages: 120, paper: 'white' };

  async function ready(pic, cover) {
    C.fonts.install();
    C.textlayout.setMeasure(C.fonts.measure);
    const own = (pic ? pic.layers : []).filter((l) => l.type === 'text');
    const L = A.templates.look(cover || null);
    const faces = [L.title, L.body, { font: L.body.font, weight: 600 }].map((f) => ({ type: 'text', font: f.font, weight: f.weight }));
    await C.fonts.loadAll([...own, ...faces, ...(cover ? C.flatten.printable(cover.layers) : [])]);
  }

  function paint(ctx, pic, o) {
    const k = (o && o.scale) || 1, cover = o && o.cover, images = o && o.images;
    const sz = { w: ctx.canvas.width / k, h: ctx.canvas.height / k };
    ctx.save();
    ctx.fillStyle = pic.bg; ctx.fillRect(0, 0, sz.w * k, sz.h * k);
    ctx.restore();
    let run = o && o.own ? [o.own] : [];   // an own picture is under the layers
    const flush = () => {
      if (run.length) C.render.paint(ctx, { fmt: FMT, bg: pic.bg, layers: run }, { scale: k, x0: 0, y0: 0, images, bg: false });
      run = [];
    };
    for (const l of pic.layers) {
      if (l.hidden || l.noExport) continue;
      if (M.isMarker(l)) { flush(); if (cover) A.coverPart.draw(ctx, l, cover, images, k); }
      else run.push(l);
    }
    flush();
  }

  async function picture(m, i, j, o) {
    const sz = size(m), pic = m && m.pics && m.pics[j || 0];
    if (!sz || !pic) throw Object.assign(new Error(`${where(m, i, j)} has no picture.`), { code: 'no_picture' });
    await ready(pic, o && o.cover);
    const cv = C.render.canvas(sz.w, sz.h);
    const ctx = cv.getContext('2d', { alpha: false });
    paint(ctx, pic, { cover: o && o.cover, images: o && o.images, own: o && o.own, scale: 1 });
    const encode = async (ext) => (ext === 'png' ? pngOf(sz.w, sz.h, ctx.getImageData(0, 0, sz.w, sz.h).data) : null);
    try {
      const r = await fit(async (ext, q) => (ext === 'png' ? encode(ext) : jpg(cv, q)), where(m, i, j));
      return Object.assign(r, { w: sz.w, h: sz.h, name: name(m, i, j, r.ext) });
    } finally { cv.width = 0; cv.height = 0; }
  }

  async function jpg(cv, quality) {
    const blob = cv.convertToBlob ? await cv.convertToBlob({ type: 'image/jpeg', quality })
      : await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('no blob'))), 'image/jpeg', quality));
    return new Uint8Array(await blob.arrayBuffer());
  }

  A.export = { LIMIT, STEPS, size, where, name, fit, pngOf, ready, paint, picture };
})(globalThis);
