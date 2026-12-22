// v3 stage 3 Part 11a: the whole-stage check. Markup in every text the A+ page shows (the book, 03, 05's chapters, a
// competitor, a module's words, an alt text, a text layer, a picture's name in Uploads, the AI's words, angles and codes)
// stays text: no tag, no handler, nothing runs. On the way, every control that is drawn is at least 44 px high.
const test = async page => {
  const { log, ok } = AP.log(), st = globalThis.__store;
  const H = '"><img src=x onerror="window.__bad=1"><script>window.__bad=1</script>\'`';
  const S = '"><img src=x onerror=window.__bad=1>';   // where 100 or fewer characters fit
  await page.setViewportSize({ width: 1440, height: 900 });

  /** Nothing of the text became markup, and every visible control is 44 px high (09's own narrow Layers buttons are 44 high too). */
  const look = async (where) => {
    const r = await page.evaluate(() => {
      const el = [...document.querySelectorAll('.book-content *, .book-head *, dialog *, body *')];
      const on = el.filter((e) => [...e.attributes].some((a) => /^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)));
      const box = document.querySelector('dialog[open]') || document.querySelector('[data-ap-state], [data-ape]') || document.body;
      const small = [...box.querySelectorAll('button, a[href], textarea, select, input:not([type="hidden"])')].filter((e) => {
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height || getComputedStyle(e).visibility === 'hidden' || e.type === 'file') return false;
        const hit = e.closest('label') ? e.closest('label').getBoundingClientRect().height : 0, a = getComputedStyle(e, '::after');
        const more = a.content !== 'none' && a.position === 'absolute' ? parseFloat(a.height) || 0 : 0;
        return Math.max(b.height, hit, more) < 43.99;
      }).map((e) => `${e.tagName}.${e.className}[${(e.getAttribute('aria-label') || e.innerText || '').slice(0, 30)}] ${Math.round(e.getBoundingClientRect().height)}`);
      return { bad: window.__bad || 0, img: document.querySelectorAll('img[src="x"]').length, on: on.length,
        script: [...document.scripts].filter((s) => /__bad/.test(s.textContent)).length, small };
    });
    ok(!r.bad && !r.img && !r.on && !r.script, `${where}: the text stays text (${JSON.stringify({ ...r, small: undefined })})`);
    ok(!r.small.length, `${where}: every control is 44 px high (${r.small.slice(0, 5).join(' | ')})`);
  };

  /* ── The page ── */
  Object.assign(st.d.book, { title: `Study ${S}`, subtitle: H, pen_name: S, bio_text: H });
  Object.assign(st.d.positioning, { one_sentence: H, reader_promise: H, approach: H, selling_points: [S, S, S, S, S], focus_tags: [S] });
  st.d.chapters.forEach((c) => { c.title = `${c.title} ${S}`; });
  st.d.competitors = [{ title: `Other ${S}`, author: S }];
  st.d.uploads = [Object.assign(AP.asset(1, 'upload', `photo ${S}.png`), { width: 2400, height: 1600 })];
  await AP.open(page);
  await AP.saved(page);
  await look('the first visit, made from the book');

  const text = { id: 2, type: 'text', src: null, text: H, x: 40, y: 120, w: 500, size: 40, color: '#FFFFFF', font: 'Inter', weight: 600 };
  st.d.row.modules = [
    AP.mod('image_header', 1, { text: { heading: S, body: H } }, [AP.good(970, 600, { alt: S, layers: [AP.fill(970, 600), text] })]),
    AP.mod('image_overlay', 2, { text: { heading: S, body: `Buy now ${H}` } }, [AP.good(970, 300, { alt: `Buy ${S}` })]),
    AP.mod('three_images', 3, {}, [0, 1, 2].map(() => AP.good(300, 300, { alt: S, text: { heading: S, body: H } }))),
    AP.mod('standard_text', 4, { text: { heading: `Free ${S}`, body: `Order today ${H}` } })
  ];
  await AP.open(page);
  const f = await AP.found(page);
  ok(f.some((r) => /buy now/i.test(r[2])) && (await page.inputValue('[data-ap-module]:nth-child(2) [data-ap-heading]')) === S, `the rules read the hostile texts, and the fields hold them as typed (${f.length} rows)`);
  await look('the cards and KDP’s A+ rules');
  await page.click('[data-ap-rule="buy"] [data-ap-mark]');
  await AP.saved(page);
  await look('marked as OK');

  /* ── The dialogs ── */
  await page.click('[data-ap-module]:nth-child(4) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await look('Remove');
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  await page.click('[data-ap-add]');
  await AP.dialog(page, 'add');
  await look('Add module');
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  await AP.change(page, 1, 'book');
  await look('Change picture, from your book');
  await page.click('[data-apc-tab="own"]');
  await page.waitForSelector('[data-apc-asset]');
  await look('Change picture, Uploads');
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);

  /* ── The editor ── */
  await AP.edit(page, 1);
  await AP.tool(page, 'layers');
  await look('the editor, Layers');
  await AP.tool(page, 'book');
  await look('the editor, Book');
  await page.click('[data-step-title]').catch(() => {});
  await AP.open(page);

  /* ── The AI's words ── */
  const role = (o) => Object.assign({ headline: S, line: H, items: [], alt: S, prompt: H, unsourced: [S, H] }, o);
  const card = () => ({ title: S, line: S });
  st.reply = { stage: 'aplus_words', angles: [H, S], roles: { promise: role(), method: role({ items: [card(), card(), card()] }), benefits: role({ items: [card(), card(), card(), card()] }),
    inside: role({ items: [{ chapter: 1, line: S }] }), change: role() } };
  st.d.row = null;
  await AP.open(page);
  await AP.saved(page);
  await AP.draft(page);
  await look('the AI’s words');
  globalThis.__modes = { genError: { status: 400, error: H } };
  await page.click('[data-ap-draft-cancel], [data-ap-draft-close]');
  await AP.draft(page, 'error');
  await look('an error of the server');
  AP.allowList(ok);
  return log.join('\n');
};
