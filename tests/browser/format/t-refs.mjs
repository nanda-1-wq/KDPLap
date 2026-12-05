// node tests/browser/format/t-refs.mjs   (from the repo root; real CDN, Chrome)
// E19 Part 2: the print engine with References, for real, in headless Chrome.
//   1. the 16 group A golden builds (golden-group-a.json, no part on) give the same
//      bytes with the E19 book.typ and md2typst.js
//   2. the placeholder book (8 x 3), every part on plus References with the design 90 list
//      (tests/fixtures/part-cases.js withRefs()), 6 x 9, each style: no Typst warning, the
//      PDF checks, the 17 layout checks, References after Acknowledgments and before About,
//      in the contents, the entries in the order sent, and the hanging indent (0.25 in = 18 pt:
//      a wrapped line starts 18 pt right of its entry's first line)
//   3. Classic with the hostile 500-character citation (tests/fixtures/typst-cases.js) added:
//      no Typst warning, its markup printed as typed
//   4. saves docs/reviews/e19-stop2/e19-print-6x9-references.pdf (Classic) and a PNG of its
//      first References page (untracked review files)
// TEST text only. Results: tests/browser/format/out/refs.json. Exit code 1 when a check fails.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { chrome, ensureServer, save, log, REPO } from './lib.mjs';

const req = createRequire(import.meta.url);
req('../../fixtures/part-cases.js');
req('../../fixtures/typst-cases.js');
const PC = globalThis.kdpPartCases;
const HOSTILE = globalThis.kdpTypstRefCases.HOSTILE_REF;
const GOLDEN = JSON.parse(fs.readFileSync(new URL('./golden-group-a.json', import.meta.url), 'utf8')).builds;
const STYLES = ['classic', 'modern', 'clean', 'warm'];
const OUTDIR = path.join(REPO, 'docs/reviews/e19-stop2');
const fails = [];
const expect = (ok, what) => { if (!ok) fails.push(what); return ok; };
const R = { date: new Date().toISOString() };

/** In the page: build the placeholder book with these parts at 6 x 9, check it, read every page back. */
const buildIn = async ({ style, PARTS, png }) => {
  const H = kdpFormatHarness;
  const e = H.engine();
  await e.load(style);
  const data = kdpPlaceholderBook.make({ chapters: 8, sections: 3 });
  data.book.trim = '6x9';
  data.book_parts = PARTS;
  const st = kdpFormatRules.normalize({ ...kdpFormatRules.defaults(), style });
  const model = kdpFormatRules.modelOf(data, st);
  const built = await e.build({ bookId: data.book.id, model, settings: st, extras: { year: 2026, trim: '6x9' } });
  const info = await kdpPdfCheck.read(built.pdf, { inflate: kdpPdfCheck.inflate });
  const checks = kdpPdfCheck.checks(info, { trim: '6x9', pages: built.pages });
  const titles = [...model.chapters.map((c) => kdpFormatTypst.chapterTitle(c)), 'Acknowledgments', 'References', 'About the author', 'A short request', `Also by ${data.book.pen_name}`];
  const pdfjs = await kdpTypstRun.loadPdfjs();
  const l = await kdpLayoutChecks.run(pdfjs, built.pdf, { meta: built.meta, trim: '6x9', titles, bookTitle: data.book.title, settings: st });
  const doc = await pdfjs.getDocument({ data: built.pdf.slice() }).promise;
  const pages = [], lines = {};
  let shot = null;
  for (let p = 1; p <= doc.numPages; p++) {
    const pg = await doc.getPage(p);
    const c = await pg.getTextContent();
    const text = c.items.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim();
    pages.push(text);
    if (text.startsWith('References')) {
      // Each text line: its baseline (y), its left edge (x), its text and first word, top to bottom.
      const ys = new Map();
      for (const i of c.items) {
        const y = Math.round(i.transform[5] * 10) / 10;
        if (!ys.has(y)) ys.set(y, []);
        ys.get(y).push({ x: i.transform[4], s: i.str });
      }
      lines[p - 1] = [...ys.entries()].filter(([, v]) => v.some((i) => i.s.trim())).sort((a, b) => b[0] - a[0]).map(([y, v]) => {
        const items = v.sort((a, b) => a.x - b.x), text = items.map((i) => i.s).join('').replace(/\s+/g, ' ').trim();
        return { y, x: Math.round(Math.min(...items.filter((i) => i.s.trim()).map((i) => i.x)) * 10) / 10, text, first: text.split(' ')[0] };
      });
      if (png && !shot) {
        const vp = pg.getViewport({ scale: 2 });
        const cv = document.createElement('canvas');
        cv.width = vp.width; cv.height = vp.height;
        const cx = cv.getContext('2d');
        cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
        await pg.render({ canvasContext: cx, viewport: vp }).promise;
        shot = cv.toDataURL('image/png').split(',')[1];
      }
    }
  }
  return {
    pages: built.pages, diagnostics: built.diagnostics, checks: checks.map((c) => ({ key: c.key, pass: c.pass, detail: c.detail })),
    layoutFailed: l.checks.filter((c) => !c.pass).map((c) => `${c.name} (pages ${c.failPages.join(', ')})`), layoutPassed: l.checks.filter((c) => c.pass).length,
    text: pages, lines, shot, b64: png ? H.b64(built.pdf) : null
  };
};

await ensureServer();
const w = await chrome();
await w.open();
try {
  log('1. golden group A builds, no part on');
  R.golden = [];
  for (const [key, g] of Object.entries(GOLDEN)) {
    const [style, trim] = key.split(' ');
    const r = await w.page.evaluate(async ({ style, trim }) => {
      const H = kdpFormatHarness;
      const e = H.engine();
      await e.load(style);
      const b = await H.build(e, { book: { chapters: 8, sections: 3 }, style, trim });
      return { sha: b.sha, pages: b.pages };
    }, { style, trim });
    const same = r.sha === g.sha && r.pages === g.pages;
    R.golden.push({ key, same });
    expect(same, `${key}: the PDF bytes changed with no part on`);
  }
  log('golden', R.golden.filter((x) => x.same).length, 'of', R.golden.length);

  log('2. every part on plus References (design 90 list), 6 x 9');
  R.refs = [];
  const PARTS = PC.withRefs();
  for (const style of STYLES) {
    const r = await w.page.evaluate(buildIn, { style, PARTS, png: style === 'classic' });
    const tag = `${style} 6x9 references`;
    expect(r.diagnostics.length === 0, `${tag}: Typst warnings ${r.diagnostics.join('; ')}`);
    expect(r.checks.every((c) => c.pass), `${tag}: PDF checks ${JSON.stringify(r.checks.filter((c) => !c.pass))}`);
    expect(r.layoutPassed === 17, `${tag}: layout ${r.layoutFailed.join('; ')}`);
    const t = r.text;
    const find = (re, from = 0) => t.findIndex((s, i) => i >= from && re.test(s));
    const toc = find(/^Contents/), ack = find(/^Acknowledgments Acknowledgments text\./), refs = find(/^References Cepeda/), abo = find(/^About the author About text\./);
    expect(toc >= 0 && ack > toc && refs > ack && abo > refs, `${tag}: page order contents ${toc}, ack ${ack}, references ${refs}, about ${abo}`);
    expect(/Acknowledgments [. ]*\d+ References [. ]*\d+ About the author [. ]*\d+$/.test(t[toc]), `${tag}: contents lists References between Acknowledgments and About: ${t[toc].slice(-120)}`);
    // The entries, in the order sent (the server sorts; the builders keep the order).
    const body = t.slice(refs, abo).join(' ').replace(/(\w)- (\w)/g, '$1$2');
    const at = ['Cepeda,', 'Clear, J.', 'Dunlosky,', 'Ebbinghaus,', 'Lally,', 'The Learning Scientists.'].map((s) => body.indexOf(s));
    expect(at.every((p, i) => p >= 0 && (i === 0 || p > at[i - 1])), `${tag}: entries in order ${at}`);
    // Read with spaces and hyphens out: a line may end at the URL's own hyphen, and pdf.js reads the
    // hyphen of the Modern, Clean and Warm body faces as a space (every hyphen, not only here: "354 380").
    // The page itself shows the hyphen (docs/reviews/e19-stop2, checked by eye at STOP 2).
    const URL1 = 'https://www.learningscientists.org/downloadable-materials';
    const raw = t.slice(refs, abo).join(' ');
    const bare = (x) => x.replace(/[\s-]/g, '');
    expect(bare(raw).includes(bare(URL1)), `${tag}: the URL printed as plain text`);
    // The hanging indent: on the first References page, the leftmost lines are entry starts, and
    // every other body line starts 18 pt (0.25 in) right of them.
    const L = (r.lines[refs] || []).filter((x) => x.first !== 'References' && !/^\d+$/.test(x.first));
    const x0 = Math.min(...L.map((x) => x.x));
    const starts = L.filter((x) => Math.abs(x.x - x0) < 0.5), wraps = L.filter((x) => Math.abs(x.x - x0) >= 0.5);
    const indents = [...new Set(wraps.map((x) => Math.round((x.x - x0) * 10) / 10))];
    expect(starts.length >= 4 && wraps.length >= 2 && indents.length === 1 && Math.abs(indents[0] - 18) < 0.3, `${tag}: hanging indent ${indents.join(', ')} pt, ${starts.length} entry starts, ${wraps.length} wrapped lines`);
    // STOP 2b (Claude chat Q3): no word is hyphenated at a line end inside References. A wrapped line
    // ends at a space of the entry, or inside the URL (after / or ., or at the URL's own hyphen). Read
    // with the line-end hyphen optional, as pdf.js reads the Modern, Clean and Warm hyphen as a space.
    expect(t[refs].includes('The Learning Scientists'), `${tag}: every entry on the first References page`);
    const src = PC.references.join(' '), breaks = [];
    for (let k = 0; k + 1 < L.length; k++) {
      if (Math.abs(L[k + 1].x - x0) < 0.5) continue;           // the next line starts a new entry
      const a = L[k].text.split(' ').pop(), b = L[k + 1].first, a0 = a.replace(/-$/, '');
      const ok = src.includes(`${a} ${b}`) || [a + b, `${a0}-${b}`].some((x) => URL1.includes(x));
      breaks.push(`${a}|${b}${ok ? '' : ' BAD'}`);
    }
    const bad = breaks.filter((x) => x.endsWith(' BAD'));
    expect(breaks.length >= 2 && bad.length === 0, `${tag}: a word hyphenated at a line end: ${bad.join(', ')}`);
    R.refs.push({ style, breaks, pages: r.pages, order: [toc, ack, refs, abo], indents, starts: starts.length, wraps: wraps.length, layoutPassed: r.layoutPassed, contents: t[toc].slice(-120) });
    log(tag, r.pages, 'pages', `${r.layoutPassed}/17`, 'order', [toc, ack, refs, abo].join(','), 'indent', indents.join(','), 'pt');
    if (r.b64) {
      fs.mkdirSync(OUTDIR, { recursive: true });
      fs.writeFileSync(path.join(OUTDIR, 'e19-print-6x9-references.pdf'), Buffer.from(r.b64, 'base64'));
      if (r.shot) fs.writeFileSync(path.join(OUTDIR, 'e19-print-6x9-references-page.png'), Buffer.from(r.shot, 'base64'));
      R.sample = { pdf: 'docs/reviews/e19-stop2/e19-print-6x9-references.pdf', png: r.shot ? 'docs/reviews/e19-stop2/e19-print-6x9-references-page.png' : null, page: refs + 1 };
    }
  }

  log('3. Classic with the hostile citation');
  {
    const r = await w.page.evaluate(buildIn, { style: 'classic', PARTS: PC.withRefs([...PC.references, HOSTILE]), png: false });
    const tag = 'classic 6x9 hostile reference';
    expect(r.diagnostics.length === 0, `${tag}: Typst warnings ${r.diagnostics.join('; ')}`);
    expect(r.checks.every((c) => c.pass), `${tag}: PDF checks`);
    const all = r.text.join(' ').replace(/(\w)- (\w)/g, '$1$2');
    const want = ['#set text(red) ] [x] // line /* block */ \\ back $x$ $$ @ref <l> = h - item 1. one + two ~ _u_ *b* `c`', 'tab here new line cr end', 'https://example.org/a_b*c~d?x=1&y=2'];
    // pdf.js may split a run at a line end: compare with the spaces taken out.
    const flat = all.replace(/\s/g, '');
    for (const s of want) expect(flat.includes(s.replace(/\s/g, '')), `${tag}: printed as typed: ${s}`);
    R.hostile = { pages: r.pages, diagnostics: r.diagnostics.length };
    log(tag, r.pages, 'pages', 'warnings', r.diagnostics.length);
  }
} finally {
  await w.close();
}
R.fails = fails;
save('refs.json', R);
log(fails.length ? `FAILED ${fails.length}:\n${fails.join('\n')}` : 'all passed');
process.exit(fails.length ? 1 : 0);
