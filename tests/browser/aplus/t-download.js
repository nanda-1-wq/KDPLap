// v3 stage 3 Part 10: Download (99; 99d card 9). Off with an open red rule, with links; on after Mark as OK; the zip: its
// names in module order, each picture at KDP's size, RGB, under 2 MB, PNG or JPG by its own bytes, the text file as
// kdpAplusRules.textFile writes it. The lines of a run, the focus, the status line. Nothing is written by Download.
const test = async page => {
  const { log, ok } = AP.log(), st = globalThis.__store;
  const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` (${JSON.stringify(a)})`}`);
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. Off, with the rules to fix ── */
  const mods = [
    AP.mod('standard_text', 1, { text: { heading: 'A Bestselling Method', body: 'Get your copy today for free. Visit www.example.com now.' } }),
    AP.mod('single_left', 2, { text: { heading: 'Start Tonight', body: 'One small block.\nThen stop.' } }, [AP.good(600, 600, { layers: [AP.fill(600, 600, '#335577')] })]),
    AP.mod('three_images', 3, {}, ['#AA2222', '#22AA22', '#2222AA'].map((c) => AP.good(600, 600, { layers: [AP.fill(600, 600, c)] }))),
    AP.mod('image_overlay', 4, {}, [AP.good(1940, 600, { layers: [AP.fill(1940, 600, '#E8B04B')] })])
  ];
  await AP.mods(page, mods);
  let d = await AP.dl(page);
  const n = d.links.length;
  ok(!d.on && d.button === 'Download pictures and text (.zip)' && /^Fix \d rules first\.$/.test(d.wait) && n === 4 && /^See all \d$/.test(d.links[3]), `off: "${d.wait}" with 3 rules and See all (${JSON.stringify(d.links)})`);
  await page.click('[data-ap-dl-start]', { force: true });
  ok(await AP.status(page) === d.wait && (await AP.dl(page)).state === '' && await AZIP.count(page) === 0, 'a press says why and makes nothing');
  await page.click('[data-ap-dl-go]');
  ok(/^data-ap-(heading|body)/.test(await AP.focused(page)), `a link goes to its field (${await AP.focused(page)})`);
  await page.click('[data-ap-dl-all]');
  ok(await AP.focused(page) === 'data-ap-rules-title', 'See all goes to the rules card');
  while (await page.$('[data-ap-mark]')) await page.click('[data-ap-mark]');
  d = await AP.dl(page);
  ok(d.on && !d.wait && await AP.verdict(page) === 'ok: Ready to download', 'every red rule marked: Download is on');
  same(d.files, ['02-left-image.png', '03-three-images-1.png', '03-three-images-2.png', '03-three-images-3.png', '04-image-overlay.png', 'a-plus-text.txt'], 'the card lists the files');
  const hint = await AP.txt(page, '.ap-dl-files + .hint');
  ok(hint === 'PNG, or JPG when the PNG would be 2 MB or more. RGB, under 2 MB each. The text file has every alt text, headline and body text, in module order.', `the hint says what the files are (${hint})`);
  await page.waitForFunction(() => { const x = window.kdpAplusPage._debug(); return !x.dirty && x.save === 'saved'; });

  /* ── B. The run ── */
  const kept = JSON.stringify(st.d.row), rpcs = st.rpcs.length;
  st.writes.length = 0;
  const names = d.files, second = names[1].replace('.png', '');
  await AP.hold(page, second);
  await page.focus('[data-ap-dl-start]');
  await page.keyboard.press('Enter');
  await AP.held(page, second);
  same(await AP.all(page, '.ap-dl-steps li'), names.map((x, i) => `${x} ${i < 1 ? 'Done' : i === 1 ? 'Making…' : 'Waiting'}`), 'a line per file');
  ok((await AP.txt(page, '.pub-making')) === 'Making your files · 2 of 6' && (await page.$eval('.pub-bar span', (e) => e.style.width)) === '33%', '"Making your files · 2 of 6" and its bar');
  ok(await AP.status(page) === `Making your files. 2 of 6: ${names[1]}.` && await AP.focused(page) === 'data-ap-dl-title', `the status line says the file; the focus is on the title, not on Stop (${await AP.focused(page)})`);
  same((await AP.dl(page)).buttons, ['Stop'], 'only Stop can be pressed');
  await page.keyboard.press('Enter');
  ok((await AP.dl(page)).state === 'run', 'a second Enter stops nothing');
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), AP.release(page)]);
  await AP.zipEnd(page, 'done');
  ok(file.suggestedFilename() === 'micro-study-habits-for-busy-adult-learners-a-plus-content.zip', `the zip's name (${file.suggestedFilename()})`);
  d = await AP.dl(page);
  ok(/The zip is ready, with 6 files\. Look in your downloads for micro-/.test(await AP.txt(page, '[data-ap-dl-done]')) && d.on && await AP.focused(page) === 'data-ap-dl-start' && await AP.status(page) === 'The zip is ready, with 6 files.', 'done: the green line, the focus on Download');

  /* ── C. What is in it ── */
  const z = await AZIP.read(page), pics = z.slice(0, 5);
  same(z.map((f) => f.name), names, 'the names, in module order, the text file last');
  same(pics.map((f) => [f.w, f.h]), [[600, 600], [600, 600], [600, 600], [600, 600], [1940, 600]], 'each picture at the size its module needs');
  same(pics.map((f) => [f.kind, f.rgb, f.size < 2e6 && f.size > 0]), pics.map((f) => [f.name.split('.').pop(), true, true]), 'each is what its name says, RGB, under 2 MB');
  same(pics.map((f) => f.corner), ['51,85,119,255', '170,34,34,255', '34,170,34,255', '34,34,170,255', '232,176,75,255'], 'each file shows its own picture');
  const want = await page.evaluate(() => { const p = window.kdpAplusPage._debug(); return window.kdpAplusRules.textFile(p.page.modules, { title: p.facts.title, pen: p.facts.pen }); });
  ok(z[5].text.replace(/^\uFEFF/, '') === want.replace(/^\uFEFF/, '') && /Alt text 3: A plain blue square/.test(want) && /A Bestselling Method/.test(want) && /One small block\./.test(want), 'a-plus-text.txt is textFile of the page, with alt texts, headlines and body texts');
  ok(st.writes.length === 0 && st.storage.length === 0 && JSON.stringify(st.d.row) === kept, `Download wrote nothing (${st.writes.length} writes)`);
  same([...new Set(st.rpcs.slice(rpcs))], ['aplus_json'], 'it only read the page again');

  /* ── D. A change after it: the line goes; unsaved words are saved first ── */
  await page.fill('[data-ap-module="mod-2"] [data-ap-heading]', 'Start This Week');
  await page.click('[data-ap-dl-start]');
  await page.waitForFunction(() => window.kdpAplusPage._debug().download.making);
  await AP.zipEnd(page, 'done');
  ok(st.d.row.modules[1].text.heading === 'Start This Week' && /Start This Week/.test((await AZIP.read(page))[5].text), 'a change that was not saved yet is saved first, and is in the zip');
  await page.fill('[data-ap-module="mod-2"] [data-ap-heading]', 'Start Tonight');
  await page.waitForSelector('[data-ap-dl=""]', { timeout: 3000 });
  ok(!(await page.$('[data-ap-dl-done]')), 'the next change takes the green line away');
  await AP.saved(page);
  AP.allowList(ok);
  return log.join('\n');
};
