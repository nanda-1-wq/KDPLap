/* ═══════════════════════════════════════════════════
   NicheInk · the icons of an Icon list figure (v4 Create image, Part 3a)
   /js/figures/icons.js   (pure, no DOM; tested by tests/figures-layout.test.js)

   A figure stores an icon by its name only. This file turns the name into
   Tabler's own path strings (24 × 24 units, each path filled on its own,
   non-zero), from 09's set (js/cover/icon-set.js, about 540 KB). Nothing is
   loaded here: whoever draws an Icon list loads the set first (ready() says
   if it is there).

   An unknown name, an empty name, or a set that is not loaded gives a plain
   dot, never an error.

   kdpFigureIcons.get(name) → { paths: ["M…", …], dot: true when it is the plain dot }
   kdpFigureIcons.ready()   → the set is loaded
   kdpFigureIcons.DOT       → the dot's paths
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const DOT = Object.freeze(['M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0 -8z']);
  const set = () => (root.kdpCover && root.kdpCover.iconSet) || null;
  let from = null, byName = new Map();

  function get(name) {
    const now = set();
    if (now !== from) { from = now; byName = new Map(now ? now.rows.map((r) => [r[0], r[3]]) : []); }
    const paths = byName.get(name);
    return paths ? { paths: paths.slice(), dot: false } : { paths: DOT.slice(), dot: true };
  }

  root.kdpFigureIcons = Object.freeze({ get, ready: () => !!set(), DOT });
})(globalThis);
