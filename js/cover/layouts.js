/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: ready layouts, spine text, My layouts (E16 Part 1)
   /js/cover/layouts.js   (pure, no DOM; tested by tests/cover-layouts.test.js)

   The 12 ready layouts + Blank, ported from the design's layoutBase():
   authored at 6 × 9, 54 pages, white, and remapped to the book's size. The
   board numbers F = 437.25, FW = 428.75 and cx = 647.25 are the design's
   literals (they are 6 × 9 at 54 pages within 0.013 px; kept as written).

   book = { title, subtitle, pen } (the book's own words).

   Stack and Bold split the title (the design hardcodes "MICRO / STUDY /
   HABITS" for its sample book): the first 3 words in capitals are the big
   title, and the other words ("for Busy Adult Learners") are their own
   line under it (src 'titlerest'): the title color, IBM Plex Sans Bold,
   sized down by half points to fit one line of the title's box (24 to
   12 pt). The subtitle stays its own line below (owner STOP 1, N4 and
   STOP 8; planned difference D15: the design's Stack drops the words and
   its Bold joins them to the subtitle with ". "). The rest line takes the
   next free id, so every other layer keeps the design's id.

   kdpCover.layouts.LIST / KEYS / BLURB_PLACEHOLDER
   kdpCover.layouts.base(key, book, startId, blurbText, opt) → { layers, bg, nextId } at 6 × 9 / 54 / white
   kdpCover.layouts.build(key, book, fmt, startId, blurbText, opt) → { layers, bg, nextId } at the book's size
       opt.split (E20 Part 2, Suggest a cover): the words in Stack's and Bold's big title, an integer 1 to 4;
       anything else is 3, the default path (unchanged). The other layouts have no big title and ignore it.
   kdpCover.layouts.REST → the rest line's font, sizes and gaps (read by kdpCover.suggest.fitTitle)
   kdpCover.layouts.spineText(book)  → "TITLE    PEN NAME" source words (caps on the layer; only the words there are)
   kdpCover.layouts.spineLayer(id, fmt, book) → the Add spine text layer (cap height, 7 to 14 pt, owner Q-9), or null
   kdpCover.layouts.applyMy(entry, book, fmt, startId, blurbText, opt) → { layers, bg, nextId }
   kdpCover.layouts.bookWordsFix(layers, id, book, nextId) → { layers, nextId }  (C1b "Use the book's words")
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});

  const LIST = [['blank', 'Blank', 'Start from an empty cover.'], ['band', 'Band', 'Title on a color band.'], ['center', 'Center', 'Calm, centered type.'], ['stack', 'Stack', 'Big stacked title.'],
    ['corner', 'Corner', 'Dark cover, title top left, badge.'], ['picfull', 'Picture full', 'Photo behind everything.'], ['picband', 'Picture band', 'Photo on top, words below.'],
    ['framed', 'Framed', 'Thin frame, classic look.'], ['arch', 'Arch photo', 'Photo in an arch window.'], ['circle', 'Big circle', 'Title inside a sun circle.'],
    ['stripes', 'Stripes', 'Color stripes across the top.'], ['ribbon', 'Ribbon', 'Title on a ribbon, award seal.'], ['bold', 'Bold type', 'Huge title on bright color.']];
  const KEYS = LIST.map((x) => x[0]);
  const BLURB_PLACEHOLDER = 'Your back blurb goes here. Use Book data, Write blurb, to draft it from your book.';
  const AUTHORED = { trim: '6x9', pages: 54, paper: 'white' };

  const words = (t) => String(t || '').split(' ');
  const headN = (t, n) => words(t).slice(0, n).map((w) => w.toUpperCase());
  const restN = (t, n) => words(t).slice(n).join(' ');
  const head3 = (t) => headN(t, 3);
  const rest3 = (t) => restN(t, 3);
  /** E20: the words in the big title (opt.split 1 to 4), else 3. */
  const splitOf = (opt) => (opt && Number.isInteger(opt.split) && opt.split >= 1 && opt.split <= 4 ? opt.split : 3);
  // The title's other words (STOP 8): their own line, the title color, bold, fit to the box.
  const REST = { font: 'IBM Plex Sans', weight: 700, max: 24, min: 12, gap: 8, subGap: 10 };
  /** Sizes the rest line: the largest half point from 24 down to 12 that keeps it on one line of its box. */
  function fitRest(L) {
    const TL = C.textlayout;
    L.size = REST.max;
    while (L.size > REST.min && TL.lines(L).length > 1) L.size -= 0.5;
    return L;
  }
  /**
   * The rest line under the big title, or null when the title has 3 words or fewer. The subtitle moves down
   * only when the rest line would reach it.
   */
  function addRest(L, B, id, n) {
    const text = restN(B.title, n || 3);
    if (!text) return;
    const TL = C.textlayout, i = L.findIndex((l) => l.src === 'title'), t = L[i];
    const R = fitRest(C.model.textLayer(id, { src: 'titlerest', text, x: t.x, y: 0, w: t.w, font: REST.font, size: REST.max, weight: REST.weight, color: t.color, align: t.align }));
    R.y = t.y + TL.height(t) + REST.gap;
    L.splice(i + 1, 0, R);
    const sub = L.find((l) => l.src === 'subtitle');
    if (sub) sub.y = Math.max(sub.y, R.y + TL.height(R) + REST.subGap);
  }
  const blurbOf = (bt) => (bt && bt.indexOf('Your back blurb goes here') < 0 ? bt : BLURB_PLACEHOLDER);

  function base(key, book, startId, blurbText, opt) {
    const M = C.model, n = splitOf(opt);
    const B = book || {}, F = 437.25, FW = 428.75, cx = 647.25;
    let id = startId; const nid = () => id++;
    const T = (o) => M.textLayer(nid(), o), S = (o) => M.shapeLayer(nid(), o), I = (o) => M.imageLayer(nid(), o);
    const blurb = (color) => T({ src: 'blurb', text: blurbOf(blurbText), x: 60, y: 120, w: 310, font: 'IBM Plex Sans', size: 11, color, align: 'left' });
    const title = (o) => T(Object.assign({ src: 'title', text: String(B.title || ''), font: 'Source Serif 4', size: 34, weight: 700 }, o));
    const sub = (o) => T(Object.assign({ src: 'subtitle', text: String(B.subtitle || ''), font: 'IBM Plex Sans', size: 14 }, o));
    const pen = (o) => T(Object.assign({ src: 'pen', text: String(B.pen || ''), font: 'IBM Plex Sans', size: 12, weight: 600, caps: true, ls: 0.12 }, o));
    const at = (w) => cx - w / 2;
    let L = [], bg = '#FFFFFF';
    if (key === 'band') { bg = '#F2EDE4'; L = [S({ x: F, y: 150, w: FW, h: 210, fill: '#1F3A5F' }), title({ x: at(360), y: 175, w: 360, color: '#FFFFFF' }), sub({ x: at(330), y: 390, w: 330, color: '#1F3A5F' }), pen({ x: at(300), y: 565, w: 300, color: '#1F3A5F' }), blurb('#3D3D39')]; }
    if (key === 'center') { bg = '#F2EDE4'; L = [title({ x: at(360), y: 170, w: 360, size: 38, color: '#2F4A3A' }), S({ kind: 'line', x: at(120), y: 330, w: 120, h: 24, fillMode: 'none', sw: 2, scolor: '#2F4A3A' }), sub({ x: at(320), y: 370, w: 320, color: '#3D3D39' }), pen({ x: at(300), y: 565, w: 300, color: '#2F4A3A' }), blurb('#3D3D39')]; }
    if (key === 'stack') { bg = '#FFFFFF'; L = [S({ x: F, y: 0, w: 30, h: 648, fill: '#E07A5F' }), T({ src: 'title', text: headN(B.title, n).join('\n'), x: 490, y: 90, w: 330, font: 'Bebas Neue', size: 78, color: '#1C1C1A', align: 'left' }), sub({ x: 490, y: 400, w: 320, align: 'left', color: '#3D3D39' }), pen({ x: 490, y: 565, w: 300, align: 'left', color: '#E07A5F' }), blurb('#3D3D39')]; }
    if (key === 'corner') { bg = '#2F4A3A'; L = [title({ x: 480, y: 70, w: 330, align: 'left', color: '#F2EDE4' }), sub({ x: 480, y: 250, w: 300, align: 'left', color: '#CFE3D6' }), S({ kind: 'burst', x: 690, y: 400, w: 120, h: 120, fill: '#F2C14E', points: 14, depth: 82 }), pen({ x: 480, y: 575, w: 300, align: 'left', color: '#F2EDE4' }), blurb('#F2EDE4')]; }
    if (key === 'picfull') { bg = '#3E3557'; L = [I({ x: 0, y: 0, w: 866, h: 648, dark: 30 }), title({ x: at(360), y: 200, w: 360, color: '#FFFFFF' }), sub({ x: at(320), y: 380, w: 320, color: '#F2EDE4' }), pen({ x: at(300), y: 575, w: 300, color: '#FFFFFF' }), blurb('#FFFFFF')]; }
    if (key === 'framed') { bg = '#F2EDE4'; L = [S({ kind: 'frame', x: 472, y: 40, w: 350, h: 568, fill: '#2F4A3A', thick: 5 }), title({ x: at(300), y: 150, w: 300, size: 32, color: '#2F4A3A' }), S({ kind: 'diamond', x: cx - 9, y: 318, w: 18, h: 18, fill: '#E07A5F' }), sub({ x: at(270), y: 360, w: 270, size: 12, color: '#3D3D39' }), pen({ x: at(260), y: 530, w: 260, color: '#2F4A3A' }), blurb('#3D3D39')]; }
    if (key === 'arch') { bg = '#E9DDCB'; L = [I({ x: at(300), y: 50, w: 300, h: 330, mask: 'arch' }), title({ x: at(360), y: 400, w: 360, size: 26, color: '#3E3557' }), sub({ x: at(320), y: 495, w: 320, size: 11, color: '#55554F' }), pen({ x: at(300), y: 585, w: 300, color: '#3E3557' }), blurb('#3D3D39')]; }
    if (key === 'circle') { bg = '#1F3A5F'; L = [S({ kind: 'ellipse', x: at(310), y: 110, w: 310, h: 310, fill: '#F2C14E' }), title({ x: at(240), y: 180, w: 240, size: 26, color: '#1F3A5F' }), sub({ x: at(330), y: 450, w: 330, size: 12, color: '#DCEBF2' }), pen({ x: at(300), y: 575, w: 300, color: '#F2C14E' }), blurb('#FFFFFF')]; }
    if (key === 'stripes') { bg = '#FFFFFF'; L = [S({ x: 0, y: 0, w: 866, h: 52, fill: '#E07A5F' }), S({ x: 0, y: 52, w: 866, h: 52, fill: '#F2C14E' }), S({ x: 0, y: 104, w: 866, h: 52, fill: '#2F4A3A' }), title({ x: 480, y: 200, w: 340, size: 34, align: 'left', color: '#1C1C1A' }), sub({ x: 480, y: 400, w: 320, align: 'left', color: '#3D3D39' }), pen({ x: 480, y: 575, w: 300, align: 'left', color: '#2F4A3A' }), blurb('#3D3D39')]; }
    if (key === 'ribbon') { bg = '#F2EDE4'; L = [S({ kind: 'seal', x: 710, y: 50, w: 100, h: 100, fill: '#F2C14E' }), S({ kind: 'ribbon', x: F + 20, y: 230, w: FW - 40, h: 150, fill: '#7A2E2E' }), title({ x: at(300), y: 255, w: 300, size: 24, color: '#FFFFFF' }), sub({ x: at(320), y: 420, w: 320, size: 12, color: '#3D3D39' }), pen({ x: at(300), y: 575, w: 300, color: '#7A2E2E' }), blurb('#3D3D39')]; }
    if (key === 'bold') {
      bg = '#F2C14E'; L = [T({ src: 'title', text: headN(B.title, n).join(' '), x: 470, y: 60, w: 360, font: 'Anton', size: 66, color: '#1C1C1A', align: 'left' }), S({ x: 470, y: 400, w: 90, h: 10, fill: '#1C1C1A' }), T({ src: 'subtitle', text: String(B.subtitle || ''), x: 470, y: 430, w: 330, font: 'IBM Plex Sans', size: 12, color: '#1C1C1A', align: 'left' }), pen({ x: 470, y: 585, w: 300, align: 'left', color: '#1C1C1A' }), blurb('#1C1C1A')];
    }
    if (key === 'picband') { bg = '#F2EDE4'; L = [I({ x: F, y: 0, w: FW, h: 340 }), title({ x: at(360), y: 370, w: 360, size: 30, color: '#1C1C1A' }), sub({ x: at(320), y: 490, w: 320, size: 12, color: '#3D3D39' }), pen({ x: at(300), y: 585, w: 300, color: '#7A2E2E' }), blurb('#3D3D39')]; }
    if (key === 'stack' || key === 'bold') addRest(L, B, nid(), n);
    return { layers: L, bg, nextId: id };
  }

  function build(key, book, fmt, startId, blurbText, opt) {
    if (key === 'blank') return { layers: [], bg: '#FFFFFF', nextId: startId };
    const b = base(key, book, startId, blurbText, opt);
    return Object.assign(b, { layers: C.remap.remap(b.layers, C.geo.geo(AUTHORED), C.geo.geo(fmt), opt).layers });
  }

  /**
   * The spine words: the full title and the pen name, 4 spaces apart (caps on the layer). Only the words the book
   * has (G3 Part 14b, R2): one alone has no spaces around it, none gives ''.
   */
  const spineText = (book) => [book && book.title, book && book.pen].map((w) => String(w || '').trim()).filter(Boolean).join('    ');

  /**
   * Add spine text: one rotated line, IBM Plex Sans 600 in capitals, sized
   * by cap height to the spine minus 0.0625 in each side (7 to 14 pt), then
   * smaller (half points, not under 7 pt) while the words need a second
   * line, with the capitals' band centered on the spine. null when the book is too
   * thin for spine text (80 pages cream, 86 white).
   */
  function spineLayer(id, fmt, book) {
    const g = C.geo.geo(fmt), TL = C.textlayout;
    if (!g.spineTextOk) return null;
    const font = 'IBM Plex Sans', weight = 600;
    const room = g.spine - 2 * 0.0625 * g.I, size = TL.spineSize(room, TL.metricsOf(font, weight));
    const w = g.trimH - 2 * 0.5 * g.I;
    const L = C.model.textLayer(id, { src: 'spine', text: spineText(book), font, size, weight, caps: true, ls: 0.08, align: 'center', color: '#1C1C1A', w, x: 0, y: 0, rot: 90 });
    // one line: a long title steps down by half points until it fits the spine's length (never under 7 pt)
    while (L.size > TL.MIN_PT && TL.lines(L).length > 1) L.size -= 0.5;
    const h = TL.height(L), band = TL.inkBand(L), d = (band.top + band.bottom) / 2 - h / 2;
    // rotate(90deg): the box's own +y points to the board's −x, so the band center sits d px left of the box center
    L.x = (g.foldL + g.foldR) / 2 + d - w / 2;
    L.y = g.H / 2 - h / 2;
    return L;
  }

  /**
   * A My layout on this book: remapped from its own size, with this book's
   * title, subtitle and pen name (a title with line breaks keeps the stacked
   * form), this book's blurb, and this book's spine words (plan D2). Spine
   * text is left out when this book is too thin for it. The saved row first takes the model's load rules
   * (K23: sizes and colors in range, unknown sources dropped), as a cover does when it opens.
   */
  function applyMy(entry, book, fmt, startId, blurbText, opt) {
    const g = C.geo.geo(fmt), B = book || {};
    const my = C.model.normalize({ layers: entry.layers, bg: entry.bg, fmt: entry.fmt || AUTHORED });
    let id = startId;
    const split = my.layers.some((l) => l.src === 'titlerest');   // a Stack or Bold title: 3 big words + the rest line
    const L = C.remap.remap(my.layers, C.geo.geo(my.fmt), g, opt).layers.filter((l) => (l.src !== 'spine' || g.spineTextOk) && (l.src !== 'titlerest' || rest3(B.title))).map((l) => {
      const c = Object.assign({}, l, { id: id++ });
      if (c.src === 'title') c.text = /\n/.test(l.text) ? head3(B.title).join('\n') : split ? head3(B.title).join(' ') : String(B.title || '');
      else if (c.src === 'titlerest') fitRest(Object.assign(c, { text: rest3(B.title) }));
      else if (c.src === 'subtitle') c.text = String(B.subtitle || '');
      else if (c.src === 'pen') c.text = String(B.pen || '');
      else if (c.src === 'blurb') c.text = blurbOf(blurbText);
      else if (c.src === 'spine') c.text = spineText(B);
      return c;
    });
    return { layers: L, bg: my.bg, nextId: id };
  }

  /**
   * C1b "Use the book's words" (G3 Part 2a, K8): the layer `id` (title, subtitle, pen name or spine) gets this
   * book's words by the applyMy rules; every other layer is kept. A title keeps its form: with a rest line
   * (Stack, Bold) the 3 big words (stacked when it has line breaks) and the rest line fit to its box; a rest line
   * with no words left goes. A stacked title with no rest line gets one when the book has more than 3 words (as
   * the Stack layout makes it), else a title gets the whole title. Hidden or excluded rest lines are not read.
   */
  function bookWordsFix(layers, id, book, nextId) {
    const B = book || {}, L = layers.map((l) => Object.assign({}, l));
    const c = L.find((l) => l.id === id);
    if (!c) return { layers, nextId };
    let next = nextId;
    if (c.src === 'subtitle') c.text = String(B.subtitle || '');
    else if (c.src === 'pen') c.text = String(B.pen || '');
    else if (c.src === 'spine') c.text = spineText(B);
    else if (c.src === 'title') {
      const r = L.find((l) => l.src === 'titlerest' && !l.hidden && !l.noExport), rest = rest3(B.title), stacked = /\n/.test(c.text);
      if (r || stacked) {
        c.text = head3(B.title).join(stacked ? '\n' : ' ');
        if (r && rest) fitRest(Object.assign(r, { text: rest }));
        else if (r) L.splice(L.indexOf(r), 1);
        else if (rest) addRest(L, B, next++);
      } else c.text = String(B.title || '');
    }
    return { layers: L, nextId: next };
  }

  C.layouts = { LIST, KEYS, BLURB_PLACEHOLDER, AUTHORED, REST, base, build, spineText, spineLayer, applyMy, bookWordsFix };
})(globalThis);
