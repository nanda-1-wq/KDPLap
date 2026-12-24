// v4 Create image, Part 5b (pictures, never in a sweep): the sheets beside the designs 100, 100b, 100c and 100d. Run it
// after t-shots-v4-p5b.js and t-shots-v4-p5b-types.js: it reads their pictures from docs/reviews/v4-create-image/part5b/.
// Run: tests/browser/run.sh write t-shots-v4-p5b-sheet.js
const test = async page => {
  const log = globalThis.__log = [];
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/v4-create-image/part5b');
  const HOME = 'http://127.0.0.1:5500', PICS = `${HOME}/docs/reviews/v4-create-image/part5b`;
  const SIZES = ['1440', '1287x728', '900'];
  const TYPES = ['steps', 'cycle', 'comparison', 'timeline', 'tree', 'matrix', 'pyramid', 'venn', 'bars', 'numbers', 'icons'];
  // [file, title, the design: [file, its label] or null]
  const STATES = [
    ['01-diagram-panel', 'Diagram panel, a short section (100c S13)', ['100c', 'S13']],
    ['02-s6-card', 'S6 the card', ['100b', 'S6']],
    ['03-question', 'The question before leaving', null],
    ['04-long-label', 'A long label', ['100d', 'Over a type']],
    ['05-full-type', 'A full type', ['100d', 'Over a type']],
    ['06-type-off', 'A type that is off', ['100b', 'S6']],
    ['07-too-tall', 'Taller than a page', null],
    ['08-icon-search', 'The icon search', null],
    ['09-s10-numbers', 'S10 numbers', ['100b', 'S10']],
    ['10-s8-edit', 'S8 edit (Part 6 opens it)', ['100b', 'S8']]
  ];
  const FILES = { '100b': '100b-06-create-image-result', '100c': '100c-06-create-image-figure', '100d': '100d-06-create-image-errors' };
  const design = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [f, file] of Object.entries(FILES)) {
    await page.goto(`${HOME}/design/screens/${file}.html`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    for (const [name, , d] of STATES) {
      if (!d || d[0] !== f) continue;
      const el = await page.evaluateHandle((label) => { const k = [...document.querySelectorAll('.k')].find((e) => e.textContent.includes(label)); return k ? k.closest('.card') || k.parentElement : null; }, d[1]);
      if (el.asElement()) design[name] = (await el.asElement().screenshot({ type: 'jpeg', quality: 88 })).toString('base64');
      else log.push(`no design for ${name}`);
    }
  }
  const sheet = async (file, html) => {
    await page.setViewportSize({ width: 2008, height: 1000 });
    await page.setContent(`<style>body{margin:0;padding:24px;width:1960px;font:15px "IBM Plex Sans",sans-serif;background:#fff}h1{font-size:22px;margin:0}h2{font-size:18px;margin:26px 0 8px}
      .r{display:grid;grid-template-columns:400px 560px 540px 412px;gap:16px;align-items:start}.t{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;align-items:start}img{max-width:100%;border:1px solid #bbb}p{margin:0 0 4px;color:#555}</style>${html}`);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 });
    const bad = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src.slice(-50)));
    const shot = await page.screenshot({ path: `${OUT}/${file}.png`, fullPage: true });
    log.push(`${bad.length ? 'FAIL' : 'PASS'} ${file}: ${shot.length} bytes ${bad}`);
  };
  const rows = (list) => list.map(([n, t, d]) => `<h2>${n.slice(0, 2)} ${t}</h2><div class="r"><div><p>Design ${d ? d.join(' ') : ''}</p>${design[n] ? `<img src="data:image/jpeg;base64,${design[n]}">` : '<p>No design state</p>'}</div>${SIZES.map((s) => `<div><p>App ${s}</p><img src="${PICS}/${n}-${s}.png"></div>`).join('')}</div>`).join('');
  const head = '<h1>v4 Create image, Part 5b: the design beside the app</h1>';
  await sheet('sheet-1', head + rows(STATES.slice(0, 5)));
  await sheet('sheet-2', head + rows(STATES.slice(5)));
  await sheet('sheet-3-types', `<h1>v4 Create image, Part 5b: the card of the 11 types, 1440</h1><div class="t" style="margin-top:16px">${TYPES.map((t) => `<div><p>${t}</p><img src="${PICS}/type-${t}-1440.png"></div>`).join('')}</div>`);
  return log.join('\n');
};
