// A menu link lands on its section, also when a part of the page gets taller or shorter during the glide. A visitor who
// scrolls still ends the glide. t-glide.js is the same for fonts that arrive late.
// Run: tests/browser/run.sh landing t-glide-size.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => LP.check(out, name, !!cond, got);

  for (const w of [1440, 390]) {
    const o = await LP.open(page, { w, h: w === 390 ? 844 : 900 });
    await o.until(() => !!window.__book() && document.fonts.status === 'loaded');
    const y = () => o.p.evaluate(() => scrollY);
    /** The space under a part of the page, in px (important: the page has such rules of its own). */
    const pad = async (sel, px) => { await o.p.evaluate(([s, v]) => document.querySelector(s).style.setProperty('padding-bottom', `${v}px`, 'important'), [sel, px]); await o.p.waitForTimeout(40); };
    const start = async (to) => { await o.scroll(null, to); await o.run(50); };
    const lands = async (name, sel) => {
      const a = await o.at(sel); out.push(`INFO ${name}: ${a.top} px from the top, focus ${a.focus ? 'yes' : 'no'}`);
      ok(`${name}: it lands, the focus is there`, Math.abs(a.top) <= 2 && a.focus, a);
    };
    await pad('#app', 100); await pad('#files', 100);

    // 1. Down the page: #app is behind the visitor by then, #files is still in front
    for (const [part, where] of [['#app', 'above the visitor'], ['#files', 'between the visitor and the section']]) for (const [a, b] of [[100, 400], [400, 100]]) {
      const name = `${w} #pricing, a part ${where} gets 300 px ${b > a ? 'taller' : 'shorter'}`;
      await pad(part, a); await start(0); const h = await o.tall();
      await o.press('.nb a[href="#pricing"]'); await o.glide(1100);
      const p = await o.p.evaluate((s) => document.querySelector(s).getBoundingClientRect().bottom, part);
      await pad(part, b); const grew = (await o.tall()) - h; await o.glide(1300);
      ok(`${name}: the part is there, the page changed`, (part === '#app' ? p < 0 : p > 900) && grew === b - a, [p, grew]);
      await lands(name, '#pricing');
    }

    // 2. Up the page, to a section and to its top: #files is in front of the visitor, then behind
    for (const [link, sel] of [['footer a[href="#path"]', '#path'], ['footer a[href="#top"]', '.hp']]) {
      await pad('#files', 100); await start(await o.tall());
      await o.press(link); await o.glide(500); await pad('#files', 400); await o.glide(700); await pad('#files', 100); await o.glide(1200);
      await lands(`${w} ${sel}, up the page, a part gets 300 px taller and shorter again`, sel);
    }

    // 3. The visitor takes over, also after the page changed its size
    for (const [how, grow] of [['a script scroll of 100 px', false], ['a script scroll of 100 px after the page changed its size', true], ['a wheel event', false]]) {
      await pad('#app', 100); await start(0);
      await o.press('.nb a[href="#pricing"]'); await o.glide(900);
      if (grow) { await pad('#app', 400); await o.glide(200); }
      const wheel = how === 'a wheel event', y0 = await y();
      await o.p.evaluate((h) => { if (h) document.body.dispatchEvent(new Event('wheel', { bubbles: true })); else scrollBy({ top: 100, behavior: 'instant' }); }, wheel);
      await o.glide(100); const y1 = await y(); await o.glide(1400); const y2 = await y(), a = await o.at('#pricing');
      ok(`${w}: ${how} ends the glide`, y0 > 50 && Math.abs(y1 - y0 - (wheel ? 0 : 100)) <= 2 && y2 === y1 && a.top > 300 && !a.focus, { y0, y1, y2, ...a });
    }
    ok(`${w}: no error`, !o.errs.length, o.errs);
    await o.close();
  }
  return out.join('\n');
};
