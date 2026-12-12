/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: Split cover, the PDF reader (E21 Part 2)
   /js/cover/import-pdf.js   (pdf.js in the browser; its pure helpers are tested by
   tests/cover-import-pdf.test.js, the reader by tests/browser/cover/t-split-read.js)

   Reads a 1-page cover PDF with pdf.js 6.4.299 (kdpTypstRun.loadPdfjs, SRI pinned) into a
   neutral list of parts, in paint order. It never decides what a part becomes: the mapper
   (import-map.js, Part 3) does. Plan §2 reader rules (find-out §2-5):
   - the operator list only, never getTextContent (it splits spaces and has no colors);
   - getDocument with eval off, no font faces, font data kept, no offscreen canvas (OPTIONS);
   - the font names come from the rebuilt font's own name table (IDs 1, 2, 4, 6, 16, 17),
     read by a bounds-checked parser (fontNames);
   - pictures as RGBA pixels (a bitmap, if pdf.js gives one, is drawn on a canvas);
   - text: one run per showText; runs on one line with the same font, size and color that
     touch, painted one after the other, are joined;
   - a rect clip that never cuts its part is dropped from that part;
   - caps: 25 MB file, 100,000 ops, 2,000 parts, 12,000 px picture side.

   Page coordinates: pt, top-left of the page (MediaBox), y down (pdf.js viewport at scale 1).

   kdpCover.importPdf.read(lib, bytes, { onTask }) → Promise of
     { ok: false, error: 'notPdf' | 'bytes' | 'broken' | 'ops' | 'parts' | 'side' | 'cancel', locked? }
     { ok: true, page: { w, h, view, rotate }, fonts: { key: font }, parts: [part], clips: [clip],
       images: [Uint8ClampedArray RGBA], stats, pages }
     E21.1: only page 1 is read; pages is the PDF's page count (the mapper's "We used page 1 of N" note).
     onTask(task) gets the pdf.js loading task once: task.destroy() cancels (→ 'cancel').
   part (every kind): kind, z, mcid (null if none), form (form XObject number or null),
     clip (kept clip ids), alpha (0..1), smask (a soft mask was set), group (inside a
     transparency group), box [x0, y0, x1, y1]
     text:  str, font (key), size (pt), hs (horizontal scale), color, mode, x, y, x2, y2 (baseline
            start and end), w (along the baseline), trail (width of trailing spaces), rot (degrees,
            clockwise), skew, mirror, ops (showText ops joined), type3
     image: w, h (px), m (6 numbers: unit square → page), rot, skew, ppi, rgba (some alpha < 255),
            alphaMin, alphaMax, pix (index in images), stencil (image mask: no pixels, color)
     path:  d ('M x y L x y C … Z', 2 decimals), subs, rule ('nz' | 'eo'), fill, stroke ('#RRGGBB' or
            null), pat (fill pattern kind or null), lw (pt)
     shade: type (pdf.js shading kind); its box is its clip's
   oi: the indices of the part's paint ops in the operator list (E21 Part 5: the panel bakes a part by drawing
     only these; toJSON leaves them out). A masked part's oi also has the ops of its soft mask (gate 2 G3, I2)
   clip: { id, d, rule, box, rect (an axis-aligned rectangle) }
   font: { key, pdf (BaseFont), type, bold, italic, type3, missing, vertical, ascent, descent,
           family, sub, full, ps, tfamily, tsub }
   kdpCover.importPdf.fontNames(bytes)  → { family, sub, full, ps, tfamily, tsub } or null
   kdpCover.importPdf.toJSON(result)    → the result without pixels (a hash per picture), for parts.json; pages
                                           only when over 1 (parts.json stays as E21 recorded it)
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});

  const CAPS = { bytes: 25 * 1024 * 1024, ops: 100000, parts: 2000, side: 12000 };
  // E21 Part 8b L1: pdf.js never decodes a picture over 12,000² (CAPS.side²); all the pictures read hold at most CAPS_PIXELS
  const OPTIONS = { verbosity: 0, isEvalSupported: false, fontExtraProperties: true, isOffscreenCanvasSupported: false, disableFontFace: true, maxImageSize: 144000000 };
  const CAPS_PIXELS = 150000000;
  const CAPS_MASK = 1000000;   // I2: the soft-mask op indices handed to all the parts together (over it: 'ops')
  const DRAW = { move: 0, line: 1, curve: 2, quad: 3, close: 4 };   // pdf.js 6 DrawOPS in constructPath data

  /* ── Pure helpers ── */
  const r2 = (v) => { const x = Math.round(v * 100) / 100; return x === 0 ? 0 : x; };
  const r3 = (v) => { const x = Math.round(v * 1000) / 1000; return x === 0 ? 0 : x; };
  /** m1 then m2 (PDF order: [a b c d e f]). */
  const mul = (m1, m2) => [
    m1[0] * m2[0] + m1[1] * m2[2], m1[0] * m2[1] + m1[1] * m2[3],
    m1[2] * m2[0] + m1[3] * m2[2], m1[2] * m2[1] + m1[3] * m2[3],
    m1[4] * m2[0] + m1[5] * m2[2] + m2[4], m1[4] * m2[1] + m1[5] * m2[3] + m2[5]];
  const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const hex2 = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  const color = (a) => {
    if (typeof a[0] === 'string' && /^#[0-9a-f]{6}$/i.test(a[0])) return a[0].toUpperCase();
    if (a.length >= 3 && a.slice(0, 3).every((v) => typeof v === 'number')) return ('#' + hex2(a[0]) + hex2(a[1]) + hex2(a[2])).toUpperCase();
    return null;
  };

  /** Extremes of a cubic on one axis (start, 2 controls, end). */
  function cubicRange(p0, p1, p2, p3) {
    let lo = Math.min(p0, p3), hi = Math.max(p0, p3);
    const a = -p0 + 3 * p1 - 3 * p2 + p3, b = 2 * (p0 - 2 * p1 + p2), c = p1 - p0;
    const ts = [];
    if (Math.abs(a) < 1e-12) { if (Math.abs(b) > 1e-12) ts.push(-c / b); }
    else { const D = b * b - 4 * a * c; if (D >= 0) { const s = Math.sqrt(D); ts.push((-b + s) / (2 * a), (-b - s) / (2 * a)); } }
    for (const t of ts) if (t > 0 && t < 1) {
      const u = 1 - t, v = u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
      lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    return [lo, hi];
  }

  /**
   * pdf.js constructPath data (DrawOPS, user space) through matrix m → { segs, d, box, subs }.
   * segs: [['M', x, y] | ['L', x, y] | ['C', x1, y1, x2, y2, x, y] | ['Z']] in page pt; quads become cubics.
   */
  function pathOf(data, m) {
    const segs = [];
    let i = 0, cx = 0, cy = 0, sx = 0, sy = 0, subs = 0;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const grow = (x, y) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };
    while (data && i < data.length) {
      const op = data[i++];
      if (op === DRAW.move) { const [x, y] = ap(m, data[i], data[i + 1]); i += 2; segs.push(['M', x, y]); cx = sx = x; cy = sy = y; subs++; grow(x, y); }
      else if (op === DRAW.line) { const [x, y] = ap(m, data[i], data[i + 1]); i += 2; segs.push(['L', x, y]); cx = x; cy = y; grow(x, y); }
      else if (op === DRAW.curve || op === DRAW.quad) {
        let p1, p2, p3;
        if (op === DRAW.curve) { p1 = ap(m, data[i], data[i + 1]); p2 = ap(m, data[i + 2], data[i + 3]); p3 = ap(m, data[i + 4], data[i + 5]); i += 6; }
        else {
          const q = ap(m, data[i], data[i + 1]); p3 = ap(m, data[i + 2], data[i + 3]); i += 4;
          p1 = [cx + 2 / 3 * (q[0] - cx), cy + 2 / 3 * (q[1] - cy)]; p2 = [p3[0] + 2 / 3 * (q[0] - p3[0]), p3[1] + 2 / 3 * (q[1] - p3[1])];
        }
        const rx = cubicRange(cx, p1[0], p2[0], p3[0]), ry = cubicRange(cy, p1[1], p2[1], p3[1]);
        grow(rx[0], ry[0]); grow(rx[1], ry[1]);
        segs.push(['C', p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]]); cx = p3[0]; cy = p3[1];
      } else if (op === DRAW.close) { segs.push(['Z']); cx = sx; cy = sy; }
      else break;   // unknown op: stop (never guess)
    }
    const d = segs.map((s) => s[0] + (s.length > 1 ? ' ' + s.slice(1).map(r2).join(' ') : '')).join(' ');
    return { segs, d, box: box[0] === Infinity ? null : box.map(r3), subs };
  }

  /** One subpath of 4 corners on the axes (M + 3 or 4 L, closed or ending on its start). */
  function isRect(segs) {
    const pts = []; let closed = false;
    for (const s of segs) {
      if (s[0] === 'M') { if (pts.length) return false; pts.push([s[1], s[2]]); }
      else if (s[0] === 'L') pts.push([s[1], s[2]]);
      else if (s[0] === 'Z') closed = true;
      else return false;
    }
    if (pts.length === 5 && Math.abs(pts[4][0] - pts[0][0]) < 0.01 && Math.abs(pts[4][1] - pts[0][1]) < 0.01) { pts.pop(); closed = true; }
    if (pts.length !== 4 || !closed) return false;
    for (let k = 0; k < 4; k++) {
      const a = pts[k], b = pts[(k + 1) % 4];
      if (Math.abs(a[0] - b[0]) > 0.01 && Math.abs(a[1] - b[1]) > 0.01) return false;
    }
    return true;
  }

  /**
   * The 2 × 2 part of a page matrix → { sx, sy, h, rot (degrees clockwise), skew, mirror }.
   * h: the height across the x axis (a skewed text keeps its size: 11 pt sheared is still 11 pt high).
   */
  function axes(m) {
    const sx = Math.hypot(m[0], m[1]), sy = Math.hypot(m[2], m[3]);
    const dot = m[0] * m[2] + m[1] * m[3], cross = m[0] * m[3] - m[1] * m[2];
    return { sx, sy, h: sx > 0 ? Math.abs(cross) / sx : sy, rot: r2(Math.atan2(m[1], m[0]) * 180 / Math.PI), skew: sx > 0 && sy > 0 && Math.abs(dot) / (sx * sy) > 0.02, mirror: cross > 0 };
  }

  const inside = (a, b, t = 0.5) => a[0] >= b[0] - t && a[1] >= b[1] - t && a[2] <= b[2] + t && a[3] <= b[3] + t;
  const meets = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];

  /**
   * Joins text runs on one line: next to each other in paint order, the same font, size, color,
   * mode, angle, clips and alpha, the second starting where the first ends (within 0.15 em along
   * the baseline, 0.5 pt across). Returns a new list; z is renumbered.
   */
  function joinRuns(parts) {
    const out = [];
    for (const p of parts) {
      const q = out[out.length - 1];
      if (q && p.kind === 'text' && q.kind === 'text' && q.font === p.font && Math.abs(q.size - p.size) < 0.01 && q.color === p.color
        && q.mode === p.mode && Math.abs(q.rot - p.rot) < 0.1 && q.skew === p.skew && q.alpha === p.alpha && q.clip.join() === p.clip.join()) {
        const L = Math.hypot(q.x2 - q.x, q.y2 - q.y) || 1;
        const ux = (q.x2 - q.x) / L, uy = (q.y2 - q.y) / L, dx = p.x - q.x2, dy = p.y - q.y2;
        const along = dx * ux + dy * uy, across = Math.abs(dx * uy - dy * ux);
        if (L > 0.01 && across <= 0.5 && Math.abs(along) <= 0.15 * p.size) {
          out[out.length - 1] = { ...q, str: q.str + p.str, x2: p.x2, y2: p.y2, w: r2(q.w + along + p.w), trail: p.trail, ops: q.ops + p.ops, box: union(q.box, p.box).map(r3), ...(q.oi ? { oi: q.oi.concat(p.oi || []) } : {}) };
          continue;
        }
      }
      out.push(p);
    }
    return out.map((p, z) => ({ ...p, z }));
  }

  /* ── Font names: the name table of an OpenType or TrueType file (bounds-checked; untrusted bytes) ── */
  function fontNames(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 12) return null;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), len = bytes.length;
    const tag = dv.getUint32(0);
    if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return null;   // 1.0, 'OTTO', 'true'
    const nt = dv.getUint16(4);
    if (nt > 64 || 12 + 16 * nt > len) return null;
    let off = -1, tl = 0;
    for (let i = 0; i < nt; i++) {
      const o = 12 + 16 * i;
      if (dv.getUint32(o) === 0x6e616d65) { off = dv.getUint32(o + 8); tl = dv.getUint32(o + 12); break; }   // 'name'
    }
    if (off < 0 || tl < 6 || off + tl > len) return null;
    const count = dv.getUint16(off + 2), so = dv.getUint16(off + 4);
    if (count > 1024 || 6 + 12 * count > tl || so > tl) return null;
    const best = {};   // nameID → [rank, string]
    for (let i = 0; i < count; i++) {
      const o = off + 6 + 12 * i, pid = dv.getUint16(o), eid = dv.getUint16(o + 2), lang = dv.getUint16(o + 4);
      const id = dv.getUint16(o + 6), l = dv.getUint16(o + 8), so2 = dv.getUint16(o + 10);
      if (![1, 2, 4, 6, 16, 17].includes(id)) continue;
      const rank = pid === 3 && eid === 1 && lang === 0x409 ? 0 : pid === 3 && (eid === 1 || eid === 0) ? 1 : pid === 1 && eid === 0 ? 2 : pid === 0 ? 3 : 9;
      if (rank === 9 || (best[id] && best[id][0] <= rank)) continue;
      const at = off + so + so2;
      if (so + so2 + l > tl || l === 0) continue;
      let s = '';
      if (pid === 1) for (let k = 0; k < l; k++) { const c = bytes[at + k]; s += c < 128 ? String.fromCharCode(c) : '?'; }
      else for (let k = 0; k + 1 < l; k += 2) s += String.fromCharCode(dv.getUint16(at + k));
      s = s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200);
      if (s) best[id] = [rank, s];
    }
    const get = (id) => (best[id] ? best[id][1] : null);
    if (!get(1) && !get(4) && !get(6)) return null;
    return { family: get(1), sub: get(2), full: get(4), ps: get(6), tfamily: get(16), tsub: get(17) };
  }

  /* ── Pixels: a pdf.js image object → RGBA ── */
  function rgbaOf(img) {
    const w = img.width, h = img.height, out = new Uint8ClampedArray(w * h * 4);
    if (img.bitmap && typeof document !== 'undefined') {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'); g.drawImage(img.bitmap, 0, 0);
      out.set(g.getImageData(0, 0, w, h).data); cv.width = 0;
      return out;
    }
    const d = img.data; if (!d) return null;
    if (img.kind === 3 && d.length >= w * h * 4) out.set(d.subarray(0, w * h * 4));
    else if (img.kind === 2 && d.length >= w * h * 3) for (let i = 0, j = 0; i < w * h; i++, j += 3) { out[4 * i] = d[j]; out[4 * i + 1] = d[j + 1]; out[4 * i + 2] = d[j + 2]; out[4 * i + 3] = 255; }
    else if (img.kind === 1) {
      const row = (w + 7) >> 3;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = d[y * row + (x >> 3)] & (128 >> (x & 7)) ? 255 : 0; const o = 4 * (y * w + x); out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255; }
    } else return null;
    return out;
  }

  const getObj = (store, id) => new Promise((res, rej) => { try { store.get(id, res); } catch (e) { rej(e); } });

  /* ── The reader ── */
  async function read(lib, bytes, opts) {
    const o = opts || {};
    if (!(bytes instanceof Uint8Array) || bytes.length < 5 || String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') return { ok: false, error: 'notPdf' };
    if (bytes.length > CAPS.bytes) return { ok: false, error: 'bytes' };
    let task = null, cancelled = false;
    try {
      let doc;
      try {
        task = lib.getDocument({ data: bytes.slice(), ...OPTIONS });
        const destroy = task.destroy.bind(task);
        task.destroy = () => { cancelled = true; return destroy(); };
        if (o.onTask) o.onTask(task);
        doc = await task.promise;
      } catch (e) {
        if (cancelled) return { ok: false, error: 'cancel' };
        return { ok: false, error: 'broken', locked: !!(e && e.name === 'PasswordException') };
      }
      const pages = doc.numPages;   // E21.1: more than 1 page is no longer refused: page 1 is read
      const page = await doc.getPage(1);
      const list = await page.getOperatorList({ annotationMode: lib.AnnotationMode ? lib.AnnotationMode.DISABLE : 0 });
      if (cancelled) return { ok: false, error: 'cancel' };
      if (list.fnArray.length > CAPS.ops) return { ok: false, error: 'ops' };
      const r = await walk(lib, page, list, () => cancelled);
      if (cancelled) return { ok: false, error: 'cancel' };
      if (r && r.ok) r.pages = pages;
      return r;
    } catch (e) {
      return { ok: false, error: cancelled ? 'cancel' : 'broken' };
    } finally {
      if (task && !cancelled) task.destroy().catch(() => {});
    }
  }

  async function walk(lib, page, list, gone) {
    const OPS = lib.OPS, NAME = {};
    for (const k of Object.keys(OPS)) NAME[OPS[k]] = k;
    const vp = page.getViewport({ scale: 1 });
    const VP = vp.transform.slice();
    const pageBox = [0, 0, vp.width, vp.height];
    const parts = [], clips = [], images = [], fontKeys = new Set(), mcidSeen = new Set();
    const stats = { ops: list.fnArray.length, showText: 0, painted: 0, clipOps: 0, images: 0, forms: 0, mcids: 0, artifacts: 0, skipped: {} };
    let gs = { ctm: [1, 0, 0, 1, 0, 0], fill: '#000000', stroke: '#000000', pat: null, lw: 1, ca: 1, CA: 1, smask: false, moi: null, clips: [], form: null, group: 0,
      font: null, size: 0, cs: 0, ws: 0, hs: 1, lead: 0, rise: 0, mode: 0 };
    const stack = [], marked = [];
    let tm = [1, 0, 0, 1, 0, 0], tlm = tm, pendingClip = null, forms = 0, cur = 0;
    let mask = null, handed = 0;   // I2: the ops of the soft-mask group just read, for the next SMask state (pdf.js tempSMask)
    const fonts = {};
    const fontOf = async (key) => {
      if (!(key in fonts)) {
        fonts[key] = null;
        try { fonts[key] = await getObj(key.startsWith('g_') ? page.commonObjs : page.objs, key); } catch (e) { fonts[key] = null; }
      }
      return fonts[key];
    };
    const mcid = () => { for (let k = marked.length - 1; k >= 0; k--) if (marked[k] != null) return marked[k]; return null; };
    const M = () => mul(gs.ctm, VP);
    const clipBox = () => gs.clips.reduce((b, id) => { const c = clips[id].box; return [Math.max(b[0], c[0]), Math.max(b[1], c[1]), Math.min(b[2], c[2]), Math.min(b[3], c[3])]; }, pageBox);
    const keep = (box) => gs.clips.filter((id) => !(clips[id].rect && inside(box, clips[id].box)));
    // E21 Part 8b L3: a part whose box or matrix is not finite (Infinity from nested cm) is dropped and counted
    const finite = (p) => p.box.every(Number.isFinite) && (!p.m || p.m.every(Number.isFinite))
      && (p.kind !== 'text' || [p.x, p.y, p.x2, p.y2, p.size, p.w].every(Number.isFinite));
    const push = (p) => {
      if (!p.box || !finite(p)) { stats.skipped.nonFinite = (stats.skipped.nonFinite || 0) + 1; return; }
      if (parts.length >= CAPS.parts) throw Object.assign(new Error('parts'), { cap: 'parts' });
      const moi = gs.moi || [];
      handed += moi.length;
      if (handed > CAPS_MASK) throw Object.assign(new Error('ops'), { cap: 'ops' });
      const hidden = gs.clips.some((id) => !meets(p.box, clips[id].box));
      parts.push({ ...p, mcid: mcid(), form: gs.form, clip: keep(p.box), alpha: r3(p.kind === 'path' && p.stroke && !p.fill ? gs.CA : gs.ca), smask: gs.smask, group: gs.group > 0, ...(hidden ? { hidden: true } : {}), oi: [cur].concat(moi) });
    };
    const addClip = (data, rule) => {
      const pth = pathOf(data, M());
      if (!pth.box) return;
      clips.push({ id: clips.length, d: pth.d, rule, box: pth.box, rect: isRect(pth.segs) });
      gs.clips = [...gs.clips, clips.length - 1];
      stats.clipOps++;
    };
    const moveText = (x, y) => { tlm = mul([1, 0, 0, 1, x, y], tlm); tm = tlm; };

    async function showText(glyphs) {
      stats.showText++;
      const f = await fontOf(gs.font) || {};
      fontKeys.add(gs.font);
      const fm = Array.isArray(f.fontMatrix) || ArrayBuffer.isView(f.fontMatrix) ? f.fontMatrix : [0.001, 0, 0, 0.001, 0, 0];
      const size = gs.size, hs = gs.hs;
      let tx = 0, str = '', inkEnd = 0;   // inkEnd: the advance after the last glyph that is not a space
      for (const gl of glyphs || []) {
        if (typeof gl === 'number') {   // a TJ adjustment; a gap of 0.2 em or more reads as a space
          if (gl <= -200 && str && !/\s$/.test(str)) str += ' ';
          tx += -gl / 1000 * size * hs; continue;
        }
        if (!gl) continue;
        const uni = gl.unicode || '';
        tx += ((gl.width || 0) * fm[0] * size + gs.cs + (gl.isSpace ? gs.ws : 0)) * hs;
        if (!/^\s*$/.test(uni)) inkEnd = tx;
        str += uni;
      }
      const T = mul(tm, M());
      const a = axes(T), start = ap(T, 0, gs.rise), end = ap(T, tx, gs.rise);
      const asc = typeof f.ascent === 'number' && f.ascent > 0 ? f.ascent : 0.8, desc = typeof f.descent === 'number' && f.descent < 0 ? f.descent : -0.2;
      const corners = [[0, gs.rise + asc * size], [tx, gs.rise + asc * size], [0, gs.rise + desc * size], [tx, gs.rise + desc * size]].map(([x, y]) => ap(T, x, y));
      const box = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))].map(r3);
      tm = mul([1, 0, 0, 1, tx, 0], tm);
      if (gs.mode === 3 || gs.mode === 7) { stats.skipped.invisibleText = (stats.skipped.invisibleText || 0) + 1; return; }
      if (!str) return;
      const stroke = gs.mode === 1 || gs.mode === 5;
      push({
        kind: 'text', z: parts.length, str, font: gs.font, size: r3(size * a.h), hs: r3(a.h ? hs * a.sx / a.h : hs),
        color: stroke ? gs.stroke : gs.fill, pat: stroke ? null : gs.pat, mode: gs.mode,
        x: r2(start[0]), y: r2(start[1]), x2: r2(end[0]), y2: r2(end[1]), w: r2(Math.abs(tx) * a.sx), trail: r2(Math.max(0, tx - inkEnd) * a.sx),
        rot: a.rot, skew: a.skew, mirror: a.mirror, ops: 1, type3: !!f.isType3Font, box
      });
    }

    // E21 Part 8b L1: one RGBA copy per picture id (a repeat paint costs no new pixels); new pixels count to CAPS_PIXELS
    const byId = new Map(), weighed = new Set();
    let pixels = 0;
    /** The picture caps, checked before any copy: the sides, and the new pixels. True: it has a size. */
    function weigh(img, id) {
      const w = img && img.width, h = img && img.height;
      if (!(w > 0 && h > 0)) return false;
      if (w > CAPS.side || h > CAPS.side) throw Object.assign(new Error('side'), { cap: 'side' });
      if (id != null && weighed.has(id)) return true;
      pixels += w * h;
      if (pixels > CAPS_PIXELS) throw Object.assign(new Error('side'), { cap: 'side' });
      if (id != null) weighed.add(id);
      return true;
    }
    /** The picture of a paint op: { img, stencil, id (none: inline and stencils) }, or null for any other op. */
    async function picture(op, a) {
      switch (op) {
        case 'paintImageXObject': case 'paintImageXObjectRepeat': {
          const id = a[0];
          return { img: await getObj(String(id).startsWith('g_') ? page.commonObjs : page.objs, id), stencil: false, id };
        }
        case 'paintInlineImageXObject': return { img: a[0], stencil: false };
        case 'paintImageMaskXObject': return { img: a[0], stencil: true };
        default: return null;
      }
    }
    async function image({ img, stencil, id }) {
      stats.images++;
      const m = M(), a = axes(m);
      const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => ap(m, x, y));
      const box = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))].map(r3);
      if (!weigh(img, id)) return;
      const w = img.width, h = img.height;
      let pix = null, aMin = 255, aMax = 255;
      const seen = id != null && byId.get(id);
      if (seen) ({ pix, aMin, aMax } = seen);
      else {
        if (!stencil) {
          const px = rgbaOf(img);
          if (px) {
            aMin = 255; aMax = 0;
            for (let i = 3; i < px.length; i += 4) { const v = px[i]; if (v < aMin) aMin = v; if (v > aMax) aMax = v; }
            pix = images.length; images.push(px);
          }
        }
        if (id != null) byId.set(id, { pix, aMin, aMax });
      }
      push({ kind: 'image', z: parts.length, w, h, m: m.map(r3), rot: a.rot, skew: a.skew, mirror: a.mirror, ppi: r2(w / (a.sx / 72)),
        rgba: aMin < 255, alphaMin: aMin, alphaMax: aMax, pix, ...(stencil ? { stencil: true, color: gs.fill } : {}), box });
    }

    const fn = list.fnArray, args = list.argsArray;
    for (let i = 0; i < fn.length; i++) {
      if ((i & 1023) === 0 && gone()) return { ok: false, error: 'cancel' };
      cur = i;
      const op = NAME[fn[i]], a = args[i] || [];
      try {
        switch (op) {
          case 'save': stack.push(gs); gs = { ...gs }; break;
          case 'restore': if (stack.length) gs = stack.pop(); break;
          case 'transform': gs.ctm = mul(Array.from(a), gs.ctm); break;
          case 'setLineWidth': gs.lw = a[0]; break;
          case 'setFillRGBColor': gs.fill = color(a); gs.pat = null; break;
          case 'setStrokeRGBColor': gs.stroke = color(a); break;
          case 'setFillTransparent': gs.fill = null; gs.pat = null; break;
          case 'setStrokeTransparent': gs.stroke = null; break;
          case 'setFillColorN': gs.fill = null; gs.pat = typeof a[0] === 'string' ? a[0] : 'pattern'; break;
          case 'setStrokeColorN': gs.stroke = null; break;
          case 'setGState':
            for (const [k, v] of a[0] || []) {
              if (k === 'ca') gs.ca = v; else if (k === 'CA') gs.CA = v; else if (k === 'LW') gs.lw = v;
              else if (k === 'SMask') { gs.smask = !!v; gs.moi = v ? mask : null; mask = null; } else if (k === 'Font') { gs.font = v[0]; gs.size = v[1]; }
            }
            break;
          case 'setFont': gs.font = a[0]; gs.size = a[1]; break;
          case 'setCharSpacing': gs.cs = a[0]; break;
          case 'setWordSpacing': gs.ws = a[0]; break;
          case 'setHScale': gs.hs = a[0] / 100; break;
          case 'setLeading': gs.lead = a[0]; break;
          case 'setTextRise': gs.rise = a[0]; break;
          case 'setTextRenderingMode': gs.mode = a[0]; break;
          case 'beginText': tm = tlm = [1, 0, 0, 1, 0, 0]; break;
          case 'endText': break;
          case 'setTextMatrix': { const v = a.length === 1 ? a[0] : a; tm = tlm = Array.from(v).slice(0, 6); break; }
          case 'moveText': moveText(a[0], a[1]); break;
          case 'setLeadingMoveText': gs.lead = -a[1]; moveText(a[0], a[1]); break;
          case 'nextLine': moveText(0, -gs.lead); break;
          case 'showText': await showText(a[0]); break;
          case 'clip': pendingClip = 'nz'; break;
          case 'eoClip': pendingClip = 'eo'; break;
          case 'constructPath': {
            const paint = NAME[a[0]], data = a[1] && a[1][0];
            if (pendingClip) { if (data) addClip(data, pendingClip); pendingClip = null; }
            if (!data || paint === 'endPath') break;
            const fills = ['fill', 'eoFill', 'fillStroke', 'eoFillStroke', 'closeFillStroke', 'closeEOFillStroke'].includes(paint);
            const strokes = ['stroke', 'closeStroke', 'fillStroke', 'eoFillStroke', 'closeFillStroke', 'closeEOFillStroke'].includes(paint);
            if (!fills && !strokes) { stats.skipped[paint] = (stats.skipped[paint] || 0) + 1; break; }
            const pth = pathOf(data, M());
            if (!pth.box) break;
            stats.painted++;
            const lw = strokes ? gs.lw * Math.sqrt(Math.abs(M()[0] * M()[3] - M()[1] * M()[2])) : 0;
            const box = strokes ? [pth.box[0] - lw / 2, pth.box[1] - lw / 2, pth.box[2] + lw / 2, pth.box[3] + lw / 2].map(r3) : pth.box;
            push({ kind: 'path', z: parts.length, d: pth.d, subs: pth.subs, rule: /eo|EO/.test(paint) ? 'eo' : 'nz',
              fill: fills ? gs.fill : null, stroke: strokes ? gs.stroke : null, pat: fills ? gs.pat : null, lw: r3(lw), box });
            break;
          }
          case 'paintFormXObjectBegin': {
            stack.push(gs); gs = { ...gs };
            if (a[0]) gs.ctm = mul(Array.from(a[0]), gs.ctm);
            const bb = a[1];
            if (bb && bb.length === 4) addClip(new Float32Array([0, bb[0], bb[1], 1, bb[2], bb[1], 1, bb[2], bb[3], 1, bb[0], bb[3], 4]), 'nz');
            gs.form = ++forms; stats.forms++;
            break;
          }
          case 'paintFormXObjectEnd': if (stack.length) gs = stack.pop(); break;
          case 'beginGroup':
            // I2: a soft mask's own group (pdf.js handleSMask writes it just before the SMask state) is no part of the
            // page: skip to its endGroup and keep its ops for the parts it masks. Its pictures count to the picture
            // caps as on the page (Part 9c): the bake draws them
            if (a[0] && a[0].smask) {
              mask = [i];
              for (let depth = 1; depth > 0 && i + 1 < fn.length;) {
                mask.push(++i);
                if (fn[i] === OPS.beginGroup) depth++; else if (fn[i] === OPS.endGroup) depth--;
                const pic = await picture(NAME[fn[i]], args[i] || []);
                if (pic) weigh(pic.img, pic.id);
              }
              break;
            }
            stack.push(gs); gs = { ...gs, group: gs.group + 1 }; break;
          case 'endGroup': if (stack.length) gs = stack.pop(); break;
          case 'paintImageXObject': case 'paintImageXObjectRepeat': case 'paintInlineImageXObject': case 'paintImageMaskXObject':
            await image(await picture(op, a)); break;
          case 'paintSolidColorImageMask': {
            const pth = pathOf(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 4]), M());
            stats.painted++;
            push({ kind: 'path', z: parts.length, d: pth.d, subs: 1, rule: 'nz', fill: gs.fill, stroke: null, pat: gs.pat, lw: 0, box: pth.box });
            break;
          }
          case 'shadingFill': {
            const box = clipBox().map(r3);
            if (box[2] > box[0] && box[3] > box[1]) push({ kind: 'shade', z: parts.length, type: Array.isArray(a[0]) && typeof a[0][0] === 'string' ? a[0][0] : 'shading', box });
            break;
          }
          case 'beginMarkedContentProps': {
            const id = typeof a[1] === 'number' ? a[1] : a[1] && typeof a[1].MCID === 'number' ? a[1].MCID : null;
            marked.push(id); if (id != null) mcidSeen.add(id);
            break;
          }
          case 'beginMarkedContent': marked.push(null); if (a[0] === 'Artifact' || (a[0] && a[0].name === 'Artifact')) stats.artifacts++; break;
          case 'endMarkedContent': marked.pop(); break;
          default: break;
        }
      } catch (e) {
        if (e && e.cap) return { ok: false, error: e.cap };
        throw e;
      }
    }
    stats.mcids = mcidSeen.size;
    const fontsOut = {};
    for (const key of fontKeys) {
      const f = fonts[key] || {};
      const nm = f.data ? fontNames(f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data)) : null;
      fontsOut[key] = { key, pdf: typeof f.name === 'string' ? f.name.slice(0, 200) : null, type: f.type || null, bold: !!f.bold, italic: !!f.italic, type3: !!f.isType3Font,
        missing: !!f.missingFile, vertical: !!f.vertical, ascent: r3(f.ascent || 0), descent: r3(f.descent || 0), ...(nm || { family: null, sub: null, full: null, ps: null, tfamily: null, tsub: null }) };
    }
    return { ok: true, page: { w: r3(vp.width), h: r3(vp.height), view: Array.from(page.view).map(r3), rotate: page.rotate || 0 }, fonts: fontsOut, parts: joinRuns(parts), clips, images, stats };
  }

  /** FNV-1a 32 of a picture's pixels (parts.json: proof the pixels came through, without them). */
  function pixHash(px) { let h = 0x811c9dc5; for (let i = 0; i < px.length; i++) { h ^= px[i]; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }
  function toJSON(r) {
    if (!r || !r.ok) return r;
    const { images, pages, ...rest } = r;
    // oi (the paint ops' indices, for baking in the panel) is left out, parts in its place: parts.json stays as Part 2 recorded it
    return { ...rest, parts: rest.parts.map(({ oi, ...p }) => p), images: images.map((px) => ({ bytes: px.length, fnv: pixHash(px) })), ...(pages > 1 ? { pages } : {}) };
  }

  C.importPdf = { CAPS, CAPS_PIXELS, OPTIONS, read, fontNames, toJSON, _pure: { mul, ap, pathOf, isRect, axes, joinRuns, cubicRange, rgbaOf } };
})(globalThis);
