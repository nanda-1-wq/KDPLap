// A menu link lands on its section, also when the fonts arrive during the glide and change the size of the page.
// t-glide-size.js is the same for a part of the page that gets taller or shorter.
// Run: tests/browser/run.sh landing t-glide.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => LP.check(out, name, !!cond, got);
  const down = ['.nb a[href="#pricing"]', '#pricing'], up = ['footer a[href="#top"]', '.hp']; // .hp is the top of the page

  for (const w of [1440, 390]) for (const [link, sel] of [down, up]) for (const ms of [500, 1200, 1700]) { // a glide takes 2,200 ms
    const o = await LP.open(page, { w, h: w === 390 ? 844 : 900, hold: LP.fonts }), name = `${w} ${sel}, fonts after ${ms} ms`;
    await o.until(() => !!window.__book());
    if (sel === '.hp') await o.scroll(null, await o.tall());
    const h = await o.tall();
    await o.press(link); await o.glide(ms);
    o.release(LP.fonts); const there = await o.until(() => document.fonts.status === 'loaded'); await o.p.waitForTimeout(40);
    const grew = (await o.tall()) - h; await o.glide(2400 - ms); const a = await o.at(sel);
    out.push(`INFO ${name}: ${a.top} px from the top, focus ${a.focus ? 'yes' : 'no'}, the page changed by ${grew} px`);
    ok(`${name}: they changed the size of the page`, there && grew !== 0, [there, grew]);
    ok(`${name}: it lands, the focus is there`, Math.abs(a.top) <= 2 && a.focus, a);
    ok(`${name}: no error`, !o.errs.length, o.errs);
    await o.close();
  }
  return out.join('\n');
};
