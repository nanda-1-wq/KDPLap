/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: the board an editor draws on (v3 stage 3 Part 6, STOP 4)
   /js/cover/board.js   (browser and Deno; needs geo, render)

   09's editor draws on a full wrap: its size and its lines come from the book's
   format (kdpCover.geo.geo(fmt)). The A+ picture editor (js/aplus/editor.js)
   uses the same view, layers, bars and panels on a flat 970 × 600 picture. Both
   ask this file, never geo.geo directly, for the board of an editor:

     kdpCover.board.geo(E)          E.geo() when the editor has one, else geo.geo(E.cover.fmt): 09 as before
     kdpCover.board.flat(W, H)      a board of W × H px with no bleed, spine or folds; its "live" box is the whole
                                    board and its middle lines are the snap lines (flat: true, f: null)
     kdpCover.board.paint(E, ctx, cover, view)   E.paintLayers when the editor has one, else render.paint: 09 as before

   09 sets neither E.geo nor E.paintLayers, so it draws byte for byte as before.
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});

  function flat(W, H) {
    const box = { x0: 0, y0: 0, x1: W, y1: H };
    return { flat: true, f: null, W, H, b: 0, trimW: W, trimH: H, spine: 0, spineTextOk: false,
      liveFront: box, liveBack: box, foldL: W / 2, foldR: W / 2, backCX: W / 2, spineCX: W / 2, frontCX: W / 2, midY: H / 2 };
  }

  C.board = {
    geo: (E) => (E.geo ? E.geo() : C.geo.geo(E.cover.fmt)),
    flat,
    paint: (E, ctx, cover, view) => (E.paintLayers ? E.paintLayers(ctx, cover, view) : C.render.paint(ctx, cover, view))
  };
})(typeof window !== 'undefined' ? window : globalThis);
