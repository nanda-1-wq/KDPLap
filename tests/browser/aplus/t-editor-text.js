// v3 stage 3 Part 6: the text panel of 99b (the right panel while a text is selected): Font (09's list), Size in px,
// Weight, the amber "Too small on phones" note under 28 px with "Make it 28 px", Letter case with Sentence and Title
// Case only (no all caps anywhere), Color (the Colors panel), the rules of A+ on the edited text, and the phone view
// with the small text marked.
const test = async page => {
  const { log, ok } = AP.log();
  await page.setViewportSize({ width: 1440, height: 900 });
  // Module 02's heading at 22 px and in lower case; its first card title in capitals (caps on).
  let hid = null, cid = null;
  await AP.prep(page, (mods) => {
    const t = mods[1].pics[0].layers.filter((l) => l.type === 'text');
    Object.assign(t[0], { size: 22.63, text: 'keep what you learn' }); hid = t[0].id;
    Object.assign(t[1], { caps: true }); cid = t[1].id;
  });
  await AP.edit(page, 2);
  const L = async (id) => (await AP.ed(page)).layers.find((x) => x.id === id);

  // Nothing selected: the right panel has the phone view only.
  ok(!(await page.$('[data-ape-aside] [data-ape-textpanel]')) && !!(await page.$('[data-ape-aside] [data-ape-phone]')), 'nothing selected: no text panel, the phone view');

  // The heading selected: Text layer, its font, 22 px with an amber box, the note and Make it 28 px.
  await AP.pick(page, `[data-hit="${hid}"]`);
  const tp = await page.evaluate(() => { const a = document.querySelector('[data-ape-aside]');
    return { h: a.querySelector('h2').textContent, font: a.querySelector('[data-k="font"]').textContent.trim(), size: a.querySelector('[data-ape-size]').textContent.trim(), small: a.querySelector('[data-ape-size]').closest('[data-small]') ? true : false,
      note: (a.querySelector('[data-ape-small-note]') || {}).innerText || '', icon: !!(a.querySelector('[data-ape-small-note] svg')), btn: (a.querySelector('[data-ape-make28]') || {}).textContent || '' }; });
  ok(tp.h === 'Text layer' && tp.size === '22 px' && tp.small, `Text layer, 22 px, marked (${JSON.stringify(tp)})`);
  ok(/^Too small on phones\s+KDP rejects text that phones can’t read\. Use 28 px or more\./.test(tp.note) && tp.icon && tp.btn.trim() === 'Make it 28 px', `the amber note with an icon and its button (${tp.note})`);
  const ph0 = await page.$$eval('[data-ape-phone-mark]', (a) => a.length);
  ok(ph0 === 1, `the phone view marks the small text (${ph0})`);
  await page.click('[data-ape-make28]');
  let h = await L(hid);
  ok(Math.abs(h.size * 70 / 72 - 28) < 0.05 && !(await page.$('[data-ape-small-note]')) && (await page.textContent('[data-ape-size]')).trim() === '28 px', `Make it 28 px: 28 px, the note goes (${h.size} pt)`);
  ok((await page.$$('[data-ape-phone-mark]')).length === 0 && !(await page.$(`[data-ape-panel] [data-row="${hid}"] [data-ape-warn]`)), 'the phone view and the Layers row drop the mark');
  // The size buttons step as 09's (in pt), shown in px.
  await page.click('[data-ape-aside] [data-act="size-down"]');
  ok((await page.textContent('[data-ape-size]')).trim() === '26 px' && !!(await page.$('[data-ape-small-note]')), 'Smaller: 26 px, the note again');
  await page.click('[data-ape-make28]');

  // Letter case: two choices, no all caps; Title Case and Sentence change the words.
  const lc = await page.evaluate(() => ({ b: [...document.querySelectorAll('[data-ape-case]')].map((b) => b.textContent.trim()), hint: (document.querySelector('[data-ape-case-hint]') || {}).textContent,
    caps: document.querySelectorAll('[data-ape] [data-k="caps"], [data-ape] [data-act="caps"]').length, words: /all caps|ALL CAPS|Capitals/.test([...document.querySelectorAll('[data-ape] button')].map((b) => b.textContent + (b.getAttribute('aria-label') || '')).join(' ')) }));
  ok(lc.b.join() === 'Sentence,Title Case' && lc.hint === 'No all-caps option: KDP can reject strings of all-caps text.' && !lc.caps && !lc.words, `Sentence and Title Case only (${JSON.stringify(lc)})`);
  const pressed = () => page.$$eval('[data-ape-case]', (a) => a.map((b) => `${b.dataset.apeCase}:${b.getAttribute('aria-pressed')}`).join());
  await page.click('[data-ape-case="title"]');
  ok((await L(hid)).text === 'Keep What You Learn', `Title Case (${(await L(hid)).text})`);
  ok((await pressed()) === 'sentence:false,title:true', `the case the text is in is pressed: Title Case (${await pressed()})`);
  await page.click('[data-ape-case="sentence"]');
  ok((await L(hid)).text === 'Keep what you learn', `Sentence (${(await L(hid)).text})`);
  ok((await pressed()) === 'sentence:true,title:false', `the case the text is in is pressed: Sentence (${await pressed()})`);
  // A layer in capitals: a case choice turns capitals off.
  await AP.pick(page, `[data-hit="${cid}"]`);
  await page.click('[data-ape-case="sentence"]');
  ok((await L(cid)).caps === false, 'a case choice turns all caps off');
  // The helper on its own: acronyms stay, small words stay low in Title Case.
  const fx = await page.evaluate(() => { const c = window.kdpAplus.editor.letterCase; return [c('study ADHD habits for the busy mind', 'title'), c('STUDY TIPS. BUILD A ROUTINE', 'sentence'), c('the plan. it works for ADHD', 'sentence')]; });
  ok(fx.join(' | ') === 'Study ADHD Habits for the Busy Mind | Study tips. Build a routine | The plan. It works for ADHD', `letterCase (${fx.join(' | ')})`);

  // Font: 09's list (search, groups); a pick changes the layer's font; Weight lists that family's weights.
  await AP.pick(page, `[data-hit="${hid}"]`);
  await page.click('[data-ape-aside] [data-k="font"]');
  const fl = await page.evaluate(() => ({ q: document.querySelector('[data-ape-aside] [data-font-q]').placeholder, cats: [...document.querySelectorAll('[data-ape-aside] [data-cat]')].map((b) => b.textContent).join(), n: document.querySelectorAll('[data-ape-aside] [data-font]').length }));
  ok(/^Search \d+ free fonts$/.test(fl.q) && fl.cats === 'All,Serif,Sans,Display,Script,Mono' && fl.n > 100, `09's font list (${fl.q}, ${fl.n})`);
  await page.fill('[data-ape-aside] [data-font-q]', 'IBM Plex Sans');
  await page.click('[data-ape-aside] [data-font="IBM Plex Sans"]');
  await page.waitForFunction((id) => window.kdpAplusPage._debug().editor.layers.find((x) => x.id === id).font === 'IBM Plex Sans', hid, { timeout: 8000 });
  ok(true, 'a font pick changes the layer’s font');
  const ws = await page.$$eval('[data-ape-aside] [data-act="weight"] option', (a) => a.map((o) => o.textContent));
  ok(ws.length >= 1 && ws.includes('Regular'), `Weight lists the family's weights (${ws})`);

  // Color opens the Colors panel titled Text color.
  await page.click('[data-ape-aside] [data-ape-color]');
  ok((await page.textContent('[data-ape-panel] h2')) === 'Text color', 'Color opens Text color');

  // The rules of A+ run on the edited text: "Buy now" is a red rule on this layer, a free "yet" an amber one (the
  // "now" of "Buy now" is part of the red phrase, so it is not a note too: kdpAplusRules).
  await AP.pick2(page, `[data-hit="${hid}"]`);
  await page.waitForSelector('[data-ape] [data-edit]', { timeout: 3000 });
  await page.keyboard.press('End');
  await page.keyboard.type(' yet. Buy now');
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-ape-aside] [data-ape-finding]', { timeout: 3000 });
  const f = await page.$$eval('[data-ape-aside] [data-ape-finding]', (a) => a.map((x) => `${x.dataset.level}:${x.innerText.replace(/\s+/g, ' ').trim()}`));
  ok(f.some((x) => /^red:No buying words/.test(x)) && f.some((x) => /^amber:New, now and yet/.test(x)), `the rules on this layer (${f.join(' | ')})`);

  // The phone view: the picture drawn small (262 x 162, as 99b), with its words.
  const pv = await page.evaluate(() => { const c = document.querySelector('[data-ape-phone] canvas'), r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), hint: document.querySelector('[data-ape-phone-hint]').textContent, cap: document.querySelector('[data-ape-aside] [data-ape-phone-h]').textContent, painted: c.getContext('2d').getImageData(10, 10, 1, 1).data[3] }; });
  ok(pv.w === 262 && pv.h === 162 && pv.hint === 'About the size a phone shows it.' && pv.cap === 'Phone view' && pv.painted === 255, `the phone view (${JSON.stringify(pv)})`);

  await AP.saved(page);
  const t = AP.pic(1).layers.find((x) => x.id === hid);
  ok(/Buy now$/.test(t.text) && t.font === 'IBM Plex Sans' && Math.abs(t.size - 28.8) < 0.01, 'saved: the words, the font, 28 px');
  AP.allowList(ok);
  return log.join('\n');
};
