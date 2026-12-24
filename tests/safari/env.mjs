// The "env" of tests/browser/write/fixture-fig-editor.js for the pages of server.mjs, where the mock and its store run in
// the page itself: for real Safari, and for long runs in Chromium by hand.
import { execFileSync } from 'node:child_process';
import { BASE } from './server.mjs';
import { running } from './drivers.mjs';

const BOOK = 'e1e1e1e1-0000-4000-8000-000000000001';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Only the number of changes of the clipboard, never what is on it. */
const clipNumber = () => Number(execFileSync('osascript', ['-l', 'JavaScript', '-e', 'ObjC.import("AppKit"); $.NSPasteboard.generalPasteboard.changeCount']).toString().trim());

/**
 * An event for the test's own Safari from outside, or Safari to the front. Only while it runs: else "open" would start a
 * normal Safari, and then no test session is possible any more. (macOS lets no script activate it in another way.)
 */
export function nudge(front) {
  if (running() !== 'test') throw new Error('The test\'s Safari has ended, so this run is over.');
  execFileSync('open', [...(front ? [] : ['-g']), '-a', 'Safari']);
}

export async function makeEnv(b) {
  const real = b.name === 'Safari';
  let ours = -1;   // the clipboard number after our own copy. Any other number is the owner's clipboard: never pasted, never read

  /** Safari ends an Undo group at the next event from outside. A real key does that by itself; a script needs this. */
  const tick = async () => { if (real) { nudge(false); await sleep(130); } else await sleep(5); };
  const command = (kind) => b.run('const r = document.execCommand(a[0]); await new Promise((r) => setTimeout(r, 60)); return r;', kind);
  const saved = () => b.run(`await window.kdpBookSteps[6].flush(); const st = window.__store, id = window.__sec, d = st.drafts[id]; if (d) return d.content;
    const v = st.versions.find((q) => q.id === st.sectionOf(id).s.current_version_id); return v ? v.content : '';`);

  const env = {
    now: 's43', pause: real ? 30 : 10, hold: real ? 7000 : 900, sleep, tick, saved,   // hold: how long Accept is held in a test
    /** In front, or the mouse and the Cmd keys reach nothing. */
    front: async () => {
      const yes = !real || (await b.run('return document.hasFocus() && document.visibilityState === "visible";').catch(() => false));
      if (!yes) env.lost++;
      return yes;
    },
    lost: 0,   // how many times Safari was found behind another app, or a Cmd key did not reach the page
    toFront: async () => { if (real) nudge(true); await sleep(700); },
    open: async (seed, key) => {
      await b.open(`${BASE}/__test/blank`);
      await b.run('sessionStorage.setItem("__seed", JSON.stringify(a[0]));', seed);
      await b.open(`${BASE}/app/book.html?id=${BOOK}&step=6`);
      const r = await b.run(`
        const t = Date.now(), wait = async (f) => { while (!f()) { if (Date.now() - t > 15000) return false; await new Promise((r) => setTimeout(r, 25)); } return true; };
        if (!(await wait(() => window.__mock))) return 'no mock';
        if (window.__mock !== 'ready') return window.__mock;
        const id = window.__sec = window.__store[a[0]], row = () => document.querySelector('[data-section="' + id + '"]');
        if (!(await wait(() => row() || document.querySelector('[data-toggle]')))) return 'no list';
        if (!row()) document.querySelectorAll('[data-toggle]').forEach((x) => { if (x.getAttribute('aria-expanded') !== 'true') x.click(); });
        await wait(row); row().click();
        const ed = () => document.querySelector('[data-editor]');
        if (!(await wait(() => ed() && window.kdpMarkdown.fromDom(ed()) === a[1]))) return 'the text is not there: ' + (ed() ? window.kdpMarkdown.fromDom(ed()) : 'no editor');
        await new Promise((r) => setTimeout(r, 80)); ed().focus(); return 'ok';`, key, seed[key]);
      if (r !== 'ok') throw new Error(`open: ${r}`);
      env.now = key;
    },
    /** The page sees a real key first. The WebDriver key never reaches Safari's own Undo, so the command follows by script. */
    hist: async (kind) => {
      const shift = kind === 'redo' ? ['Shift'] : [];
      if (!real) { await b.key('z', 'Meta', ...shift); await sleep(12); return; }
      // Not "once": the first keydown of Cmd+Z is the Cmd key itself.
      await b.run('window.__stopped = null; if (!window.__zSeen) { window.__zSeen = true; document.addEventListener("keydown", (e) => { if (e.key.toLowerCase() === "z") setTimeout(() => { window.__stopped = e.defaultPrevented; }, 0); }, true); }');
      // null: the page did not see the key (another app is in front). A command now would be an Undo that the app never got to stop.
      for (let go = 1; ; go++) {
        await b.key('z', 'Meta', ...shift);
        await sleep(40);
        const stopped = await b.run('for (let i = 0; i < 20 && window.__stopped === null; i++) await new Promise((r) => setTimeout(r, 20)); return window.__stopped;');
        if (stopped === false) await command(kind);
        if (stopped !== null) break;
        env.lost++;
        if (go === 4) throw new Error('the Cmd+Z key did not reach the page, 4 times');
        await env.toFront();
      }
      await tick();
    },
    menu: async (kind) => {
      if (real) { await command(kind); await tick(); return; }
      await b.cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Unidentified', code: '', windowsVirtualKeyCode: 0, commands: [kind] });
      await sleep(40);
    },
    version: (key, md) => b.run(`await window.kdpBookSteps[6].flush(); const st = window.__store, id = window.__sec = st[a[0]] || a[0]; delete st.drafts[id]; st.addVersion(id, a[1], 'manual'); return id;`, key, md),
    versions: () => b.run('return window.__store.versions.filter((v) => v.section_id === window.__sec).length;'),
    autosaved: (md) => b.run(`const d = () => { const q = window.__store.drafts[window.__sec]; return q ? q.content : null; }; for (let i = 0; i < 40 && d() !== a[0]; i++) await new Promise((r) => setTimeout(r, 50)); return d();`, md),
    suggestion: (sent, output) => b.run(`const st = window.__store, id = '5a000000-0000-4000-8000-' + String(Object.keys(st.suggestions).length + 1).padStart(12, '0');
      st.suggestions[id] = { id, section_id: a[0].sectionId, action: a[0].action, selection: a[0].selection, output: a[1], base_version_id: a[0].baseVersionId, used_at: null, created_at: new Date().toISOString() }; return id;`, sent, output),
    mode: (o) => b.run('Object.assign(window.__modes, a[0]);', o),
    clip: async (k, mods, notes, press) => {
      if (!real || !mods.includes('Meta') || !/^[cxv]$/.test(k)) return press();
      if (k !== 'v') {
        const n = clipNumber();
        await press();
        await sleep(120);
        if (clipNumber() === n) notes.push(`Cmd+${k} did not write the clipboard`); else ours = clipNumber();
        return undefined;
      }
      if (clipNumber() !== ours) throw new Error('the clipboard is not ours any more: not pasted');
      await b.run('window.__pasted = 0; document.addEventListener("paste", () => { window.__pasted++; }, { capture: true, once: true });');
      await press();
      await sleep(150);
      if (!(await b.run('return window.__pasted;'))) { await sleep(500); notes.push((await b.run('return window.__pasted;')) ? 'the paste event came late' : 'Safari sent no paste event'); }
      return undefined;
    },
    otherApp: async (run) => {
      if (real) { if (clipNumber() !== ours) throw new Error('the clipboard is not ours any more: not read'); return execFileSync('pbpaste').toString(); }
      await run(`const t = document.createElement('textarea'); t.id = 'other'; document.body.appendChild(t); t.focus();`);
      await b.key('v', 'Meta');
      return run(`const t = document.querySelector('#other'), v = t.value; t.remove(); ed().focus(); return v;`);
    },
    compose: async (parts, word) => {
      if (real) throw new Error('NOTRUN: the WebDriver has no input method');
      for (const s of parts) { await b.cdp.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length }); await sleep(30); }
      await b.cdp.send('Input.insertText', { text: word });
    }
  };
  return env;
}
