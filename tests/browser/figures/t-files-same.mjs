// node tests/browser/figures/t-files-same.mjs   (from the repo root; Playwright's Chromium, about 25 s)
// v4 Create image, Part 8b: a book with no figure gives the files it gave before. The code of before Part 8b (commit
// 182d999, read with git show, nothing is checked out) and the code of now make the same book:
//   the EPUB: the same zip, byte for byte;   the Word file: every part the same (without its two dates, the
//   random ids the library gives the links, and the ids of the bookmarks: all 1 before Dec 26, now 1, 2, 3 and on,
//   tests/export-build.test.js);   the Markdown: the same text;   the print: the same main.typ and the same PDF, byte for byte.
// 4 styles x 2 trims, and one book with every setting and book part. The text has quotes, primes and what could look
// like a figure. Controls: a changed word is seen in each file, and the two pages have different code.
import { execFileSync } from 'node:child_process';
import '../../../js/format/pdf-check.js';
import '../../../js/shared/figures.js';
import '../../fixtures/figure-sheet.js';
import '../../fixtures/part-cases.js';
import { prose } from '../../fixtures/figure-book.js';
import { unzip } from '../../lib/unzip.js';
import { checker, figChromium, REPO } from './lib.mjs';

const BEFORE = '182d999';
const FILES = execFileSync('git', ['diff', '--name-only', BEFORE, '--', 'js/'], { cwd: REPO, encoding: 'utf8' }).trim().split('\n').concat('js/figures/pictures.js');
const T = checker(), { ok } = T;

const odd = 'Braces {a} and {{b}} stay, as do "figure: 2", {{figure}} and 5 {{ 6. A *word*, a **bold** one, and a `code`. Don\'t say "it\'s 5\'10"" or \'90s.';
const text = (i) => [prose(i, 3), `## A "heading" ${i}`, prose(i + 1, 2), `- one ${i}\n- two\n- three`, odd, `> A quote ${i}\n> goes on\n> - in a list`, `1. first\n2. second [a link](https://example.com/a?b=1&c=2)`, 'Marked [Verify: no source] words.', prose(i + 2, 4)].join('\n\n');
const chapters = [{ kind: 'intro', title: 'Introduction', sections: [{ content: text(0) }] },
  ...[1, 2, 3].map((c) => ({ kind: 'chapter', title: `Chapter "${c}" {{x}}`, sections: [1, 2].map((s) => ({ title: `Section *${c}*.${s}`, content: text(c * s) })) })),
  { kind: 'conclusion', title: 'Conclusion', sections: [{ content: text(9) }] }];
const full = { style: 'warm', trim: '6x9', chapters, book_parts: globalThis.kdpPartCases.withRefs(),
  settings: { drop_cap: true, recto_start: true, running_header: true, header_title: 'A header', contents_sections: true, chapter_label: 'number', isbn: '9780306406157', parts: { title: true, copyright: true, contents: true } } };

const now = await figChromium(), old = await figChromium();
let code = 1;
try {
  await old.ctx.route(/127\.0\.0\.1:5500\/js\//, (route) => {
    const f = FILES.find((x) => route.request().url().split('?')[0].endsWith(`/${x}`));
    if (!f) return route.continue();
    let body = '/* not there yet */';
    try { body = execFileSync('git', ['show', `${BEFORE}:${f}`], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* a new file of Part 8b */ }
    return route.fulfill({ status: 200, contentType: 'text/javascript', body });
  });
  await old.page.reload();
  await old.page.waitForFunction(() => globalThis.figLab);
  const has = (c) => c.page.evaluate(() => [typeof kdpMdGrammar.curl, typeof globalThis.kdpFigurePictures].join());
  ok(await has(old) === 'undefined,undefined' && await has(now) === 'function,object', 'one page has the code of 182d999, the other the code of now', FILES.join(' '));

  const make = (c, o) => c.page.evaluate(async (x) => {
    const T = kdpFormatTypst, was = T.mainTyp;
    let src = '';
    T.mainTyp = (...a) => (src = was(...a));
    try { const b = await figLab.book(x), f = await figLab.files(x); return { src, pdf: b.b64, pages: b.pages, error: b.error || f.error, epub: f.epub, docx: f.docx, md: f.md }; } finally { T.mainTyp = was; }
  }, o);
  // The library gives every link a random id, new each time (rId and 21 letters): they are numbered in their order here.
  const word = async (b64) => {
    const ids = [];
    return JSON.stringify([...await unzip(Buffer.from(b64, 'base64'))].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([n, t]) => [n, (n === 'docProps/core.xml' ? t.replace(/(<dcterms:(?:created|modified)[^>]*>)[^<]*/g, '$1') : t)
      .replace(/(<w:bookmark(?:Start w:name="[^"]*"|End) w:id=")\d+(?=")/g, '$1n')
      .replace(/rId[a-z0-9_-]{21}/g, (id) => { if (!ids.includes(id)) ids.push(id); return `link ${ids.indexOf(id)}`; })]));
  };
  const both = async (o, name) => {
    const [a, b] = await Promise.all([make(old, o), make(now, o)]);
    if (a.error || b.error) { ok(false, name, a.error || b.error); return null; }
    const [wa, wb] = [await word(a.docx), await word(b.docx)];
    const diff = [a.src !== b.src && 'main.typ', a.pdf !== b.pdf && 'the PDF', a.epub !== b.epub && 'the EPUB', wa !== wb && 'the Word file', a.md !== b.md && 'the Markdown'].filter(Boolean);
    ok(!diff.length && b.src.length > 5000 && b.epub.length > 9000 && wb.length > 9000 && b.md.length > 5000, `${name}: the same EPUB, Word file, Markdown, main.typ and PDF`, diff.length ? `differs: ${diff.join(', ')}` : `${b.pages} pages`);
    return { ...b, word: wb };
  };
  for (const style of ['classic', 'modern', 'clean', 'warm']) for (const trim of ['5x8', '8.5x11']) await both({ style, trim, chapters }, `${style} ${trim}`);
  const all = await both(full, 'every setting and book part');
  const other = await make(now, { ...full, chapters: chapters.map((c, i) => (i === 1 ? { ...c, title: `${c.title}!` } : c)) });
  ok(all && ['src', 'pdf', 'epub', 'md'].every((k) => other[k] !== all[k]) && await word(other.docx) !== all.word, 'control: one character more in a title is seen in all five');
  ok(!now.errors.length && !old.errors.length, 'no page error', now.errors.concat(old.errors).join(' | '));
  code = T.end();
} finally { await old.close(); await now.close(); }
process.exit(code);
