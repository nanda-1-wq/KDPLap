/* ═══════════════════════════════════════════════════
   NicheInk · 10 Metadata: unsaved fields kept on this computer
   (v3 stage 1 Part 7, design 97b "Save failed" and "Offline")
   /js/metadata-keep.js   (used by js/book-metadata.js; the pattern of
   js/cover/offline.js)

   When a save of 10 fails, or the browser is offline, the fields that are
   not saved yet are kept in localStorage: one copy per user and book. The
   copy goes when everything is saved. On the next open, and when the
   connection is back, the fields are sent again. When the row was saved
   after the values were made, 10 asks which to keep.

   The copy: { v, bookId, at, base, fields, from }
     at      when the last of the values was made (server time, ISO)
     base    updated_at of the row this page knew then. A row with exactly
             this time holds nothing this page has not seen, so it never asks.
     fields  the values as autosave sends them
     from    series_name, series_number: the saved value the edit started
             from. They live on the book, whose updated_at moves for other
             reasons too, so the value tells, not the time.

   localStorage can be changed by hand or be damaged: read() returns only
   the writer's 10 fields, each in its own shape (clean). The screen still
   cleans the description, and the database checks every value again.

   kdpMetadataKeep.key(userId, bookId)            → the localStorage key
   kdpMetadataKeep.read(userId, bookId)           → the copy or null
   kdpMetadataKeep.write(userId, bookId, copy)    → true when kept (false: no user, storage full or blocked)
   kdpMetadataKeep.clear(userId, bookId)
   kdpMetadataKeep.clean(fields)                  → the fields with a good shape
   kdpMetadataKeep.newer(copy, updatedAt)         → the row was saved after the values were made: ask
   kdpMetadataKeep.open(copy, metadata, book)     → the fields that differ from what is saved
   kdpMetadataKeep.seriesMoved(copy, book)        → the series was changed in another place since: ask
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const PREFIX = 'nicheink.metadata.v1.';
  const BOOK_FIELDS = ['series_name', 'series_number'];

  // The limits are the ones of 0042 (and 0007 for the series).
  const size = (s) => [...s].length;
  const text = (max) => (v) => v === null || (typeof v === 'string' && size(v) <= max);
  const texts = (n, max) => (v) => Array.isArray(v) && v.length <= n && v.every((x) => typeof x === 'string' && size(x) <= max);
  const whole = (min, max) => (v) => v === null || (Number.isInteger(v) && v >= min && v <= max);
  const code = (v) => v === null || (typeof v === 'string' && /^[a-z_]{1,30}$/.test(v));
  const person = (c) => !!c && typeof c === 'object' && code(c.role) && c.role !== null
    && typeof c.first === 'string' && size(c.first) <= 100 && typeof c.last === 'string' && size(c.last) <= 100;
  const SHAPE = {
    author_first: text(100), author_last: text(100), edition: text(50), ai_tools: text(300),
    contributors: (v) => Array.isArray(v) && v.length <= 10 && v.every(person),
    description: (v) => typeof v === 'string' && size(v) <= 12000,
    unsourced: texts(10, 20), keywords: texts(7, 100), categories: texts(3, 250),
    explicit: (v) => v === null || typeof v === 'boolean',
    age_min: whole(0, 18), age_max: whole(0, 18),
    rights: code, ai_used: code, ai_text: code, ai_images: code, ai_translations: code, isbn_choice: code,
    series_name: text(200), series_number: whole(1, 999)
  };

  const key = (userId, bookId) => `${PREFIX}${userId}.${bookId}`;
  const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);

  function clean(fields) {
    const out = {};
    if (!isObject(fields)) return out;
    Object.keys(SHAPE).forEach((k) => { if (has(fields, k) && SHAPE[k](fields[k])) out[k] = fields[k]; });
    return out;
  }

  function read(userId, bookId) {
    if (!userId) return null;
    try {
      const c = JSON.parse(root.localStorage.getItem(key(userId, bookId)));
      if (!isObject(c) || c.bookId !== bookId || !Number.isFinite(Date.parse(c.at))) return null;
      const fields = clean(c.fields);
      if (!Object.keys(fields).length) return null;
      return { fields, from: isObject(c.from) ? c.from : {}, at: c.at, base: typeof c.base === 'string' ? c.base : null };
    } catch (e) { return null; }
  }
  function write(userId, bookId, c) {
    if (!userId) return false;
    try {
      root.localStorage.setItem(key(userId, bookId), JSON.stringify({ v: 1, bookId, at: c.at, base: c.base, fields: c.fields, from: c.from }));
      return true;
    } catch (e) { return false; }
  }
  function clear(userId, bookId) {
    try { root.localStorage.removeItem(key(userId, bookId)); } catch (e) { /* storage blocked */ }
  }

  function newer(copy, updatedAt) {
    const made = Date.parse(copy.at), saved = Date.parse(updatedAt), base = Date.parse(copy.base);
    return Number.isFinite(made) && Number.isFinite(saved) && saved > made && saved !== base;
  }
  function open(copy, metadata, book) {
    const out = {};
    Object.keys(copy.fields).forEach((k) => {
      const saved = (BOOK_FIELDS.includes(k) ? book : metadata) || {};
      if (!same(copy.fields[k], saved[k])) out[k] = copy.fields[k];
    });
    return out;
  }
  const seriesMoved = (copy, book) => BOOK_FIELDS.some((k) => has(copy.fields, k) && has(copy.from, k)
    && !same(book[k], copy.from[k]) && !same(book[k], copy.fields[k]));

  root.kdpMetadataKeep = { key, read, write, clear, clean, newer, open, seriesMoved };
})(globalThis);
