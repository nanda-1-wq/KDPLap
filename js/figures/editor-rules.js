/* ═══════════════════════════════════════════════════
   NicheInk · Create image: keys, mouse and clipboard around a figure in the 06 editor (v4, Part 6b1)
   /js/figures/editor-rules.js   (bound to each editor by js/book-write.js; needs editor-figure.js and editor-steps.js;
                                  tested by tests/browser/write/t-fig-ed-*.js and tests/safari)

   What the author sees, the same in every browser:
     Backspace or Delete beside a figure selects it; the next one takes it out
     a click selects a figure · an arrow key goes to it, and goes on from it. Up and Down first go through the lines
     of the paragraph they are in · Enter on it makes a line under it · Tab goes to its Edit, then to its Remove
     a click over a first figure or under a last one gives a line to type in
     typing, Backspace, cut or paste over a selection with a figure is one step (editor-steps.js)
     a figure cannot be dragged, and nothing can be dropped on it
     copy and paste inside NicheInk keeps figures; another app gets the caption as plain text

   With no figure and no step in the section these rules do nothing on a key press, but for two old bugs of
   the browsers with a Verify mark: Backspace or Delete at the edge of a block when the lower block has one,
   and any change over a selection of two lines or more that ends right before one.

   kdpFigureRules
     bind(ed, steps, host) → stop()
       host: canEdit() · room() how many figures this text may hold (0: a book part) · plain() plain text only
             edit(figure) opens the card · say(words) said to a screen reader · tell(words) said, and shown over the editor
     clean(md, room) → { md, full, bad } or null   a text of our clipboard: each token goes through kdpFigures.
       full, bad: how many figures were left out because the section is full, or because they cannot be read
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const E = root.kdpFigureElement, F = root.kdpFigures, MD = root.kdpMarkdown;
  const { isLine, isList, hasPill, runOf, insideOf, startOf, endOf } = root.kdpFigureSteps.blocks;
  const OWN = 'application/x-nicheink-section';   // our clipboard type: the text as it is stored
  const MOST = 100000;                            // characters in a section

  function clean(md, room) {
    if (typeof md !== 'string' || md.length > MOST) return null;
    let out = '', at = 0, left = room, full = 0, bad = 0;
    for (const f of F.find(md)) {
      out += md.slice(at, f.lineStart);
      at = f.lineEnd;
      if (!F.decode(f.token)) bad++;
      else if (left < 1) full++;
      else { left--; out += f.token; }
    }
    return { md: MD.normalize(out + md.slice(at)), full, bad };
  }

  /** What another app gets: the words, and a caption for each figure. */
  function plainOf(md) {
    return MD.parse(md).map((b) => {
      if (b.figure) { const f = F.decode(b.figure); return f ? f.caption || F.NAMES[f.type] : F.UNREADABLE; }
      return MD.toPlain(b.type === 'h2' ? `## ${b.lines[0]}` : b.items ? b.items.map((x) => `- ${x}`).join('\n') : b.lines.join('\n'));
    }).join('\n\n');
  }

  function bind(ed, steps, host) {
    const some = ed.getElementsByClassName('md-figure');   // a live list: its length costs nothing on a key press
    const has = () => some.length > 0;
    const end = new AbortController();
    const on = (type, run, opts = {}) => (opts.target || ed).addEventListener(type, run, { capture: !!opts.first, signal: end.signal });
    const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const figureAt = (e) => { const f = e.target.closest && e.target.closest('[data-fig]'); return f && ed.contains(f) && E.isFigure(f) ? f : null; };
    const linesOf = (text) => text.split(/\r?\n/).filter((l) => l.trim() || text === l);   // a space typed alone stays
    /** Our text changes right after a clipboard event, not in it: Safari takes no second Cmd+V when it changes inside. */
    const soon = (run) => setTimeout(() => { if (ed.isConnected && host.canEdit()) run(); }, 0);

    /**
     * The caret is at the start or the end of its block: the block's first or last node in the editor, else null.
     * Spaces there are not shown, and the browsers step over them.
     */
    function atEdge(r, side) {
      const block = E.topOf(ed, r.startContainer);
      if (!block || E.isFigure(block)) return null;
      const run = runOf(block), x = insideOf(run);
      if (side === 'start') x.setEnd(r.startContainer, r.startOffset); else x.setStart(r.endContainer, r.endOffset);
      return /^[ \t\n]*$/.test(x.toString()) && !x.cloneContents().querySelector('[data-flag]') ? run.at(side === 'start' ? 0 : -1) : null;
    }

    const mid = (q) => (q.top + q.bottom) / 2;
    /** The lines of a block as they stand on the page: one box or more for each. Not the boxes of its elements. */
    function boxesOf(run) {
      const x = document.createRange(), all = [];
      for (const n of run) {
        const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        for (let m = n; m; m = walk.nextNode()) {
          if (m.nodeType === 3) { x.selectNodeContents(m); all.push(...x.getClientRects()); } else if (m.nodeName === 'BR') all.push(...m.getClientRects());
        }
      }
      return all.filter((q) => q.height);
    }
    /** The box of the letter before the caret, when the letter after it is in the same line. Else null: the caret may be in either line. */
    function letterAt(r) {
      const n = r.startContainer, i = r.startOffset;
      if (n.nodeType !== 3 || i < 1 || i >= n.length) return null;
      const x = document.createRange();
      const box = (k) => { x.setStart(n, k); x.setEnd(n, k + 1); return [...x.getClientRects()].find((q) => q.height); };
      const a = box(i - 1), b = box(i);
      return a && b && Math.abs(mid(a) - mid(b)) < a.height / 2 ? a : null;
    }
    /**
     * Up (-1) or Down (1) with a figure on that side of the caret's block. The figure when the caret is in the block's
     * last line that way, "moved" when it went to another line here, null: the browser does it.
     */
    function lineOn(r, go) {
      const block = E.topOf(ed, r.startContainer);
      if (!block || E.isFigure(block)) return null;
      const run = runOf(block), near = go < 0 ? run[0].previousSibling : run.at(-1).nextSibling;
      if (!E.isFigure(near)) return null;
      if (atEdge(r, go < 0 ? 'start' : 'end')) return near;
      const boxes = boxesOf(run), mids = boxes.map(mid);
      if (!boxes.length) return near;
      const last = go < 0 ? Math.min(...mids) : Math.max(...mids), room = Math.min(...boxes.map((q) => q.height)) / 2;
      if (mids.every((m) => Math.abs(m - last) < room)) return near;   // one line
      const letter = letterAt(r);
      if (letter) return Math.abs(mid(letter) - last) < room ? near : null;
      // Where a line breaks, one place in the text is the end of one line and the start of the next: only the browser knows.
      const was = [r.startContainer, r.startOffset];
      window.getSelection().modify('move', go < 0 ? 'backward' : 'forward', 'line');
      const now = E.range();
      const stayed = now && ed.contains(now.startContainer) && insideOf(run).comparePoint(now.startContainer, now.startOffset) === 0;
      return stayed && (now.startContainer !== was[0] || now.startOffset !== was[1]) ? 'moved' : near;
    }
    /** A figure that a key selected is on the screen. */
    function goTo(f) {
      E.selectFigure(f);
      f.scrollIntoView({ block: 'nearest' });
    }

    /* ── Mouse ── */

    on('mousedown', (e) => {
      if (e.button !== 0 || !has() || !host.canEdit()) return;
      const f = figureAt(e);
      if (f) {
        e.preventDefault();
        ed.focus({ preventScroll: true });
        E.selectFigure(f);
        return;
      }
      if (e.target !== ed) return;
      const first = ed.firstChild, last = ed.lastChild;
      const at = E.isFigure(last) && e.clientY > last.getBoundingClientRect().bottom ? ed.childNodes.length
        : E.isFigure(first) && e.clientY < first.getBoundingClientRect().top ? 0 : -1;
      if (at < 0) return;
      e.preventDefault();
      ed.focus({ preventScroll: true });
      E.caret(ed, at);
      steps.lineBeside();
    });
    on('click', (e) => {
      const f = figureAt(e);
      if (f) {
        const button = e.composedPath().find((n) => n.nodeType === 1 && n.hasAttribute('data-act'));
        if (!button || !host.canEdit()) return;
        if (button.dataset.act === 'remove') steps.remove(f);
        else if (button.getAttribute('aria-disabled') === 'true') host.say(E.EDIT_OFF);
        else host.edit(f);
        return;
      }
      // A triple click takes its own paragraph, never the figure under it (Safari goes on into the next block).
      const r = E.range();
      if (e.detail !== 3 || !has() || !r || r.collapsed) return;
      const block = E.topOf(ed, r.startContainer);
      if (!block || block.nodeType !== 1 || E.isFigure(block)) return;
      const line = (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement).closest('li') || block;
      const x = document.createRange();
      x.setStart(...startOf(line));
      x.setEnd(...endOf(line));
      E.select(x);
    });
    on('dragstart', (e) => { if (figureAt(e) || steps.holds(E.range())) e.preventDefault(); });
    on('dragover', (e) => { if (figureAt(e)) e.dataTransfer.dropEffect = 'none'; });
    on('drop', (e) => { if (figureAt(e)) stop(e); }, { first: true });

    /* ── Keys ── */

    // Tab: the selected figure, its Edit, its Remove. Safari takes no button in its own Tab order, so it is ours.
    on('keydown', (e) => {
      if (e.key !== 'Tab' || !has() || !host.canEdit() || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const key = e.composedPath()[0], f = key === e.target ? E.picked(ed) : figureAt(e);
      if (!f || !f.shadowRoot) return;
      const all = [...f.shadowRoot.querySelectorAll('[data-act]')], i = all.indexOf(key) + (e.shiftKey ? -1 : 1);
      if (i < -1 || i >= all.length) return;   // out of the figure: the browser goes on
      e.preventDefault();
      if (i >= 0) { all[i].focus({ preventScroll: true }); return; }
      ed.focus({ preventScroll: true });
      E.selectFigure(f);
    });

    on('keydown', (e) => {
      if (!has() || !host.canEdit() || e.composedPath()[0] !== e.target) return;   // a key on Edit or Remove is theirs
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'a' && (E.isFigure(ed.firstChild) || E.isFigure(ed.lastChild))) {
        e.preventDefault();   // Safari leaves out a figure that is first or last
        const x = document.createRange();
        x.selectNodeContents(ed);
        E.select(x);
        return;
      }
      const go = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key], r = E.range();
      if (!go || !r || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.isComposing) return;
      const f = E.picked(ed);
      if (!f) {
        if (!r.collapsed) return;
        const block = /Left|Right/.test(e.key) ? atEdge(r, go < 0 ? 'start' : 'end') : null;
        const near = block ? (go < 0 ? block.previousSibling : block.nextSibling) : /Up|Down/.test(e.key) ? lineOn(r, go) : null;
        if (near === 'moved') e.preventDefault();
        else if (E.isFigure(near)) { e.preventDefault(); goTo(near); }
        return;
      }
      e.preventDefault();
      const near = go < 0 ? f.previousSibling : f.nextSibling;
      if (E.isFigure(near)) goTo(near);
      else if (near) E.caret(...(go < 0 ? endOf(near) : startOf(near)));
      else { E.caret(ed, go < 0 ? 0 : ed.childNodes.length); steps.lineBeside(); }
    });

    // Undo while the section is locked: the browser would use up its steps and change nothing. In a field of the page it is the field's.
    on('keydown', (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== 'z' || !(has() || steps.active()) || host.canEdit()) return;
      const t = e.target;
      if (!ed.isConnected) return;
      if (steps.isBox(t) || !(t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.nodeName))) e.preventDefault();
    }, { target: document, first: true });

    /** Backspace (back) or Delete at the edge of a block. true: it is done. */
    function removeAtEdge(r, back, type) {
      const block = atEdge(r, back ? 'start' : 'end'), near = block && (back ? block.previousSibling : block.nextSibling);
      if (!near) return false;
      if (E.isFigure(near)) { E.selectFigure(near); return true; }
      const lower = back ? block : near;
      if (!runOf(lower).some((n) => hasPill(n))) return false;
      // In a list, Backspace joins the first item only; the browsers do the others right.
      if (back && isList(block) && !isFirstItem(block, r)) return false;
      return steps.join(back ? near : block, lower, type);
    }
    const isFirstItem = (list, r) => { const li = list.querySelector('li'); return !!li && li.contains(r.startContainer); };

    on('beforeinput', (e) => {
      const type = e.inputType, del = /^delete/.test(type);
      if (/^history/.test(type) || !host.canEdit()) return;
      const r = E.range();
      if (!r) return;
      if (r.collapsed) {
        if (!del && !has()) return;
        if (del) { if (removeAtEdge(r, /Backward$/.test(type), type)) e.preventDefault(); }
        else if (type === 'insertText' && typeof e.data === 'string' && steps.lineBeside()) { e.preventDefault(); document.execCommand('insertText', false, e.data); }
        else if (type === 'insertParagraph' && steps.splitLoose(r)) e.preventDefault();
        return;
      }
      const f = has() ? E.picked(ed) : null, enter = /^insert(Paragraph|LineBreak)$/.test(type);
      if (f && enter) {
        e.preventDefault();
        if (isLine(f.nextSibling)) E.caret(f.nextSibling, 0); else steps.lineUnder(f);
        return;
      }
      if (!e.cancelable) return;
      const words = e.data || (e.dataTransfer && e.dataTransfer.getData('text/plain')) || '';
      if (!has() || !steps.touches(r)) {
        const lines = del && type !== 'deleteByDrag' ? [''] : enter ? ['', ''] : /^insert(Text|ReplacementText)$/.test(type) && words ? linesOf(words) : [];
        if (lines.length && steps.endsAtMark(r) && steps.across(r, lines, type)) e.preventDefault();
      } else if (del) { e.preventDefault(); steps.replace(r, {}, type); }
      else if (type === 'insertText' || type === 'insertReplacementText') { e.preventDefault(); steps.replace(r, { text: words }, type); }
      else if (enter) { e.preventDefault(); steps.replace(r, { line: true }, type); }
    });

    // An input method cannot be stopped in beforeinput: the figure or the mark is taken care of before its first letter.
    on('compositionstart', () => {
      if (!host.canEdit() || (has() && steps.lineBeside())) return;
      const f = has() ? E.picked(ed) : null, r = E.range();
      if (f) { if (isLine(f.nextSibling)) E.caret(f.nextSibling, 0); else steps.lineUnder(f); }
      else if (has() && steps.touches(r)) steps.replace(r, {}, 'deleteContentBackward');
      else if (steps.endsAtMark(r)) steps.across(r, [''], 'deleteContentBackward');
    });

    /* ── Clipboard ── */

    /** true: the selection holds a figure, and it is on the clipboard in our own type and as plain text. */
    function put(e) {
      const r = E.range();
      if (!has() || !steps.holds(r)) return false;
      const box = document.createElement('div');
      box.append(r.cloneContents());
      const md = MD.fromDom(box);
      stop(e);
      e.clipboardData.setData('text/plain', plainOf(md));
      e.clipboardData.setData(OWN, md);
      return true;
    }
    on('copy', put, { first: true });
    on('cut', (e) => { if (host.canEdit() && put(e)) soon(() => steps.replace(E.range(), {}, 'deleteByCut')); }, { first: true });

    on('paste', (e) => {
      if (!host.canEdit() || host.plain()) return;
      const data = e.clipboardData, r = E.range(), most = host.room();
      const text = [...data.types].includes(OWN) ? data.getData(OWN) : '';
      if (text && most) {
        const stay = E.all(ed).filter((f) => !(r && !r.collapsed && root.kdpFigureSteps.blocks.covers(r, f))).length;
        const got = clean(text, most - stay);
        if (got) {
          stop(e);
          const out = got.full + got.bad;
          if (out) host.tell(`${out === 1 ? '1 figure was' : `${out} figures were`} not pasted. ${got.full ? root.kdpFigurePanel.FULL : 'It can’t be read.'}`);
          if (got.md) soon(() => steps.paste(got.md));
          return;
        }
      } else if (text && F.count(text)) host.tell(root.kdpFigurePanel.PART_ONLY);   // a book part gets the words
      if (has()) steps.lineBeside();
      const lines = linesOf(data.getData('text/plain')), figure = has() && steps.touches(r);
      if (!figure && !(lines.length && steps.endsAtMark(r))) return;   // today's paste: plain text
      stop(e);
      const blocks = figure && lines.map((l) => { const p = document.createElement('p'); p.textContent = l; return p; });
      soon(() => (figure ? steps.replace(E.range(), { blocks }, 'insertFromPaste') : steps.across(E.range(), lines, 'insertFromPaste')));
    }, { first: true });

    return { stop: () => end.abort() };
  }

  root.kdpFigureRules = Object.freeze({ bind, clean });
})(globalThis);
