// PRODUCE gate 2 G2 Part 5b (I2): the Split cover bake of a soft-mask part, with the mock, the real pdf.js and
// the real fonts. Fixture tests/fixtures/split/smask.pdf (tools/make-split-fixtures.mjs): a plain gold rect on the
// back and a navy rect on the front painted through an ExtGState luminosity soft mask (white left to black right).
// The reader marks the faded rect smask, the mapper bakes it, Import draws it (split-panel.js bakeOf: only its own
// paint ops, on clear pixels). Proof: the baked part is not blank, and its alpha falls from left to right (the fade).
const test = async page => {
  const { log, ok } = CV.log();
  const E = (f, a) => page.evaluate(f, a);
  const D = () => E(() => { const S = window.kdpBookSteps[9]._debug().split; return { st: S.st, err: S.err }; });
  const settle = () => page.waitForFunction(() => { const S = window.kdpBookSteps[9]._debug().split; return S.st !== 'reading' && S.st !== 'making'; }, null, { timeout: 40000 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await CV.open(page, { design: 'empty' });

  /* ── The reader and the mapper on the fixture ── */
  const rm = await E(async () => {
    const lib = await window.kdpTypstRun.loadPdfjs(), K = window.kdpCover, Ed = window.kdpBookSteps[9]._debug();
    const r = await K.importPdf.read(lib, new Uint8Array(await (await fetch('/tests/fixtures/split/smask.pdf', { cache: 'no-store' })).arrayBuffer()));
    if (!r.ok) return { err: r.error };
    const m = K.importMap.map(r, { fmt: Ed.cover.fmt, ...Ed.layoutBook() }, { firstId: 1, measure: K.fonts.measure });
    const R = (b) => b.map((v) => Math.round(v));
    return { parts: r.parts.map((p) => ({ kind: p.kind, fill: p.fill, smask: p.smask, group: p.group, box: R(p.box) })), n: m.layers.length,
      baked: m.summary.baked, bake: m.jobs.bake.map((j) => ({ parts: j.parts, box: R(j.box) })), warn: m.warn.map((w) => w.code) };
  });
  ok(!rm.err, `the reader reads smask.pdf${rm.err ? ' (error ' + rm.err + ')' : ''}`);
  log.push(`INFO read parts: ${JSON.stringify(rm.parts)}`);
  log.push(`INFO map: ${rm.n} layers, baked ${rm.baked}, bake jobs ${JSON.stringify(rm.bake)}, warn ${rm.warn.join(', ') || 'none'}`);
  const sm = (rm.parts || []).map((p, i) => ({ ...p, i })).filter((p) => p.smask);
  ok(sm.length === 1 && sm[0].kind === 'path' && sm[0].fill === '#1B2A4A', `the reader marks one part smask: the navy rect (${JSON.stringify(sm)})`);
  ok((rm.parts || []).some((p) => !p.smask && p.kind === 'path' && p.fill === '#F2B705'), 'the gold rect is a plain part (no soft mask)');
  const job = sm.length ? (rm.bake || []).find((j) => j.parts.includes(sm[0].i)) : null;
  ok(!!job && job.parts.length === 1, `the mapper bakes the soft-mask part alone (job ${JSON.stringify(job)})`);

  /* ── Import through the panel: the baked part drawn and stored ── */
  await page.click('[data-tool="split"]');
  await E(async () => {
    const f = new File([await (await fetch('/tests/fixtures/split/smask.pdf', { cache: 'no-store' })).arrayBuffer()], 'smask.pdf', { type: 'application/pdf' });
    const dt = new DataTransfer(); dt.items.add(f);
    const i = document.querySelector('[data-split-file]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle();
  const s1 = await D();
  ok(s1.st === 'summary' && !s1.err, `the summary, no error (st ${s1.st}${s1.err ? ', ' + s1.err : ''})`);
  await page.click('[data-split-rights]');
  await page.click('[data-split-import]');
  await settle();
  const s2 = await D(), n2 = await E(() => window.kdpBookSteps[9]._debug().cover.layers.length);
  ok(s2.st === 'done' && n2 === rm.n, `Import done: ${n2} layers (map ${rm.n}), st ${s2.st}${s2.err ? ', ' + s2.err : ''}`);

  /* ── The bake: painted pixels and the fade (alpha along the middle row) ── */
  const bk = await E(() => {
    const Ed = window.kdpBookSteps[9]._debug();
    return Ed.cover.layers.filter((l) => l.type === 'image' && / part \d+$/.test(l.name)).map((l) => {
      const s = Ed.pics.get(l.asset).src, c = document.createElement('canvas');
      c.width = s.width; c.height = s.height;
      const g = c.getContext('2d'); g.drawImage(s, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let painted = 0, clear = 0;
      for (let i = 3; i < d.length; i += 4) { if (d[i] > 0) painted++; else clear++; }
      const y = Math.floor(c.height / 2), a = (fx) => d[(y * c.width + Math.min(c.width - 1, Math.floor(fx * c.width))) * 4 + 3];
      return { name: l.name, w: c.width, h: c.height, painted, clear, alpha: [0.05, 0.25, 0.5, 0.75, 0.95].map(a) };
    });
  });
  log.push(`MEASURE baked: ${bk.map((b) => `${b.name} ${b.w} × ${b.h} px, ${b.painted} painted, ${b.clear} clear, alpha at 5/25/50/75/95 % of the middle row ${b.alpha.join('/')}`).join('; ')}`);
  ok(bk.length === rm.baked && bk.length >= 1, `${bk.length} baked layer(s) (map summary ${rm.baked})`);
  const b0 = bk[0];
  ok(!!b0 && b0.painted > 0, `I2: the soft-mask bake is not blank (${b0 ? b0.painted : 0} painted pixels)`);
  ok(!!b0 && b0.alpha[0] > b0.alpha[2] && b0.alpha[2] > b0.alpha[4], `I2: the fade is drawn, alpha falls left to right (${b0 ? b0.alpha.join('/') : '-'})`);

  ok(CV.mockErrors().length === 0, `no mock errors${CV.mockErrors().length ? ': ' + CV.mockErrors().join(' | ') : ''}`);
  return log.join('\n');
};
