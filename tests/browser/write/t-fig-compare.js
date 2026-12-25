// v4 Create image, Part 6b2, C: Compare says what changed in a figure when the words of the text do not show it:
// only the alt text, only the type, a figure that was added or removed. Never the code. The same text: "No changes".
// A text with no figure gives the same page as before. The pure rules have their own test: tests/figure-compare.test.js.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g } = h;
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.open(W1, st.s42);
  const enc = (f, o = {}) => g(([x, y]) => kdpFigures.encode({ ...x, ...y }, 'a'), [f, o]);
  const steps = await enc(FIG_STEPS), alt = await enc(FIG_STEPS, { alt: 'Another alt text' }), cycle = await enc(FIG_STEPS, { type: 'cycle' }), tags = await enc(FIG_STEPS, { alt: 'Bad <img src=x onerror=alert(1)> & "text"' });
  const bars = await enc(FIG_TYPES.bars);
  /** Compare of the version before the newest with the open text. */
  const compare = async (was, now) => {
    st.addVersion(st.s42, was, 'manual');
    await h.text(now);
    await page.click('[data-tab="versions"]');
    await page.waitForSelector('[data-compare]', { timeout: 5000 });
    await page.click('[data-compare]');
    await h.until(() => { const b = document.querySelector('.wr-cmp[open] .wr-cmp-body'); return b && !b.querySelector('.skel') && b.innerText.trim(); });
    return g(() => {
      const b = document.querySelector('.wr-cmp-body'), f = b.querySelector('[data-cmp-figs]');
      return { all: b.innerText.replace(/\s+/g, ' ').trim(), html: b.innerHTML, figs: f ? [...f.querySelectorAll('li')].map((l) => l.innerText.replace(/\s+/g, ' ').trim()) : null, code: /\{\{figure|eyJ/.test(b.innerHTML), side: b.scrollWidth > b.clientWidth + 1, img: !!b.querySelector('img') };
    });
  };
  const T = (...x) => ['First words.', ...x, 'Last words.'].join('\n\n');

  let c = await compare(T(steps), T(alt));
  ok(c.figs && c.figs.length === 1 && c.figs[0] === `Figure 4.1: the alt text changed Old: ${FIG_STEPS.alt} New: Another alt text`, `only the alt text (${JSON.stringify(c.figs)})`);
  ok(!/No changes/.test(c.all) && !c.code && !c.side, `it does not say "No changes", no code (${c.all.slice(0, 120)})`);

  c = await compare(T(bars, steps), T(bars, cycle));
  ok(c.figs && c.figs.join('|') === 'Figure 4.2: Steps → Cycle', `only the type (${JSON.stringify(c.figs)})`);
  ok(!/No changes/.test(c.all) && !c.code, 'and no "No changes", no code');

  c = await compare(T(steps), T(steps, bars));
  ok(c.figs && c.figs.length === 1 && /^Figure 4\.2 was added: Bar chart/.test(c.figs[0]) && !c.code, `added (${JSON.stringify(c.figs)})`);
  c = await compare(T(steps, bars), T(bars));
  ok(c.figs && c.figs.length === 1 && /^Figure 4\.1 of the old text was removed: Steps/.test(c.figs[0]) && !c.code, `removed (${JSON.stringify(c.figs)})`);

  c = await compare(T(steps), T(tags));
  ok(c.figs && c.figs[0].includes('Bad <img src=x onerror=alert(1)> & "text"') && !c.img, 'an alt text with markup is shown as words');

  c = await compare(T(steps, bars), T(steps, bars));
  ok(c.figs === null && c.all.startsWith('No changes: the texts are the same.') && !c.code, `the same text with figures: "No changes" (${c.all.slice(0, 60)})`);

  c = await compare('One two three.', 'One two four.');
  ok(c.figs === null && c.html === 'One two <del>three.</del><ins>four.</ins>', `no figure: the same page as before (${c.html})`);
  c = await compare('One two three.', 'One two three.');
  ok(c.html === '<p class="wr-soon">No changes: the texts are the same.</p>One two three.', `no figure, the same text (${c.html})`);
  return log.join('\n');
};
