// STOP 7 pictures of 09 (v3 stage 3 Part 7, design 99e card 14): the remove question when A+ Content uses the picture too,
// and the old question when it does not. Not checks; never in a sweep.
//   tests/browser/shots/cover/p7-09-remove-1440.png, p7-09-remove-old-1440.png, and the same at 900
const test = async page => {
  const out = [], st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await CV.open(page, { design: 'band' });
  await PIC.ready(page);
  await PIC.make(page, 'a', { w: 900, h: 600, type: 'image/jpeg', name: 'desk.jpg' });
  await PIC.pick(page, 'a'); await PIC.idle(page); await PIC.drawn(page);
  await CV.settled(page, 'saved');
  const desk = st.assets.find((a) => a.name === 'desk.jpg');
  for (const W of [1440, 900]) {
    await page.setViewportSize({ width: W, height: 900 });
    if (W === 900) { await page.waitForTimeout(200); await page.click('[data-tool="images"]'); }   // narrow: the panel opens over the cover
    for (const [name, aplus] of [['p7-09-remove', [{ book_id: FIX.BOOK, modules: [{ pics: [] }, { pics: [{ own: { asset: desk.id, no_words_at: null }, layers: [] }] }] }]], ['p7-09-remove-old', []]]) {
      st.aplus = aplus;
      await page.click(`[data-up-x="${desk.id}"]`);
      await page.waitForSelector('[data-uprm-go]');
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${SHOTS}/${name}-${W}.png`, animations: 'disabled' });
      out.push(`${name}-${W}.png`);
      await page.click('[data-uprm-cancel]');
      await page.waitForFunction(() => !document.querySelector('[data-uprm]'));
    }
  }
  return out.join('\n');
};
