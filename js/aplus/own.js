/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: own pictures, the rules and the words (design 99e cards 13 and 14; v3 stage 3, Part 7)
   /js/aplus/own.js   (pure, tested by tests/aplus-own.test.js; bake needs a canvas)

   The words of the two ticks and of every upload error, the crop's numbers, and the picture under the layers.
   Used by js/aplus/change-picture.js (Change picture), js/aplus/editor.js (the Upload panel), js/aplus/export.js
   and js/book-aplus.js.

   The crop is baked: the chosen area is drawn to a new file with the module's shape, up to twice its size and
   never larger than the area itself. 0043 keeps { asset, no_words_at } for an own picture and no crop numbers.

   kdpAplus.own
     WORDS { rights, noWords, both }
     confirmed                          a Set: the assets the writer said have no words on them (this visit)
     errorOf(code, { size, w, h })      → { title, text, uploads }   the box of 99e; uploads: show "Open Uploads"
     tooSmall(size, w, h)               → true when the picture is smaller than the module needs
     crop(size, w, h)                   → { size, w, h, zoom, max, cx, cy }: the whole width or height, centered
     area(crop)                         → { x, y, w, h } of the picture, in its own px
     zoomTo(crop, zoom), move(crop, dx, dy)   → a new crop; dx, dy in px of the module's picture, as the picture moves
     outSize(crop)                      → { w, h } of the kept file
     layer(asset, size, natW, natH)     → a 09 picture layer that fills the picture (centered, its shape kept)
     layerOf(pic, size, assets)         → that layer for pic.own from its cover_assets row, or null
     tickHtml(attr, k, words, on), errHtml(attr, { title, text }, buttons)   → markup, everything escaped but attr and buttons
     bake(source, crop, transparent)  (browser) → { bytes, mime, w, h }
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const A = (root.kdpAplus = root.kdpAplus || {});

  const WORDS = Object.freeze({
    rights: 'I own this picture or have the right to use it.',
    noWords: 'There are no words on this picture. NicheInk can’t read them, and KDP checks them.',
    both: 'Both ticks are needed.'
  });
  const MAX_ZOOM = 3;
  const MAX_PX = 2500000;   // the kept file: under 10 MB (0030) even as a PNG that does not shrink

  const nf = (n) => Number(n).toLocaleString('en-US');
  const sizeText = (s) => `${s.w} × ${s.h}`;

  function errorOf(code, o) {
    const x = o || {};
    switch (code) {
      case 'small': return { title: 'This picture is too small', text: `It is ${x.w} × ${x.h}. This module needs at least ${sizeText(x.size)}.`, uploads: false };
      case 'type': return { title: 'This file type can’t be used', text: 'Use a JPG or PNG.', uploads: false };
      case 'bytes': return { title: 'This file is over 10 MB', text: 'Make it smaller, then try again.', uploads: false };
      case 'side': return { title: `This picture is over ${nf(12000)} px on one side`, text: 'Make it smaller, then try again.', uploads: false };
      case 'unreadable': return { title: 'This picture could not be opened', text: 'Try another file.', uploads: false };
      case 'rights': return { title: WORDS.both, text: 'Tick both boxes, then add the picture again.', uploads: false };
      case 'full': return { title: 'You have 600 pictures, the most you can keep', text: 'Remove some in Uploads, then try again.', uploads: true };
      default: return { title: 'The upload failed', text: 'Check your connection, then try again. Nothing was saved.', uploads: false };
    }
  }

  const tooSmall = (size, w, h) => !(w >= size.w && h >= size.h);

  // ── the crop ──
  /** The width of the area at zoom 1: the largest area of the module's shape that the picture holds. */
  const fullW = (c) => Math.min(c.w, c.h * c.size.w / c.size.h);
  function clamp(c) {
    const aw = fullW(c) / c.zoom, ah = aw * c.size.h / c.size.w;
    return Object.assign({}, c, { cx: Math.min(c.w - aw / 2, Math.max(aw / 2, c.cx)), cy: Math.min(c.h - ah / 2, Math.max(ah / 2, c.cy)) });
  }
  function crop(size, w, h) {
    const c = { size: { w: size.w, h: size.h }, w, h, zoom: 1, max: 1, cx: w / 2, cy: h / 2 };
    // zooming in stops where the area would be smaller than the module's picture: it is never made larger
    c.max = Math.max(1, Math.floor(Math.min(MAX_ZOOM, fullW(c) / size.w) * 100) / 100);
    return clamp(c);
  }
  const zoomTo = (c, z) => clamp(Object.assign({}, c, { zoom: Math.min(c.max, Math.max(1, Number(z) || 1)) }));
  function move(c, dx, dy) {
    const k = fullW(c) / c.zoom / c.size.w;   // px of the picture for one px of the frame
    return clamp(Object.assign({}, c, { cx: c.cx - dx * k, cy: c.cy - dy * k }));
  }
  function area(c) {
    const w = fullW(c) / c.zoom, h = w * c.size.h / c.size.w;
    return { x: c.cx - w / 2, y: c.cy - h / 2, w, h };
  }
  function outSize(c) {
    const a = area(c), k = Math.min(a.w, 2 * c.size.w, Math.sqrt(MAX_PX * c.size.w / c.size.h));
    const w = Math.max(c.size.w, Math.floor(k + 1e-6));
    return { w, h: Math.max(c.size.h, Math.round(w * c.size.h / c.size.w)) };
  }

  /** The own picture as 09's painter takes it: a picture layer as large as the board, filled and centered. */
  function layer(asset, size, natW, natH) {
    const m = root.kdpCover.model;
    const l = m.newImage({ name: 'Your picture', asset, natW, natH, transparent: false }, { frontCX: size.w / 2, H: size.h }, 'own');
    Object.assign(l, { x: 0, y: 0, w: size.w, h: size.h });
    return Object.assign(l, m.coverFit(l, {}));
  }
  /** The own picture of pic as a layer, from its row; null when it has none or its row is gone. */
  function layerOf(pic, size, assets) {
    const row = pic && pic.own && size && (assets || []).find((a) => a.id === pic.own.asset);
    return row ? layer(row.id, size, row.width, row.height) : null;
  }

  // ── the two controls Change picture and the Upload panel share ──
  const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const tickHtml = (attr, k, words, on) => `<label class="ap-tick"><input type="checkbox" data-k="${k}" ${attr}${on ? ' checked' : ''}><span>${esc(words)}</span></label>`;
  const errHtml = (attr, e, buttons) => `<div class="ap-ban" data-level="error" ${attr} role="alert"><span class="ap-ban-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16h.01"/></svg></span>
    <div class="ap-ban-body"><p class="ap-ban-title">${esc(e.title)}</p><p class="ap-ban-text">${esc(e.text)}</p>${buttons || ''}</div></div>`;

  // ── browser ──
  async function bake(source, c, transparent) {
    const o = outSize(c), a = area(c);
    const cv = document.createElement('canvas');
    cv.width = o.w; cv.height = o.h;
    const g = cv.getContext('2d', { alpha: !!transparent });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(source, a.x, a.y, a.w, a.h, 0, 0, o.w, o.h);
    const mime = transparent ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((res) => cv.toBlob(res, mime, 0.92));
    cv.width = 0;
    if (!blob) throw new Error('no picture');
    return { bytes: new Uint8Array(await blob.arrayBuffer()), mime, w: o.w, h: o.h };
  }

  A.own = { WORDS, confirmed: new Set(), errorOf, tooSmall, crop, area, zoomTo, move, outSize, layer, layerOf, tickHtml, errHtml, bake };
})(globalThis);
