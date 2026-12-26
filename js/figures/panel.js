/* ═══════════════════════════════════════════════════
   NicheInk · Create image: the panel in 06 Write (v4, Parts 5a and 5b; designs 100 S1 to S5, 100c S13, 100d S9, 101 S14)
   /js/figures/panel.js   (made by js/write-improve.js, loaded before it; needs card.js;
                           tested by tests/figure-panel.test.js and tests/browser/write/t-fig-*.js)

   Opened from the Improve menu ("Create image", with a passage) or from the
   toolbar ("Insert figure", with the cursor's place and no text). One panel,
   one step at a time:
     list     5 rows: Diagram and Infographic open, the other 3 come next
     type     the types as tiles, "Suggest from my text", "Start empty"
     working  one call of figure_suggest, with Cancel
     nofit    the passage does not fit the type: an answer, and it is counted
     error    a refusal or a failure
     card     js/figures/card.js
   Back and Esc go one step back; from the list they close. After Try again on the card,
   "one step back" is the figure from before it: it is kept until a new one is drawn.

   The newest typing is saved first (host.flush), as Improve does. One call at
   a time. A closed panel, another section or a new text drops the answer. As
   with Improve, the server may still finish a call that was cancelled here,
   and count it: no text here says otherwise.
   Only Insert writes to the text of the section, through host.insert (Part 6b1). After it the
   panel closes with no question: the figure is in the text, so nothing is lost.
   Edit on a figure of the text (Part 6b2) opens the card alone: no list, no types, no AI. Its Save goes through
   host.save. Work is only what the author changed there, and it stays open when another text of the section comes.

   kdpFigurePanel.create(host) → { open, openAtCursor, openEdit, close, drop, lost, stays, work, confirm, busy, isOpen, contains, onInput }
     host: els() · cur() · book() · flush() · otherRun() · announce(text) · confirm(question)
           label(place, spot) "Figure 1.1", the number the figure gets when it goes in at that spot
           menu() the Improve menu's element or null · placeMenu() · menuFocus() → false when it is gone
           focusBack(from) after the panel closed · changed() after a new state
           insert({ figure, origin, place, spot }) → { why } the figure is not in the text, or { done() } it is;
                                                     done() runs when the panel is closed
           save({ figure, origin, changed }) the same, for a figure that is edited
     open({ pick, figure, at, spot })   pick: { start, end, text } in cur().text, or null; figure: only a figure is selected
                                        spot: where the figure goes, as kdpFigureElement.spot gives it
     openAtCursor(at, spot)             at: the cursor's place in cur().text, or null
     openEdit({ figure, origin, number }) a figure of the text; number: "Figure 1.1"
     busy()   a call runs, or an answer or the card is open: Improve is off then
     work()   a call runs, or the card holds a figure of the AI or a word of the author, or Try again keeps one
     confirm("leave" | "replace") → true: nothing would be lost, or the author said yes. It closes nothing
     lost(id) the section with this id has another text now. It closes; true when work went with it, so the caller can say so
     stays(id) an edited figure of that section with changes: lost(id) keeps it, and Save says why it cannot go in

   THE PURE PART (kdpFigurePanel.*), tested without a page:
     LIMITS · KINDS (the 5 rows) · FULL · PART_ONLY (why the entries are off)
     suggestOff(pick, { type, figure, full, resets }) → why "Suggest from my text" is off, or ""
     noFit(type, others) → the words of "does not fit"
     errorOf(code, { family, type, resets }) → { text, kind, retry, empty }
     emptyFigure(type)   → a figure with empty labels
     monthFull(usage) · resetsOn(iso) → "Jan 1"
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  /* ── The pure part ───────────────────────── */

  // As generate/lib/limits.ts has them (FIGURE, IMPROVE); tests/figure-panel.test.js compares.
  const LIMITS = Object.freeze({ minSentences: 2, maxWords: 1500, selectionChars: 15000 });
  const COST = 'Uses AI · about 1 cent';
  const FULL = 'This section has 5 figures, the most allowed. Remove one to add another.';
  const PART_ONLY = 'Figures go in chapters only.';

  // [key, name, line, icon, open]
  const KINDS = [
    ['diagram', 'Diagram', 'Steps, cycles, comparisons and timelines', '<rect x="3" y="4" width="7" height="6" rx="1"/><rect x="14" y="14" width="7" height="6" rx="1"/><path d="M10 7h4v7"/>', true],
    ['infographic', 'Infographic', 'Charts and key numbers', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', true],
    ['line', 'Line drawing', 'Ink, sketch or technical lines', '<path d="M4 20l4-1 11-11-3-3L5 16z"/>', false],
    ['photo', 'Photo style', 'Looks like a real photo', '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l2-2h4l2 2"/>', false],
    ['own', 'Your own style', 'Describe the look you want', '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.2-1.6-.4-1 .3-2 1.4-2H17a4 4 0 0 0 4-4c0-5-4-10.4-9-10.4z"/>', false]
  ];
  // The drawings of the tiles, 72 × 40 (design 100 S3, S4).
  const TILE = {
    steps: '<rect x="2" y="13" width="16" height="14" rx="2"/><rect x="28" y="13" width="16" height="14" rx="2"/><rect x="54" y="13" width="16" height="14" rx="2"/><path d="M18 20h10M44 20h10"/>',
    cycle: '<path d="M24 13a14 14 0 0 1 24 0M50 24a14 14 0 0 1-11 10M33 34a14 14 0 0 1-11-10"/><circle cx="36" cy="5" r="3"/><circle cx="51" cy="19" r="3"/><circle cx="21" cy="19" r="3"/><circle cx="36" cy="35" r="3"/>',
    comparison: '<rect x="10" y="4" width="52" height="32" rx="2"/><path d="M36 4v32M10 13h52M10 24h52"/>',
    timeline: '<path d="M4 20h6M18 20h14M40 20h14M62 20h6"/><circle cx="14" cy="20" r="4"/><circle cx="36" cy="20" r="4"/><circle cx="58" cy="20" r="4"/>',
    tree: '<rect x="28" y="3" width="16" height="10" rx="2"/><rect x="6" y="27" width="16" height="10" rx="2"/><rect x="28" y="27" width="16" height="10" rx="2"/><rect x="50" y="27" width="16" height="10" rx="2"/><path d="M36 13v14M14 27v-7h44v7"/>',
    matrix: '<path d="M16 3v33h42"/><path d="M37 5v28M19 19h36"/>',
    pyramid: '<path d="M36 3 60 37H12Z"/><path d="M28 14.500h16M20 26h32"/>',
    venn: '<circle cx="28" cy="20" r="15"/><circle cx="44" cy="20" r="15"/>',
    auto: '<path d="M36 6l3.500 10.500L50 20l-10.500 3.500L36 34l-3.500-10.500L22 20l10.500-3.500Z"/>',
    bars: '<path d="M10 37h52"/><rect x="16" y="22" width="9" height="15"/><rect x="31" y="6" width="9" height="31"/><rect x="46" y="14" width="9" height="23"/>',
    numbers: '<rect x="6" y="7" width="27" height="26" rx="2"/><rect x="39" y="7" width="27" height="26" rx="2"/><path d="M13 17h13M46 17h13" stroke-width="4"/><path d="M13 26h13M46 26h13"/>',
    icons: '<circle cx="16" cy="8" r="4"/><circle cx="16" cy="20" r="4"/><circle cx="16" cy="32" r="4"/><path d="M27 8h32M27 20h32M27 32h32"/>'
  };
  const NO_FIT = {
    steps: 'Your text does not list steps.',
    cycle: 'Your text does not describe a cycle.',
    comparison: 'Your text does not compare things.',
    timeline: 'Your text does not give times in order.',
    tree: 'Your text does not sort things into groups.',
    matrix: 'Your text does not sort things in two ways.',
    pyramid: 'Your text does not list levels, from top to bottom.',
    venn: 'Your text does not say what things share.',
    bars: 'Your text does not give numbers to compare.',
    numbers: 'Your text does not give key numbers.',
    icons: 'Your text does not list short points.',
    auto: 'No type fits your text.'
  };

  const F = () => root.kdpFigures;
  const nameOf = (type) => (type === 'auto' ? 'Let AI pick' : F().NAMES[type]);
  const familyOf = (type) => (F().TYPES.infographic.includes(type) ? 'infographic' : 'diagram');
  /** "Let AI pick" has no Start empty: a type has to be picked for it. */
  const emptyWorks = (type) => (type === 'auto' ? 'To start empty, pick a type.' : 'Start empty still works.');
  const monthText = (resets, type) => `You have used your AI for this month. It resets on ${resets}. ${emptyWorks(type)}`;

  function suggestOff(pick, { type = '', figure = false, full = false, resets = '' } = {}) {
    if (full) return monthText(resets, type);
    const text = pick ? pick.text : '';
    if (figure || F().count(text) > 0) return `Your selection has a figure. Select the text above or below it. ${emptyWorks(type)}`;
    if (root.kdpSentences.countSentences(text) < LIMITS.minSentences) return `Select at least 2 sentences. ${emptyWorks(type)}`;
    if (root.kdpWords.count(text) > LIMITS.maxWords) return `Select up to 1,500 words. ${emptyWorks(type)}`;
    if (text.length > LIMITS.selectionChars) return `Select less text. Up to 15,000 characters. ${emptyWorks(type)}`;
    return '';
  }

  function noFit(type, others) {
    const names = others.map(nameOf);
    const start = type === 'auto' ? 'pick a type and start empty' : 'Start empty';
    return `${NO_FIT[type]} ${names.length ? `Try ${names.join(' or ')}, or ${start}.` : type === 'auto' ? 'Select other text, or pick a type and start empty.' : 'Pick another type, or Start empty.'}`;
  }

  // The codes the server never counts and that come after a try: only these may say "not charged".
  const FREE = ['ai_unavailable', 'ai_stopped', 'ai_declined', 'ai_bad_shape'];

  /** text; kind: "error" (red) or "warning" (amber); retry: Try again can help; empty: Start empty is offered. */
  function errorOf(code, { family = 'diagram', type = '', resets = '' } = {}) {
    const free = 'Nothing changed in your section, and you were not charged.';
    const wait = (text, o) => ({ text, kind: 'warning', retry: false, empty: true, ...o });
    const fail = (text, o) => ({ text, kind: 'error', retry: true, empty: true, ...o });
    const words = {
      ai_unavailable: () => fail(`The ${family} could not be made. ${free}`),
      ai_bad_shape: () => fail(`The ${family} could not be made. ${free}`),
      ai_stopped: () => fail(`The AI stopped before the ${family} was done. ${free}`),
      ai_declined: () => fail(`The AI declined this text. ${free}`, { retry: false }),
      network: () => fail('No connection. Check your internet and try again.', { empty: false }),
      monthly_limit: () => wait(monthText(resets, type)),
      rate_limited: () => wait(root.kdpUi.aiMessage('rate_limited')[1], { retry: true }),
      run_in_progress: () => wait('This section is being written in another tab or window. Wait until it is done.', { empty: false }),
      positioning_not_locked: () => wait(`Lock the positioning in 03 to use Suggest. ${emptyWorks(type)}`),
      outline_not_approved: () => wait(`Approve the outline in 05 to use Suggest. ${emptyWorks(type)}`),
      not_found: () => fail('We couldn’t find this section. It may have been deleted in another tab. Reload the page.', { retry: false, empty: false }),
      unauthorized: () => fail('Your session ended. Sign in again, then try again.', { retry: false, empty: false }),
      selection_has_figure: () => wait(`Your selection has a figure. Select the text above or below it. ${emptyWorks(type)}`),
      selection_too_short: () => wait(`Select at least 2 sentences. ${emptyWorks(type)}`),
      selection_too_long: () => wait(`Select up to 1,500 words. ${emptyWorks(type)}`),
      selection_not_in_text: () => wait('We couldn’t find the selected text in your saved section. Try again.', { retry: true }),
      // Ours, not the server's: the passage is gone from the editor (nothing was sent), or the answer cannot be drawn (it was counted).
      text_changed: () => wait(`The selected text changed. Select it again to use Suggest. ${emptyWorks(type)}`),
      bad_figure: () => fail(`The ${family} could not be shown. Nothing changed in your section.`)
    };
    const e = Object.hasOwn(words, code) ? words[code]() : fail('Something went wrong on our side. Nothing changed in your section.');
    return type === 'auto' ? { ...e, empty: false } : e;
  }

  const many = (n, x) => Array.from({ length: n }, () => JSON.parse(JSON.stringify(x)));
  const EMPTY = {
    steps: () => many(3, ''), cycle: () => many(4, ''), comparison: () => many(4, ['', '', '']), timeline: () => many(3, { when: '', label: '' }),
    tree: () => many(2, { label: '', children: ['', ''] }), matrix: () => many(4, ''), pyramid: () => many(3, ''), venn: () => many(2, ''),
    bars: () => ({ unit: '', bars: many(3, { label: '', value: 0 }) }), numbers: () => many(2, { value: '', label: '' }), icons: () => many(3, { icon: '', label: '' })
  };
  const emptyFigure = (type) => ({ v: 1, kind: 'drawing', type, items: EMPTY[type](), caption: '', alt: '' });

  const monthFull = (u) => !!u && u.limit > 0 && u.tokens >= u.limit;
  const resetsOn = (iso) => {
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : root.kdpUi.nextMonthUtc();
  };

  /* ── The panel ───────────────────────────── */

  const svg = (w, h, line, body) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w === 72 ? '72 40' : '24 24'}" fill="none" stroke="currentColor" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const INFO = svg(16, 16, 1.8, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>');
  const PAD = 8;            // px kept free inside the editor card and the window
  const LOW = 200;          // px: with less of the card in view, the panel takes the window
  const SECOND_PRESS = 600; // ms: the time for the second press of a double click
  // [title, text, the button that goes on]
  const QUESTIONS = {
    close: ['Close without the figure?', 'Your figure is not saved. It goes away if you close it.', 'Close'],
    leave: ['Leave without the figure?', 'Your figure is not saved. It goes away if you leave.', 'Leave'],
    replace: ['Go on without the figure?', 'This section gets another text, and your figure goes away. It is not saved.', 'Go on'],
    running: ['Stop the AI and go on?', 'The AI is still reading your text for a figure. Its answer will not be kept, and this call may still count.', 'Stop and go on'],
    again: ['Try again?', 'A new figure takes the place of this one, with your changes. If the call fails, you keep this one. Uses AI · about 1 cent.', 'Try again'],
    lose: ['Go on without your figure?', 'Your figure is not saved. It goes away if you go on.', 'Go on']
  };
  // The same for Edit: the figure stays in the text as it was, only the changes go.
  const EDIT_QUESTIONS = {
    close: ['Close without saving?', 'Your changes to this figure are not saved. They go away if you close it.', 'Close'],
    leave: ['Leave without saving?', 'Your changes to this figure are not saved. They go away if you leave.', 'Leave'],
    replace: ['Go on without your changes?', 'This section gets another text, and your changes to the figure go away. They are not saved.', 'Go on']
  };
  const STOPPED = 'Stopped. If the AI had already finished, this call may still count.';

  function create(host) {
    const { esc, ICON } = root.kdpUi;
    const say = (t) => host.announce(t);
    /**
     * The open panel: { el, state, from: 'menu' | 'cursor' | 'edit', pick, figure, place, spot, family, type, others, error, stopped, call, at: { left, top }, kept }
     * place: in the text, for its words and its number · spot: in the editor, for Insert. It follows the author's typing by itself.
     * kept: the card that "Try again" closed (card.hold). It goes when the picture of a new figure is drawn, or after a yes.
     */
    let P = null;
    let token = 0;
    let usage = { full: false, resets: '' };
    const card = root.kdpFigureCard.create({
      box: () => (P ? P.el : null),
      trim: () => {
        const b = host.book() && host.book().book_briefs, brief = Array.isArray(b) ? b[0] : b;
        return (brief && brief.trim_size) || '6x9';
      },
      drawn: () => { if (P && P.kept && P.state === 'card' && card.drawn()) P.kept = null; place(); },
      say,
      bookId: () => host.book().id,
      section: () => host.cur().text,
      label: (at) => host.label(at, P.spot),
      cancel: () => ask('close').then((yes) => { if (yes) close(true); }),
      insert,
      again,
      failed: () => { if (P) failed('bad_figure'); }
    });

    /* ── Ask before work is lost (Part 5b) ── */

    /** A running call is work only for an author who leaves: Cancel in the panel stops it without a question. */
    const running = () => !!P && P.state === 'working';
    const editing = () => !!P && P.from === 'edit';
    /** The page's own dialog. html, not text: then its title stands over the words, not beside them. */
    const question = (why) => { const [title, text, ok] = (editing() && EDIT_QUESTIONS[why]) || QUESTIONS[why]; return host.confirm({ title, html: esc(text), ok, cancel: 'Stay' }); };
    const work = () => running() || (!!P && (!!P.kept || (P.state === 'card' && card.isWork())));
    /** true: nothing would be lost, or the author said yes. Stay keeps every word. */
    async function ask(why) {
      if (!work()) return true;
      const p = P;
      return (await question(running() && !P.kept ? 'running' : why)) && (P === p || !P);
    }
    /** After Try again: go() makes the kept figure go away, so it asks first. */
    async function losing(go) {
      if (P.kept) {
        const p = P, { state } = P;
        if (!(await question('lose')) || P !== p || P.state !== state) return;
        P.kept = null;
      }
      go();
    }

    /** "Insert" or "Save" on the card: '' when the figure is in the text and the panel is closed, else why not. */
    function insert({ figure, origin, changed }) {
      if (P.pick) follow();   // the passage may have moved
      const got = editing() ? host.save({ figure, origin, changed }) : host.insert({ figure, origin, place: P.place, spot: P.spot });
      if (got.why) return got.why;
      close(false);
      got.done();
      // The second press of a double click falls on the text under the card: it would select a word there.
      const second = (e) => { if (e.detail > 1) { e.preventDefault(); e.stopPropagation(); } };
      const types = ['mousedown', 'mouseup', 'click', 'dblclick'];
      types.forEach((t) => document.addEventListener(t, second, true));
      setTimeout(() => types.forEach((t) => document.removeEventListener(t, second, true)), SECOND_PRESS);
      return '';
    }

    /** "Try again" on the card, for this type: '' when the call started or the author stays, else why there is no call. */
    async function again(type) {
      const p = P;
      const why = () => (usage.full ? `You have used your AI for this month. It resets on ${usage.resets}. You can still change this figure.`
        : follow() ? '' : 'The text you selected has changed, so the AI cannot read it again. You can still change this figure.');
      if (why()) return why();
      if (card.changed()) {
        if (!(await question('again')) || P !== p || P.state !== 'card') return '';
        if (why()) return why();
      }
      P.kept = card.hold();
      P.type = type;
      suggest();
      return '';
    }

    const editor = () => host.els() && host.els().main.querySelector('[data-editor]');
    const $ = (s) => (P ? P.el.querySelector(s) : null);
    const answered = () => !!P && !['list', 'type'].includes(P.state);

    /* ── Drawing ── */

    const head = (title) => `<div class="fig-head"><button type="button" class="btn btn-secondary fig-back" data-fig-back aria-label="Back">‹</button><h3 id="figTitle">${esc(title)}</h3></div>`;
    const button = (act, text, cls = 'btn-secondary') => `<button type="button" class="btn ${cls}" data-fig-act="${act}">${esc(text)}</button>`;

    function listHtml() {
      return `${head('Create image')}<div class="fig-rows" role="group" aria-labelledby="figTitle">${KINDS.map(([k, name, line, icon, on]) => `
        <button type="button" class="fig-row" data-fig-kind="${k}"${on ? '' : ' aria-disabled="true"'}>${svg(22, 22, 1.8, icon)}
          <span class="fig-row-text"><span class="fig-row-t">${name}</span><span class="fig-row-s">${line}</span></span>
          ${on ? '<span class="fig-row-go" aria-hidden="true">›</span>' : '<span class="fig-pill">Coming next</span>'}</button>`).join('')}</div>`;
    }

    const typesOf = () => [...F().TYPES[P.family], ...(P.family === 'diagram' && P.from === 'menu' ? ['auto'] : [])];

    function typeHtml() {
      return `${head(P.family === 'diagram' ? 'Diagram' : 'Infographic')}
        <div class="fig-tiles" role="radiogroup" aria-labelledby="figTitle">${typesOf().map((t) => `
          <button type="button" class="fig-tile" role="radio" data-fig-type="${t}" aria-checked="${t === P.type}" tabindex="${t === P.type ? 0 : -1}">${svg(72, 40, 1.6, TILE[t])}<span>${nameOf(t)}</span></button>`).join('')}</div>
        <div class="fig-actions" data-fig-actions>${actionsHtml()}</div>`;
    }

    const suggestWhy = () => suggestOff(P.pick, { type: P.type, figure: P.figure, ...usage });

    /** What changes with the picked type and with the month: the buttons and their lines. */
    function actionsHtml() {
      const empty = P.type === 'auto' ? '' : button('empty', 'Start empty');
      if (P.from === 'cursor') return `${empty}<p class="fig-note">You type the labels yourself in the next step.</p>`;
      const why = suggestWhy();
      const note = P.family === 'diagram' ? 'Labels come only from your selected text. You check and edit them before the figure goes in.'
        : 'Every number needs a source in your selected text or in 02 Research. A number without one shows "Verify: no source".';
      return `${P.stopped ? `<p class="fig-why" data-fig-stopped>${INFO}<span>Stopped. Your section did not change. If the AI had already finished, this call may still count.</span></p>` : ''}
        ${why ? `<button type="button" class="btn btn-secondary fig-off" data-fig-act="suggest" aria-disabled="true" aria-describedby="figWhy">Suggest from my text</button>
          <p class="fig-why" id="figWhy">${INFO}<span>${esc(why)}</span></p>`
    : `<div class="fig-suggest">${button('suggest', 'Suggest from my text', 'btn-primary')}<span class="fig-note">${COST}</span></div>`}
        ${empty}<p class="fig-note">${note}</p>`;
    }

    function workingHtml() {
      return `${head(P.family === 'diagram' ? 'Diagram' : 'Infographic')}
        <p class="fig-working"><span class="wr-imp-spin" aria-hidden="true"></span>Reading your text…</p>
        <div class="fig-wait" aria-hidden="true"></div>
        <p class="fig-note">This takes a few seconds. You can keep reading; nothing changes in your section until you press Insert.</p>
        <div class="fig-buttons">${button('cancel', 'Cancel')}</div>`;
    }

    function noteHtml(kind, text, buttons) {
      return `${head(P.family === 'diagram' ? 'Diagram' : 'Infographic')}
        <div class="alert ${kind === 'error' ? 'alert-error' : 'alert-warning'}" data-fig-note>${ICON.warn(16)}<p class="alert-text">${esc(text)}</p></div>
        <div class="fig-buttons">${buttons}</div>`;
    }

    const errorWords = () => errorOf(P.error, { family: P.family, type: P.type, resets: usage.resets });

    function html() {
      if (P.state === 'list') return listHtml();
      if (P.state === 'type') return typeHtml();
      if (P.state === 'working') return workingHtml();
      const mine = P.kept ? button('kept', 'Back to my figure') : '';   // in the place of Cancel: the card has its own
      if (P.state === 'nofit') return noteHtml('warning', noFit(P.type, P.others), mine + button('other', 'Pick another type') + (P.type === 'auto' ? '' : button('empty', 'Start empty')));
      const e = errorWords();
      return noteHtml(e.kind, e.text, mine + (e.retry && !P.empty ? button('suggest', 'Try again') : '') + (e.empty ? button('empty', 'Start empty') : '') + (mine ? '' : button('close', 'Cancel')));
    }

    /** A new state: drawn, placed, said, and focused unless the author is typing. */
    function show(state, words) {
      if (!P) return;
      const ed = editor(), typing = !!ed && ed.contains(document.activeElement);
      if (P.state === 'card') card.close();
      P.state = state;
      if (state !== 'type') P.stopped = false;
      P.el.dataset.state = state;
      if (state !== 'card') P.el.innerHTML = html();
      P.el.scrollTop = 0;
      place();
      host.changed();
      if (words) say(words);
      if (words && typing) return;
      const f = state === 'list' ? $(`[data-fig-kind="${P.family || 'diagram'}"]`) : state === 'type' ? $('[role="radio"][aria-checked="true"]') : state === 'card' ? $('#figTitle') : $('[data-fig-act]');
      if (f) f.focus({ preventScroll: true });
    }

    function actions() {
      const box = $('[data-fig-actions]');
      if (!box) return;
      const had = box.contains(document.activeElement) ? document.activeElement.dataset.figAct : '';
      box.innerHTML = actionsHtml();
      if (had) ($(`[data-fig-act="${had}"]`) || $('[role="radio"][aria-checked="true"]')).focus({ preventScroll: true });
      place();
    }

    /* ── Place (design 100c S13) ── */

    /** What the panel may cover: the editor card, cut by the window. tall: the window's whole height. */
    function region(tall) {
      const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
      const c = host.els().main.querySelector('.wr-card');
      const b = c ? c.getBoundingClientRect() : { left: 0, top: 0, right: vw, bottom: vh };
      const r = { left: Math.max(b.left, 0) + PAD, right: Math.min(b.right, vw) - PAD, top: Math.max(b.top, 0) + PAD, bottom: Math.min(b.bottom, vh) - PAD };
      if (tall || r.bottom - r.top < LOW) { r.top = PAD; r.bottom = vh - PAD; }
      return r;
    }

    function place() {
      if (!P || !P.el.isConnected) return;
      const { el } = P, menu = host.menu(), isCard = P.state === 'card', scrolled = el.scrollTop;
      let R;
      // Too little height: smaller tiles, then the window's height, then both, so that the buttons and why one is
      // off show without a scroll. A card that took the window keeps it, so it does not jump while the author types.
      for (const [tall, low] of P.tall && isCard ? [[true, false]] : [[false, false], ...(isCard ? [] : [[false, true]]), [true, false], ...(isCard ? [] : [[true, true]])]) {
        R = region(tall);
        el.style.maxWidth = `${Math.floor(R.right - R.left)}px`;
        el.style.maxHeight = `${Math.floor(R.bottom - R.top)}px`;
        el.classList.toggle('is-low', low);
        P.tall = tall;
        if (el.scrollHeight <= el.clientHeight + 1) break;
      }
      el.scrollTop = scrolled;
      const foot = el.querySelector('.fig-foot');
      el.style.scrollPaddingBottom = foot ? `${foot.offsetHeight + PAD}px` : '';   // a field with the focus is never under the buttons
      const w = el.offsetWidth, h = el.offsetHeight;
      if (menu) {
        // Beside the menu when the card has room for both (the menu moves left for it), else in its place.
        // After the types the menu stays away: Improve is off.
        menu.hidden = false;
        host.placeMenu();
        const gap = 2 * PAD, room = R.right - w - gap - menu.offsetWidth;
        let m = menu.getBoundingClientRect();
        if (!answered() && room >= R.left && m.left > room && m.left - gap - w < R.left) {
          menu.style.left = `${Math.round(room)}px`;
          m = menu.getBoundingClientRect();
        }
        const side = m.right + gap + w <= R.right + 1 ? m.right + gap : m.left - gap - w >= R.left ? m.left - gap - w : null;
        if (!answered() || !P.at) P.at = { left: side === null ? m.left : side, top: m.top };
        menu.hidden = answered() || side === null;
      } else if (P.from !== 'menu') {
        const b = host.els().main.querySelector('[data-fig-open]');
        if (b) { const a = b.getBoundingClientRect(); P.at = { left: a.left, top: a.bottom + PAD }; }
      }
      const at = P.at || R;
      el.style.left = `${Math.round(Math.max(R.left, Math.min(at.left, R.right - w)))}px`;
      // The card grows and shrinks with its fields: it stands at the top, so only its lower edge moves.
      el.style.top = `${Math.round(isCard ? R.top : Math.max(R.top, Math.min(at.top, R.bottom - h)))}px`;
    }

    /* ── Open and close ── */

    function start(o) {
      drop();
      const el = document.createElement('div');
      el.className = 'fig-panel';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-labelledby', 'figTitle');
      el.setAttribute('data-fig-panel', '');
      host.els().root.querySelector('.wr').append(el);
      P = { el, state: 'list', from: 'menu', pick: null, figure: false, place: null, spot: null, family: '', type: '', others: [], error: '', stopped: false, at: null, sid: host.cur().id, ...o };
      el.addEventListener('keydown', onKey);
      el.addEventListener('click', onClick);
      if (!editing()) show('list');
    }

    function open({ pick, figure, at, spot }) {
      start({ from: 'menu', pick, figure: !!figure, spot, place: pick ? { from: 'selection', start: pick.start, end: pick.end, text: pick.text } : { from: 'cursor', at } });
      readMonth();
    }

    const openAtCursor = (at, spot) => start({ from: 'cursor', spot, place: { from: 'cursor', at } });

    /** Edit on a figure of the text: the card alone. The focus goes there, also from the editor. */
    function openEdit({ figure, origin, number }) {
      start({ from: 'edit', family: familyOf(figure.type), type: figure.type });
      showCard(`Edit ${number.replace(/^F/, 'f')}. ${figure.caption}`.trim(), () => card.open({ figure, numbers: [], origin, mode: 'edit', number }));
      $('#figTitle').focus({ preventScroll: true });
    }

    /** Away without a word: another section, a new text, or a new panel. The answer goes too. */
    function drop() {
      token++;
      if (!P) return;
      const p = P;
      P = null;
      card.close();
      if (p.call) p.call.abort();
      p.el.remove();
      const menu = host.menu();
      if (menu) menu.hidden = false;
    }

    function close(focus) {
      if (!P) return;
      const { from } = P;
      drop();
      host.changed();
      if (focus) host.focusBack(from);
    }

    /** Changes to a figure of this section stay in the card: the author can still copy them. */
    const stays = (id) => editing() && P.sid === id && work();

    /** The text of the section is replaced: away without a question. true: a figure or a running call went with it. */
    function lost(id) {
      if (stays(id)) return false;
      const was = work();
      drop();
      return was;
    }

    /** One step back; from the list the panel closes, and the menu has the focus again when it is there. */
    function back() {
      if (P.state === 'list') {
        const { from } = P;
        drop();
        host.changed();
        if (from !== 'menu' || !host.menuFocus()) host.focusBack(from);
      } else if (P.state === 'type') show('list');
      else if (P.state === 'working') cancel();
      else if (editing()) ask('close').then((yes) => { if (yes) close(true); });   // there is no step before it
      else if (P.kept && P.state !== 'card') giveBack('');
      else if (P.state === 'card') ask('close').then((yes) => { if (yes && P && P.state === 'card') show('type'); });
      else show('type');
    }

    /* ── The month (read once for each open panel; the server still checks) ── */

    async function readMonth() {
      let res;
      const p = P;
      try { res = await root.kdp.getUsageMonth(); } catch (err) { return; }
      const u = res && !res.error && res.data;
      usage = u ? { full: monthFull(u), resets: resetsOn(u.resets) } : { full: false, resets: '' };
      if (P && P === p && P.state === 'type') actions();
    }

    /* ── Suggest ── */

    /** Where the passage is now: its old place, else its only exact place, else -1. */
    function locate(md, p) {
      if (md.slice(p.start, p.start + p.text.length) === p.text) return p.start;
      const i = md.indexOf(p.text);
      return i < 0 || md.indexOf(p.text, i + 1) >= 0 ? -1 : i;
    }

    /** The passage in today's text: P.pick and P.place follow it. false: it is gone. */
    function follow() {
      const at = locate(host.cur().text, P.pick);
      if (at < 0) return false;
      P.pick = { ...P.pick, start: at, end: at + P.pick.text.length };
      P.place = { from: 'selection', start: P.pick.start, end: P.pick.end, text: P.pick.text };
      return true;
    }

    function failed(code) {
      P.error = code;
      show('error', errorWords().text);
    }

    async function suggest() {
      if (!P || P.state === 'working' || P.from !== 'menu') return;
      if (suggestWhy()) {   // the month filled up since: the types say why, or the error when a figure waits behind it
        if (P.kept) failed('monthly_limit'); else if (P.state !== 'type') show('type');
        return;
      }
      P.empty = false;
      const c = host.cur();
      if (!follow()) { failed('text_changed'); return; }
      const ctx = root.kdpSentences.context(c.text, P.pick.start, P.pick.end);
      const body = { stage: 'figure_suggest', bookId: host.book().id, sectionId: c.id, selection: P.pick.text, before: ctx.before, after: ctx.after, family: P.family, type: P.type };
      const my = ++token, call = P.call = new AbortController();
      const alive = () => !!P && token === my && P.state === 'working' && !!host.cur() && host.cur().id === body.sectionId && P.el.isConnected;
      show('working', 'Reading your text…');
      // The server looks for the passage in the saved text: the newest typing goes first, as with Improve.
      try { await host.flush(); } catch (err) { /* the server says if the passage is missing */ }
      if (!alive()) return;
      let res;
      try { res = await root.kdp.figureSuggest(body, { signal: call.signal }); } catch (err) { res = { error: { code: 'network' } }; }
      if (!alive()) return;
      P.call = null;
      const code = res.error && res.error.code;
      if (code === 'monthly_limit') usage = { full: true, resets: usage.resets || resetsOn() };
      else readMonth();
      if (code) {
        failed(code);
        if (code === 'run_in_progress') host.otherRun();
        return;
      }
      const d = res.data;
      if (d.fits === false) {
        P.others = (Array.isArray(d.others) ? d.others : []).filter((t) => t !== P.type && typeof t === 'string' && Object.prototype.hasOwnProperty.call(F().NAMES, t)).slice(0, 2);
        show('nofit', noFit(P.type, P.others));
        return;
      }
      // Nothing is drawn before our own check of the whole figure.
      const { figure } = d.fits === true ? F().check(d.figure) : {};
      if (!figure || (P.type === 'auto' ? familyOf(figure.type) !== P.family : figure.type !== P.type)) { failed('bad_figure'); return; }
      follow();
      openCard({ figure, numbers: Array.isArray(d.numbers) ? d.numbers : [], origin: 'a', place: P.place, asked: P.type });
    }

    /** Cancel: the request is closed here. The server may finish and count it (as Improve). */
    function cancel() {
      token++;
      if (P.call) P.call.abort();
      P.call = null;
      if (P.kept) { giveBack(STOPPED); return; }
      P.stopped = true;
      show('type');
      say('Stopped. Your section did not change.');
    }

    /** The card in the panel. fill() draws it. */
    function showCard(words, fill) {
      P.tall = false;
      show('card', words);
      fill();
      const t = $('#figTitle'), ed = editor();
      if (t && !(ed && ed.contains(document.activeElement))) t.focus({ preventScroll: true });
      place();
    }

    function openCard(o) {
      P.empty = o.origin === 'm';   // Start empty used no AI, so a failure offers no AI "Try again"
      showCard(`${root.kdpFigureCardRules.title(o.figure.type)}. ${o.figure.caption}`.trim(), () => card.open(o));
    }

    /** The figure from before Try again, with every change in it. why: a line for its foot, or "". */
    function giveBack(why) {
      const { kept } = P, words = `${why} Your figure is back.`.trim();
      P.kept = null;
      P.type = kept.o.asked;   // Try again may have asked for another one
      follow();   // the author may have typed above the passage
      showCard(words, () => card.back(kept, P.place, why, words));
    }

    /* ── Events ── */

    function pickType(t, focus) {
      P.type = t;
      P.stopped = false;
      P.el.querySelectorAll('[role="radio"]').forEach((b) => {
        const on = b.dataset.figType === t;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      actions();
    }

    function openFamily(family, type) {
      P.family = family;
      P.type = type || F().TYPES[family][0];
      show('type');
    }

    function onClick(e) {
      const t = e.target.closest && e.target.closest('button');
      if (!P || !t || t.getAttribute('aria-disabled') === 'true') return;
      if (t.hasAttribute('data-fig-back')) { back(); return; }
      if (t.dataset.figKind) { openFamily(t.dataset.figKind); return; }
      if (t.dataset.figType) { pickType(t.dataset.figType, true); return; }
      const act = t.dataset.figAct;
      if (act === 'suggest') suggest();
      else if (act === 'cancel') cancel();
      else if (act === 'close') close(true);
      else if (act === 'kept') giveBack('');
      else if (act === 'other') losing(() => openFamily(P.others.length ? familyOf(P.others[0]) : P.family, P.others[0] || P.type));
      else if (act === 'empty') losing(() => openCard({ figure: emptyFigure(P.type), numbers: [], origin: 'm', place: P.place }));
    }

    function onKey(e) {
      if (!P) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); return; }
      if (e.key === 'Tab') {
        // The focus stays in the panel; Back and Esc leave it.
        const all = [...P.el.querySelectorAll('button, input, textarea')].filter((b) => b.tabIndex >= 0 && b.getClientRects().length);
        const i = all.indexOf(document.activeElement);
        if (all.length && (e.shiftKey ? i <= 0 : i === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
        return;
      }
      if (P.state === 'card') return;   // card.js has its own keys
      const set = [...P.el.querySelectorAll(P.state === 'list' ? '.fig-row' : '[role="radio"]')];
      const i = set.indexOf(document.activeElement);
      if (i < 0) return;
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      const j = step ? (i + step + set.length) % set.length : e.key === 'Home' ? 0 : e.key === 'End' ? set.length - 1 : -1;
      if (j < 0) return;
      e.preventDefault();
      if (P.state === 'list') set[j].focus(); else pickType(set[j].dataset.figType, true);
    }

    // A press outside closes the list and the types. A running call, an answer and the card stay: they may have cost something.
    document.addEventListener('pointerdown', (e) => {
      if (!P || answered() || P.el.contains(e.target)) return;
      const menu = host.menu(), t = e.target.closest && e.target.closest('[data-fig-open]');
      if (!t && !(menu && menu.contains(e.target))) close(false);
    }, true);
    let raf = 0;
    const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
    window.addEventListener('resize', () => { if (P) soon(); });
    document.addEventListener('scroll', (e) => { if (P && !(e.target.nodeType === 1 && P.el.contains(e.target))) soon(); }, true);

    return {
      open, openAtCursor, openEdit, close, drop, lost, stays, work,
      confirm: ask,
      busy: answered,
      /** from: "menu", "cursor" or "edit", to ask about one way in. */
      isOpen: (from) => !!P && (!from || P.from === from),
      contains: (n) => !!P && P.el.contains(n),
      /** Typing: the passage may have moved. The list and the types close; an answer stays, and finds its place again. */
      onInput: () => { if (P && !answered()) close(false); }
    };
  }

  root.kdpFigurePanel = { create, LIMITS, KINDS, COST, FULL, PART_ONLY, FREE, NO_FIT, suggestOff, noFit, errorOf, emptyFigure, monthFull, resetsOn };
})(globalThis);
