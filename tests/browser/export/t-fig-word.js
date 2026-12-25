// v4 Create image, Part 8b: the export dialog with figures, on the Books page and on the book page. The real download is
// opened: 11 pictures with the ids 1 to 11, captions, the numbers, no code, no id of the app. The font
// is the one of 08's style, or Classic before 08 was opened, and 08's row is only read. The step "Drawing the figures".
// A font, the icon set or a picture that fails: the reason, Try again and Markdown, no file, no record. Cancel while a
// font loads: no file. The Markdown needs nothing, and an alt text that is the caption is written once.
// Run: tests/browser/run.sh export t-fig-word.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => E11.check(out, name, !!cond, got);
  const S = () => globalThis.__store, D = async () => (await page.locator('.exp-dialog').innerText()).replace(/\s+/g, ' ').trim();
  const headers = { 'access-control-allow-origin': '*' };
  const net = { fonts: 0, icons: 0, format: 0, noFont: false, noIcons: false, hold: null, style: null, formatFail: false };
  const ctx = page.context();
  let downloads = 0;
  page.on('download', () => { downloads++; });

  async function open(where) {
    globalThis.__modes = {};
    await setupE11(page);
    await ctx.route(/^https:\/\/(cdn\.jsdelivr\.net\/npm|unpkg\.com)\/(@expo-google-fonts\/[^/]+)\/(.+)$/, async (r) => {
      net.fonts++;
      if (net.hold) await net.hold;
      const m = /(@expo-google-fonts\/[^/]+)\/(.+)$/.exec(r.request().url());
      return net.noFont ? r.abort() : r.fulfill({ path: `${CACHE}/format/${m[1]}/${m[2]}`, contentType: 'font/ttf', headers });
    });
    await ctx.route('**/js/cover/icon-set.js*', (r) => { net.icons++; return net.noIcons ? r.abort() : r.continue(); });
    await ctx.route('**/rest/v1/rpc/format_json', (r) => {
      if (r.request().method() === 'OPTIONS') return r.fallback();
      net.format++;
      return r.fulfill({ status: net.formatFail ? 500 : 200, contentType: 'application/json', headers, body: JSON.stringify(net.formatFail ? { message: 'mock: format down' } : { book: { id: E11.B1 }, settings: net.style ? { style: net.style } : null, key: 'k', now: new Date().toISOString() }) });
    });
    await page.goto(`${E11.base}/app/${where === 'books' ? 'dashboard.html' : `book.html?id=${E11.B1}&step=1`}`, { waitUntil: 'domcontentloaded' });
    await page.addScriptTag({ url: '/tests/fixtures/figure-sheet.js' });
    const lines = await page.evaluate(() => figureSheet.NORMAL.map((f) => kdpFigures.encode(f, 'm')));
    const s = S().exportData[E11.B1].chapters.flatMap((c) => c.sections).find((x) => x.id === 's21');
    s.version.content = `Words before.\n\n${lines.join('\n\n')}\n\nWords after.`;
    if (where === 'books') {
      await page.locator(`[data-book-menu="${E11.B1}"]`).click({ timeout: 10000 });
      await page.locator('#bookMenu [data-action="export"]').click();
    } else {
      await page.locator('[data-next]').waitFor({ timeout: 10000 });
      await page.evaluate((id) => kdpExport.open(id, { opener: document.querySelector('[data-next]') }), E11.B1);
    }
    await page.locator('.exp-dialog [data-exp-go]').waitFor({ timeout: 10000 });
  }
  const go = () => page.locator('.exp-dialog [data-exp-go]').click();
  /** The last Word file: the counts, the texts, and a mark of its pictures. */
  const read = () => page.evaluate(async () => {
    const { unzip } = await import('/tests/lib/unzip.js');
    const blob = window.__blobs[window.__blobs.length - 1], w = await unzip(await blob.arrayBuffer()), xml = w.get('word/document.xml');
    return { size: blob.size, pics: [...w.keys()].filter((n) => /media\/.+\.png$/.test(n)).sort().join(), drawings: xml.split('<w:drawing>').length - 1,
      caps: [...xml.matchAll(/w:val="FigureCaption"[\s\S]*?<w:t[^>]*>(Figure [\d.]+)/g)].map((m) => m[1]).join(), alts: [...xml.matchAll(/<wp:docPr [^>]*descr="([^"]*)"/g)].every((m) => m[1].length > 5), ids: [...xml.matchAll(/<wp:docPr id="([^"]*)"/g)].map((m) => m[1]).join(),
      code: [...w.values()].some((t) => t.includes('{{figure')), id: [...w.values()].some((t) => /b1b1b1b1-0000|s21|v-s21/.test(t)), wide: Math.max(...[...xml.matchAll(/<wp:extent cx="(\d+)"/g)].map((m) => m[1] / 12700)) };
  });
  const exportNow = async () => { const [f] = await Promise.all([page.waitForEvent('download', { timeout: 25000 }), go()]); await page.locator('.exp-dialog [data-exp-done]').waitFor({ timeout: 10000 }); return f.suggestedFilename(); };
  const again = async () => { await page.locator('.exp-dialog [data-exp-again]').click(); await page.locator('.exp-dialog [data-exp-go]').waitFor(); };

  /* 1. Both pages. */
  await page.setViewportSize({ width: 1440, height: 900 });
  const seen = {};
  for (const where of ['books', 'book']) {
    Object.assign(net, { fonts: 0, icons: 0, format: 0, style: null });
    await open(where);
    const reads = net.format;
    const name = await exportNow(), f = await read(), rows = S().exports.length;
    ok(`${where}: the .docx downloads`, name === 'chair-yoga-for-seniors-over-60.docx', name);
    ok(`${where}: 11 pictures and captions, Figure 2.1 to 2.11, each with an alt text`, f.drawings === 11 && f.pics.split(',').length === 11 && f.caps === Array.from({ length: 11 }, (_, i) => `Figure 2.${i + 1}`).join() && f.alts, f);
    ok(`${where}: every picture has its own id, 1 to 11`, f.ids === '1,2,3,4,5,6,7,8,9,10,11', f.ids);
    ok(`${where}: no code and no id of the app in the file; the width of the page`, !f.code && !f.id && f.wide <= 324.1 && f.wide > 322, f);
    ok(`${where}: 08 is read once and nothing is saved there; one record`, net.format === reads + 1 && rows === 1 && net.icons === 1, { reads: net.format - reads, rows, icons: net.icons });
    seen[where] = f.pics;
  }
  ok('the same pictures on both pages', seen.books === seen.book);

  /* 2. The font of 08's style; no row yet: Classic. */
  const kept = net.fonts;
  await again();
  net.style = 'classic';
  await exportNow();
  ok('no 08 settings yet: the pictures are the ones of Classic, and no font is asked again', (await read()).pics === seen.book && net.fonts === kept, { fonts: net.fonts, kept });
  await again();
  net.style = 'clean';
  await exportNow();
  ok("08's style: other pictures", (await read()).pics !== seen.book && net.fonts > kept);

  /* 3. The step, and Cancel while a font loads. */
  let free;
  net.hold = new Promise((r) => { free = r; });
  net.style = 'warm';
  await again();
  const was = downloads, rows = S().exports.length;
  await go();
  await page.waitForFunction(() => /Drawing the figures/.test((document.querySelector('.exp-dialog .is-now') || {}).textContent || ''), null, { timeout: 8000 });
  ok('the step "Drawing the figures" shows between reading and building', (await page.locator('.exp-steps li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').replace(/ ?Done/, '').trim()).join('|') === 'Loading the Word tool|Reading 10 sections|Drawing the figures|Building the file|Saving to your downloads', await page.locator('.exp-steps li').allInnerTexts());
  await page.locator('.exp-dialog [data-exp-cancel]').click();
  net.hold = null; free();
  await page.waitForTimeout(900);
  ok('Cancel: no file, no record, the dialog is ready again', downloads === was && S().exports.length === rows && await page.locator('.exp-dialog [data-exp-go]').isEnabled(), { downloads: downloads - was });

  /* 4. What fails. */
  async function fails(name, why, heal) {
    const n = downloads, r = S().exports.length;
    await go();
    await page.locator('.exp-dialog [data-exp-retry]').waitFor({ timeout: 20000 });
    const d = await D();
    ok(`${name}: the reason, Try again and Markdown`, d.includes(why) && await page.locator('.exp-dialog [data-exp-retry]').innerText() === 'Try again' && await page.evaluate(() => document.activeElement.matches('[data-exp-retry]')), d.slice(0, 300));
    ok(`${name}: no file and no record`, downloads === n && S().exports.length === r);
    await heal();
    await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.locator('.exp-dialog [data-exp-retry]').click()]);
    await page.locator('.exp-dialog [data-exp-done]').waitFor({ timeout: 10000 });
    ok(`${name}: Try again makes the file`, (await read()).drawings === 11);
  }
  await open('books');
  Object.assign(net, { style: 'modern', noFont: true });
  await fails('no font', "Error: we couldn't build the file. The font of the figures did not load. Check your connection. Try again. If it keeps failing, export Markdown.", () => { net.noFont = false; });
  await open('books');
  net.noIcons = true;
  await fails('no icon set', 'The icons of a figure did not load. Check your connection. Try again.', () => { net.noIcons = false; });
  await open('books');
  await page.evaluate(() => { window.__ctx = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = () => null; });
  await fails('no canvas', 'The picture of Figure 2.1 could not be made. Try again.', () => page.evaluate(() => { HTMLCanvasElement.prototype.getContext = window.__ctx; }));
  await open('books');
  net.formatFail = true;
  await fails("08's row cannot be read", "Error: we couldn't read your book.", () => { net.formatFail = false; });

  /* 5. Markdown, from the error: no picture, no font, no row of 08. */
  await open('books');
  Object.assign(net, { noFont: true, fonts: 0, icons: 0, format: 0, style: 'clean' });
  await go();
  await page.locator('.exp-dialog [data-exp-md]').waitFor({ timeout: 20000 });
  Object.assign(net, { fonts: 0, icons: 0, format: 0 });
  const [md] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.locator('.exp-dialog [data-exp-md]').click()]);
  await page.locator('.exp-dialog [data-exp-done]').waitFor();
  const text = await page.evaluate(() => window.__blobs[window.__blobs.length - 1].text());
  ok('Markdown instead: the numbers and the captions, no code, and nothing is loaded for it', md.suggestedFilename().endsWith('.md') && text.includes('\n\nFigure 2.1: ') && text.includes('\n\nFigure 2.11') && !text.includes('{{') && !net.fonts && !net.icons && !net.format, { fonts: net.fonts, icons: net.icons, format: net.format });
  ok('an alt text that is the caption is written once', text.split('Your evening study routine').length === 2 && text.includes('\n\nFigure 2.1: Your evening study routine\n\nFigure 2.2: '), text.slice(text.indexOf('Figure 2.1'), text.indexOf('Figure 2.1') + 200));
  net.noFont = false;

  /* 6. A book with no figure: 08 is not read, no font is asked, and the step is not there. */
  await open('books');
  S().exportData[E11.B1].chapters.flatMap((c) => c.sections).find((x) => x.id === 's21').version.content = 'Only words.';
  Object.assign(net, { fonts: 0, icons: 0, format: 0 });
  await exportNow();
  ok('no figure: nothing more is read or loaded', !net.fonts && !net.icons && !net.format && (await read()).drawings === 0, { fonts: net.fonts, icons: net.icons, format: net.format });
  return out.join('\n');
};
