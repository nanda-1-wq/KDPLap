// node tests/browser/figures/t-files.mjs   (from the repo root; Playwright's Chromium, about 25 s; Java 21 for EPUBCheck)
// v4 Create image, Part 8b: real EPUB and Word files with real pictures, made by the app's own code. Made-up words only.
//   A. all 11 types in the 4 styles: our 3 checks pass, EPUBCheck 5.4.0 says 0 errors and 0 warnings; every picture has
//      one gray channel;
//   B. a hostile book (scripts, quotes, other scripts, emoji, codes inside codes, codes that cannot be read): the same;
//      it has both kinds of picture, one gray channel and RGB;
//   C. the pictures of a style differ from those of another style: the font of the style is in them;
//   D. Word: 11 pictures, each a PNG at the width the page gives, with the ids 1 to 11;
//   E. a book with one tall figure, which stops the Print PDF, has its EPUB and its Word file.
// The files go to tests/browser/shots/figures/ (not in git). FILES_ONLY=1 makes them and skips EPUBCheck.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import '../../../js/shared/figures.js';
import '../../fixtures/figure-sheet.js';
import { LABELS, rawOf, types, UNREADABLE } from '../../fixtures/figure-cases.js';
import { allTypes, prose, token } from '../../fixtures/figure-book.js';
import { unzip } from '../../lib/unzip.js';
import { checker, figChromium, REPO } from './lib.mjs';

const STYLES = ['classic', 'modern', 'clean', 'warm'], OUT = path.join(REPO, 'tests/browser/shots/figures');
const T = checker(), { ok } = T;
fs.mkdirSync(OUT, { recursive: true });
const save = (name, b64) => { const f = path.join(OUT, name); fs.writeFileSync(f, Buffer.from(b64, 'base64')); return f; };
const parts = { title: true, copyright: true, contents: true };
const count = (s, re) => [...s.matchAll(re)].length;
/** The ids of the pictures of a Word file are 1, 2, 3 and on, in the order of the file. */
const ids = (xml) => [...xml.matchAll(/<wp:docPr id="([^"]*)"/g)].map((x) => x[1]);
const inOrder = (xml, n) => ids(xml).join() === Array.from({ length: n }, (_, i) => i + 1).join();
/** The color type of each picture of an EPUB: 0 is one gray channel, 2 is RGB. */
const kinds = (b64) => c.page.evaluate((b) => kdpEpubCheck.read(figLab.bytes(b)).entries.filter((e) => e.name.endsWith('.png')).map((e) => e.data[25]), b64);

const evil = Object.entries(LABELS).map(([name, make]) => ({ kind: 'chapter', title: `The ${name} <b>&"'`, sections: [{ title: 'A & B', content: Object.values(types(make)).flatMap((f, i) => [prose(i, 1), rawOf(f)]).join('\n\n') }] }));
evil.push({ kind: 'chapter', title: 'Codes', sections: [{ title: '', content: [...UNREADABLE.map(([, t]) => t), 'A code in the text {{figure:a.x}} here, and {{{{figure:a.b}}figure:c.d}}.', '- {{figure:a.x}}', '> {{figure:a.x}}'].join('\n\n') }] });

const c = await figChromium();
let code = 1;
try {
  const files = [], seen = {};
  for (const style of STYLES) {
    const r = await c.page.evaluate((o) => figLab.files(o), { style, chapters: allTypes(), settings: { parts, contents_sections: true } });
    if (r.error) { ok(false, `A ${style}`, r.error); continue; }
    files.push(save(`all-${style}.epub`, r.epub));
    const zip = await unzip(Buffer.from(r.epub, 'base64')), html = [...zip].filter(([n]) => n.endsWith('.xhtml')).map(([, t]) => t).join('\n');
    ok(r.checks.length === 3 && r.checks.every((x) => x.pass), `A ${style}: our 3 checks pass`, r.checks.filter((x) => !x.pass).map((x) => x.detail).join(' | '));
    ok(count(html, /<img /g) === 10 && count(html, /<table>/g) === 1 && count(html, /<figcaption>/g) === 11 && r.made.epub === 10, `A ${style}: 10 pictures, 1 table, 11 captions`);
    const k = await kinds(r.epub);
    ok(k.length === 10 && k.every((x) => x === 0), `A ${style}: every picture has one gray channel`, k.join());
    seen[style] = [...zip.keys()].filter((n) => n.endsWith('.png')).length === 10 && createHash('sha256').update(Buffer.from(r.epub, 'base64')).digest('hex');
    const docx = save(`all-${style}.docx`, r.docx), w = await unzip(fs.readFileSync(docx)), xml = w.get('word/document.xml');
    ok(count(xml, /<w:drawing>/g) === 11 && count(xml, /w:val="FigureCaption"/g) === 11 && [...w.keys()].filter((n) => /media\/.+\.png$/.test(n)).length === 11, `D ${style}: 11 pictures and 11 captions in the Word file`);
    ok(inOrder(xml, 11), `D ${style}: the pictures have the ids 1 to 11`, ids(xml).join());
    const area = 6 * 72 - 108, wide = [...xml.matchAll(/<wp:extent cx="(\d+)"/g)].map((x) => x[1] / 12700);
    ok(wide.every((x) => x <= area + 0.1) && Math.max(...wide) > area - 1, `D ${style}: no picture is wider than the text (${Math.round(Math.max(...wide))} of ${area} pt)`);
  }
  // C. One figure in each style, picture for picture.
  const one = await c.page.evaluate(async ([styles, chapters]) => {
    const out = [];
    for (const style of styles) out.push((await figLab.files({ style, chapters, kinds: 'epub' })).sizes.join());
    return out;
  }, [STYLES, allTypes()]);
  ok(new Set(one).size === 4 && new Set(Object.values(seen)).size === 4, 'C each style has its own pictures');

  const h = await c.page.evaluate((o) => figLab.files(o), { style: 'classic', chapters: evil, settings: { parts, contents_sections: true }, book: { title: 'A "Made-Up" <Book> & more', pen_name: "S. O'Author" } });
  ok(!h.error && h.checks.every((x) => x.pass), 'B a hostile book: our 3 checks pass', h.error || h.checks.filter((x) => !x.pass).map((x) => x.detail).join(' | '));
  if (!h.error) {
    files.push(save('hostile.epub', h.epub)); save('hostile.docx', h.docx);
    const w = await unzip(Buffer.from(h.docx, 'base64')), k = await kinds(h.epub), n = ids(w.get('word/document.xml')).length;
    ok(k.includes(0) && k.includes(2) && k.length === h.sizes.length, 'B it has both kinds of picture: one gray channel, and RGB for the ones with a colour emoji', `${k.filter((x) => x === 0).length} and ${k.filter((x) => x === 2).length}`);
    ok(n > 50 && inOrder(w.get('word/document.xml'), n), `B every picture of its Word file has its own id`, `1 to ${n}`);
    const bad = await c.page.evaluate((all) => all.filter(([, t]) => new DOMParser().parseFromString(t, 'application/xml').querySelector('parsererror')).map(([n]) => n), [...w].filter(([n]) => /\.(xml|rels)$/.test(n)));
    ok(!bad.length && !/\{\{figure:/.test([...w.values()].join('')) && !/\{\{figure:/.test(h.md), 'B its Word file is whole XML, and no code is in the Word file or the Markdown', bad.join());
  }

  const wide = types(() => 'WWWWWWWWW '.repeat(8).trim()), book = { style: 'classic', trim: '5x8', chapters: [{ kind: 'chapter', title: 'Tall', sections: [{ content: [prose(1), token({ ...wide.comparison, caption: 'Big', alt: 'a' }), prose(2), token({ ...wide.tree, caption: 'Long', alt: 'b' })].join('\n\n') }] }] };
  const pdf = await c.page.evaluate((o) => figLab.book(o), book), t = await c.page.evaluate((o) => figLab.files(o), book);
  ok(pdf.kind === 'tall' && pdf.tall.includes('Figure 1.1'),'E the tall figure stops the Print PDF', pdf.error);
  ok(!t.error && t.checks.every((x) => x.pass) && t.docx.length > 1000, 'E and it stops neither the EPUB nor the Word file', t.error);
  if (!t.error) files.push(save('tall.epub', t.epub));

  if (!process.env.FILES_ONLY) {
    const r = spawnSync('node', ['tools/epubcheck.mjs', ...files], { cwd: REPO, encoding: 'utf8' }), lines = r.stdout.trim().split('\n');
    ok(r.status === 0 && files.length === 6, `A B E EPUBCheck 5.4.0 on ${files.length} files: 0 errors, 0 warnings`, r.status === 0 ? lines.at(-1) : (r.stdout + r.stderr).slice(-1500));
  }
  ok(!c.errors.length, 'no page error, and nothing asked outside the test cache', c.errors.slice(0, 3).join(' | '));
  code = T.end();
} finally { await c.close(); }
process.exit(code);
