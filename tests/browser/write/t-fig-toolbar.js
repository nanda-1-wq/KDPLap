// v4 Create image, Part 6b2, B5: the toolbar keeps its height when text is selected, so the text does not jump
// (it lost a line at 1440 px, 21 px). At 1287 x 728, 1440, 1600 and 900 px wide, with one figure and with 5 figures.
// The words of the hint that is off are not seen and not heard, and 06 stays one screen.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g } = h;
  const token = await (async () => { await h.open(W1, st.s42); return g((f) => kdpFigures.encode(f, 'm'), FIG_STEPS); })();
  const look = () => g(() => {
    const bar = document.querySelector('[data-imp-open]').closest('.wr-toolbar, [role="toolbar"]') || document.querySelector('[data-imp-open]').parentElement;
    const hint = document.querySelector('[data-imp-hint]'), ed = document.querySelector('[data-editor]'), s = document.scrollingElement;
    const seen = getComputedStyle(hint).visibility !== 'hidden';
    let scrolled = 0;   // the text can scroll to show the floating button: that is no jump of the toolbar
    for (let n = ed; n && n !== document.documentElement; n = n.parentElement) scrolled += n.scrollTop;
    return { top: Math.round(ed.firstElementChild.getBoundingClientRect().top + scrolled), bar: Math.round(bar.getBoundingClientRect().height), hint: seen ? hint.innerText.trim() : '', over: s.scrollHeight - innerHeight, side: s.scrollWidth - innerWidth };
  });
  for (const [name, md, figures] of [['no figure', FIG_TEXT, 0], ['5 figures', `${FIG_TEXT}\n\n${Array(5).fill(token).join('\n\n')}`, 5]]) {
    for (const [w, ht] of [[1287, 728], [1440, 900], [1600, 960], [900, 900]]) {
      await page.setViewportSize({ width: w, height: ht });
      await h.text(md);   // opened again each time: 06 remembers the last selection, also after a click in the text
      const a = await look();
      await h.select('First you sit');
      const b = await look();
      ok(a.top === b.top && a.bar === b.bar, `${name}, ${w} × ${ht}: the text stays where it is (${a.top}, ${b.top}; toolbar ${a.bar}, ${b.bar})`);
      ok(/^Select text to improve it\./.test(a.hint) && !/Select text to improve/.test(b.hint) && (figures ? /5 figures/.test(a.hint) && /5 figures/.test(b.hint) : b.hint === ''), `${name}, ${w}: the hint before and after ("${a.hint}" / "${b.hint}")`);
      ok(a.over <= 0 && b.over <= 0 && a.side <= 0 && b.side <= 0, `${name}, ${w}: 06 is one screen (${a.over}, ${b.over}, ${a.side}, ${b.side})`);
    }
  }
  return log.join('\n');
};
