// E21.2 STOP 2 compare shots (design 93e): the Split cover panel, ticked, at 1287 × 728 and at 900 × 728:
// state 1, words joined into lines and hidden parts removed (lines.pdf: the green hidden line), and state 2, the
// safety net (lines-net.pdf: the amber net note, last, above the rights tick). Every file is given as
// "sudoku-cover.pdf", as 93e names it. The mock book is 6x9/54 and the fixtures are 8.5x11, so both states also show
// the 93d size note (93e draws an exact cover). Each shot checks that the step is one screen high.
// Files go to docs/reviews/e21-2-stop2/. Never in a sweep: it writes images.
globalThis.__withFonts = true;
const test = async page => {
  const { log, ok } = CV.log();
  const OUT = SHOTS.replace(/tests\/browser\/shots\/cover$/, 'docs/reviews/e21-2-stop2');
  const E = (f, a) => page.evaluate(f, a);
  const settle = () => page.waitForFunction(() => { const S = window.kdpBookSteps[9]._debug().split; return S.st !== 'reading' && S.st !== 'making'; }, null, { timeout: 40000 });
  const give = (n) => E(async (n) => {
    const f = new File([await (await fetch(`/tests/fixtures/split/${n}`, { cache: 'no-store' })).arrayBuffer()], 'sudoku-cover.pdf', { type: 'application/pdf' });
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
  /** A summary state, ticked; the panel scrolled to show the file line, the summary and the notes (as 93e draws them). */
  const state = async (name, file) => {
    globalThis.__modes = {};
    await CV.open(page, { design: 'band' });
    await page.click('[data-tool="split"]');
    await page.waitForSelector('[data-split-choose]');
    await give(file); await settle();
    await page.click('[data-split-rights]');
    const v = await E(() => {
      const p = document.querySelector('[data-panel]'), f = p.querySelector('.cv-sp-file'), t = p.querySelector('[data-split-import]');
      const pr = p.getBoundingClientRect();
      p.scrollTop = Math.max(0, Math.min(f.getBoundingClientRect().top - pr.top + p.scrollTop - 8, t.getBoundingClientRect().bottom - pr.top + p.scrollTop - p.clientHeight + 8));
      return { file: p.querySelector('.cv-sp-file .cv-sp-small').textContent, lines: [...p.querySelectorAll('[data-split-sum] .cv-sp-ln')].map((l) => l.textContent.trim()),
        notes: [...p.querySelectorAll('[data-split-warn]')].map((b) => b.textContent.trim()), scroll: p.scrollTop };
    });
    log.push(`INFO ${name}: file "${v.file}"; lines ${v.lines.map((t) => '"' + t + '"').join(', ')}; notes ${v.notes.map((t) => '"' + t + '"').join(', ')}; panel scrollTop ${v.scroll}`);
    ok(v.lines.some((t) => /hidden parts? removed\.$/.test(t)), `${name}: the hidden line is shown`);
    if (/net/.test(name)) ok(/^We joined \d+ small parts into 1 picture to stay under 200 layers\.$/.test(v.notes[v.notes.length - 1] || ''), `${name}: the net note is last`);
    await shot(name);
  };

  for (const [w, tag] of [[1287, '1287'], [900, '900']]) {
    W = w;
    await page.setViewportSize({ width: W, height: H });
    await state(`93e-1-lines-${tag}`, 'lines.pdf');
    await state(`93e-2-net-${tag}`, 'lines-net.pdf');
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  ok(CV.mockErrors().length === 0, `no mock errors${CV.mockErrors().length ? ': ' + CV.mockErrors().join(' | ') : ''}`);
  return log.join('\n');
};
