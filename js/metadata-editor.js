/* ═══════════════════════════════════════════════════
   NicheInk · Step 10 Metadata: the description editor (design 97)
   /js/metadata-editor.js   (used by js/book-metadata.js; load
   js/metadata-rules.js first)

   A contenteditable box with our own toolbar: Bold, Italic, Bulleted list and
   Heading (h4). KDP takes nothing else we offer, so nothing else gets in:
   - Every paste and every drop goes through kdpMetadataRules.cleanHtml before
     it is put in the box. The browser never inserts pasted markup itself.
   - Every text that goes out (html()) is cleanHtml of the box.
   - innerHTML is set only from cleanHtml output.

   const ed = kdpMetadataEditor.create({
     box         the element with [role=toolbar] and the [contenteditable]
     max         the characters NicheInk can keep (a paste above it is refused)
     onChange()  after an edit
     onTooLong() a paste or drop that does not fit: nothing was put in
   });
   ed.html() · ed.set(html) · ed.focus(atEnd) · ed.lock(on) · ed.destroy()
   kdpMetadataEditor.markup({ labelledby, describedby })  the toolbar and the box
═══════════════════════════════════════════════════ */

(function () {
  const R = () => window.kdpMetadataRules;
  const LIST_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>';
  // [command, name, what the button shows]
  const COMMANDS = [['bold', 'Bold', '<b>B</b>'], ['italic', 'Italic', '<i>I</i>'], ['list', 'Bulleted list', LIST_ICON], ['heading', 'Heading', 'H']];
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');

  /** The ids are the caller's own words, never user text. */
  const markup = ({ labelledby, describedby }) => `
      <div class="meta-ed" data-ed>
        <div class="meta-ed-bar" role="toolbar" aria-label="Formatting">${COMMANDS.map(([cmd, name, face], i) =>
    `<button type="button" class="meta-ed-btn" data-cmd="${cmd}" aria-label="${name}" title="${name}" aria-pressed="false" tabindex="${i ? -1 : 0}">${face}</button>`).join('')}</div>
        <div class="meta-ed-text" data-f="description" contenteditable="true" role="textbox" aria-multiline="true" spellcheck="true"
          aria-labelledby="${labelledby}" aria-describedby="${describedby}" aria-invalid="false"></div>
      </div>`;

  /** Plain text as HTML: an empty line starts a paragraph, a line end is a new line. */
  function fromPlain(text) {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return text.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/).map((p) => `<p>${esc(p.replace(/^\n+|\n+$/g, '')).replace(/\n/g, '<br>')}</p>`).join('');
  }

  function create({ box, max, onChange, onTooLong }) {
    const bar = box.querySelector('[role="toolbar"]');
    const el = box.querySelector('[contenteditable]');
    const btns = [...bar.querySelectorAll('button')];
    let range = null;        // the last caret or selection in the box: a toolbar button takes the focus away
    let locked = false;

    const html = () => R().cleanHtml(el.innerHTML);
    const format = (cmd, value) => document.execCommand(cmd, false, value);

    /** An empty box holds one empty paragraph, so the first words are a paragraph and not loose text. */
    function blank() {
      const p = document.createElement('p');
      p.append(document.createElement('br'));
      el.replaceChildren(p);
    }
    function set(value) {
      const clean = R().cleanHtml(value);
      if (clean) el.innerHTML = /^<(?:p|h4|ul|ol)>/.test(clean) ? clean : R().cleanHtml(`<p>${clean}</p>`);
      else blank();
      range = null;
      marks();
    }

    /* ── The selection ── */

    const inBox = (node) => !!node && el.contains(node);
    function remember() {
      const s = document.getSelection();
      if (s && s.rangeCount && inBox(s.anchorNode) && inBox(s.focusNode)) range = s.getRangeAt(0).cloneRange();
    }
    function caret(atEnd) {
      const r = document.createRange();
      r.selectNodeContents((atEnd ? el.lastElementChild : el.firstElementChild) || el);
      r.collapse(!atEnd);
      return r;
    }
    function select(r) {
      const s = document.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
    /** The element around the caret that matches, inside the box only. */
    function around(sel) {
      const s = document.getSelection();
      let n = s && s.rangeCount ? s.getRangeAt(0).startContainer : null;
      if (!inBox(n)) return null;
      if (n === el) n = el.childNodes[Math.min(s.getRangeAt(0).startOffset, el.childNodes.length - 1)] || el;
      const e = n.nodeType === 1 ? n : n.parentElement;
      const hit = e && e.closest(sel);
      return hit && hit !== el && el.contains(hit) ? hit : null;
    }

    /* ── The toolbar ── */

    function marks() {
      const here = inBox((document.getSelection() || {}).anchorNode);
      const heading = here && !!around('h4');
      const on = {
        bold: here && !heading && document.queryCommandState('bold'),
        italic: here && document.queryCommandState('italic'),
        list: here && !!around('ul'),
        heading
      };
      btns.forEach((b) => {
        b.setAttribute('aria-pressed', String(!!on[b.dataset.cmd]));
        // A heading is bold already.
        if (locked || (b.dataset.cmd === 'bold' && heading)) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
      });
    }

    function command(cmd) {
      if (locked) return;
      el.focus({ preventScroll: true });
      const s = document.getSelection();
      if (!s.rangeCount || !inBox(s.anchorNode)) select(range && inBox(range.startContainer) ? range : caret(true));
      format('styleWithCSS', false);
      format('defaultParagraphSeparator', 'p');
      if (cmd === 'bold' || cmd === 'italic') { if (cmd === 'italic' || !around('h4')) format(cmd); }
      else if (cmd === 'list') {
        if (around('h4')) format('formatBlock', 'p');
        format('insertUnorderedList');
      } else if (cmd === 'heading') {
        // KDP has no heading inside a list: the line leaves the list first.
        const list = around('ul, ol');
        if (list) format(list.tagName === 'OL' ? 'insertOrderedList' : 'insertUnorderedList');
        format('formatBlock', around('h4') ? 'p' : 'h4');
      }
      remember();
      marks();
    }

    /** One tab stop, arrow keys between the buttons (WAI-ARIA toolbar). */
    function onBarKey(e) {
      const at = btns.indexOf(document.activeElement);
      if (at < 0) return;
      const to = { ArrowRight: (at + 1) % btns.length, ArrowLeft: (at + btns.length - 1) % btns.length, Home: 0, End: btns.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      btns.forEach((b, i) => { b.tabIndex = i === to ? 0 : -1; });
      btns[to].focus();
    }

    /* ── What comes in ── */

    /** The cleaned HTML of a paste or a drop. A file or a picture gives ''. */
    function incoming(dt) {
      const rich = dt ? dt.getData('text/html') : '';
      return R().cleanHtml(rich || fromPlain((dt && dt.getData('text/plain')) || ''));
    }
    const length = (h) => R().descriptionLength(h);
    function put(clean) {
      if (!clean || locked) return;
      const s = document.getSelection();
      let replaced = 0;
      if (s.rangeCount && !s.isCollapsed && inBox(s.anchorNode)) {
        const part = document.createElement('div');
        part.append(s.getRangeAt(0).cloneContents());
        replaced = length(R().cleanHtml(part.innerHTML));
      }
      if (length(html()) - replaced + length(clean) > max) { onTooLong(); return; }
      format('styleWithCSS', false);
      format('insertHTML', clean);
    }

    function onPaste(e) {
      e.preventDefault();
      put(incoming(e.clipboardData));
    }
    function onDrop(e) {
      e.preventDefault();
      const clean = incoming(e.dataTransfer);
      if (!clean || locked) return;
      el.focus({ preventScroll: true });
      let r = null;
      if (document.caretPositionFromPoint) {
        const p = document.caretPositionFromPoint(e.clientX, e.clientY);
        if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); }
      } else if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(e.clientX, e.clientY);
      select(r && inBox(r.startContainer) ? r : caret(true));
      put(clean);
    }

    function onKey(e) {
      if (!(MAC ? e.metaKey : e.ctrlKey) || e.altKey || e.shiftKey) return;
      const cmd = { b: 'bold', i: 'italic' }[e.key.toLowerCase()];
      if (cmd) { e.preventDefault(); command(cmd); }
      else if (e.key.toLowerCase() === 'u') e.preventDefault();   // no underline on KDP
    }
    /** The browser's own menus and shortcuts: only bold and italic are ours. */
    function onBefore(e) {
      if (/^format/.test(e.inputType) && !/^format(?:Bold|Italic|Block|Remove)/.test(e.inputType)) e.preventDefault();
    }
    function onInput(e) {
      // All deleted: what is left of a heading or a list goes too.
      if (/^delete/.test(e.inputType || '') && !el.textContent.trim() && !html()) {
        blank();
        if (document.activeElement === el) select(caret(false));
      }
      remember();
      marks();
      onChange();
    }
    function onSelection() {
      if (!el.isConnected) { destroy(); return; }
      remember();
      marks();
    }
    // A press on the toolbar keeps the caret where it is.
    const onBarDown = (e) => { if (e.target.closest('button')) e.preventDefault(); };
    const onBarClick = (e) => {
      const b = e.target.closest('button');
      if (b && b.getAttribute('aria-disabled') !== 'true') command(b.dataset.cmd);
    };
    // Words dragged inside the box would be copied, not moved: cut and paste does it.
    const onDrag = (e) => e.preventDefault();
    const destroy = () => document.removeEventListener('selectionchange', onSelection);

    bar.addEventListener('mousedown', onBarDown);
    bar.addEventListener('click', onBarClick);
    bar.addEventListener('keydown', onBarKey);
    el.addEventListener('paste', onPaste);
    el.addEventListener('drop', onDrop);
    el.addEventListener('dragstart', onDrag);
    el.addEventListener('keydown', onKey);
    el.addEventListener('beforeinput', onBefore);
    el.addEventListener('input', onInput);
    el.addEventListener('focus', () => format('defaultParagraphSeparator', 'p'));
    document.addEventListener('selectionchange', onSelection);

    return {
      el,
      html,
      set,
      focus(atEnd) {
        el.focus({ preventScroll: true });
        select(caret(atEnd));
      },
      /** While a version is being kept, the text must not change under it. */
      lock(on) {
        locked = on;
        el.contentEditable = String(!on);
        marks();
      },
      destroy
    };
  }

  window.kdpMetadataEditor = { create, markup };
})();
