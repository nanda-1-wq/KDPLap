// STOP 9 pictures of the other modules (v3 stage 3 Part 9; design 99e cards 15, 16, 18 and 20). Not checks; never in a
// sweep. Needs SHOTS (run.sh sets it): tests/browser/shots/aplus/p9-<name>-1440.png and -900.png:
//   card 16: add (the window), add-end (scrolled to its end)
//   card 15: left, right, three, overlay-dark, overlay-light, text; three-empty and overlay-empty as Add makes them; page
//   card 18 and 20: ed-600 (one of three, with the "No words" box), ed-1940
const test = async page => {
  const out = [], st = globalThis.__store;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  let W = 1440;
  const shot = async (name, el, full) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(120);
    const path = `${SHOTS}/p9-${name}-${W}.png`;
    if (el) await (await page.$(el)).screenshot({ path, animations: 'disabled' }); else await page.screenshot({ path, animations: 'disabled', fullPage: !!full });
    out.push(`p9-${name}-${W}.png`);
  };
  const S = (id, x, y, w, h, fill, kind = 'rect') => ({ id, type: 'shape', kind, x, y, w, h, fill, rot: 0, op: 100 });
  const sq = (bg, a, b) => ({ bg, layers: [S(1, 90, 90, 420, 420, a, 'ellipse'), S(2, 210, 210, 180, 180, b)] });
  const M = (n) => `[data-ap-module="mod-${n}"]`;
  const words = (heading, body) => ({ text: { heading, body } });
  for (W of [1440, 900]) {
    st.d.row = null; st.d.history = [];
    await page.setViewportSize({ width: W, height: 900 });
    await AP.mods(page, [
      AP.mod('single_left', 1, words('Start tonight', 'Pick one small block of time. Put your notes where you can see them. Stop when the timer rings.'), [{ ...sq('#F4EFE6', '#14213D', '#E8B04B'), alt: 'A round navy sign with a gold square' }]),
      AP.mod('single_right', 2, words('Keep it small', 'Ten minutes a day is enough to begin.'), [sq('#E7ECEF', '#274C77', '#FFFFFF')]),
      AP.mod('three_images', 3, {}, [{ ...sq('#14213D', '#E8B04B', '#14213D'), text: { heading: 'Plan', body: 'Pick the block.' }, alt: 'A gold circle' }, { ...sq('#274C77', '#FFFFFF', '#274C77'), text: { heading: 'Study', body: 'Ten minutes, one topic.' } }, sq('#3B5249', '#F4EFE6', '#3B5249')]),
      AP.mod('image_overlay', 4, words('Small steps, every day', 'A calm plan for people who study after work.'), [{ bg: '#274C77', layers: [S(1, 80, 80, 440, 440, '#E8B04B', 'ellipse'), S(2, 1420, 120, 360, 360, '#14213D')] }]),
      AP.mod('standard_text', 5, words('Why ten minutes', 'A short block is easy to start. It is also easy to do again tomorrow.'))
    ]);
    await AP.drawn(page);
    await shot('left', M(1));
    await shot('right', M(2));
    await shot('three', M(3));
    await shot('overlay-dark', M(4));
    await page.click(`${M(4)} [data-ap-look="light"]`);
    await AP.saved(page);
    await shot('overlay-light', M(4));
    await shot('text', M(5));

    await page.click('[data-ap-picture="pic-3-1"] [data-ap-edit]');
    await AP.edReady(page);
    await AP.tool(page, 'text');
    await page.click('[data-add-text="heading"]');
    await page.waitForSelector('[data-ape-banner="nowords"]');
    if (W === 900) await page.evaluate(() => window.scrollTo(0, 0));
    await shot('ed-600');
    await page.click('[data-ape-undo]');
    await page.click('[data-ape-done]');
    await AP.drawn(page);
    await page.click(`${M(4)} [data-ap-edit]`);
    await AP.edReady(page);
    await shot('ed-1940');

    await AP.mods(page, []);
    await AP.addType(page, 'three_images');
    await AP.addType(page, 'image_overlay', 'dark');
    await shot('three-empty', '[data-ap-module]:nth-child(1)');
    await shot('overlay-empty', '[data-ap-module]:nth-child(2)');
    await page.click('[data-ap-add]');
    await AP.dialog(page, 'add');
    await shot('add');
    await page.$eval('dialog[data-ap-dialog]', (d) => { d.scrollTop = d.scrollHeight; });
    await shot('add-end');
  }
  return out.join('\n');
};
