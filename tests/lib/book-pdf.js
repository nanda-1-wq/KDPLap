// The checks of a finished book PDF that has figures (v4 Create image, Part 8a). Tests only; runs in Node.
// Used by tests/browser/figures/t-book.mjs and t-book-2.mjs. Needs js/format/pdf-check.js loaded before it.
//   readBook(b64)                → { pdf, info, deep, text(page), all }   pdf: marks() of tests/lib/pdf-marks.js
//   kdpBreaches(book, style)     → what breaks a KDP rule, or a font that is not the style's or not in the file
//   figureBreaches(book, wants, margin) → { bad, least } for wants [{ alt, label, caption, size, d }]:
//        each alt text once in the tag tree; its drawing whole and inside the margins; its caption on the same page,
//        right under it, italic and centered, with the right number; no other text between them.
//        d is the drawing as js/figures/layout.js gives it. least: the smallest text, line and gray of the figures' pages.
import { breaches, marks } from './pdf-marks.js';

const FAMILY = { classic: /^EBGaramond/, modern: /^SourceS(erif4|ans3)/, clean: /^Literata/, warm: /^Lora/ };
export const flat = (s) => s.replace(/[\s\u00AD]+/g, '');
const curly = (s) => s.replace(/['"\u2018\u2019\u201C\u201D]/g, "'");   // Typst sets the caption's quotes as in the text
const same = (a, b) => curly(flat(a)) === curly(flat(b));

export async function readBook(b64) {
  const bytes = new Uint8Array(Buffer.from(b64, 'base64')), P = globalThis.kdpPdfCheck;
  const pdf = await marks(bytes), info = await P.read(bytes, { inflate: P.inflate }), deep = await P.inspect(bytes);
  const text = (p) => p.texts.map((t) => t.str).join('');
  return { pdf, info, deep, text, all: pdf.pages.map(text).join('\n') };
}

export function kdpBreaches({ pdf, info, deep }, style) {
  const bad = pdf.pages.flatMap((p, i) => breaches(p).map((b) => `page ${i + 1}: ${b}`));
  if (deep.images.length) bad.push(`${deep.images.length} pictures`);
  if (deep.alpha.length || deep.softMasks || deep.transparencyGroups) bad.push('something is see-through');
  for (const f of info.fonts) {
    if (!f.embedded) bad.push(`${f.name} is not embedded`);
    if (!FAMILY[style].test(f.name.replace(/^[A-Z]{6}\+/, ''))) bad.push(`${f.name} is not a font of ${style}`);
  }
  return bad.concat(pdf.fonts.filter((f) => !f.embedded).map((f) => `${f.name} is not embedded`));
}

export function figureBreaches({ pdf }, wants, margin) {
  const bad = [], least = { text: Infinity, line: Infinity, light: 0 }, near = (a, b, e) => Math.abs(a - b) <= e;
  if (pdf.figures.length !== wants.length) bad.push(`${pdf.figures.length} figures in the tag tree, not ${wants.length}`);
  for (const w of wants) {
    const n = w.label, tag = pdf.figures.filter((x) => x.alt === w.alt.replace(/\s/g, ' '));
    if (tag.length !== 1 || tag[0].page < 0) { bad.push(`${n}: ${tag.length} times its alt text`); continue; }
    const page = pdf.pages[tag[0].page], first = w.d.shapes.find((s) => s.t === 'text');
    // The caption: a line that starts with its number and ends it ("Figure 1.1" is not "Figure 1.10").
    const line = w.caption ? `${w.label} · ${w.caption}` : w.label;
    const lines = [];   // the italic lines of the page: { y, x0, x1, str }
    for (const t of page.texts) {
      if (!/Italic/.test(t.font) || !near(t.size, w.size, 0.01)) continue;
      const l = lines[lines.length - 1];
      if (l && near(l.y, t.y, 0.01)) { l.str += t.str; l.x1 = Math.max(l.x1, t.x + t.w); } else lines.push({ y: t.y, x0: t.x, x1: t.x + t.w, str: t.str });
    }
    let from = -1, to = -1;
    for (let i = 0; i < lines.length && from < 0; i++) { let s = ''; for (let k = i; k < lines.length; k++) { s += lines[k].str; if (same(s, line)) { from = i; to = k; break; } } }
    if (from < 0) { bad.push(`${n}: its caption is not on the page of its drawing`); continue; }
    // The drawing: from its first label. Several texts can be the same word, so the one right above this caption.
    const at = page.texts.filter((t) => same(t.str, first.text) && near(t.size, first.size, 0.01))
      .map((t) => ({ x: t.x - (first.anchor === 'middle' ? first.x - t.w / 2 : first.x), y: t.y - first.y }))
      .map((o) => ({ ...o, gap: lines[from].y - (o.y + w.d.h) - 0.7 * w.size })).filter((o) => o.gap > 0).sort((a, b) => a.gap - b.gap)[0];
    if (!at) { bad.push(`${n}: its first label is not above its caption`); continue; }
    if (!near(at.gap, w.gap, 0.05)) bad.push(`${n}: ${at.gap.toFixed(2)} pt between drawing and caption, not ${w.gap}`);
    const left = (tag[0].page % 2 ? margin.outside : margin.inside) * 72, right = page.w - (tag[0].page % 2 ? margin.inside : margin.outside) * 72;
    if (!near(at.x, left, 0.05) || at.x + w.d.w > right + 0.05) bad.push(`${n}: not in the text column (${at.x.toFixed(2)})`);
    if (at.y < margin.top * 72 - 0.05 || lines[to].y > page.h - margin.bottom * 72 + 0.05) bad.push(`${n}: out of the margins`);
    for (const l of lines.slice(from, to + 1)) {
      // Typst lets a mark at the end of a line hang over its edge, here as in the book's own text.
      if (!near((l.x0 + l.x1) / 2, (left + right) / 2, /\p{P}\s*$/u.test(l.str) ? 2 : 0.6)) bad.push(`${n}: its caption is not centered`);
      if (l.x0 < left - 0.05 || l.x1 > right + 0.05) bad.push(`${n}: its caption leaves the column`);
    }
    const sizes = new Set(w.d.shapes.filter((s) => s.t === 'text').map((s) => s.size.toFixed(2)));
    const strange = page.texts.filter((t) => t.str.trim() && t.y > at.y && t.y < lines[to].y - 0.01 && !sizes.has(t.size.toFixed(2)) && !(near(t.size, w.size, 0.01) && /Italic/.test(t.font)));
    if (strange.length) bad.push(`${n}: other text between drawing and caption: ${strange[0].str}`);
    for (const t of page.texts) least.text = Math.min(least.text, t.size);
    for (const s of page.strokes) { least.line = Math.min(least.line, s.width); least.light = Math.max(least.light, s.gray); }
    for (const f of page.fills) if (f.gray < 1) least.light = Math.max(least.light, f.gray);
  }
  return { bad, least };
}
