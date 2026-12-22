// STOP 7 pictures of own pictures and Change picture (v3 stage 3 Part 7, design 99e). Not checks; never in a sweep.
// Needs SHOTS (run.sh sets it): tests/browser/shots/aplus/p7-<name>-1440.png and -900.png, one per state:
//   card 13: 13-own (the ticks off), 13-own-on (both ticks), 13-small, 13-type, 13-big (the errors), 13-crop,
//            13-uploading, 13-failed; card 16: 16-book (a tile picked), 16-nobio (a tile that is off), 16-making
//   card 14: 14-missing (the module card); card 17: 17-full; card 18: 18-words (a pick asks for its tick),
//   module: 13-card (an own picture on the page), 16-author and 16-spread (made from the book)
//   the editor's Upload panel: ed-off, ed-on, ed-ask, ed-full, ed-own (an own picture under a text)
// 09's remove question (card 14) is tests/browser/cover/t-shots-p7.js.
const test = async page => {
  const out = [], st = globalThis.__store, d = st.d;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  let W = 1440;
  const shot = async (name, el) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    const path = `${SHOTS}/p7-${name}-${W}.png`;
    if (el) await (await page.$(el)).screenshot({ path, animations: 'disabled' }); else await page.screenshot({ path, animations: 'disabled' });
    out.push(`p7-${name}-${W}.png`);
  };
  const DLG = 'dialog[data-ap-dialog="change"]';
  const errShown = () => page.waitForSelector('[data-apc-err]', { timeout: 8000 });
  AP.buildBook();
  const desk = Object.assign(AP.asset(1, 'upload', 'Desk.png'), { width: 1940, height: 1200 }), icon = AP.asset(2, 'upload', 'Icon.png');
  const pix = Object.assign(AP.asset(3, 'pixabay', null), { width: 1940, height: 1200, rights_at: null, credit: { author: 'Ana P', url: 'https://pixabay.com/' } });

  for (W of [1440, 900]) {
    globalThis.__modes = {};
    await page.setViewportSize({ width: W, height: 900 });
    d.uploads = [desk, icon, pix]; d.pictures = 214; d.row = null; d.history = [];
    const bio = d.book.bio_text;
    d.book.bio_text = '';
    await AP.prep(page, (m) => { Object.assign(m[1].pics[0], { layers: [], made: null, own: { asset: 'e9e9e9e9-0000-4000-8000-000000000009', no_words_at: '2026-12-01T00:00:00Z' } }); });
    await shot('14-missing', '[data-ap-module]:nth-child(2)');

    await AP.change(page, 1, 'book');
    await shot('16-nobio', DLG);
    await page.click('[data-ap-dlg-cancel]');
    d.book.bio_text = bio;
    await AP.open(page);
    await AP.change(page, 1, 'book');
    await page.click('[data-apc-kind="page_spread"]');
    await shot('16-book', DLG);
    await page.click('[data-apc-use]');
    await page.waitForSelector('[data-apc-busy]');
    await shot('16-making', DLG);
    await AP.gone(page).catch(() => {});
    await page.waitForFunction(() => !document.querySelector('dialog[data-ap-dialog]'), null, { timeout: 15000 });
    await AP.drawn(page);
    await shot('16-spread', '[data-ap-module]:nth-child(1)');
    await AP.change(page, 3, 'book');
    await page.click('[data-apc-kind="author"]'); await page.click('[data-apc-use]');
    await AP.gone(page); await AP.drawn(page);
    await shot('16-author', '[data-ap-module]:nth-child(3)');

    await AP.change(page, 4, 'own');
    await page.waitForFunction(() => document.querySelectorAll('[data-apc-asset] img').length >= 2, null, { timeout: 5000 });
    await shot('13-own', DLG);
    await AP.ticks(page);
    await shot('13-own-on', DLG);
    for (const [name, o] of [['13-small', { w: 640, h: 400 }], ['13-type', { raw: 'x', name: 'a.txt' }], ['13-big', { w: 1200, h: 900, pad: 10485760 }]]) {
      await AP.give(page, '[data-apc-file]', o); await errShown();
      await shot(name, DLG);
      await page.click('[data-apc-tab="book"]'); await page.click('[data-apc-tab="own"]');
    }
    await AP.give(page, '[data-apc-file]', { w: 2400, h: 1600 });
    await AP.step(page, 'crop');
    await shot('13-crop', DLG);
    globalThis.__modes = { uploadFail: 1, uploadSlow: 1200 };
    await page.click('[data-apc-use]');
    await page.waitForSelector('[data-apc-busy]');
    await shot('13-uploading', DLG);
    await errShown();
    await shot('13-failed', DLG);
    globalThis.__modes = { assetsFull: true };
    await page.click('[data-apc-retry]');
    await page.waitForSelector('[data-apc-open-uploads]', { timeout: 8000 });
    await shot('17-full', DLG);
    globalThis.__modes = {};
    await page.click('[data-apc-use]');
    await AP.gone(page); await AP.drawn(page);
    await shot('13-card', '[data-ap-module]:nth-child(4)');
    await AP.change(page, 5, 'own');
    await page.waitForSelector(`[data-apc-asset="${pix.id}"] img`, { timeout: 5000 });
    await page.click(`[data-apc-asset="${pix.id}"]`);
    await AP.step(page, 'words');
    await shot('18-words', DLG);
    await page.click('[data-ap-dlg-cancel]');

    // The editor, on the own picture of module 04.
    await AP.saved(page);
    await AP.edit(page, 4);
    await page.waitForFunction(() => window.kdpAplusPage._debug().editor.ownState === 'ready', null, { timeout: 8000 });
    await AP.tool(page, 'text'); await page.click('[data-add-text="heading"]');
    await shot('ed-own');
    await AP.tool(page, 'upload');
    await page.waitForFunction(() => document.querySelectorAll('[data-ape-panel] [data-add-asset] img').length >= 3, null, { timeout: 5000 });
    const P = '[data-ape-panel]';
    await shot('ed-off', P);
    await page.click(`${P} [data-add-asset="${desk.id}"]`);
    await shot('ed-ask', P);
    await page.click('[data-ape-ask-cancel]');
    await page.check(`${P} [data-ape-rights]`); await page.check(`${P} [data-ape-nowords]`);
    await shot('ed-on', P);
    globalThis.__modes = { assetsFull: true };
    await AP.give(page, `${P} [data-ape-file]`, { w: 1200, h: 900 });
    await page.waitForSelector('[data-ape-open-uploads]', { timeout: 6000 });
    await shot('ed-full', P);
    globalThis.__modes = {};
    await AP.saved(page).catch(() => {});
  }
  return out.join('\n');
};
