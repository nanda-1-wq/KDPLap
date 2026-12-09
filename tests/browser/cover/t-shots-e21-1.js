// E21.1 STOP 2 compare shots (design 93d): the Split cover panel at 1287 × 728: 1 idle (the new hint), 2 size differs
// (fit-near), 3 front cover only (fit-front), 4 no bleed (fit-no-bleed), 5 several pages (fit-3pages), 6 two notes
// together (fit-no-bleed with pages 3 given to the mapper: no fixture is both); at 900 × 728 states 2 and 6. States 2-6
// ticked, as 93d draws them. The mock book is 6x9/54: the fixtures were made for 56 pages, so an exact one (state 5)
// also has the 93b spine note. Each shot checks that the step is one screen high. Files go to docs/reviews/e21-1-stop2/.
// Never in a sweep: it writes images.
globalThis.__withFonts = true;
const test = async page => {
  const { log, ok } = CV.log();
  const OUT = SHOTS.replace(/tests\/browser\/shots\/cover$/, 'docs/reviews/e21-1-stop2');
  const E = (f, a) => page.evaluate(f, a);
  const settle = () => page.waitForFunction(() => { const S = window.kdpBookSteps[9]._debug().split; return S.st !== 'reading' && S.st !== 'making'; }, null, { timeout: 40000 });
  // every file is given as "cover.pdf", as 93d names it
  const give = (n) => E(async (n) => {
    const f = new File([await (await fetch(`/tests/fixtures/split/${n}`, { cache: 'no-store' })).arrayBuffer()], 'cover.pdf', { type: 'application/pdf' });
    const dt = new DataTransfer(); dt.items.add(f);
    const i = document.querySelector('[data-split-file]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
  }, n);
  let W = 1287; const H = 728;
  const shot = async (name) => {
    await E(() => document.fonts.ready);
    await E(() => document.activeElement && document.activeElement.blur());
    await page.waitForTimeout(500);
    const one = await E(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, ih: innerHeight, iw: innerWidth }));
    ok(one.h === H && one.w <= W, `${name}: one screen high (${one.w} × ${one.h} in ${one.iw} × ${one.ih})`);
    await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 30000 });
    log.push(`SHOT ${OUT}/${name}.png`);
  };
  const open = async () => {
    globalThis.__modes = {};
    await CV.open(page, { design: 'band' });
    await page.click('[data-tool="split"]');
    await page.waitForSelector('[data-split-choose]');
  };
  const pages3 = (on) => E((on) => {
    const C = window.kdpCover;
    if (on) { const real = C.importPdf.read; window.__realRead = real; C.importPdf.read = async (...a) => { const r = await real(...a); return r && r.ok ? Object.assign(r, { pages: 3 }) : r; }; }
    else if (window.__realRead) C.importPdf.read = window.__realRead;
  }, on);
  /** A summary state, ticked; the panel scrolled to show the file line and the notes (the top of the panel when they fit). */
  const state = async (name, file, many) => {
    await open();
    if (many) await pages3(true);
    await give(file); await settle();
    if (many) await pages3(false);
    await page.click('[data-split-rights]');
    const v = await E(() => {
      const p = document.querySelector('[data-panel]'), f = p.querySelector('.cv-sp-file'), t = p.querySelector('[data-split-import]');
      const pr = p.getBoundingClientRect();
      p.scrollTop = Math.max(0, Math.min(f.getBoundingClientRect().top - pr.top + p.scrollTop - 8, t.getBoundingClientRect().bottom - pr.top + p.scrollTop - p.clientHeight + 8));
      return { file: p.querySelector('.cv-sp-file .cv-sp-small').textContent, notes: [...p.querySelectorAll('[data-split-warn]')].map((b) => b.textContent.trim()), scroll: p.scrollTop };
    });
    log.push(`INFO ${name}: file "${v.file}"; notes ${v.notes.map((t) => '"' + t + '"').join(', ')}; panel scrollTop ${v.scroll}`);
    await shot(name);
  };

  for (const [w, tag] of [[1287, '1287'], [900, '900']]) {
    W = w;
    await page.setViewportSize({ width: W, height: H });
    if (tag === '1287') {
      await open();
      await shot(`93d-1-idle-${tag}`);
    }
    await state(`93d-2-size-${tag}`, 'fit-near.pdf');
    if (tag === '1287') {
      await state(`93d-3-front-${tag}`, 'fit-front.pdf');
      await state(`93d-4-no-bleed-${tag}`, 'fit-no-bleed.pdf');
      await state(`93d-5-pages-${tag}`, 'fit-3pages.pdf');
    }
    await state(`93d-6-two-notes-${tag}`, 'fit-no-bleed.pdf', true);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  ok(CV.mockErrors().length === 0, `no mock errors${CV.mockErrors().length ? ': ' + CV.mockErrors().join(' | ') : ''}`);
  return log.join('\n');
};
