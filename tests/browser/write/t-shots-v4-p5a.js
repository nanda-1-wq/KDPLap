// v4 Create image, Part 5a (pictures, never in a sweep): every state of the menu, the panel and the simple card at
// 1440, 1287 × 728 and 900 px, real fonts, made-up answers, and one sheet beside the designs 100, 100b, 100d and 101.
// The pictures go to docs/reviews/v4-create-image/part5a/. Run: tests/browser/run.sh write t-shots-v4-p5a.js
globalThis.__withFonts = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store, h = figHelpers(page), { g } = h;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/v4-create-image/part5a');
  const A = 'First you sit', B = 'roll them back and down.';
  const SIZES = [[1440, 900, '1440'], [1287, 728, '1287x728'], [900, 728, '900']];
  const month = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  // [file, title, the design: [file, its label] or a top part of the page]
  const STATES = [
    ['01-menu-panel', 'Menu and the 5 rows', ['101', 'S14']],
    ['02-diagram', 'Diagram', ['100', 'S3']],
    ['03-infographic', 'Infographic', ['100', 'S4']],
    ['04-working', 'Working', ['100', 'S5']],
    ['05-no-fit', 'Does not fit', ['100d', 'Text has no steps']],
    ['06-ai-failed', 'AI call failed', ['100d', 'AI call failed']],
    ['07-no-connection', 'No connection', ['100d', 'No connection']],
    ['08-too-little', 'Too little text', ['100d', 'Too little text']],
    ['09-month', 'Month used up', ['100d', 'Monthly AI limit']],
    ['10-full', 'Section full', ['100d', 'Section full']],
    ['11-book-part', 'Book part', ['100d', 'Book part']],
    ['12-toolbar', 'Toolbar: Insert figure', ['101', 'S14']],
    ['13-card', 'Simple card (5b builds the real one)', ['100b', 'S6']],
    ['14-card-empty', 'Start empty', null]
  ];
  const ours = {};
  const shot = async (name, size) => {
    await page.mouse.move(2, 2);
    await page.waitForTimeout(80);
    await page.screenshot({ path: `${OUT}/${name}-${size}.png` });
    const c = await g(() => { const r = document.querySelector('.wr-card').getBoundingClientRect(); return { x: Math.max(0, r.left - 6), y: Math.max(0, r.top - 6), width: r.width + 12, height: Math.min(innerHeight, r.bottom + 6) - Math.max(0, r.top - 6) }; });
    (ours[name] = ours[name] || []).push((await page.screenshot({ clip: c, type: 'jpeg', quality: 80 })).toString('base64'));
  };
  const token = 'steps';
  for (const [w, ht, size] of SIZES) {
    await page.setViewportSize({ width: w, height: ht });
    const see = async () => { await page.evaluate(() => document.fonts.ready); if (w === 900) await g(() => document.querySelector('.wr-card').scrollIntoView({ block: 'start' })); };
    st.usage = month;
    await h.text(FIG_TEXT);
    await see();
    await h.panel(A, B);
    await shot('01-menu-panel', size);
    await page.click('[data-fig-kind="infographic"]');
    await shot('03-infographic', size);
    await page.click('[data-fig-back]'); await page.click('[data-fig-kind="diagram"]');
    await shot('02-diagram', size);
    await h.ask();
    await shot('04-working', size);
    await h.reply(200, { stage: 'figure_suggest', fits: false, others: ['comparison', 'timeline'] });
    await h.waitState('nofit');
    await shot('05-no-fit', size);
    await page.click('[data-fig-back]'); await h.ask();
    await h.reply(502, { error: 'ai_unavailable' });
    await h.waitState('error');
    await shot('06-ai-failed', size);
    await h.act('suggest');
    await h.until(() => window.__fig.pending.length === 1);
    await g(() => window.__fig.fail());
    await h.waitState('error');
    await shot('07-no-connection', size);
    await h.act('suggest');
    await h.until(() => window.__fig.pending.length === 1);
    await h.fits(FIG_STEPS);
    await h.waitState('card');
    await page.waitForSelector('[data-fig-picture] svg');
    await shot('13-card', size);
    await page.keyboard.press('Escape');
    await h.act('empty');
    await page.waitForSelector('[data-fig-picture] svg');
    await shot('14-card-empty', size);
    await page.click('[data-fig-cancel]');
    await h.panel('Sit near', 'Sit near', 'diagram');
    await shot('08-too-little', size);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.click('[data-fig-open]');
    await shot('12-toolbar', size);
    await page.keyboard.press('Escape');
    st.usage = { ...month, tokens: 2000000 };
    await h.panel(A, B, 'diagram');
    await h.until(() => !!document.querySelector('#figWhy'));
    await shot('09-month', size);
    const tok = await g((t) => kdpFigures.encode({ v: 1, kind: 'drawing', type: t, items: ['Sit', 'Lift'], caption: 'A figure', alt: 'Two steps' }, 'a'), token);
    await h.text(`${FIG_TEXT}\n\n${Array(5).fill(tok).join('\n\n')}`);
    await see();
    await h.menu(A, B);
    await shot('10-full', size);
    globalThis.__modes.parts = 1;
    const about = st.partOf(W1, 'about_author');
    if (!about.enabled) {
      about.enabled = true;
      st.parts.versions.push({ id: '8ff00000-0000-4000-8000-000000000001', part_id: about.id, version_no: 1, content: 'Nora teaches yoga. She lives by the sea.', word_count: 8, source: 'manual', label: null, partial: false, created_at: new Date().toISOString() });
      about.current_version_id = '8ff00000-0000-4000-8000-000000000001';
    }
    await h.open(W1, about.id, 'part');
    await see();
    await h.menu('Nora teaches', 'by the sea.');
    await shot('11-book-part', size);
    globalThis.__modes.parts = 0;
    log.push(`${size}: 14 states`);
  }
  // The sheet.
  const FILES = { 100: '100-06-create-image-panels', '100b': '100b-06-create-image-result', '100d': '100d-06-create-image-errors', 101: '101-06-create-image-line-drawing' };
  const design = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [f, file] of Object.entries(FILES)) {
    await page.goto(`http://127.0.0.1:5500/design/screens/${file}.html`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    for (const [name, , d] of STATES) {
      if (!d || d[0] !== f) continue;
      const el = await page.evaluateHandle((label) => { const k = [...document.querySelectorAll('.k, div')].filter((e) => e.textContent.trim().startsWith(label) || (e.classList.contains('k') && e.textContent.includes(label))).pop(); return k ? k.closest('.card') || k.parentElement : null; }, d[1]);
      if (el.asElement()) design[name] = (await el.asElement().screenshot({ type: 'jpeg', quality: 85 })).toString('base64');
      else log.push(`no design for ${name}`);
    }
  }
  const img = (b) => (b ? `<img src="data:image/jpeg;base64,${b}">` : '<p>No design state</p>');
  await page.setContent(`<style>body{margin:0;padding:24px;width:1960px;font:15px "IBM Plex Sans",sans-serif;background:#fff}h2{font-size:18px;margin:26px 0 8px}
    .r{display:grid;grid-template-columns:460px 520px 470px 460px;gap:16px;align-items:start}.r img{max-width:100%;border:1px solid #bbb}.r p{margin:0 0 4px;color:#555}</style>
    <h1 style="font-size:22px;margin:0">v4 Create image, Part 5a: the design beside the app</h1>
    ${STATES.map(([n, t, d]) => `<h2>${n.slice(0, 2)} ${t}</h2><div class="r"><div><p>Design ${d ? d.join(' ') : ''}</p>${img(design[n])}</div>${SIZES.map((s, i) => `<div><p>App ${s[2]}</p>${img(ours[n][i])}</div>`).join('')}</div>`).join('')}`);
  await page.waitForTimeout(400);
  const hgt = await g(() => document.documentElement.scrollHeight);
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 2008, height: 1000 });
  // Two halves, so that each picture stays readable.
  const mid = await g(() => document.querySelectorAll('h2')[6].getBoundingClientRect().top + scrollY - 10);
  const full = await g(() => document.documentElement.scrollHeight);
  const fs = [];
  for (const [i, [y, y2]] of [[0, mid], [mid, full]].entries()) {
    const el = await page.screenshot({ path: `${OUT}/sheet-${i + 1}.png`, fullPage: true, clip: { x: 0, y, width: 2008, height: y2 - y } });
    fs.push(el.length);
  }
  await cdp.detach();
  log.push(`sheet: ${hgt} px high, ${fs.join(' + ')} bytes`);
  return log.join('\n');
};
