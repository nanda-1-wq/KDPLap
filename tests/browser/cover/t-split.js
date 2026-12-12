// E21 Part 5: the Split cover tool (js/cover/split-panel.js) with the mock, the real pdf.js 6.4.299 and the real fonts.
// The 7th tool and its panel (designs 93, 93b, 93c): idle words and hints, Choose a PDF (.pdf) and drop, Reading +
// Cancel (the loading task destroyed), errors 3, 7, 8 and the reused 09 sentences (25 MB, pdf.js down, fonts down, the
// caps), the summary (counts, shadows, baked, marks, swaps, the amber spine line), the rights tick, the confirm (N =
// all layers), pictures and baked parts drawn and uploaded through kdp.uploadCoverAsset only (source pdf, rights
// ticked), error 11 + Try again (saved pictures reused), one Undo (layers, bg, layout key), the Layers names, the
// singular forms, keyboard and focus, a11y, and one screen at 1287 × 728 (7 tools without scroll). Nothing is saved
// on any error. E21.1 Part 2 (design 93d): errors 4, 5 and 6 are gone; every size is fitted: the new hint, the file
// line, every amber note with its words and in its order (2 notes together), escaped, Import and one Undo.
// E21.2 Part 2 (design 93e): the green hidden line (after the shadows line) and the amber net note (last, above the
// rights tick), singular and plural, escaped; Import and one Undo for lines.pdf and lines-net.pdf.
const test = async page => {
  const { log, ok } = CV.log();
  const st = globalThis.__store;
  const E = (f, a) => page.evaluate(f, a);
  const D = () => E(() => { const S = window.kdpBookSteps[9]._debug().split; return { st: S.st, err: S.err, rights: S.rights, ask: S.ask }; });
  const panel = () => CV.txt(page, '[data-panel]');
  const settle = () => page.waitForFunction(() => { const S = window.kdpBookSteps[9]._debug().split; return S.st !== 'reading' && S.st !== 'making'; }, null, { timeout: 40000 });
  const writes = () => st.writes.filter((w) => w.table === 'cover_designs' || w.table === 'cover_assets' || w.table === 'cover_design_history').length;
  const cover = () => E(() => { const c = window.kdpBookSteps[9]._debug().cover; return JSON.stringify({ layers: c.layers, bg: c.bg, layout: c.layout }); });
  const focusK = () => E(() => { const a = document.activeElement; return a ? a.getAttribute('data-k') || a.tagName : null; });
  /** A fixture (or bytes made in the page) given through the file input (Choose a PDF) or dropped on the drop area. */
  const give = (name, how, big) => E(async ([n, how, big]) => {
    let f;
    if (big) { const b = new Uint8Array(big); b.set([37, 80, 68, 70, 45]); f = new File([b], n, { type: 'application/pdf' }); }
    else f = new File([await (await fetch(`/tests/fixtures/split/${n}`, { cache: 'no-store' })).arrayBuffer()], n, { type: n.endsWith('.pdf') ? 'application/pdf' : 'image/png' });
    const dt = new DataTransfer(); dt.items.add(f);
    if (how === 'drop') {
      const z = document.querySelector('[data-split-drop]');
      const over = new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true });
      z.dispatchEvent(over);
      window.__overPrevented = over.defaultPrevented;
      const drop = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
      z.dispatchEvent(drop);
      window.__dropPrevented = drop.defaultPrevented;
    } else {
      const i = document.querySelector('[data-split-file]');
      i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, [name, how || 'input', big || 0]);
  const run = async (name, how) => { await give(name, how); await settle(); };
  // every upload goes through kdp.uploadCoverAsset: count its calls (and optionally fail one)
  const spyUploads = () => E(() => {
    if (window.__upSpy) return;
    const real = window.kdp.uploadCoverAsset.bind(window.kdp);
    window.__up = { calls: [], failAt: 0 };
    window.kdp.uploadCoverAsset = async (a) => {
      window.__up.calls.push({ source: a.source, rightsTicked: a.rightsTicked, mime: a.mime, w: a.width, h: a.height, transparent: a.transparent, name: a.name, origin: a.originBookId });
      if (window.__up.failAt && window.__up.calls.length === window.__up.failAt) return { data: null, error: new Error('mock: failed upload') };
      if (window.__up.holdAt && window.__up.calls.length === window.__up.holdAt) await new Promise((r) => { window.__up.release = r; });   // Part 8b: held until released
      return real(a);
    };
    window.__upSpy = true;
  });

  /* ── One screen at 1287 × 728, the 7th tool (F5) ── */
  await page.setViewportSize({ width: 1287, height: 728 });
  await CV.open(page, { design: 'band' });
  const tools = await E(() => {
    const nav = document.querySelector('[data-tools]'), bs = [...nav.querySelectorAll('[data-tool]')], nr = nav.getBoundingClientRect();
    const last = bs[bs.length - 1].getBoundingClientRect();
    return { keys: bs.map((b) => b.dataset.tool), labels: bs.map((b) => b.innerText.trim()), navH: nr.height, navBottom: nr.bottom, lastBottom: last.bottom, scrollH: nav.scrollHeight, clientH: nav.clientHeight,
      svg: !!bs[6].querySelector('svg[aria-hidden="true"]'), h: last.height, w: last.width };
  });
  ok(tools.keys.join() === 'layouts,book,text,images,shapes,layers,split' && tools.labels[6] === 'Split cover', `7 tools, the 7th "Split cover" under Layers (${tools.labels.join(' | ')})`);
  ok(tools.svg && tools.h >= 44 && tools.w >= 44, `the tool has its icon (aria-hidden) and is ${tools.w} × ${tools.h} px (44 px at least)`);
  ok(tools.lastBottom <= tools.navBottom && tools.scrollH <= tools.clientH, `1287 × 728: the 7 tools fit the column without scroll (last tool bottom ${tools.lastBottom.toFixed(1)} px, column bottom ${tools.navBottom.toFixed(1)} px, ${tools.navH.toFixed(0)} px high)`);
  log.push(`MEASURE tools column ${tools.navH.toFixed(1)} px high; 7th tool bottom ${tools.lastBottom.toFixed(1)} px; column bottom ${tools.navBottom.toFixed(1)} px; free ${(tools.navBottom - tools.lastBottom).toFixed(1)} px`);

  // pdf.js down (before it ever loads in this page): the reused 09 sentence, nothing saved
  await page.click('[data-tool="split"]');
  const idle = await panel();
  const wantIdle = 'SPLIT COVER Bring in a cover you made in Canva or another tool. Each part becomes its own layer: text, pictures and shapes. Drop your cover PDF here Choose a PDF Best: one page with bleed. In Canva: Download, PDF Print, tick Crop marks and bleed. Other sizes are fitted to your cover. Your book: 6 × 9 in, 54 pages, white paper. Runs on your computer. Not counted in your usage.';
  ok(idle === wantIdle, `idle panel words (design 93, hint 93d): "${idle}"`);
  const a11y = await E(() => {
    const p = document.querySelector('[data-panel]'), t = document.querySelector('[data-tool="split"]'), i = document.querySelector('[data-split-file]');
    const ch = document.querySelector('[data-split-choose]');
    return { label: p.getAttribute('aria-label'), pressed: t.getAttribute('aria-pressed'), accept: i && i.getAttribute('accept'), hiddenInput: i && (i.hidden || getComputedStyle(i).display === 'none'), inTab: i ? i.tabIndex : null,
      chooseH: ch.getBoundingClientRect().height, chooseW: ch.getBoundingClientRect().width, panelW: p.getBoundingClientRect().width };
  });
  ok(a11y.label === 'Split cover' && a11y.pressed === 'true', 'the panel is named "Split cover"; the tool is pressed');
  ok(a11y.accept === '.pdf,application/pdf' && a11y.hiddenInput && a11y.inTab === -1, 'the file input takes .pdf only and is hidden (Choose a PDF is the keyboard path)');
  ok(a11y.chooseH >= 44 && a11y.chooseW > 150, `Choose a PDF: full width, ${a11y.chooseH} px high`);
  const one0 = await E(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth }));
  ok(one0.h <= 728 && one0.w <= 1287, `idle: no page scroll (${one0.w} × ${one0.h})`);

  await spyUploads();
  const w0 = writes(), c0 = await cover();
  globalThis.__modes.pdfDown = true;
  await run('A.pdf');
  ok((await D()).err === 'The PDF reader did not load. Check your connection, then try again.', `pdf.js down: "${(await D()).err}" (09's sentence, image-prep pdfEngine)`);
  globalThis.__modes.pdfDown = false;
  // fonts down (the read works, the faces do not load)
  globalThis.__modes.fontsDown = true;
  await run('A.pdf');
  ok((await D()).err === 'We couldn’t load the fonts of your cover. Check your connection, then try again.', `fonts down: "${(await D()).err}" (09's sentence, the editor's font load)`);
  globalThis.__modes.fontsDown = false;

  /* ── Errors 3, 7, 8 and the reused sentences: the red box, the drop area again, nothing saved ──
     (E21.1 Part 2: errors 4 pages, 5 trim and 6 bleed are gone; those files are fitted, with notes, below) */
  const errs = [
    ['neg-not-pdf.pdf', 'Choose a PDF file.'],
    ['neg-broken.pdf', 'We couldn’t read this PDF. Download it again from your tool.'],
    ['neg-empty.pdf', 'We found nothing to import in this PDF.']
  ];
  for (const [i, [name, want]] of errs.entries()) {
    await run(name, i % 2 ? 'drop' : 'input');
    const s = await D();
    const box = await E(() => { const b = document.querySelector('[data-panel] [data-split-err]'); return b ? { role: b.getAttribute('role'), svg: !!b.querySelector('svg'), cls: b.className, drop: !!document.querySelector('[data-panel] [data-split-drop]'), file: !!document.querySelector('[data-panel] [data-split-file]') } : null; });
    ok(s.st === 'error' && s.err === want && box && box.role === 'alert' && box.svg && /is-err/.test(box.cls) && box.drop && box.file, `${name} (${i % 2 ? 'dropped' : 'chosen'}): "${s.err}" in a red box with its icon (role alert), then the drop area`);
  }
  ok(await E(() => window.__overPrevented === true && window.__dropPrevented === true), 'a drop on the drop area is taken (the browser does not open the PDF)');
  const neg = await E(() => { const p = document.querySelector('[data-panel]'); const z = p.querySelector('[data-split-err]'); return z ? z.textContent : ''; });
  log.push(`INFO last error box: ${neg}`);
  // over 25 MB: 09's sentence, before reading
  await give('big.pdf', 'input', 25 * 1024 * 1024 + 1); await settle();
  ok((await D()).err === 'This PDF is over 25 MB.', `over 25 MB: "${(await D()).err}" (09's sentence, image-prep pdfBytes)`);
  // the caps words (no fixture makes 201 layers here: the panel's words for the mapper's caps error)
  const capW = await E(() => { const W = window.kdpCover.splitPanel.errorText; return [W({ error: 'caps', reason: 'layers', n: 201 }), W({ error: 'caps', reason: 'bytes' }), W({ error: 'parts' }), W({ error: 'ops' }), W({ error: 'side' }), W({ error: 'broken', locked: true }), W({ error: 'bytes' })]; });
  ok(capW[0] === 'The cover is full: it holds 200 layers at most. Delete a layer, then add again.' && capW[1] === 'The cover is full: its layers hold 512 KB of drawing at most. Delete a layer, then add again.', `caps: 09's two "cover is full" sentences (${capW[0]} / ${capW[1]})`);
  ok(capW[2] === capW[0] && capW[3] === capW[0], 'the reader caps (2,000 parts, 100,000 ops) say the layers cap sentence');
  ok(capW[4] === 'This picture is over 12,000 px on one side. Save it smaller and try again.' && capW[5] === 'We couldn’t read this PDF. Download it again from your tool.' && capW[6] === 'This PDF is over 25 MB.', 'a 12,000 px side, a locked PDF and 25 MB: 09\'s sentences and error 7');
  const gone = await E(() => { const W = window.kdpCover.splitPanel.errorText; return [W({ error: 'pages', pages: 2 }), W({ error: 'trim', pdf: '5.5 × 8.5', book: '6 × 9' }), W({ error: 'bleed' })]; });
  ok(gone.every((t) => t === 'We couldn’t read this PDF. Download it again from your tool.'), `E21.1: the old words for pages, trim and bleed are gone (${gone.join(' / ')})`);
  ok(writes() === w0 && st.uploads.length === 0 && (await E(() => window.__up.calls.length)) === 0 && (await cover()) === c0, 'no error saved anything: no design, history or picture write, no upload, the cover unchanged');

  /* ── Reading + Cancel: the loading task is destroyed ── */
  await E(() => {
    const T = window.kdpTypstRun, real = T.loadPdfjs;
    window.__realLoad = real; window.__destroyed = 0;
    T.loadPdfjs = async () => {
      const lib = await real();
      const o = Object.create(lib);   // lib is a module namespace: a plain assignment on o would fail silently
      Object.defineProperty(o, 'getDocument', { value: (opts) => {
        const t = lib.getDocument(opts), p = t.promise, d = t.destroy.bind(t);
        t.destroy = () => { window.__destroyed++; return d(); };
        Object.defineProperty(t, 'promise', { value: new Promise((res, rej) => { p.then((v) => { window.__go = () => res(v); }, rej); }), configurable: true });
        return t;
      } });
      return o;
    };
  });
  await give('A.pdf', 'input');
  await page.waitForFunction(() => window.kdpBookSteps[9]._debug().split.st === 'reading' && typeof window.__go === 'function', null, { timeout: 15000 });
  const reading = await panel();
  const readEl = await E(() => { const s = document.querySelector('[data-panel] [data-split-busy]'); return s ? { role: s.getAttribute('role'), live: s.getAttribute('aria-live'), spin: !!s.querySelector('.cv-sp-spin') } : null; });
  ok(reading === 'SPLIT COVER Bring in a cover you made in Canva or another tool. Each part becomes its own layer: text, pictures and shapes. A.pdf Choose another Reading your PDF… Cancel', `Reading (93c 1): "${reading}"`);
  ok(readEl && readEl.role === 'status' && readEl.spin, 'Reading is a status line with the spinner');
  ok((await focusK()) === 'split-cancel', 'focus on Cancel while reading');
  await page.keyboard.press('Enter');
  await settle();
  const afterCancel = await D();
  ok(afterCancel.st === 'idle' && afterCancel.err === '' && (await E(() => window.__destroyed)) === 1, `Cancel: the loading task destroyed (${await E(() => window.__destroyed)}), back to the drop area, no error`);
  ok((await focusK()) === 'split-choose', 'after Cancel the focus is on Choose a PDF');
  await E(() => { window.kdpTypstRun.loadPdfjs = window.__realLoad; window.__go = null; });

  /* ── The summary (93b C, 93c 2): fixture A, made for 56 pages, on the 54-page book ── */
  // Choose a PDF by keyboard: Enter opens the file chooser (the input's click, spied: a real chooser would hold the
  // playwright-cli session in a modal state), then the file is given to that input
  await E(() => { const i = document.querySelector('[data-split-file]'); window.__picks = 0; i.click = () => { window.__picks++; }; });
  await page.focus('[data-split-choose]');
  await page.keyboard.press('Enter');
  ok((await E(() => window.__picks)) === 1, 'Enter on Choose a PDF opens the file chooser (the hidden input\'s click)');
  await run('A.pdf');
  const want = await E(async () => {
    const lib = await window.kdpTypstRun.loadPdfjs();
    const bytes = new Uint8Array(await (await fetch('/tests/fixtures/split/A.pdf', { cache: 'no-store' })).arrayBuffer());
    const K = window.kdpCover, Ed = window.kdpBookSteps[9]._debug();
    const r = await K.importPdf.read(lib, bytes);
    const m = K.importMap.map(r, { fmt: Ed.cover.fmt, ...Ed.layoutBook() }, { firstId: 1, measure: K.fonts.measure });
    return { sum: m.summary, warn: m.warn, n: m.layers.length, pics: m.jobs.pics.length, bake: m.jobs.bake.length };
  });
  const S = want.sum;
  log.push(`INFO A: ${S.text} text, ${S.pictures} picture, ${S.shapes} shapes, ${S.baked} baked, ${S.shadows} shadows, src [${S.src.join(', ')}], swaps [${S.swaps.join(' | ')}], warn ${JSON.stringify(want.warn)}`);
  const names = { title: 'title', subtitle: 'subtitle', pen: 'pen name' };
  const marks = [...new Set(S.src.map((k) => (k === 'titlerest' ? 'title' : k)))].map((k) => names[k]);
  const marksLine = marks.length ? `${marks.join(', ').replace(/^./, (c) => c.toUpperCase())}: matched to your book.` : '';
  const sumText = await panel();
  const wantSum = ['SPLIT COVER Bring in a cover you made in Canva or another tool. Each part becomes its own layer: text, pictures and shapes.',
    'A.pdf 1 page · 6 × 9 with bleed Choose another',
    'Found 9 text pieces, 4 pictures and 10 shapes.', '3 Canva shadows will be removed.', '3 parts were kept as pictures because 09 can’t edit them.',
    marksLine, ...S.swaps,
    'Your PDF was made for 56 pages. Your book has 54. We fit the back and front and adjust the spine. Check the spine before export.',
    'I have the rights to use this cover and its pictures. Import Import replaces your cover. Undo brings it back.'].filter(Boolean).join(' ');
  ok(sumText === wantSum, `summary words (93b C): "${sumText}"`);
  if (sumText !== wantSum) log.push(`INFO want: "${wantSum}"`);
  const sumEl = await E(() => {
    const p = document.querySelector('[data-panel]');
    const ln = [...p.querySelectorAll('[data-split-sum] .cv-sp-ln')].map((l) => ({ ok: l.classList.contains('is-ok'), svg: !!l.querySelector('svg') }));
    const warn = p.querySelector('[data-split-warn]'), imp = p.querySelector('[data-split-import]'), tick = p.querySelector('[data-split-rights]');
    return { ln, warn: warn && { cls: warn.className, svg: !!warn.querySelector('svg') }, impOff: imp.getAttribute('aria-disabled'), tickType: tick.type, tickLabel: tick.closest('label') ? tick.closest('label').textContent.trim() : '',
      impH: imp.getBoundingClientRect().height, impBottom: imp.getBoundingClientRect().bottom, ph: p.getBoundingClientRect().bottom, pScroll: p.scrollHeight > p.clientHeight };
  });
  ok(sumEl.ln.length === 3 + (marksLine ? 1 : 0) + S.swaps.length && sumEl.ln.slice(0, 3 + (marksLine ? 1 : 0)).every((l) => l.ok && l.svg) && sumEl.ln.slice(3 + (marksLine ? 1 : 0)).every((l) => !l.ok && l.svg),
    'counts, shadows, baked and marks lines: green check lines; swap lines: info lines with an icon');
  ok(sumEl.warn && /is-warn/.test(sumEl.warn.cls) && sumEl.warn.svg, 'the spine line is the amber box with its icon');
  ok(sumEl.impOff === 'true' && sumEl.tickType === 'checkbox' && sumEl.tickLabel === 'I have the rights to use this cover and its pictures.', 'Import is off until the rights box is ticked (93c 2); the box has its label');
  ok((await focusK()) === 'split-rights', 'after reading, the focus is on the rights box');
  await E(() => document.querySelector('[data-split-import]').click());   // Playwright will not click an aria-disabled button
  ok((await D()).st === 'summary' && !(await D()).ask && st.uploads.length === 0, 'Import pressed before the tick does nothing');
  await page.focus('[data-split-rights]');
  await page.keyboard.press('Space');
  ok((await D()).rights === true && (await E(() => document.querySelector('[data-split-import]').getAttribute('aria-disabled'))) !== 'true', 'Space ticks the box; Import is on');
  ok((await focusK()) === 'split-rights', 'the focus stays on the box after the tick (the panel redraw keeps it)');
  const imp = await E(() => { const b = document.querySelector('[data-split-import]'), p = document.querySelector('[data-panel]'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), q = p.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, pb: q.bottom, pt: q.top, h: r.height }; });
  ok(imp.bottom <= imp.pb + 0.5 && imp.top >= imp.pt - 0.5 && imp.h >= 44, `Import reachable in the panel at 1287 × 728 (the panel scrolls inside: ${imp.top.toFixed(0)} to ${imp.bottom.toFixed(0)} in ${imp.pt.toFixed(0)} to ${imp.pb.toFixed(0)}), ${imp.h} px high`);
  const one1 = await E(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth }));
  ok(one1.h <= 728 && one1.w <= 1287, `summary: no page scroll (${one1.w} × ${one1.h})`);

  /* ── The confirm (93c 10): N = all layers; Cancel and Escape keep the cover ── */
  const nBand = await E(() => window.kdpBookSteps[9]._debug().cover.layers.length);
  await page.focus('[data-split-import]');
  await page.keyboard.press('Enter');
  const ask = await E(() => { const d = document.querySelector('[data-split-ask]'); return d ? { role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), h: document.getElementById(d.getAttribute('aria-labelledby')).textContent, p: document.getElementById(d.getAttribute('aria-describedby')).textContent, btns: [...d.querySelectorAll('button')].map((b) => b.textContent.trim()), focus: document.activeElement && document.activeElement.textContent.trim() } : null; });
  ok(ask && ask.role === 'alertdialog' && ask.modal === 'true' && ask.h === 'Replace your cover?' && ask.p === `Your ${nBand} layers leave the cover. Undo brings them back.` && ask.btns.join() === 'Cancel,Replace cover', `confirm: "${ask && ask.h}" / "${ask && ask.p}" / ${ask && ask.btns.join(' / ')}`);
  ok(ask && ask.focus === 'Cancel', 'the focus starts on Cancel');
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  ok((await E(() => document.activeElement.textContent.trim())) === 'Cancel', 'Tab stays inside the dialog');
  await page.keyboard.press('Escape');
  ok(!(await CV.has(page, '[data-split-ask]')) && (await focusK()) === 'split-import' && (await cover()) === c0 && st.uploads.length === 0, 'Escape = Cancel: the dialog goes, the focus is back on Import, nothing changed');
  await page.click('[data-split-import]');
  await page.click('[data-split-ask] button:text("Cancel")');
  ok(!(await CV.has(page, '[data-split-ask]')) && (await cover()) === c0 && st.uploads.length === 0, 'Cancel: nothing changed');

  /* ── Error 11: the 3rd picture upload fails; Try again reuses the 2 saved ones ── */
  await E(() => { window.__up.calls = []; window.__up.failAt = 3; });
  const wBefore = writes();
  await page.click('[data-split-import]');
  await page.click('[data-split-ask] button:text("Replace cover")');
  await settle();
  const e11 = await D();
  const e11Text = await panel();
  ok(e11.st === 'error' && e11Text === 'SPLIT COVER Bring in a cover you made in Canva or another tool. Each part becomes its own layer: text, pictures and shapes. We couldn’t save the picture. Your cover is unchanged. Try again', `picture not saved (93c 11): "${e11Text}"`);
  ok((await cover()) === c0, 'error 11: the cover is unchanged');
  ok(writes() - wBefore === 2, `error 11: only the 2 saved pictures' rows were written (${writes() - wBefore}), no design save`);
  ok((await focusK()) === 'split-retry', 'the focus is on Try again');
  await E(() => { window.__up.failAt = 0; });
  await page.keyboard.press('Enter');
  await settle();
  const calls = await E(() => window.__up.calls);
  ok(calls.length === 3 + (want.pics + want.bake - 2), `Try again uploaded only the ${want.pics + want.bake - 2} missing pictures (calls ${calls.length}: 3 the first time, ${calls.length - 3} now)`);
  ok(calls.every((c) => c.source === 'pdf' && c.rightsTicked === true && c.origin === FIX.BOOK), 'every upload: source pdf, rights ticked, this book');
  ok(st.uploads.length === want.pics + want.bake && st.uploads.length === calls.length - 1, `uploads only through kdp.uploadCoverAsset (${st.uploads.length} files = ${calls.length} calls − 1 failed)`);
  const pngs = calls.filter((c) => c.mime === 'image/png'), jpgs = calls.filter((c) => c.mime === 'image/jpeg');
  ok(pngs.every((c) => c.transparent) && jpgs.every((c) => !c.transparent) && pngs.length >= want.bake, `pictures re-encoded: ${jpgs.length} JPEG (opaque), ${pngs.length} PNG (alpha; the ${want.bake} baked parts among them)`);

  /* ── The result (93b D): the cover replaced in one step, the toast, the green line, the Layers names ── */
  const after = await E(() => { const Ed = window.kdpBookSteps[9]._debug(); return { n: Ed.cover.layers.length, bg: Ed.cover.bg, layout: Ed.cover.layout, assets: Ed.cover.layers.filter((l) => l.type === 'image').map((l) => l.asset), toast: Ed.toast && Ed.toast.text, sel: Ed.sel }; });
  ok(after.n === want.n && after.bg === S.bg && after.layout === null && after.assets.every(Boolean) && after.sel === null, `the cover: ${after.n} layers, bg ${after.bg}, layout key null, every picture has its asset`);
  // the layers made: the baked parts are picture layers too (owner, STOP 5 item 1): A = 9 text layers, 4 pictures, 10 shapes
  const toastWant = `Cover imported: ${S.text} text layers, ${S.pictures + want.bake} pictures and ${S.shapes} shapes.`;
  ok(toastWant === 'Cover imported: 9 text layers, 4 pictures and 10 shapes.', `A's import line: ${toastWant}`);
  ok(after.toast === toastWant, `toast: "${after.toast}"`);
  const toastEl = await E(() => { const t = document.querySelector('[data-toast-host]'); return { text: t.innerText.replace(/\s+/g, ' ').trim(), undo: !!t.querySelector('[data-toast-undo]') }; });
  ok(toastEl.undo && toastEl.text.startsWith(toastWant), `the toast has Undo (${toastEl.text})`);
  const doneText = await panel();
  ok(doneText === `SPLIT COVER Bring in a cover you made in Canva or another tool. Each part becomes its own layer: text, pictures and shapes. ${toastWant} See them in Layers. Drop your cover PDF here Choose a PDF Best: one page with bleed. In Canva: Download, PDF Print, tick Crop marks and bleed. Other sizes are fitted to your cover. Your book: 6 × 9 in, 54 pages, white paper. Runs on your computer. Not counted in your usage.`, `the panel after Import (93b D): "${doneText}"`);
  const green = await E(() => { const b = document.querySelector('[data-panel] [data-split-done]'); return b ? { cls: b.className, svg: !!b.querySelector('svg'), role: b.getAttribute('role') } : null; });
  ok(green && /is-ok/.test(green.cls) && green.svg && green.role === 'status', 'the green line with its check icon (role status)');
  await CV.settled(page, 'saved');
  const saved = CV.lastSave();
  ok(saved && saved.body.layers.length === want.n && saved.body.bg === S.bg && saved.body.layout === null, 'autosave stored the new layers, bg and the null layout key');
  const imgs = await E(() => window.kdpBookSteps[9]._debug().cover.layers.filter((l) => l.type === 'image').map((l) => ({ name: l.name, natW: l.natW, natH: l.natH, asset: l.asset })));
  const rows = st.assets.filter((a) => imgs.some((l) => l.asset === a.id));
  ok(rows.length === imgs.length && rows.every((a) => a.source === 'pdf' && !!a.rights_at && a.origin_book_id === FIX.BOOK) && imgs.every((l) => rows.some((a) => a.id === l.asset && a.width === l.natW && a.height === l.natH && a.name === l.name)), 'each picture layer points at its new row (source pdf, rights ticked), with its size and name');
  log.push(`INFO picture names: ${imgs.map((l) => l.name).join(' | ')}`);
  const drawn = await E(() => { const Ed = window.kdpBookSteps[9]._debug(); return Ed.cover.layers.filter((l) => l.type === 'image').every((l) => { const s = Ed.pics.get(l.asset); return s && s.st === 'ready' && s.src; }); });
  ok(drawn, 'the new pictures are ready on the canvas (no download)');
  // baked parts: pdf.js drew only their own paint ops, on clear pixels (with every op drawn, the page's background
  // would fill each box and no pixel would be clear)
  const bakeChk = await E(() => {
    const Ed = window.kdpBookSteps[9]._debug();
    return Ed.cover.layers.filter((l) => l.type === 'image' && / part \d+$/.test(l.name)).map((l) => {
      const s = Ed.pics.get(l.asset).src, c = document.createElement('canvas');
      c.width = s.width; c.height = s.height;
      const g = c.getContext('2d'); g.drawImage(s, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let painted = 0, clear = 0;
      for (let i = 3; i < d.length; i += 4) { if (d[i] > 0) painted++; else clear++; }
      return { name: l.name, painted, clear, w: c.width, h: c.height };
    });
  });
  ok(bakeChk.length === want.bake && bakeChk.every((b) => b.painted > 0) && bakeChk.filter((b) => b.clear > 0).length >= 2,
    `baked parts drawn alone: ${bakeChk.map((b) => `${b.name} ${b.w} × ${b.h} px, ${b.painted} painted, ${b.clear} clear`).join('; ')}`);
  await page.click('[data-tool="layers"]');
  const lnames = await CV.all(page, '[data-panel] .cv-lr-name');
  const texts = await E(() => window.kdpBookSteps[9]._debug().cover.layers.filter((l) => l.type === 'text').map((l) => window.kdpCover.names.layerName(l)));
  ok(lnames.length === want.n && texts.every((t) => lnames.includes(t)) && lnames.includes('Free shape') && lnames.includes('Rectangle') && lnames.includes('Circle') && imgs.every((l) => lnames.includes(l.name)), `Layers lists the ${lnames.length} new layers by name: text by their words, Rectangle, Circle, Free shape, the pictures`);
  log.push(`INFO Layers: ${lnames.join(' | ')}`);
  await page.click('[data-tool="split"]');

  /* ── One Undo: layers, bg and the layout key back ── */
  await page.click('[data-toast-undo]');
  await page.waitForTimeout(100);
  ok((await cover()) === c0, 'the toast\'s Undo restores the layers, the bg and the layout key (band) in one step');
  ok(st.assets.filter((a) => a.source === 'pdf').length === want.pics + want.bake, `the uploaded pictures stay in Uploads after Undo (${want.pics + want.bake}, expected)`);
  await page.click('[data-k="redo"]');
  await page.waitForTimeout(100);
  const redo = await E(() => { const c = window.kdpBookSteps[9]._debug().cover; return { n: c.layers.length, layout: c.layout }; });
  ok(redo.n === want.n && redo.layout === null, 'Redo brings the import back in one step');

  /* ── An empty cover: no question; a second import of B ── */
  await CV.open(page, { design: 'empty' });
  await spyUploads();
  await page.click('[data-tool="split"]');
  await run('B.pdf', 'drop');
  ok((await D()).st === 'summary', 'B.pdf dropped: the summary');
  const bSum = await panel();
  log.push(`INFO B summary: ${bSum}`);
  await page.click('[data-split-rights]');
  await page.click('[data-split-import]');
  ok(!(await CV.has(page, '[data-split-ask]')), 'an empty cover imports without the question');
  await settle();
  ok((await D()).st === 'done' && (await E(() => window.kdpBookSteps[9]._debug().cover.layers.length)) > 0, 'B imported');
  // "Choose another" from the summary goes back to choosing
  await run('A.pdf');
  await page.click('[data-split-another]');
  ok((await D()).st === 'idle' && (await focusK()) === 'split-choose', 'Choose another: back to the drop area, the focus on Choose a PDF');

  /* ── E21 Part 8b: I1 (no make without the tick), L2 (Cancel while making), L3 (every imported layer normalized) ── */
  await CV.open(page, { design: 'band' });
  await spyUploads();
  await page.click('[data-tool="split"]');
  const c8 = await cover(), w8 = () => st.writes.filter((w) => w.table === 'cover_designs' || w.table === 'cover_design_history').length, w80 = w8();
  await run('A.pdf');
  await page.click('[data-split-rights]');
  await E(() => { window.__up.calls = []; window.__up.failAt = 1; });
  await page.click('[data-split-import]');
  await page.click('[data-split-ask] button:text("Replace cover")');
  await settle();
  ok((await D()).st === 'error' && (await cover()) === c8, '8b: error 11 on the 1st picture, the cover unchanged');
  // I1: the tick gone (state only), Try again does nothing
  await E(() => { window.__up.failAt = 0; window.kdpBookSteps[9]._debug().split.rights = false; });
  await E(() => document.querySelector('[data-split-retry]').click());
  await page.waitForTimeout(300);
  ok((await E(() => window.__up.calls.length)) === 1 && (await D()).st === 'error' && (await cover()) === c8, `I1: make() without the rights tick uploads nothing, the cover unchanged (calls ${await E(() => window.__up.calls.length)}, st ${(await D()).st})`);
  // L2: Try again with the tick; the 2nd upload is held; Cancel while making
  await E(() => { window.kdpBookSteps[9]._debug().split.rights = true; window.__up.holdAt = 3; });
  await E(() => document.querySelector('[data-split-retry]').click());
  await page.waitForFunction(() => window.__up.calls.length === 3 && typeof window.__up.release === 'function', null, { timeout: 40000 });
  const mk = await E(() => {
    const p = document.querySelector('[data-panel]'), c = p.querySelector('[data-split-cancel]');
    return { st: window.kdpBookSteps[9]._debug().split.st, busy: !!p.querySelector('[data-split-busy]'), text: c && c.textContent.trim(), cls: c && c.className, tag: c && c.tagName, k: c && c.getAttribute('data-k'), h: c && c.getBoundingClientRect().height };
  });
  ok(mk.st === 'making' && mk.busy && mk.text === 'Cancel' && mk.cls === 'cv-sp-link' && mk.tag === 'BUTTON' && mk.k === 'split-cancel' && mk.h >= 44, `L2: "Making your layers…" has Cancel, as Reading does (${JSON.stringify(mk)})`);
  ok((await focusK()) === 'split-cancel', 'L2: while making, the focus is on Cancel');
  await page.click('[data-split-cancel]');
  const sc = await E(() => { const Ed = window.kdpBookSteps[9]._debug(), S = Ed.split; const ups = Array.isArray(Ed.uploads) ? Ed.uploads : (Ed.data && Ed.data.assets) || []; return { st: S.st, rights: S.rights, saved: S.saved.size, ups: ups.filter((r) => r.source === 'pdf').length }; });
  ok(sc.st === 'summary' && sc.rights === true && (await cover()) === c8 && w8() === w80, `L2: Cancel stops the making: back to the summary (tick kept), the cover unchanged, no design write (${JSON.stringify(sc)})`);
  ok(sc.saved === 1 && sc.ups === 1, `L2: the picture already stored stays in Uploads (${sc.ups}) and is reused (${sc.saved} kept)`);
  ok((await focusK()) === 'split-import', 'L2: after Cancel, the focus is on Import');
  await E(() => { window.__up.holdAt = 0; window.__up.release(); });
  await page.waitForTimeout(300);
  const late = await E(() => { const Ed = window.kdpBookSteps[9]._debug(), S = Ed.split; const ups = Array.isArray(Ed.uploads) ? Ed.uploads : (Ed.data && Ed.data.assets) || []; return { st: S.st, saved: S.saved.size, ups: ups.filter((r) => r.source === 'pdf').length }; });
  ok(late.st === 'summary' && (await cover()) === c8 && w8() === w80 && late.ups === 2 && late.saved === 2, `L2: the upload that was under way when Cancel came ends in Uploads, the cover still unchanged (${JSON.stringify(late)})`);
  // L3: a bad layer in the result (null color, Infinity numbers; a path with bad data) never reaches the cover
  await E(() => {
    const S = window.kdpBookSteps[9]._debug().split, n = 9000;
    S.res.layers.push({ id: n, type: 'text', text: 'BAD', font: 'IBM Plex Sans', size: Infinity, weight: 400, color: null, align: 'left', caps: false, ls: 0, rot: NaN, op: 100, x: Infinity, y: -Infinity, w: NaN },
      { id: n + 1, type: 'shape', kind: 'path', paths: ['M 0 0 L Infinity 1 Z'], rule: 'nz', x: 0, y: 0, w: 10, h: 10 });
  });
  const callsB = await E(() => window.__up.calls.length);
  await page.click('[data-split-import]');
  await page.click('[data-split-ask] button:text("Replace cover")');
  await settle();
  const l3 = await E(() => {
    const Ed = window.kdpBookSteps[9]._debug(), ls = Ed.cover.layers, bad = [];
    const walk = (v, path) => { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(path); else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], path + '.' + k); };
    ls.forEach((l, i) => walk(l, String(l.id)));
    const colors = ls.flatMap((l) => [l.color, l.fill, l.fill2, l.scolor, l.bcolor].filter((c) => c !== undefined)).filter((c) => !/^#[0-9A-F]{6}$/.test(c));
    return { st: Ed.split.st, dropped: Ed.split.dropped, n: ls.length, bad, colors, has9000: ls.some((l) => l.id === 9000), has9001: ls.some((l) => l.id === 9001), t: ls.find((l) => l.id === 9000) };
  });
  ok(l3.st === 'done' && l3.bad.length === 0 && l3.colors.length === 0, `L3: no layer with a null color or a number that is not finite reaches the cover (bad ${l3.bad.join(',')}; colors ${JSON.stringify(l3.colors)})`);
  ok(l3.has9000 && !l3.has9001 && l3.dropped === 1 && l3.t.color === '#1C1C1A' && l3.t.x === 0 && l3.t.size === 12, `L3: normalized: the text gets the default color and x 0; the bad free shape is dropped and counted (${l3.dropped})`);
  ok((await E(() => window.__up.calls.length)) === callsB + (want.pics + want.bake - 2), `L3: Import after Cancel uploaded only the missing pictures (${(await E(() => window.__up.calls.length)) - callsB})`);
  await page.click('[data-toast-undo]');
  await page.waitForTimeout(100);
  ok((await cover()) === c8, '8b: one Undo brings the cover back');

  /* ── E21.1 Part 2 (design 93d): every size is fitted. The file line, the amber notes in their order, under the
     summary and above the rights tick; the 4 old error files (4 pages, 5 trim, 6 bleed) now fitted. Book 6x9/54. ── */
  await CV.open(page, { design: 'band' });
  await spyUploads();
  await page.click('[data-tool="split"]');
  const c21 = await cover(), w21 = writes(), up21 = st.uploads.length;
  const SPINE = 'Your PDF was made for 56 pages. Your book has 54. We fit the back and front and adjust the spine. Check the spine before export.';
  const SIZE = (w, h) => `This PDF is ${w} × ${h} in. Your cover is 12.37 × 9.25 in. We fitted it. Check the edges and the spine.`;
  const FRONT = 'This PDF has the front cover only. We put it on the front. Check the back and the spine.';
  const BLEED = 'This PDF has no bleed. We stretched it to the bleed edge. Keep words and faces away from the edges.';
  const MARGINS = 'Your PDF has crop marks with uneven margins. We cut it at the marks. Check the edges before export.';
  // gate 2 G3: the found line counts the layers Import makes (a part kept as a picture and a net picture count); 0 is left out
  const FOUND = { 'neg-no-bleed.pdf': 'Found 3 text pieces and 1 shape.', 'neg-unequal-margins.pdf': 'Found 9 text pieces, 4 pictures and 10 shapes.', 'fit-front.pdf': 'Found 4 text pieces, 3 pictures and 3 shapes.',
    'lines.pdf': 'Found 47 text pieces.', 'lines-net.pdf': 'Found 47 text pieces, 1 picture and 30 shapes.' };
  const foundLine = () => E(() => { const l = document.querySelector('[data-panel] [data-split-sum] .cv-sp-ln'); return l ? l.textContent.trim() : ''; });
  const oneScreen = async (what) => {   // 09 stays one screen at the owner's size; back to 1440 after
    await page.setViewportSize({ width: 1287, height: 728 });
    const m = await E(() => ({ h: document.documentElement.scrollHeight, i: innerHeight, side: document.documentElement.scrollWidth <= document.documentElement.clientWidth }));
    ok(m.h <= m.i && m.side, `1287 x 728, ${what}: one screen high (${m.h} of ${m.i}), no sideways scroll`);
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  const fitRows = [
    ['neg-2pages.pdf', '2 pages · 12.38 × 9.25 in', ['We used page 1 of 2.', SPINE]],
    ['neg-5.5x8.5.pdf', '1 page · 11.38 × 8.75 in', [SIZE(11.38, 8.75)]],
    ['neg-trim-6.3x9.3.pdf', '1 page · 12.98 × 9.55 in', [SIZE(12.98, 9.55)]],
    ['A-marks.pdf', '1 page · 6 × 9 with bleed', [SPINE]],   // gate 2 G3: even crop marks, no margins note
    ['neg-unequal-margins.pdf', '1 page · 6 × 9 with bleed', [MARGINS, SPINE]],
    ['neg-no-bleed.pdf', '1 page · 12.13 × 9 in, no bleed', [BLEED]],
    ['fit-near-926.pdf', '1 page · 6 × 9 with bleed', [SPINE]],
    ['fit-near.pdf', '1 page · 12.38 × 9.3 in', [SIZE(12.38, 9.3)]],
    ['fit-front.pdf', '1 page · 6.25 × 9.25 in', [FRONT]],
    ['fit-no-bleed.pdf', '1 page · 12.13 × 9 in, no bleed', [BLEED]],
    ['fit-3pages.pdf', '3 pages · 12.38 × 9.25 in', ['We used page 1 of 3.', SPINE]],
    ['fit-5.5x8.5.pdf', '1 page · 11.38 × 8.75 in', [SIZE(11.38, 8.75)]],
    ['fit-8.5x11.pdf', '1 page · 17.38 × 11.25 in', [SIZE(17.38, 11.25)]]
  ];
  const view = () => E(() => {
    const p = document.querySelector('[data-panel]'), sum = p.querySelector('[data-split-sum]'), tick = p.querySelector('[data-split-rights]');
    const fl = p.querySelector('.cv-sp-file .cv-sp-small');
    return { file: fl ? fl.textContent : null, err: !!p.querySelector('[data-split-err]'),
      notes: [...p.querySelectorAll('[data-split-warn]')].map((b) => ({ t: b.textContent.trim(), warn: /is-warn/.test(b.className), svg: !!b.querySelector('svg[aria-hidden="true"]'),
        under: !!(sum && sum.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING), above: !!(tick && b.compareDocumentPosition(tick) & Node.DOCUMENT_POSITION_FOLLOWING) })) };
  });
  for (const [i, [name, fileWant, notesWant]] of fitRows.entries()) {
    if ((await D()).st === 'summary') await page.click('[data-split-another]');   // the drop area is back
    await run(name, i % 2 ? 'drop' : 'input');
    const s = await D(), v = await view();
    ok(s.st === 'summary' && !v.err, `${name}: the summary, no error (st ${s.st}${s.err ? ', ' + s.err : ''})`);
    ok(v.file === fileWant, `${name}: file line "${v.file}" (want "${fileWant}")`);
    const got = v.notes.map((n) => n.t);
    ok(got.join(' | ') === notesWant.join(' | '), `${name}: ${got.length} note(s) in order: ${got.map((t) => '"' + t + '"').join(', ')}`);
    ok(v.notes.every((n) => n.warn && n.svg && n.under && n.above), `${name}: every note an amber box with its icon, under the summary, above the rights tick`);
    if (FOUND[name]) { const f = await foundLine(); ok(f === FOUND[name], `${name}: "${f}" (want "${FOUND[name]}")`); }
    if (name === 'neg-unequal-margins.pdf') await oneScreen('the summary with the uneven-margins note');
  }
  // 2 notes together (93d 6: pages and no bleed): the mapper's notes for page 1 of 3 of fit-no-bleed, in the panel
  await E(() => { const C = window.kdpCover, real = C.importPdf.read; window.__realRead = real; C.importPdf.read = async (...a) => { const r = await real(...a); return r && r.ok ? Object.assign(r, { pages: 3 }) : r; }; });
  await run('fit-no-bleed.pdf');
  const v6 = await view();
  await E(() => { window.kdpCover.importPdf.read = window.__realRead; });
  ok(v6.file === '3 pages · 12.13 × 9 in, no bleed' && v6.notes.map((n) => n.t).join(' | ') === ['We used page 1 of 3.', BLEED].join(' | '), `93d 6 (pages 3 given to the mapper): "${v6.file}", ${v6.notes.map((n) => '"' + n.t + '"').join(', ')}`);
  // the note words go through esc
  await run('fit-3pages.pdf');
  await E(() => { const S = window.kdpBookSteps[9]._debug().split; S.res.warn = [{ code: 'pages', n: '<b data-x>3</b>' }, { code: 'size', pdf: { w: '<i>', h: 9 }, cover: { w: 1, h: 2 } }]; });
  await page.click('[data-split-rights]');
  const escd = await E(() => { const p = document.querySelector('[data-panel]'); return { tags: p.querySelectorAll('[data-split-warn] b, [data-split-warn] i').length, t: [...p.querySelectorAll('[data-split-warn]')].map((b) => b.textContent.trim()) }; });
  ok(escd.tags === 0 && escd.t[0] === 'We used page 1 of <b data-x>3</b>.' && escd.t[1].startsWith('This PDF is <i> × 9 in.'), `note words are escaped (${escd.t.join(' / ')})`);
  await page.click('[data-split-rights]');
  ok(writes() === w21 && st.uploads.length === up21 && (await cover()) === c21, 'the notes saved nothing: the cover unchanged, no write, no upload');
  // Import a fitted file: the confirm, one step, the toast; one Undo brings the cover back
  await run('fit-near.pdf');
  const wantFit = await E(async () => {
    const lib = await window.kdpTypstRun.loadPdfjs(), K = window.kdpCover, Ed = window.kdpBookSteps[9]._debug();
    const r = await K.importPdf.read(lib, new Uint8Array(await (await fetch('/tests/fixtures/split/fit-near.pdf', { cache: 'no-store' })).arrayBuffer()));
    const m = K.importMap.map(r, { fmt: Ed.cover.fmt, ...Ed.layoutBook() }, { firstId: 1, measure: K.fonts.measure });
    return { n: m.layers.length, warn: m.warn.map((w) => w.code) };
  });
  await page.click('[data-split-rights]');
  await page.click('[data-split-import]');
  ok(await CV.has(page, '[data-split-ask]'), 'fit-near: Import asks first (the cover has layers)');
  await page.click('[data-split-ask] button:text("Replace cover")');
  await settle();
  const fitDone = await E(() => { const Ed = window.kdpBookSteps[9]._debug(); return { st: Ed.split.st, n: Ed.cover.layers.length, layout: Ed.cover.layout, toast: Ed.toast && Ed.toast.text }; });
  ok(fitDone.st === 'done' && fitDone.n === wantFit.n && fitDone.layout === null && /^Cover imported: /.test(fitDone.toast || ''), `fit-near imported with its size note (${wantFit.warn.join()}): ${fitDone.n} layers, layout key null, "${fitDone.toast}"`);
  ok(/Best: one page with bleed\. In Canva: Download, PDF Print, tick Crop marks and bleed\. Other sizes are fitted to your cover\./.test(await panel()), 'after Import the drop area shows the 93d hint');
  await page.click('[data-toast-undo]');
  await page.waitForTimeout(100);
  ok((await cover()) === c21, 'one Undo brings the cover back (layers, bg, layout key)');

  /* ── E21.2 Part 2 (design 93e): the hidden line and the net note, Import and one Undo for the 2 lines fixtures ── */
  const NET = (n, m) => `We joined ${n} small parts into ${m === 1 ? '1 picture' : m + ' pictures'} to stay under 200 layers.`;
  const sumLines = () => E(() => [...document.querySelectorAll('[data-panel] [data-split-sum] .cv-sp-ln')].map((l) => ({ t: l.textContent.trim(), ok: /is-ok/.test(l.className), svg: !!l.querySelector('svg') })));
  const mapOf = (n) => E(async (n) => {
    const lib = await window.kdpTypstRun.loadPdfjs(), K = window.kdpCover, Ed = window.kdpBookSteps[9]._debug();
    const r = await K.importPdf.read(lib, new Uint8Array(await (await fetch(`/tests/fixtures/split/${n}`, { cache: 'no-store' })).arrayBuffer()));
    const m = K.importMap.map(r, { fmt: Ed.cover.fmt, ...Ed.layoutBook() }, { firstId: 1, measure: K.fonts.measure });
    return { n: m.layers.length, sum: m.summary, warn: m.warn };
  }, n);
  for (const name of ['lines.pdf', 'lines-net.pdf']) {
    if ((await D()).st === 'summary') await page.click('[data-split-another]');
    const want = await mapOf(name), net = want.warn.filter((w) => w.code === 'net');
    log.push(`INFO ${name}: map ${want.n} layers, hidden ${want.sum.hidden}, baked ${want.sum.baked}, warn ${want.warn.map((w) => w.code + (w.code === 'net' ? ` n${w.n} m${w.m}` : '')).join(', ')}`);
    await run(name);
    const s = await D(), v = await view(), lns = await sumLines();
    ok(s.st === 'summary' && !v.err, `${name}: the summary, no error (st ${s.st}${s.err ? ', ' + s.err : ''})`);
    const hid = lns.findIndex((l) => l.t === `${want.sum.hidden} hidden parts removed.`);
    ok(want.sum.hidden === 2 && hid === 1 && lns[hid].ok && lns[hid].svg, `${name}: the green hidden line "${hid >= 0 ? lns[hid].t : ''}" right after the found line (no shadows here): ${lns.map((l) => '"' + l.t + '"').join(', ')}`);
    const got = v.notes.map((x) => x.t);
    if (name === 'lines.pdf') ok(!net.length && !got.some((t) => /^We joined/.test(t)), `lines.pdf: no net note (${got.map((t) => '"' + t + '"').join(', ')})`);
    else {
      ok(net.length === 1 && want.warn[want.warn.length - 1].code === 'net' && got.length === want.warn.length && got[got.length - 1] === NET(net[0].n, net[0].m),
        `lines-net.pdf: the net note last among ${got.length} notes: ${got.map((t) => '"' + t + '"').join(', ')}`);
      ok(v.notes.every((x) => x.warn && x.svg && x.under && x.above), 'lines-net.pdf: every note an amber box with its icon, under the summary, above the rights tick');
      ok(!lns.some((l) => /^We joined/.test(l.t)) && (want.sum.baked || 0) === 0 === !lns.some((l) => /kept as/.test(l.t)), `lines-net.pdf: the net pictures are not in the baked line (baked ${want.sum.baked || 0})`);
    }
    ok(lns[0].t === FOUND[name], `${name}: "${lns[0].t}" (want "${FOUND[name]}")`);
    if (name === 'lines-net.pdf') await oneScreen('the summary');
    await page.click('[data-split-rights]');
    await page.click('[data-split-import]');
    ok(await CV.has(page, '[data-split-ask]'), `${name}: Import asks first (the cover has layers)`);
    await page.click('[data-split-ask] button:text("Replace cover")');
    await settle();
    const done = await E(() => { const Ed = window.kdpBookSteps[9]._debug(); return { st: Ed.split.st, n: Ed.cover.layers.length, layout: Ed.cover.layout, toast: Ed.toast && Ed.toast.text }; });
    ok(done.st === 'done' && done.n === want.n && done.layout === null && /^Cover imported: /.test(done.toast || ''), `${name} imported: ${done.n} layers (map ${want.n}), layout key null, "${done.toast}"`);
    // the same counts before and after: the found line and the Import line
    const nums = (t) => ['text', 'picture', 'shape'].map((k) => Number((t.match(new RegExp(`(\\d+) ${k}`)) || [0, 0])[1])).join('/');
    ok(nums(lns[0].t) === nums(done.toast || ''), `${name}: the found line counts what Import made (${nums(lns[0].t)} and ${nums(done.toast || '')})`);
    await page.click('[data-toast-undo]');
    await page.waitForTimeout(100);
    ok((await cover()) === c21, `${name}: one Undo brings the cover back (layers, bg, layout key)`);
  }
  // hand results: the hidden line after the shadows line (found, shadows, hidden, baked, marks), singular and plural;
  // the net note singular and plural, last, above the tick; numbers escaped; nothing saved
  const w22 = writes(), up22 = st.uploads.length;
  await run('lines-net.pdf');
  const hand = async (sum, warn) => {
    await E(([sum, warn]) => { const S = window.kdpBookSteps[9]._debug().split; Object.assign(S.res.summary, sum); S.res.warn = warn; }, [sum, warn]);
    await page.click('[data-split-rights]');
    return { lns: await sumLines(), v: await view(), tags: await E(() => document.querySelectorAll('[data-panel] [data-split-sum] b, [data-panel] [data-split-warn] b').length) };
  };
  const SIZE1 = { code: 'size', pdf: { w: 17.65, h: 11.25 }, cover: { w: 12.37, h: 9.25 } };
  const h1 = await hand({ shadows: 1, hidden: 1, baked: 2, src: ['title', 'pen'] }, [SIZE1, { code: 'net', n: 120, m: 1 }]);
  const order1 = h1.lns.map((l) => l.t);
  ok(order1.slice(1, 5).join(' | ') === ['1 Canva shadow will be removed.', '1 hidden part removed.', '2 parts were kept as pictures because 09 can’t edit them.', 'Title, pen name: matched to your book.'].join(' | ') && h1.lns[2].ok,
    `hand 1: lines in order found, shadows, hidden (singular, green), baked, marks: ${order1.map((t) => '"' + t + '"').join(', ')}`);
  ok(h1.v.notes.map((x) => x.t).join(' | ') === [SIZE(17.65, 11.25), NET(120, 1)].join(' | ') && h1.v.notes.every((x) => x.warn && x.svg && x.under && x.above),
    `hand 1: the net note singular (93e 2), last, amber, above the tick: ${h1.v.notes.map((x) => '"' + x.t + '"').join(', ')}`);
  const h2 = await hand({ shadows: 0, hidden: 23, baked: 0, src: [] }, [{ code: 'net', n: 7, m: 3 }]);
  ok(h2.lns.filter((l) => l.ok).map((l) => l.t).slice(1).join(' | ') === '23 hidden parts removed.' && h2.v.notes.map((x) => x.t).join(' | ') === NET(7, 3),
    `hand 2: plural hidden line (the only green line after found) and net note: ${h2.lns.map((l) => '"' + l.t + '"').join(', ')}; ${h2.v.notes.map((x) => '"' + x.t + '"').join(', ')}`);
  const h3 = await hand({ hidden: '<b data-x>4</b>' }, [{ code: 'net', n: '<b data-x>9</b>', m: 2 }]);
  ok(h3.tags === 0 && h3.lns.some((l) => l.t === '<b data-x>4</b> hidden parts removed.') && h3.v.notes[0].t === NET('<b data-x>9</b>', 2), `hidden and net numbers are escaped (${h3.lns[1] && h3.lns[1].t} / ${h3.v.notes[0] && h3.v.notes[0].t})`);
  const h4 = await hand({ hidden: 0 }, []);
  ok(!h4.lns.some((l) => /hidden/.test(l.t)) && !h4.v.notes.length, 'hidden 0: no hidden line; no net note');
  ok(writes() === w22 && st.uploads.length === up22 && (await cover()) === c21, 'the hand results saved nothing: the cover unchanged, no write, no upload');
  const w93e = await E(() => { const W = window.kdpCover.splitPanel.words; return [W.hidden(1), W.hidden(2), W.hidden(0), W.net({ n: 120, m: 1 }), W.net({ n: 5, m: 2 })]; });
  const w93eWant = ['1 hidden part removed.', '2 hidden parts removed.', '', 'We joined 120 small parts into 1 picture to stay under 200 layers.', 'We joined 5 small parts into 2 pictures to stay under 200 layers.'];
  w93e.forEach((s, i) => ok(s === w93eWant[i], `93e word ${i + 1}: "${s}"`));

  /* ── Gate 2 G3 Part 9b: the done line follows the found line's rule; a PDF with only a background color ── */
  // one full-page flat fill, 6 × 9 with bleed for 54 pages of white paper (made here: no fixture file)
  const giveBg = () => E(() => {
    const ob = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 890.756 666] /Resources << >> /Contents 4 0 R >>'];
    const c = '0.2 0.4 0.6 rg 0 0 890.756 666 re f'; ob.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
    let t = '%PDF-1.4\n'; const at = ob.map((o, i) => { const k = t.length; t += `${i + 1} 0 obj\n${o}\nendobj\n`; return k; }), x = t.length;
    t += `xref\n0 5\n0000000000 65535 f \n${at.map((k) => String(k).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
    const dt = new DataTransfer(); dt.items.add(new File([t], 'plain.pdf', { type: 'application/pdf' }));
    const i = document.querySelector('[data-split-file]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const importIt = async () => {
    await page.click('[data-split-rights]');
    await page.click('[data-split-import]');
    await page.click('[data-split-ask] button:text("Replace cover")');
    await settle();
    return E(() => { const Ed = window.kdpBookSteps[9]._debug(), g = document.querySelector('[data-panel] [data-split-done]'); return { st: Ed.split.st, n: Ed.cover.layers.length, bg: Ed.cover.bg, toast: Ed.toast && Ed.toast.text, green: g ? g.textContent.trim() : '' }; });
  };
  const undoIt = async (name) => { await page.click('[data-toast-undo]'); await page.waitForTimeout(100); ok((await cover()) === c21, `${name}: one Undo brings the cover back`); };
  if ((await D()).st === 'summary') await page.click('[data-split-another]');
  await run('neg-no-bleed.pdf');
  const d1 = await importIt(), w1 = 'Cover imported: 3 text layers and 1 shape.';
  ok(d1.st === 'done' && d1.toast === w1 && d1.green === `${w1} See them in Layers.`, `neg-no-bleed.pdf: 0 pictures left out of the toast and the green line ("${d1.toast}", "${d1.green}")`);
  await undoIt('neg-no-bleed.pdf');
  await giveBg(); await settle();
  const b1 = await E(() => { const p = document.querySelector('[data-panel]'), f = p.querySelector('.cv-sp-file .cv-sp-small'), i = p.querySelector('[data-split-import]'), S = window.kdpBookSteps[9]._debug().split;
    return { st: S.st, n: S.res && S.res.layers.length, sum: p.querySelectorAll('.cv-sp-sum').length, file: f && f.textContent, imp: !!i && i.getBoundingClientRect().height >= 44, tick: !!p.querySelector('[data-split-rights]'), found: /Found/.test(p.textContent) }; });
  ok(b1.st === 'summary' && b1.n === 0 && b1.sum === 0 && !b1.found, `only a background color: no count box, no found line (${JSON.stringify(b1)})`);
  ok(b1.file === '1 page · 6 × 9 with bleed' && b1.imp && b1.tick, `only a background color: the file line "${b1.file}", the rights tick and Import are there`);
  await oneScreen('the summary of a PDF with only a background color');
  const d2 = await importIt();
  ok(d2.st === 'done' && d2.n === 0 && d2.bg === '#336699' && d2.toast === 'Cover imported.' && d2.green === 'Cover imported.', `only a background color, imported: bg ${d2.bg}, "${d2.toast}", "${d2.green}"`);
  await undoIt('only a background color');

  /* ── Singular forms and every word ── */
  const sing = await E(() => {
    const W = window.kdpCover.splitPanel.words;
    return [W.found({ text: 1, pictures: 1, shapes: 1 }), W.found({ text: 0, pictures: 0, shapes: 2 }), W.shadows(1), W.baked(1), W.baked(2), W.imported({ text: 1, pictures: 1, shapes: 1 }),
      W.imported({ text: 2, pictures: 0, shapes: 0 }), W.replaceBody(1), W.replaceBody(14), W.spine({ pdfPages: 1, bookPages: 54 }), W.marks(['pen']), W.marks(['title', 'titlerest', 'subtitle', 'pen']), W.marks([]), W.shadows(0), W.baked(0),
      W.file({ pages: 1, w: 12.38, h: 9.3, bleed: true }), W.file({ pages: 1, w: 12.2, h: 9, bleed: false }), W.file({ pages: 3, w: 12.45, h: 9.25, bleed: true }),
      W.pages({ n: 2 }), W.size({ pdf: { w: 12.38, h: 9.26 }, cover: { w: 12.45, h: 9.25 } }), W.front(), W.bleed(),
      W.found({ text: 2, pictures: 1, shapes: 0 }), W.found({ text: 0, pictures: 3, shapes: 1 }), W.found({ text: 0, pictures: 0, shapes: 0 }), W.margins && W.margins(),
      W.imported({ text: 3, pictures: 0, shapes: 1 }), W.imported({ text: 0, pictures: 1, shapes: 0 }), W.imported({ text: 0, pictures: 0, shapes: 0 })];
  });
  const singWant = ['Found 1 text piece, 1 picture and 1 shape.', 'Found 2 shapes.', '1 Canva shadow will be removed.',
    '1 part was kept as a picture because 09 can’t edit it.', '2 parts were kept as pictures because 09 can’t edit them.', 'Cover imported: 1 text layer, 1 picture and 1 shape.',
    'Cover imported: 2 text layers.', 'Your 1 layer leaves the cover. Undo brings it back.', 'Your 14 layers leave the cover. Undo brings them back.',
    'Your PDF was made for 1 page. Your book has 54. We fit the back and front and adjust the spine. Check the spine before export.',
    'Pen name: matched to your book.', 'Title, subtitle, pen name: matched to your book.', '', '', '',
    '1 page · 12.38 × 9.3 in', '1 page · 12.2 × 9 in, no bleed', '3 pages · 12.45 × 9.25 in', 'We used page 1 of 2.',
    'This PDF is 12.38 × 9.26 in. Your cover is 12.45 × 9.25 in. We fitted it. Check the edges and the spine.',
    'This PDF has the front cover only. We put it on the front. Check the back and the spine.',
    'This PDF has no bleed. We stretched it to the bleed edge. Keep words and faces away from the edges.',
    'Found 2 text pieces and 1 picture.', 'Found 3 pictures and 1 shape.', '', MARGINS,
    'Cover imported: 3 text layers and 1 shape.', 'Cover imported: 1 picture.', 'Cover imported.'];
  sing.forEach((s, i) => ok(s === singWant[i], `word ${i + 1}: "${s}"`));

  /* ── 900 px: the tool and the panel over the cover ── */
  await page.setViewportSize({ width: 900, height: 728 });
  await CV.open(page, { design: 'band' });
  const t9 = await E(() => { const nav = document.querySelector('[data-tools]'), b = nav.querySelector('[data-tool="split"]'); const r = b.getBoundingClientRect(), n = nav.getBoundingClientRect(); return { vis: r.bottom <= n.bottom && r.height > 0, scroll: nav.scrollHeight <= nav.clientHeight }; });
  ok(t9.vis && t9.scroll, '900 px: the 7 tools fit without scroll');
  await page.click('[data-tool="split"]');
  const p9 = await E(() => { const p = document.querySelector('[data-panel]'); const r = p.getBoundingClientRect(); return { w: r.width, vis: getComputedStyle(p).display !== 'none' && r.width > 0, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }; });
  ok(p9.vis && p9.sw <= 900 && p9.sh <= 728, `900 px: the panel opens (${p9.w} px), no page scroll (${p9.sw} × ${p9.sh})`);
  await page.setViewportSize({ width: 1440, height: 900 });

  ok(CV.mockErrors().length === 0, `no mock errors${CV.mockErrors().length ? ': ' + CV.mockErrors().join(' | ') : ''}`);
  return log.join('\n');
};
