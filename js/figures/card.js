/* ═══════════════════════════════════════════════════
   NicheInk · Create image: the card with the figure (v4, Part 5b; designs 100b S6, S8, S10, 100c S13, 100d)
   /js/figures/card.js   (made by js/figures/panel.js, loaded before it; the rules are in card-rules.js;
                          tested by tests/browser/write/t-fig-card*.js)

   The author checks and changes the figure here: the type, the picture, the
   labels, the caption, the alt text, and the numbers with no source. Insert puts the
   figure into the text (Part 6b1). Save (S8, Part 6b2) changes the figure that the card was
   opened for. When one cannot, the card stays open with everything in it and says why.

   kdpFigureCard.faces()     the two weights of the book's font, as the browser has them now
   kdpFigureCard.loadFonts(limit)   when they are loaded, or after limit ms
   kdpFigureCard.picture(figure, trim, faces) → { svg, layout }   as printed, and 9 pt shows as 14 px
   kdpFigureCard.create(host) → { open, close, hold, back, drawn, isWork, changed, value }
     host: box() the element it draws in · trim() the book's trim · drawn() the size changed
           say(text) announces · cancel() · failed() the first picture could not be drawn
           again(type) one new call: "" when it started, else why not
           insert({ figure, origin, changed }) Insert or Save → "" when it is in the text and the card is closed, else why not
           bookId() · section() the open section's text · label(place) "Figure 1.1", asked once, when the card opens
     open({ figure, numbers, origin, place, asked, mode, number })
       figure   a figure that passed kdpFigures.check, or an empty one
       numbers  the server's numbers with no source: [{ text, place }]
       origin   "a" after Suggest, "m" after Start empty
       place    where it goes: { from: "selection", start, end, text } or { from: "cursor", at }
       asked    the type that was sent, or "auto": Try again sends it, or the type the author switched to
       mode     "edit" (S8): number is "Figure 1.1"; no Try again, Save in place of Insert
     hold()     closes the card and gives all of it to the caller · back(held, place, why, words) opens it again as it was
     drawn()    the picture of this card was drawn once
     value()    the figure as the fields hold it, and why it cannot go in: { figure, off }

   ONE FIELD CHANGED: only its own line, the foot and (250 ms later) the picture and the
   numbers are drawn again, never the fields. Fields are drawn again after add, remove and a
   type switch. While an input method composes, nothing is read and nothing is drawn.
   What is above the field that has the focus may change its height: the scroll follows it.

   The picture has the printed sizes: the layout is for the book's own trim, in pt, and 9 pt
   shows as 14 px. A narrow or low card shows it smaller, never cut. The dashed edge of an entry
   with no source is a second svg over the picture, so it can never be printed.
   The icon set of 09 (540 KB) loads for the icon search, or when a named icon is drawn.
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const PX = 14 / 9;            // 9 pt, the label size in print, shows as 14 px
  const FONT_WAIT = 1500;       // ms: without the font the picture is drawn with the next one of the family
  const WAIT = 250;             // ms after the last key
  const PAGE = 24;              // icons shown at once
  const MARK = /[\p{Default_Ignorable_Code_Point}\p{M}]/u;
  const ALT_OLD = 'Check the alt text: the figure changed.';
  const NS = 'http://www.w3.org/2000/svg';
  const PLUS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const INFO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';

  let ctx = null;
  /** The widths of one weight of the font, measured by the browser that will draw it. */
  function face(family, weight) {
    const seen = new Map();
    return { advance(cp) {
      if (!seen.has(cp)) {
        const ch = String.fromCodePoint(cp);
        ctx = ctx || document.createElement('canvas').getContext('2d');
        ctx.font = `${weight} 100px ${family}`;
        seen.set(cp, MARK.test(ch) ? null : ctx.measureText(ch).width / 100);
      }
      return seen.get(cp);
    } };
  }

  const family = () => getComputedStyle(document.documentElement).getPropertyValue('--font-read').trim() || 'serif';
  function faces() {
    const name = family();
    return { name, regular: face(name, 400), bold: face(name, 700) };
  }
  function loadFonts(limit) {
    const load = Promise.all([400, 700].map((w) => document.fonts.load(`${w} 14px ${family()}`))).then(() => {}, () => {});
    return limit ? Promise.race([load, new Promise((r) => setTimeout(r, limit))]) : load;
  }

  function picture(figure, trim, font) {
    const layout = root.kdpFigureLayout.layout(figure, { mode: 'print', ...root.kdpFigureLayout.page(trim), fonts: { regular: font.regular, bold: font.bold }, icon: root.kdpFigureIcons.get });
    const svg = root.kdpFigureSvg.draw(layout, { font: font.name, label: figure.alt });
    svg.setAttribute('width', String(Math.round(layout.w * PX)));
    svg.removeAttribute('height');             // the viewBox gives it, also when the space is narrower
    return { svg, layout };
  }

  function create(host) {
    const { esc, ICON } = root.kdpUi;
    const F = root.kdpFigures, R = root.kdpFigureCardRules;
    const icons = () => root.kdpCover.shapesUi;
    /**
     * The open card, or null:
     * o what open() got · d the draft · start the first draft · altFor the words the alt text speaks of
     * drawing, drawnFor the last layout and its draft · lines, linesFor the numbers and their draft (none: how many have no source, local: our own check)
     * sources { text } of 02 Research, null until it is read · pick the open icon search · why the card stayed open
     * refused: why was the last thing said, and the author changed nothing since. The number line does not speak over it
     */
    let C = null;

    const box = () => host.box();
    const $ = (s) => (C && box() ? box().querySelector(s) : null);
    const key = (path) => JSON.stringify(path);
    const idOf = (path) => `fig-${path.join('-')}`;
    const fieldAt = (path) => $(`#${idOf(path)}`);
    const edit = () => C.o.mode === 'edit';
    const diagram = () => F.TYPES.diagram.includes(C.d.type);

    /** Runs fn; the field with the focus stays where it is on the screen. */
    function steady(fn) {
      const el = box(), a = document.activeElement;
      const hold = a && el.contains(a) && a.id !== 'figTitle' ? a : null;
      const top = () => hold.getBoundingClientRect().top - el.getBoundingClientRect().top;
      const was = hold ? top() : 0;
      fn();
      if (hold && document.activeElement === hold) { const by = top() - was; if (Math.abs(by) >= 1) el.scrollTop += by; }
    }

    /* ── The fields ── */

    const control = (f, area) => {
      const attrs = `id="${idOf(f.path)}" data-fig-field="${esc(key(f.path))}" aria-describedby="${idOf(f.path)}-m" autocomplete="off" dir="auto"`;
      return area ? `<textarea class="text-area" rows="2" ${attrs}>\n${esc(f.value)}</textarea>`   // the first line break is the parser's, not the author's
        : `<input type="text" class="text-input" ${attrs} value="${esc(f.value)}"${f.kind === 'number' ? ' inputmode="decimal" placeholder="0"' : ''}>`;
    };
    const cell = (f, { area = false, cls = '', label = f.name, extra = '' } = {}) => `<div class="fig-field${cls}">
        ${extra ? `<div class="fig-col"><label for="${idOf(f.path)}">${esc(label)}</label>${extra}</div>` : `<label for="${idOf(f.path)}">${esc(label)}</label>`}${control(f, area)}
        <p class="fig-msg" id="${idOf(f.path)}-m" hidden></p></div>`;

    const cross = (t) => {
      const off = R.removeOff(C.d, t), name = R.removeName(C.d, t);
      return `<button type="button" class="btn btn-secondary fig-x" data-fig-remove="${esc(key(t))}" aria-label="${esc(name)}" title="${esc(name)}"${off ? ` aria-disabled="true" aria-describedby="figMin${t[0] === 'col' ? 'Col' : ''}"` : ''}>${ICON.x(14)}</button>`;
    };
    const item = (cells, t, cls = '') => `<div class="fig-item${cls}">${cells}${t ? cross(t) : ''}</div>`;

    const addButton = (what, text, id) => {
      const off = R.addOff(C.d, what);
      return `<button type="button" class="btn btn-secondary${off ? ' fig-off' : ''}" data-fig-add="${esc(key(what))}"${off ? ` aria-disabled="true" aria-describedby="${id}"` : ''}>${PLUS}${esc(text)}</button>`;
    };
    const whyAdd = (what, id) => { const off = R.addOff(C.d, what); return off ? `<p class="fig-why" id="${id}">${INFO}<span>${esc(off)}</span></p>` : ''; };

    function iconButton(f) {
      const name = f.value, row = name && root.kdpFigureIcons.ready() ? root.kdpFigureIcons.get(name) : null;
      const words = name ? root.kdpCover.shapes.iconLabel(name) : 'No icon';
      return `<div class="fig-field fig-w-icon"><span class="fig-lab" aria-hidden="true">${esc(f.name)}</span>
        <button type="button" class="btn btn-secondary fig-icon" id="${idOf(f.path)}" data-fig-icon="${esc(key(f.path))}" aria-expanded="false" aria-label="${esc(`${f.name}: ${words}. Change it`)}" title="${esc(words)}">${row && !row.dot ? icons().iconSvg(row.paths, 22) : '<span class="fig-dot" aria-hidden="true"></span>'}</button></div>`;
    }

    function itemsHtml() {
      const { d } = C, by = new Map(R.fields(d).map((f) => [key(f.path), f])), at = (...p) => by.get(key(['items', ...p]));
      const each = (fn) => d.items.map((x, i) => fn(i, x)).join('');
      switch (d.type) {
        case 'matrix': return `<div class="fig-two">${each((i) => cell(at(i)))}</div>`;
        case 'timeline': return each((i) => item(cell(at(i, 'when'), { cls: ' fig-w-short' }) + cell(at(i, 'label')), ['items', i]));
        case 'numbers': return each((i) => item(cell(at(i, 'value'), { cls: ' fig-w-short' }) + cell(at(i, 'label')), ['items', i]));
        case 'icons': return each((i) => item(iconButton(at(i, 'icon')) + cell(at(i, 'label')), ['items', i]));
        case 'bars': return `<div class="fig-item">${cell(at('unit'), { cls: ' fig-w-short', label: 'Unit' })}<p class="fig-note fig-beside">One unit for all bars, like %, $ or min. It can stay empty.</p></div>
          ${d.items.bars.map((_, i) => item(cell(at('bars', i, 'label')) + cell(at('bars', i, 'value'), { cls: ' fig-w-short' }), ['items', 'bars', i])).join('')}`;
        case 'tree': return each((i, x) => `<div class="fig-branch">${item(cell(at(i, 'label')), ['items', i])}
          <div class="fig-under">${x.children.map((_, j) => item(cell(at(i, 'children', j)), ['items', i, 'children', j])).join('')}
          ${addButton(['under', i], `Add a box under ${i + 1}`, 'figMax')}</div></div>`);
        case 'comparison': return each((i, row) => `<div class="fig-item">
            ${row.map((_, k) => cell(at(i, k), { area: true, extra: i ? '' : cross(['col', k]) })).join('')}
            ${i ? cross(['row', i]) : '<span class="fig-x-room" aria-hidden="true"></span>'}</div>`);
        default: return each((i) => item(cell(at(i)), ['items', i]));
      }
    }

    /** All fields again, after add, remove and a switch. */
    function drawFields() {
      const { d } = C, off = [];
      C.pick = null;
      const first = d.type === 'bars' ? ['items', 'bars', 0] : d.type === 'comparison' ? ['row', 1] : ['items', 0];
      if (d.type !== 'matrix') {
        const small = d.type === 'tree' ? (d.items.map((_, i) => R.removeOff(d, ['items', i])).find(Boolean) || '') : R.removeOff(d, first);
        if (small) off.push(['figMin', small]);
        if (d.type === 'comparison' && R.removeOff(d, ['col', 0])) off.push(['figMinCol', R.removeOff(d, ['col', 0])]);
      }
      const adds = d.type === 'matrix' ? '' : `<div class="fig-adds">${addButton('entry', R.addName(d), 'figMax')}${d.type === 'comparison' ? addButton('col', 'Add a column', 'figMaxCol') : ''}</div>
        ${whyAdd('entry', 'figMax')}${d.type === 'comparison' ? whyAdd('col', 'figMaxCol') : ''}`;
      $('[data-fig-fields]').innerHTML = `<p class="fig-count" id="figCount">${esc(R.countLine(d))}</p>${itemsHtml()}
        ${off.map(([id, t]) => `<p class="fig-note" id="${id}">${esc(t)}</p>`).join('')}${adds}`;
      R.fields(d).forEach((f) => { if (f.path[0] === 'items' && f.kind !== 'icon') message(f, 0); });
    }

    /** The line under one field: its length, or what is wrong with its number. */
    function message(f, left) {
      const input = fieldAt(f.path), p = $(`#${idOf(f.path)}-m`);
      if (!input || !p) return '';
      const wrong = f.kind === 'number' ? R.readNumber(f.value).error : '';
      const text = wrong || R.lengthWords(R.size(f.value), f.max, f.kind, left, C.d.type);
      p.textContent = text;
      p.hidden = !text;
      p.classList.toggle('is-wrong', !!wrong);
      if (wrong) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      return text;
    }

    /** What the author typed in one field goes into the draft. */
    function take(el) {
      const path = JSON.parse(el.dataset.figField);
      const f = R.fields(C.d).find((x) => key(x.path) === el.dataset.figField);
      if (!f) return;
      const r = R.fit(f.value, el.value, el.selectionStart ?? el.value.length, f.max);
      if (r.value !== el.value) { el.value = r.value; el.setSelectionRange(r.caret, r.caret); }
      const full = R.size(r.value) >= f.max && R.size(f.value) < f.max;
      C.refused = false;
      C.d = R.set(C.d, path, r.value);
      if (path[0] === 'alt') C.altFor = R.altKey(C.d);
      steady(() => {
        const text = message({ ...f, value: r.value }, r.left);
        if (r.left || full) host.say(`${f.name}. ${text}`);
        paint();
      });
      later();
    }

    /* ── What follows a change ── */

    function later() {
      clearTimeout(C.timer);
      const c = C;
      C.timer = setTimeout(() => { if (C === c && !c.composing) refresh(); }, WAIT);
    }

    /** The picture and the numbers, now. */
    function refresh() {
      clearTimeout(C.timer);
      C.timer = 0;
      const c = C;
      draw().catch(() => {
        if (C !== c) return;
        if (!c.drawn && !edit()) { host.failed(); return; }   // a figure of the text stays open: its words can be changed
        c.drawnFor = null;
        steady(() => { warn(['The picture could not be drawn. Your words are still here.']); marks(); });
      });
      check();
    }

    /** Writes only what changed: some of these places are read out when they change. */
    function put(s, html) {
      if (C.html[s] === html) return;
      C.html[s] = html;
      $(s).innerHTML = html;
    }

    /** The lines that depend on the words: hidden parts, the alt text, the foot. */
    function paint() {
      const { d } = C, off = R.insertOff(d), old = !!d.alt.trim() && R.altKey(d) !== C.altFor;
      put('[data-fig-alt-say]', old ? `<p class="fig-warn">${ICON.warn(16)}<span>${ALT_OLD}</span></p>` : '');
      put('[data-fig-foot-say]', off ? `<span class="fig-foot-why">${esc(off)}</span>` : '');
      const go = $('[data-fig-insert]');
      if (off) { go.setAttribute('aria-disabled', 'true'); go.setAttribute('aria-describedby', 'figFootSay'); }
      else { go.removeAttribute('aria-disabled'); go.removeAttribute('aria-describedby'); }
      put('[data-fig-again-say]', C.why ? `<p class="fig-why">${INFO}<span>${esc(C.why)}</span></p>` : '');
      if (diagram()) {
        put('[data-fig-type-line]', esc(R.typeLine(d)));
        const gone = R.hidden(d);
        put('[data-fig-hidden]', gone ? `<p class="fig-why">${INFO}<span>${esc(gone)}</span></p>` : '');
        box().querySelectorAll('[data-fig-to]').forEach((b) => {
          const on = b.dataset.figTo === d.type;
          b.setAttribute('aria-checked', String(on));
          b.tabIndex = on ? 0 : -1;
          if (R.typeOff(d, b.dataset.figTo)) { b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-describedby', 'figTypeLine'); }
          else { b.removeAttribute('aria-disabled'); b.removeAttribute('aria-describedby'); }
        });
      }
    }

    /* ── The picture ── */

    const fonts = () => loadFonts(FONT_WAIT).then(faces);

    /** true when no icon is missing for want of the set. After one failure only the icon search tries again. */
    async function iconSet() {
      if (C.d.type !== 'icons' || !C.d.items.some((x) => x.icon) || root.kdpFigureIcons.ready()) return true;
      if (C.iconsBad) return false;
      const c = C, good = await icons().loadIcons().then(() => true, () => false);
      c.iconsBad = !good;
      if (good && C === c) paintIcons();
      return good;
    }
    function paintIcons() {
      R.fields(C.d).filter((f) => f.kind === 'icon').forEach((f) => {
        const old = fieldAt(f.path), t = document.createElement('template');
        t.innerHTML = iconButton(f);
        const now = t.content.querySelector('button');
        if (old) { old.replaceChildren(...now.childNodes); ['aria-label', 'title'].forEach((a) => old.setAttribute(a, now.getAttribute(a))); }
      });
    }

    function warn(list) {
      const say = list.filter(Boolean);
      put('[data-fig-pic-say]', say.length ? `<p class="fig-warn">${ICON.warn(16)}<span>${esc(say.join(' '))}</span></p>` : '');
    }

    async function draw() {
      const c = C, my = ++c.seq;
      c.font = c.font || fonts();
      const [font, good] = [await c.font, await iconSet()];
      if (C !== c || c.seq !== my || c.composing || !box()) return;   // closed, or a newer one comes
      const { d } = c;
      const wrong = R.fields(d).filter((f) => f.kind === 'number' && R.readNumber(f.value).error);
      const { figure, error } = F.check(R.figureOf(d));
      if (wrong.length || !figure) {
        steady(() => { c.drawnFor = null; warn([wrong.length ? `The picture waits for ${wrong.map((f) => f.name).join(' and ')}.` : error === 'size' ? 'The picture waits until the words are shorter.' : 'The picture could not be drawn. Your words are still here.']); marks(); host.drawn(); });
        return;
      }
      const { svg, layout } = picture(figure, host.trim(), font);
      const names = R.longest(d), less = d.type === 'matrix' ? '' : R.addName(d).replace(/^Add/, 'remove');
      steady(() => {
        const over = document.createElementNS(NS, 'svg');
        over.setAttribute('viewBox', `0 0 ${layout.w} ${layout.h}`);
        over.setAttribute('class', 'fig-over');
        over.setAttribute('aria-hidden', 'true');
        const wrap = document.createElement('div');
        wrap.className = 'fig-canvas';
        wrap.append(svg, over);
        $('[data-fig-picture]').replaceChildren(wrap);
        c.drawing = layout;
        c.drawnFor = d;
        c.drawn = true;
        warn([!good && 'The icons did not load, so each one is a dot.',
          !layout.fits && `This figure is taller than one page. Shorten ${names.join(' and ') || 'the labels'}${less ? `, or ${less}` : ''}.`]);
        marks();
        host.drawn();
      });
    }

    /** The dashed amber edge of each entry with a number that has no source. On the screen only. */
    function marks() {
      const over = $('.fig-over');
      if (!over) return;
      const on = C.drawnFor === C.d && C.linesFor === C.d && C.lines;
      const entries = new Set(on ? C.lines.filter((x) => !x.ok).map((x) => R.entryAt(C.d, x.path)) : []);
      over.replaceChildren(...(entries.size ? C.drawing.boxes : []).filter((b) => entries.has(b.entry)).map((b) => {
        const r = document.createElementNS(NS, 'rect');
        Object.entries({ x: b.x - 2, y: b.y - 2, width: b.w + 4, height: b.h + 4, rx: 3, class: 'fig-mark', 'data-entry': b.entry }).forEach(([k, v]) => r.setAttribute(k, String(v)));
        return r;
      }));
    }

    /* ── Numbers and their sources (S10) ── */

    /** The section without its figures: a number that only a figure has is no source. */
    const own = () => (C.o.place && C.o.place.from === 'selection' ? C.o.place.text : F.drop(host.section()));
    const plain = (t) => root.kdpTextChecks.stripLabels(t);
    const fromWords = () => (C.o.place && C.o.place.from === 'selection' ? 'your selected text' : 'this section');

    /** 02 Research, read once for each card. text null: it could not be read. */
    function readResearch() {
      const c = C;
      c.sources = null;
      Promise.resolve().then(() => root.kdp.listResearch(host.bookId())).then((r) => (r && !r.error && r.data ? R.researchText(r.data) : null), () => null)
        .then((text) => { c.sources = { text }; if (C === c && c.waiting) check(); });
    }

    function setLines(missing, figure, local) {
      const N = root.kdpFigureNumbers;
      C.lines = R.numberLines(C.d, { missing, claims: N.unsourced(figure, []), own: N.unsourced(figure, [plain(own())]), from: fromWords() });
      C.linesFor = C.d;
      C.none = missing.length;
      C.local = local;
      C.waiting = false;
      steady(() => { drawNumbers(); marks(); host.drawn(); });
    }

    /** After an edit: the same check as the server's, here. */
    function check() {
      if (C.linesFor === C.d && C.lines && !C.waiting) return;
      const raw = R.figureOf(C.d), figure = F.check(raw).figure || raw;   // too many characters: its numbers still show
      const need = root.kdpFigureNumbers.unsourced(figure, [plain(own())]);
      if (need.length && !C.sources) {           // Research is still on its way: say so, never guess
        C.lines = null;
        C.waiting = true;
        steady(() => { drawNumbers(); marks(); });
        return;
      }
      const before = C.none;
      const missing = need.length && C.sources.text ? root.kdpFigureNumbers.unsourced(figure, [plain(own()), C.sources.text]) : need;
      setLines(missing, figure, true);
      if (missing.length > before && !C.refused) host.say(`${C.words ? `${C.words} ` : ''}${missing.length === 1 ? '1 number has' : `${missing.length} numbers have`} no source in ${fromWords()} or 02 Research.`);
    }

    function drawNumbers() {
      const p = $('[data-fig-numbers]');
      if (C.waiting) { p.innerHTML = '<p class="fig-note">Checking the numbers against 02 Research…</p>'; return; }
      const list = C.lines || [], none = list.filter((x) => !x.ok);
      const had = p.contains(document.activeElement);
      p.innerHTML = !list.length ? '' : `<ul class="fig-nums" aria-label="Numbers in this figure">${list.map((x, i) => `<li class="fig-num">
          <span class="fig-num-t"><strong>${esc(x.text)}</strong> · ${esc(x.where)} · ${esc(x.line)}</span>
          ${x.ok ? `<span class="fig-ok">${ICON.check(14)}OK</span>` : `<span class="fig-verify">${ICON.warn(14)}Verify: no source</span>
          <button type="button" class="btn btn-secondary" data-fig-num="${i}" aria-label="${esc(x.target ? `Remove this number: ${x.text}, ${x.where}` : `Go to ${x.where}`)}">${esc(x.target ? 'Remove this number' : `Go to ${x.where}`)}</button>`}</li>`).join('')}</ul>
        ${none.length && C.local && C.sources && C.sources.text === null ? `<p class="fig-why" data-fig-no-research>${INFO}<span>02 Research could not be read, so a number from it may show here.</span></p>` : ''}
        ${none.length ? `<p class="fig-note">You can still ${edit() ? 'save' : 'insert'} it. 07 Check lists it until you add a source in 02 or change the number.</p>` : ''}`;
      if (had && !p.contains(document.activeElement)) { const b = p.querySelector('button') || $('#figTitle'); b.focus({ preventScroll: true }); }
    }

    /* ── Add, remove, switch ── */

    /** A new draft with other fields. focus: a path, or null to leave the focus. */
    function apply(d, focus, words) {
      C.d = d;
      C.composing = false;
      C.refused = false;
      C.lines = null;
      drawFields();
      paint();
      const f = focus && fieldAt(focus);
      if (f) f.focus();
      if (words) host.say(words);
      C.words = words;   // a new number with no source is said after them, not in their place
      refresh();
      C.words = '';
      host.drawn();
    }

    /** "Step 2", "Row 1": an entry as its remove button names it. */
    const called = (d, t) => R.removeName(d, t).replace(/^Remove (.)/, (_, a) => a.toUpperCase());

    function add(what) {
      const { draft, focus } = R.add(C.d, what);
      const t = draft.type === 'comparison' ? (what === 'col' ? ['col', focus[2]] : ['row', focus[1]]) : focus[2] === 'children' ? focus : focus.slice(0, draft.type === 'bars' ? 3 : 2);
      apply(draft, focus, `${called(draft, t)} added.`);
    }
    function remove(t) {
      const words = called(C.d, t), { draft, focus } = R.remove(C.d, t);
      apply(draft, focus, `${words} removed.`);
    }
    function switchTo(type, focus) {
      if (type === C.d.type || R.typeOff(C.d, type)) return;
      const d = R.switchTo(C.d, type);
      apply(d, null, [`${R.short(type)}. Your labels moved over.`, R.hidden(d), d.alt.trim() && R.altKey(d) !== C.altFor ? ALT_OLD : ''].filter(Boolean).join(' '));
      if (focus) $(`[data-fig-to="${type}"]`).focus({ preventScroll: true });
    }

    /* ── The icon search ── */

    function closePick(focus) {
      if (!C.pick) return;
      const b = fieldAt(C.pick.path), p = $('[data-fig-pick]');
      if (p) p.remove();
      C.pick = null;
      if (b) { b.setAttribute('aria-expanded', 'false'); if (focus) b.focus(); }
      host.drawn();
    }

    function openPick(b) {
      const path = JSON.parse(b.dataset.figIcon), same = C.pick && key(C.pick.path) === key(path);
      closePick(false);
      if (same) return;
      C.pick = { path, q: '', n: PAGE };
      b.setAttribute('aria-expanded', 'true');
      const p = document.createElement('div');
      p.className = 'fig-pick';
      p.setAttribute('data-fig-pick', '');
      p.setAttribute('role', 'group');
      const name = R.nameOf(C.d, path);
      p.setAttribute('aria-label', `Pick ${name.toLowerCase()}`);
      p.innerHTML = `<div class="fig-pick-head"><input type="search" class="text-input" data-fig-icon-q aria-label="Search icons" placeholder="Search icons, like book or clock" autocomplete="off">
          <button type="button" class="btn btn-secondary" data-fig-ic="">No icon</button><button type="button" class="btn btn-secondary" data-fig-pick-close>Close</button></div>
        <div class="fig-pick-list" data-fig-ics></div>`;
      b.closest('.fig-item').after(p);
      drawIcons();
      host.drawn();
      p.querySelector('input').focus();
      loadPick();
    }

    function loadPick() {
      if (root.kdpFigureIcons.ready()) return;
      const c = C, { pick } = C;
      pick.bad = false;
      drawIcons();
      icons().loadIcons().then(() => true, () => false).then((good) => {
        if (C !== c) return;
        const was = c.iconsBad;
        c.iconsBad = !good;
        if (good) { paintIcons(); if (was) refresh(); }
        if (c.pick !== pick) return;
        pick.bad = !good;
        drawIcons();
        host.drawn();
      });
    }

    function drawIcons() {
      const p = $('[data-fig-ics]'), { q, n, bad, path } = C.pick;
      if (!root.kdpFigureIcons.ready()) {
        p.innerHTML = bad ? `<p class="fig-warn">${ICON.warn(16)}<span>We couldn’t load the icons. Check your connection, then try again.</span></p><button type="button" class="btn btn-secondary" data-fig-icons-again>Try again</button>` : '<p class="fig-note">Loading the icons…</p>';
        return;
      }
      const rows = icons().iconRows(q), now = R.fields(C.d).find((f) => key(f.path) === key(path)).value, label = root.kdpCover.shapes.iconLabel;
      const shown = rows.slice(0, n).filter((r) => r[0].length <= F.CAPS.icon);
      p.innerHTML = rows.length ? `<div class="fig-ics" role="group" aria-label="Icons">${shown.map((r, i) => `<button type="button" class="fig-ic" data-fig-ic="${esc(r[0])}" aria-label="${esc(label(r[0]))}" title="${esc(label(r[0]))}" aria-pressed="${r[0] === now}" tabindex="${i ? -1 : 0}">${icons().iconSvg(r[3], 24)}</button>`).join('')}</div>
        ${rows.length > n ? `<button type="button" class="btn btn-secondary" data-fig-icons-more>Show more (${(rows.length - n).toLocaleString('en-US')} more)</button>` : ''}` : `<p class="fig-note">${esc(`No icon matches "${q}".`)}</p>`;
    }

    function pickIcon(name) {
      const { path } = C.pick;
      C.refused = false;
      C.d = R.set(C.d, path, name);
      closePick(false);
      paintIcons();
      const b = fieldAt(path);
      b.focus();
      host.say(name ? `${root.kdpCover.shapes.iconLabel(name)} picked.` : 'No icon.');
      paint();
      refresh();
    }

    /* ── Events ── */

    /**
     * After a press that did nothing, the focus is in the card. Safari gives a button no focus when the mouse presses it,
     * so Esc and Tab would not reach the card, and a selected figure would be said over the reason.
     */
    function stayOn(b) {
      if (!box().contains(document.activeElement)) b.focus({ preventScroll: true });
    }

    function onClick(e) {
      const b = e.target.closest && e.target.closest('button');
      if (!C || !b) return;
      const { figTo, figRemove, figAdd, figNum, figIcon, figIc } = b.dataset;
      if (b.getAttribute('aria-disabled') === 'true') {
        const why = (b.getAttribute('aria-describedby') || '').split(' ').map((id) => (id ? box().querySelector(`#${id}`) : null)).filter(Boolean).map((x) => x.textContent.trim()).join(' ');
        stayOn(b);
        if (why) host.say(why);
      } else if (figTo) switchTo(figTo, true);
      else if (figRemove) remove(JSON.parse(figRemove));
      else if (figAdd) add(JSON.parse(figAdd));
      else if (figNum) {
        const x = C.lines[Number(figNum)];
        if (x.target) remove(x.target); else fieldAt(x.path).focus();
      } else if (figIcon) openPick(b);
      else if (figIc !== undefined) pickIcon(figIc);
      else if (b.hasAttribute('data-fig-pick-close')) closePick(true);
      else if (b.hasAttribute('data-fig-icons-again')) { box().querySelector('[data-fig-icon-q]').focus(); loadPick(); }
      else if (b.hasAttribute('data-fig-icons-more')) {
        const at = C.pick.n;
        C.pick.n += PAGE * 2;
        steady(drawIcons);
        const next = box().querySelectorAll('.fig-ic')[at];
        if (next) rove(next);
        host.drawn();
      } else if (b.hasAttribute('data-fig-insert')) {
        const why = host.insert({ figure: R.figureOf(C.d), origin: C.o.origin, changed: R.changed(C.d, C.start) });
        if (why) stayOn(b);
        stays(why);
      } else if (b.hasAttribute('data-fig-again')) again();
      else if (b.hasAttribute('data-fig-cancel')) host.cancel();
    }

    /** The card stays open as it is, with a line over the buttons that says why. "": the card did what it was asked. */
    function stays(why) {
      if (!why) return;
      C.why = why;
      C.refused = true;
      if (C.timer) refresh();   // the numbers of the last words now, not in the place of the reason 250 ms later
      paint();
      host.say(why);
      host.drawn();
    }

    async function again() {
      const c = C, why = await host.again(C.d.type !== C.start.type ? C.d.type : C.o.asked);
      if (C === c) stays(why);
    }

    function rove(b) {
      box().querySelectorAll('.fig-ic').forEach((x) => { x.tabIndex = x === b ? 0 : -1; });
      b.focus();
    }

    function onKey(e) {
      if (!C) return;
      const t = e.target, step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const done = () => { e.preventDefault(); e.stopPropagation(); };
      if (e.isComposing || C.composing) { if (e.key === 'Escape' || e.key === 'Enter') e.stopPropagation(); return; }   // the input method's own key
      if (e.key === 'Escape' && C.pick) { done(); closePick(true); return; }
      if (e.key === 'Enter' && t.matches('textarea')) { done(); return; }   // a text here has one line
      const to = t.closest('[data-fig-to]'), ic = t.closest('.fig-ic');
      if (to) {
        const set = [...box().querySelectorAll('[data-fig-to]')].filter((b) => b.getAttribute('aria-disabled') !== 'true');
        const i = set.indexOf(to), j = step ? (i + step + set.length) % set.length : e.key === 'Home' ? 0 : e.key === 'End' ? set.length - 1 : -1;
        if (j >= 0) { done(); switchTo(set[j].dataset.figTo, true); }
      } else if (ic) {
        const set = [...box().querySelectorAll('.fig-ic')], i = set.indexOf(ic), row = set.filter((b) => b.offsetTop === set[0].offsetTop).length;
        const j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + row, ArrowUp: i - row, Home: 0, End: set.length - 1 }[e.key];
        if (j !== undefined) { done(); if (set[j]) rove(set[j]); }
      }
    }

    function onInput(e) {
      if (!C) return;
      if (e.target.matches('[data-fig-icon-q]')) { C.pick.q = e.target.value; C.pick.n = PAGE; drawIcons(); host.drawn(); if (root.kdpFigureIcons.ready()) { const n = icons().iconRows(C.pick.q).length; host.say(n === 1 ? '1 icon' : `${n} icons`); } return; }
      if (e.target.dataset.figField && !e.isComposing && !C.composing) take(e.target);
    }

    /* ── Open and close ── */

    function shell() {
      const { o, d } = C, word = edit() ? 'Save' : 'Insert';
      const cap = R.fields(d).filter((f) => f.path.length === 1), note = edit() ? o.number : host.label(o.place);
      const more = o.origin === 'a' && !edit() && !!o.place && o.place.from === 'selection';
      // In Edit the fields come first: a figure of the text can have many numbers, and their lines would push every field off the card.
      const numbers = '<div data-fig-numbers></div>';
      return `<div class="fig-top"><h3 id="figTitle" tabindex="-1">${esc(edit() ? `Edit ${String(o.number).replace(/^F/, 'f')}` : R.title(d.type))}</h3><span class="fig-note">Nothing is saved until you press ${word}.</span></div>
        ${diagram() ? `<div class="fig-kinds" role="radiogroup" aria-label="Type">${F.TYPES.diagram.map((t) => `<button type="button" class="fig-kind" role="radio" data-fig-to="${t}">${esc(F.NAMES[t])}</button>`).join('')}</div>
        <p class="fig-note" id="figTypeLine" data-fig-type-line></p><div data-fig-hidden></div>` : ''}
        <div class="fig-picture" data-fig-picture></div>
        <div data-fig-pic-say role="status"></div>
        ${edit() ? '' : numbers}
        <div class="fig-fields" data-fig-fields role="group" aria-labelledby="figCount"></div>
        ${cell(cap[0], { label: `Caption${note ? ` · prints as "${note}"` : ''}` })}
        ${cell(cap[1], { area: true, label: 'Alt text · read aloud on Kindle' })}
        <div data-fig-alt-say role="status"></div>
        ${edit() ? numbers : ''}
        <div class="fig-foot"><div data-fig-again-say></div><div class="fig-buttons">
            <button type="button" class="btn btn-primary" data-fig-insert>${word}</button>
            ${more ? '<button type="button" class="btn btn-secondary" data-fig-again>Try again</button>' : ''}
            <button type="button" class="btn btn-secondary" data-fig-cancel>Cancel</button>
            ${more ? '<span class="fig-note">Try again uses AI · about 1 cent</span>' : ''}</div>
          <p class="fig-note" id="figFootSay" data-fig-foot-say></p></div>`;
    }

    /** The server's list, when each place in it is a text of this figure. Else null: we look ourselves. */
    function served(numbers) {
      const known = new Set(R.fields(C.d).map((f) => key(f.path)));
      const good = Array.isArray(numbers) && numbers.every((x) => x && typeof x.text === 'string' && Array.isArray(x.place) && known.has(key(x.place)));
      return good ? numbers : null;
    }

    /** The whole card from C, without the picture and the numbers. */
    function render() {
      const el = box();
      el.innerHTML = shell();
      drawFields();
      R.fields(C.d).filter((f) => f.path.length === 1).forEach((f) => message(f, 0));
      paint();
      if (el !== bound) {
        bound = el;
        el.addEventListener('click', onClick);
        el.addEventListener('keydown', onKey, true);   // before the panel's own keys
        el.addEventListener('input', onInput);
        el.addEventListener('compositionstart', () => { if (C) C.composing = true; });
        el.addEventListener('compositionend', (e) => { if (!C) return; C.composing = false; if (e.target.dataset.figField) take(e.target); });
      }
    }

    function open(o) {
      close();
      const d = R.draftOf(o.figure, o.origin === 'm' && o.mode !== 'edit');
      C = { o, d, start: d, altFor: R.altKey(d), seq: 0, timer: 0, composing: false, font: null, iconsBad: false, drawing: null, drawnFor: null, drawn: false,
        lines: null, linesFor: null, none: 0, words: '', local: false, waiting: false, sources: null, pick: null, why: '', refused: false, html: {} };
      render();
      readResearch();
      const list = o.origin === 'a' && !edit() ? served(o.numbers) : null;
      if (list) setLines(list, F.check(o.figure).figure || o.figure, false);
      refresh();
    }
    let bound = null;   // the panel's element that has our listeners: one panel can show the card many times

    function close() {
      if (C) clearTimeout(C.timer);
      C = null;
    }

    /** Try again: the card closes, and the panel holds all of it, C itself. So 02 Research still reaches it when it comes later. */
    function hold() {
      const c = C;
      c.seq++;   // a picture on its way is not for the closed card
      close();
      return c;
    }

    /** The held card again, as it was. place: where it goes now. why: a line over the buttons, or "". words: said. */
    function back(c, place, why, words) {
      close();
      C = Object.assign(c, { o: { ...c.o, place }, composing: false, pick: null, drawing: null, drawnFor: null, why, refused: false, html: {} });
      render();
      if (C.linesFor === C.d || C.waiting) drawNumbers();
      C.words = words;   // as in apply()
      refresh();
      C.words = '';
    }

    return {
      open, close, hold, back,
      drawn: () => !!C && C.drawn,
      isWork: () => !!C && R.isWork({ origin: C.o.origin, mode: C.o.mode, draft: C.d, start: C.start }),
      changed: () => !!C && R.changed(C.d, C.start),
      value: () => (C ? { figure: R.figureOf(C.d), off: R.insertOff(C.d) } : null)
    };
  }

  root.kdpFigureCard = { create, faces, loadFonts, picture };
})(globalThis);
