/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: Draft A+ words, the button and its card (design 99; 99d cards 10 to 12; v3 stage 3, Part 8)
   /js/aplus/draft-card.js   (browser; load after js/aplus/draft.js; used by js/book-aplus.js)

   One press is one call, kdp.generate({ stage: 'aplus_words', bookId }), as 10 Metadata calls its stages: the server
   reads the book itself and saves nothing. Before it: the question of 99d card 10 when a story picture was changed.
   - Drafting: the pictures stay as they are. Stop leaves the answer unread (the server may still count the call).
   - The result: one picture at a time, every text can be changed. "Verify: no source" and the new angles stand under
     it. Use these: the question again when a picture changed since the first one, a 'draft' snapshot, then the page.
     If the snapshot fails, nothing is placed. The answer is kept while the writer looks at another step.
   - Every error has its own words and its next step (js/aplus/draft.js problem); the page is never touched.

   kdpAplus.draftCard.make(o) → { footHtml, boxHtml, paint, click, input, sure, left, replaced, debug }
     o: { bookId, host() (null while the page is closed), ready(), modules(), facts(), versions(), nameOf(module), href(step),
          ask(name, { title, text, hint, yes }), snapshot(modules) → true when kept, place(modules, picture ids, focus),
          say(text), notFound() }
     footHtml()  the words and the button in the intro card; boxHtml()  the card under it ('' when there is none)
     click(t), input(t) → true when it was theirs; sure(name)  the question was answered with yes
     left()  the page closes; replaced()  the page is another version now
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const { esc, ICON } = root.kdpUi;
  const A = (root.kdpAplus = root.kdpAplus || {});
  const D = () => A.draft;

  const COST = '1 AI call, about $0.02, counted in Settings.';   // owner, Dec 22
  const WHAT = 'Draft A+ words writes the short lines on the pictures, the alt text, and a prompt for each picture that you can use in an outside AI tool. From your Brief and 03 Positioning.';
  const WRITING = 'Writing short lines, alt text and picture prompts…';
  const OFF = { offline: 'You’re offline. The button works again when you are back online.', none: 'This page has no picture made from your book, so there is nothing to write for.' };
  const KEEP_FAILED = 'We couldn’t keep a copy in Earlier versions, so nothing was changed. Check your connection, then try again.';
  const OFFLINE_ACT = 'You’re offline. Try again when you are back online.';
  const STOPPED = 'Stopped. Nothing was changed. The call can still count in Settings.';
  const UNDO = 'press Restore next to “before Draft A+ words” in Earlier versions.';
  const DOT = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16h.01"/></svg>';
  const TAG = '<span class="ap-ai-tag">AI</span>';
  const two = (i) => String(i + 1).padStart(2, '0');
  const chars = (s) => [...String(s || '')].length;
  const offline = () => navigator.onLine === false;
  const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

  function make(o) {
    // state: idle, working, error, result, done. out: the answer, as the writer changed it. lock: a press is being answered.
    const s = { state: 'idle', out: null, at: 0, code: '', missing: '', err: '', note: '', seq: 0, lock: false, typed: new Set(), did: null };
    const okd = new Map();      // picture id → its content when the writer said "replace it"
    const placed = new Map();   // picture id → its content as this visit's draft made it

    const label = (t) => `${two(t.index)} ${o.nameOf(t.module)}`;
    const targets = () => D().targets(o.modules());
    const offReason = () => (offline() ? 'offline' : !targets().length ? 'none' : '');
    const isOff = () => !o.ready() || s.lock || s.state === 'working' || !!offReason();

    /* ── Drawing ── */

    function footHtml() {
      const why = OFF[offReason()] || s.note;
      return `<div class="ap-draft-foot" data-ap-draft-foot><div class="ap-draft-words"><p class="hint" id="ap-draft-hint">${WHAT} ${COST}</p>
        ${why ? `<p class="hint" id="ap-draft-why" data-ap-draft-why>${why}</p>` : ''}</div>
        <button type="button" class="btn btn-secondary" data-ap-draft aria-describedby="ap-draft-hint${why ? ' ap-draft-why' : ''}"${isOff() ? ' aria-disabled="true"' : ''}${s.state === 'working' ? ' aria-busy="true"' : ''}>${ICON.sparkle} Draft A+ words ${TAG}</button></div>`;
    }

    function workingHtml() {
      return `<section class="ap-card" data-ap-drafting aria-label="Draft A+ words"><p class="ap-reading"><span class="spinner" aria-hidden="true"></span><span>${WRITING}</span></p>
        <p class="hint">From your Brief and 03 Positioning. Your pictures stay as they are until you press Use these.</p>
        <div class="ap-row"><button type="button" class="btn btn-secondary" data-ap-draft-stop>Stop</button></div></section>`;
    }

    function errorHtml() {
      const p = D().problem(s.code, s.missing);
      const go = p.go ? `<a class="btn btn-secondary" href="${o.href(p.go[0])}" data-go="${p.go[0]}">${p.go[1]}</a>` : '';
      const act = go || (p.signIn ? '<a class="btn btn-secondary" href="../login.html">Sign in</a>' : p.retry ? '<button type="button" class="btn btn-secondary" data-ap-draft-again>Try again</button>' : '');
      return `<div class="ap-ban" data-level="${p.level}" data-ap-draft-error="${esc(s.code)}" role="alert"><span class="ap-ban-icon">${p.level === 'warn' ? ICON.warn(20) : DOT}</span>
        <div class="ap-ban-body"><p class="ap-ban-title">${p.title}</p><p class="ap-ban-text">${p.text}</p>${act}</div></div>`;
    }

    /** 99d card 11, right: the texts with a number with no source that still stand, and the ideas the book does not have. */
    function notesHtml(seenOf, fix) {
      const rows = targets().flatMap((t) => D().verify(s.out.roles[t.role], seenOf(t)).map((x) => `<p class="ap-ban-text"><b>${label(t)}:</b> “${esc(x)}” has no source in 02 Research. ${fix}</p>`));
      const verify = rows.length ? `<div class="ap-ban" data-level="warn" data-ap-draft-verify><span class="ap-ban-icon">${ICON.warn(20)}</span><div class="ap-ban-body"><p class="ap-ban-title">Verify: no source</p>${rows.join('')}</div></div>` : '';
      const angles = s.out.angles.length ? `<div class="ap-angles" data-ap-draft-angles><h3 class="ap-lb">New angles</h3>
        <p class="hint">Ideas in these words that are not in your Brief or 03 Positioning. Keep them only if your book covers them.</p>
        <ul>${s.out.angles.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><a class="btn btn-secondary" href="${o.href(3)}" data-go="3">Open 03 Positioning</a></div>` : '';
      return `<div class="ap-draft-notes" data-ap-draft-notes>${verify}${angles}</div>`;
    }
    const inFields = (t) => (path) => D().get(s.out.roles[t.role], path);
    const onPicture = (t) => { const all = t.pic.layers.filter((l) => l.type === 'text' && !l.hidden).map((l) => l.text).join('\n'); return () => all; };

    function resultHtml() {
      const all = targets();
      s.at = Math.min(s.at, Math.max(0, all.length - 1));
      const t = all[s.at], w = t && s.out.roles[t.role], off = s.lock ? ' aria-disabled="true"' : '';
      const field = (f) => `<div class="ap-field"><label class="ap-lb" for="ap-dw-${f.path}">${esc(f.label)} <span class="hint" data-ap-dw-n>${chars(f.value)} / ${f.cap}</span></label>
        <textarea class="ap-f" id="ap-dw-${f.path}" rows="${f.rows}" maxlength="${f.cap}" data-ap-dw="${f.path}">${esc(f.value)}</textarea></div>`;
      const body = !t ? `<p class="hint">${OFF.none}</p>` : D().empty(w) ? '<p class="hint" data-ap-draft-left>The answer has no words for this picture. It stays as it is.</p>'
        : `<div class="ap-draft-fields">${D().fields(t.role, w, o.facts().chapters).map(field).join('')}</div>
          <p class="hint">An empty field uses your book’s own words or is left out. An empty alt text or prompt keeps the one on the page.</p>`;
      const next = all[s.at + 1];
      return `<section class="ap-card" data-ap-draft-result aria-labelledby="ap-draft-h"><h2 id="ap-draft-h" class="ap-draft-title" tabindex="-1">Your new words</h2>
        <p class="hint">Nothing changes until you press Use these. The page you have now is kept first: to undo the draft, ${UNDO}</p>
        ${t ? `<h3 class="ap-draft-role" id="ap-draft-role" tabindex="-1">${label(t)}</h3>` : ''}${body}
        ${all.length > 1 ? `<div class="ap-draft-pager"><p class="hint">Showing ${s.at + 1} of ${all.length}${next ? ` · next: ${label(next)}` : ''}</p>
          <div class="ap-row"><button type="button" class="btn btn-secondary" data-ap-draft-page="-1"${s.at ? '' : ' aria-disabled="true"'}>Previous</button>
          <button type="button" class="btn btn-secondary" data-ap-draft-page="1"${next ? '' : ' aria-disabled="true"'}>Next</button></div></div>` : ''}
        ${notesHtml(inFields, 'Check it or remove it before you use it.')}
        <p class="ap-dlg-error" data-ap-draft-err role="alert"${s.err ? '' : ' hidden'}>${s.err ? `${ICON.warn(16)}<span>${s.err}</span>` : ''}</p>
        <div class="ap-row"><button type="button" class="btn btn-primary" data-ap-draft-use${off || (t ? '' : ' aria-disabled="true"')}>Use these</button>
          <button type="button" class="btn btn-secondary" data-ap-draft-again${off || (offReason() ? ' aria-disabled="true"' : '')}>Try again</button>
          <button type="button" class="btn btn-secondary" data-ap-draft-cancel${off}>Cancel</button></div>
        <p class="hint">Try again replaces the words in this card. It is 1 more AI call, about $0.02, counted in Settings.</p></section>`;
    }

    function doneHtml() {
      const { n, kept, cut } = s.did;
      const say = (rows, words) => (rows.length ? `<p class="hint">${words}</p>` : '');
      return `<section class="ap-card" data-ap-draft-done aria-labelledby="ap-draft-h"><h2 id="ap-draft-h" class="ap-draft-title ap-draft-ok" tabindex="-1">${ICON.check(16)}<span>New words on ${n === 1 ? '1 picture' : `${n} pictures`}</span></h2>
        <p class="ap-draft-text">Check each picture, its alt text and its prompt. To undo the draft, ${UNDO}</p>
        ${say(kept, `The answer had no words for ${list(kept)}, so ${kept.length === 1 ? 'that picture stays as it was' : 'those pictures stay as they were'}.`)}
        ${say(cut, `Some words were too long for ${list(cut)} and end with “…”. Press Edit picture to shorten them.`)}
        ${notesHtml(onPicture, 'Check it, or press Edit picture and remove it.')}
        <div class="ap-row"><button type="button" class="btn btn-secondary" data-ap-draft-close>Close</button></div></section>`;
    }

    function boxHtml() {
      const body = s.state === 'working' ? workingHtml() : s.state === 'result' ? resultHtml() : s.state === 'done' ? doneHtml()
        : s.state === 'error' ? errorHtml() + (s.out ? resultHtml() : '') : '';
      return `<div class="ap-draft" data-ap-draft-box${body ? '' : ' hidden'}>${body}</div>`;
    }

    /** Draws the button and the card again. The focus goes to `focus`; else a control that had it keeps it, or the button gets it. */
    function paint(focus) {
      const h = o.host();
      if (!h || !o.ready()) return;
      const foot = h.querySelector('[data-ap-draft-foot]'), box = h.querySelector('[data-ap-draft-box]');
      if (!foot || !box) return;
      const f = document.activeElement, mine = foot.contains(f) || box.contains(f);
      const attr = mine && [...f.attributes].find((a) => a.name.startsWith('data-ap-d')), caret = mine && f.matches('textarea') ? [f.selectionStart, f.selectionEnd] : null;
      foot.outerHTML = footHtml();
      box.outerHTML = boxHtml();
      const same = attr && h.querySelector(attr.value ? `[${attr.name}="${CSS.escape(attr.value)}"]` : `[${attr.name}]`);
      const to = focus ? h.querySelector(focus) : mine ? same || h.querySelector('[data-ap-draft]') : null;
      if (to) to.focus({ preventScroll: !focus });
      if (to && to === same && caret) to.setSelectionRange(...caret);
    }

    function fail(words) {
      s.err = words;
      paint();
    }

    /* ── The press ── */

    /** The changed pictures the writer has not said yes to yet. The real measure first: the pictures are compared as laid out. */
    async function askFor() {
      try { await A.export.ready(null, o.facts().cover); } catch (e) { /* compared with the fonts that loaded */ }
      const drafts = o.versions().some((v) => v.reason === 'draft') || o.versions().length >= 10;   // the 10 kept ones may have lost it
      const t = D().touched(o.modules(), o.facts(), { placed, drafts });
      const open = (x) => okd.get(x.pic.id) !== D().content(x.pic);
      return { edited: t.edited.filter(open), unsure: t.unsure.filter(open) };
    }

    /** 99d card 10. use: the words are here already, no new call. */
    function question(t, use) {
      const n = targets().length, e = t.edited, u = t.unsure;
      const lines = [e.length ? `You edited ${e.length === 1 ? '1 picture' : `${e.length} pictures`}: ${list(e.map(label))}.` : '',
        u.length ? `${list(u.map(label))} ${u.length === 1 ? 'has' : 'have'} words from an earlier draft or from before your book changed. If you edited ${u.length === 1 ? 'it' : 'them'}, those edits are replaced too.` : ''].filter(Boolean).join(' ');
      o.ask(use ? 'draft-use' : 'draft', {
        title: 'Replace your edited words?',
        text: `${lines} ${use ? 'Use these puts the new words on' : 'Draft A+ words writes new ones for'} ${n === 1 ? 'the 1 story picture' : `all ${n}`} and lays them out again. Your pictures are kept in Earlier versions.`,
        hint: use ? '' : COST, yes: use ? 'Use these' : 'Draft A+ words'
      });
    }

    /** One press at a time: `fn` runs with the buttons off. */
    async function hold(fn) {
      if (s.lock) return;
      s.lock = true;
      paint();
      try { await fn(); } finally { s.lock = false; paint(); }
    }

    async function press() {
      if (isOff()) { o.say(s.state === 'working' ? WRITING : OFF[offReason()] || ''); return; }
      s.note = '';
      let t = null;
      await hold(async () => { t = await askFor(); });
      if (!o.host() || !o.ready() || !t || isOff()) return;
      if (t.edited.length || t.unsure.length) question(t, false); else run();
    }

    async function run() {
      if (isOff()) return;
      const seq = ++s.seq;
      Object.assign(s, { state: 'working', err: '', note: '', code: '', missing: '' });
      paint();
      if (o.host() && !o.host().contains(document.activeElement)) paint('[data-ap-draft-stop]');
      o.say(WRITING);
      let res;
      try { res = await root.kdp.generate({ stage: 'aplus_words', bookId: o.bookId }); } catch (e) { res = { error: { code: 'network' } }; }
      if (seq !== s.seq) return;   // stopped, or another book
      if (res.error && res.error.code === 'not_found') { s.state = 'idle'; if (o.host()) o.notFound(); return; }
      const out = res.error ? null : D().read(res.data);
      if (out) {
        Object.assign(s, { state: 'result', out, at: 0 });
        s.typed.clear();
      } else {
        const code = res.error ? res.error.code : 'unreadable';
        Object.assign(s, { state: 'error', code: code === 'network' && offline() ? 'offline' : code, missing: (res.error && res.error.missing) || '' });
      }
      const h = o.host();
      if (!h) return;   // the card is there when the writer comes back
      // Someone typing in a field keeps the focus there.
      const f = document.activeElement, move = !f || f === document.body || !!f.closest('[data-ap-draft-foot], [data-ap-draft-box]');
      if (out) { paint(move ? '#ap-draft-h' : null); o.say('Your new words are ready. Check them, then press Use these.'); return; }
      paint();
      o.say('');   // the error box is an alert: it says itself
      const box = h.querySelector('[data-ap-draft-error]');
      if (box && move) box.scrollIntoView({ block: 'nearest' });
    }

    function stop() {
      s.seq++;
      s.state = s.out ? 'result' : 'idle';
      s.note = STOPPED;
      paint('[data-ap-draft]');
      o.say(STOPPED);
    }

    /* ── Use these ── */

    async function use() {
      if (s.lock || s.state === 'working' || !s.out) return;
      if (offline()) { fail(OFFLINE_ACT); return; }
      s.err = '';
      let ask = null, put = null;
      const h = o.host();
      await hold(async () => {
        // A picture changed while the copy was made: ask and copy again, so nothing typed is lost.
        for (;;) {
          const t = await askFor();
          if (t.edited.length || t.unsure.length) { ask = t; return; }
          const mods = o.modules(), sent = JSON.stringify(mods);
          const kept = await o.snapshot(mods);
          if (o.host() !== h || !o.ready()) return;
          if (!kept) { s.err = KEEP_FAILED; return; }
          if (JSON.stringify(o.modules()) !== sent) continue;
          put = D().place(o.modules(), s.out.roles, o.facts());
          return;
        }
      });
      if (o.host() !== h || !o.ready()) return;
      if (ask) { question(ask, true); return; }
      if (!put) return;
      if (!put.done.length) { fail('None of these words can go on your pictures. Nothing was changed.'); return; }
      const byId = new Map(put.modules.map((m) => [m.id, m]));
      for (const t of put.done) {
        if (s.typed.has(t.role)) placed.delete(t.pic.id); else placed.set(t.pic.id, D().content(byId.get(t.id).pics[0]));
      }
      okd.clear();
      s.did = { n: put.done.length, kept: put.kept.map(label), cut: [...new Set(put.notes.map((x) => x.index))].map((i) => label(targets().find((t) => t.index === i))) };
      s.state = 'done';
      o.place(put.modules, put.done.map((t) => t.pic.id), '#ap-draft-h');
      o.say(`New words on ${put.done.length === 1 ? '1 picture' : `${put.done.length} pictures`}. To undo the draft, ${UNDO}`);
    }

    function drop(words) {
      Object.assign(s, { state: 'idle', out: null, err: '', did: null });
      s.typed.clear();
      okd.clear();
      paint('[data-ap-draft]');
      if (words) o.say(words);
    }

    function click(t) {
      if (t.matches('[data-ap-draft], [data-ap-draft-again]')) press();
      else if (t.matches('[data-ap-draft-stop]')) stop();
      else if (t.matches('[data-ap-draft-use]')) use();
      else if (t.matches('[data-ap-draft-cancel]')) drop('The new words are gone. Nothing was changed.');
      else if (t.matches('[data-ap-draft-close]')) drop('');
      else if (t.matches('[data-ap-draft-page]')) { s.at += Number(t.dataset.apDraftPage); paint('#ap-draft-role'); }
      else return false;
      return true;
    }

    function input(t) {
      if (!t.matches('[data-ap-dw]')) return false;
      const w = targets()[s.at];
      if (!w || !s.out) return true;
      D().set(s.out.roles[w.role], t.dataset.apDw, t.value);
      s.typed.add(w.role);
      const h = o.host();
      t.closest('.ap-field').querySelector('[data-ap-dw-n]').textContent = `${chars(t.value)} / ${t.maxLength}`;
      h.querySelector('[data-ap-draft-notes]').outerHTML = notesHtml(inFields, 'Check it or remove it before you use it.');
      return true;
    }

    return {
      footHtml, boxHtml, paint, click, input,
      sure(name) {
        for (const t of targets()) okd.set(t.pic.id, D().content(t.pic));
        if (name === 'draft-use') use(); else run();
      },
      /** The page closes. The answer (paid for) and a running call stay for the next visit; an old error does not. */
      left() {
        if (s.state === 'done') Object.assign(s, { state: 'idle', out: null, did: null });
        if (s.state === 'error') s.state = s.out ? 'result' : 'idle';
        s.err = s.note = '';
      },
      replaced() { if (s.state === 'done') Object.assign(s, { state: 'idle', out: null, did: null }); },
      debug: () => ({ state: s.state, at: s.at, code: s.code, lock: s.lock, out: s.out })
    };
  }

  A.draftCard = { make, COST };
})(window);
