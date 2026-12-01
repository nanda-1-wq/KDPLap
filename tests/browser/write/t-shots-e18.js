// E18 STOP 3 (never in a sweep; not a check): 06 Write with the AI start of an empty book part, next to
// designs 85 (the button and its gray states), 85b (the Preface card and its states) and 86 (the Dedication
// ideas), at 1440 and 900, real fonts, the right panel hidden (as the designs). Plus 06 at 1287 x 728 with the
// button and with the card open. Mock data: the chair yoga book (the designs show a study book).
// Built images and the side-by-side sheets go to docs/reviews/e18-stop3/.
// Run: tests/browser/run.sh write t-shots-e18.js
globalThis.__withFonts = true;
globalThis.__panelFresh = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store;
  const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/e18-stop3');
  const REL = 'docs/reviews/e18-stop3';
  const base = 'http://127.0.0.1:5500';
  globalThis.__modes.parts = 1;
  for (const k of ['dedication', 'preface', 'acknowledgments']) st.partOf(W1, k).enabled = true;
  const part = (k) => st.partOf(W1, k);
  const size = (w, h) => page.setViewportSize({ width: w, height: h });
  const open = async (k) => {
    await page.goto(`${base}/app/book.html?id=${W1}&step=6&part=${part(k).id}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-editor]', { timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    await page.mouse.move(5, 5);
  };
  const shot = async (name) => { await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 30000 }); return name; };
  /** A crop of the editor's text column: the hint (when shown) and the button or the card. */
  const crop = async (name) => {
    const r = await page.evaluate(() => {
      const ed = document.querySelector('[data-editor]');
      const s = document.querySelector('.wr-draft-start, [data-draft-card]');
      const a = s.getBoundingClientRect();
      const e = getComputedStyle(ed).display !== 'none' ? ed.getBoundingClientRect() : a;
      const top = Math.min(a.top, e.top + 16) - 12;
      const left = Math.min(a.left, e.left + 24) - 12;
      return { x: Math.max(0, left), y: Math.max(0, top), width: Math.min(innerWidth - left, Math.max(a.right, e.right - 24) - left + 12), height: a.bottom - top + 12 };
    });
    await page.screenshot({ path: `${OUT}/${name}.png`, clip: r, timeout: 30000 });
    return name;
  };
  const ask = async () => {
    const n = await page.evaluate(() => window.__drf.requests.length);
    await page.click('[data-draft-start]');
    await page.waitForFunction((n) => window.__drf.requests.length === n + 1, n);
    await page.waitForTimeout(200);
  };
  const reply = (status, body) => page.evaluate(([s, b]) => window.__drf.reply(s, b), [status, body]);
  let sgn = 0;
  const draftReply = async (k, out) => {
    const id = `5e000000-0000-4000-8000-${String(++sgn).padStart(12, '0')}`;
    const ideas = Array.isArray(out) ? out : null;
    st.parts.suggestions[id] = { id, part_id: part(k).id, action: 'ai_draft', selection: '', output: ideas ? ideas.join('\n') : out, notes: ideas ? { ideas } : {}, used_at: null, created_at: new Date().toISOString() };
    await reply(200, ideas ? { stage: 'part_draft', suggestionId: id, kind: k, ideas } : { stage: 'part_draft', suggestionId: id, kind: k, text: out, words: st.count(out) });
    await page.waitForSelector(`[data-draft-card="${ideas ? 'ideas' : 'text'}"]`);
    await page.waitForTimeout(300);
    await page.mouse.move(5, 5);
  };
  const PREFACE = [
    'This book is for adults over 60 whose joints feel stiff in the morning. Maybe floor classes hurt your knees, or the pace of a gym class leaves you behind. You want to move more, but you want it to feel safe.',
    '[Add one sentence about your own experience with chair yoga.]',
    'Most yoga advice is written for people who can get up and down from the floor with ease. That advice can make you feel you are not ready. This book starts from a different place: a sturdy chair, and the body you have today.',
    'You will not find long routines here. You will find short, seated moves for the neck, the shoulders, the hips and the knees, each one explained step by step.',
    'How to use this book: read Getting started first, then try one routine a day. If a move does not feel right, make it smaller or skip it.',
    '[Add one sentence about what you hope the reader gains from this book.]'
  ].join('\n\n');
  const IDEAS = ['For every reader who sits down to move, one gentle stretch at a time.', 'To the people who thought their stiff joints had the last word. They do not.', 'For anyone who wants their mornings to feel a little easier.'];

  const built = {};
  for (const w of [1440, 900]) {
    await size(w, 900);
    /* 85: the button, then its states (gray: positioning, gray: limit, Dedication and Acknowledgments empty). */
    await open('preface');
    built[`85-${w}`] = await shot(`built-85-${w}`);
    const s85 = [];
    const lockedAt = st.books[W1].pos.locked_at;
    st.books[W1].pos.locked_at = null;
    await open('preface');
    s85.push(await crop(`built-85-off-positioning-${w}`));
    st.books[W1].pos.locked_at = lockedAt;
    st.usage = { month_start: '2026-11-01T00:00:00+00:00', resets: '2026-12-01T00:00:00+00:00', limit: 2000000, tokens: 2000000, by_stage: [{ stage: 'section_write', model: 'claude-sonnet-5-5', calls: 90, input: 1800000, output: 200000 }] };
    await open('preface');
    await page.waitForSelector('.wr-draft-why');
    s85.push(await crop(`built-85-off-limit-${w}`));
    st.usage = null;
    await open('dedication');
    s85.push(await crop(`built-85-dedication-${w}`));
    await open('acknowledgments');
    s85.push(await crop(`built-85-acknowledgments-${w}`));
    built[`85s-${w}`] = s85;

    /* 85b: the card, then writing, dropped (new facts), no connection, after Reject. */
    await open('preface');
    const s85b = [];
    await ask();
    s85b.push(await crop(`built-85b-writing-${w}`));
    await draftReply('preface', PREFACE);
    built[`85b-${w}`] = await shot(`built-85b-${w}`);
    await page.click('[data-draft-reject]');
    await page.waitForSelector('[data-draft-start]');
    await ask();
    await reply(502, { error: 'ai_new_facts' });
    await page.waitForSelector('[data-draft-card="error"]');
    await page.mouse.move(5, 5);
    s85b.push(await crop(`built-85b-new-facts-${w}`));
    await page.click('[data-draft-retry]');
    await page.waitForFunction(() => window.__drf.pending.length === 1);
    await page.evaluate(() => window.__drf.fail());
    await page.waitForSelector('[data-draft-card="error"].is-error');
    await page.mouse.move(5, 5);
    s85b.push(await crop(`built-85b-network-${w}`));
    await page.click('[data-draft-close]');
    await page.waitForSelector('[data-draft-start]');
    await page.mouse.move(5, 5);
    await page.evaluate(() => document.activeElement.blur());
    s85b.push(await crop(`built-85b-after-reject-${w}`));
    built[`85bs-${w}`] = s85b;

    /* 86: the 3 ideas. */
    await open('dedication');
    await ask();
    await draftReply('dedication', IDEAS);
    built[`86-${w}`] = await shot(`built-86-${w}`);
    await page.click('[data-draft-reject]');
  }

  /* 06 at 1287 x 728: no page scroll with the button and with the card. */
  await size(1287, 728);
  await open('preface');
  const fit = () => page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  let f = await fit();
  log.push(`${f[0] === f[1] ? 'PASS' : 'FAIL'} 1287 x 728 with the button: scrollHeight ${f[0]}, innerHeight ${f[1]}`);
  await shot('built-1287x728-button');
  await ask();
  await draftReply('preface', PREFACE);
  f = await fit();
  log.push(`${f[0] === f[1] ? 'PASS' : 'FAIL'} 1287 x 728 with the card: scrollHeight ${f[0]}, innerHeight ${f[1]}`);
  await shot('built-1287x728-card');
  await page.click('[data-draft-reject]');

  /** One sheet: the built images on the left, the design PNG on the right, each at its own width. */
  async function compare(name, rows, design, title, width) {
    await size(width * 2 + 120, 900);
    await page.goto(`${base}/robots.txt`);
    const src = (b) => `${base}/${REL}/${b}.png?${Date.now()}`;
    const rowsHtml = rows.map((row) => `<div class="row">${row.map((b) => `<img src="${src(b)}">`).join('')}</div>`).join('');
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:20px;background:#fff;font:600 22px system-ui,sans-serif;color:#1C1C1A;display:flex;gap:40px;align-items:flex-start}
      figure{margin:0}figcaption{padding:0 0 12px}img{display:block;max-width:100%;border:1px solid #B8B8B3}
      .sheet{display:flex;flex-direction:column;gap:20px}.row{display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap}.row img{max-width:100%}</style>
      <figure style="width:${width}px"><figcaption>BUILT · ${title}</figcaption><div class="sheet">${rowsHtml}</div></figure>
      <figure style="width:${width}px"><figcaption>DESIGN · ${design}</figcaption><img src="${base}/design/screens/${design}.png"></figure>`);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth), null, { timeout: 15000 });
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, timeout: 30000 });
    log.push(`PASS ${REL}/${name}.png`);
  }

  for (const w of [1440, 900]) {
    await compare(`sheet-85-${w}`, [[built[`85-${w}`]], built[`85s-${w}`]], `85-step06-part-ai-button-${w}`, `85 · the button + gray positioning, gray limit, Dedication, Acknowledgments · ${w}`, w);
    await compare(`sheet-85b-${w}`, [[built[`85b-${w}`]], built[`85bs-${w}`]], `85b-step06-preface-draft-${w}`, `85b · the Preface card + writing, new facts, no connection, after Reject · ${w}`, w);
    await compare(`sheet-86-${w}`, [[built[`86-${w}`]]], `86-step06-dedication-ideas-${w}`, `86 · the Dedication ideas · ${w}`, w);
  }
  return log.join('\n');
};
