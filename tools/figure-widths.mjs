// node tools/figure-widths.mjs            (from the repo root; network only when the font cache is empty)
// node tools/figure-widths.mjs --check    (writes nothing: the committed file must equal a fresh build)
// v4 Create image, Part 3a: the advance widths the figure tests need, because Deno tests have no network.
//   - the body font of each 08 style (js/format/files.js STYLE_FAMILIES, the first family), Regular and Bold;
//   - the TTF bytes come from tests/browser/.cache/format (or the CDN), and must match the sha384 in files.js;
//   - read by our own reader, kdpFontCmap.widths (tests/browser/figures/t-widths.mjs compares it with Chromium).
// Writes tests/fixtures/font-widths.json: { style: { regular|bold: { file, sri, em, blocks: [[first, [units|null, …]], …] } } }.
// null: the font has no such character. A character outside BLOCKS counts as missing in the tests.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(REPO, 'tests/fixtures/font-widths.json');
await import(path.join(REPO, 'js/format/files.js'));
await import(path.join(REPO, 'js/format/font-cmap.js'));
const F = globalThis.kdpFormatFiles, C = globalThis.kdpFontCmap;
const sri = (b) => `sha384-${crypto.createHash('sha384').update(b).digest('base64')}`;

// Latin with its accents, punctuation, money signs, the trade mark sign.
const BLOCKS = [[0x20, 0x7E], [0xA0, 0x17F], [0x2010, 0x2044], [0x20AC, 0x20AC], [0x2122, 0x2122]];

async function bytesOf(file) {
  const cached = path.join(REPO, 'tests/browser/.cache/format', file.pkg, file.path);
  if (fs.existsSync(cached)) { const b = fs.readFileSync(cached); if (sri(b) === file.sri) return b; }
  for (const url of F.urls(file)) {
    const r = await fetch(url).catch(() => null);
    if (!r || !r.ok) continue;
    const b = Buffer.from(await r.arrayBuffer());
    if (sri(b) === file.sri) return b;
  }
  throw new Error(`${file.pkg}/${file.path}: no copy with the sha384 of files.js`);
}

const styles = {};
for (const [style, families] of Object.entries(F.STYLE_FAMILIES)) {
  styles[style] = {};
  for (const [key, face] of [['regular', '400Regular'], ['bold', '700Bold']]) {
    const file = F.FONTS[families[0]].find((x) => x.face === face);
    const w = C.widths(await bytesOf(file));
    const blocks = BLOCKS.map(([a, b]) => [a, Array.from({ length: b - a + 1 }, (_, i) => { const v = w.advance(a + i); return v === null ? null : Math.round(v * w.unitsPerEm); })]);
    styles[style][key] = { file: `${file.pkg}/${file.path}`, sri: file.sri, em: w.unitsPerEm, blocks };
  }
}
const rows = Object.entries(styles).map(([s, faces]) => ` ${JSON.stringify(s)}: {\n${Object.entries(faces).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n }`);
const out = `{\n${rows.join(',\n')}\n}\n`;

if (process.argv.includes('--check')) {
  const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === out;
  console.log(same ? 'font-widths.json equals a fresh build' : 'font-widths.json differs from a fresh build');
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(OUT, out);
console.log(`wrote ${path.relative(REPO, OUT)} (${out.length} bytes)`);
