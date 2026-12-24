/* ═══════════════════════════════════════════════════
   NicheInk — Step 06 Write: the AI start of an empty book part (E18 Part 3, designs 85, 85b, 86, 87)
   /js/write-part-draft.js   (used by app/book.html, loaded before js/book-write.js; needs js/blank-rules.js)

   - Only on an empty Preface, Dedication or Acknowledgments: one button under the
     editor's hint ("Write a first draft", "Suggest 3 ideas", "Start with a frame")
     with "Uses AI · about 1 cent" (P-6). Typing hides it at once; it comes back
     when the part is empty again.
   - Gray, with one line why: the positioning is not locked (Open 03), or this
     month's AI is used up (the date from kdpUsage.summary().resets).
   - The call: { stage: 'part_draft', bookId, partId } (kdp.parts.draft). While it
     runs, and while its card is open, the editor is read only (locked() in book-write).
   - Preface and Acknowledgments: a card with the title, the word count, the text
     (it scrolls inside the card, [ ] blanks marked), an amber note, Reject / Accept.
     Dedication: 3 idea rows with "Use this", "None of these" and the cost line.
   - Accept / Use this: apply_part_draft (kdp.parts.applyDraft) takes the text from
     the server row, never from the page. Its refusals (C2) close the card: nothing
     is saved and the host shows the exact words.
   - Reject / None of these: nothing is saved, the button is back.
   - Errors: Close / Try again, with the same words as Improve.
═══════════════════════════════════════════════════ */

(function () {
  const { ICON, esc } = kdpUi;
  const MD = kdpMarkdown;

  const svg = (s, body, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const SPARKLE = (s = 16) => svg(s, '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>');
  const INFO = (s = 16) => svg(s, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', 2);
  const LOCK = (s = 16) => svg(s, '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 2);

  const COST = 'Uses AI · about 1 cent';   // P-6: typical, not worst case (R7); tests/usage-rules.test.js checks it
  const WRITING = 'Writing a first draft… This takes a few seconds.';
  const KINDS = {
    preface: {
      button: 'Write a first draft',
      under: 'A first draft from your Brief and locked Positioning. You read and edit it before it goes in the book.',
      writing: WRITING,
      title: 'First draft · Preface',
      note: 'Fill the [ ] blanks with your own words before you set this part to Final. The draft uses only your Brief and Positioning: check that every line is true for you.'
    },
    dedication: {
      button: 'Suggest 3 ideas',
      under: '',
      writing: 'Writing 3 ideas… This takes a few seconds.',
      title: '3 ideas for your dedication',
      sub: 'Pick one, then make it yours',
      note: 'The ideas use only your Brief: your reader and your topic. To dedicate the book to someone, add their name after you pick one.'
    },
    acknowledgments: {
      button: 'Start with a frame',
      under: 'A short frame with blanks like [name] for you to fill. The AI never adds real names.',
      writing: WRITING,
      title: 'A frame for your acknowledgments',
      note: 'The [ ] blanks are yours to fill. The AI never adds real names.'
    }
  };

  // C2: apply_part_draft's refusals. The card closes and nothing is saved.
  const ACCEPT_WORDS = {
    part_not_empty: 'This part has text now, so the draft was not added.',
    part_off: 'This part is off.',
    suggestion_expired: 'This draft is older than 1 hour. Write a new one.',
    suggestion_used: 'This draft is older than 1 hour. Write a new one.'
  };

  /**
   * P-3 (plan): marks the [ ] blanks of the card text, by the one rule (js/blank-rules.js, kdpBlanks).
   * K12: the rule runs on the Markdown with a map, as paintBlanks in js/book-write.js, so a blank that
   * holds bold or italic is one mark. It moves the nodes already drawn and never builds HTML.
   * Last to first: a wrap splits its text nodes, and the points before it stay right.
   */
  function markBlanks(body) {
    const map = MD.fromDomMap(body);
    const at = kdpBlanks.find(map.md).map((b) => [map.domPoint(b.start, 'start'), map.domPoint(b.end, 'end')]);
    for (const [p, q] of at.reverse()) {
      if (!p || !q) continue;
      const r = document.createRange();
      r.setStart(p.node, p.offset);
      r.setEnd(q.node, q.offset);
      const mark = document.createElement('span');
      mark.className = 'wr-draft-blank';
      mark.append(r.extractContents());
      r.insertNode(mark);
    }
  }

  /**
   * host: { cur() → the open target, book(), posLocked(), els(), editor(), render() → the part shell again,
   *   announce(text), applied(id, v) → after a draft became the current version, refused(id, words, code) }.
   */
  function create(host) {
    let st = null;        // { partId, kind, state: writing | card | error | applying, data, error, acceptErr }
    let usage = { state: 'idle', full: false, resets: '' };
    let seq = 0;
    let slot = null;      // the mounted [data-draft]
    let painted = '';

    const kindOf = (c) => (c && KINDS[c.kind] ? c.kind : null);
    const mine = (c) => !!st && !!c && st.partId === c.id;
    /** Writing, a card, an error or Accept running on this part: the editor stays read only. */
    const open = (id) => !!st && st.partId === id;

    /** The part is empty and nothing else holds it (a conflict, a copy, the AI). */
    function empty(c) {
      return !!c && c.type === 'part' && c.state === 'ready' && !c.fixed && !c.conflict && !String(c.text || '').trim();
    }

    /** The slot shows: on an empty part of the 3 kinds, or while this part's card is open. */
    function shows() {
      const c = host.cur();
      if (!kindOf(c) || !c || c.state !== 'ready') return false;
      // Text came in (another tab, a reload) while a card waited: it goes.
      if (mine(c) && (st.state === 'card' || st.state === 'error') && String(c.text || '').trim()) st = null;
      return mine(c) || empty(c);
    }

    /** Why the button is gray ('' when it can run). */
    function why() {
      if (!host.posLocked()) return 'positioning';
      if (usage.full) return 'limit';
      return '';
    }

    /* ── Usage (the gray monthly state) ──────── */

    function readUsage() {
      if (usage.state !== 'idle') return;
      usage.state = 'loading';
      Promise.resolve().then(() => kdp.getUsageMonth()).catch((e) => ({ error: e })).then((res) => {
        const u = res && !res.error ? res.data : null;
        if (!u) { usage = { state: 'error', full: false, resets: '' }; return; }   // the server still checks the limit
        const s = kdpUsage.summary(u);
        usage = { state: 'ready', full: s.limit > 0 && s.tokens >= s.limit, resets: s.resets };
        paint();
      });
    }

    /* ── HTML ───────────────────────────────── */

    function startHtml(c) {
      const K = KINDS[c.kind];
      const w = why();
      const b = host.book() || {};
      const whyLine = w === 'positioning'
        ? `<p class="wr-draft-why" id="wrDraftWhy">${LOCK(16)}<span>Lock your Positioning in 03 first. <a href="?id=${encodeURIComponent(b.id || '')}&step=3" data-go-step="3">Open 03</a></span></p>`
        : w === 'limit' ? `<p class="wr-draft-why" id="wrDraftWhy">${INFO(16)}<span>You have used your AI for this month. It resets on ${esc(usage.resets)}.</span></p>` : '';
      return `<div class="wr-draft-start" data-draft-state="${w ? 'off' : 'start'}">
          <div class="wr-draft-row">
            <button type="button" class="btn btn-secondary wr-draft-btn" data-draft-start${w ? ' disabled aria-describedby="wrDraftWhy"' : ''}>${SPARKLE(16)}${esc(K.button)}</button>
            ${w ? '' : `<span class="wr-draft-cost">${COST}</span>`}
          </div>
          ${whyLine || (K.under ? `<p class="wr-draft-under">${esc(K.under)}</p>` : '')}
        </div>`;
    }

    function textCardHtml(c) {
      const K = KINDS[c.kind];
      const d = st.data;
      const busy = st.state === 'applying';
      return `<section class="wr-draft-card" aria-labelledby="wrDraftTitle" data-draft-card="text">
          <div class="wr-draft-head">${SPARKLE(16)}<h3 id="wrDraftTitle" tabindex="-1" data-draft-focus>${esc(K.title)}</h3><span>${esc(kdpWords.label(d.words))}</span></div>
          <div class="wr-draft-body" tabindex="0" role="region" aria-label="Draft text" data-draft-text>${MD.toHtml(d.text, { figures: 'words' })}</div>
          <p class="wr-draft-note">${ICON.warn(16)}<span>${esc(K.note)}</span></p>
          ${acceptErrHtml()}
          <div class="wr-draft-foot">
            <button type="button" class="btn btn-secondary btn-sm" data-draft-reject${busy ? ' disabled' : ''}>Reject</button>
            <button type="button" class="btn btn-primary btn-sm" data-draft-accept${busy ? ' disabled' : ''}>${busy ? '<span class="spinner" aria-hidden="true"></span>Saving…' : 'Accept'}</button>
          </div>
        </section>`;
    }

    function ideasCardHtml(c) {
      const K = KINDS[c.kind];
      const busy = st.state === 'applying';
      const rows = st.data.ideas.map((t, i) => `<li class="wr-draft-idea"><q id="wrDraftIdea${i + 1}">${esc(t)}</q>
            <button type="button" class="btn btn-secondary btn-sm" data-draft-pick="${i + 1}" aria-describedby="wrDraftIdea${i + 1}"${busy ? ' disabled' : ''}>${busy && st.pick === i + 1 ? '<span class="spinner" aria-hidden="true"></span>Saving…' : 'Use this'}</button></li>`).join('');
      return `<section class="wr-draft-card" aria-labelledby="wrDraftTitle" data-draft-card="ideas">
          <div class="wr-draft-head">${SPARKLE(16)}<h3 id="wrDraftTitle" tabindex="-1" data-draft-focus>${esc(K.title)}</h3><span>${esc(K.sub)}</span></div>
          <div class="wr-draft-ideas">
            <ul class="wr-draft-list" role="list">${rows}</ul>
            <p class="wr-draft-under">${esc(K.note)}</p>
          </div>
          ${acceptErrHtml()}
          <div class="wr-draft-foot">
            <span class="wr-draft-cost wr-draft-foot-l">One AI call · about 1 cent</span>
            <button type="button" class="btn btn-secondary btn-sm" data-draft-reject${busy ? ' disabled' : ''}>None of these</button>
          </div>
        </section>`;
    }

    /** Accept failed for another reason (a lost connection): the card stays, Accept again. */
    const acceptErrHtml = () => (st.acceptErr ? `<p class="wr-draft-acc-err" role="alert">${ICON.warn(16)}<span>${esc(st.acceptErr)}</span></p>` : '');

    function writingHtml(c) {
      return `<section class="wr-draft-card" aria-label="${esc(KINDS[c.kind].title)}" aria-busy="true" data-draft-card="writing" tabindex="-1" data-draft-focus>
          <p class="wr-draft-busy" role="status"><span class="wr-imp-spin" aria-hidden="true"></span>${esc(KINDS[c.kind].writing)}</p>
        </section>`;
    }

    function errorHtml() {
      const e = st.error;
      return `<section class="wr-draft-card${e.kind === 'error' ? ' is-error' : ''}" aria-labelledby="wrDraftErr" data-draft-card="error">
          <div class="wr-draft-note is-${e.kind}" role="alert">${ICON.warn(16)}<span><strong id="wrDraftErr">${esc(e.line)}</strong><br>${esc(e.sub)}</span></div>
          <div class="wr-draft-foot">
            <button type="button" class="btn ${e.retry ? 'btn-secondary' : 'btn-primary'} btn-sm" data-draft-close${e.retry ? '' : ' data-draft-focus'}>Close</button>
            ${e.retry ? '<button type="button" class="btn btn-primary btn-sm" data-draft-retry data-draft-focus>Try again</button>' : ''}
          </div>
        </section>`;
    }

    function html() {
      const c = host.cur();
      if (!mine(c)) return startHtml(c);
      if (st.state === 'writing') return writingHtml(c);
      if (st.state === 'error') return errorHtml();
      return st.kind === 'dedication' ? ideasCardHtml(c) : textCardHtml(c);
    }

    /* ── Paint ──────────────────────────────── */

    /** The slot and the card's classes. Cheap when nothing changed (it runs on every key). */
    function paint(focus) {
      const e = host.els();
      const box = e && e.main.querySelector('[data-draft]');
      if (!box) return;
      const card = box.closest('.wr-card');
      const on = shows();
      const c = host.cur();
      const drafting = on && mine(c);
      if (card) {
        card.classList.toggle('has-draft', on && !drafting);
        card.classList.toggle('is-drafting', drafting);
      }
      if (!on) {
        if (!box.hidden) { box.hidden = true; box.innerHTML = ''; painted = ''; }
        return;
      }
      if (!drafting) readUsage();
      const next = html();
      if (box.hidden || next !== painted) {
        const had = box.contains(document.activeElement) ? (document.activeElement.hasAttribute('data-draft-start') ? '[data-draft-start]' : '') : '';
        box.hidden = false;
        box.innerHTML = next;
        painted = next;
        if (had && !focus) { const b = box.querySelector(had); if (b && !b.disabled) b.focus(); }
        const body = box.querySelector('[data-draft-text]');
        if (body) markBlanks(body);
        fade(body);
      }
      if (focus) {
        const t = box.querySelector(focus);
        if (t) t.focus();
      }
    }

    /** 85b: the fade over the last line, only while more text is below (gone at the end of the text). */
    function fade(body) {
      if (!body) return;
      const set = () => body.classList.toggle('is-more', body.scrollTop + body.clientHeight < body.scrollHeight - 2);
      body.addEventListener('scroll', set, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(set).observe(body);
      set();
    }

    /** The slot was drawn again (renderPartShell): bind it once. */
    function mount(box) {
      slot = box;
      painted = '';
      box.addEventListener('click', onClick);
      paint();
    }

    /* ── Errors (the same words as Improve) ──── */

    function errorOf(code, kind) {
      const line = {
        ai_unavailable: 'The AI service did not respond.',
        ai_bad_shape: 'The draft came back in the wrong form, so we didn’t show it.',   // N3: the reply had the wrong form
        ai_stopped: 'The AI service stopped.',
        ai_declined: 'The AI service declined this text.',
        network: 'We couldn’t reach NicheInk. Check your connection.',
        server_error: 'Something went wrong on our side.',
        unauthorized: 'Your session ended. Sign in again, then try again.',
        positioning_not_locked: 'Lock your Positioning in 03 first.',
        // The Preface may use what the author gave; the Dedication and Acknowledgments may use no name and no number at all (Part 6).
        ai_new_facts: kind === 'preface'
          ? 'The draft added facts that are not in your Brief, so we didn’t show it.'
          : 'The draft added a name, a number or something not in your Brief, so we didn’t show it.',
        part_not_empty: 'This part has text now, so no draft was written.',
        part_off: 'This part is off.',
        part_no_draft: 'A first draft is not available for this part.',
        not_found: 'We couldn’t find this book part. Your other writing is safe.',
        monthly_limit: kdpUi.aiMessage('monthly_limit')[1],
        rate_limited: kdpUi.aiMessage('rate_limited')[1]
      }[code] || 'The AI service did not respond.';
      // Refusals before the call and dropped replies are not counted (C3). A lost connection may have reached the server.
      const sub = code === 'network'
        ? 'Your text is safe. If the AI had already finished, this call may still count.'
        : 'Your text is safe. This attempt was not counted in your usage.';
      const retry = !['positioning_not_locked', 'unauthorized', 'monthly_limit', 'part_not_empty', 'part_off', 'part_no_draft', 'not_found'].includes(code);
      const warn = ['monthly_limit', 'rate_limited', 'positioning_not_locked', 'ai_new_facts', 'ai_bad_shape', 'part_not_empty', 'part_off', 'part_no_draft'].includes(code);
      return { code, line, sub, retry, kind: warn ? 'warning' : 'error' };
    }

    /** The reply has the shape of its kind (3 ideas, or a text). Anything else is ai_bad_shape (N3), as on the server. */
    function goodReply(kind, d) {
      if (!d || typeof d.suggestionId !== 'string' || !d.suggestionId) return false;
      if (kind === 'dedication') return Array.isArray(d.ideas) && d.ideas.length === 3 && d.ideas.every((x) => typeof x === 'string' && x.trim());
      return typeof d.text === 'string' && !!d.text.trim();
    }

    /* ── Actions ────────────────────────────── */

    async function start() {
      const c = host.cur();
      if (!kindOf(c) || !empty(c) || why() || (st && st.state !== 'error' && mine(c))) return;
      const id = c.id;
      const kind = c.kind;
      const my = ++seq;
      st = { partId: id, kind, state: 'writing' };
      host.render();
      paint('[data-draft-focus]');
      host.announce(KINDS[kind].writing);
      let res;
      try { res = await kdp.parts.draft((host.book() || {}).id, id); } catch (err) { res = { error: { code: 'network' } }; }
      if (my !== seq || !st || st.partId !== id) return;
      usage.state = 'idle';   // this call may have used some of the month: read it again next time
      const here = () => { const x = host.cur(); return !!x && x.id === id; };
      if (res.error || !goodReply(kind, res.data)) {
        const code = res.error ? res.error.code : 'ai_bad_shape';
        st = { partId: id, kind, state: 'error', error: errorOf(code, kind) };
        if (code === 'monthly_limit') usage = { state: 'ready', full: true, resets: kdpUsage.resetsText() };
        if (here()) { host.render(); paint('[data-draft-focus]'); host.announce(st.error.line); }
        return;
      }
      st = { partId: id, kind, state: 'card', data: res.data };
      if (here()) {
        host.render();
        paint('[data-draft-focus]');
        host.announce(kind === 'dedication' ? '3 ideas are ready. Pick one, or choose None of these.' : 'The first draft is ready. Read it, then choose Accept or Reject.');
      }
    }

    /** Reject / None of these / Close: nothing is saved, the button is back. */
    function close(say) {
      const c = host.cur();
      if (!mine(c) || st.state === 'writing' || st.state === 'applying') return;
      const err = st.state === 'error' ? st.error : null;
      st = null;
      // A refusal that means the part has text (or is gone) now: read it again.
      if (err && ['part_not_empty', 'part_off', 'not_found'].includes(err.code)) { host.reload(c.id); return; }
      host.render();
      paint('[data-draft-start]');
      if (!slot || !slot.querySelector('[data-draft-start]:not(:disabled)')) { const ed = host.editor(); if (ed) ed.focus(); }
      if (say) host.announce(say);
    }

    async function accept(pick) {
      const c = host.cur();
      if (!mine(c) || st.state !== 'card') return;
      const id = c.id;
      st.state = 'applying';
      st.pick = pick || null;
      st.acceptErr = '';
      paint();
      let res;
      try { res = await kdp.parts.applyDraft(st.data.suggestionId, pick || null); } catch (err) { res = { error: err }; }
      if (!st || st.partId !== id) return;
      if (res.error) {
        const m = String((res.error && res.error.message) || '');
        if (ACCEPT_WORDS[m]) {
          st = null;
          host.refused(id, ACCEPT_WORDS[m], m);
          return;
        }
        st.state = 'card';
        st.acceptErr = `We couldn’t add the ${st.kind === 'dedication' ? 'line' : 'draft'}. Your text is safe. Check your connection, then try again.`;
        paint(st.kind === 'dedication' ? `[data-draft-pick="${pick}"]` : '[data-draft-accept]');
        host.announce(st.acceptErr);
        return;
      }
      st = null;
      await host.applied(id, res.data);
    }

    function onClick(e) {
      const t = e.target.closest('button');
      if (!t || !slot || !slot.contains(t) || t.disabled) {
        // A click on the empty space under the button goes to the editor (the editor is short while the button shows).
        const c = host.cur();
        if (e.target === slot && c && !c.busy) { const ed = host.editor(); if (ed && ed.isContentEditable) ed.focus(); }
        return;
      }
      if (t.hasAttribute('data-draft-start')) start();
      // Try again: the card goes first, so a start that is refused now (the positioning was unlocked) shows the gray button.
      else if (t.hasAttribute('data-draft-retry')) { st = null; host.render(); paint('[data-draft-start]'); start(); }
      else if (t.hasAttribute('data-draft-close')) close();
      else if (t.hasAttribute('data-draft-reject')) close(st && st.kind === 'dedication' ? 'Nothing was saved. You can ask for 3 new ideas.' : 'The draft was not added. Nothing was saved.');
      else if (t.hasAttribute('data-draft-accept')) accept(null);
      else if (t.dataset.draftPick) accept(Number(t.dataset.draftPick));
    }

    return {
      mount,
      paint: () => paint(),
      open,
      /** Typing: the button goes at once, and comes back when the part is empty again. */
      onInput: () => paint(),
      reset: () => { st = null; seq++; }
    };
  }

  window.kdpWritePartDraft = { create, KINDS, COST, ACCEPT_WORDS };
})();
