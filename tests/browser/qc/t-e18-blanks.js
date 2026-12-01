// 07 Quality Control, E18 Part 4 (design 88, R2): group 4 lists a book part in the files (on and Final)
// whose text still has [ ] blanks: "<Part> still has N blanks: [..], [..]." as "Book part" with the name in
// bold and "Open in 06" to that part, in the E14 row style. A Draft part with blanks gives no part_blanks item
// (it is not in the files; group 1 lists it). No Mark as OK (0036 refuses it; the mock mirrors it). The item
// clears when the blanks are filled (a new version) or the part is turned off. Never "not ready".
// Run: tests/browser/run.sh qc t-e18-blanks.js
const test = async page => {
  const { log, ok } = QC.log();
  const st = globalThis.__store;
  const g = (fn, arg) => page.evaluate(fn, arg);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1300 });
  st.clean();
  const ver = (n, content) => ({ id: `8e000000-0000-4000-8000-00000000000${n}`, content, word_count: content.split(/\s+/).filter(Boolean).length });
  const ACK = 'Thank you to [name], who [what they did]. Your support made this book possible.\n\nThank you to [group] for sharing your stories.\n\nThank you to [name] for reading early drafts.';
  Object.assign(st.part('acknowledgments'), { enabled: true, status: 'final', version: ver(1, ACK) });                 // in the files, 4 blanks
  Object.assign(st.part('preface'), { enabled: true, status: 'draft', version: ver(2, 'Hello. [Add your story.]') });  // Draft: not in the files
  Object.assign(st.part('foreword'), { enabled: true, status: 'final', version: ver(3, 'A foreword. "[T]he cost [sic] fell." No blank.') });

  /** Group 4's rows, opened. */
  const rows = async (gn = 4) => {
    if (!(await g((n) => !!document.querySelector(`[data-group="${n}"]`), gn))) return [];
    if (await g((n) => document.querySelector(`[data-group="${n}"]`).getAttribute('aria-expanded') !== 'true', gn)) await page.click(`[data-group="${gn}"]`);
    return g((n) => [...document.querySelectorAll(`#qc-g${n} .qc-it`)].map((li) => {
      const a = li.querySelector('a.qc-lk');
      return { where: li.querySelector('.qc-sec').textContent, text: li.querySelector('.qc-tx').textContent.replace(/\s+/g, ' ').trim(),
        bold: (li.querySelector('.qc-tx b') || {}).textContent || null, link: a ? a.textContent.replace(/\s+/g, ' ').trim() : null,
        href: a ? a.getAttribute('href') : null, ok: !!li.querySelector('[data-ok]') };
    }), gn);
  };
  const partRows = async (gn = 4) => (await rows(gn)).filter((r) => r.where === 'Book part');

  /* ── The run: one part_blanks item, group 4, for the Final part only ── */
  await QC.open7(page);
  await QC.run(page);
  const sent = st.writes.filter((w) => w.table === 'qc_runs').pop().body;
  const items = sent.results.items.filter((x) => x.rule === 'part_blanks');
  ok(JSON.stringify(items.map((x) => [x.g, x.key, x.section_id, x.version_id, x.start, x.quote])) === JSON.stringify([[4, `${st.part('acknowledgments').id}|${st.part('acknowledgments').version.id}`, null, null, null, '']]),
    `saved run: one part_blanks in group 4, key part id first, no section (${JSON.stringify(items.map((x) => x.key))})`);
  let P = await partRows();
  ok(JSON.stringify(P.map((r) => [r.text, r.bold])) === JSON.stringify([['Acknowledgments still has 4 blanks: [name], [what they did], [group].', 'Acknowledgments']]),
    `88: the row words, name in bold (${JSON.stringify(P.map((r) => r.text))})`);
  ok(P.length === 1 && !P[0].ok, 'no Mark as OK on the row');
  ok(P.length === 1 && P[0].link === 'Open in 06: Acknowledgments' && P[0].href === `?id=${QB}&step=6&part=${st.part('acknowledgments').id}`, `Open in 06 goes to the part (${P[0] && P[0].href})`);
  ok(!(await partRows()).some((r) => /Preface|Foreword/.test(r.text)), 'no blanks row for the Draft preface (not in the files) or the foreword ([T]he, [sic])');
  ok((await partRows(1)).some((r) => r.text === 'Preface is on but not Final.'), 'the Draft preface stays a group 1 item');
  const chip = await g(() => document.querySelector('[data-group="4"]').textContent.replace(/\s+/g, ' ').trim());
  ok(/1 to check/.test(chip), `group 4 header counts it (${chip})`);
  ok(/^Ready for Format, with \d+ warnings?$/.test(await QC.txt(page, '[data-verdict] strong')), 'verdict: never "not ready"');
  // The same row as a group 1 item (E14 style, E17 part rows): same layout, label font, text size and padding.
  const look = await g(() => {
    const css = (li) => { const s = getComputedStyle(li), w = getComputedStyle(li.querySelector('.qc-sec')), t = getComputedStyle(li.querySelector('.qc-tx')); return [s.display, s.padding, s.borderTop, w.fontFamily, w.fontSize, t.fontSize].join(' | '); };
    const mine = [...document.querySelectorAll('#qc-g4 .qc-it')].find((x) => x.querySelector('.qc-sec').textContent === 'Book part');
    const e17 = [...document.querySelectorAll('#qc-g1 .qc-it')].find((x) => x.querySelector('.qc-sec').textContent === 'Book part');
    return [css(mine), css(e17)];
  });
  ok(look[0] === look[1] && /Plex Mono/.test(look[0]), `E14 row style: the same as the group 1 part row (${look[0]})`);

  /* ── No Mark as OK on the server either (0036 qc_dismissed_rule_check; the mock mirrors it) ── */
  const refused = await g(async ([b, k]) => { const r = await kdp.dismissQcIssue({ bookId: b, sectionId: null, rule: 'part_blanks', issueKey: k, label: 'Book part · blanks' }); return r.error ? r.error.code || r.error.message : 'saved'; }, [QB, items[0] && items[0].key]);
  ok(refused === '23514' && !st.dismissed.some((d) => d.rule === 'part_blanks'), `a blanks item cannot be marked as OK (${refused})`);

  /* ── One blank: the singular; more than 3 different: "and N more" ── */
  st.part('acknowledgments').version = ver(4, 'Thank you to Sam. [Add one more name.]');
  await QC.open7(page);
  await QC.run(page);
  P = await partRows();
  ok(JSON.stringify(P.map((r) => r.text)) === JSON.stringify(['Acknowledgments still has 1 blank: [Add one more name.].']), `one blank: singular (${JSON.stringify(P.map((r) => r.text))})`);
  st.part('acknowledgments').version = ver(5, '[one] [two] [three] [four] [five]');
  await QC.open7(page);
  await QC.run(page);
  P = await partRows();
  ok(JSON.stringify(P.map((r) => r.text)) === JSON.stringify(['Acknowledgments still has 5 blanks: [one], [two], [three], and 2 more.']), `five blanks: three listed (${JSON.stringify(P.map((r) => r.text))})`);

  /* ── Filled: out of date, then it clears ── */
  st.part('acknowledgments').version = ver(6, 'Thank you to Sam, who read every chapter.');
  await QC.open7(page);
  ok(await QC.has(page, '.qc-box.is-warning'), 'blanks filled (a new version): Out of date');
  await QC.run(page);
  ok((await partRows()).length === 0, 'Run again: the filled part clears');

  /* ── Off: it clears too ── */
  st.part('acknowledgments').version = ver(7, ACK);
  await QC.open7(page);
  await QC.run(page);
  ok((await partRows()).length === 1, 'blanks back: the row is back');
  st.part('acknowledgments').enabled = false;
  await QC.open7(page);
  await QC.run(page);
  ok((await partRows()).length === 0, 'the part turned off: the row clears');

  /* ── Open in 06 lands on the part, with the 06 bar ── */
  st.part('acknowledgments').enabled = true;
  await QC.open7(page);
  await QC.run(page);
  await rows();
  globalThis.__modes.parts = 1;
  await page.click('#qc-g4 a[href*="&part="]');
  await page.waitForURL(/step=6&part=/, { timeout: 8000 });
  const landed = await page.waitForFunction(() => { const t = document.querySelector('#wrSecTitle'); return t && t.textContent === 'Acknowledgments' && !!document.querySelector('[data-editor]'); }, null, { timeout: 10000 }).then(() => true, () => false);
  const bar = await g(() => { const b = document.querySelector('[data-blank-bar]'); return b && !b.hidden ? (b.querySelector('strong') || {}).textContent : null; });
  ok(landed && bar === '4 blanks to fill.', `Open in 06: Acknowledgments opens in 06 with its bar (${bar})`);
  globalThis.__modes.parts = 0;

  ok(errs.length === 0, `no page errors (${errs.join(' | ')})`);
  ok(!st.calls.some((c) => c.startsWith('ERR')), `no mock errors (${st.calls.filter((c) => c.startsWith('ERR')).join(' | ')})`);
  return log.join('\n');
};
