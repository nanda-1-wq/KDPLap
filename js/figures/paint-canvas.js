/* ═══════════════════════════════════════════════════
   NicheInk · a figure as a PNG file, for the EPUB and the DOCX (v4 Create image, Part 3b)
   /js/figures/paint-canvas.js   (browser; needs js/shared/zip.js, js/shared/png.js and
                                  js/figures/paint-svg.js for gray(); tested by
                                  tests/browser/figures/t-png.mjs)

   Draws the shape list of js/figures/layout.js on a canvas and decides nothing itself.
   White paper, gray ink, no alpha, 300 DPI in the file (js/shared/png.js). The file has one gray channel of 8 bits
   when every pixel is gray, else it is RGB (Part 8b): the pixels are the same.

   kdpFigurePng.make(drawing, { font, doc }) → Promise<{ bytes, w, h }>
     font  the font family. The page must have added its Regular and its Bold (a FontFace for each weight);
           make() waits until they are loaded. It never draws with another font instead.
     doc   the document to use (default: this page)
     The size: a narrow drawing at 4 px for a unit (1,440 px wide), a print drawing at 300 DPI (5 x 8: 1,125 px).
     A drawing that is taller than its limit (fits: false) is drawn whole.
     Errors have .code: "figure_font" (a weight of the font is not there or did not load) or
     "figure_canvas" (this browser gave no canvas, or a blank one).
   kdpFigurePng.SCALE → px for one unit of the drawing: { narrow, print }

   The picture is painted in bands of BAND rows on one small canvas, so a tall one never meets a browser's
   canvas limit, and the canvas is freed at the end, also after an error.
   Letters the font does not have come from another font of the reader's computer, as in the SVG on the screen.
   Colour emoji keep their colours: they are the only pixels that are not gray, and such a picture is RGB. It is then
   painted a second time, from its first band.
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const SCALE = Object.freeze({ narrow: 4, print: 300 / 72 });
  const BAND = 1024;
  const fail = (code, message) => Object.assign(new Error(message), { code });
  const has = (v) => v !== null && v !== undefined;

  /** True when a FontFace's weight ("400", "bold", or "200 900" of a variable font) is this one. */
  function isWeight(face, weight) {
    const n = String(face.weight).split(' ').map((s) => (s === 'normal' ? 400 : s === 'bold' ? 700 : Number(s)));
    return weight >= n[0] && weight <= n[n.length - 1];
  }

  /** The font's own files for every weight in the drawing, loaded. A made-up bold or another font is an error. */
  async function ready(d, font, doc) {
    const weights = new Set(d.shapes.filter((x) => x.t === 'text').map((x) => (x.bold ? 700 : 400)));
    for (const weight of weights) {
      let faces = [];
      try { faces = await doc.fonts.load(`${weight} 16px ${JSON.stringify(font)}`, 'Aa'); } catch (e) { throw fail('figure_font', `The font "${font}" ${weight} did not load.`); }
      if (!faces.some((f) => isWeight(f, weight) && f.status === 'loaded')) throw fail('figure_font', `The font "${font}" ${weight} is not on this page.`);
    }
  }

  function paint(ctx, d, font, gray) {
    const ink = (x) => {
      if (has(x.fill)) { ctx.fillStyle = gray(x.fill); ctx.fill(); }
      if (has(x.ink) && x.sw) { ctx.strokeStyle = gray(x.ink); ctx.lineWidth = x.sw; ctx.stroke(); }
    };
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    ctx.direction = 'ltr'; ctx.textBaseline = 'alphabetic'; ctx.textRendering = 'geometricPrecision';
    for (const x of d.shapes) {
      ctx.beginPath();
      if (x.t === 'rect') { if (x.r) ctx.roundRect(x.x, x.y, x.w, x.h, x.r); else ctx.rect(x.x, x.y, x.w, x.h); ink(x); }
      else if (x.t === 'line' || x.t === 'polygon') {
        x.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        if (x.t === 'polygon') ctx.closePath();
        ink(x.t === 'line' ? { ...x, fill: null } : x);
      } else if (x.t === 'circle') { ctx.arc(x.x, x.y, x.r, 0, 2 * Math.PI); ink(x); }
      else if (x.t === 'icon') {
        ctx.save();
        ctx.translate(x.x, x.y); ctx.scale(x.s / 24, x.s / 24);
        ctx.fillStyle = gray(x.fill);
        x.paths.forEach((p) => ctx.fill(new root.Path2D(p), 'nonzero'));
        ctx.restore();
      } else if (x.t === 'text') {
        ctx.font = `${x.bold ? 700 : 400} ${x.size}px ${JSON.stringify(font)}`;
        ctx.textAlign = x.anchor === 'middle' ? 'center' : 'left';
        ctx.fillStyle = gray(100);
        ctx.fillText(x.text, x.x, x.y);
      }
    }
  }

  async function make(d, { font, doc = root.document }) {
    const k = SCALE[d.mode], gray = root.kdpFigureSvg.gray;
    const px = (n) => Math.ceil(Number((n * k).toFixed(3)));   // rounded up, so no line at the edge is cut
    const w = px(d.w), h = px(d.h);
    await ready(d, font, doc);
    const cv = doc.createElement('canvas');
    try {
      cv.width = w; cv.height = Math.min(h, BAND);
      // Not { alpha: false }: on an opaque canvas a browser may smooth text with coloured edges.
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw fail('figure_canvas', 'This browser gave no canvas for the picture.');
      const rows = async (y0, y1) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = gray(0); ctx.fillRect(0, 0, w, cv.height);
        ctx.setTransform(k, 0, 0, k, 0, -y0);
        paint(ctx, d, font, gray);
        const px4 = ctx.getImageData(0, 0, w, y1 - y0).data;
        if (px4[3] !== 255 || px4[px4.length - 1] !== 255) throw fail('figure_canvas', 'The picture did not paint in this browser.');
        return px4;
      };
      return { bytes: await root.kdpPng.png(w, h, rows, BAND, { gray: true }), w, h };
    } finally { cv.width = 0; cv.height = 0; }
  }

  root.kdpFigurePng = Object.freeze({ make, SCALE });
})(globalThis);
