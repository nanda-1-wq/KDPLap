/* ═══════════════════════════════════════════════════
   NicheInk · Create image: our own Undo steps in the 06 editor (v4, Part 6b1; "way C" of the Part 6a trial)
   /js/figures/editor-steps.js   (made for each editor by js/book-write.js; needs editor-figure.js;
                                  tested by tests/browser/write/t-fig-ed-*.js and tests/safari)

   No browser can put a figure in, or take it out, as one clean Undo step. So we change whole blocks of
   the editor ourselves, and each change also types a new number into a small hidden box beside the
   editor. The browser keeps that number in its own Undo list, between the author's own typing. When
   its Undo or Redo changes the number, we take our change back or do it again. So the order is always
   the browser's, from the keys and from the Edit menu.

   Why whole blocks: a block that we do not touch stays the same node, so the browser's own steps still
   find the text they belong to.

   THE TEXT COMES FIRST. A step that cannot be done or undone changes nothing, and the author is told:
     the number did not go into the box  → no change
     the number is in, the change failed → the number stands for "no new step", so older steps still undo
     the section is locked               → Undo and Redo change nothing, and the browser's list is put back

   kdpFigureSteps.create(ed, host) → the steps of one editor. Every action gives true when it was done.
     host: canEdit() · failed(words) says why nothing changed
     insert(token, spot, { quiet })   a figure at a spot of kdpFigureElement.spot (quiet: the caller tells the author)
     edit(figure, token, { quiet }) another figure in the place of this one · remove(figure) · lineUnder(figure)
     replace(range, { text | blocks | line }, type)   what stands in place of a selection that holds a figure
     paste(md) · formats(cmd) the toolbar's Heading, List or Clear is ours here · format(cmd) · splitLoose(range) · join(upper, lower, type)
     endsAtMark(range) · across(range, lines, type)   a selection over two lines or more that ends right before a Verify mark
     rewrite(md, { held })   the editor shows md; blocks that are the same stay (held: the app itself holds the lock)
     holds(range) · touches(range) a figure · lineBeside() a caret beside a figure gets a line
     sync() follows the box · active() there is a step · isBox(node) · reset() the steps start new · stop()
   kdpFigureSteps.blocks: small questions about blocks, for editor-rules.js
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const E = root.kdpFigureElement, F = root.kdpFigures, MD = root.kdpMarkdown;
  const FAILED = 'That change did not work, so your text stays as it was. Try again.';
  const NOT_UNDONE = 'One step could not be undone. Your text stays as it was.';
  const NOT_REDONE = 'One step could not be done again. Your text stays as it was.';

  /* ── Blocks ── */

  const isBlock = (n) => !!n && n.nodeType === 1 && /^(P|DIV|H[1-6])$/.test(n.nodeName) && !E.isFigure(n);
  const isHeading = (n) => !!n && /^H[1-6]$/.test(n.nodeName);
  const isList = (n) => !!n && /^(UL|OL)$/.test(n.nodeName);
  const isLoose = (n) => !!n && !E.isFigure(n) && !isBlock(n) && !isList(n);   // text with no paragraph: List off leaves it
  const hasPill = (n) => n.nodeType === 1 && (n.matches('[data-flag]') || !!n.querySelector('[data-flag]'));
  /** The list that a block is: itself, or the only thing in its paragraph (Safari's own List leaves it there). Else null. */
  function listOf(n) {
    if (isList(n)) return n;
    const all = isBlock(n) && !isHeading(n) ? [...n.childNodes].filter((x) => x.nodeName !== 'BR' && (x.nodeType !== 3 || x.nodeValue.trim())) : [];
    return all.length === 1 && isList(all[0]) ? all[0] : null;
  }
  const hasWords = (n) => !!n.textContent.trim() || hasPill(n);
  const isLine = (n) => isBlock(n) && !hasWords(n);                            // an empty line
  /** The nodes of one block of the text: itself, or all the loose nodes beside each other, which stand for one paragraph. */
  function runOf(n) {
    const run = [n];
    if (!isLoose(n)) return run;
    while (isLoose(run[0].previousSibling)) run.unshift(run[0].previousSibling);
    while (isLoose(run[run.length - 1].nextSibling)) run.push(run[run.length - 1].nextSibling);
    return run;
  }
  /** Everything inside a block or a run. */
  function insideOf(run) {
    const x = document.createRange();
    if (isLoose(run[0])) { x.setStartBefore(run[0]); x.setEndAfter(run[run.length - 1]); } else x.selectNodeContents(run[0]);
    return x;
  }
  function newLine() {
    const p = document.createElement('p');
    p.append(document.createElement('br'));
    return p;
  }

  /** The first and the last place for the caret in a block. Never inside a pill: nothing can be typed there. */
  const closed = (n) => n.nodeType === 1 && (n.nodeName === 'BR' || n.getAttribute('contenteditable') === 'false');
  function startOf(n) {
    let x = n;
    while (x.firstChild && !closed(x.firstChild)) x = x.firstChild;
    return [x, 0];
  }
  function endOf(n) {
    let x = n;
    while (x.lastChild && !closed(x.lastChild)) x = x.lastChild;
    if (x.nodeType === 3) return [x, x.nodeValue.length];
    const all = x.childNodes.length;
    return [x, all && x.lastChild.nodeName === 'BR' ? all - 1 : all];
  }

  /** The whole node is in the range. A range that only ends in it (a triple click above it) does not cover it. */
  function covers(r, node) {
    const all = document.createRange();
    all.selectNode(node);
    return r.compareBoundaryPoints(Range.START_TO_START, all) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, all) >= 0;
  }

  /** A copied block without empty text nodes: a caret in one stands in no place the author can see. */
  function clean(block, words) {
    if (words) block.append(words);
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), none = [];
    while (walk.nextNode()) if (!walk.currentNode.nodeValue) none.push(walk.currentNode);
    none.forEach((t) => t.remove());
    return block;
  }
  /**
   * Only words in a paragraph, a heading or a list item. Chromium's own List leaves a list inside a heading, and such
   * a list would read back in another order.
   */
  function onlyWords(block) {
    for (let n = block.querySelector('ul, ol, li, p, div, h1, h2, h3, h4, h5, h6'); n; n = block.querySelector('ul, ol, li, p, div, h1, h2, h3, h4, h5, h6')) {
      if (n.textContent && n.previousSibling && !/\s$/.test(n.previousSibling.textContent)) n.before(' ');
      n.replaceWith(...n.childNodes);
    }
    return block;
  }
  const moveWords = (from, to) => { while (from.firstChild) to.append(from.firstChild); };
  const dropBreak = (n) => { if (n.lastChild && n.lastChild.nodeName === 'BR') n.lastChild.remove(); };

  /** The blocks of a text. A figure is made from its token as an attribute, never through HTML. */
  function blocksOf(md) {
    const out = [], box = document.createElement('div');
    const words = (text) => { if (text.trim()) { box.innerHTML = MD.toHtml(text); out.push(...box.childNodes); } };
    let at = 0;
    for (const f of F.find(md)) {
      words(md.slice(at, f.lineStart));
      out.push(E.make(f.token));
      at = f.lineEnd;
    }
    words(md.slice(at));
    return out;
  }

  function create(ed, host) {
    /**
     * One step: the blocks that went out and the blocks that came in.
     * { out, into, prev, next, select, before, on }  prev, next: the blocks around it · select(): the caret after it
     * before: the author's selection before it · on: into is in the text now
     */
    let steps = [];
    let at = 0;                            // how many steps are in the text now
    let box = null, seen = null;           // the hidden box and its observer: made at the first step
    let places = new Map([['0', 0]]);      // the number in the box → how many steps are done. undefined: not known
    let last = 0;                          // the last number used. Each try has its own, also one that failed
    let own = false;                       // we are changing the box ourselves

    /* ── The author's selection, kept as nodes ── */

    const size = (n) => (n.nodeType === 3 ? n.nodeValue.length : n.childNodes.length);
    function marked() {
      const r = E.range();
      return r && ed.contains(r.commonAncestorContainer) ? [r.startContainer, r.startOffset, r.endContainer, r.endOffset] : null;
    }
    function markAgain(m) {
      if (!m || !ed.contains(m[0]) || !ed.contains(m[2])) return false;
      const r = document.createRange();
      r.setStart(m[0], Math.min(m[1], size(m[0])));
      r.setEnd(m[2], Math.min(m[3], size(m[2])));
      E.select(r);
      return true;
    }
    /** The caret beside a place where nothing is left: the text under it, else the text over it, else a figure. */
    function caretBetween(prev, next) {
      if (next && !E.isFigure(next)) E.caret(...startOf(next));
      else if (prev && !E.isFigure(prev)) E.caret(...endOf(prev));
      else if (next || prev) E.selectFigure(next || prev);
      else E.caret(ed, 0);
    }
    /** The caret in the line under a figure. */
    function caretUnder(figure) {
      const n = figure.nextSibling;
      if (n && !E.isFigure(n)) E.caret(...startOf(n)); else E.selectFigure(figure);
    }
    /** Only when nothing of the caret's block can be seen: then the editor scrolls to it. */
    function reveal() {
      const r = E.range(), node = r && (E.picked(ed) || E.topOf(ed, r.startContainer));
      if (!node || node.nodeType !== 1) return;
      const a = node.getBoundingClientRect(), b = ed.getBoundingClientRect();
      if (a.bottom <= Math.max(b.top, 0) || a.top >= Math.min(b.bottom, window.innerHeight)) node.scrollIntoView({ block: 'nearest' });
    }
    const changed = (type) => ed.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: type }));

    /* ── The change: whole blocks out, whole blocks in ── */

    /** The blocks stand as the step left them. */
    function fits(step, out) {
      if (!ed.isConnected) return false;
      if (out.length) return out.every((n, i) => n.parentNode === ed && (!i || out[i - 1].nextSibling === n));
      return [step.prev, step.next].every((n) => !n || n.parentNode === ed);
    }
    /** false: nothing was changed. */
    function swap(step, out, into) {
      if (!fits(step, out)) return false;
      const all = [...ed.childNodes];
      const ref = out.length ? out[out.length - 1].nextSibling : step.prev ? step.prev.nextSibling : step.next || ed.firstChild;
      try {
        out.forEach((n) => ed.removeChild(n));
        into.forEach((n) => ed.insertBefore(n, ref));
        return true;
      } catch (err) {
        ed.replaceChildren(...all);
        return false;
      }
    }

    /* ── The hidden box ── */

    const shown = () => box.textContent.trim();
    function makeBox() {
      box = document.createElement('div');
      box.className = 'fig-steps';
      box.setAttribute('contenteditable', 'true');
      box.setAttribute('aria-hidden', 'true');
      box.tabIndex = -1;
      box.textContent = '0';
      // Its events are not the author's: no other part of the page hears them.
      for (const type of ['input', 'beforeinput', 'keydown', 'paste', 'drop']) {
        box.addEventListener(type, (e) => {
          e.stopPropagation();
          if (type === 'input') sync();
          else if (!own && !/^history/.test(e.inputType || '') && !(e.metaKey || e.ctrlKey)) e.preventDefault();
        });
      }
      ed.parentNode.insertBefore(box, ed);
      seen = new MutationObserver(sync);
      seen.observe(box, { characterData: true, childList: true, subtree: true });
    }

    /** A new number goes in as if it was typed, so the browser puts it in its Undo list. '' when it did not. */
    function count() {
      if (!box) makeBox();
      const text = String(++last), r = document.createRange();
      let did = false;
      try {
        box.focus({ preventScroll: true });
        r.selectNodeContents(box);
        E.select(r);
        did = document.execCommand('insertText', false, text);
      } catch (err) { did = false; }
      if (did && shown() === text) return text;
      // Whatever stands in the box now stands for "no new step".
      const now = shown();
      places.set(now, !places.has(now) || places.get(now) === at ? at : undefined);
      return '';
    }

    /**
     * One change of ours, one Undo step. The number goes in first, while the browser still knows the selection
     * from before the change.
     */
    function commit({ out = [], into = [], after = null, select }, type, { held = false, quiet = false } = {}) {
      const step = { out, into, select, before: marked(), on: false,
        prev: out.length ? out[0].previousSibling : after,
        next: out.length ? out[out.length - 1].nextSibling : after ? after.nextSibling : ed.firstChild };
      const was = document.activeElement, top = ed.scrollTop;
      if ((held || host.canEdit()) && fits(step, out)) {
        own = true;
        try {
          const text = count();
          if (text) {
            ed.focus({ preventScroll: true });
            step.on = swap(step, out, into);
            if (step.on) {
              // A new step ends the list of steps to do again, in the browser and here.
              places.forEach((n, key) => { if (n > at) places.delete(key); });
              steps.length = at;
              steps.push(step);
              at += 1;
            }
            places.set(text, at);
          }
        } finally { own = false; }
      }
      if (!step.on) {
        if (was === ed) ed.focus({ preventScroll: true });
        markAgain(step.before);
        if (was && was !== ed && was !== document.body) was.focus({ preventScroll: true });
        ed.scrollTop = top;
        if (!quiet) host.failed(FAILED);
        return false;
      }
      select();
      ed.scrollTop = top;
      reveal();
      changed(type);
      return true;
    }

    /** Undo or Redo changed the number: our steps go where it says. */
    function sync() {
      if (own || !box) return;
      const want = places.get(shown());
      if (want === undefined || want === at) return;
      if (!host.canEdit()) { setTimeout(putBack, 0); return; }
      const back = want < at;
      let good = true, step = null;
      ed.focus({ preventScroll: true });
      while (at !== want) {
        step = back ? steps[--at] : steps[at++];
        if (step.on !== back) continue;                 // it could not be changed before, so it is right as it is
        const did = back ? swap(step, step.into, step.out) : swap(step, step.out, step.into);
        if (did) step.on = !back;
        good = good && did;
      }
      if (!back) step.select(); else if (!markAgain(step.before)) caretBetween(step.prev, step.next);
      reveal();
      changed(back ? 'historyUndo' : 'historyRedo');
      if (!good) host.failed(back ? NOT_UNDONE : NOT_REDONE);
    }

    /** Undo or Redo in a locked section: the text did not change, so the browser's list goes back to where it was. */
    function putBack() {
      if (!box) return;
      const was = document.activeElement;
      own = true;
      try {
        let now = places.get(shown());
        while (now !== undefined && now !== at) {
          document.execCommand(now < at ? 'redo' : 'undo');
          const next = places.get(shown());
          if (next === now) break;                       // the browser does not do it: the next Undo takes two steps
          now = next;
        }
      } finally { own = false; }
      if (document.activeElement === box) box.blur();
      if (was && was !== box && was !== document.body && was.isConnected) was.focus({ preventScroll: true });
    }

    /* ── Selections with a figure ── */

    const figures = () => E.all(ed);
    const inEditor = (r) => !!r && ed.contains(r.commonAncestorContainer);
    function figureOf(node) {
      const f = (node.nodeType === 1 ? node : node.parentElement).closest('[data-fig]');
      return f && ed.contains(f) && E.isFigure(f) ? f : null;
    }
    const holds = (r) => inEditor(r) && !r.collapsed && figures().some((f) => covers(r, f));
    /** The selection holds a figure, or an edge of it is in one or beside one: the browsers would reach into the figure. */
    const touches = (r) => inEditor(r) && !r.collapsed && (holds(r) || !!figureOf(r.startContainer) || !!figureOf(r.endContainer)
      || (r.endContainer === ed && E.isFigure(ed.childNodes[r.endOffset])) || (r.startContainer === ed && E.isFigure(ed.childNodes[r.startOffset - 1])));

    /** The range with no edge inside a figure, and an edge between two blocks moved into the text. */
    function tidy(r) {
      const x = r.cloneRange(), s = figureOf(r.startContainer), e = figureOf(r.endContainer);
      if (r.collapsed || (s && s === e)) return x;
      if (e) x.setEndBefore(e);
      if (s) x.setStartAfter(s);
      const z = x.endContainer === ed ? ed.childNodes[x.endOffset - 1] : null, a = x.startContainer === ed ? ed.childNodes[x.startOffset] : null;
      if (z && z.nodeType === 1 && !E.isFigure(z)) x.setEnd(...endOf(z));
      if (a && a.nodeType === 1 && !E.isFigure(a)) x.setStart(...startOf(a));
      return x;
    }

    /** The caret stands beside a figure, in no line: it gets one. No word changes, so this is no step. */
    function lineBeside() {
      const r = E.range();
      if (!r || !r.collapsed || !inEditor(r) || !figures().length) return false;
      const f = figureOf(r.startContainer);
      if (!f && r.startContainer !== ed) return false;
      const k = f ? [...ed.childNodes].indexOf(f) + 1 : r.startOffset, under = ed.childNodes[k], over = ed.childNodes[k - 1];
      if (isBlock(under)) E.caret(...startOf(under));
      else if (isBlock(over)) E.caret(...endOf(over));
      else {
        const p = newLine();
        ed.insertBefore(p, under || null);
        E.caret(p, 0);
      }
      return true;
    }

    /** Under a figure there is always a line to type in. A heading, a list or another figure is none. */
    const canType = (n) => isBlock(n) && !isHeading(n);
    const withLine = (list, next) => (E.isFigure(list[list.length - 1]) && !canType(next) ? [...list, newLine()] : list);

    /* ── The actions ── */

    function insert(token, spot, opts) {
      let { block } = spot;
      if (!block && !spot.start) block = ed.lastChild;
      while (isLoose(block) && isLoose(block.nextSibling)) block = block.nextSibling;   // never into the middle of a text
      const figure = E.make(token), line = isLine(block) ? block : null;
      const next = block ? block.nextSibling : ed.firstChild;
      return commit({ out: line ? [line] : [], into: withLine([figure], next), after: block, select: () => caretUnder(figure) }, 'insertFromPaste', opts);
    }

    function edit(figure, token, opts) {
      const now = E.make(token);
      return commit({ out: [figure], into: [now], select: () => E.selectFigure(now) }, 'insertReplacementText', opts);
    }

    function remove(figure) {
      const { previousSibling: prev, nextSibling: next } = figure, line = prev || next ? null : newLine();
      return commit({ out: [figure], into: line ? [line] : [], select: () => (line ? E.caret(line, 0) : caretBetween(prev, next)) }, 'deleteContentBackward');
    }

    function lineUnder(figure) {
      const p = newLine();
      return commit({ into: [p], after: figure, select: () => E.caret(p, 0) }, 'insertParagraph');
    }

    /** The editor as runs (runOf): one for each block, list or figure, and one for the loose words between them. */
    function runs() {
      const all = [];
      for (let n = ed.firstChild; n; n = all[all.length - 1].at(-1).nextSibling) all.push(runOf(n));
      return all;
    }
    const indexOf = (all, node) => all.findIndex((run) => run.includes(node));

    /** A copy of a run at the edge of a range: its words before it ("head") or after it ("tail"). null: the edge is not in it. */
    function part(run, r, side) {
      const x = insideOf(run), edge = side === 'head' ? [r.startContainer, r.startOffset] : [r.endContainer, r.endOffset];
      if (x.comparePoint(...edge) !== 0) return null;
      if (side === 'head') x.setEnd(...edge); else x.setStart(...edge);
      const copy = clean(isLoose(run[0]) ? document.createElement('p') : run[0].cloneNode(false), x.cloneContents());
      return listOf(copy) || copy;
    }
    /** The same with no empty list items, or null when no word stays. */
    function rest(run, r, side, keepEmpty) {
      const n = run && !E.isFigure(run[0]) ? part(run, r, side) : null;
      if (!n) return null;
      if (isList(n)) [...n.children].forEach((li) => { if (!hasWords(li)) li.remove(); });
      return hasWords(n) || (keepEmpty && isBlock(n)) ? n : null;
    }

    function replace(range, what, type) {
      const all = runs(), r = tidy(range);
      let i = indexOf(all, r.startContainer === ed ? ed.childNodes[r.startOffset] : E.topOf(ed, r.startContainer));
      let j = indexOf(all, r.endContainer === ed ? ed.childNodes[r.endOffset - 1] : E.topOf(ed, r.endContainer));
      // A figure at an edge that the range only touches stays.
      while (i < j && E.isFigure(all[i][0]) && !covers(r, all[i][0])) i++;
      while (j > i && E.isFigure(all[j][0]) && !covers(r, all[j][0])) j--;
      // Typing over a whole heading keeps the heading, as the browsers do.
      return fill(all.slice(i, j + 1).flat(), rest(all[i], r, 'head', !what.blocks && !what.line), rest(all[j], r, 'tail', false), what, type);
    }

    /** head, then what comes in, then tail, in place of the blocks in out. */
    function fill(out, head, tail, what, type) {
      const prev = out[0].previousSibling, next = out[out.length - 1].nextSibling;
      const { into, caret } = what.blocks && what.blocks.length ? withBlocks(what.blocks, head, tail, next)
        : what.line ? withNewLine(head, tail) : withText(what.text || '', head, tail, out, prev || next);
      return commit({ out, into, select: () => (Array.isArray(caret) ? E.caret(...caret) : caret ? caretUnder(caret) : caretBetween(prev, next)) }, type);
    }
    function withBlocks(blocks, head, tail, next) {
      let into = blocks.slice();
      const first = into[0];
      if (head && isBlock(head) && first.nodeName === 'P') { moveWords(first, head); into[0] = head; }   // the first paragraph goes on in the line of the caret
      else if (head) into.unshift(head);
      const end = into[into.length - 1];
      let caret = isBlock(end) ? [end, end.childNodes.length] : null;
      if (tail && isBlock(tail) && end.nodeName === 'P') moveWords(tail, end); else if (tail) into.push(tail);
      into = withLine(into, next);
      const z = into[into.length - 1];
      if (!caret) caret = E.isFigure(z) ? z : startOf(z);
      return { into, caret };
    }
    function withNewLine(head, tail) {
      const under = tail || newLine();
      return { into: [head || newLine(), under], caret: startOf(under) };
    }
    function withText(text, head, tail, out, more) {
      const words = document.createTextNode(text), own = document.createElement('p');
      const typed = [words, text.length];
      if (head && isBlock(head) && (!tail || isBlock(tail))) {
        const k = head.childNodes.length;
        if (text) head.append(words);
        if (tail) moveWords(tail, head);
        if (!head.firstChild) head.append(document.createElement('br'));
        return { into: [head], caret: text ? typed : [head, k] };
      }
      if (tail && isBlock(tail) && !head) {
        if (text) tail.prepend(words);
        return { into: [tail], caret: text ? typed : startOf(tail) };
      }
      if (text) {   // beside a list, or with nothing left: a paragraph of its own
        own.append(words);
        return { into: [head, own, tail].filter(Boolean), caret: typed };
      }
      if (head && (hasWords(head) || !tail)) return { into: [head, tail].filter(Boolean), caret: endOf(head) };
      if (tail) return { into: [tail], caret: startOf(tail) };
      if (more && out.every(E.isFigure)) return { into: [], caret: null };
      const line = newLine();
      return { into: [line], caret: [line, 0] };
    }

    /** A text of our own clipboard, at the caret or over the selection. Its figures were checked by editor-rules.js. */
    function paste(md) {
      const TYPE = 'insertFromPaste', blocks = blocksOf(md), r = E.range(), on = E.picked(ed);
      if (!blocks.length || !inEditor(r)) return false;
      const only = blocks.length === 1 && E.isFigure(blocks[0]) ? E.tokenOf(blocks[0]) : '';
      if (only && on) return edit(on, only);
      if (only && r.collapsed) return insert(only, E.spot(ed, r, false));
      if (holds(r)) return replace(r, { blocks }, TYPE);
      const first = E.topOf(ed, r.startContainer), end = E.topOf(ed, r.endContainer);
      // Between two blocks, or in a list: the pasted blocks stand under it. A list is never split.
      const under = !first || !end ? ed.childNodes[r.endOffset - 1] || null : listOf(first) || listOf(end) ? end : null;
      if (under || !first || !end) {
        const into = withLine(blocks, under ? under.nextSibling : ed.firstChild), z = into[into.length - 1];
        return commit({ into, after: under, select: () => E.caret(...endOf(z)) }, TYPE);
      }
      const all = runs(), i = indexOf(all, first), k = indexOf(all, end);
      return fill(all.slice(i, k + 1).flat(), rest(all[i], r, 'head', false), rest(all[k], r, 'tail', false), { blocks }, TYPE);
    }

    /** The lines that a range is in (a list item, a block, loose words), each as its nodes. An edge that only touches a line is not in it. */
    function linesIn(r) {
      const lines = runs().flatMap((run) => (E.isFigure(run[0]) ? [] : listOf(run[0]) ? [...listOf(run[0]).children].map((li) => [li]) : [run]));
      return lines.filter((line) => {
        if (!line.some((n) => r.intersectsNode(n))) return false;
        const x = insideOf(line);
        if (x.comparePoint(r.startContainer, r.startOffset) === 0) x.setStart(r.startContainer, r.startOffset);
        if (x.comparePoint(r.endContainer, r.endOffset) === 0) x.setEnd(r.endContainer, r.endOffset);
        return r.collapsed || !!x.toString().trim();
      });
    }

    /**
     * Heading and List that are ours: over a figure, and over lines with a Verify mark. There Safari's own List deletes
     * words or the mark, and after its Heading and its List off older steps cannot be undone.
     */
    function formats(cmd) {
      const r = E.range();
      if (touches(r)) return true;
      if (!/^(h2|list)$/.test(cmd) || !inEditor(r)) return false;
      const lines = linesIn(r), items = lines.filter(([n]) => n.nodeName === 'LI').length;
      if (!lines.some((line) => line.some(hasPill))) return false;
      return cmd === 'h2' ? lines.length > 1 && items < lines.length : lines.length > 1 || items === 1;
    }

    /**
     * Heading, List and Clear, block by block: the browsers put a figure inside a block. A selection with no figure
     * takes only its own items out of a list.
     */
    function format(cmd) {
      const at = E.range(), r = tidy(at), all = runs(), lines = touches(at) ? null : linesIn(r).flat();
      const text = all.filter((run) => !E.isFigure(run[0]) && (lines ? lines.some((n) => run.some((m) => m.contains(n))) : run.some((n) => r.intersectsNode(n))));
      if (!text.length) return false;
      const as = (tag, run) => { const n = document.createElement(tag); n.append(insideOf(run).cloneContents()); if (isLoose(run[0])) dropBreak(n); return clean(onlyWords(n)); };
      const back = cmd === 'h2' ? text.every(([n]) => n.nodeName === 'H2') : text.every(([n]) => listOf(n));
      const change = all.slice(all.indexOf(text[0]), all.indexOf(text[text.length - 1]) + 1), into = [], mine = [];
      const put = (n, own = true) => { into.push(n); if (own) mine.push(n); };
      for (const run of change) {
        const n = run[0], over = into[into.length - 1], list = listOf(n);
        if (E.isFigure(n)) put(E.make(E.tokenOf(n)));
        else if (cmd !== 'list') put(list ? list.cloneNode(true) : as(back || cmd === 'clear' ? 'p' : 'h2', run));
        else if (back) {
          let rest = null;   // the items around the selected ones stay a list
          for (const li of list.children) {
            if (!lines || lines.includes(li)) { put(as('p', [li])); rest = null; continue; }
            if (!rest) { rest = list.cloneNode(false); put(rest, false); }
            rest.append(li.cloneNode(true));
          }
        } else if (list) put(list.cloneNode(true));
        else if (over && over.nodeName === 'UL') over.append(as('li', run));
        else { const ul = document.createElement('ul'); ul.append(as('li', run)); put(ul); }
      }
      // Only a cursor: it stays at its letter. (Read now: a range moves with the blocks when they go.)
      const cursor = r.collapsed;
      let caret = null;
      if (cursor && mine.length === 1) {
        const x = insideOf(lines ? [lines[0]] : text[0]), walk = document.createTreeWalker(mine[0], NodeFilter.SHOW_TEXT);
        x.setEnd(r.startContainer, r.startOffset);
        let left = x.toString().length;
        while (!caret && walk.nextNode()) {
          const n = walk.currentNode;
          if (left <= n.length && !n.parentElement.closest('[contenteditable="false"]')) caret = [n, left]; else left -= n.length;
        }
      }
      return commit({ out: change.flat(), into, select: () => {
        if (cursor) { E.caret(...(caret || endOf(mine[0]))); return; }
        const x = document.createRange();
        x.setStart(...startOf(mine[0]));
        x.setEnd(...endOf(mine[mine.length - 1]));
        E.select(x);
      } }, 'formatBlock');
    }

    /** Enter in text with no paragraph: Chromium would put all that follows, a figure too, into one. Ours: two paragraphs. */
    function splitLoose(r) {
      const node = E.topOf(ed, r.startContainer);
      if (!isLoose(node)) return false;
      const out = runOf(node);
      const half = (first) => {
        const x = insideOf(out);
        if (first) x.setEnd(r.startContainer, r.startOffset); else x.setStart(r.startContainer, r.startOffset);
        const p = clean(document.createElement('p'), x.cloneContents());
        while (p.firstChild && p.firstChild.nodeName === 'BR') p.firstChild.remove();   // a break at the edge would be an empty line
        while (p.lastChild && p.lastChild.nodeName === 'BR') p.lastChild.remove();
        return p.firstChild ? p : newLine();
      };
      const into = [half(true), half(false)];
      return commit({ out, into, select: () => E.caret(...startOf(into[1])) }, 'insertParagraph');
    }

    /**
     * Backspace at the start of a block, or Delete at the end of the one over it, when the lower one has a Verify
     * mark: Safari deletes the whole block, and Chromium turns the mark into plain words under a list.
     */
    function join(upper, lower, type) {
      if (isLine(upper)) return commit({ out: [upper], select: () => E.caret(...startOf(lower)) }, type);
      const out = [...runOf(upper), ...runOf(lower)];
      const copy = (n) => { if (!isLoose(n)) return (listOf(n) || n).cloneNode(true); const p = document.createElement('p'); p.append(insideOf(runOf(n)).cloneContents()); return p; };
      const over = copy(upper), under = copy(lower);
      const to = isList(over) ? [...over.querySelectorAll('li')].pop() : over, from = isList(under) ? under.querySelector('li') : under;
      if (!to || !from) return false;
      dropBreak(to);
      const seam = endOf(to);
      dropBreak(from);
      moveWords(from, to);
      if (from !== under) from.remove();
      return commit({ out, into: from !== under && under.children.length ? [over, under] : [over], select: () => E.caret(...seam) }, type);
    }

    /** The line that a place is in: its list item, else its block. null: between two lines. */
    function lineOf(node) {
      const li = (node.nodeType === 1 ? node : node.parentElement).closest('li'), top = li && ed.contains(li) ? li : E.topOf(ed, node);
      return !top || isList(top) || E.isFigure(top) ? null : top;
    }
    const insideLine = (line) => { if (line.nodeName !== 'LI') return insideOf(runOf(line)); const x = document.createRange(); x.selectNodeContents(line); return x; };

    /**
     * The selection goes over more than one line, and what stays of its last line starts with a Verify mark. There the
     * browsers lose the mark, or make it plain words, or cannot undo it. Any other selection they do right.
     */
    function endsAtMark(r) {
      if (!inEditor(r) || r.collapsed) return false;
      const first = lineOf(r.startContainer), last = lineOf(r.endContainer);
      if (!first || !last || first === last || (first.nodeName !== 'LI' && runOf(first).includes(last))) return false;
      const x = insideLine(last), gap = document.createRange();
      x.setStart(r.endContainer, r.endOffset);
      const left = x.cloneContents(), mark = left.querySelector('[data-flag]');
      if (!mark) return false;
      gap.setStart(left, 0);
      gap.setEndBefore(mark);
      return !gap.toString().trim();
    }

    /**
     * A change over such a selection (endsAtMark), as the browsers do it with no mark: what stays of the last line goes
     * on in the first one. lines: [''] takes the selection out, ['x'] types over it, ['', ''] is Enter, more is a paste.
     */
    function across(r, lines, type) {
      const all = runs(), i = indexOf(all, E.topOf(ed, r.startContainer)), j = indexOf(all, E.topOf(ed, r.endContainer));
      const over = part(all[i], r, 'head'), under = part(all[j], r, 'tail'), into = document.createElement('div');
      const inList = isList(over), from = isList(under) ? under.querySelector('li') : under;
      let line = inList ? over.lastElementChild : over, caret = null;
      if (!line || !from) return false;
      const picked = insideLine(lineOf(r.endContainer));
      picked.setEnd(r.endContainer, r.endOffset);
      const whole = !hasWords(line) && !picked.toString().trim();   // whole lines, and nothing of the last one (a triple click)
      into.append(over);
      if (whole && !inList && lines.length === 1 && !lines[0]) { over.remove(); into.append(under); caret = startOf(from); }
      else {
        lines.forEach((text, k) => {
          if (k) {
            const n = document.createElement(inList ? 'li' : 'p');
            if (!line.firstChild) line.append(document.createElement('br'));
            line.after(n);
            line = n;
          }
          dropBreak(line);
          caret = endOf(line);
          if (!text) return;
          const words = document.createTextNode(text), [n, at] = caret;
          if (n.nodeType === 3) n.after(words); else n.insertBefore(words, n.childNodes[at] || null);
          caret = [words, text.length];
        });
        if (!whole || !lines.join('')) {   // else the last line stays as it is: typing over a paragraph never glues the next one to it
          moveWords(from, line);
          from.remove();
        }
        if (i === j) over.append(...under.children);
        else if (under !== from ? under.children.length : under.firstChild) into.append(under);
      }
      return commit({ out: all.slice(i, j + 1).flat(), into: [...into.childNodes], select: () => E.caret(...caret) }, type);
    }

    function rewrite(md, opts) {
      const now = [...ed.childNodes], then = blocksOf(md);
      const same = (a, b) => a.nodeType === 1 && a.outerHTML === b.outerHTML;
      let i = 0, a = now.length, b = then.length;
      while (i < a && i < b && same(now[i], then[i])) i++;
      while (a > i && b > i && same(now[a - 1], then[b - 1])) { a--; b--; }
      if (i === a && i === b) return true;
      const into = then.slice(i, b), prev = now[i - 1] || null, next = now[a] || null;
      return commit({ out: now.slice(i, a), into, after: prev, select: () => (into.length ? E.caret(...endOf(into[into.length - 1])) : caretBetween(prev, next)) }, 'insertReplacementText', opts);
    }

    function reset() {
      if (seen) seen.disconnect();
      if (box) box.remove();
      seen = box = null;
      steps = [];
      at = last = 0;
      places = new Map([['0', 0]]);
    }

    return {
      insert, edit, remove, lineUnder, replace, paste, format, formats, splitLoose, join, across, rewrite, holds, touches, endsAtMark, lineBeside, sync, reset, stop: reset,
      active: () => steps.length > 0,
      isBox: (node) => !!box && node === box
    };
  }

  root.kdpFigureSteps = Object.freeze({ create, blocks: Object.freeze({ isLine, isList, hasPill, runOf, insideOf, startOf, endOf, covers }) });
})(globalThis);
