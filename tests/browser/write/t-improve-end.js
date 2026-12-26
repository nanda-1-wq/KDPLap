// Step 06 Write: where the selection of Improve ends (after v4, small job 1). A whole paragraph above a heading,
// a list or bold words, and a whole list item above another one: Improve takes that line alone. It used to take the
// next line too, because the end jumped over its Markdown signs ("## ", "- ", "**").
// For each: a real triple click and an exact selection; the count in the menu, the selection on the page, and the
// "selection" and "after" that go out. Then one Accept, Create image > Suggest, one letter of the next line, a foreword.
// Run: tests/browser/run.sh write t-improve-end.js
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (cond, msg) => log.push(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt, until } = h;
  const P1 = 'Lift your shoulders toward your ears. Then roll them back and down.';
  const H = '## Breathing first';
  const P2 = 'Breathe in before you move. Breathe out as you lower.';
  const L1 = '- Sit near the front of your chair', L2 = '- Keep both feet flat on the floor';
  const P3 = 'Turn it around for the second round. Rest when you need to.';
  const P4 = '**Stop if it hurts.** Pain is a sign to rest.';
  const TEXT = [P1, H, P2, `${L1}\n${L2}`, P3, P4].join('\n\n');
  const plain = (md) => md.replace(/^(## |- )/gm, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  /** The whole block of the editor whose text is `words`: with a real triple click, or from its first to its last letter. */
  const pick = async (words, how) => {
    // The text moves when a card above it closes and when the selection goes away: first that, then the place is measured.
    await g(() => getSelection().removeAllRanges());
    await page.waitForTimeout(150);
    const at = await g(([words, exact]) => {
      const ed = document.querySelector('[data-editor]');
      const b = [...ed.querySelectorAll('p, h2, li')].find((x) => x.textContent.trim() === words);
      if (!b) throw new Error(`not in the editor: ${words}`);
      b.scrollIntoView({ block: 'center' });
      const t = [], w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) t.push(w.currentNode);
      const r = document.createRange();
      if (exact) {
        ed.focus();
        r.setStart(t[0], 0);
        r.setEnd(t[t.length - 1], t[t.length - 1].length);
        getSelection().addRange(r);
        return null;
      }
      r.setStart(t[0], 1);
      r.setEnd(t[0], 3);
      const q = r.getBoundingClientRect();
      return [q.left + q.width / 2, q.top + q.height / 2];
    }, [words, how === 'exact']);
    if (at) await page.mouse.click(at[0], at[1], { clickCount: 3 });
    await page.waitForTimeout(80);
    // The selection starts in this block. Does its end stand in the next one already? A triple click does that in Chromium.
    return g((words) => {
      const r = getSelection().getRangeAt(0);
      const of = (n) => { const b = (n.nodeType === 1 ? n : n.parentElement).closest('p, h2, li'); return b ? b.textContent.trim() : ''; };
      if (of(r.startContainer) !== words) throw new Error(`the click hit another block: ${of(r.startContainer)}`);
      return of(r.endContainer) !== words;
    }, words);
  };
  const menu = async () => { await page.click('[data-imp-open]'); await page.waitForSelector('[data-imp-menu]', { timeout: 3000 }); };
  const selected = () => g(() => getSelection().toString().replace(/\s+/g, ' ').trim());
  const imps = () => g(() => window.__imp.requests.map((r) => r.body));
  /** Improve in the open menu, up to the call. */
  const send = async () => {
    const n = (await imps()).length;
    await page.click('[data-imp-act="improve"]');
    await until((n) => window.__imp.requests.length === n + 1, n);
    return (await imps())[n];
  };
  const cancel = async () => { await page.click('[data-imp-cancel]'); await page.waitForSelector('[data-imp-close]', { timeout: 3000 }); await page.click('[data-imp-close]'); };
  await page.setViewportSize({ width: 1440, height: 960 });
  await h.text(TEXT);

  /* ── 1. The passage: what the menu says, what is selected, what goes out ── */
  const reached = [];
  for (const [name, md, next, sentences] of [
    ['a paragraph above a heading', P1, H, 2],
    ['a paragraph above a list', P2, L1, 2],
    ['a paragraph above bold words', P3, P4, 2],
    ['a list item above another item', L1, L2, 1],
    ['the last paragraph', P4, '', 1],   // one sentence by the rule: a full stop inside bold does not end one
  ]) {
    for (const how of ['triple click', 'exact']) {
      const over = await pick(plain(md), how);
      if (how === 'triple click' && next) reached.push(over);
      await menu();
      const head = await txt('.wr-imp-head'), sel = await selected();
      const want = `${count(sentences, 'sentence', 'sentences')} · ${count(st.count(md), 'word', 'words')}`;
      ok(head === want, `${name}, ${how}: the menu says "${want}" (${head})`);
      ok(sel === plain(md), `${name}, ${how}: only that block is selected on the page (${sel})`);
      const req = await send();
      ok(req.selection === md, `${name}, ${how}: "selection" is that block (${JSON.stringify(req.selection)})`);
      const after = TEXT.slice(TEXT.indexOf(md) + md.length).trim();
      ok(req.after === after && req.after.startsWith(next), `${name}, ${how}: "after" starts with the next line (${JSON.stringify(req.after.slice(0, 40))})`);
      await cancel();
    }
  }
  ok(reached.every(Boolean), `the triple click is a real one: its end stands in the next block (${reached})`);

  /* ── 2. A selection that goes one letter into the next line takes that line, as before ── */
  await g(([a, b]) => {
    const ed = document.querySelector('[data-editor]'), at = (s) => [...ed.children].find((x) => x.textContent === s).firstChild;
    ed.focus();
    const r = document.createRange();
    r.setStart(at(a), 0);
    r.setEnd(at(b), 1);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  }, [P1, plain(H)]);
  await page.waitForTimeout(80);
  await menu();
  const more = await send();
  ok(more.selection === `${P1}\n\n${H}` && more.after.startsWith(P2), `one letter of the heading selected: the heading is in it (${JSON.stringify(more.selection)})`);
  await cancel();

  /* ── 3. Create image > Suggest: the same passage ── */
  await pick(plain(P2), 'triple click');
  await menu();
  await page.click('[data-imp-image]');
  await page.waitForSelector('[data-fig-panel]', { timeout: 3000 });
  await page.click('[data-fig-kind="diagram"]');
  await page.click('[data-fig-type="steps"]');
  await h.ask();
  const fig = (await h.sent()).at(-1);
  ok(fig.stage === 'figure_suggest' && fig.selection === P2, `Create image: only the selected paragraph is sent (${JSON.stringify(fig.selection)})`);
  ok(fig.after.startsWith(L1), `Create image: "after" starts with the list (${JSON.stringify(fig.after.slice(0, 40))})`);
  await h.act('cancel');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  /* ── 4. Accept: the heading under it stays, once and unchanged ── */
  await h.text(TEXT);
  await pick(plain(P1), 'triple click');
  await menu();
  const req = await send();
  const OUT = 'Lift your shoulders to your ears. Roll them back, then let them drop.';
  const id = '5a000000-0000-4000-8000-0000000000e1';
  st.suggestions[id] = { id, section_id: req.sectionId, action: req.action, selection: req.selection, output: OUT, base_version_id: req.baseVersionId, used_at: null, created_at: new Date().toISOString() };
  await g((b) => window.__imp.reply(200, b), { stage: 'section_improve', suggestionId: id, action: req.action, text: OUT, words: { before: st.count(req.selection), after: st.count(OUT) }, flagged: 0, notes: { markersLost: 0, newNames: [], structureChanged: null } });
  await page.waitForSelector('[data-imp-accept]', { timeout: 3000 });
  await page.click('[data-imp-accept]');
  await until(() => !document.querySelector('[data-imp-card]'));
  const saved = st.versions.find((v) => v.id === st.sectionOf(st.s42).s.current_version_id);
  const want = TEXT.replace(P1, OUT);
  ok(saved.source === 'improve' && saved.content === want, `Accept: the saved text is right (${JSON.stringify(saved.content.slice(0, 120))})`);
  const page4 = await g(() => ({ md: kdpMarkdown.fromDom(document.querySelector('[data-editor]')), heads: [...document.querySelectorAll('[data-editor] h2')].map((x) => x.textContent) }));
  ok(page4.md === want && page4.heads.join('|') === plain(H), `Accept: the heading is in the editor, once (${page4.heads.join('|')})`);

  /* ── 5. A book part: a foreword ── */
  globalThis.__modes.parts = 1;
  const part = st.partOf(W1, 'foreword');
  part.enabled = true;
  const F1 = 'I met Nora at a class for stiff knees. She made it easy to start.';
  const v = { id: '8ff00000-0000-4000-8000-0000000000e1', part_id: part.id, version_no: 1, content: `${F1}\n\n## Why this book\n\n- It is short`, word_count: 20, source: 'manual', label: null, partial: false, created_at: new Date().toISOString() };
  st.parts.versions.push(v);
  part.current_version_id = v.id;
  await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&part=${part.id}`, { waitUntil: 'domcontentloaded' });
  await until(() => { const e = document.querySelector('[data-editor]'); return !!e && e.textContent.includes('stiff knees'); });
  await page.waitForTimeout(300);
  await pick(F1, 'triple click');
  await menu();
  const pr = await send();
  ok(pr.stage === 'part_improve' && pr.partId === part.id && pr.selection === F1 && pr.after.startsWith('## Why this book'), `a foreword: the paragraph alone (${JSON.stringify(pr.selection)}, after ${JSON.stringify(pr.after.slice(0, 20))})`);
  return log.join('\n');
};
