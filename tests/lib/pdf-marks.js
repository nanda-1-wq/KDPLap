// What a PDF page really draws: every line, fill and text, with its size and its gray (v4 Create image, Part 3b).
// Tests only. kdpPdfCheck.inspect (js/format/pdf-check.js) lists color spaces and pictures; it does not follow the
// graphics state, so it cannot say how thin a line is. This one follows q Q cm w Tf Tm Td TD T* and the rest.
// Runs in Deno and in Node. Tested by tests/pdf-marks.test.js.
//
//   marks(bytes) → Promise<{
//     pages: [{ w, h, texts, strokes, fills, images, odd }],   in page order; all places in pt from the TOP left
//     figures: [{ alt, page }],                                every /Figure of the PDF's tag tree, in object order
//     fonts: [{ name, embedded }] }>                           every font in the file
//       texts:   [{ str, x, y, w, size, font, gray }]          one for each show operator; y is the baseline
//       strokes: [{ width, gray, x0, y0, x1, y1 }]             the path's own box, without the line's width
//       fills:   [{ gray, x0, y0, x1, y1 }]
//       images:  how many pictures · odd: anything see-through, a shading, a clip, a dash, an unknown operator
//       gray: 0 = black … 1 = white; null = not a gray
//   breaches(page) → the KDP print rules it breaks (help topic G201857950), as text

const latin1 = (b) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return s; };
const inflate = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());

/* ── The syntax: numbers, { name }, { str }, { ref }, { op }, arrays and dictionaries (Map) ── */

const SPACE = /[\0\t\n\f\r ]/, END = /[\0\t\n\f\r ()<>[\]{}/%]/;
const ESC = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" };
function reader(s, at = 0) {
  const skip = () => { for (;;) { while (at < s.length && SPACE.test(s[at])) at++; if (s[at] !== "%") return; while (at < s.length && !/[\r\n]/.test(s[at])) at++; } };
  function value() {
    skip();
    if (at >= s.length) return undefined;
    const c = s[at];
    if (s.startsWith("<<", at)) {
      at += 2; const d = new Map();
      for (;;) { skip(); if (s.startsWith(">>", at)) { at += 2; return d; } const k = value(); if (!k || k.name === undefined) throw new Error(`PDF: a key at ${at}`); d.set(k.name, value()); }
    }
    if (c === "[") { at++; const a = []; for (;;) { skip(); if (s[at] === "]") { at++; return a; } a.push(value()); } }
    if (c === "/") { let e = at + 1; while (e < s.length && !END.test(s[e])) e++; const name = s.slice(at + 1, e).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); at = e; return { name }; }
    if (c === "(") {
      let depth = 1, out = ""; at++;
      for (; at < s.length; at++) {
        const ch = s[at];
        if (ch === "\\") {
          const o = /^[0-7]{1,3}/.exec(s.slice(at + 1, at + 4));
          if (o) { out += String.fromCharCode(parseInt(o[0], 8) & 255); at += o[0].length; } else { at++; if (s[at] === "\r" && s[at + 1] === "\n") at++; else if (!/[\r\n]/.test(s[at])) out += ESC[s[at]] || s[at]; }
        } else if (ch === "(") { depth++; out += ch; } else if (ch === ")") { if (!--depth) { at++; return { str: out }; } out += ch; } else out += ch;
      }
      throw new Error("PDF: a string with no end");
    }
    if (c === "<") { const e = s.indexOf(">", at), h = s.slice(at + 1, e).replace(/\s/g, ""); at = e + 1; return { str: (h.length % 2 ? h + "0" : h).replace(/../g, (x) => String.fromCharCode(parseInt(x, 16))) }; }
    const ref = /^(\d+) (\d+) R(?![A-Za-z])/.exec(s.slice(at, at + 24));
    if (ref) { at += ref[0].length; return { ref: Number(ref[1]) }; }
    let e = at; while (e < s.length && !END.test(s[e])) e++;
    if (e === at) throw new Error(`PDF: "${c}" at ${at}`);
    const w = s.slice(at, e); at = e;
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(w) ? Number(w) : w === "true" ? true : w === "false" ? false : w === "null" ? null : { op: w };
  }
  return { value, get at() { return at; }, set at(v) { at = v; } };
}
const textOf = (s) => (s.startsWith("\xFE\xFF") ? new TextDecoder("utf-16be").decode(Uint8Array.from(s.slice(2), (c) => c.charCodeAt(0))) : s);

function objects(bytes) {
  const s = latin1(bytes), objs = new Map(), head = /(\d+) 0 obj/g;
  for (let m; (m = head.exec(s));) {
    const r = reader(s, head.lastIndex), o = { v: r.value() }, st = /^\s*stream\r?\n/.exec(s.slice(r.at, r.at + 20));
    if (st) { const from = r.at + st[0].length; o.from = from; r.at = from; }
    objs.set(Number(m[1]), o);
    if (st) { const n = o.v.get("Length"); o.raw = typeof n === "number" ? bytes.subarray(o.from, o.from + n) : null; head.lastIndex = o.raw ? o.from + n : s.indexOf("endstream", o.from); } else head.lastIndex = r.at;
  }
  return objs;
}

/* ── The page ── */

const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
/** The smallest scale of a matrix: a line's thinnest side. */
function least(m) {
  const e = (m[0] + m[3]) / 2, f = (m[0] - m[3]) / 2, g = (m[1] + m[2]) / 2, h = (m[1] - m[2]) / 2;
  return Math.abs(Math.hypot(e, h) - Math.hypot(f, g));
}

export async function marks(bytes) {
  const objs = objects(bytes);
  const get = (v) => (v && v.ref !== undefined ? get(objs.get(v.ref)?.v) : v);
  const data = async (ref) => { const o = objs.get(ref.ref); return latin1(get(o.v.get("Filter")) ? await inflate(o.raw) : o.raw); };
  const isType = (d, t) => d instanceof Map && d.get("Type")?.name === t;
  const root = get([...objs.values()].map((o) => o.v).find((v) => isType(v, "Catalog")).get("Pages"));
  const list = [], ids = [];
  (function walk(node, ref, up) {
    const box = node.get("MediaBox") || up.box, res = node.get("Resources") || up.res;
    if (isType(node, "Page")) { list.push({ node, box: get(box), res: get(res) || new Map() }); ids.push(ref); return; }
    for (const k of get(node.get("Kids"))) walk(get(k), k.ref, { box, res });
  })(root, null, {});

  const fontCache = new Map();
  async function fontOf(ref) {
    if (fontCache.has(ref.ref)) return fontCache.get(ref.ref);
    const f = get(ref), child = get(get(f.get("DescendantFonts"))?.[0]), widths = new Map(), chars = new Map();
    const W = get(child?.get("W")) || [];
    for (let i = 0; i < W.length;) {
      const next = get(W[i + 1]);
      if (Array.isArray(next)) { next.forEach((w, k) => widths.set(W[i] + k, w)); i += 2; } else { for (let c = W[i]; c <= next; c++) widths.set(c, W[i + 2]); i += 3; }
    }
    if (f.get("ToUnicode")) {
      const map = await data(f.get("ToUnicode")), uni = (h) => textOf(`\xFE\xFF${h.replace(/../g, (x) => String.fromCharCode(parseInt(x, 16)))}`);
      for (const b of map.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const m of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]*)>/gi)) chars.set(parseInt(m[1], 16), uni(m[2]));
      for (const b of map.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) for (const m of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) for (let c = parseInt(m[1], 16), k = 0; c <= parseInt(m[2], 16); c++, k++) chars.set(c, uni((parseInt(m[3], 16) + k).toString(16).padStart(4, "0")));
    }
    const out = { name: String(f.get("BaseFont")?.name || "").replace(/^[A-Z]{6}\+/, ""), wide: f.get("Subtype")?.name === "Type0", widths, chars, dw: child?.get("DW") ?? 1000 };
    fontCache.set(ref.ref, out);
    return out;
  }

  const pages = [];
  for (const { node, box, res } of list) {
    const H = box[3], page = { w: box[2] - box[0], h: box[3] - box[1], texts: [], strokes: [], fills: [], images: 0, odd: [] };
    pages.push(page);
    async function run(src, resources, ctm0) {
      const dict = (k) => get(resources.get(k)) || new Map();
      const spaceOf = (name) => {
        if (/^Device/.test(name)) return name;
        const v = get(dict("ColorSpace").get(name));
        if (v && v.name) return v.name;
        if (Array.isArray(v) && v[0]?.name === "ICCBased") return `ICC${get(v[1])?.get?.("N") ?? objs.get(v[1].ref).v.get("N")}`;
        return Array.isArray(v) ? v[0]?.name : name;
      };
      const isGray = (space) => space === "DeviceGray" || space === "ICC1" || space === "CalGray";
      let g = { m: ctm0, lw: 1, fill: 0, stroke: 0, fs: "DeviceGray", ss: "DeviceGray", font: null, size: 0, tc: 0, tw: 0, tz: 1, tl: 0, rise: 0 };
      const stack = [], spans = [];
      let tm = [1, 0, 0, 1, 0, 0], tlm = tm, pts = [], cur = [0, 0], args = [];
      const add = (x, y) => { const p = at(g.m, x, y); pts.push([p[0], H - p[1]]); cur = [x, y]; };
      const area = () => ({ x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) });
      const paint = (fill, stroke) => { if (pts.length) { if (fill) page.fills.push({ gray: g.fill, ...area() }); if (stroke) page.strokes.push({ width: g.lw * least(g.m), gray: g.stroke, ...area() }); } pts = []; };
      const show = (list) => {
        const f = g.font, start = mul([1, 0, 0, 1, 0, g.rise], mul(tm, g.m));
        let str = "", x = 0;
        for (const v of list) {
          if (typeof v === "number") { x -= (v / 1000) * g.size * g.tz; continue; }
          for (let i = 0; i < v.str.length; i += f.wide ? 2 : 1) {
            const c = f.wide ? v.str.charCodeAt(i) * 256 + v.str.charCodeAt(i + 1) : v.str.charCodeAt(i);
            str += f.chars.get(c) ?? ""; x += (((f.widths.get(c) ?? f.dw) / 1000) * g.size + g.tc) * g.tz;
          }
        }
        const named = spans.findLast((s) => s);   // /ActualText: what the marked glyphs stand for, said once
        if (named) { str = named.left; named.left = ""; }
        const a = at(start, 0, 0), b = at(start, x, 0);
        page.texts.push({ str, x: a[0], y: H - a[1], w: Math.hypot(b[0] - a[0], b[1] - a[1]), size: g.size * least(start), font: f.name, gray: g.fill });
        tm = mul([1, 0, 0, 1, x, 0], tm);
      };
      const line = (x, y) => { tlm = mul([1, 0, 0, 1, x, y], tlm); tm = tlm; };
      const setGray = (key, space, v) => { g[key] = isGray(space) && v.length === 1 ? v[0] : null; };
      const r = reader(src);
      for (let v; (v = r.value()) !== undefined;) {
        if (!v || v.op === undefined) { args.push(v); continue; }
        const a = args; args = [];
        switch (v.op) {
          case "q": stack.push({ ...g }); break;
          case "Q": g = stack.pop(); break;
          case "cm": g.m = mul(a, g.m); break;
          case "w": g.lw = a[0]; break;
          case "m": case "l": add(a[0], a[1]); break;
          case "c": add(a[0], a[1]); add(a[2], a[3]); add(a[4], a[5]); break;
          case "v": case "y": add(a[0], a[1]); add(a[2], a[3]); break;
          case "re": add(a[0], a[1]); add(a[0] + a[2], a[1] + a[3]); break;
          case "h": break;
          case "S": case "s": paint(false, true); break;
          case "f": case "F": case "f*": paint(true, false); break;
          case "B": case "B*": case "b": case "b*": paint(true, true); break;
          case "n": pts = []; break;
          case "W": case "W*": page.odd.push("a clip"); break;
          case "g": g.fs = "DeviceGray"; setGray("fill", g.fs, a); break;
          case "G": g.ss = "DeviceGray"; setGray("stroke", g.ss, a); break;
          case "rg": case "k": g.fs = v.op; g.fill = null; break;
          case "RG": case "K": g.ss = v.op; g.stroke = null; break;
          case "cs": g.fs = spaceOf(a[0].name); g.fill = isGray(g.fs) ? 0 : null; break;
          case "CS": g.ss = spaceOf(a[0].name); g.stroke = isGray(g.ss) ? 0 : null; break;
          case "sc": case "scn": setGray("fill", g.fs, a); break;
          case "SC": case "SCN": setGray("stroke", g.ss, a); break;
          case "BT": tm = tlm = [1, 0, 0, 1, 0, 0]; break;
          case "ET": break;
          case "Tf": g.font = await fontOf(dict("Font").get(a[0].name)); g.size = a[1]; break;
          case "Tm": tm = tlm = a; break;
          case "Td": line(a[0], a[1]); break;
          case "TD": g.tl = -a[1]; line(a[0], a[1]); break;
          case "T*": line(0, -g.tl); break;
          case "Tc": g.tc = a[0]; break;
          case "Tw": g.tw = a[0]; break;
          case "Tz": g.tz = a[0] / 100; break;
          case "TL": g.tl = a[0]; break;
          case "Ts": g.rise = a[0]; break;
          case "Tr": if (a[0] !== 0) page.odd.push(`text mode ${a[0]}`); break;
          case "Tj": show([a[0]]); break;
          case "TJ": show(a[0]); break;
          case "'": line(0, -g.tl); show([a[0]]); break;
          case "d": if (a[0].length) page.odd.push("a dash"); break;
          case "BMC": spans.push(null); break;
          case "BDC": { const d = get(a[1]?.name === undefined ? a[1] : dict("Properties").get(a[1].name)), t = d?.get("ActualText"); spans.push(t ? { left: textOf(get(t).str) } : null); break; }
          case "EMC": spans.pop(); break;
          case "J": case "j": case "M": case "i": case "ri": case "MP": case "DP": break;
          case "gs": {
            const s = get(dict("ExtGState").get(a[0].name));
            for (const k of ["ca", "CA"]) if (s.has(k) && s.get(k) !== 1) page.odd.push(`see-through ${k} ${s.get(k)}`);
            if (s.has("SMask") && s.get("SMask")?.name !== "None") page.odd.push("a soft mask");
            if (s.has("BM") && s.get("BM")?.name !== "Normal") page.odd.push(`blend ${s.get("BM")?.name}`);
            if (typeof s.get("LW") === "number") g.lw = s.get("LW");
            break;
          }
          case "Do": {
            const ref = dict("XObject").get(a[0].name), x = get(ref);
            if (x.get("Subtype").name === "Image") page.images++;
            else await run(await data(ref), get(x.get("Resources")) || resources, mul(get(x.get("Matrix")) || [1, 0, 0, 1, 0, 0], g.m));
            break;
          }
          default: page.odd.push(`operator ${v.op}`);
        }
      }
    }
    const c = node.get("Contents"), parts = Array.isArray(get(c)) ? get(c) : c ? [c] : [];
    await run((await Promise.all(parts.map(data))).join("\n"), res, [1, 0, 0, 1, -box[0], -box[1]]);
  }

  const figures = [], fonts = [];
  for (const { v } of objs.values()) {
    if (isType(v, "StructElem") && v.get("S")?.name === "Figure") figures.push({ alt: v.has("Alt") ? textOf(get(v.get("Alt")).str) : null, page: ids.indexOf(v.get("Pg")?.ref) });
    if (isType(v, "FontDescriptor")) fonts.push({ name: v.get("FontName").name.replace(/^[A-Z]{6}\+/, ""), embedded: ["FontFile", "FontFile2", "FontFile3"].some((k) => v.has(k)) });
  }
  return { pages, figures, fonts };
}

export const MIN_LINE = 0.75, MIN_TEXT = 7, MIN_INK = 0.1;
export function breaches(p) {
  const out = [], e = 1e-4, light = (g) => g !== null && g < 1 - e && 1 - g < MIN_INK - e;
  for (const s of p.strokes) { if (s.width < MIN_LINE - e) out.push(`a line of ${s.width.toFixed(3)} pt`); if (s.gray === null) out.push("a line that is not gray"); if (light(s.gray)) out.push(`a line of ${((1 - s.gray) * 100).toFixed(1)}% gray`); }
  for (const t of p.texts) { if (t.size < MIN_TEXT - e) out.push(`text of ${t.size.toFixed(3)} pt`); if (t.gray === null) out.push("text that is not gray"); if (light(t.gray)) out.push(`text of ${((1 - t.gray) * 100).toFixed(1)}% gray`); }
  for (const f of p.fills) { if (f.gray === null) out.push("a fill that is not gray"); if (light(f.gray)) out.push(`a fill of ${((1 - f.gray) * 100).toFixed(1)}% gray`); }
  if (p.images) out.push(`${p.images} pictures`);
  return out.concat(p.odd);
}
