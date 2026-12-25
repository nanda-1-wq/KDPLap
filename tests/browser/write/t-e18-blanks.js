// Step 06 Write, E18 Part 4 (design 87, P-4): the [ ] blanks of a book part.
// Every blank is marked with ::highlight(kdp-blank); the amber bar under the toolbar says
// "N blanks to fill." (singular for one); bar and marks follow typing; book parts only (a chapter
// section with "[name]" gets neither); Final is never blocked; the Versions tag "AI DRAFT" on an
// ai_draft version and the foot "Saved as vN · AI draft"; 06 at 1287 x 728 with the bar: no page scroll.
// Run: tests/browser/run.sh write t-e18-blanks.js
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (cond, msg) => log.push(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  const st = globalThis.__store;
  const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';
  const g = (fn, arg) => page.evaluate(fn, arg);
  const until = async (fn, arg, ms = 4000) => { try { await page.waitForFunction(([src, a]) => { try { return (0, eval)(`(${src})`)(a); } catch (e) { return false; } }, [fn.toString(), arg], { timeout: ms }); return true; } catch (e) { return false; } };
  const part = (k) => st.partOf(W1, k);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  globalThis.__modes.parts = 1;
  const ACK = 'Thank you to [name], who [what they did]. Your support made this book possible.\n\nThank you to [group] for sharing your study struggles and your small wins with me.\n\nThank you to [name] for reading early drafts and telling me the truth.\n\nAnd thank you, the reader, for giving these habits a try.';
  const PREF = 'This book is for adults who study after work.\n\n[Add one sentence about your own experience with the topic.]\n\nIt starts from your real day. A quote: "[T]he mind [sic] grows." [Verify: no source]';
  /** A saved version of a part, as the server keeps it. */
  const put = (k, content, source) => {
    const row = part(k);
    const v = { id: `8e180000-0000-4000-8000-${String(st.parts.versions.length + 1).padStart(12, '0')}`, part_id: row.id, version_no: st.parts.versions.filter((x) => x.part_id === row.id).length + 1,
      content, word_count: st.count(content), source, label: null, partial: false, created_at: new Date().toISOString() };
    st.parts.versions.push(v);
    row.current_version_id = v.id;
    row.enabled = true;
    return v;
  };
  const open = async (q, w = 1440, h = 900) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&${q}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-editor]', { timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
  };
  /** What 06 shows of the blanks: the bar and the marked text. */
  const blanks = () => g(() => {
    const bar = document.querySelector('[data-blank-bar]');
    const h = window.CSS && CSS.highlights && CSS.highlights.get('kdp-blank');
    return { bar: !!bar, shown: !!bar && !bar.hidden && getComputedStyle(bar).display !== 'none', words: bar ? bar.textContent.replace(/\s+/g, ' ').trim() : '',
      bold: bar ? (bar.querySelector('strong') || {}).textContent : '', marks: h ? [...h].map((r) => r.toString()) : [] };
  });
  /** Selects the first place of `s` in the editor (one text node). */
  const pick = (s) => g((s) => {
    const ed = document.querySelector('[data-editor]');
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const at = n.nodeValue.indexOf(s);
      if (at < 0) continue;
      ed.focus();
      const r = document.createRange();
      r.setStart(n, at); r.setEnd(n, at + s.length);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      return true;
    }
    return false;
  }, s);

  const vAck = put('acknowledgments', ACK, 'ai_draft');
  put('preface', PREF, 'manual');

  /* ══ Acknowledgments: 4 blanks, the bar and the marks ══ */
  await open(`part=${part('acknowledgments').id}`);
  let b = await blanks();
  ok(b.shown && b.words === '4 blanks to fill. Replace each [ ] with your own words before you set this part to Final.', `bar words (${b.words})`);
  ok(b.bold === '4 blanks to fill.', `bar: the count in bold (${b.bold})`);
  ok(JSON.stringify(b.marks) === JSON.stringify(['[name]', '[what they did]', '[group]', '[name]']), `marks: every blank (${JSON.stringify(b.marks)})`);
  const look = await g(() => {
    const bar = document.querySelector('[data-blank-bar]');
    const tools = document.querySelector('.wr-tools');
    const ed = document.querySelector('[data-editor]');
    const cs = getComputedStyle(bar);
    const probe = document.createElement('i'); probe.style.color = 'var(--warning-bg)'; document.body.append(probe);
    const tint = getComputedStyle(probe).color; probe.remove();
    return { under: Math.abs(bar.getBoundingClientRect().top - tools.getBoundingClientRect().bottom) < 1.5, above: bar.getBoundingClientRect().bottom <= ed.getBoundingClientRect().top + 1,
      bg: cs.backgroundColor === tint, icon: !!bar.querySelector('svg'), h: bar.getBoundingClientRect().height };
  });
  ok(look.under && look.above && look.bg && look.icon, `bar: under the toolbar, above the text, amber tint, with an icon (${JSON.stringify(look)})`);

  /* ══ Foot and Versions: AI draft ══ */
  const foot = await g(() => document.querySelector('[data-foot-text]').textContent.trim());
  ok(foot === 'Saved as v1 · AI draft · just now', `foot: ${foot}`);
  if (!(await g(() => getComputedStyle(document.querySelector('.wr-side')).display !== 'none'))) await page.click('[data-panel-toggle]');
  await page.click('[data-tab="versions"]');
  const ver = () => g(() => [...document.querySelectorAll('.wr-vers > .wr-ver:not(.is-unsaved)')].map((li) => ({
    top: li.querySelector('.wr-ver-top strong').textContent.trim(), tag: (li.querySelector('.wr-tag-src') || {}).textContent || '',
    font: li.querySelector('.wr-tag-src') ? getComputedStyle(li.querySelector('.wr-tag-src')).fontFamily : '' })));
  let vs = await ver();
  ok(vs.length === 1 && vs[0].top === 'v1' && vs[0].tag === 'AI DRAFT' && /Plex Mono/.test(vs[0].font), `Versions: v1 with the AI DRAFT tag, mono (${JSON.stringify(vs)})`);

  /* ══ Typing over a blank: its mark goes, the count follows ══ */
  ok(await pick('[group]'), 'select [group]');
  await page.keyboard.type('my study group');
  ok(await until(() => (document.querySelector('[data-blank-n]') || {}).textContent === '3 blanks to fill.'), 'typing: the bar says 3 blanks');
  b = await blanks();
  ok(JSON.stringify(b.marks) === JSON.stringify(['[name]', '[what they did]', '[name]']), `typing: the filled blank has no mark (${JSON.stringify(b.marks)})`);
  // Typing inside a blank keeps it a blank (its text changes), and its mark follows the new text.
  ok(await pick('what they did'), 'select inside [what they did]');
  await page.keyboard.type('what they did for me');
  b = await blanks();
  ok(b.marks.includes('[what they did for me]') && b.bold === '3 blanks to fill.', `typing inside a blank: still marked (${JSON.stringify(b.marks)})`);
  ok(await pick('[what they did for me]'), 'select [what they did for me]');
  await page.keyboard.type('read every chapter');
  ok(await pick('[name]'), 'select the first [name]');
  await page.keyboard.type('Sam');
  b = await blanks();
  ok(b.bold === '1 blank to fill.' && b.words.startsWith('1 blank to fill. Replace each'), `one left: singular (${b.words})`);
  ok(JSON.stringify(b.marks) === JSON.stringify(['[name]']), `one left: one mark (${JSON.stringify(b.marks)})`);

  /* ══ Final is never blocked ══ */
  await page.selectOption('[data-status]', 'final');
  ok(await until(() => [...document.querySelectorAll('[data-part] .wr-pill')].some((p) => p.classList.contains('is-final'))), 'Final with a blank left: the pill is Final');
  for (let i = 0; i < 40 && part('acknowledgments').status !== 'final'; i++) await page.waitForTimeout(100);
  ok(part('acknowledgments').status === 'final', `Final with a blank left: saved (${part('acknowledgments').status})`);
  ok((await blanks()).shown, 'Final: the bar still warns');

  /* ══ The last blank filled: no bar, no mark; a new version has no tag ══ */
  ok(await pick('[name]'), 'select the last [name]');
  await page.keyboard.type('Lee');
  b = await blanks();
  ok(!b.shown && b.marks.length === 0, `all filled: the bar goes away, no mark (${JSON.stringify(b)})`);
  await page.click('[data-save-version]');
  ok(await until(() => /^Saved as v2 · /.test((document.querySelector('[data-foot-text]') || {}).textContent || '')), 'Save version: v2');
  const foot2 = await g(() => document.querySelector('[data-foot-text]').textContent.trim());
  ok(!/AI draft/.test(foot2), `v2 foot: no "AI draft" (${foot2})`);
  // The foot says "Saved as v2" first; the list of versions is read again after it.
  await until(() => document.querySelectorAll('.wr-vers > .wr-ver:not(.is-unsaved)').length === 2);
  vs = await ver();
  ok(vs.length === 2 && vs.find((v) => v.top === 'v1').tag === 'AI DRAFT' && vs.find((v) => /^v2 · /.test(v.top)).tag === '', `Versions: v1 keeps AI DRAFT, v2 has none (${JSON.stringify(vs.map((v) => [v.top, v.tag]))})`);
  ok(st.parts.versions.find((v) => v.id === vAck.id).source === 'ai_draft', 'v1 stays ai_draft');

  /* ══ Preface: one blank; [T]he, [sic] and the Verify pill are not blanks ══ */
  await open(`part=${part('preface').id}`);
  b = await blanks();
  ok(b.shown && b.bold === '1 blank to fill.', `preface: 1 blank (${b.words})`);
  ok(JSON.stringify(b.marks) === JSON.stringify(['[Add one sentence about your own experience with the topic.]']), `preface: only the real blank is marked (${JSON.stringify(b.marks)})`);
  ok(!/AI draft/.test(await g(() => document.querySelector('[data-foot-text]').textContent)), 'preface: a manual version says no "AI draft"');

  /* ══ A part with no blank: no bar ══ */
  put('dedication', 'For every adult who studies after a long day.', 'manual');
  await open(`part=${part('dedication').id}`);
  b = await blanks();
  ok(b.bar && !b.shown && b.marks.length === 0, 'dedication with no blank: no bar, no mark');

  /* ══ Chapter sections: never (P-4) ══ */
  const sec = st.outline[W1].find((c) => c.sections && c.sections.length).sections[0];
  st.addVersion(sec.id, 'A section with [name] and [what they did] in it, and more words.', 'manual');
  await open(`section=${sec.id}`);
  b = await blanks();
  ok(!b.bar && b.marks.length === 0, `section with [name]: no bar, no mark (${JSON.stringify(b)})`);
  await page.click('[data-editor]');
  await page.keyboard.type(' [group]');
  await page.waitForTimeout(200);
  b = await blanks();
  ok(!b.bar && b.marks.length === 0, 'section: typing a blank adds nothing');
  await page.waitForTimeout(1200);   // the draft autosave of the typed text, before the page is left

  /* ══ 1287 x 728 with the bar: no page scroll ══ */
  put('acknowledgments', ACK, 'manual');
  await open(`part=${part('acknowledgments').id}`, 1287, 728);
  const fit = await g(() => [document.scrollingElement.scrollHeight, innerHeight]);
  ok((await blanks()).shown && fit[0] === fit[1], `1287 x 728 with the bar: scrollHeight === innerHeight (${fit})`);

  ok(errs.length === 0, `no page errors (${errs.join(' | ').slice(0, 200)})`);
  return log.join('\n');
};
