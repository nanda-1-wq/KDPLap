/* ═══════════════════════════════════════════════════
   NicheInk · Create image: a figure inside the 06 editor (v4, Part 6b1; design 100c S7)
   /js/figures/editor-figure.js   (used by editor-steps.js, editor-rules.js and js/book-write.js; needs card.js;
                                   tested by tests/browser/write/t-fig-ed-*.js and tests/safari)

   In the editor a figure is one element that holds only its token:
     <div class="md-figure" contenteditable="false" data-fig="{{figure:…}}"></div>
   The drawing, "Figure 1.1 · caption" and the buttons are in its shadow root. So no caption is in the
   editor's own text, and nothing that reads the editor takes it for the author's words. css/figures.css
   gives the look through ::part().

   A figure is drawn at the size it has in the book: 9 pt shows as 14 px, and never wider than the text.
   It is drawn at once with the fonts that are here, and once more when the book's font has loaded.

   kdpFigureElement
     make(token)          a new element. The token is set as an attribute, never as HTML
     isFigure(node) · tokenOf(el) · all(ed)
     range() · select(range) · caret(node, offset) · selectFigure(el)   the page's selection
     topOf(ed, node)      the child of ed that holds a node, or null
     picked(ed)           the figure that is the whole selection, or null
     spot(ed, range, fromSelection) → where a new figure goes (table 4b of the plan): { block, start }.
                          block: under it, or in it when it is an empty line; null: the end, or with start the top
     standsAt(ed, spot)   the same place in the editor as it is now, or null when it is gone
     countBefore(ed, spot) → how many figures of the editor stand before that place. A block that is a figure counts
     watch(ed, host) → { paint, mark, stop }   draws, numbers and marks the figures of one editor
       host: canEdit() · labels(n) the n names "Figure 1.1", … · trim() · pickedNow(words) a figure was selected
     waiting()            true while drawn figures wait for the book's font or the icons: they are drawn once more
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const F = root.kdpFigures;
  const EDIT_OFF = 'This figure can’t be read, so it can’t be edited.';

  /* ── The element ── */

  const isFigure = (n) => !!n && n.nodeType === 1 && n.hasAttribute('data-fig') && F.isToken(n.getAttribute('data-fig'));
  const tokenOf = (el) => el.getAttribute('data-fig');
  const all = (ed) => [...ed.querySelectorAll('[data-fig]')].filter(isFigure);
  function make(token) {
    const el = document.createElement('div');
    el.className = 'md-figure';
    el.setAttribute('contenteditable', 'false');
    el.setAttribute('data-fig', token);
    return el;
  }

  /* ── The selection ── */

  const range = () => { const s = window.getSelection(); return s.rangeCount ? s.getRangeAt(0) : null; };
  const select = (r) => { const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); };
  function caret(node, offset) {
    const r = document.createRange();
    r.setStart(node, offset);
    r.collapse(true);
    select(r);
  }
  function selectFigure(el) {
    const r = document.createRange();
    r.selectNode(el);
    select(r);
  }
  const topOf = (ed, node) => { let n = node; while (n && n.parentNode !== ed) n = n.parentNode; return n; };

  function picked(ed) {
    const r = range();
    if (!r || r.collapsed || !ed.contains(r.commonAncestorContainer) || r.toString().trim()) return null;
    const figs = all(ed).filter((f) => r.intersectsNode(f));
    if (figs.length !== 1) return null;
    const whole = document.createRange();
    whole.selectNode(figs[0]);
    return r.compareBoundaryPoints(Range.START_TO_START, whole) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, whole) >= 0 ? figs[0] : null;
  }

  /* ── Where a new figure goes (table 4b) ── */

  /** At least one letter of the block is selected. A triple click also reaches the start of the next block: that is none. */
  function hasSelected(n, r) {
    if (isFigure(n) || !r.intersectsNode(n)) return false;
    const x = r.cloneRange(), all = document.createRange();
    all.selectNodeContents(n);
    if (x.compareBoundaryPoints(Range.START_TO_START, all) < 0) x.setStart(all.startContainer, all.startOffset);
    if (x.compareBoundaryPoints(Range.END_TO_END, all) > 0) x.setEnd(all.endContainer, all.endOffset);
    return !!x.toString().trim();
  }

  function spot(ed, r, fromSelection) {
    if (!r || !ed.contains(r.commonAncestorContainer)) return { block: null, start: false };
    if (fromSelection && !r.collapsed) {
      // Under the last selected text. A heading at the end of the selection stays with the text that follows it.
      const hit = [...ed.childNodes].filter((n) => hasSelected(n, r));
      const text = hit.filter((n) => !/^H[1-6]$/.test(n.nodeName));
      return { block: text[text.length - 1] || hit[hit.length - 1] || null, start: false };
    }
    if (r.endContainer !== ed) return { block: topOf(ed, r.endContainer), start: false };
    const block = ed.childNodes[r.endOffset - 1] || null;
    return { block, start: !block && !!ed.firstChild };
  }

  function standsAt(ed, at) {
    if (!at.block || at.block.parentNode === ed) return at;
    // The page drew the same text again (a card beside it was closed): the place is found by counting the blocks above it.
    const MD = root.kdpMarkdown, old = at.block.parentNode;
    if (!old || MD.fromDom(old) !== MD.fromDom(ed)) return null;
    const above = document.createRange(), box = document.createElement('div');
    above.setStart(old, 0);
    above.setEndAfter(at.block);
    box.append(above.cloneContents());
    const n = MD.parse(MD.fromDom(box)).length;
    return n ? { block: ed.childNodes[n - 1] || null, start: false } : { block: null, start: !!ed.firstChild };
  }

  function countBefore(ed, { block, start }) {
    const figs = all(ed);
    if (!block) return start ? 0 : figs.length;
    return figs.filter((f) => f === block || (block.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_PRECEDING)).length;
  }

  /* ── The drawing ── */

  const looks = new WeakMap();   // element → its parts, and what they show now
  const watching = new Set();    // the open editors: drawn again when a font or the icons arrive
  let font = null, fontIsIn = false, icons = '';   // icons: '' not asked, 'wait', 'bad'

  function fontNow() {
    if (!font) {
      font = root.kdpFigureCard.faces();
      root.kdpFigureCard.loadFonts().then(() => { font = root.kdpFigureCard.faces(); fontIsIn = true; watching.forEach((w) => w.paint()); });
    }
    return font;
  }
  const waiting = () => (!!font && !fontIsIn) || icons === 'wait';

  /** The icon set of 09 is large: it loads only when a figure names an icon. Until then, and without it, a dot stands there. */
  function wantIcons(figure) {
    if (figure.type !== 'icons' || icons || root.kdpFigureIcons.ready() || !figure.items.some((x) => x.icon)) return;
    icons = 'wait';
    root.kdpCover.shapesUi.loadIcons().then(() => { icons = ''; watching.forEach((w) => w.paint()); }, () => { icons = 'bad'; });
  }

  const INSIDE = `<div part="figure" role="group">
      <div part="row"><span part="note" id="off" hidden></span>
        <button type="button" part="button" data-act="edit">Edit</button>
        <button type="button" part="button" data-act="remove">Remove</button></div>
      <div part="frame"><div data-picture></div><div part="caption"></div></div>
    </div>`;

  function build(el) {
    const shadow = el.shadowRoot || el.attachShadow({ mode: 'open' });
    shadow.innerHTML = INSIDE;   // our own words only: nothing of a token is in it
    const $ = (s) => shadow.querySelector(s);
    const look = { all: $('[part="figure"]'), row: $('[part="row"]'), frame: $('[part="frame"]'), picture: $('[data-picture]'), caption: $('[part="caption"]'), note: $('#off'), edit: $('[data-act="edit"]'), remove: $('[data-act="remove"]'), token: null, trim: '', font: null, icons: false, words: '' };
    looks.set(el, look);
    return look;
  }

  /** Edit is off, with its reason beside it, on a figure that cannot be read. */
  function canEdit(look, on) {
    look.note.hidden = on;
    look.note.textContent = on ? '' : EDIT_OFF;
    look.edit.setAttribute('part', on ? 'button' : 'button off');
    if (on) { look.edit.removeAttribute('aria-disabled'); look.edit.removeAttribute('aria-describedby'); }
    else { look.edit.setAttribute('aria-disabled', 'true'); look.edit.setAttribute('aria-describedby', 'off'); }
  }

  function draw(el, name, trim) {
    const look = looks.get(el) || build(el), token = tokenOf(el), face = fontNow(), set = root.kdpFigureIcons.ready();
    const figure = F.decode(token);
    let shown = !!figure;
    if (look.token !== token || look.trim !== trim || look.font !== face || (look.icons !== set && figure && figure.type === 'icons')) {
      look.picture.replaceChildren();
      if (figure) {
        try {
          const { svg } = root.kdpFigureCard.picture(figure, trim, face);
          svg.setAttribute('part', 'picture');
          look.picture.append(svg);
          wantIcons(figure);
        } catch (err) { shown = false; }
      }
      Object.assign(look, { token, trim, font: face, icons: set, shown });
      canEdit(look, shown);
    }
    const words = [name, look.shown ? figure.caption : F.UNREADABLE].filter(Boolean).join(' · ');
    if (look.words !== words) {
      look.words = words;
      look.caption.textContent = words;
      look.frame.dataset.state = look.shown ? 'drawn' : 'unreadable';
      look.all.setAttribute('aria-label', name || 'Figure');
      look.edit.setAttribute('aria-label', `Edit ${name || 'this figure'}`);
      look.remove.setAttribute('aria-label', `Remove ${name || 'this figure'}`);
    }
  }

  /** "row" or "row row-on": ::part() cannot read an attribute, so the state is a second name. */
  function setPicked(el, on) {
    const look = looks.get(el);
    if (!look) return;
    look.row.setAttribute('part', on ? 'row row-on' : 'row');
    look.frame.setAttribute('part', on ? 'frame frame-on' : 'frame');
  }

  function watch(ed, host) {
    const some = ed.getElementsByClassName('md-figure');   // a live list: its length costs nothing while the author types
    let now = null;
    const stop = new AbortController();

    /** The selected look, only while the editor has the focus and can be changed. */
    function mark() {
      if (!some.length && !now) return;
      const at = document.activeElement;   // the figure itself when the focus is on its Edit or Remove
      const next = some.length && host.canEdit() && ed.contains(at) ? (isFigure(at) ? at : picked(ed)) : null;
      if (next === now) return;
      if (now) setPicked(now, false);
      now = next;
      if (now) setPicked(now, true);
      ed.classList.toggle('is-fig-picked', !!now);   // Safari blinks a caret beside a selected figure
      if (now) host.pickedNow(looks.get(now) ? looks.get(now).words : '');
    }
    function paint() {
      if (some.length) {
        const figs = all(ed), names = host.labels(figs.length), trim = host.trim();
        figs.forEach((el, i) => draw(el, names[i] || '', trim));
      }
      mark();
    }

    // However a figure came or went (Insert, paste, Undo, Redo), it is drawn and all are numbered again.
    const seen = new MutationObserver(paint);
    seen.observe(ed, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-fig'] });
    document.addEventListener('selectionchange', mark, { signal: stop.signal });
    ed.addEventListener('focusin', mark, { signal: stop.signal });
    ed.addEventListener('focusout', () => queueMicrotask(mark), { signal: stop.signal });
    const me = { paint, mark, stop: () => { stop.abort(); seen.disconnect(); watching.delete(me); } };
    watching.add(me);
    if (icons === 'bad') icons = '';   // another section: the icons may load now
    paint();
    return me;
  }

  root.kdpFigureElement = Object.freeze({ EDIT_OFF, make, isFigure, tokenOf, all, range, select, caret, selectFigure, topOf, picked, spot, standsAt, countBefore, watch, waiting });
})(globalThis);
