// Step 06 Write (v4 Create image, Part 2): a figure line in the real editor.
// A readable figure is a gray box with its caption, one with no caption shows its kind, a broken one says it can't be
// shown; none is editable, and nothing in a token becomes markup. Opening writes nothing. Typing next to a figure is
// saved with every token byte for byte (draft and version). The words count leaves the figures out. No Checks row comes
// from a figure at the end, and Show still marks the right words after a figure. Improve sends no token around a
// passage. Compare shows the caption, not the code. fromDomMap reads the real DOM as fromDom does.
// Nothing to press yet: no new button or menu (Part 5).
// Run: tests/browser/run.sh write t-fig-block.js
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (cond, msg) => log.push(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  const st = globalThis.__store;
  const g = (fn, arg) => page.evaluate(fn, arg);
  const until = (fn, arg, ms = 5000) => page.waitForFunction(fn, arg, { timeout: ms });
  const open = async (id, section) => {
    await page.goto(`http://127.0.0.1:5500/app/book.html?id=${id}&step=6&section=${section}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.wr-editor', { timeout: 10000 });
    await page.waitForSelector('.wr-ver, .wr-panel .wr-soon', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(300);
  };
  const txt = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => null);
  const caretAfter = (s) => g((s) => {
    const ed = document.querySelector('[data-editor]');
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const i = t.nodeValue.indexOf(s);
      if (i >= 0) { ed.focus(); const r = document.createRange(); r.setStart(t, i + s.length); r.collapse(true); const x = getSelection(); x.removeAllRanges(); x.addRange(r); return; }
    }
    throw new Error(`not in the editor: ${s}`);
  }, s);
  const writes = () => st.writes.filter((w) => w.table === 'section_drafts' || w.table === 'rpc');
  await page.setViewportSize({ width: 1440, height: 960 });

  // The tokens, made by the page's own code.
  await open(W1, st.s43);
  const tok = await g(() => {
    const F = window.kdpFigures;
    const steps = (caption) => ({ v: 1, kind: 'drawing', type: 'steps', items: ['Sit tall', 'Lift the arm', '<img src=x onerror="window.__hit=1">'], caption, alt: 'Three steps' });
    const good = F.encode(steps('Three moves <b onclick="x">for</b> a stiff neck'), 'a');
    return { good, bare: F.encode(steps(''), 'a'), broken: '{{figure:a.bm90LWpzb24}}' };
  });
  ok(Object.values(tok).every((t) => /^\{\{figure:a\.[\w-]+\}\}$/.test(t)), 'three tokens');

  const MD = ['## Before you start', 'Sit near the front of a **sturdy chair**. Breathe out slowly.', tok.good, '- Sit tall\n- Let your hands rest', tok.broken,
    '- Look ahead', '## Shoulder rolls', tok.bare, 'Studies show 37% of people feel looser. Then rest.', tok.good].join('\n\n');
  st.addVersion(st.s43, MD, 'manual');
  const before = writes().length;
  await open(W1, st.s43);

  // 1. What the author sees.
  const figs = await page.$$eval('[data-editor] .md-figure', (l) => l.map((e) => ({ text: e.textContent, edit: e.isContentEditable, tag: e.parentElement.hasAttribute('data-editor'), kids: e.childElementCount })));
  ok(figs.length === 4 && figs.every((f) => !f.edit && f.tag && f.kids === 0), `4 figures, each a block of its own that is not editable: ${figs.length}`);
  ok(figs[0].text === 'Three moves <b onclick="x">for</b> a stiff neck', `the caption, as plain text: "${figs[0].text}"`);
  ok(figs[1].text === "This figure can't be shown", `a broken one: "${figs[1].text}"`);
  ok(figs[2].text === 'Steps', `no caption: "${figs[2].text}"`);
  ok(!/\{\{figure/.test(await g(() => document.body.innerText)), 'no code of a figure anywhere on the page');
  ok(await g(() => !window.__hit && !document.querySelector('[data-editor] img, [data-editor] b')), 'nothing in a token became markup');
  const order = await page.$$eval('[data-editor] > *', (l) => l.map((e) => e.className === 'md-figure' ? 'FIG' : e.tagName).join(' '));
  ok(order === 'H2 P FIG UL FIG UL H2 FIG P FIG', `the order of the blocks: ${order}`);
  const look = await g(() => { const e = document.querySelector('.md-figure'), s = getComputedStyle(e), p = getComputedStyle(document.querySelector('.wr-editor p')); return [s.backgroundColor, s.borderTopStyle, e.getBoundingClientRect().width <= document.querySelector('.wr-editor').getBoundingClientRect().width, s.fontFamily !== p.fontFamily]; });
  ok(look[0] === 'rgb(248, 248, 246)' && look[1] === 'solid' && look[2] && look[3], `a plain gray box: ${look.join(' ')}`);

  // 2. Opening writes nothing, and the real DOM reads back as the stored text, in both walks.
  const read = await g(() => { const ed = document.querySelector('[data-editor]'); return [window.kdpMarkdown.fromDom(ed), window.kdpMarkdown.fromDomMap(ed).md]; });
  ok(read[0] === MD, 'fromDom gives the stored text byte for byte');
  ok(read[1] === MD, 'fromDomMap gives the same');
  ok(writes().length === before, 'opening the section writes nothing');
  const words = await txt('[data-words]');
  const plain = MD.replace(/\{\{figure:[^}]*\}\}/g, '');
  ok(words.startsWith(`${st.count(plain)} /`), `the words without the figures: "${words}" (${st.count(plain)})`);

  // 3. Typing right before and right after a figure: the draft and the version keep every token.
  await caretAfter('Breathe out slowly.');
  await page.keyboard.type(' Smile.');
  await caretAfter('Look ahead');
  await page.keyboard.type(' now');
  await until(() => document.querySelector('[data-saved-line]') && document.querySelector('[data-saved-line]').dataset.state === 'saved', null, 5000).catch(() => {});
  await page.waitForTimeout(1200);
  const want = MD.replace('Breathe out slowly.', 'Breathe out slowly. Smile.').replace('Look ahead', 'Look ahead now');
  ok((st.drafts[st.s43] || {}).content === want, 'autosave: the draft is the old text with only the typed words added');
  await page.click('[data-save-version]');
  await page.waitForFunction(() => /Saved as v/.test(document.querySelector('[data-foot]').innerText), null, { timeout: 5000 });
  const saved = st.writes.filter((w) => w.fn === 'save_version').pop();
  ok(saved && saved.body.p_content === want, 'Save version: the same text, byte for byte');

  // 4. Checks: a figure at the end is no "ends mid-sentence", no row comes from a token, and Show marks the right words.
  await page.click('[data-tab="checks"]');
  await page.waitForSelector('.wr-panel .wr-chk', { timeout: 5000 });
  await page.waitForTimeout(500);
  const rows = await page.$$eval('[data-chk-row]', (l) => l.map((e) => e.dataset.chkRow));
  ok(!rows.includes('ending'), `no "ends mid-sentence" row: ${rows.join(' ')}`);
  ok(!/figure|eyJ/i.test(await txt('.wr-panel')), 'no word of a token in the Checks tab');
  const show = await page.$('[data-chk-show]');
  const at = show ? await show.getAttribute('data-chk-show') : null;
  ok(!!at && want.slice(...at.split(':').map(Number)).includes('37%'), `a number after three figures is found at its place: ${at}`);
  if (show) await show.click();
  await page.waitForTimeout(300);
  const sel = await g(() => getSelection().toString().replace(/\s+/g, ' ').trim());
  ok(!!at && sel === want.slice(...at.split(':').map(Number)).trim(), `Show marks it in the editor: "${sel}"`);

  // 5. Improve on the words between two figures: no token in the passage or in the text around it.
  await g(() => {
    const ed = document.querySelector('[data-editor]');
    ed.focus();
    const t = [...ed.querySelectorAll('p')].pop().firstChild;
    const r = document.createRange();
    r.setStart(t, 5); r.setEnd(t, 12);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  });
  await page.waitForSelector('[data-imp-float]', { timeout: 3000 });
  await page.click('[data-imp-float]');
  await page.waitForSelector('[data-imp-menu]', { timeout: 3000 });
  await page.click('[data-imp-act="edit_format"]');
  await until(() => window.__imp.requests.length === 1);
  const body = await g(() => window.__imp.requests[0].body);
  ok(/^Studies show/.test(body.selection) && !/figure:/.test(JSON.stringify(body)), `Improve sends no token: ${JSON.stringify([body.before, body.selection, body.after]).slice(0, 160)}`);
  const i = want.indexOf(body.selection);
  ok(i > 0 && (body.before === '' || want.slice(0, i).trim().endsWith(body.before)) && (body.after === '' || want.slice(i + body.selection.length).trim().startsWith(body.after)),
    'and the server still finds the place');
  await g(() => window.__imp.reply(200, { stage: 'section_improve', action: 'edit_format', unchanged: true }));
  await page.waitForTimeout(300);

  // 6. Compare shows the caption and the labels, never the code.
  await page.click('[data-tab="versions"]');
  await page.waitForSelector('[data-compare]', { timeout: 5000 });
  await page.click('[data-compare]');
  await page.waitForFunction(() => { const b = document.querySelector('.wr-cmp[open] .wr-cmp-body'); return b && !b.querySelector('.skel') && b.innerText.trim(); }, null, { timeout: 5000 });
  const cmp = await g(() => { const b = document.querySelector('.wr-cmp-body'); return { text: b.innerText, img: !!b.querySelector('img') }; });
  ok(!/\{\{figure|eyJ/.test(cmp.text) && /stiff neck/.test(cmp.text) && !cmp.img, 'Compare: the caption, no code, no markup');
  await page.click('.wr-cmp [data-close]');

  // 7. The one new button is the toolbar's Insert figure (Part 5a). The figure itself has none before Part 6.
  const news = await g(() => [...document.querySelectorAll('button,[role="menuitem"]')].map((b) => `${b.innerText} ${b.getAttribute('aria-label') || ''}`.trim()).filter((t) => /create image|figure/i.test(t)));
  ok(news.join('|') === 'Insert figure', `Insert figure is the only new button (${news.join('|')})`);

  return log.join('\n');
};
