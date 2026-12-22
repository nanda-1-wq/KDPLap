/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: the card "Download" (design 99; 99c offline; 99d card 9; v3 stage 3, Part 10)
   /js/aplus/download-card.js   (browser; load after js/aplus/download.js and rules-card.js; used by js/book-aplus.js)

   One button makes the zip in the browser (js/aplus/download.js). It is off while a red rule is open, with links to
   those rules, and while the browser is offline. Before the work the page is saved, because the zip is made from the
   saved page. While it works: a line per file and Stop. Then: ready, could not be made, or the book changed.
   What it says about the last zip goes as soon as the page changes. It writes nothing.

   kdpAplus.downloadCard.make(o) → { html(j), click(t), why() (the words of why it is off, or ''), left(), debug() }
     o: { bookId, host() (null while the page is closed), page() → { modules, marks, rev }, data(), facts(), judge(),
          save() → 'saved' | 'asked' (which version to keep) | 'failed', take(data) → true when the page shows it now,
          go(finding), edit(picture key), rules() (the focus goes to the rules card), nameOf(module), paint(selector), say(text) }
     html(j)    the card. j: what js/book-aplus.js judge() returns
     click(t)   → true when it was the card's; left()  the page closes: a zip being made ends
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const { esc, ICON } = root.kdpUi;
  const A = (root.kdpAplus = root.kdpAplus || {});
  const D = () => A.download;

  const OFFLINE = 'You’re offline. Download waits until you are back online.';
  const KIND = 'PNG, or JPG when the PNG would be 2 MB or more. RGB, under 2 MB each. The text file has every alt text, headline and body text, in module order.';
  const MAKING = 'One file at a time. Nothing is uploaded. Stop keeps nothing.';
  const NO_ZIP = 'No zip was saved.';   // 99d card 9
  const CHANGED = 'Your book changed while we worked';
  const EDITED = 'You changed the page while we worked, so we stopped. Try again for files that match.';
  const NOT_SAVED = { title: 'Your page is not saved yet', text: 'The zip is made from the saved page. Press Retry next to “Not saved”, then try again.', picture: null };
  const LINKS = 3;
  const svg = (body, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const DOWN = svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'), CIRCLE = svg('<circle cx="12" cy="12" r="8"/>');
  const offline = () => navigator.onLine === false;
  const START = '[data-ap-dl-start]', TITLE = '[data-ap-dl-title]', BOX = '[data-ap-dl-box] .btn';

  function make(o) {
    // null, { phase: 'run', i, files } | { phase: 'done', name, n } | { phase: 'failed', title, text, picture } |
    // { phase: 'changed', text, data }. The last three are true for the page they were made from: `of`.
    let s = null, job = null, starting = false;
    let links = new Map();
    const print = () => { const { modules, marks } = o.page(); return JSON.stringify([modules, marks]); };
    const now = () => (s && s.phase !== 'run' && s.of !== print() ? (s = null) : s);
    const end = (x) => { s = Object.assign(x, { of: print() }); };

    /* ── Drawing ── */

    /** Why the button is off, in words for the status line, or ''. */
    const why = (j) => (!j.verdict.card.text ? 'Add a module first.' : !j.verdict.canDownload ? fixWords(j) : offline() ? OFFLINE : '');
    const fixWords = (j) => `Fix ${j.verdict.rules} ${j.verdict.rules === 1 ? 'rule' : 'rules'} first.`;

    function waitHtml(j) {
      links = new Map();
      if (!j.verdict.card.text) return '<p class="hint" id="ap-dl-wait">Add a module first.</p>';
      if (j.verdict.canDownload) return offline() ? `<p class="ap-dl-wait" data-level="warn" id="ap-dl-wait">${ICON.warn(16)}<span>${OFFLINE}</span></p>` : '';
      const one = [...new Map(j.red.slice().reverse().map((f) => [f.rule, f])).values()].reverse();   // the first place of each rule
      const title = new Map(root.kdpAplusRules.RULES.map((r) => [r.code, r.title]));
      const rows = one.slice(0, LINKS).map((f) => {
        links.set(f.key, f);
        return `<li><button type="button" class="link-btn" data-ap-dl-go="${esc(f.key)}">${esc(title.get(f.rule))}<span class="sr-only">: go to ${esc(A.rulesCard.placeOf(f, o.page().modules, o.nameOf))}</span></button></li>`;
      });
      if (one.length > LINKS) rows.push(`<li><button type="button" class="link-btn" data-ap-dl-all>See all ${one.length}</button></li>`);
      return `<p class="ap-dl-wait" data-level="error" id="ap-dl-wait">${ICON.x(16)}<span>${fixWords(j)}</span></p><ul class="ap-dl-links">${rows.join('')}</ul>`;
    }

    function runHtml() {
      const { i, files } = s, n = files.length;
      const row = (f, k) => {
        const [level, icon, word] = k < i ? ['ok', ICON.check(16), 'Done'] : k === i ? ['now', '<span class="spinner"></span>', 'Making…'] : ['none', CIRCLE, 'Waiting'];
        return `<li class="pub-step" data-level="${level}"><span class="pub-file-icon" aria-hidden="true">${icon}</span><span class="pub-step-name">${esc(f.name)}</span><span class="pub-step-word">${word}</span></li>`;
      };
      return `<p class="pub-making">Making your files · ${i + 1} of ${n}</p>
        <div class="pub-bar" aria-hidden="true"><span style="width: ${Math.round((i + 1) / n * 100)}%"></span></div>
        <ol class="pub-steps ap-dl-steps">${files.map(row).join('')}</ol>
        <div class="ap-row"><button type="button" class="btn btn-secondary" data-ap-dl-stop>Stop</button></div><p class="hint">${MAKING}</p>`;
    }

    function boxHtml(j) {
      const bad = s.phase === 'failed', again = !why(j);
      return `<div class="ap-ban" data-level="${bad ? 'error' : 'warn'}" data-ap-dl-box="${s.phase}"><span class="ap-ban-icon">${ICON.warn(20)}</span>
        <div class="ap-ban-body"><p class="ap-ban-title">${esc(bad ? s.title : CHANGED)}</p><p class="ap-ban-text">${esc(s.text)}${bad ? ` ${NO_ZIP}` : ''}</p>
        <div class="ap-row">${again ? `<button type="button" class="btn ${bad ? 'btn-secondary' : 'btn-primary'}" data-ap-dl-start>Try again</button>` : ''}
          ${bad && s.picture ? `<button type="button" class="btn btn-secondary" data-ap-dl-edit>Edit ${esc(s.picture.name.replace(/^P/, 'p'))}</button>` : ''}
          <button type="button" class="btn btn-secondary" data-ap-dl-close>Close</button></div></div></div>${again ? '' : waitHtml(j)}`;
    }

    function html(j) {
      const at = now(), phase = at && at.phase;
      let body;
      if (phase === 'run') body = runHtml();
      else {
        const off = !!why(j), { modules } = o.page();
        const button = `<button type="button" class="btn btn-primary pub-wide" data-ap-dl-start${off ? ' aria-disabled="true" aria-describedby="ap-dl-wait"' : ''}>${DOWN} Download pictures and text (.zip)</button>${waitHtml(j)}`;
        const done = phase === 'done' ? `<p class="ap-dl-done" data-ap-dl-done>${ICON.check(16)}<span>The zip is ready, with ${at.n} files. Look in your downloads for <b>${esc(at.name)}</b>.</span></p>` : '';
        const files = modules.length ? `<ul class="ap-dl-files" aria-label="Files in the zip">${D().plan(modules, '').files.map((f) => `<li>${esc(f.name)}</li>`).join('')}</ul><p class="hint">${KIND}</p>` : '';
        body = `${phase === 'failed' || phase === 'changed' ? boxHtml(j) : button}${done}${files}`;
      }
      return `<section class="ap-card" data-ap-dl="${phase || ''}" aria-labelledby="ap-h-dl"><h2 id="ap-h-dl" class="ap-label" tabindex="-1" data-ap-dl-title>Download</h2>${body}</section>`;
    }

    /* ── The work ── */

    const mine = () => { const h = o.host(), c = h && h.querySelector('[data-ap-dl]'), a = document.activeElement; return !!c && (c.contains(a) || a === document.body); };
    const paint = (to) => o.paint(to && mine() ? to : null);

    async function start() {
      if (job || starting) return;
      const at = now();
      if (at && at.data) o.take(at.data);   // the newest read, when the page could not take it at once
      let off = why(o.judge());
      if (off) { s = null; paint(START); o.say(off); return; }
      starting = true;
      let saved;
      try { saved = await o.save(); } finally { starting = false; }
      if (!o.host() || saved === 'asked') return;
      if (saved === 'failed') { off = offline() ? OFFLINE : ''; if (off) { paint(START); o.say(off); } else failed(NOT_SAVED); return; }
      off = why(o.judge());
      if (off) { s = null; paint(START); o.say(off); return; }

      const data = Object.assign({}, o.data(), { aplus: o.page() }), was = print();
      const files = D().plan(data.aplus.modules, data.book.title).files;
      const run = s = { phase: 'run', i: 0, files };
      paint(TITLE);   // not Stop: the same Enter could press it
      const me = job = D().start({ bookId: o.bookId, data, facts: o.facts(), still: () => (print() === was ? null : EDITED),
        onFile(i) { if (s !== run) return; run.i = i; o.paint(null); o.say(`Making your files. ${i + 1} of ${files.length}: ${files[i].name}.`); } });
      let res = null, err = null;
      try { res = await me.done; } catch (e) { err = e || {}; }
      if (job !== me) return;   // Stop, or the page was left
      job = null;
      if (res) {
        root.kdpUi.download(res.bytes, res.name, 'application/zip');
        end({ phase: 'done', name: res.name, n: res.files.length });
        paint(START);
        o.say(`The zip is ready, with ${res.files.length} files.`);
      } else if (err.changed) {
        const at2 = mine(), took = err.data && o.take(err.data);
        end({ phase: 'changed', text: err.changed, data: took ? null : err.data });
        o.paint(at2 ? BOX : null);
        o.say(`${CHANGED}. ${err.changed}`);
      } else failed(err.title ? err : D().wordsFor(err, null, null, null));
    }

    function failed(e) {
      end({ phase: 'failed', title: e.title, text: e.text, picture: e.picture });
      paint(BOX);
      o.say(`${e.title}. ${e.text} ${NO_ZIP}`);
    }

    function stop() {
      const was = job;
      job = null;
      if (s && s.phase === 'run') s = null;
      if (was) was.stop();
      return !!was;
    }

    function click(t) {
      if (t.matches(START)) start();
      else if (t.matches('[data-ap-dl-stop]')) { stop(); paint(START); o.say('Stopped. No zip was saved.'); }
      else if (t.matches('[data-ap-dl-close]')) { s = null; paint(START); o.say(''); }
      else if (t.matches('[data-ap-dl-edit]')) o.edit(s.picture.key);
      else if (t.matches('[data-ap-dl-all]')) o.rules();
      else if (links.has(t.dataset.apDlGo)) o.go(links.get(t.dataset.apDlGo));
      else return false;
      return true;
    }

    return { html, click, why: () => why(o.judge()), left() { stop(); s = null; }, debug: () => ({ zip: s && { ...s, of: undefined, data: undefined }, making: !!job }) };
  }

  A.downloadCard = { make };
})(globalThis);
