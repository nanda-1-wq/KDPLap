// node tests/browser/figures/t-book-same.mjs   (from the repo root; Playwright's Chromium, about 20 s)
// v4 Create image, Part 8a: a book with no figure is not changed by the figures. The code of before Part 8a (commit
// 5bd6d48, read with git show, nothing is checked out) and the code of now make the same book: the same main.typ and
// the same PDF, byte for byte. 4 styles x 6 trims, and one book with every setting and book part. The text has what
// could look like a figure: braces, "{{" and a word "figure:". A control shows that the comparison sees a change.
import { execFileSync } from 'node:child_process';
import '../../../js/format/pdf-check.js';
import '../../../js/shared/figures.js';
import '../../fixtures/figure-sheet.js';
import { prose } from '../../fixtures/figure-book.js';
import { checker, figChromium, REPO } from './lib.mjs';

const BEFORE = '5bd6d48';
const FILES = ['js/format/md2typst.js', 'js/format/engine.js', 'js/format-rules.js', 'js/shared/figures.js', 'js/figures/layout.js', 'js/figures/paint-typst.js'];
const TRIMS = ['5x8', '5.25x8', '5.5x8.5', '6x9', '8x10', '8.5x11'], STYLES = ['classic', 'modern', 'clean', 'warm'];
const T = checker(), { ok } = T;

const odd = 'Braces {a} and {{b}} stay, as do "figure: 2", {{figure}} and 5 {{ 6. A *word*, a **bold** one, and a `code`.';
const text = (i) => [prose(i, 3), `## A heading ${i}`, prose(i + 1, 2), `- one ${i}\n- two\n- three`, odd, `> A quote ${i}\n> goes on`, `1. first\n2. second`, prose(i + 2, 4)].join('\n\n');
const chapters = [{ kind: 'intro', title: 'Introduction', sections: [{ content: text(0) }] },
  ...[1, 2, 3].map((c) => ({ kind: 'chapter', title: `Chapter {{${c}}}`, sections: [1, 2].map((s) => ({ title: `Section ${c}.${s}`, content: text(c * s) })) })),
  { kind: 'conclusion', title: 'Conclusion', sections: [{ content: text(9) }] }];
const full = { style: 'warm', trim: '6x9', chapters,
  settings: { drop_cap: true, recto_start: true, running_header: true, header_title: 'A {{header}}', contents_sections: true, chapter_label: 'number', isbn: '9780306406157', parts: { title: true, copyright: true, contents: true, intro: true, conclusion: true } },
  book_parts: [{ kind: 'dedication', content: `For {{you}}\n\n${odd}` }, { kind: 'preface', content: text(4) }, { kind: 'about_author', content: text(5) },
    { kind: 'references', entries: ['Someone (2020). *A book* {{2}}.', 'Other (2021). Two.'] }, { kind: 'also_by', entries: [{ title: 'Another {{book}}', subtitle: 'Sub' }] }] };

const now = await figChromium(), old = await figChromium();
let code = 1;
try {
  await old.ctx.route(/127\.0\.0\.1:5500\/js\//, (route) => {
    const f = FILES.find((x) => route.request().url().split('?')[0].endsWith(`/${x}`));
    return f ? route.fulfill({ status: 200, contentType: 'text/javascript', body: execFileSync('git', ['show', `${BEFORE}:${f}`], { cwd: REPO, encoding: 'utf8' }) }) : route.continue();
  });
  await old.page.reload();
  await old.page.waitForFunction(() => globalThis.figLab);
  const has = (c) => c.page.evaluate(() => typeof kdpFigures.scrub);
  ok(await has(old) === 'undefined' && await has(now) === 'function', 'one page has the code of before, the other the code of now');

  const make = (c, o) => c.page.evaluate(async (x) => {
    // The source of the book on its way to the page engine.
    const T = kdpFormatTypst, was = T.mainTyp;
    let src = '';
    T.mainTyp = (...a) => (src = was(...a));
    try { const r = await figLab.book(x); return { ...r, src }; } finally { T.mainTyp = was; }
  }, o);
  const both = async (o, name) => {
    const [a, b] = await Promise.all([make(old, o), make(now, o)]);
    const same = !a.error && !b.error && a.src.length > 5000 && a.src === b.src && a.b64 === b.b64;
    ok(same, name, a.error || b.error || `${b.pages} pages, ${b.b64.length} characters of base64${a.src === b.src ? '' : ', main.typ differs'}${a.b64 === b.b64 ? '' : ', the PDF differs'}`);
    return b;
  };
  for (const style of STYLES) for (const trim of TRIMS) await both({ style, trim, chapters }, `${style} ${trim}: the same main.typ and the same bytes`);
  const all = await both(full, 'every setting and book part: the same main.typ and the same bytes');
  const other = await make(now, { ...full, chapters: chapters.map((c, i) => (i === 1 ? { ...c, title: `${c.title}!` } : c)) });
  ok(other.b64 !== all.b64, 'control: one character more in a title is seen');
  ok(!now.errors.length && !old.errors.length, 'no page error', now.errors.concat(old.errors).join(' | '));
  code = T.end();
} finally { await old.close(); await now.close(); }
process.exit(code);
