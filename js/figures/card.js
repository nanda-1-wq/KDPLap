/* ═══════════════════════════════════════════════════
   NicheInk · Create image: the card with the figure (v4, Part 5a: the simple card)
   /js/figures/card.js   (made by js/figures/panel.js, loaded before it; tested by tests/browser/write/t-fig-suggest.js)

   Part 5a: the title, the picture as it will print, the caption, and Cancel.
   Part 5b builds the real card here (labels, type, alt text, Verify, Insert).

   kdpFigureCard.create(host) → { open, close }
     host: box() the element it draws in · trim() the book's trim · drawn() the size changed
           cancel() the author pressed Cancel · failed() the figure could not be drawn
     open({ figure, numbers, origin, place })
       figure   a figure that passed kdpFigures.check, or an empty one
       numbers  the server's numbers with no source: [{ text, place }]
       origin   "a" after Suggest, "m" after Start empty
       place    where it goes: { from: "selection", start, end, text } or { from: "cursor", at }

   The picture has the printed sizes: the layout is for the book's own trim, in
   pt, and 9 pt shows as 14 px. A narrow card shows it smaller, never cut.
   The icon set of 09 (540 KB) loads only for an Icon list.
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const PX = 14 / 9;            // 9 pt, the label size in print, shows as 14 px
  const FONT_WAIT = 1500;       // ms: without the font the picture is drawn with the next one of the family
  const MARK = /[\p{Default_Ignorable_Code_Point}\p{M}]/u;

  let ctx = null;
  /** The widths of one weight of the font, measured by the browser that will draw it. */
  function face(family, weight) {
    const seen = new Map();
    return { advance(cp) {
      if (!seen.has(cp)) {
        const ch = String.fromCodePoint(cp);
        ctx = ctx || document.createElement('canvas').getContext('2d');
        ctx.font = `${weight} 100px ${family}`;
        seen.set(cp, MARK.test(ch) ? null : ctx.measureText(ch).width / 100);
      }
      return seen.get(cp);
    } };
  }

  function create(host) {
    const { esc, ICON } = root.kdpUi;
    let O = null;               // what open() got, while the card is open

    async function ready(o) {
      const family = getComputedStyle(document.documentElement).getPropertyValue('--font-read').trim() || 'serif';
      const fonts = Promise.all([400, 700].map((w) => document.fonts.load(`${w} 14px ${family}`))).catch(() => {});
      const icons = o.figure.type === 'icons' ? root.kdpCover.shapesUi.loadIcons().then(() => true, () => false) : true;
      await Promise.race([fonts, new Promise((r) => setTimeout(r, FONT_WAIT))]);
      return { family, icons: await icons };
    }

    async function draw(o) {
      const { family, icons } = await ready(o);
      if (O !== o || !host.box()) return;      // closed, or another figure
      const box = host.box().querySelector('[data-fig-picture]');
      const page = root.kdpFigureLayout.page(host.trim());
      const d = root.kdpFigureLayout.layout(o.figure, { mode: 'print', ...page, fonts: { regular: face(family, 400), bold: face(family, 700) }, icon: root.kdpFigureIcons.get });
      const svg = root.kdpFigureSvg.draw(d, { font: family, label: o.figure.alt });
      svg.setAttribute('width', String(Math.round(d.w * PX)));
      svg.removeAttribute('height');           // the viewBox gives it, also when the card is narrower
      box.replaceChildren(svg);
      const say = [!icons && 'The icons did not load, so each one is a dot.', !d.fits && 'This figure is taller than one page. Shorten the labels.'].filter(Boolean);
      if (say.length) box.insertAdjacentHTML('afterend', `<p class="fig-warn" role="status">${ICON.warn(16)}<span>${esc(say.join(' '))}</span></p>`);
      host.drawn();
    }

    function open(o) {
      O = o;
      const name = root.kdpFigures.TYPES.infographic.includes(o.figure.type) ? 'infographic' : 'diagram';
      const box = host.box();
      box.innerHTML = `<h3 id="figTitle" tabindex="-1">Check your ${name}</h3>
        <div class="fig-picture" data-fig-picture></div>
        <p class="fig-caption" data-fig-caption></p>
        <div class="fig-buttons fig-foot"><button type="button" class="btn btn-secondary" data-fig-cancel>Cancel</button></div>`;
      const line = box.querySelector('[data-fig-caption]');
      line.textContent = o.origin === 'm' ? 'No labels yet.' : o.figure.caption;
      line.hidden = !line.textContent;
      box.querySelector('[data-fig-cancel]').addEventListener('click', () => host.cancel());
      draw(o).catch(() => { if (O === o) host.failed(); });
    }

    return { open, close: () => { O = null; } };
  }

  root.kdpFigureCard = { create };
})(globalThis);
