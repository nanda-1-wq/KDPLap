// Fix batch 2 item 3 (PRODUCE gate 2 G5): a Manual count that differs from the
// last import keeps the imported number on its source line:
// "Manual · edited Today · Import said 0 (Oct 20)". No words when the numbers
// match, with no import, or for an empty count. The counting limits are pinned
// here and in migration 0006. Screenshots at 1440 and 900.
// Run: tests/browser/run.sh topic t-import-said.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => E11.check(out, name, !!cond, got);
  const store = globalThis.__store;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const day = async (iso) => { globalThis.__now = iso; await page.clock.setFixedTime(new Date(iso)); };
  const open = async (topic) => {
    if (topic) store.topic = JSON.parse(JSON.stringify(topic));
    await page.goto(`${E11.base}/app/topic.html?id=${T}`, { waitUntil: 'domcontentloaded' });
    await page.locator('#f-winning').waitFor({ timeout: 10000 });
  };
  const lines = () => page.evaluate(() => ['winning', 'dead', 'authority'].map((k) => document.getElementById(`f-${k}-source`).textContent));
  const saved = () => page.locator('[data-state="saved"]').waitFor({ timeout: 10000 });
  const M = 'Manual · edited Today';
  await page.setViewportSize({ width: 1440, height: 900 });
  await day(NOW);

  // 1. Manual over an import, the numbers differ.
  await open(topicWith({ winning: [3, 'manual'], dead: [6, 'manual'], authority: [1, 'manual'] }));
  let l = await lines();
  ok('differ: winning says 0', l[0] === `${M} · Import said 0 (Oct 20)`, l[0]);
  ok('differ: low-traction says 9', l[1] === `${M} · Import said 9 (Oct 20)`, l[1]);
  ok('differ: authority says 5', l[2] === `${M} · Import said 5 (Oct 20)`, l[2]);
  ok('the input is described by the line', (await page.locator('#f-winning').getAttribute('aria-describedby')).split(' ').includes('f-winning-source'));
  await E11.shot(page, 't-import-said-1440', out, 1440);
  await E11.shot(page, 't-import-said-900', out, 900);
  ok('900: no sideways scroll', !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  await page.setViewportSize({ width: 1440, height: 900 });

  // 2. No words.
  await open(topicWith({ winning: [0, 'manual'], dead: [9, 'manual'], authority: [5, 'manual'] }));
  l = await lines();
  ok('equal numbers: no words', same(l, [M, M, M]), l);
  await open(topicWith({ winning: [3, 'manual'], dead: [6, 'manual'], authority: [1, 'manual'] }, []));
  l = await lines();
  ok('manual with no import: no words', same(l, [M, M, M]), l);
  await open(topicWith({ winning: null, dead: null, authority: null }));
  l = await lines();
  ok('empty counts over an import: no words', same(l, ['', '', '']), l);
  await open(topicWith({ winning: [0, 'imported'], dead: [9, 'imported'], authority: [5, 'imported'] }));
  l = await lines();
  ok('imported counts: no words', same(l, Array(3).fill('Imported · Oct 20')), l);

  // 3. Typing: the words come at once and stay after the save, and go when the numbers match or the count is empty.
  await page.locator('#f-winning').fill('3');
  l = await lines();
  ok('typed 3 over an imported 0: the words show at once', l[0] === `${M} · Import said 0 (Oct 20)`, l[0]);
  ok('the other counts do not change', same(l.slice(1), Array(2).fill('Imported · Oct 20')), l);
  await saved();
  l = await lines();
  ok('the words stay after the save', l[0] === `${M} · Import said 0 (Oct 20)`, l[0]);
  ok('the save sends the count only', same(store.patches, [{ winning_count: 3 }]), store.patches);
  await page.locator('#f-winning').fill('0');
  l = await lines();
  ok('typed the imported number again: no words', l[0] === M, l[0]);
  await page.locator('#f-winning').fill('');
  l = await lines();
  ok('cleared: no words', l[0] === '', l[0]);
  await page.locator('#f-winning').blur();
  await saved();

  // 4. A re-import, through the real dialog, keeps the manual counts.
  const reimport = async (replace) => {
    await page.locator('#view [data-import]').first().click();
    await page.locator('#impText').fill('Amazon page 1 results. '.repeat(60));
    await page.locator('[data-act="analyze"]').click();
    await page.locator('[data-act="save"]').click();
    const kept = await page.locator('.import-confirm-list .muted-text').allTextContents();
    if (replace) await page.locator('[data-replace-manual]').check();
    await page.locator('[data-act="commit"]').click();
    await page.locator('dialog[open]').waitFor({ state: 'detached', timeout: 10000 });
    return kept;
  };
  await open(topicWith({ winning: [3, 'manual'], dead: [6, 'manual'], authority: [1, 'manual'] }));
  const kept = await reimport(false);
  ok('the import dialog keeps its own words', same(kept, Array(3).fill(`(${M})`)), kept);
  l = await lines();
  ok('re-import: the new numbers, Today', same(l, [2, 1, 3].map((n) => `${M} · Import said ${n} (Today)`)), l);
  await day('2026-12-20T12:00:00+00:00');
  await open();
  l = await lines();
  ok('re-import, read again on Dec 20: the new numbers and date', same(l, [2, 1, 3].map((n) => `Manual · edited Dec 14 · Import said ${n} (Dec 14)`)), l);
  await reimport(true);
  l = await lines();
  ok('re-import that replaces the manual counts: no words', same(l, Array(3).fill('Imported · Today')), l);

  // 5. The counting limits: each book sits on a limit or one step past it.
  const edge = [
    ['winning at 30,000 / 250', 30000, 250, ['winning']],
    ['not winning at 30,001', 30001, 250, []],
    ['not winning at 251 reviews', 30000, 251, []],
    ['low-traction at 150,000 / 30', 150000, 30, ['dead']],
    ['not low-traction at 149,999', 149999, 30, []],
    ['not low-traction at 29 reviews', 150000, 29, []],
    ['authority at 500', 60000, 500, ['authority']],
    ['not authority at 499', 60000, 499, []],
    ['authority with no BSR', null, 500, ['authority']],
    ['nothing with no reviews', 900, null, []]
  ];
  for (const [name, bsr, reviews, want] of edge) {
    const got = await page.evaluate((b) => kdpTopics.bookCounts([b]), pageBook(name, bsr, reviews));
    ok(`limit: ${name}`, KEYS3.every((k) => got[`${k}_count`] === (want.includes(k) ? 1 : 0)), got);
  }
  const off = await page.evaluate((b) => kdpTopics.bookCounts([b]), pageBook('off', 900, 12, false));
  ok('limit: a book that is not used counts as nothing', same(off, { winning_count: 0, dead_count: 0, authority_count: 0 }), off);
  const sql = await page.evaluate(async () => (await (await fetch('/supabase/migrations/0006_topic_import.sql')).text()).replace(/\s+/g, ' '));
  ok('0006 has the same limits', ['b.bsr <= 30000 and b.reviews <= 250)', 'b.bsr >= 150000 and b.reviews >= 30)', 'b.reviews >= 500)'].every((s) => sql.includes(s)));
  // The same limits on the page: every edge book is in the import, 1 / 1 / 2 count.
  await open(topicWith({ winning: [9, 'manual'], dead: [8, 'manual'], authority: [7, 'manual'] }, edge.map(([n, b, r]) => pageBook(n, b, r))));
  l = await lines();
  ok('the page counts the edge books 1, 1, 2', same(l, [1, 1, 2].map((n) => `${M} · Import said ${n} (Oct 20)`)), l);
  return out.join('\n');
};
