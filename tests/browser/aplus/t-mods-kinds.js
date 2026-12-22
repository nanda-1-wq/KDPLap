// v3 stage 3 Part 9: Single Left and Right (the words beside the picture), the overlay (Dark words or Light words, saved as
// look, the color of its box and its name), Standard Text (no picture), and the module's name on every screen: the card,
// "Add it on KDP", the editor and the text file (99e card 15).
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.mods(page, [AP.mod('single_left', 1, {}, [{ layers: [AP.fill(600, 600)], alt: 'A desk' }]), AP.mod('single_right', 2), AP.mod('image_overlay', 3, {}, [{ layers: [AP.fill(1940, 600)] }]), AP.mod('standard_text', 4)]);
  const M = (n) => `[data-ap-module="mod-${n}"]`, saved = (i) => st.d.row.modules[i];

  // Left and right.
  const side = (n) => page.evaluate((s) => { const c = document.querySelector(s), p = c.querySelector('[data-ap-pic]').getBoundingClientRect(), h = c.querySelector('[data-ap-heading]').getBoundingClientRect(); return { left: p.right <= h.left, right: h.right <= p.left, overlap: h.top < p.bottom && h.bottom > p.top }; }, M(n));
  const L = await side(1), Rr = await side(2);
  ok(L.left && L.overlap, `Single Left: the picture is left of the words (${JSON.stringify(L)})`);
  ok(Rr.right && Rr.overlap, `Single Right: the picture is right of the words (${JSON.stringify(Rr)})`);
  ok(!(await page.$(`${M(1)} [data-ap-text-open]`)), 'their words show at once, no "Add text under the picture"');
  await page.fill(`${M(1)} [data-ap-heading]`, 'Start tonight');
  await page.fill(`${M(1)} [data-ap-body]`, 'One small block a day.');
  ok(!!(await page.$(`${M(1)} [data-ap-chip][data-level="ok"]`)) && !(await page.$(`${M(2)} [data-ap-chip]`)), 'a drawn picture with alt text is Ready, an empty one is not');

  // The overlay: dark words by default, light words are saved and the name follows.
  const look = () => page.$$eval(`${M(3)} [data-ap-look]`, (a) => a.map((b) => `${b.textContent}:${b.getAttribute('aria-pressed')}:${Math.round(b.getBoundingClientRect().height)}`).join());
  // KDP's names are about the words: Dark Text = dark words on a light box, Light Text = light words on a dark box.
  // The colors are read as the screen draws them (a canvas turns any CSS color into 0 to 255).
  const box = () => page.$eval(`${M(3)} [data-ap-obox]`, (el) => {
    const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const read = (color) => { c.clearRect(0, 0, 1, 1); c.fillStyle = color; c.fillRect(0, 0, 1, 1); const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data; return { lum: Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b), a: Math.round(a / 2.55) }; };
    const bg = read(getComputedStyle(el).backgroundColor);
    return { look: el.dataset.look, box: bg.lum, alpha: bg.a, words: [...el.children].map((x) => read(getComputedStyle(x).color).lum) };
  });
  ok((await look()) === 'Dark words:true:44,Light words:false:44', `"Dark words" and "Light words", 44 px (${await look()})`);
  ok((await page.$eval(`${M(3)} [data-ap-look]`, (b) => { const g = b.closest('[role="group"]'); return document.getElementById(g.getAttribute('aria-labelledby')).textContent; })) === 'Words on the box', 'the choice is named "Words on the box"');
  ok((await AP.txt(page, M(3))).includes('No words on the background. The words go in the overlay box.'), 'the design’s line');
  await page.fill(`${M(3)} [data-ap-heading]`, 'Study <b>small</b>');
  await page.fill(`${M(3)} [data-ap-body]`, 'Ten minutes is enough.');
  ok((await AP.txt(page, `${M(3)} [data-ap-obox]`)) === 'Study <b>small</b> Ten minutes is enough.', 'the box on the picture shows the words as typed');
  const inside = await page.evaluate((s) => { const b = document.querySelector(`${s} [data-ap-obox]`).getBoundingClientRect(), p = document.querySelector(`${s} [data-ap-pic]`).getBoundingClientRect(); return b.left >= p.left && b.right <= p.right && b.top >= p.top && b.bottom <= p.bottom; }, M(3));
  ok(inside, 'the box is inside the picture');
  ok((await AP.names(page))[2] === 'Standard Image & Dark Text Overlay', 'the card has the dark name');
  const D = await box();
  ok(D.look === 'dark' && D.words.length === 2 && D.words.every((w) => w < 60) && D.box > 200 && Math.abs(D.alpha - 86) <= 1, `look dark: dark words on a light box, about 86% (${JSON.stringify(D)})`);
  await page.click(`${M(3)} [data-ap-look="light"]`);
  await AP.saved(page);
  ok(saved(2).look === 'light' && saved(2).text.heading === 'Study <b>small</b>' && (await look()).startsWith('Dark words:false:44,Light words:true'), 'Light words is saved as look light, the words stay');
  const after = await page.evaluate(() => ({ say: document.querySelector('[data-step-status]').textContent, focus: document.activeElement.dataset.apLook }));
  ok((await AP.names(page))[2] === 'Standard Image & Light Text Overlay' && after.say === 'Light words on a dark box. On KDP this is Standard Image & Light Text Overlay.' && after.focus === 'light', `the name follows, said in the status line, the focus stays (${JSON.stringify(after)})`);
  const Lt = await box();
  ok(Lt.look === 'light' && Lt.words.length === 2 && Lt.words.every((w) => w > 200) && Lt.box < 60 && Math.abs(Lt.alpha - 80) <= 1, `look light: light words on a dark box, about 80% (${JSON.stringify(Lt)})`);
  await page.click(`${M(3)} [data-ap-look="dark"]`);
  await AP.saved(page);
  const back = await AP.txt(page, '[data-step-status]');
  ok(saved(2).look === 'dark' && back === 'Dark words on a light box. On KDP this is Standard Image & Dark Text Overlay.', `and back to dark words (${back})`);
  await page.click(`${M(3)} [data-ap-look="light"]`);
  await AP.saved(page);

  // Standard Text.
  ok(!(await page.$(`${M(4)} [data-ap-pic], ${M(4)} [data-ap-edit], ${M(4)} [data-ap-change], ${M(4)} [data-ap-alt]`)), 'Standard Text has no picture, no picture buttons and no alt text');
  await page.fill(`${M(4)} [data-ap-heading]`, 'Why ten minutes');
  await page.fill(`${M(4)} [data-ap-body]`, 'Small steps add up. '.repeat(320));
  await AP.saved(page, 'idle').catch(() => {});
  await AP.saved(page);
  ok(saved(3).text.body.length === 6000 && (await AP.txt(page, `${M(4)} [data-ap-body-count]`)) === '6,000 / 6,000' && (await AP.txt(page, M(4))).includes('Headline and up to 6,000 characters. No picture.'), `6,000 characters at most (${saved(3).text.body.length})`);
  ok(await AP.storedOk(page), 'the database takes it');

  // The prompt's hint: words come as layers only where KDP allows words on the picture.
  const hint = (n) => AP.txt(page, `${M(n)} [data-ap-prompt] ~ .hint, ${M(n)} [id^="ap-pr-h-"]`);
  ok((await hint(1)).endsWith('NicheInk adds the words as layers.') && (await hint(3)).endsWith('Keep words off it: KDP allows none on this picture.'), 'the prompt’s hint fits the module');

  // The names everywhere.
  const kdp = await AP.txt(page, '[data-ap-kdp]');
  ok(kdp.includes('Add one Standard Single Left Image module, one Standard Single Right Image module, one Standard Image & Light Text Overlay module, then one Standard Text module, in this order.'), `"Add it on KDP" names each module (${kdp})`);
  ok(kdp.includes('Paste each headline and body text too.'), 'and says to paste the words');
  const file = await page.evaluate(() => window.kdpAplusRules.textFile(window.kdpAplusPage._debug().page.modules, window.kdpAplusPage._debug().facts).toString());
  ok(file.includes('Module 03: Standard Image & Light Text Overlay') && file.includes('Module 04: Standard Text') && file.includes('Study <b>small</b>'), 'the text file has the same names and the words');

  // The editor at 1940 × 600.
  await page.click(`${M(3)} [data-ap-edit]`);
  await AP.edReady(page);
  const v = await page.evaluate(() => ({ chips: [...document.querySelectorAll('[data-ape-chip]')].map((e) => e.textContent), title: document.querySelector('[data-step-title]').textContent,
    phone: (() => { const r = document.querySelector('[data-ape-phone]'); return [r.clientWidth, r.clientHeight]; })() }));
  ok(/^1940 × 600 · \d+%$/.test(v.chips[0]) && v.chips[1] === 'Standard Image & Light Text Overlay' && v.title === 'Standard Image & Light Text Overlay', `the board is 1940 × 600, with the light name (${JSON.stringify(v)})`);
  ok(v.phone.join() === '262,81', `the phone view keeps the picture's shape (${v.phone})`);
  await AP.tool(page, 'book');
  await page.click('[data-ape-cover="standing"]');
  const c = (await AP.ed(page)).layers.at(-1);
  ok(c.part === 'cover' && c.x + c.w / 2 === 970 && c.y + c.h / 2 === 300, `the cover lands in the middle (${c.x}, ${c.y})`);
  await AP.saved(page);
  await page.click('[data-ape-done]');
  await AP.drawn(page);
  ok(saved(2).look === 'light' && saved(2).pics[0].layers.length === 2, 'the edit is saved, the look stays');
  const cv = await page.$eval(`${M(3)} [data-ap-pic] canvas`, (e) => +(e.width / e.height).toFixed(2));
  ok(cv === 3.23, `the card draws it at 1940 × 600 (${cv})`);
  AP.allowList(ok);
  return log.join('\n');
};
