/* ═══════════════════════════════════════════════════
   NicheInk · 11 Publish: the Finish dialogs (design 98b; v3 stage 2 Part 7)
   /js/publish-finish.js   (used by js/book-publish.js; load it before)

   Two modal dialogs, one at a time:
   - "Finish this book?": Cancel, Finish book. While it works the buttons
     wait and nothing closes it. A call that failed shows its error here,
     and Finish book reads "Try again".
   - "This book can’t be finished yet": one line per reason, each with its
     Open link, and Close.
   The dialog knows nothing about the book: 11 gives it what to show and do.

   kdpPublishFinish
     open(host)  asks, or shows host.refusal() when that has reasons. host:
       refusal()       → [{ text, link }] of 11's last read
       linkHtml(l, by) → the Open link of a reason. by: the id of its words
       go(step)        opens another step (the dialog is closed first)
       finish()        → { done } | { refused: [reasons] } | { error: words } | { gone }
       ended(how)      closed: 'closed', 'done' or 'gone'. 11 sets the focus
     busy()      true while Finish is on its way
     close()     takes the dialog away without ended() (11 is left)

   Only the error line is an alert; the dialog itself is no live region.
═══════════════════════════════════════════════════ */

(function () {
  const { esc, ICON } = kdpUi;
  const ASK = 'It moves to Completed in Books. Every step stays open, so you can still make changes and export again.';
  const FIX = 'Finish book uses the same rule as Mark book as completed in 06. Fix these, then try again:';

  let d = null, host = null, busy = false;

  function close() {
    const was = d;
    d = null;
    busy = false;
    if (was) { was.close(); was.remove(); }
  }

  function end(how) {
    close();
    host.ended(how);
  }

  /** Draws one dialog, opens it and puts the focus on one of its buttons. A new one each time, so its name is read. */
  function show(name, title, text, body, foot, focus) {
    close();
    d = document.createElement('dialog');
    d.className = 'dialog pub-dialog';
    d.dataset.pubDialog = name;
    d.setAttribute('aria-labelledby', 'pub-dlg-title');
    d.setAttribute('aria-describedby', 'pub-dlg-text');
    d.innerHTML = `<div class="dialog-inner">
        <h2 id="pub-dlg-title">${title}</h2>
        <p id="pub-dlg-text" class="pub-dlg-text">${text}</p>
        ${body}
        <div class="dialog-foot">${foot}</div></div>`;
    d.addEventListener('click', onClick);
    d.addEventListener('keydown', onKey);
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (!busy) end('closed'); });
    document.body.append(d);
    d.showModal();
    d.querySelector(focus).focus();
  }

  const ask = () => show('finish', 'Finish this book?', ASK,
    `<p class="pub-dlg-error" data-fin-error role="alert" hidden></p>`,
    `<button type="button" class="btn btn-secondary" data-fin-cancel>Cancel</button>
      <button type="button" class="btn btn-primary" data-fin-go>Finish book</button>`, '[data-fin-cancel]');

  const refuse = (list) => show('refuse', 'This book can’t be finished yet', FIX,
    `<ul class="pub-dlg-list">${list.map((r, i) => `<li><span class="pub-dlg-icon">${ICON.warn(16)}</span><p id="pub-dlg-r${i}">${esc(r.text)}</p>${host.linkHtml(r.link, `pub-dlg-r${i}`)}</li>`).join('')}</ul>`,
    '<button type="button" class="btn btn-secondary" data-fin-close>Close</button>', '[data-fin-close]');

  /** The buttons wait, and keep the focus: aria-disabled, not disabled. */
  function wait(on, word) {
    busy = on;
    const go = d.querySelector('[data-fin-go]');
    for (const b of [go, d.querySelector('[data-fin-cancel]')]) if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    go.textContent = word;
  }

  async function finish() {
    if (busy) return;
    const mine = d, error = d.querySelector('[data-fin-error]');
    error.hidden = true;
    error.textContent = '';
    wait(true, 'Finishing…');
    const res = await host.finish();
    if (d !== mine) return;   // 11 was left
    if (res.done || res.gone) { end(res.done ? 'done' : 'gone'); return; }
    if (res.refused) { refuse(res.refused); return; }
    wait(false, 'Try again');
    error.innerHTML = `${ICON.warn(16)}<span>${esc(res.error)}</span>`;
    error.hidden = false;
  }

  function onClick(e) {
    const t = e.target.closest('a, button');
    if (!t) {   // beside the dialog. The second click of a double click on "Finish book" lands here too: it is not one
      if (e.target === d && !busy && e.detail < 2) end('closed');
      return;
    }
    if (t.matches('[data-fin-go]')) { finish(); return; }
    if (t.matches('[data-fin-cancel], [data-fin-close]')) { if (!busy) end('closed'); return; }
    if (t.dataset.go && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
      e.preventDefault();
      close();
      host.go(Number(t.dataset.go));
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();   // a second Escape would close it without asking (no "cancel" event), also while it works
      if (!busy) end('closed');
      return;
    }
    if (e.key !== 'Tab') return;
    const all = [...d.querySelectorAll('a, button')], first = all[0], last = all.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  window.kdpPublishFinish = {
    open(h) {
      if (d) return;
      host = h;
      const list = host.refusal();
      if (list.length) refuse(list); else ask();
    },
    busy: () => busy,
    close
  };
})();
