// v4 Create image, Part 8a: an A+ page picture of a book with a figure that is taller than a page. It uses the same PDF as
// 08, so it cannot be made: the dialog names the figure, nothing is saved. When it fits, the picture is made.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  AP.buildBook();
  st.d.pictures = 20;
  await AP.prep(page);
  st.writes.length = 0; st.storage.length = 0;
  const token = (f) => page.evaluate((x) => kdpFigures.encode({ v: 1, kind: 'drawing', alt: 'x', ...x }, 'm'), f);
  const s = st.exp.chapters.find((c) => c.kind === 'chapter').sections[0], plain = s.version.content, was = JSON.stringify(AP.pic(3));
  s.version.content = `${plain}\n\n${await token({ type: 'comparison', caption: 'W'.repeat(200), items: Array.from({ length: 6 }, () => Array(4).fill('W'.repeat(80))) })}`;
  await AP.change(page, 4, 'book');
  await page.click('[data-apc-kind="page_spread"]');
  await page.click('[data-apc-use]');
  await page.waitForSelector('[data-apc-err]', { timeout: 20000 });
  const e = await AP.txt(page, '[data-apc-err]');
  ok(/Figure 1\.1 is taller than a page\. Make its words shorter, or remove one entry\./.test(e), `the words: ${e}`);
  ok(!st.writes.length && !st.storage.length && JSON.stringify(AP.pic(3)) === was, 'nothing was saved, nothing was uploaded');

  s.version.content = `${plain}\n\n${await token({ type: 'steps', caption: 'Small', items: ['One', 'Two'] })}`;
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  await AP.change(page, 4, 'book');
  await page.click('[data-apc-kind="page_spread"]');
  await page.click('[data-apc-use]');
  await page.waitForFunction(() => !document.querySelector('dialog[data-ap-dialog]') || document.querySelector('[data-apc-err]'), null, { timeout: 20000 });
  ok(!(await page.$('[data-apc-err]')), 'it fits: the picture is made');
  await AP.saved(page);
  ok(AP.pic(3).made.template === 'page_spread' && st.d.uploads.length === 1, 'and kept');
  AP.allowList(ok);
  return log.join('\n');
};
