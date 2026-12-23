/* ═══════════════════════════════════════════════════
   NicheInk · a figure as SVG, for the screen (v4 Create image, Part 3a)
   /js/figures/paint-svg.js   (tested by tests/browser/figures/t-svg.mjs)

   Draws the shape list of js/figures/layout.js and decides nothing itself.
   Every element is made with createElementNS and every label is set with
   textContent, so a label is only ever text. Attributes get numbers, our own
   words, and icon paths from 09's set. No innerHTML, no style attribute.

   kdpFigureSvg.draw(drawing, { font, label, doc }) → an <svg> element
     font   the font family (the page must have loaded it)
     label  the alt text: the picture's name for a screen reader; without it the svg is aria-hidden
     doc    the document to make it in (default: this page)
     The svg is drawing.w × drawing.h px; its viewBox lets CSS show it at any size.
   kdpFigureSvg.gray(ink) → "#rrggbb" for an ink of 0 (white) to 100 (black)
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const gray = (ink) => `#${Math.round(255 * (1 - ink / 100)).toString(16).padStart(2, '0').repeat(3)}`;

  function draw(d, { font = 'serif', label = '', doc = root.document } = {}) {
    const el = (name, attrs, parent) => {
      const e = doc.createElementNS(NS, name);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
      if (parent) parent.appendChild(e);
      return e;
    };
    const paint = (x) => ({ fill: x.fill === null || x.fill === undefined ? 'none' : gray(x.fill),
      ...(x.ink === null || x.ink === undefined || !x.sw ? {} : { stroke: gray(x.ink), 'stroke-width': x.sw, 'stroke-linejoin': 'round' }) });
    const points = (pts) => pts.map((p) => p.join(',')).join(' ');
    // overflow: at a size that is no whole number of pixels the browser would cut a part of the last line.
    const svg = el('svg', { viewBox: `0 0 ${d.w} ${d.h}`, width: d.w, height: d.h, overflow: 'visible', 'font-family': font, 'text-rendering': 'geometricPrecision',
      ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }) });
    for (const x of d.shapes) {
      if (x.t === 'rect') el('rect', { x: x.x, y: x.y, width: x.w, height: x.h, ...(x.r ? { rx: x.r } : {}), ...paint(x) }, svg);
      else if (x.t === 'line') el('polyline', { points: points(x.pts), ...paint(x) }, svg);
      else if (x.t === 'polygon') el('polygon', { points: points(x.pts), ...paint(x) }, svg);
      else if (x.t === 'circle') el('circle', { cx: x.x, cy: x.y, r: x.r, ...paint(x) }, svg);
      else if (x.t === 'icon') {
        const g = el('g', { transform: `translate(${x.x} ${x.y}) scale(${x.s / 24})`, fill: gray(x.fill) }, svg);
        x.paths.forEach((p) => el('path', { d: p }, g));
      } else if (x.t === 'text') {
        el('text', { x: x.x, y: x.y, 'font-size': x.size, 'font-weight': x.bold ? 700 : 400, 'text-anchor': x.anchor, fill: gray(100) }, svg).textContent = x.text;
      }
    }
    return svg;
  }

  root.kdpFigureSvg = Object.freeze({ draw, gray });
})(globalThis);
