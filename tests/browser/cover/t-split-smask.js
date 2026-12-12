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

  /* ── Part 9c (security review L1): 3 pictures of 8,000 × 8,000 (192 million pixels) in the mask, or on the page ── */
  const big = async (masked) => {
    await CV.open(page, { design: 'empty' });
    await page.click('[data-tool="split"]');
    const kb = await E(async (masked) => {
      const enc = (s) => new TextEncoder().encode(s);
      const zip = async (v) => { const px = new Uint8Array(64e6).fill(v); return new Uint8Array(await new Response(new Blob([px]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); };
      const draw = 'q 200 0 0 200 100 100 cm /A Do Q q 200 0 0 200 300 100 cm /B Do Q q 200 0 0 200 100 300 cm /C Do Q';
      const pics = '/XObject << /A 6 0 R /B 7 0 R /C 8 0 R >>', box = '[0 0 882.126 666]';
      const content = masked ? 'q /G gs 0 0 1 rg 100 100 300 300 re f Q' : draw;
      const objs = [['<< /Type /Catalog /Pages 2 0 R >>'], ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
        [`<< /Type /Page /Parent 2 0 R /MediaBox ${box} /Resources << ${pics} /ExtGState << /G << /Type /ExtGState /SMask << /Type /Mask /S /Luminosity /G 5 0 R >> >> >> >> /Contents 4 0 R >>`],
        [`<< /Length ${content.length} >>`, enc(content)],
        [`<< /Type /XObject /Subtype /Form /BBox ${box} /Group << /S /Transparency /CS /DeviceGray >> /Resources << ${pics} >> /Length ${draw.length} >>`, enc(draw)]];
      for (const v of [200, 150, 100]) { const z = await zip(v); objs.push([`<< /Type /XObject /Subtype /Image /Width 8000 /Height 8000 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${z.length} >>`, z]); }
      const out = [], at = []; let n = 0;
      const put = (b) => { out.push(b); n += b.length; };
      put(enc('%PDF-1.7\n'));
      objs.forEach(([d, b], i) => { at.push(n); put(enc(`${i + 1} 0 obj\n${d}\n`)); if (b) { put(enc('stream\n')); put(b); put(enc('\nendstream\n')); } put(enc('endobj\n')); });
      put(enc(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${n}\n%%EOF\n`));
      const dt = new DataTransfer(); dt.items.add(new File(out, 'big.pdf', { type: 'application/pdf' }));
      const i = document.querySelector('[data-split-file]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
      return Math.round(n / 1000);
    }, masked);
    await settle();
    return { ...(await D()), kb, text: await E(() => document.querySelector('[data-panel]').textContent), layers: await E(() => window.kdpBookSteps[9]._debug().cover.layers.length) };
  };
  const WORDS = 'This picture is over 12,000 px on one side. Save it smaller and try again.';
  const plain = await big(false), inMask = await big(true);
  ok(plain.st === 'error' && plain.err === WORDS, `L1: 192 million picture pixels on the page are refused (${plain.kb} KB, st ${plain.st}, "${plain.err}")`);
  ok(inMask.st === 'error' && inMask.err === WORDS && inMask.text.includes(WORDS) && inMask.layers === 0, `L1: the same pictures in a soft mask are refused with the same words (${inMask.kb} KB, st ${inMask.st}, "${inMask.err}", ${inMask.layers} layers)`);

  ok(CV.mockErrors().length === 0, `no mock errors${CV.mockErrors().length ? ': ' + CV.mockErrors().join(' | ') : ''}`);
  return log.join('\n');
};
