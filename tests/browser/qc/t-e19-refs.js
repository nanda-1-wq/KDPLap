// 07 Quality Control, E19 Part 3 (design 91): References on with no sources in 02 gives one group 1 item,
// "References is on, but your book has no sources in 02 Research.", as "Book part" with the name in bold and
// "Open in 02" (step 2, not a part address). No Mark as OK (the mock refuses it as 0040 does). Alone, and with
// Dedication (design 84) in the fixed part order. With a source (in the files) or off: no item. Open in 02
// lands on 02 Research. The verdict stays "Ready for Format, with N warnings". Hostile citations never show.
// Run: tests/browser/run.sh qc t-e19-refs.js
const test = async page => {
  const { log, ok } = QC.log();
  const st = globalThis.__store;
  const g = (fn, arg) => page.evaluate(fn, arg);
  await page.setViewportSize({ width: 1440, height: 1300 });
  st.clean();
  // The 0040 row: references after acknowledgments, no status, no version (the mock's 8 rows have none).
  const REF = '99999999-0000-4000-8000-000000000019';
  const at = st.parts.findIndex((p) => p.kind === 'acknowledgments') + 1;
  st.parts.splice(at, 0, { id: REF, kind: 'references', enabled: true, status: null, version: null });
  st.refs = [];

  const rows1 = async () => {
    if (await g(() => document.querySelector('[data-group="1"]').getAttribute('aria-expanded') !== 'true')) await page.click('[data-group="1"]');
    return g(() => [...document.querySelectorAll('#qc-g1 .qc-it')].map((li) => {
      const a = li.querySelector('a.qc-lk');
      return { where: li.querySelector('.qc-sec').textContent, text: li.querySelector('.qc-tx').textContent.replace(/\s+/g, ' ').trim(),
        bold: (li.querySelector('.qc-tx b') || {}).textContent || null, link: a ? a.textContent.replace(/\s+/g, ' ').trim() : null,
        href: a ? a.getAttribute('href') : null, go: a ? a.dataset.go || null : null, ok: !!li.querySelector('[data-ok]') };
    }));
  };
  const partRows = async () => (await rows1()).filter((r) => r.where === 'Book part');
  const head1 = () => g(() => document.querySelector('[data-group="1"]').textContent.replace(/\s+/g, ' ').trim());
  const MSG = 'References is on, but your book has no sources in 02 Research.';

  /* ── 91 left: References alone ── */
  await QC.open7(page);
  await QC.run(page);
  const sent = st.writes.filter((w) => w.table === 'qc_runs').pop().body;
  const items = sent.results.items.filter((x) => x.rule.startsWith('part_'));
  ok(JSON.stringify(items.map((x) => [x.g, x.rule, x.key, x.section_id, x.version_id, x.quote, x.message])) === JSON.stringify([[1, 'part_no_sources', `${REF}|none`, null, null, '', MSG]]),
    `saved run: one part_no_sources item, key "<part id>|none" (${JSON.stringify(items.map((x) => x.rule))})`);
  let P = await partRows();
  ok(JSON.stringify(P.map((r) => [r.text, r.bold])) === JSON.stringify([[MSG, 'References']]), `91: the References row, name in bold (${JSON.stringify(P.map((r) => r.text))})`);
  // The app's E14 words are "N to check" (designs 84, 88 and 91 draw "N to look at": an older difference, not E19's).
  ok(/Complete/.test(await head1()) && /(^|\D)1 to check/.test(await head1()), `group 1 head: Complete, 1 to check (${await head1()})`);
  ok(P.length === 1 && P[0].link === 'Open in 02: References' && P[0].href === `?id=${QB}&step=2` && P[0].go === '2',
    `Open in 02 goes to step 2, named for screen readers (${P[0] && P[0].link} ${P[0] && P[0].href})`);
  ok(P.every((r) => !r.ok), 'no Mark as OK on the References row');
  ok(/^Ready for Format, with \d+ warnings?$/.test(await QC.txt(page, '[data-verdict] strong')), `verdict: never "not ready" (${await QC.txt(page, '[data-verdict] strong')})`);

  /* ── No Mark as OK on the server either (0040 qc_dismissed_rule_check; the mock mirrors it) ── */
  const refused = await g(async ([b, k]) => { const r = await kdp.dismissQcIssue({ bookId: b, sectionId: null, rule: 'part_no_sources', issueKey: k, label: 'Book part · References' }); return r.error ? r.error.code || r.error.message : 'saved'; }, [QB, `${REF}|none`]);
  ok(refused === '23514' && !st.dismissed.some((d) => d.rule.startsWith('part_')), `part_no_sources cannot be marked as OK (${refused})`);

  /* ── 91 right: with Dedication, the fixed part order ── */
  st.part('dedication').enabled = true;
  await QC.open7(page);
  await QC.run(page);
  P = await partRows();
  ok(JSON.stringify(P.map((r) => [r.text, r.link])) === JSON.stringify([['Dedication is on but empty.', 'Open in 06: Dedication'], [MSG, 'Open in 02: References']]),
    `91: Dedication then References, each with its link (${JSON.stringify(P.map((r) => r.text))})`);
  ok(/(^|\D)2 to check/.test(await head1()), `group 1 head: 2 to check (${await head1()})`);

  /* ── A source in 02 (References in the files) or the part off: no item ── */
  st.part('dedication').enabled = false;
  st.refs = ['<img src=x onerror="window.__xss=1"> Smith, A. (2020).'];
  await QC.open7(page);
  await QC.run(page);
  ok((await partRows()).length === 0, 'with a source (in the files): no References row');
  ok(await g(() => !window.__xss && !document.querySelector('[data-qc] img') && !document.querySelector('[data-qc]').textContent.includes('onerror')), 'a hostile citation: never in 07');
  st.refs = [];
  st.part('references').enabled = false;
  await QC.open7(page);
  await QC.run(page);
  ok((await partRows()).length === 0, 'References off: no row');

  /* ── Open in 02 lands on 02 Research ── */
  st.part('references').enabled = true;
  await QC.open7(page);
  await QC.run(page);
  await rows1();
  await page.click('#qc-g1 a.qc-lk[data-go="2"]');
  await page.waitForURL(/[?&]step=2\b/, { timeout: 8000 }).catch(() => {});
  ok(/[?&]step=2\b/.test(page.url()), `Open in 02: the wizard goes to step 2 (${page.url().split('?')[1]})`);
  return log.join('\n');
};
