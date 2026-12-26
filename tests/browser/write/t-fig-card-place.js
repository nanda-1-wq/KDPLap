// Step 06 Write (v4 Create image): the number on the card (prints as "Figure 4.2") is the number that the figure has in
// the editor after Insert. Both are read from the page and compared. The hard case: the selection goes from text over
// figures into a heading. The figure goes above the heading, so also above those figures.
// Fixed cases, "Start empty" then Cancel, and 48 random selections with a fixed seed over texts with 0 to 4 figures.
// Run: tests/browser/run.sh write t-fig-card-place.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page), x = T.x(), { P1, P2, P3, H, UL, join: j, expand } = FIG_EDITOR;
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const open = (md) => x.env.open({ s43: expand(md) }, 's43');
  const md = () => x.run('return MD.fromDom(ed());');

  /** The new figure is F1, and no text here has an F1 before Insert. gap: figures between it and the heading that ends the selection. */
  const insert = async (how) => {
    await x.card('F1', how);
    const card = await x.run(`const m = /prints as "(.*)"/.exec(document.querySelector('label[for="fig-caption"]').textContent); return m ? m[1] : '';`);
    await x.run(`document.querySelector('[data-fig-insert]').click(); await wait(() => !document.querySelector('[data-fig-panel]'), 'the card is closed'); await nap(40);`);
    const got = await x.run(`
      const said = (f) => f.shadowRoot.querySelector('[part="caption"]').textContent.split(' · '), after = (p, q) => !!(p.compareDocumentPosition(q) & 4);
      const mine = figs().filter((f) => said(f)[1] === a[0]), end = window.__end;
      const gap = mine.length === 1 && end && end.isConnected && /^H/.test(end.nodeName) ? figs().filter((f) => after(mine[0], f) && after(f, end)).length : 0;
      return { mine: mine.length, text: mine.length ? said(mine[0])[0] : '', all: figs().map((f) => said(f)[0]).join(', '), gap };`, FIG_EDITOR.FIGURES.F1.caption);
    return { card, ...got, same: got.mine === 1 && /^Figure 4\.\d$/.test(card) && card === got.text };
  };

  /* ── 1. Fixed cases ── */

  const sel = (from, to) => async () => { await x.caret(from, to); };
  const HEAD = ['|First you', 'Next step|'];
  const row = async (name, text, place, how, want) => {
    try {
      await open(text);
      await x.run('window.__end = null;');
      await place();
      const r = await insert(how);
      ok(r.same && r.text === want, `${name}: the card says ${r.card}, the editor ${r.text} (want ${want}; all: ${r.all})`);
    } catch (e) { ok(false, `${name}: stopped, ${String(e.message).split('\n')[0]}`); }
  };
  await row('paragraph, figure, heading', j(P1, '<F2>', H, P2), sel(...HEAD), 'selected', 'Figure 4.1');
  await row('paragraph, 2 figures, heading', j(P1, '<F2>', '<F3>', H, P2), sel(...HEAD), 'selected', 'Figure 4.1');
  await row('figure, paragraph, figure, heading', j('<F3>', P1, '<F2>', H, P2), sel(...HEAD), 'selected', 'Figure 4.2');
  await row('the same after a section with 2 figures', '', async () => {
    await x.section('s42', j('Words of the section before.', '<F2>', '<F3>'));
    await x.section('s43', j(P1, '<F2>', H, P2));
    await x.caret(...HEAD);
  }, 'selected', 'Figure 4.3');
  await row('no heading at the end', j(P1, '<F2>', P2, '<F3>'), sel('|First you', 'ten minutes|'), 'selected', 'Figure 4.2');
  await row('only a heading, between 2 figures', j(P1, '<F2>', H, '<F3>', P2), sel('|Next', 'step|'), 'selected', 'Figure 4.2');
  await row('a cursor before a figure', j(P1, '<F2>', P2), sel('small| block'), true, 'Figure 4.1');
  await row('a cursor after a figure', j(P1, '<F2>', P2), sel('ten| minutes'), true, 'Figure 4.2');
  await row('a figure selected alone, Insert figure', j(P1, '<F2>', '<F3>', P2), () => x.pick(0), true, 'Figure 4.2');
  await row('a figure selected alone, Create image', j(P1, '<F2>', '<F3>', P2), () => x.pick(0), 'selected', 'Figure 4.2');
  await row('a list at the end', j(P1, '<F2>', UL, '<F3>', P2), sel('|First you', 'three|'), 'selected', 'Figure 4.2');
  await row('an empty section', '', async () => {}, true, 'Figure 4.1');
  await row('no cursor', j(P1, '<F2>', P2, '<F3>'), () => x.noCaret(), true, 'Figure 4.3');

  /* ── 2. Cancel changes nothing ── */

  const text = expand(j(P1, '<F2>', H, P2));
  await open(j(P1, '<F2>', H, P2));
  await x.caret(...HEAD);
  await x.run(`for (const s of ['[data-imp-open]', '[data-imp-image]', '[data-fig-kind="diagram"]', '[data-fig-type="steps"]', '[data-fig-act="empty"]', '[data-fig-cancel]']) (await wait(() => { const e = document.querySelector(s); return e && !e.disabled && e; }, s)).click(); await nap(60);`);
  ok((await md()) === text && !(await x.run(`return !!document.querySelector('[data-fig-panel]');`)) && (await x.env.saved()) === text, 'Start empty, then Cancel: the text in the editor and the saved text did not change');

  /* ── 3. Random selections ── */

  let s = 20261226;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }, pick = (list) => list[Math.floor(rnd() * list.length)];
  for (let i = 0; i < 5; i++) rnd();
  const t = { all: 0, gap: 0, counts: new Set(), wrong: [], back: 0 };
  for (let k = 0; k < 8; k++) {
    // 0, 1, 2, 3, 4, 2, 3, 4 figures, in a random order among 4 texts, 2 headings and a list.
    const figures = [0, 1, 2, 3, 4, 2, 3, 4][k];
    const blocks = [P1, P2, P3, 'One more line of text.', H, '## Later on', UL, ...Array.from({ length: figures }, () => pick(['<F2>', '<F3>']))];
    for (let i = blocks.length - 1; i > 0; i--) { const n = Math.floor(rnd() * (i + 1)); [blocks[i], blocks[n]] = [blocks[n], blocks[i]]; }
    const seed = j(...blocks), was = expand(seed);
    await open(seed);
    for (let n = 0; n < 6; n++) {
      const where = [rnd(), rnd(), rnd(), rnd(), rnd() < 0.5], name = `${FIG_EDITOR.short(was)} [${where.map((v) => (typeof v === 'number' ? v.toFixed(2) : v))}]`;
      try {
        // Two places in the words. The last one true: the end is in a heading when one stands under the start.
        await x.run(`
          const w = document.createTreeWalker(ed(), NodeFilter.SHOW_TEXT), nodes = []; for (let q = w.nextNode(); q; q = w.nextNode()) if (q.nodeValue.trim()) nodes.push(q);
          let i = Math.floor(a[0] * nodes.length), k = Math.floor(a[1] * nodes.length); if (k < i) [i, k] = [k, i];
          const heads = nodes.map((q, z) => z).filter((z) => z > i && /^H/.test(E.topOf(ed(), nodes[z]).nodeName));
          if (a[4] && heads.length) k = heads[Math.floor(a[1] * heads.length)];
          const from = Math.floor(a[2] * (nodes[i].length - 3)), to = i === k ? from + 3 + Math.floor(a[3] * (nodes[k].length - from - 3)) : 1 + Math.floor(a[3] * nodes[k].length);
          ed().focus(); put([nodes[i], from], [nodes[k], Math.min(to, nodes[k].length)]); window.__end = E.topOf(ed(), nodes[k]); await nap(20);`, ...where);
        const r = await insert('selected');
        t.all++;
        t.counts.add(figures);
        if (r.gap) t.gap++;
        if (!r.same) t.wrong.push(`card ${r.card}, editor ${r.text}, ${r.gap} in between: ${name}`);
        await x.undo();
        if ((await md()) !== was) { t.back++; await open(seed); }
      } catch (e) { t.wrong.push(`stopped, ${String(e.message).split('\n')[0]}: ${name}`); await open(seed); }
    }
  }
  ok(t.all === 48 && !t.wrong.length, `${t.all} random selections: the card's number is the number after Insert (${t.wrong.length} wrong)`);
  ok(t.gap >= 8 && t.counts.size === 5, `${t.gap} of them have a figure between the text and the heading that ends them; texts with ${[...t.counts].join(', ')} figures`);
  ok(!t.back, `one Undo gave the text back each time (${t.back} did not)`);
  return [...log, ...t.wrong.slice(0, 5)].join('\n');
};
