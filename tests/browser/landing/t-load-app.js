// The app pictures of the landing page: they load only when their part of the page is near, a pressed one comes first,
// and the old one stays until the new one is there.
// Run: tests/browser/run.sh landing t-load-app.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => LP.check(out, name, !!cond, got);
  const app = (o) => o.asked.filter((f) => /^app-/.test(f));
  const shown = (o) => o.p.evaluate(() => { const i = document.querySelector('.scr img.on'); return { n: document.querySelectorAll('.scr img.on').length, src: i.getAttribute('src').split('/').pop(), whole: i.naturalWidth === 2000 && i.src.includes('/assets/'), name: document.querySelector('.aw-bar b').textContent, alt: i.alt }; });
  const feat = (o) => o.p.evaluate(() => { const s = [...document.querySelectorAll('.a4-scr')].filter((e) => e.style.visibility === 'visible'), i = s[0] && s[0].querySelector('img'); return { n: s.length, src: i && i.getAttribute('src').split('/').pop(), open: document.querySelector('.a4-btn[aria-expanded="true"]').getAttribute('aria-controls') }; });
  let o, b;

  // 1. Before any scroll
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    o = await LP.open(page, { w, h }); await o.has('C'); await o.settle(); await o.run(4000); await o.settle();
    const near = await o.p.evaluate(() => document.querySelector('#app').getBoundingClientRect().top <= innerHeight * 2);
    ok(`${w}: before any scroll only 08 Format, one screen below`, JSON.stringify(app(o)) === JSON.stringify(near ? ['app-08-format.webp'] : []), app(o));
    ok(`${w}: the browser asks for nothing from the raw template`, !o.asked.some((f) => /\{\{/.test(f)), o.asked);
    await o.close();
  }
  o = await LP.open(page, { hold: ['app-08-format.webp'] }); await o.settle(); const still = LP.group('end')[1];
  ok('the window is right below: its screen goes first, the book waits for it', o.count('app-08-format.webp') === 1 && !o.count(still), o.asked);
  await o.run(2900); await o.settle(); const at29 = o.count(still); await o.run(200); await o.settle();
  ok('but not longer than 3 s', at29 === 0 && o.count(still) === 1, [at29, o.asked]);
  await o.has('O'); await o.run(1600);
  ok('and the book still opens after 4.5 s', (await o.phase()) === 'O', await o.phase());
  await o.close();
  o = await LP.open(page, { h: 420 }); await o.has('O'); await o.settle();
  ok('a low window, #app more than one screen away: no app picture', !app(o).length, app(o));
  await o.scroll(null, 120); await o.got('app-08-format.webp');
  ok('it comes near: 08 Format', app(o).join() === 'app-08-format.webp', app(o));
  await o.close();

  // 2. The window: the other 11, a pressed one
  const rest = ['01-brief', '02-research', '03-positioning', '04-title', '05-outline', '06-write', '07-quality-control', '09-cover', '10-metadata', '11-publish', 'aplus'].map((x) => `app-${x}.webp`);
  o = await LP.open(page, { hold: rest }); await o.got('app-08-format.webp');
  await o.scroll('#app'); await o.run(500); await o.settle();
  ok('at the window: the others start, two at a time, the nearest first', app(o).join() === 'app-08-format.webp,app-07-quality-control.webp,app-09-cover.webp', app(o));
  await o.p.evaluate(() => document.querySelectorAll('.hs')[1].click()); await o.settle(); b = await shown(o);
  ok('02 is pressed: asked for at once, before the ones that wait', app(o)[3] === 'app-02-research.webp' && app(o).length === 4, app(o));
  ok('the old screen stays, the name is the new one', b.n === 1 && b.src === 'app-08-format.webp' && b.whole && b.name === '02 Research', b);
  o.release(['app-02-research.webp']); await o.got('app-02-research.webp'); b = await shown(o);
  ok('it is there: the window shows it', b.n === 1 && b.src === 'app-02-research.webp' && b.whole, b);
  o.release(); for (const f of rest) await o.got(f);
  ok('all 12 in the end, each one time', app(o).length === 12 && new Set(app(o)).size === 12, app(o));
  await o.close();
  o = await LP.open(page, { w: 390, h: 844, hold: ['app-09-cover.webp'] }); await o.scroll('#app'); await o.got('app-08-format.webp');
  const left = () => o.p.evaluate(() => Math.round(document.querySelector('.scr-pan').scrollLeft)); const l0 = await left();
  await o.p.evaluate(() => document.querySelectorAll('.aw-bar button')[1].click()); await o.settle(); const l1 = await left();
  o.release(); await o.got('app-09-cover.webp'); const l2 = await left();
  ok('390: the old screen does not move under the finger; the new one opens on its own place', l0 === l1 && l2 !== l1, [l0, l1, l2]);
  await o.close();
  o = await LP.open(page, { fail: { 'app-03-positioning.webp': 1 } }); await o.got('app-08-format.webp'); await o.scroll('#app');
  await o.p.evaluate(() => document.querySelectorAll('.hs')[2].click()); await o.settle(); b = await shown(o); await o.run(4100); await o.got('app-03-positioning.webp');
  ok('a pressed picture fails: the old one stays, 4 s later it is asked for again and shows', b.src === 'app-08-format.webp' && (await shown(o)).src === 'app-03-positioning.webp', [b, await shown(o)]);
  await o.close();

  // 3. Videos and features
  o = await LP.open(page, { hold: ['app-pen-names.webp', 'app-01-brief.webp', 'app-05-outline.webp'] }); await o.has('O');
  const box = () => o.p.evaluate(() => [...document.querySelectorAll('.tv-card,.a4-scr img,.scr')].map((e) => [e.offsetWidth, e.offsetHeight]).join(' ')); const b0 = await box();
  await o.scroll('#tutorials', -1900); await o.settle();
  ok('videos: nothing while they are more than one screen away', !o.count('app-01-brief.webp') && !o.count('app-05-outline.webp'), app(o));
  await o.scroll('#tutorials', -1700); await o.settle(); const tv = app(o).slice(app(o).indexOf('app-08-format.webp') + 1);
  ok('videos: one screen away they come, the one in the middle first', tv[0] === 'app-06-write.webp' && o.count('app-05-outline.webp') + o.count('app-01-brief.webp') >= 1 && !o.count('app-topic-lab.webp'), app(o));
  await o.scroll('#features', -1700); await o.got('app-topic-lab.webp'); await o.settle();
  ok('features: the open one first', o.count('app-topic-lab.webp') === 1, app(o));
  await o.scroll('#features'); await o.run(9000); b = await feat(o);
  ok('the tour waits for its next picture', b.n === 1 && b.src === 'app-topic-lab.webp' && b.open === 'a4-topic', b);
  await o.p.evaluate(() => document.querySelector('[aria-controls="a4-pen"]').click()); await o.run(100); b = await feat(o);
  ok('a pressed tool opens at once, the old picture stays', b.n === 1 && b.src === 'app-topic-lab.webp' && b.open === 'a4-pen', b);
  o.release(); await o.got('app-pen-names.webp'); b = await feat(o);
  ok('it is there: it shows', b.n === 1 && b.src === 'app-pen-names.webp', b);
  await o.p.evaluate(() => document.querySelector('[aria-controls="a4-topic"]').click()); await o.got('app-05-outline.webp'); await o.got('app-01-brief.webp'); await o.got('app-09-cover.webp'); await o.run(700);
  ok('no place changed its size', b0 === (await box()), [b0, await box()]);
  ok('no picture is asked for twice', new Set(o.asked).size === o.asked.length || o.asked.filter((f, i, a) => a.indexOf(f) !== i).every((f) => f === LP.group('end')[0]), o.asked);
  await o.close();

  // 4. A menu link
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    o = await LP.open(page, { w, h }); await o.has('C'); const n = app(o).length;
    await o.p.evaluate(() => document.querySelector('a[href="#features"]').click()); await o.settle();
    ok(`${w}: the link to Features asks for its picture at the click`, app(o)[n] === 'app-topic-lab.webp', app(o));
    await o.got('app-topic-lab.webp');
    for (let i = 0; i < 24; i++) { await o.run(100); if (i % 4 === 0) await o.p.waitForTimeout(30); }
    const y = await o.p.evaluate(() => Math.round(document.querySelector('#features').getBoundingClientRect().top)); b = await feat(o);
    ok(`${w}: it is there, with its picture`, Math.abs(y) < 120 && b.src === 'app-topic-lab.webp', [y, b]);
    await o.settle();
    ok(`${w}: the window it flew past did not load its other screens`, !o.count('app-03-positioning.webp') && !o.count('app-11-publish.webp'), app(o));
    await o.close();
  }
  o = await LP.open(page); await o.has('C');
  await o.p.evaluate(() => document.querySelector('a[href="#pricing"]').click()); for (let i = 0; i < 24; i++) await o.run(100); await o.settle();
  ok('the link to Pricing: there, no error, not all screens of the window', Math.abs(await o.p.evaluate(() => document.querySelector('#pricing').getBoundingClientRect().top)) < 120 && !o.count('app-03-positioning.webp') && !o.errs.length, [app(o), o.errs]);
  await o.close();
  return out.join('\n');
};
