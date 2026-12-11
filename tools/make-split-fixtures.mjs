// node tools/make-split-fixtures.mjs           (from the repo root) writes tests/fixtures/split/
// node tools/make-split-fixtures.mjs --check   builds in memory, compares with the files on disk; exit 1 on a difference
// 09 Cover, E21 Part 2 (plan §4 P2): made-up cover PDFs for the Split cover reader, written by hand
// (as tests/pdf-check.test.js does). Nothing comes from a real cover: the pictures are drawn pixels, the
// words are the mock book's (tests/browser/cover/fixture-design-book.js), the fonts are 2 OFL fonts from our
// 300, subset here: Lora Regular as itself, and Noto Serif Bold renamed "Splittest Serif Condensed" (not in
// the 300; OFL allows renaming, Noto Serif has no Reserved Font Name; see THIRD-PARTY-NOTICES.md).
//   A                   6 × 9 with bleed, 56 pages, white: text in both fonts (one run drawn as 2 touching
//                       showText ops), 2 rects, 5 filled circles, a ring (a stroke clipped to its own circle), free
//                       curves (a 6-petal flower in a form XObject, a 3-subpath logo, even-odd), a circle-clipped
//                       picture, a star-clipped picture, 3 shadow rasters (RGBA, ~96 ppi, alpha ≤ 64), a gradient,
//                       skewed text, a flat background, 2 rect clips that never cut, an MCID per element
//   A-marks             A on a larger page: an equal 27 pt margin and 12 Canva-style crop and fold marks in it
//   B                   A without MCIDs
//   A-spine120          A for 120 pages (the front moves, crossing shapes stretch) + spine text
//   neg-*               2 pages, 5.5 × 8.5, a non-KDP trim (6.3 × 9.3), no bleed, unequal margins, broken bytes,
//                       not a PDF, an empty page
//   fit-*               E21.1 (plan §5), every one for a 6x9/56 book: 12.38 × 9.26 (inside ±1 pt: exact), 12.38 × 9.3,
//                       the front panel only (6.25 × 9.25, A shifted), no bleed, 3 pages, 5.5 × 8.5, 8.5 × 11
//   lines, lines-net    E21.2 (plan docs/reviews/2026-12-09-e21-2-plan.md §4), for an 8.5x11/176 white book, made-up
//                       words, Canva-like: one run per word, a space run in the other font between every two words;
//                       a 2-line front title over 2 alpha-0 copies (ExtGState /ca 0), a 4-line back paragraph, a
//                       justified paragraph (word gaps 2.5 × the space), a 6 × 6 digit grid (no space runs, gaps
//                       ≥ 1 em), a list row with a bullet in its own font. lines-net adds one MCID of 160 small dots
//                       and one of 30 (2 alternating colors, so each dot is its own shape). Own font subsets
//                       (WORDS_LINES), so the 21 files above stay byte-equal.
//   smask               PRODUCE gate 2 G2 Part 5b (I2), for a 6x9/56 book: a gold rect on the back (plain) and a navy
//                       rect on the front painted through an ExtGState luminosity soft mask (a gray axial shading, white
//                       left to black right: a fade). No fonts, no MCIDs, no expected.json entry; the files above stay byte-equal.
// Also writes expected.json (the builder's own list per fixture) and fixtures.sha256.
// Fonts: tests/browser/.cache/cover-fonts (fetched from jsdelivr when missing), checked against font-catalog.js.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(REPO, 'tests/fixtures/split');
const CACHE = path.join(REPO, 'tests/browser/.cache/cover-fonts');
const require = createRequire(import.meta.url);
require('../js/cover/font-catalog.js');
const CHECK = process.argv.includes('--check');

/* ── Numbers and geometry (js/cover/geo.js: bleed 0.125 in, spine per page 0.002252 in on white) ── */
const I = 72, B = 9, PER_PAGE = 0.002252;
const n3 = (v) => { const s = String(Math.round(v * 1000) / 1000); return s === '-0' ? '0' : s; };
function geo(trim, pages, bleed = true) {
  const [tw, th] = trim.split('x').map(Number);
  const b = bleed ? B : 0, trimW = tw * I, trimH = th * I, spine = pages * PER_PAGE * I;
  const foldL = b + trimW, foldR = foldL + spine, W = foldR + trimW + b, H = trimH + 2 * b;
  return { trim, pages, b, trimW, trimH, spine, foldL, foldR, W, H, spineCX: (foldL + foldR) / 2, backCX: b + trimW / 2, frontCX: foldR + trimW / 2 };
}

/* ── Fonts: read, subset (glyphs renumbered, hinting dropped), rename ── */
const sri = (b) => `sha384-${crypto.createHash('sha384').update(b).digest('base64')}`;
async function fontFile(family, weight) {
  const row = globalThis.kdpCover.fontCatalog.find((r) => r[0] === family);
  const f = row && row[4][weight];
  if (!f || row[2] !== 'OFL-1.1') throw new Error(`${family} ${weight}: not an OFL font of the 300`);
  const p = path.join(CACHE, row[3], f[0]);
  let b = fs.existsSync(p) ? fs.readFileSync(p) : null;
  if (!b) {
    const r = await fetch(`https://cdn.jsdelivr.net/npm/${row[3]}/${f[0]}`);
    if (!r.ok) throw new Error(`${family}: HTTP ${r.status}`);
    b = Buffer.from(await r.arrayBuffer());
    fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b);
  }
  if (b.length !== f[1] || sri(b) !== f[2]) throw new Error(`${family} ${weight}: not the pinned bytes`);
  return new Uint8Array(b);
}

function sfnt(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const t = {};
  for (let i = 0; i < dv.getUint16(4); i++) {
    const o = 12 + 16 * i;
    t[String.fromCharCode(...buf.subarray(o, o + 4))] = { off: dv.getUint32(o + 8), len: dv.getUint32(o + 12) };
  }
  const tab = (k) => { if (!t[k]) throw new Error(`font: no ${k}`); return buf.subarray(t[k].off, t[k].off + t[k].len); };
  const v = (k) => { const a = tab(k); return new DataView(a.buffer, a.byteOffset, a.byteLength); };
  const head = v('head'), hhea = v('hhea'), maxp = v('maxp');
  const upm = head.getUint16(18), longLoca = head.getInt16(50) === 1, numGlyphs = maxp.getUint16(4), nh = hhea.getUint16(34);
  const hm = v('hmtx'), loca = v('loca'), glyf = tab('glyf');
  const adv = (g) => hm.getUint16(4 * Math.min(g, nh - 1));
  const lsb = (g) => (g < nh ? hm.getInt16(4 * g + 2) : hm.getInt16(4 * nh + 2 * (g - nh)));
  const at = (g) => (longLoca ? loca.getUint32(4 * g) : loca.getUint16(2 * g) * 2);
  const glyph = (g) => glyf.subarray(at(g), at(g + 1));
  // cmap: (3,10) format 12 or (3,1) format 4
  const cm = v('cmap'); let sub = null, fmt = 0;
  for (let i = 0; i < cm.getUint16(2); i++) {
    const pid = cm.getUint16(4 + 8 * i), eid = cm.getUint16(6 + 8 * i), off = cm.getUint32(8 + 8 * i), f = cm.getUint16(off);
    if (pid === 3 && ((eid === 10 && f === 12) || (eid === 1 && f === 4)) && (!sub || f === 12)) { sub = off; fmt = f; }
  }
  if (sub == null) throw new Error('font: no Unicode cmap');
  function gidOf(u) {
    if (fmt === 12) {
      for (let i = 0, n = cm.getUint32(sub + 12); i < n; i++) {
        const o = sub + 16 + 12 * i, s = cm.getUint32(o), e = cm.getUint32(o + 4);
        if (u >= s && u <= e) return cm.getUint32(o + 8) + u - s;
      }
      return 0;
    }
    const segX2 = cm.getUint16(sub + 6), ends = sub + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
    for (let i = 0; i < segX2 / 2; i++) {
      if (u > cm.getUint16(ends + 2 * i)) continue;
      const s = cm.getUint16(starts + 2 * i); if (u < s) return 0;
      const ro = cm.getUint16(ranges + 2 * i), d = cm.getInt16(deltas + 2 * i);
      if (!ro) return (u + d) & 0xffff;
      const g = cm.getUint16(ranges + 2 * i + ro + 2 * (u - s));
      return g ? (g + d) & 0xffff : 0;
    }
    return 0;
  }
  const names = {};
  { const nt = v('name'), so = nt.getUint16(4);
    for (let i = 0; i < nt.getUint16(2); i++) {
      const o = 6 + 12 * i, pid = nt.getUint16(o), id = nt.getUint16(o + 6), len = nt.getUint16(o + 8), off = nt.getUint16(o + 10);
      if (pid !== 3 || names[id] != null) continue;
      let s = ''; for (let k = 0; k < len; k += 2) s += String.fromCharCode(nt.getUint16(so + off + k));
      names[id] = s;
    } }
  const os2 = v('OS/2'), post = v('post');
  return {
    tab, upm, numGlyphs, adv, lsb, glyph, gidOf, names,
    box: [head.getInt16(36), head.getInt16(38), head.getInt16(40), head.getInt16(42)],
    ascent: hhea.getInt16(4), descent: hhea.getInt16(6), cap: os2.getUint16(0) >= 2 ? os2.getInt16(88) : hhea.getInt16(4),
    italic: post.getInt32(4), post
  };
}

/** Components of a composite glyph: [{ at, gid }] and where the component list ends. */
function components(g) {
  const dv = new DataView(g.buffer, g.byteOffset, g.byteLength), list = [];
  let p = 10, flags;
  do {
    flags = dv.getUint16(p); list.push({ at: p, gid: dv.getUint16(p + 2) });
    p += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
  } while (flags & 0x20);
  return { list, end: p };
}

function concat(parts) {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const u16 = (v) => [(v >> 8) & 255, v & 255];
const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];

/**
 * A subset of font f with the characters of `text`: glyph 0, then the used glyphs (and their components) in
 * their old order. Returns { bytes, gid(ch) → new glyph id, adv(newGid) in font units, f }.
 */
function subset(f, text, rename) {
  const want = new Set([0]);
  const add = (g) => {
    if (want.has(g)) return; want.add(g);
    const d = f.glyph(g); if (d.length && new DataView(d.buffer, d.byteOffset).getInt16(0) < 0) for (const c of components(d).list) add(c.gid);
  };
  const chars = [...new Set([...text])].sort();
  for (const ch of chars) { const g = f.gidOf(ch.codePointAt(0)); if (!g) throw new Error(`font: no glyph for "${ch}"`); add(g); }
  const order = [...want].sort((a, b) => a - b), map = new Map(order.map((g, i) => [g, i]));
  const glyphs = order.map((g) => {
    const d = f.glyph(g);
    if (!d.length) return d;
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength), nc = dv.getInt16(0);
    if (nc >= 0) {   // simple glyph: drop its instructions
      const il = dv.getUint16(10 + 2 * nc);
      return concat([d.subarray(0, 10 + 2 * nc), new Uint8Array([0, 0]), d.subarray(12 + 2 * nc + il)]);
    }
    const { list, end } = components(d), c = d.slice(0, end), cv = new DataView(c.buffer);
    for (const k of list) { cv.setUint16(k.at, cv.getUint16(k.at) & ~0x100); cv.setUint16(k.at + 2, map.get(k.gid)); }
    return c;
  });
  const n = order.length;
  const pad = (a) => (a.length % 4 ? concat([a, new Uint8Array(4 - (a.length % 4))]) : a);
  const glyfParts = glyphs.map(pad), loca = [0];
  for (const g of glyfParts) loca.push(loca[loca.length - 1] + g.length);
  const copy = (k) => f.tab(k).slice();
  const head = copy('head'); head.set(u32(0), 8); head.set(u16(1), 50);
  const hhea = copy('hhea'); hhea.set(u16(n), 34);
  const maxp = copy('maxp'); maxp.set(u16(n), 4);
  const hmtx = new Uint8Array(order.flatMap((g) => [...u16(f.adv(g)), ...u16(f.lsb(g) & 0xffff)]));
  const post = new Uint8Array(32); post.set([0, 3, 0, 0]); post.set(f.tab('post').subarray(4, 16), 4);
  // cmap format 4, (3,1): one segment per character, then 0xFFFF
  const pairs = chars.map((ch) => [ch.codePointAt(0), map.get(f.gidOf(ch.codePointAt(0)))]);
  const segs = [...pairs, [0xffff, 0]], sc = segs.length, es = Math.floor(Math.log2(sc)), sr = 2 * 2 ** es;
  const sub4 = [...u16(4), ...u16(16 + 8 * sc), ...u16(0), ...u16(2 * sc), ...u16(sr), ...u16(es), ...u16(2 * sc - sr)];
  for (const [c] of segs) sub4.push(...u16(c));
  sub4.push(0, 0);
  for (const [c] of segs) sub4.push(...u16(c));
  for (const [c, g] of segs) sub4.push(...u16(c === 0xffff ? 1 : (g - c) & 0xffff));
  for (let i = 0; i < sc; i++) sub4.push(0, 0);
  const cmap = new Uint8Array([...u16(0), ...u16(1), ...u16(3), ...u16(1), ...u32(12), ...sub4]);
  // name: Mac (1,0,0) and Windows (3,1,0x409) records, as pdf.js keeps both (readNameTable)
  const nm = { ...f.names, ...(rename || {}) };
  const ids = [0, 1, 2, 3, 4, 5, 6, 13, 14].filter((id) => nm[id]);
  const recs = [], strs = [];
  let so = 0;
  for (const [pid, eid, lang] of [[1, 0, 0], [3, 1, 0x409]]) {
    for (const id of ids) {
      const s = nm[id];
      const b = pid === 1 ? new Uint8Array([...s].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : 63))) : new Uint8Array([...s].flatMap((c) => u16(c.charCodeAt(0))));
      recs.push(...u16(pid), ...u16(eid), ...u16(lang), ...u16(id), ...u16(b.length), ...u16(so));
      strs.push(b); so += b.length;
    }
  }
  const count = recs.length / 12;
  const name = concat([new Uint8Array([...u16(0), ...u16(count), ...u16(6 + 12 * count), ...recs]), ...strs]);
  const tables = { 'OS/2': copy('OS/2'), cmap, glyf: concat(glyfParts), head, hhea, hmtx, loca: new Uint8Array(loca.flatMap(u32)), maxp, name, post };
  const tags = Object.keys(tables).sort(), nt = tags.length, es2 = Math.floor(Math.log2(nt)), sr2 = 16 * 2 ** es2;
  const dir = [...u32(0x00010000), ...u16(nt), ...u16(sr2), ...u16(es2), ...u16(nt * 16 - sr2)];
  let off = 12 + 16 * nt;
  const body = [];
  for (const t of tags) {
    const d = pad(tables[t]);
    let sum = 0; for (let i = 0; i < d.length; i += 4) sum = (sum + ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3])) >>> 0;
    dir.push(...[...t].map((c) => c.charCodeAt(0)), ...u32(sum), ...u32(off), ...u32(tables[t].length));
    body.push(d); off += d.length;
  }
  const bytes = concat([new Uint8Array(dir), ...body]);
  return { bytes, gid: (ch) => map.get(f.gidOf(ch.codePointAt(0))), advNew: (g) => f.adv(order[g]), n, f, chars, order, map };
}

/* ── The words (the mock book's, plus made-up back copy) ── */
const BOOK = {
  title1: 'MICRO STUDY HABITS', title2: 'FOR BUSY ADULT LEARNERS',
  subtitle: 'How to Keep Up With Your Course After Work, Even on Low-Energy Days', pen: 'Adnan Haroun'
};
const WORDS = {
  lora: [BOOK.subtitle, BOOK.pen, 'Learn in ten-minute blocks', 'Practice on the train ', 'Review before sleep', 'NEW EDITION', 'SPLIT PRESS'],
  split: [BOOK.title1, BOOK.title2, 'SMALL STEPS, EVERY DAY']
};
// E21.2: the lines fixtures' made-up words, in their own font subsets (so the fonts of the 21 files above stay as they are)
const LINES = {
  title: [['VELLO', 'MARIN'], ['TOSKA', 'FELD', 'RUNE']],
  back: [['Brin', 'talo', 'mesk', 'vorun', 'deli', 'paske'], ['Tarn', 'olvi', 'meru', 'sendo', 'kail', 'fosk'],
    ['Lumi', 'garo', 'pell', 'vinta', 'rosk', 'ebel'], ['Nore', 'quil', 'dasp', 'mirel', 'tove']],
  just: [['Kesta', 'lomi', 'varn', 'pido', 'resk'], ['Unta', 'belo', 'fimar', 'gosk', 'liva'], ['Pemo', 'sarn', 'tilo', 'vesk', 'odra']],
  list: ['Calm', 'grids', 'nightly'],
  digits: ['5', '3', '7', '1', '9', '4', '2', '8', '6', '4', '1', '5', '9', '7', '3', '6', '8', '2',
    '3', '6', '9', '2', '8', '5', '7', '1', '4', '8', '2', '4', '6', '3', '1', '9', '5', '7']
};
const WORDS_LINES = {
  lora: [...LINES.back.flat(), ...LINES.just.flat(), ...LINES.list, ...LINES.digits, ' '],
  split: [...LINES.title.flat(), ' ', '•']
};

/* ── Pixels (made up, drawn here) ── */
function photo(w, h) {   // sky, sun, two hills
  const px = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = y / h, o = (y * w + x) * 3;
    let c = [135 + (246 - 135) * t, 181 + (216 - 181) * t, 217 + (174 - 217) * t];
    const dx = x - w * 0.68, dy = y - h * 0.3;
    if (dx * dx + dy * dy < (w * 0.12) ** 2) c = [255, 214, 92];
    if (y > h * (0.62 + 0.06 * Math.sin(x / w * 5.2))) c = [92, 127, 79];
    if (y > h * (0.74 + 0.05 * Math.sin(x / w * 3.1 + 1.7))) c = [62, 94, 58];
    px[o] = Math.round(c[0]); px[o + 1] = Math.round(c[1]); px[o + 2] = Math.round(c[2]);
  }
  return px;
}
function stripes(w, h) {   // diagonal stripes, gold and navy
  const px = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 3, on = Math.floor((x + y) / 20) % 2;
    px.set(on ? [242, 183, 5] : [31, 42, 68], o);
  }
  return px;
}
function shadowAlpha(w, h, pad) {   // a soft box: alpha 64 inside, falling to 0 over `pad` px
  const a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.min(x, y, w - 1 - x, h - 1 - y) / pad;
    a[y * w + x] = Math.round(64 * Math.min(1, Math.max(0, d)) ** 2);
  }
  return a;
}
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rg = (h) => rgbOf(h).map((v) => n3(v / 255)).join(' ');

/* ── PDF writer ── */
function pdfFile(objs) {   // objs[i] = string or { dict, data } for object i + 1; object 1 is the catalog
  const parts = [Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1')], at = [];
  let len = parts[0].length;
  objs.forEach((o, i) => {
    at.push(len);
    const b = typeof o === 'string'
      ? Buffer.from(`${i + 1} 0 obj\n${o}\nendobj\n`, 'latin1')
      : Buffer.concat([Buffer.from(`${i + 1} 0 obj\n${o.dict.replace('LEN', String(o.data.length))}\nstream\n`, 'latin1'), Buffer.from(o.data), Buffer.from('\nendstream\nendobj\n', 'latin1')]);
    parts.push(b); len += b.length;
  });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('')}`;
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${len}\n%%EOF\n`, 'latin1'));
  return new Uint8Array(Buffer.concat(parts));
}
const flate = (b) => new Uint8Array(zlib.deflateSync(Buffer.from(b), { level: 9 }));

/* ── One cover page: content + resources, and the builder's own list ── */
function cover(F, g, opt) {
  const { mcid = true, marks = null, spineText = false, mini = false, view = null } = opt;
  const m = marks || view || { l: 0, r: 0, t: 0, b: 0 };   // view (E21.1): a page window on the scene, no marks drawn
  const PW = g.W + m.l + m.r, PH = g.H + m.t + m.b;
  const X = (x) => n3(m.l + x), Y = (y) => n3(m.b + g.H - y), P = (x, y) => `${X(x)} ${Y(y)}`;
  const c = [], E = { texts: [], ops: 0, pictures: [], paths: [], clips: [], shades: 0, mcids: 0, colors: new Set(), marks: [] };
  const res = { images: [], forms: [], shading: null };
  let id = 0;
  const el = (fn) => { if (mcid) { c.push(`/P <</MCID ${id}>> BDC`); E.mcids++; } id++; fn(); if (mcid) c.push('EMC'); };
  const fill = (h) => { E.colors.add(h); c.push(`${rg(h)} rg`); };
  const rect = (x, y, w, h) => `${P(x, y)} m ${P(x + w, y)} l ${P(x + w, y + h)} l ${P(x, y + h)} l h`;
  const K = 0.5523;
  const circ = (cx, cy, r) => `${P(cx + r, cy)} m ${P(cx + r, cy + K * r)} ${P(cx + K * r, cy + r)} ${P(cx, cy + r)} c ${P(cx - K * r, cy + r)} ${P(cx - r, cy + K * r)} ${P(cx - r, cy)} c ${P(cx - r, cy - K * r)} ${P(cx - K * r, cy - r)} ${P(cx, cy - r)} c ${P(cx + K * r, cy - r)} ${P(cx + r, cy - K * r)} ${P(cx + r, cy)} c h`;
  const path = (name, kind, color, rule = 'nz', stroke = false) => { E.paths.push({ name, kind, color, rule, stroke }); E.colors.add(color); };
  const clip = (name, kind) => E.clips.push({ name, kind });
  // text: font 'lora' (F1, simple TrueType) or 'split' (F2, Type0 Identity-H); parts = the showText ops
  const width = (font, s, size) => [...s].reduce((a, ch) => a + F[font].advNew(F[font].gid(ch)), 0) * size / F[font].f.upm;
  const encode = (font, s) => (font === 'lora'
    ? `(${s.replace(/[()\\]/g, (k) => '\\' + k)})`
    : `<${[...s].map((ch) => F.split.gid(ch).toString(16).padStart(4, '0').toUpperCase()).join('')}>`);
  function text(font, size, color, x, y, parts, mat = [1, 0, 0, 1]) {
    const s = parts.join('');
    if (!WORDS[font].includes(s)) throw new Error(`not in WORDS: ${s}`);
    fill(color);
    c.push(`BT /${font === 'lora' ? 'F1' : 'F2'} ${size} Tf ${mat.map(n3).join(' ')} ${P(x, y)} Tm`);
    for (const p of parts) { c.push(`${encode(font, p)} Tj`); E.ops++; }
    c.push('ET');
    const w = width(font, s, size);
    E.texts.push({ str: s, font, size, color, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, w: Math.round(w * 100) / 100, ops: parts.length, ...(mat[2] ? { skew: mat[2] } : {}), ...(mat[1] ? { rot: mat[1] < 0 ? 90 : -90 } : {}) });
    return w;
  }
  const centered = (font, size, s) => width(font, s, size) / 2;
  function image(name, w, h, rgb, alpha, box, clipKind) {   // box in scene pt: [x, y, w, h]
    const k = res.images.length;
    res.images.push({ w, h, rgb, alpha });
    c.push(`q ${n3(box[2])} 0 0 ${n3(box[3])} ${X(box[0])} ${Y(box[1] + box[3])} cm /Im${k} Do Q`);
    E.pictures.push({ name, w, h, rgba: !!alpha, clip: clipKind || null, ppi: Math.round(w / (box[2] / 72)) });
  }
  function shadow(font, size, x, y, s, color) {   // painted just before its run, 2 pt down and right
    const w = width(font, s, size), pad = 8;
    const box = [x - pad + 2, y - size * 0.8 - pad + 2, w + 2 * pad, size + 2 * pad];
    const pw = Math.round(box[2] * 96 / 72), ph = Math.round(box[3] * 96 / 72);
    const rgb = new Uint8Array(pw * ph * 3); for (let i = 0; i < pw * ph; i++) rgb.set(rgbOf(color), 3 * i);
    image('shadow', pw, ph, rgb, shadowAlpha(pw, ph, 10), box, null);
    E.pictures[E.pictures.length - 1].shadow = true;
  }

  const bx = g.backCX, fx = g.frontCX;
  el(() => { fill('#FBF6EE'); c.push(`${rect(0, 0, g.W, g.H)} f`); path('background', 'rect', '#FBF6EE'); });
  el(() => { fill('#9D0004'); c.push(`${rect(-3, -3, g.spineCX + 6, g.H + 6)} f`); path('back panel (crosses the spine)', 'rect', '#9D0004'); });
  if (!mini) {
    el(() => { fill('#1F2A44'); c.push(`${X(0)} ${Y(612)} ${n3(g.W)} 12 re f`); path('stripe (re, crosses the spine)', 'rect', '#1F2A44'); });
    el(() => { fill('#FFFFFF'); c.push(`${circ(bx, 170, 62)} f`); path('white disc', 'circle', '#FFFFFF'); });
    el(() => {   // ring: a stroke clipped to its own circle (an inside stroke)
      E.colors.add('#FFFFFF');
      c.push(`q ${circ(bx, 170, 74)} W n 7.5 w ${rg('#FFFFFF')} RG ${circ(bx, 170, 74)} S Q`);
      clip('ring self-clip', 'circle'); path('ring (stroke 7.5)', 'ring', '#FFFFFF', 'nz', true);
    });
    el(() => {   // star-clipped picture inside the white disc
      const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 54; pts.push(P(bx + r * Math.cos(a), 170 + r * Math.sin(a))); }
      c.push(`q ${pts[0]} m ${pts.slice(1).map((p) => p + ' l').join(' ')} h W n`);
      clip('star', 'star');
      image('stars picture', 240, 240, stripes(240, 240), null, [bx - 60, 110, 120, 120], 'star');
      c.push('Q');
    });
    el(() => {   // heading with its shadow
      const s = 'SMALL STEPS, EVERY DAY', x = bx - centered('split', 18, s);
      shadow('split', 18, x, 300, s, '#000000');
      text('split', 18, '#FFFFFF', x, 300, [s]);
    });
    [['Learn in ten-minute blocks', 340], ['Practice on the train ', 364], ['Review before sleep', 388]].forEach(([s, y]) => {
      el(() => { fill('#FFFFFF'); c.push(`${circ(B + 60, y - 4, 3)} f`); path('bullet dot', 'circle', '#FFFFFF'); });
      el(() => text('lora', 12, '#FFFFFF', B + 72, y, [s]));
    });
    el(() => {   // flower: 6 petals in a form XObject (60 × 60), placed at (b + 40, 440)
      const pet = [];
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a), L = 28, w = 9;
        const q = (u, v) => `${n3(30 + u * ca - v * sa)} ${n3(30 + u * sa + v * ca)}`;
        pet.push(`${q(0, 0)} m ${q(L * 0.3, -w)} ${q(L * 0.8, -w)} ${q(L, 0)} c ${q(L * 0.8, w)} ${q(L * 0.3, w)} ${q(0, 0)} c h f`);
        path('flower petal', 'free', '#F2B705');
      }
      E.colors.add('#F2B705');
      res.forms.push(`${rg('#F2B705')} rg\n${pet.join('\n')}`);
      c.push(`q 1 0 0 1 ${X(B + 40)} ${Y(440 + 60)} cm /Fx0 Do Q`);
      clip('form BBox (never cuts)', 'rect-dropped');
    });
    el(() => {   // logo: 3 subpaths, even-odd; inside a clip that never cuts
      const x = B + 40, y = 545;
      c.push(`q ${rect(0, 0, g.W, g.H)} W n`);
      clip('page-size rect around the logo (never cuts)', 'rect-dropped');
      fill('#FFFFFF');
      const r = 4, o = `${P(x + r, y)} m ${P(x + 30 - r, y)} l ${P(x + 30, y)} ${P(x + 30, y)} ${P(x + 30, y + r)} c ${P(x + 30, y + 25 - r)} l ${P(x + 30, y + 25)} ${P(x + 30, y + 25)} ${P(x + 30 - r, y + 25)} c ${P(x + r, y + 25)} l ${P(x, y + 25)} ${P(x, y + 25)} ${P(x, y + 25 - r)} c ${P(x, y + r)} l ${P(x, y)} ${P(x, y)} ${P(x + r, y)} c h`;
      c.push(`${o} ${rect(x + 5, y + 5, 9, 15)} ${rect(x + 16, y + 5, 9, 15)} f*`);
      path('logo (3 subpaths)', 'free', '#FFFFFF', 'eo');
      c.push('Q');
    });
    el(() => text('lora', 9, '#FFFFFF', B + 78, 562, ['SPLIT PRESS']));
    el(() => {   // gradient band on the front, clipped to a rect
      c.push(`q ${rect(g.foldR, 0, g.W - g.foldR, 80)} W n /Sh0 sh Q`);
      res.shading = [g.foldR, g.W];
      clip('gradient band rect', 'rect-dropped'); E.shades++;
    });
  }
  el(() => {   // title: line 1 as 2 touching showText ops, each line after its shadow
    const s1 = BOOK.title1, x1 = fx - centered('split', 30, s1);
    if (!mini) shadow('split', 30, x1, 140, s1, '#5A0003');
    text('split', 30, '#1F2A44', x1, 140, ['MICRO STU', 'DY HABITS']);
    const s2 = BOOK.title2, x2 = fx - centered('split', 17, s2);
    if (!mini) shadow('split', 17, x2, 168, s2, '#5A0003');
    text('split', 17, '#1F2A44', x2, 168, [s2]);
  });
  if (!mini) {
    el(() => text('lora', 10, '#1F2A44', fx - centered('lora', 10, BOOK.subtitle), 196, [BOOK.subtitle]));
    el(() => text('lora', 11, '#9D0004', g.foldR + 30, 236, ['NEW EDITION'], [1, 0, 0.3, 1]));
    el(() => { fill('#9D0004'); c.push(`${circ(fx, 380, 120)} f`); path('red disc', 'circle', '#9D0004'); });
    el(() => {   // circle-clipped picture, its box larger than the circle (a crop)
      c.push(`q ${circ(fx, 380, 110)} W n`);
      clip('photo circle', 'circle');
      image('photo', 360, 540, photo(360, 540), null, [fx - 125, 210, 240, 360], 'circle');
      c.push('Q');
    });
  }
  el(() => {   // pen name inside a page-size clip that never cuts
    c.push(`q ${rect(0, 0, g.W, g.H)} W n`);
    clip('page-size rect around the pen name (never cuts)', 'rect-dropped');
    text('lora', 16, '#1F2A44', fx - centered('lora', 16, BOOK.pen), 585, [BOOK.pen]);
    c.push('Q');
  });
  if (spineText) el(() => {   // reads top to bottom, centered on the spine
    const s = BOOK.title1, size = 9, w = width('split', s, size), capH = F.split.f.cap / F.split.f.upm * size;
    text('split', size, '#FFFFFF', g.spineCX - capH / 2, g.H / 2 - w / 2, [s], [0, -1, 1, 0]);
  });
  if (marks) {   // Canva-style crop and fold marks, all in the margin (outside the bleed box), registration color
    c.push('/Artifact BMC 0.25 w 1 1 1 1 K');
    const L = [];
    const tx = [g.b, g.W - g.b], ty = [g.b, g.H - g.b];
    for (const x of tx) { L.push([x, -m.t, x, -6]); L.push([x, g.H + 6, x, g.H + m.b]); }
    for (const y of ty) { L.push([-m.l, y, -6, y]); L.push([g.W + 6, y, g.W + m.r, y]); }
    for (const x of [g.foldL, g.foldR]) { L.push([x, -m.t, x, -6]); L.push([x, g.H + 6, x, g.H + m.b]); }
    for (const [x0, y0, x1, y1] of L) { c.push(`${P(x0, y0)} m ${P(x1, y1)} l S`); E.marks.push([x0 + m.l, y0 + m.t, x1 + m.l, y1 + m.t].map((v) => Math.round(v * 1000) / 1000)); }
    c.push('EMC');
  }
  return { content: c.join('\n'), res, PW, PH, E, m, view: !!view };
}

/* ── E21.2: the lines page (Canva-like word runs) and its own list ── */
function linesCover(F, g, { net = false } = {}) {
  const X = (x) => n3(x), Y = (y) => n3(g.H - y);
  const c = [], E = { runs: 0, spaces: 0, hidden: 0, words: 0, lines: [], paths: 0, mcids: 0, colors: new Set() };
  let id = 0;
  const el = (fn) => { c.push(`/P <</MCID ${id}>> BDC`); E.mcids++; id++; fn(); c.push('EMC'); };
  const width = (font, s, size) => [...s].reduce((a, ch) => a + F[font].advNew(F[font].gid(ch)), 0) * size / F[font].f.upm;
  const encode = (font, s) => (font === 'lora'
    ? `(${s.replace(/[()\\]/g, (k) => '\\' + k)})`
    : `<${[...s].map((ch) => F.split.gid(ch).toString(16).padStart(4, '0').toUpperCase()).join('')}>`);
  const run = (font, size, color, x, y, s) => {   // one BT per run, as Canva writes it
    if (![...s].every((ch) => WORDS_LINES[font].join('').includes(ch))) throw new Error(`not in WORDS_LINES: ${s}`);
    E.colors.add(color); E.runs++;
    c.push(`${rg(color)} rg BT /${font === 'lora' ? 'F1' : 'F2'} ${size} Tf 1 0 0 1 ${X(x)} ${Y(y)} Tm ${encode(font, s)} Tj ET`);
    return width(font, s, size);
  };
  const other = (font) => (font === 'lora' ? 'split' : 'lora');
  /** One line of words: word, space run in the other font, word… (stretch: extra gap after each space, × the space width). */
  const line = (font, size, color, x, y, words, stretch = 0) => {
    const sw = width(other(font), ' ', size);
    let at = x;
    words.forEach((w, k) => {
      if (k) { at += run(other(font), size, color, at, y, ' '); E.spaces++; at += stretch * sw; }
      at += run(font, size, color, at, y, w); E.words++;
    });
    E.lines.push({ text: words.join(' '), font, size, x: Math.round(x * 100) / 100, y, words: words.length, gap: Math.round((1 + stretch) * sw / size * 1000) / 1000 });
    return at - x;
  };
  const lineW = (font, size, words, stretch = 0) => words.reduce((a, w) => a + width(font, w, size), 0) + (words.length - 1) * (1 + stretch) * width(other(font), ' ', size);
  const ink = '#1F2A44';
  el(() => { E.colors.add('#FFFFFF'); c.push(`${rg('#FFFFFF')} rg ${X(0)} ${Y(g.H)} ${n3(g.W)} ${n3(g.H)} re f`); E.paths++; });
  el(() => {   // the front title: 2 alpha-0 copies first (under), then the words
    LINES.title.forEach((ws, k) => {
      const s = ws.join(' '), x = g.frontCX - width('split', s, 36) / 2;
      c.push('q /GS0 gs'); run('split', 36, ink, x, 150 + 50 * k, s); c.push('Q'); E.hidden++;
    });
    LINES.title.forEach((ws, k) => line('split', 36, ink, g.frontCX - lineW('split', 36, ws) / 2, 150 + 50 * k, ws));
  });
  el(() => LINES.back.forEach((ws, k) => line('lora', 11, ink, 54, 200 + 16 * k, ws)));
  el(() => LINES.just.forEach((ws, k) => line('lora', 11, ink, 54, 300 + 16 * k, ws, 1.5)));   // gaps 2.5 × the space run
  el(() => {   // a list row: the bullet in its own font, then the words
    E.lines.push({ text: '•', font: 'split', size: 11, x: 54, y: 370, words: 1 });
    run('split', 11, ink, 54, 370, '•'); E.words++;
    line('lora', 11, ink, 66, 370, LINES.list);
  });
  el(() => LINES.digits.forEach((d, k) => {   // 6 × 6, 24 pt apart: gaps ≥ 1 em at 14 pt
    const col = k % 6, row = Math.floor(k / 6), x = 60 + 24 * col, y = 440 + 24 * row;
    run('lora', 14, ink, x, y, d); E.words++;
    E.lines.push({ text: d, font: 'lora', size: 14, x, y, words: 1 });
  }));
  if (net) {
    const K = 0.5523, P = (x, y) => `${X(x)} ${Y(y)}`;
    const dot = (cx, cy, r, color) => {
      E.colors.add(color); E.paths++;
      c.push(`${rg(color)} rg ${P(cx + r, cy)} m ${P(cx + r, cy + K * r)} ${P(cx + K * r, cy + r)} ${P(cx, cy + r)} c ${P(cx - K * r, cy + r)} ${P(cx - r, cy + K * r)} ${P(cx - r, cy)} c ${P(cx - r, cy - K * r)} ${P(cx - K * r, cy - r)} ${P(cx, cy - r)} c ${P(cx + K * r, cy - r)} ${P(cx + r, cy - K * r)} ${P(cx + r, cy)} c h f`);
    };
    const cols = ['#1F2A44', '#9D0004'];
    el(() => { for (let k = 0; k < 160; k++) dot(g.frontCX - 90 + 12 * (k % 16), 400 + 12 * Math.floor(k / 16), 2.5, cols[k % 2]); });
    el(() => { for (let k = 0; k < 30; k++) dot(60 + 12 * (k % 10), 660 + 12 * Math.floor(k / 10), 2.5, cols[k % 2]); });
  }
  return { content: c.join('\n'), res: { images: [], forms: [], shading: null, gs: true }, PW: g.W, PH: g.H, E, m: { l: 0, r: 0, t: 0, b: 0 }, view: false };
}
function listLines(pg, F, g, want) {
  const E = pg.E;
  return {
    page: { w: Math.round(pg.PW * 1000) / 1000, h: Math.round(pg.PH * 1000) / 1000 },
    fmt: { trim: g.trim, pages: g.pages, bleed: true, spine: Math.round(g.spine * 1000) / 1000 },
    text: { runs: E.runs, showText: E.runs, words: E.words, spaces: E.spaces, hidden: E.hidden, lines: E.lines },
    paths: { painted: E.paths }, mcids: E.mcids, colors: [...E.colors].sort(),
    subset: { lora: { glyphs: F.lora.n, bytes: F.lora.bytes.length }, split: { glyphs: F.split.n, bytes: F.split.bytes.length } },
    want
  };
}

/* ── A whole PDF from cover pages ── */
function build(F, pages) {
  const objs = ['', ''];   // 1 catalog, 2 pages
  const add = (o) => { objs.push(o); return objs.length; };
  const fontObj = {};
  { // F1 Lora: simple TrueType, WinAnsi
    const f = F.lora, codes = f.chars.map((ch) => ch.charCodeAt(0)), first = Math.min(...codes), last = Math.max(...codes);
    const w1000 = (ch) => Math.round(f.advNew(f.gid(ch)) * 1000 / f.f.upm);
    const widths = []; for (let k = first; k <= last; k++) widths.push(codes.includes(k) ? w1000(String.fromCharCode(k)) : 0);
    const ff = add({ dict: `<< /Length LEN /Length1 ${f.bytes.length} /Filter /FlateDecode >>`, data: flate(f.bytes) });
    const s = (v) => Math.round(v * 1000 / f.f.upm);
    const fd = add(`<< /Type /FontDescriptor /FontName /AAAAAA+Lora-Regular /Flags 32 /FontBBox [${f.f.box.map(s).join(' ')}] /ItalicAngle 0 /Ascent ${s(f.f.ascent)} /Descent ${s(f.f.descent)} /CapHeight ${s(f.f.cap)} /StemV 80 /FontFile2 ${ff} 0 R >>`);
    fontObj.F1 = add(`<< /Type /Font /Subtype /TrueType /BaseFont /AAAAAA+Lora-Regular /FirstChar ${first} /LastChar ${last} /Widths [${widths.join(' ')}] /Encoding /WinAnsiEncoding /FontDescriptor ${fd} 0 R >>`);
  }
  { // F2 Splittest Serif Condensed Bold: Type0, Identity-H, CIDToGIDMap Identity, ToUnicode
    const f = F.split, s = (v) => Math.round(v * 1000 / f.f.upm);
    const ff = add({ dict: `<< /Length LEN /Length1 ${f.bytes.length} /Filter /FlateDecode >>`, data: flate(f.bytes) });
    const fd = add(`<< /Type /FontDescriptor /FontName /BBBBBB+SplittestSerifCondensed-Bold /Flags 4 /FontBBox [${f.f.box.map(s).join(' ')}] /ItalicAngle 0 /Ascent ${s(f.f.ascent)} /Descent ${s(f.f.descent)} /CapHeight ${s(f.f.cap)} /StemV 140 /FontWeight 700 /FontFile2 ${ff} 0 R >>`);
    const W = Array.from({ length: f.n }, (_, gi) => s(f.advNew(gi)));
    const cid = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /BBBBBB+SplittestSerifCondensed-Bold /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${fd} 0 R /DW 1000 /W [0 [${W.join(' ')}]] /CIDToGIDMap /Identity >>`);
    const bf = f.chars.map((ch) => `<${f.gid(ch).toString(16).padStart(4, '0').toUpperCase()}> <${ch.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase()}>`);
    const cmap = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${bf.length} beginbfchar\n${bf.join('\n')}\nendbfchar\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
    const tu = add({ dict: '<< /Length LEN >>', data: Buffer.from(cmap, 'latin1') });
    fontObj.F2 = add(`<< /Type /Font /Subtype /Type0 /BaseFont /BBBBBB+SplittestSerifCondensed-Bold /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${tu} 0 R >>`);
  }
  const kids = [];
  for (const pg of pages) {
    const xo = [];
    pg.res.images.forEach((im, k) => {
      const sm = im.alpha ? add({ dict: `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length LEN >>`, data: flate(im.alpha) }) : 0;
      const o = add({ dict: `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode${sm ? ` /SMask ${sm} 0 R` : ''} /Length LEN >>`, data: flate(im.rgb) });
      xo.push(`/Im${k} ${o} 0 R`);
    });
    pg.res.forms.forEach((body, k) => {
      const o = add({ dict: '<< /Type /XObject /Subtype /Form /BBox [0 0 60 60] /Resources << >> /Length LEN >>', data: Buffer.from(body, 'latin1') });
      xo.push(`/Fx${k} ${o} 0 R`);
    });
    let sh = '';
    if (pg.res.shading) {
      const [x0, x1] = pg.res.shading.map((v) => n3(pg.m.l + v));
      const o = add(`<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${x0} 0 ${x1} 0] /Function << /FunctionType 2 /Domain [0 1] /C0 [${rg('#9D0004')}] /C1 [${rg('#F2B705')}] /N 1 >> /Extend [true true] >>`);
      sh = ` /Shading << /Sh0 ${o} 0 R >>`;
    }
    if (pg.res.gs) sh += ' /ExtGState << /GS0 << /Type /ExtGState /ca 0 /CA 0 >> >>';   // E21.2: only the lines pages (alpha-0 copies)
    const content = add({ dict: '<< /Length LEN >>', data: Buffer.from(pg.content, 'latin1') });
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n3(pg.PW)} ${n3(pg.PH)}] /Resources << /Font << /F1 ${fontObj.F1} 0 R /F2 ${fontObj.F2} 0 R >>${xo.length ? ` /XObject << ${xo.join(' ')} >>` : ''}${sh} >> /Contents ${content} 0 R >>`));
  }
  objs[0] = '<< /Type /Catalog /Pages 2 0 R /MarkInfo << /Marked true >> >>';
  objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  return pdfFile(objs);
}

/* ── The builder's own list for a fixture ── */
function listOf(pg, F, g) {
  const E = pg.E, fontsUsed = [...new Set(E.texts.map((t) => t.font))].sort();
  const keptClips = E.clips.filter((c) => c.kind !== 'rect-dropped');
  return {
    page: { w: Math.round(pg.PW * 1000) / 1000, h: Math.round(pg.PH * 1000) / 1000 },
    fmt: { trim: g.trim, pages: g.pages, bleed: g.b > 0, spine: Math.round(g.spine * 1000) / 1000 },
    text: { runs: E.texts.length, showText: E.ops, items: E.texts },
    pictures: { total: E.pictures.length, shadows: E.pictures.filter((p) => p.shadow).length, items: E.pictures },
    paths: { painted: E.paths.length + E.marks.length, fill: E.paths.filter((p) => !p.stroke).length, stroke: E.paths.filter((p) => p.stroke).length + E.marks.length, items: E.paths },
    clips: { made: E.clips.length, kept: keptClips.length, items: E.clips },
    shades: E.shades, mcids: E.mcids,
    fonts: fontsUsed.map((k) => ({ lora: { pdf: 'AAAAAA+Lora-Regular', family: 'Lora', full: 'Lora Regular', ps: 'Lora-Regular' }, split: { pdf: 'BBBBBB+SplittestSerifCondensed-Bold', family: 'Splittest Serif Condensed', full: 'Splittest Serif Condensed Bold', ps: 'SplittestSerifCondensed-Bold' } })[k]),
    colors: [...E.colors].sort(),
    ...(pg.view ? { view: pg.m } : {}),
    ...(E.marks.length ? { marks: { margin: pg.m, bleedBox: [pg.m.l, pg.m.t, pg.m.l + g.W, pg.m.t + g.H].map((v) => Math.round(v * 1000) / 1000), lines: E.marks.length, items: E.marks } } : {})
  };
}

/* ── G2 Part 5b (I2): one page with a soft-mask fade, its own builder (no fonts) ── */
function smaskFile(g) {
  const x0 = g.frontCX - 144, x1 = g.frontCX + 144, y0 = 216, y1 = 432;   // the faded rect, PDF pt (y up)
  const bx = g.backCX - 72, by = 288;                                     // the plain rect, 144 × 144
  const box = [x0, y0, x1, y1].map(n3).join(' ');
  const content = `q ${rg('#F2B705')} rg ${n3(bx)} ${by} 144 144 re f Q\nq /GS0 gs ${rg('#1B2A4A')} rg ${n3(x0)} ${y0} 288 ${y1 - y0} re f Q\n`;
  return pdfFile([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n3(g.W)} ${n3(g.H)}] /Resources << /ExtGState << /GS0 << /Type /ExtGState /SMask << /Type /Mask /S /Luminosity /G 5 0 R >> >> >> >> /Contents 4 0 R >>`,
    { dict: '<< /Length LEN >>', data: Buffer.from(content, 'latin1') },
    { dict: `<< /Type /XObject /Subtype /Form /BBox [${box}] /Group << /S /Transparency /CS /DeviceGray >> /Resources << /Shading << /Sh0 6 0 R >> >> /Length LEN >>`, data: Buffer.from('/Sh0 sh\n', 'latin1') },
    `<< /ShadingType 2 /ColorSpace /DeviceGray /Coords [${n3(x0)} 0 ${n3(x1)} 0] /Function << /FunctionType 2 /Domain [0 1] /C0 [1] /C1 [0] /N 1 >> /Extend [true true] >>`
  ]);
}

/* ── Seeded bytes for the broken file ── */
function noise(n, seed) { const b = new Uint8Array(n); let s = seed >>> 0; for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; b[i] = s >>> 24; } return b; }

async function main() {
  const lora = sfnt(await fontFile('Lora', '400')), noto = sfnt(await fontFile('Noto Serif', '700'));
  if (/Reserved Font Name/i.test(noto.names[0] || '')) throw new Error('Noto Serif has a Reserved Font Name: cannot rename');
  const F = {
    lora: subset(lora, WORDS.lora.join('')),
    split: subset(noto, WORDS.split.join(''), { 1: 'Splittest Serif Condensed', 2: 'Bold', 3: 'Splittest Serif Condensed Bold; E21 test fixture', 4: 'Splittest Serif Condensed Bold', 6: 'SplittestSerifCondensed-Bold' })
  };
  const g56 = geo('6x9', 56), g120 = geo('6x9', 120);
  const files = {}, expected = {};
  const one = (name, g, opt) => { const pg = cover(F, g, opt); files[name] = build(F, [pg]); expected[name] = listOf(pg, F, g); return pg; };
  const a = one('A.pdf', g56, {});
  one('A-marks.pdf', g56, { marks: { l: 27, r: 27, t: 27, b: 27 } });
  one('B.pdf', g56, { mcid: false });
  one('A-spine120.pdf', g120, { spineText: true });
  { const empty = { ...a, content: '', res: { images: [], forms: [], shading: null } };
    files['neg-2pages.pdf'] = build(F, [a, empty]); expected['neg-2pages.pdf'] = { pages: 2 }; }
  one('neg-5.5x8.5.pdf', geo('5.5x8.5', 56), { mini: true });
  one('neg-trim-6.3x9.3.pdf', geo('6.3x9.3', 56), { mini: true });
  one('neg-no-bleed.pdf', geo('6x9', 56, false), { mini: true });
  one('neg-unequal-margins.pdf', g56, { marks: { l: 27, r: 18, t: 27, b: 36 } });
  files['neg-broken.pdf'] = concat([new TextEncoder().encode('%PDF-1.7\n'), noise(4096, 21), new TextEncoder().encode('\n%%EOF\n')]);
  expected['neg-broken.pdf'] = { broken: true };
  files['neg-not-pdf.pdf'] = concat([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), new TextEncoder().encode('This is not a PDF.\n')]);
  expected['neg-not-pdf.pdf'] = { notPdf: true };
  { const pg = { ...a, content: '', res: { images: [], forms: [], shading: null } };
    files['neg-empty.pdf'] = build(F, [pg]); expected['neg-empty.pdf'] = { page: expected['A.pdf'].page, empty: true }; }
  // E21.1 Part 1 (plan §5): any size, all for a 6x9/56 book; listed first in expected.json, so its old lines stay as they are
  const fit = {};
  const oneFit = (name, g, opt, want) => { const pg = cover(F, g, opt); files[name] = build(F, [pg]); fit[name] = Object.assign(listOf(pg, F, g), { want }); };
  oneFit('fit-near-926.pdf', geo('6x9.01', 56), {}, { book: '6x9/56', mode: 'exact', notes: [] });
  oneFit('fit-near.pdf', geo('6x9.05', 56), {}, { book: '6x9/56', mode: 'wrap', notes: ['size'] });
  oneFit('fit-front.pdf', g56, { view: { l: -(g56.foldR - B), r: 0, t: 0, b: 0 } }, { book: '6x9/56', mode: 'front', notes: ['front'] });
  oneFit('fit-no-bleed.pdf', geo('6x9', 56, false), {}, { book: '6x9/56', mode: 'wrap', notes: ['bleed'] });
  { const empty = { ...a, content: '', res: { images: [], forms: [], shading: null } };
    files['fit-3pages.pdf'] = build(F, [a, empty, empty]); fit['fit-3pages.pdf'] = { pages: 3, want: { book: '6x9/56', mode: 'exact', notes: ['pages'] } }; }
  oneFit('fit-5.5x8.5.pdf', geo('5.5x8.5', 56), {}, { book: '6x9/56', mode: 'wrap', notes: ['size'] });
  oneFit('fit-8.5x11.pdf', geo('8.5x11', 56), {}, { book: '6x9/56', mode: 'wrap', notes: ['size'] });
  // E21.2 (plan §4): the lines fixtures, own font subsets; listed first in expected.json, so every old line stays
  const FL = {
    lora: subset(lora, WORDS_LINES.lora.join('')),
    split: subset(noto, WORDS_LINES.split.join(''), { 1: 'Splittest Serif Condensed', 2: 'Bold', 3: 'Splittest Serif Condensed Bold; E21 test fixture', 4: 'Splittest Serif Condensed Bold', 6: 'SplittestSerifCondensed-Bold' })
  };
  const g176 = geo('8.5x11', 176), lines = {};
  const oneLines = (name, opt, want) => { const pg = linesCover(FL, g176, opt); files[name] = build(FL, [pg]); lines[name] = listLines(pg, FL, g176, want); };
  oneLines('lines.pdf', {}, { book: '8.5x11/176', layers: 47, text: 47, digits: 36, hidden: 2, spaceLayers: 0, net: null });
  oneLines('lines-net.pdf', { net: true }, { book: '8.5x11/176', layers: 78, text: 47, digits: 36, hidden: 2, spaceLayers: 0, net: { n: 160, m: 1 } });
  // G2 Part 5b (I2): the soft-mask fade, own builder, no expected.json entry (so expected.json stays byte-equal)
  files['smask.pdf'] = smaskFile(g56);
  files['expected.json'] = new TextEncoder().encode(JSON.stringify({
    note: 'E21 P2: the builder\'s own list per fixture (tools/make-split-fixtures.mjs). Scene pt: top-left of the bleed box, y down.',
    fonts: { lora: { glyphs: F.lora.n, bytes: F.lora.bytes.length }, split: { glyphs: F.split.n, bytes: F.split.bytes.length } },
    fixtures: { ...lines, ...fit, ...expected }
  }, null, 1) + '\n');
  const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  const names = Object.keys(files).sort();
  files['fixtures.sha256'] = new TextEncoder().encode(names.map((k) => `${sha(files[k])}  tests/fixtures/split/${k}`).join('\n') + '\n');

  if (CHECK) {
    const bad = Object.keys(files).filter((k) => { const p = path.join(OUT, k); return !fs.existsSync(p) || sha(fs.readFileSync(p)) !== sha(files[k]); });
    if (bad.length) { console.log(`split fixtures differ: ${bad.join(', ')}`); process.exit(1); }
    console.log(`split fixtures ok: ${Object.keys(files).length} files equal`);
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  for (const [k, b] of Object.entries(files)) fs.writeFileSync(path.join(OUT, k), b);
  for (const k of names) console.log(`${String(files[k].length).padStart(8)}  ${k}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
