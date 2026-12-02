// E18.2 Part 1: 08 on both book_formats row shapes (plan docs/reviews/2026-12-01-e18-2-plan.md).
//   live:  as today (0027 + 0035): 7 parts keys, the also_by column, format_json with also_by_valid and candidates.
//          The row carries stale about: true, also_by: true and two ids in the column (as some live rows do).
//   s0038: after 0038: 5 parts keys, no column, no also_by_valid or candidates (format mock __modes.s0038).
// On each: 08 reads about/also_by as false and never saves on open; Intro off then on sends only { parts } with
// the row's own keys (7 echoed with about/also_by as read, or exactly 5), never an also_by field; the About and
// Also by rows still save to book_parts only; the Print build is ready; no console error.
// Run: tests/browser/run.sh format t-e18-2-shapes.js
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  const part = (k) => st.parts.find((p) => p.kind === k);
  const fmtWrites = () => st.writes.filter((w) => w.table === 'book_formats' && w.body);
  const partWrites = () => st.writes.filter((w) => w.table === 'book_parts');
  const J = JSON.stringify;
  const cerr = [];
  // A failed network load is reported by the request (URL); every other console error fails the check.
  page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) cerr.push(m.text()); });
  const failed = [];
  page.on('requestfailed', (r) => failed.push(r.url().replace(/\?.*$/, '')));
  const bodies = [];
  const ids = [st.candidates[0].id, st.candidates[1].id];

  for (const shape of ['live', 's0038']) {
    globalThis.__modes = shape === 's0038' ? { s0038: true } : {};
    st.writes.length = 0;
    st.format = st.DEFAULTS();
    if (shape === 'live') Object.assign(st.format, { parts: { ...st.format.parts, about: true, also_by: true }, also_by: ids.slice() });
    st.parts.forEach((p) => { p.enabled = false; });
    st.alsoBy = [];
    const keys = shape === 'live' ? 7 : 5;
    ok(Object.keys(st.format.parts).length === keys && (shape === 'live') === ('also_by' in st.format), `${shape}: the row has ${keys} parts keys${shape === 'live' ? ' and the also_by column' : ', no column'}`);

    await page.setViewportSize({ width: 1440, height: 1000 });
    await FM.open(page);
    await page.waitForSelector('[data-fmt-bp-row="about_author"]', { timeout: 10000 });
    await page.waitForFunction(() => window.kdpBookSteps[8]._debug().build.state === 'ready', null, { timeout: 30000 });
    const d = await page.evaluate(() => {
      const x = window.kdpBookSteps[8]._debug();
      return { parts: x.settings.parts, col: 'also_by' in x.settings, fj: Object.keys(x.fmt), bookParts: Array.isArray(x.model.bookParts) };
    });
    const old = d.fj.includes('also_by_valid') && d.fj.includes('candidates');
    ok(shape === 'live' ? old : !d.fj.includes('also_by_valid') && !d.fj.includes('candidates'), `${shape}: format_json ${shape === 'live' ? 'has' : 'has no'} also_by_valid and candidates (${d.fj.join(',')})`);
    ok(!('about' in d.parts) && !('also_by' in d.parts) && !d.col, `${shape}: 08 settings have no about or also_by key (E18.4), no also_by setting (${J(d.parts)})`);
    ok(d.bookParts, `${shape}: the model reads book_parts`);
    ok(fmtWrites().length === 0, `${shape}: opening 08 saves nothing`);

    /* Intro off, then on. */
    const want = (intro) => (shape === 'live'
      ? { title: true, copyright: true, contents: true, intro, conclusion: true, about: true, also_by: true }
      : { title: true, copyright: true, contents: true, intro, conclusion: true });
    for (const intro of [false, true]) {
      const n = fmtWrites().length;
      await page.click('label.fmt-row:has([data-fmt-part="intro"])');
      await FM.saved(page);
      const w = fmtWrites().slice(n);
      const b = w.length ? w[w.length - 1].body : null;
      bodies.push([shape, `Intro ${intro ? 'on' : 'off'}`, b]);
      ok(w.length === 1 && J(Object.keys(b)) === '["parts"]' && !('also_by' in b), `${shape} Intro ${intro ? 'on' : 'off'}: one PATCH, only parts, no also_by field (${J(w.map((x) => x.body))})`);
      ok(b && J(b.parts) === J(want(intro)), `${shape} Intro ${intro ? 'on' : 'off'}: parts = the row's ${keys} keys, ${shape === 'live' ? 'about and also_by echoed as read' : 'exactly the 5'} (${b && J(b.parts)})`);
      ok(J(st.format.parts) === J(want(intro)) && await page.evaluate(() => window.kdpBookSteps[8].saveState()) === 'saved', `${shape} Intro ${intro ? 'on' : 'off'}: the mock check took it, the save line is saved`);
    }
    if (shape === 'live') ok(J(st.format.also_by) === J(ids), 'live: the old also_by column is never written');

    /* About and Also by: the 08 rows save to book_parts, never to book_formats. */
    const pw = partWrites().length, fw = fmtWrites().length;
    for (const k of ['about_author', 'also_by']) {
      await page.click(`[data-fmt-bp-row="${k}"] .fmt-bp-name`);
      await page.waitForFunction((kk) => document.querySelector(`[data-fmt-bp="${kk}"]`).checked, k, { timeout: 5000 });
      await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return !Object.keys(x.bpSave).some((q) => x.bpSave[q].state === 'saving'); }, null, { timeout: 8000 });
    }
    const on = partWrites().slice(pw);
    ok(part('about_author').enabled && part('also_by').enabled && on.length === 2 && on.every((w) => J(w.body) === '{"enabled":true}') && fmtWrites().length === fw,
      `${shape}: About and Also by on save to book_parts only (${J(on.map((w) => w.body))}, book_formats writes ${fmtWrites().length - fw})`);
    for (const k of ['about_author', 'also_by']) {
      await page.click(`[data-fmt-bp-row="${k}"] .fmt-bp-name`);
      await page.waitForFunction((kk) => !document.querySelector(`[data-fmt-bp="${kk}"]`).checked, k, { timeout: 5000 });
      await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return !Object.keys(x.bpSave).some((q) => x.bpSave[q].state === 'saving'); }, null, { timeout: 8000 });
    }
    ok(!part('about_author').enabled && !part('also_by').enabled && partWrites().length === pw + 4 && fmtWrites().length === fw, `${shape}: and back off (restored), still no book_formats write`);
    ok(cerr.length === 0, `${shape}: no console error${cerr.length ? ` (${cerr.join(' | ')})` : ''}`);
  }
  // Only third-party or cached files may fail to load in the mocked browser; never the app or Supabase.
  const own = failed.filter((u) => /127\.0\.0\.1:5500|supabase\.co/.test(u));
  ok(own.length === 0, `no app or Supabase request failed (${own.join(' | ') || 'none'}; others: ${[...new Set(failed)].join(' | ') || 'none'})`);
  for (const [shape, what, b] of bodies) log.push(`BODY ${shape} ${what}: ${J(b)}`);
  return log.join('\n');
};
