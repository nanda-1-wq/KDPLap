/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: the page model (v3 stage 3, Part 4)
   /js/aplus/model.js   (pure, no DOM; tested by tests/aplus-model.test.js)

   A page is book_aplus.modules exactly as the database stores it (0043_book_aplus.sql, and 0044_aplus_fixes.sql
   for the three parts marked 0044):
     module  { id, type, role, text: { heading, body }, pics: [picture] }
             0044: an image_overlay has one more key, look: 'dark' | 'light' (KDP's Dark Text and Light Text Overlay)
     picture { id, bg, layers, made: { template, key } | null, own: { asset, no_words_at } | null, alt, prompt }
             0044: a picture of three_images may have its own text: { heading, body }
     0044: a picture layer may have no_words_at, the time of its "no words" tick (the server's, as own.no_words_at)
   Layers are 09's layers (text, image, shape; an icon is a shape), read by 09's own normalizer
   (kdpCover.model.normalizeLayer). No groups. The one A+ layer is the cover marker: an image layer
   { part: 'cover', look } that the picture draws from the live cover, so nothing of the cover is copied.
   09's normalizer would turn its look into 'none' (09's looks are none, bw, sepia), so a marker is read here.

   Load after js/cover/geo.js, textlayout.js, shapes.js, names.js and model.js (09).

   kdpAplus.model
     SIZES { type: { w, h } | null }   the board and file size of each module's picture (one table, plan section 4)
     ROLES, TYPES, LOOKS (the cover marker), OVERLAY_LOOKS (an image_overlay module), CAPS, ID, MIN_PT
     newId()                           → a new module or picture id
     module(o) / picture(o)            → exactly 0043's keys, with empty defaults; an image_overlay also gets its look
     marker(id, look, box) / isMarker(l)
     readLayer(l) / readPicture(p, type) / readModule(m) / readPage(list)
                                       → what 0043 and 0044 take; type: the picture's module type; a part it cannot take is dropped (never a whole page)
     pageOk(list)                      → the same answer as public.aplus_modules_ok (tests/lib/aplus-cases.js)
     fits(list)                        → { ok, bytes, reason }: 512 KB of the page as Postgres counts it
     textPx(l)                         → a text layer's size in px on the board (pt at 70 px per inch)
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = root.kdpCover;
  const A = (root.kdpAplus = root.kdpAplus || {});

  // KDP's sizes, from other guides (the help pages give none; plan Q3): a correction is one line here.
  const SIZES = Object.freeze({
    image_header: Object.freeze({ w: 970, h: 600 }),
    single_left: Object.freeze({ w: 600, h: 600 }),
    single_right: Object.freeze({ w: 600, h: 600 }),
    three_images: Object.freeze({ w: 600, h: 600 }),
    image_overlay: Object.freeze({ w: 1940, h: 600 }),
    standard_text: null,
  });
  const TYPES = Object.keys(SIZES);
  const ROLES = Object.freeze(['promise', 'method', 'benefits', 'inside', 'change']);
  const LOOKS = Object.freeze(['flat', 'standing', 'devices']);
  const OVERLAY_LOOKS = Object.freeze(['dark', 'light']);
  // 0044's caps (aplus_modules_ok, aplus_picture_ok) and 0030's (cover_layers_ok); limits-parity compares them.
  // heading and body are the caps of a module's text and of one picture's text.
  const CAPS = Object.freeze({ modules: 5, pics: 3, layers: 60, bytes: 524288, heading: 500, body: 10000, alt: 500, prompt: 1000,
    noWordsAt: 40, layerCap: 200, text: 2000 });
  const ID = /^[A-Za-z0-9_-]{1,64}$/;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const HEX = /^#[0-9A-F]{6}$/;
  const LOOK = /^[a-z0-9_]{1,20}$/;
  const PT = 70 / 72;
  const MIN_PT = 28.8;   // 28 px on the board, KDP's phone size (kdpAplusRules.LIMITS.textPx)

  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const chars = (s) => [...s].length;   // as Postgres char_length
  const str = (v, cap) => (typeof v === 'string' ? [...v].slice(0, cap).join('') : '');
  const exact = (o, keys) => isObj(o) && Object.keys(o).length === keys.length && keys.every((k) => Object.hasOwn(o, k));

  function newId() {
    const c = root.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }

  function module(o) {
    const x = o || {};
    return { id: x.id || newId(), type: x.type, role: x.role === undefined ? null : x.role,
      text: { heading: x.heading || '', body: x.body || '' }, pics: Array.isArray(x.pics) ? x.pics : [], ...lookOf(x) };
  }
  /** { look } for an image_overlay (dark when it says none), nothing for any other type. */
  function lookOf(m) {
    return m.type === 'image_overlay' ? { look: OVERLAY_LOOKS.includes(m.look) ? m.look : 'dark' } : {};
  }
  function picture(o) {
    const x = o || {};
    return { id: x.id || newId(), bg: x.bg || '#FFFFFF', layers: Array.isArray(x.layers) ? x.layers : [], made: x.made || null,
      own: x.own || null, alt: x.alt || '', prompt: x.prompt || '' };
  }

  /** The cover marker: drawn from the live cover in a look (flat, standing, devices) inside its box. */
  function marker(id, look, box) {
    return { id, type: 'image', part: 'cover', look, name: 'Your cover', x: box.x, y: box.y, w: box.w, h: box.h,
      rot: 0, op: 100, lock: false, noExport: false, hidden: false };
  }
  const isMarker = (l) => isObj(l) && l.type === 'image' && l.part === 'cover';

  const fin = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  // 09's own id rule (model.js okId): what its normalizer keeps, a marker keeps
  const okLayerId = (id) => (Number.isInteger(id) && id > 0) || (typeof id === 'string' && ID.test(id));

  function readMarker(l) {
    if (!isMarker(l) || !okLayerId(l.id) || typeof l.look !== 'string' || !LOOKS.includes(l.look)) return null;
    const o = { id: l.id, type: 'image', part: 'cover', look: l.look, name: 'Your cover', x: fin(l.x, 0), y: fin(l.y, 0),
      w: Math.max(1, fin(l.w, 100)), h: Math.max(1, fin(l.h, 100)), rot: Math.min(180, Math.max(-180, fin(l.rot, 0))),
      op: Math.min(100, Math.max(0, fin(l.op, 100))), lock: l.lock === true, noExport: l.noExport === true, hidden: l.hidden === true };
    if (typeof l.label === 'string' && l.label.trim()) o.label = l.label.slice(0, C.model.CAPS.label);
    return o;
  }
  /** One layer as 0043 takes it: a marker, or what 09's normalizer keeps (it drops every field it does not know). */
  function readLayer(l) {
    if (isObj(l) && Object.hasOwn(l, 'part')) return readMarker(l);
    const o = C.model.normalizeLayer(l);
    if (!o || !okLayerId(o.id)) return null;
    // 09 does not know the tick, so its normalizer dropped it
    if (o.type === 'image' && okTick(l.no_words_at)) o.no_words_at = l.no_words_at;
    return o;
  }
  const okTick = (t) => typeof t === 'string' && chars(t) <= CAPS.noWordsAt;

  function readMade(v) {
    return exact(v, ['template', 'key']) && typeof v.template === 'string' && ID.test(v.template) && typeof v.key === 'string' && ID.test(v.key)
      ? { template: v.template, key: v.key } : null;
  }
  function readOwn(v) {
    if (!isObj(v) || typeof v.asset !== 'string' || !UUID.test(v.asset)) return null;
    return { asset: v.asset, no_words_at: okTick(v.no_words_at) ? v.no_words_at : null };
  }
  const readText = (v) => ({ heading: str(v.heading, CAPS.heading), body: str(v.body, CAPS.body) });
  /** type: the module's. A picture keeps its own text in three_images only. */
  function readPicture(p, type) {
    if (!isObj(p) || typeof p.id !== 'string' || !ID.test(p.id)) return null;
    const bg = typeof p.bg === 'string' && /^#[0-9A-Fa-f]{6}$/.test(p.bg) ? p.bg.toUpperCase() : '#FFFFFF';
    const seen = new Set(), layers = [];
    for (const raw of Array.isArray(p.layers) ? p.layers : []) {
      const l = readLayer(raw);
      if (!l || seen.has(l.id)) continue;
      seen.add(l.id); layers.push(l);
      if (layers.length >= CAPS.layers) break;
    }
    const out = { id: p.id, bg, layers, made: readMade(p.made), own: readOwn(p.own), alt: str(p.alt, CAPS.alt), prompt: str(p.prompt, CAPS.prompt) };
    if (type === 'three_images' && isObj(p.text)) out.text = readText(p.text);
    return out;
  }
  function readModule(m, picIds) {
    if (!isObj(m) || typeof m.id !== 'string' || !ID.test(m.id) || !TYPES.includes(m.type)) return null;
    const pics = [];
    for (const raw of Array.isArray(m.pics) ? m.pics : []) {
      const p = readPicture(raw, m.type);
      if (!p || picIds.has(p.id)) continue;
      picIds.add(p.id); pics.push(p);
      if (pics.length >= CAPS.pics) break;
    }
    return { id: m.id, type: m.type, role: ROLES.includes(m.role) ? m.role : null,
      text: readText(isObj(m.text) ? m.text : {}), pics, ...lookOf(m) };
  }
  /** A stored or copied page, as 0043 and 0044 take it: unknown modules and parts are left out, the order is kept. */
  function readPage(list) {
    const out = [], ids = new Set(), picIds = new Set();
    for (const raw of Array.isArray(list) ? list : []) {
      const m = readModule(raw, picIds);
      if (!m || ids.has(m.id)) continue;
      ids.add(m.id); out.push(m);
      if (out.length >= CAPS.modules) break;
    }
    return out;
  }

  // ── The database's answer, branch for branch (0044 aplus_picture_ok and aplus_modules_ok, 0030 cover_layers_ok) ──
  const bytes = (v) => C.model.pgBytes(v);

  function layersOk(list) {   // cover_layers_ok
    if (!Array.isArray(list) || list.length > CAPS.layerCap || bytes(list) > CAPS.bytes) return false;
    return list.every((e) => isObj(e) && okJsonId(e.id) && ['text', 'image', 'shape'].includes(e.type)
      && !(e.type === 'text' && chars(e.text == null ? '' : textOf(e.text)) > CAPS.text));
  }
  const okJsonId = (id) => (typeof id === 'number' && Number.isFinite(id)) || typeof id === 'string';
  // e ->> 'text' of a non-string is its JSON text
  const textOf = (v) => (typeof v === 'string' ? v : JSON.stringify(v));

  const textOk = (t) => exact(t, ['heading', 'body']) && typeof t.heading === 'string' && chars(t.heading) <= CAPS.heading
    && typeof t.body === 'string' && chars(t.body) <= CAPS.body;
  const tickOk = (l) => l.type === 'image' && !Object.hasOwn(l, 'part') && (l.no_words_at === null || okTick(l.no_words_at));

  function pictureOk(p) {
    const hasText = isObj(p) && Object.hasOwn(p, 'text');   // moduleOk: in three_images only
    if (!exact(p, ['id', 'bg', 'layers', 'made', 'own', 'alt', 'prompt', ...(hasText ? ['text'] : [])])) return false;
    if (hasText && !textOk(p.text)) return false;
    if (typeof p.id !== 'string' || !ID.test(p.id)) return false;
    if (typeof p.bg !== 'string' || !HEX.test(p.bg)) return false;
    if (typeof p.alt !== 'string' || chars(p.alt) > CAPS.alt) return false;
    if (typeof p.prompt !== 'string' || chars(p.prompt) > CAPS.prompt) return false;
    if (p.made !== null && !(exact(p.made, ['template', 'key']) && typeof p.made.template === 'string' && ID.test(p.made.template)
      && typeof p.made.key === 'string' && ID.test(p.made.key))) return false;
    if (p.own !== null && !(exact(p.own, ['asset', 'no_words_at']) && typeof p.own.asset === 'string' && UUID.test(p.own.asset)
      && (p.own.no_words_at === null || (typeof p.own.no_words_at === 'string' && chars(p.own.no_words_at) <= CAPS.noWordsAt)))) return false;
    if (!Array.isArray(p.layers) || p.layers.length > CAPS.layers || !layersOk(p.layers)) return false;
    return !p.layers.some((l) => Object.keys(l).some((k) => /^group/i.test(k) || k.toLowerCase() === 'layers')
      || (Object.hasOwn(l, 'part') && !(l.type === 'image' && l.part === 'cover' && typeof l.look === 'string' && LOOK.test(l.look)))
      || (Object.hasOwn(l, 'no_words_at') && !tickOk(l)));
  }

  function moduleOk(m) {
    const overlay = isObj(m) && m.type === 'image_overlay';
    if (!exact(m, ['id', 'type', 'role', 'text', 'pics', ...(overlay ? ['look'] : [])])) return false;
    if (typeof m.id !== 'string' || !ID.test(m.id) || !TYPES.includes(m.type)) return false;
    if (overlay && !OVERLAY_LOOKS.includes(m.look)) return false;
    if (m.role !== null && !(typeof m.role === 'string' && ROLES.includes(m.role))) return false;
    if (!textOk(m.text)) return false;
    return Array.isArray(m.pics) && m.pics.length <= CAPS.pics && m.pics.every(pictureOk)
      && (m.type === 'three_images' || !m.pics.some((p) => Object.hasOwn(p, 'text')));
  }

  function pageOk(list) {
    if (!Array.isArray(list) || list.length > CAPS.modules || bytes(list) > CAPS.bytes) return false;
    if (!list.every(moduleOk)) return false;
    const pics = list.flatMap((m) => m.pics.map((p) => p.id));
    return new Set(list.map((m) => m.id)).size === list.length && new Set(pics).size === pics.length;
  }

  function fits(list) {
    const n = bytes(list);
    return n > CAPS.bytes ? { ok: false, bytes: n, reason: 'bytes' } : { ok: true, bytes: n };
  }

  const textPx = (l) => l.size * PT;

  A.model = { SIZES, TYPES, ROLES, LOOKS, OVERLAY_LOOKS, CAPS, ID, MIN_PT, PT, newId, module, picture, marker, isMarker,
    readLayer, readPicture, readModule, readPage, pictureOk, moduleOk, pageOk, fits, textPx };
})(globalThis);
