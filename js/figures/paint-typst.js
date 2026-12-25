/* ═══════════════════════════════════════════════════
   NicheInk · a figure as Typst source, for the Print PDF (v4 Create image, Part 3b)
   /js/figures/paint-typst.js   (pure, no DOM; needs js/format/md2typst.js for str() and
                                 js/cover/shapes.js for the icon paths; tested by
                                 tests/figures-typst.test.js, and in the real engine by
                                 tests/browser/figures/t-pdf.mjs)

   Draws the shape list of js/figures/layout.js (print mode only) and decides nothing itself.
   Real shapes and real text: no image and no SVG, so the PDF stays sharp and gray.

   kdpFigureTypst.source(drawing, { style, alt }) → "#figure(…)", a block of its own
     style  the book style (classic, modern, clean, warm): its body font, Regular or Bold
     alt    the alt text: /Alt of the figure in the PDF. Empty: no alt
     Throws on a narrow drawing or an unknown style: both are mistakes in our own code.
   kdpFigureTypst.FONTS → style → font family (the same as body in js/format/book.typ; a test holds it)

   TEXT. One text line of the layout is one line here, on its own baseline. Its box is twice the width of the
   drawing, so Typst can never wrap it again. Every label goes in through str(), the one of md2typst.js.
   No fallback font: a letter the book's font does not have prints as an empty box, as in the book's own text.
   The block sets every text and paragraph rule it needs, because in a book page it stands among book.typ's.

   GRAY. luma() is the color space of Typst's own black text (DeviceGray).

   The caption is not here: js/figures/print.js puts it under the drawing, for the Print PDF (Part 8a).
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const FONTS = Object.freeze({ classic: 'EB Garamond', modern: 'Source Serif 4', clean: 'Literata', warm: 'Lora' });
  const num = (n) => { const v = +Number(n).toFixed(3); return Object.is(v, -0) ? 0 : v; };
  const pt = (n) => `${num(n)}pt`;
  const gray = (ink) => `luma(${num(100 - ink)}%)`;
  const has = (v) => v !== null && v !== undefined;
  // A line break inside a label would make two lines of one (md2typst.js does the same for a References entry).
  const oneLine = (s) => String(s).replace(/\r\n|[\n\r\u0085\u2028\u2029]/g, ' ');

  function source(d, { style, alt = '' }) {
    if (d.mode !== 'print') throw new Error('Only a print drawing goes into the Print PDF.');
    if (!Object.hasOwn(FONTS, style)) throw new Error(`Unknown book style: ${style}`);
    const str = root.kdpFormatTypst.str, curveOf = root.kdpCover.shapes.typstCurve;
    const fill = (x) => (has(x.fill) ? gray(x.fill) : 'none');
    const stroke = (x) => (has(x.ink) && x.sw ? `(paint: ${gray(x.ink)}, thickness: ${pt(x.sw)}, join: "round")` : 'none');
    const mark = (x, y, it) => `    mark(${pt(x)}, ${pt(y)}, ${it})`;
    const path = (pts, close) => pts.map((p, i) => `curve.${i ? 'line' : 'move'}((${pt(p[0])}, ${pt(p[1])}))`).concat(close ? ['curve.close(mode: "straight")'] : []).join(', ');

    const lines = d.shapes.map((x) => {
      if (x.t === 'rect') return mark(x.x, x.y, `rect(width: ${pt(x.w)}, height: ${pt(x.h)}, radius: ${pt(x.r || 0)}, fill: ${fill(x)}, stroke: ${stroke(x)})`);
      if (x.t === 'circle') return mark(x.x - x.r, x.y - x.r, `circle(radius: ${pt(x.r)}, fill: ${fill(x)}, stroke: ${stroke(x)})`);
      if (x.t === 'line') return mark(0, 0, `curve(fill: none, stroke: ${stroke(x)}, ${path(x.pts, false)})`);
      if (x.t === 'polygon') return mark(0, 0, `curve(fill: ${fill(x)}, stroke: ${stroke(x)}, ${path(x.pts, true)})`);
      if (x.t === 'icon') return x.paths.map((p) => mark(x.x, x.y, `curve(fill: ${gray(x.fill)}, fill-rule: "non-zero", stroke: none, ${curveOf(p, { scale: x.s / 24 })})`)).join('\n');
      if (x.t === 'text') return `    label(${pt(x.x)}, ${pt(x.y)}, ${pt(x.size)}, ${x.bold ? 700 : 400}, ${x.anchor === 'middle' ? 'center' : 'left'}, ${str(oneLine(x.text))})`;
      throw new Error(`Unknown shape: ${x.t}`);
    });

    const words = oneLine(alt).trim();
    return [
      `#figure(kind: "figure", supplement: none, numbering: none, outlined: false,${words ? ` alt: ${str(words)},` : ''} {`,
      '  set par(justify: false, first-line-indent: 0pt, hanging-indent: 0pt)',
      `  set text(font: ${str(FONTS[style])}, fallback: false, overhang: false, hyphenate: false, style: "normal", stretch: 100%, tracking: 0pt, spacing: 100%, baseline: 0pt, fill: ${gray(100)}, top-edge: "baseline", bottom-edge: "baseline", dir: ltr)`,
      '  let mark(x, y, it) = place(top + left, dx: x, dy: y, it)',
      `  let label(x, y, size, weight, side, s) = mark(if side == center { x - ${pt(d.w)} } else { x }, y, box(width: ${pt(d.w * 2)}, align(side, text(size: size, weight: weight, s))))`,
      `  block(width: ${pt(d.w)}, height: ${pt(d.h)}, breakable: false, {`,
      ...lines,
      '  })',
      '})'
    ].join('\n');
  }

  root.kdpFigureTypst = Object.freeze({ source, FONTS });
})(globalThis);
