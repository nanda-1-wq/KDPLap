// E21 Part 2: the Split cover reader (js/cover/import-pdf.js) on the real pdf.js 6.4.299 (the checked cache), on every
// fixture of tools/make-split-fixtures.mjs. Each fixture's counts against the builder's own list (expected.json): text
// runs and showText ops, pictures and shadow rasters (find-out §4 rule), painted paths, clips made and kept, gradients,
// MCIDs, font names from the rebuilt fonts' name tables, colors, and for A-marks the marks area. Then the refusals:
// not a PDF, broken, over 25 MB, 100,000 ops, 2,000 parts, a 12,001 px picture side, Cancel. Records
// tests/fixtures/split/parts.json (the reader's output without pixels: a hash per picture).
// E21.1 Part 2: a PDF of 2 or 3 pages is read (page 1, pages: N); those reads go to parts-fit.json.
// E21.2 Part 1: the 2 lines fixtures (one run per word, space runs in the other font) are read last, into parts-lines.json.
const test = async page => {
  const { log, ok } = CV.log();
  const REPO = CACHE.replace(/\/tests\/browser\/\.cache$/, '');
  await page.setViewportSize({ width: 1440, height: 900 });
  await CV.open(page, { design: 'band' });
  await page.addScriptTag({ url: 'http://127.0.0.1:5500/js/cover/import-pdf.js' });
  await page.addScriptTag({ url: 'http://127.0.0.1:5500/js/cover/import-map.js' });
  await page.evaluate(() => {
    window.__split = async (bytes, cancel) => {
      const lib = await window.kdpTypstRun.loadPdfjs();
      let task = null;
      const p = window.kdpCover.importPdf.read(lib, bytes, { onTask: (t) => { task = t; } });
      if (cancel) { while (!task) await new Promise((r) => setTimeout(r, 1)); task.destroy(); }
      return window.kdpCover.importPdf.toJSON(await p);
    };
    window.__file = async (name) => new Uint8Array(await (await fetch(`/tests/fixtures/split/${name}`, { cache: 'no-store' })).arrayBuffer());
  });
  const exp = await page.evaluate(async () => (await fetch('/tests/fixtures/split/expected.json', { cache: 'no-store' })).json());
  const read = (name) => page.evaluate(async (n) => window.__split(await window.__file(n)), name);
  const out = {};
  const near = (a, b, t = 0.05) => Math.abs(a - b) <= t;

  /** Shadow rasters, find-out §4: the mapper's rule (kdpCover.importMap.shadows, E21 Part 3). */
  const shadows = async (r) => (await page.evaluate((x) => window.kdpCover.importMap.shadows(x), r)).map((i) => r.parts[i]);
  const fontOf = (r, key) => r.fonts[key] || {};

  for (const name of ['A.pdf', 'A-marks.pdf', 'B.pdf', 'A-spine120.pdf', 'neg-5.5x8.5.pdf', 'neg-trim-6.3x9.3.pdf', 'neg-no-bleed.pdf', 'neg-unequal-margins.pdf']) {
    const e = exp.fixtures[name], r = await read(name);
    out[name] = r;
    if (!r || !r.ok) { ok(false, `${name}: read (${r && r.error})`); continue; }
    const texts = r.parts.filter((p) => p.kind === 'text'), pics = r.parts.filter((p) => p.kind === 'image'), paths = r.parts.filter((p) => p.kind === 'path');
    const kept = new Set(r.parts.flatMap((p) => p.clip));
    const sh = (await shadows(r)).length;
    ok(near(r.page.w, e.page.w, 0.01) && near(r.page.h, e.page.h, 0.01), `${name}: page ${r.page.w} × ${r.page.h} pt (builder ${e.page.w} × ${e.page.h})`);
    ok(texts.length === e.text.runs && r.stats.showText === e.text.showText, `${name}: ${texts.length} text runs from ${r.stats.showText} showText ops (builder ${e.text.runs} from ${e.text.showText})`);
    ok(pics.length === e.pictures.total && sh === e.pictures.shadows, `${name}: ${pics.length} pictures, ${sh} of them shadow rasters (builder ${e.pictures.total}, ${e.pictures.shadows})`);
    const pf = paths.filter((p) => p.fill).length, ps = paths.filter((p) => p.stroke).length;
    ok(r.stats.painted === e.paths.painted && pf === e.paths.fill && ps === e.paths.stroke, `${name}: ${r.stats.painted} painted paths, ${pf} filled, ${ps} stroked (builder ${e.paths.painted}, ${e.paths.fill}, ${e.paths.stroke})`);
    ok(r.stats.clipOps === e.clips.made && kept.size === e.clips.kept, `${name}: ${r.stats.clipOps} clips made, ${kept.size} kept on parts, ${r.stats.clipOps - kept.size} rect clips that never cut dropped (builder ${e.clips.made}, ${e.clips.kept})`);
    ok(r.parts.filter((p) => p.kind === 'shade').length === e.shades, `${name}: ${e.shades} gradient(s)`);
    ok(r.stats.mcids === e.mcids && r.parts.every((p) => (e.mcids ? p.mcid != null || p.box[2] <= (e.marks ? e.marks.bleedBox[0] : 0) + 0.01 || p.box[0] >= (e.marks ? e.marks.bleedBox[2] : Infinity) - 0.01 || p.box[3] <= (e.marks ? e.marks.bleedBox[1] : 0) + 0.01 || p.box[1] >= (e.marks ? e.marks.bleedBox[3] : Infinity) - 0.01 : p.mcid == null)),
      `${name}: ${r.stats.mcids} MCIDs, every part inside the page has one${e.mcids ? '' : ' (none: B)'} (builder ${e.mcids})`);
    // fonts: from the rebuilt fonts' name tables
    const fams = Object.values(r.fonts).map((f) => `${f.family} | ${f.full} | ${f.ps}`).sort();
    const want = e.fonts.map((f) => `${f.family} | ${f.full} | ${f.ps}`).sort();
    ok(fams.join() === want.join(), `${name}: fonts ${fams.join('; ')}`);
    ok(texts.every((t) => { const f = fontOf(r, t.font); return ['TrueType', 'CIDFontType2'].includes(f.type) && !f.missing && !f.type3; }) && Object.values(r.fonts).map((f) => f.type).sort().join() === 'CIDFontType2,TrueType', `${name}: fonts embedded: Lora as TrueType, the renamed font as Type0 (CIDFontType2); no Type3, none missing`);
    // colors: fills, strokes and text, marks left out
    const inPage = (p) => !e.marks || (p.box[0] >= e.marks.bleedBox[0] - 0.01 && p.box[2] <= e.marks.bleedBox[2] + 0.01 && p.box[1] >= e.marks.bleedBox[1] - 0.01 && p.box[3] <= e.marks.bleedBox[3] + 0.01);
    const cols = [...new Set(r.parts.filter(inPage).flatMap((p) => (p.kind === 'text' ? [p.color] : p.kind === 'path' ? [p.fill, p.stroke] : [])).filter(Boolean))].sort();
    ok(cols.join() === e.colors.join(), `${name}: colors ${cols.join(' ')}`);
    // each text run: words, size, color, and where the builder put it
    const tOff = e.marks ? [e.marks.margin.l, e.marks.margin.t] : [0, 0];
    const tbad = e.text.items.filter((it) => !texts.some((t) => t.str === it.str && near(t.size, it.size, 0.01) && t.color === it.color && t.ops === it.ops
      && (it.rot ? near(t.x, it.x + tOff[0], 0.6) : near(t.x, it.x + tOff[0], 0.05) && near(t.y, it.y + tOff[1], 0.05)) && near(t.w, it.w, 0.3)));
    ok(tbad.length === 0, `${name}: every text run read with its words, size, color, start and width (±0.05 pt)${tbad.length ? ' MISSING ' + tbad.map((x) => x.str).join(' / ') : ''}`);
    if (!e.text.items.some((it) => it.str === 'SMALL STEPS, EVERY DAY')) continue;   // the mini covers stop here
    const title = texts.find((t) => t.str === 'MICRO STUDY HABITS' && t.size === 30);
    ok(title && title.ops === 2, 'the title line drawn as 2 touching showText ops ("MICRO STU" + "DY HABITS") is 1 run');
    const pr = texts.find((t) => t.str === 'Practice on the train ');
    ok(pr && pr.trail > 2 && pr.trail < 4, `"Practice on the train " keeps its trailing space, measured (${pr && pr.trail} pt)`);
    const sk = texts.find((t) => t.str === 'NEW EDITION');
    ok(sk && sk.skew && !texts.filter((t) => t !== sk).some((t) => t.skew), 'the skewed text is marked skew, no other run is');
    const photo = pics.find((p) => p.w === 360), star = pics.find((p) => p.w === 240);
    const cl = (p) => p && p.clip.map((id) => r.clips[id]);
    ok(photo && !photo.rgba && cl(photo).length === 1 && !cl(photo)[0].rect && (cl(photo)[0].d.match(/C/g) || []).length === 4 && near(photo.ppi, 108, 0.5),
      `the photo: opaque, 108 ppi, 1 kept clip of 4 cubics (a circle) ${cl(photo) && cl(photo)[0].box.join(' ')}`);
    ok(star && cl(star).length === 1 && (cl(star)[0].d.match(/L/g) || []).length === 9 && !cl(star)[0].rect, 'the star picture: 1 kept clip, a 10-point star');
    ok(photo && photo.alphaMin === 255 && star && star.alphaMax === 255, 'both pictures came through as pixels');
    const ring = paths.find((p) => p.stroke && near(p.lw, 7.5, 0.01));
    ok(ring && near(ring.lw, 7.5, 0.01) && cl(ring).length === 1 && (cl(ring)[0].d.match(/C/g) || []).length === 4, 'the ring: a 7.5 pt stroke with its own circle as its clip');
    const pet = paths.filter((p) => p.fill === '#F2B705');
    ok(pet.length === 6 && pet.every((p) => p.form === pet[0].form && p.form != null) && pet.every((p) => p.clip.length === 0), `the flower: 6 petals from 1 form XObject (form ${pet[0] && pet[0].form}); its BBox clip never cuts, dropped`);
    const logo = paths.find((p) => p.subs === 3);
    ok(logo && logo.rule === 'eo' && logo.fill === '#FFFFFF' && logo.clip.length === 0, 'the logo: 1 path, 3 subpaths, even-odd, its page-size clip dropped');
    ok(r.parts[0].kind === 'path' && r.parts[0].fill === '#FBF6EE' && near(r.parts[0].box[2] - r.parts[0].box[0], e.page.w - (e.marks ? e.marks.margin.l + e.marks.margin.r : 0), 0.01), 'the flat background is painted first and covers the bleed box');
    const shd = await shadows(r);
    ok(shd.every((p) => p.alphaMax <= 64 && !p.clip.length), `shadow rasters: alpha at most ${Math.max(...shd.map((p) => p.alphaMax))} (25 %), ppi ${shd.map((p) => p.ppi).join(', ')}`);
    if (e.marks) {
      const bb = e.marks.bleedBox, outside = r.parts.filter((p) => p.box[2] <= bb[0] + 0.01 || p.box[0] >= bb[2] - 0.01 || p.box[3] <= bb[1] + 0.01 || p.box[1] >= bb[3] - 0.01);
      ok(outside.length === e.marks.lines && outside.every((p) => p.kind === 'path' && p.stroke && !p.fill && p.mcid == null) && r.stats.artifacts === 1,
        `marks area: margin ${e.marks.margin.l}/${e.marks.margin.r}/${e.marks.margin.t}/${e.marks.margin.b} pt, bleed box ${bb.join(' ')}, ${outside.length} mark lines fully outside it (strokes, no MCID, in 1 Artifact block), color ${[...new Set(outside.map((p) => p.stroke))].join(' ')}`);
    }
    if (name === 'A-spine120.pdf') {
      const sp = texts.find((t) => t.size === 9 && t.str === 'MICRO STUDY HABITS');
      const spineCX = e.fmt ? (9 + 432 + e.fmt.spine / 2) : 0;
      const mid = sp && (sp.box[0] + sp.box[2]) / 2;
      ok(sp && sp.rot === 90 && near(mid, spineCX, 0.6), `the spine text reads top to bottom (rot ${sp && sp.rot}), centered on the spine (${mid && mid.toFixed(2)} vs ${spineCX.toFixed(2)})`);
    }
  }

  /* Refusals and the empty page. */
  const neg = async (name) => { const r = await read(name); out[name] = r; return r; };
  // E21.1 Part 2: more than 1 page is read, not refused: page 1, and pages: N (toJSON leaves pages out when 1).
  // The 2 multi-page reads go first in parts-fit.json. pdf.js numbers its documents (font keys g_d<N>_f<k>): neg-2pages
  // stays read here, as before, and the others after the fit files, so every recorded font key keeps its number.
  const outFit = { 'neg-2pages.pdf': null, 'fit-3pages.pdf': null };
  const page1 = (x) => JSON.stringify({ page: x.page, fonts: x.fonts, parts: x.parts, clips: x.clips, images: x.images }).replace(/g_d\d+_f/g, 'g_d_f');
  const multi = async (name, n) => {
    const x = await read(name); outFit[name] = x;
    ok(x && x.ok && x.pages === n, `${name}: read, pages ${x && x.pages} (${n}), error ${x && x.error}`);
    ok(x && x.ok && page1(x) === page1(out['A.pdf']), `${name}: page 1 is A (page, fonts, parts, clips, pictures equal to A.pdf's read, pdf.js's document number aside)`);
  };
  ok(out['A.pdf'] && out['A.pdf'].ok && !('pages' in out['A.pdf']), `1 page: toJSON has no "pages" (keys ${out['A.pdf'] && Object.keys(out['A.pdf']).join(', ')})`);
  await multi('neg-2pages.pdf', 2);
  let r = await neg('neg-broken.pdf'); ok(r && !r.ok && r.error === 'broken' && !r.locked, 'broken bytes: error "broken"');
  r = await neg('neg-not-pdf.pdf'); ok(r && !r.ok && r.error === 'notPdf', 'not a PDF: error "notPdf"');
  r = await neg('neg-empty.pdf'); ok(r && r.ok && r.parts.length === 0 && r.stats.ops === 0, `an empty page: read, 0 parts (${r && r.stats && r.stats.ops} ops)`);
  r = await page.evaluate(async () => { const b = new Uint8Array(25 * 1024 * 1024 + 1); b.set([37, 80, 68, 70, 45]); return window.__split(b); });
  ok(r && r.error === 'bytes', 'over 25 MB: error "bytes" (before pdf.js)');
  // made-up PDFs over the caps, built here
  const mini = (content) => {
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 891.08 666] /Contents 4 0 R >>`, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
    let s = '%PDF-1.7\n'; const at = [];
    objs.forEach((o, i) => { at.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = s.length;
    s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
    return s;
  };
  const run = (s) => page.evaluate((t) => { const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i) & 255; return window.__split(b); }, s);
  r = await run(mini('0 0 1 1 re f\n'.repeat(2001)));
  ok(r && r.error === 'parts', `2,001 painted parts: error "parts" (${r && r.error})`);
  r = await run(mini('0 0 1 1 re f\n'.repeat(1999)));
  ok(r && r.ok && r.parts.length === 1999, `1,999 parts: read (${r && r.parts && r.parts.length})`);
  r = await run(mini('q Q\n'.repeat(50001)));
  ok(r && r.error === 'ops', `100,002 ops: error "ops" (${r && r.error})`);
  r = await page.evaluate(async () => {
    const W = 12001, px = new Uint8Array(W * 3).fill(128);
    const enc = (s) => new TextEncoder().encode(s);
    const head = `%PDF-1.7\n`;
    const o1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', o2 = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';
    const o3 = '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 891.08 666] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>\nendobj\n';
    const c = 'q 891 0 0 1 0 0 cm /Im0 Do Q', o4 = `4 0 obj\n<< /Length ${c.length} >>\nstream\n${c}\nendstream\nendobj\n`;
    const o5a = `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${px.length} >>\nstream\n`, o5b = '\nendstream\nendobj\n';
    const parts = [enc(head), enc(o1), enc(o2), enc(o3), enc(o4), enc(o5a), px, enc(o5b)];
    const at = []; let n = 0; parts.forEach((p, i) => { if (i >= 1 && i <= 5) at.push(n); n += p.length; });
    const tail = enc(`xref\n0 6\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${n}\n%%EOF\n`);
    const b = new Uint8Array(n + tail.length); let o = 0; for (const p of [...parts, tail]) { b.set(p, o); o += p.length; }
    return window.__split(b);
  });
  ok(r && r.error === 'side', `a picture 12,001 px wide: error "side" (${r && r.error})`);
  r = await page.evaluate(async (n) => window.__split(await window.__file(n), true), 'A.pdf');
  ok(r && r.error === 'cancel', `Cancel (loadingTask.destroy): error "cancel" (${r && r.error})`);
  r = await read('A.pdf');
  const named = (x) => JSON.stringify(x.parts.map((p) => (p.font ? { ...p, font: x.fonts[p.font].ps } : p)));
  ok(r && r.ok && named(r) === named(out['A.pdf']), 'after a Cancel the next read works and gives the same parts (font keys are per document)');
  ok(!(await page.evaluate(() => typeof window.kdpCover.importPdf.read !== 'function' || document.fonts.size > 0 && [...document.fonts].some((f) => /Splittest|Lora-Regular|g_d/.test(f.family)))), 'no font faces added to the page (disableFontFace)');

  // E21 Part 4: text on real widths. The fonts the mapper may pick are loaded first (importMap.fontsNeeded), then each
  // run is measured on the canvas with the editor's own measure (kdpCover.fonts.measure): no imported run breaks into
  // 2 lines, no size goes up, the group pick is the closest of its candidates to the PDF widths, the swap list and the marks (the book's words as fixture A prints them, other case).
  const WORDS = { title: 'Micro Study Habits for Busy Adult Learners', subtitle: 'How to keep up with your course after work, even on low-energy days', pen: 'ADNAN HAROUN' };
  for (const name of ['A.pdf', 'A-spine120.pdf']) {
    const t = await page.evaluate(async ([x, w]) => {
      const C = window.kdpCover, need = C.importMap.fontsNeeded(x);
      await Promise.all(need.map((f) => C.fonts.load(f.family, f.weight)));
      const loaded = need.every((f) => C.fonts.loaded(C.fonts.face(f.family, f.weight)));
      C.textlayout.setMeasure(C.fonts.measure);
      const m = C.importMap.map(x, Object.assign({ fmt: { trim: '6x9', pages: 56, paper: 'white' } }, w), { measure: C.fonts.measure });
      if (!m.ok) return { error: m.error };
      const rows = m.jobs.text.map((j) => {
        const l = m.layers.find((y) => y.id === j.id), p = x.parts[j.part], f = x.fonts[p.font];
        return { str: p.str, pdf: f.full || f.ps, font: l.font, weight: l.weight, match: j.match, size0: j.size0, size: l.size, src: l.src, lines: C.textlayout.lines(l).length };
      });
      // the group pick (STOP 4 point 1): of the candidates, the closest to the PDF widths over the font's runs
      const close = {};
      for (const j of m.jobs.text.filter((j) => j.match === 'group')) {
        const p = x.parts[j.part], l = m.layers.find((y) => y.id === j.id), ws = close[p.font] || (close[p.font] = { pick: l.font, sums: {} });
        for (const f of need.filter((n) => n.weight === l.weight)) {
          const d = Math.abs(C.fonts.measure(f.family, f.weight, p.size * (70 / 72), String(p.str).replace(/ +$/, '')) / (70 / 72) - (p.w - (p.trail || 0)));
          ws.sums[f.family] = (ws.sums[f.family] || 0) + d;
        }
      }
      return { need, loaded, rows, swaps: m.summary.swaps, src: m.summary.src, close: Object.values(close) };
    }, [await read(name), WORDS]);
    if (!t || t.error) { ok(false, `${name}: map (${t && t.error})`); continue; }
    ok(t.loaded && t.need.length >= 2, `${name}: ${t.need.length} candidate faces loaded before measuring (${t.need.map((f) => f.family + ' ' + f.weight).join(', ')})`);
    for (const r of t.rows) {
      ok(r.lines === 1 && r.size <= r.size0, `${name}: "${r.str}" ${r.pdf} → ${r.font} ${r.weight} (${r.match}), ${r.size0} → ${r.size} pt, ${r.lines} line${r.lines === 1 ? '' : 's'}, src ${r.src}`);
    }
    ok(Array.isArray(t.swaps) && t.swaps.length >= 1 && t.swaps.every((x) => /^Splittest Serif Condensed Bold → .+?( \(smaller size to keep the width\))?\.$/.test(x)), `${name}: swap list: ${JSON.stringify(t.swaps)}`);
    ok(JSON.stringify(t.src) === JSON.stringify(['title', 'titlerest', 'subtitle', 'pen']), `${name}: marks ${JSON.stringify(t.src)}`);
    for (const c of t.close) {
      const best = Math.min(...Object.values(c.sums));
      ok(c.sums[c.pick] === best, `${name}: group pick ${c.pick} is the closest to the PDF widths (sum of differences, pt: ${Object.entries(c.sums).map(([f, v]) => f + ' ' + v.toFixed(2)).join(', ')})`);
    }
  }

  // E21.1 Part 1: the 6 one-page "any size" fixtures, read with the builder's counts; recorded in parts-fit.json
  // (parts.json keeps its fixtures byte-equal). Part 2: the 2 multi-page reads above are recorded there first.
  for (const name of ['fit-near-926.pdf', 'fit-near.pdf', 'fit-front.pdf', 'fit-no-bleed.pdf', 'fit-5.5x8.5.pdf', 'fit-8.5x11.pdf']) {
    const e = exp.fixtures[name], r = await read(name);
    outFit[name] = r;
    if (!r || !r.ok) { ok(false, `${name}: read (${r && r.error})`); continue; }
    const texts = r.parts.filter((p) => p.kind === 'text'), pics = r.parts.filter((p) => p.kind === 'image');
    ok(near(r.page.w, e.page.w, 0.01) && near(r.page.h, e.page.h, 0.01) && texts.length === e.text.runs && r.stats.showText === e.text.showText
      && pics.length === e.pictures.total && r.stats.painted === e.paths.painted && r.stats.clipOps === e.clips.made && r.parts.filter((p) => p.kind === 'shade').length === e.shades,
      `${name}: page ${r.page.w} × ${r.page.h} pt, ${texts.length} text runs, ${pics.length} pictures, ${r.stats.painted} painted paths, ${r.stats.clipOps} clips (builder ${e.page.w} × ${e.page.h}, ${e.text.runs}, ${e.pictures.total}, ${e.paths.painted}, ${e.clips.made})`);
    const dx = e.view ? e.view.l : 0;
    const tbad = e.text.items.filter((it) => !texts.some((t) => t.str === it.str && near(t.size, it.size, 0.01) && t.color === it.color && near(t.x, it.x + dx, it.rot ? 0.6 : 0.05) && near(t.w, it.w, 0.3)));
    ok(tbad.length === 0, `${name}: every text run read with its words, size, color, start and width${tbad.length ? ' MISSING ' + tbad.map((x) => x.str).join(' / ') : ''}`);
  }

  await multi('fit-3pages.pdf', 3);
  const raw = await page.evaluate(async () => { const lib = await window.kdpTypstRun.loadPdfjs(); const r = await window.kdpCover.importPdf.read(lib, await window.__file('A.pdf')); return { ok: r.ok, pages: r.pages }; });
  ok(raw.ok && raw.pages === 1, `read() itself gives pages ${raw.pages} for a 1-page PDF (only toJSON leaves it out)`);

  // E21.2 Part 1 (plan §4): the Canva-like word runs, read last (pdf.js font keys carry the document count, so every
  // key recorded above keeps its number); recorded in parts-lines.json. The reader keeps each word as its own run.
  const outLines = {};
  for (const name of ['lines.pdf', 'lines-net.pdf']) {
    const e = exp.fixtures[name], r = await read(name);
    outLines[name] = r;
    if (!r || !r.ok) { ok(false, `${name}: read (${r && r.error})`); continue; }
    const texts = r.parts.filter((p) => p.kind === 'text'), sp = texts.filter((p) => /^\s+$/.test(p.str)), a0 = r.parts.filter((p) => p.alpha === 0);
    ok(near(r.page.w, e.page.w, 0.01) && near(r.page.h, e.page.h, 0.01) && texts.length === e.text.runs && r.stats.showText === e.text.showText
      && r.stats.painted === e.paths.painted && r.stats.mcids === e.mcids,
      `${name}: page ${r.page.w} × ${r.page.h} pt, ${texts.length} text runs from ${r.stats.showText} showText ops, ${r.stats.painted} painted paths, ${r.stats.mcids} MCIDs (builder ${e.text.runs}, ${e.text.showText}, ${e.paths.painted}, ${e.mcids})`);
    ok(sp.length === e.text.spaces && texts.length - sp.length - a0.length === e.text.words, `${name}: ${sp.length} space-only runs, ${texts.length - sp.length - a0.length} word runs (builder ${e.text.spaces}, ${e.text.words}): no run was joined by the reader`);
    ok(a0.length === e.text.hidden && a0.every((p) => p.kind === 'text' && p.str.includes(' ') && !p.hidden), `${name}: ${a0.length} alpha-0 parts, both whole title lines (builder ${e.text.hidden})`);
    // every space run sits between 2 words in the other font (Canva's pattern, find-out §1)
    const zs = texts.filter((p) => p.alpha !== 0);
    const other = sp.every((s) => { const k = zs.indexOf(s), a = zs[k - 1], b = zs[k + 1]; return a && b && a.font === b.font && a.font !== s.font && near(s.x, a.x2, 0.05); });
    ok(other, `${name}: every space run is painted between 2 words of the other font, where the first word ends`);
    const fams = Object.values(r.fonts).map((f) => `${f.type} ${f.ps}`).sort().join(', ');
    ok(fams === 'CIDFontType2 SplittestSerifCondensed-Bold, TrueType Lora-Regular', `${name}: fonts ${fams}`);
    // each builder line: its words read at its size, on its baseline, in order
    const lbad = e.text.lines.filter((l) => {
      const ws = zs.filter((t) => !/^\s+$/.test(t.str) && near(t.size, l.size, 0.01) && near(t.y, l.y, 0.05) && t.x >= l.x - 0.05 && t.x < l.x + 400);
      const words = l.text.split(' ');
      return !words.every((w, k) => ws[k] && ws[k].str === w) || !near(ws[0].x, l.x, 0.05);
    });
    ok(lbad.length === 0, `${name}: ${e.text.lines.length} lines, each read word by word at its place${lbad.length ? ' BAD ' + lbad.map((l) => l.text).join(' / ') : ''}`);
  }

  // parts.json: saved through a download (run-code has no file access)
  const save = async (file, data, note) => {
    const json = JSON.stringify({ note, fixtures: data }, null, 1) + '\n';
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(([t, f]) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = f; document.body.appendChild(a); a.click(); a.remove(); }, [json, file])]);
    await dl.saveAs(`${REPO}/tests/fixtures/split/${file}`);
    ok(true, `${file} recorded (${json.length} bytes)`);
  };
  await save('parts.json', out, 'E21 P2: kdpCover.importPdf.read on the real pdf.js 6.4.299 per fixture (tests/browser/cover/t-split-read.js); pixels as a hash.');
  await save('parts-fit.json', outFit, 'E21.1 P1: the "any size" fixtures, read as parts.json is (tests/browser/cover/t-split-read.js).');
  await save('parts-lines.json', outLines, 'E21.2 P1: the Canva-like word-run fixtures, read last, as parts.json is (tests/browser/cover/t-split-read.js).');
  ok(CV.mockErrors().length === 0, 'no mock errors');
  return log.join('\n');
};
