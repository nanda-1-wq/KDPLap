/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: the rules of Draft A+ words (v3 stage 3, Part 8)
   /js/aplus/draft.js   (pure, no DOM; tested by tests/aplus-draft.test.js; load after model.js and templates.js)

   generate's stage aplus_words answers { stage, roles: { promise, method, benefits, inside, change }, angles }
   (supabase/functions/generate/lib/aplus_ai.ts). A role: { headline, line, items, alt, prompt, unsourced }; what KDP
   would reject is null there already. Here: what the page does with it. The card on screen is draft-card.js.

   Only the story pictures get words: a module's picture that js/aplus/templates.js made for one of the 5 roles. The
   writer's own pictures, the page pictures, the covers and About the author are never touched.

   kdpAplus.draft
     CAPS                                 the longest text of each field (generate's lib/limits.ts APLUS)
     read(data)                           → { roles, angles } | null when the answer has the wrong form.
                                          A role gets `marks`: [{ path, text }], its texts with a number with no source
     empty(words)                         → nothing in it can go on the picture: the picture stays as it is
     targets(modules)                     → [{ index, id, role, module, pic }] in page order
     fields(role, words, chapters)        → [{ path, label, cap, value, rows }]; chapters: [{ n, title }]
     get(words, path) / set(words, path, value)     path: 'headline', 'line', 'alt', 'prompt', '0.title', '2.line'
     content(pic)                         → the picture as one string (the key order does not matter): is it still the same?
     touched(modules, facts, { placed, drafts })
                                          → { edited, unsure }: the targets that are not what the book alone makes.
                                          placed: Map picture id → content, the pictures this visit's draft made.
                                          unsure: an older draft, or a book that changed since: nobody can say if the
                                          writer edited it
     place(modules, roles, facts)         → { modules, done, kept, notes }: new pictures with the same ids; done and
                                          kept are targets; notes: the texts that were cut to fit
     verify(words, seen)                  → the marked texts that still stand: seen(path) is the text now
     problem(code, missing)               → { level, title, text, go: [step, words] | null, retry, signIn }
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const A = (root.kdpAplus = root.kdpAplus || {});
  const M = A.model, T = A.templates;

  const CAPS = Object.freeze({ headline: 60, line: 90, title: 40, card: 60, alt: 100, prompt: 600 });
  const CARDS = Object.freeze({ method: 3, benefits: 4, inside: 4 });

  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

  // ── The answer ──
  function readItems(role, list) {
    if (!CARDS[role] || !Array.isArray(list)) return [];
    return list.slice(0, CARDS[role]).map((v) => {
      if (!isObj(v)) return null;
      if (role === 'inside') return Number.isInteger(v.chapter) && text(v.line) ? { chapter: v.chapter, line: text(v.line) } : null;
      return text(v.title) ? { title: text(v.title), line: text(v.line) } : null;
    });
  }
  /** The paths of the texts that stand on the picture. */
  const shownPaths = (w) => ['headline', 'line', ...w.items.flatMap((c, i) => (!c ? [] : 'title' in c ? [`${i}.title`, `${i}.line`] : [`${i}.line`]))];

  function readRole(role, v) {
    const r = isObj(v) ? v : {};
    const w = { headline: text(r.headline), line: text(r.line), items: readItems(role, r.items), alt: text(r.alt), prompt: text(r.prompt) };
    const bad = new Set((Array.isArray(r.unsourced) ? r.unsourced : []).map(text).filter(Boolean));
    w.marks = shownPaths(w).filter((p) => bad.has(get(w, p))).map((p) => ({ path: p, text: get(w, p) }));
    return w;
  }
  function read(data) {
    if (!isObj(data) || !isObj(data.roles)) return null;
    const roles = Object.fromEntries(M.ROLES.map((role) => [role, readRole(role, data.roles[role])]));
    if (M.ROLES.every((role) => empty(roles[role]))) return null;
    return { roles, angles: (Array.isArray(data.angles) ? data.angles : []).map(text).filter(Boolean) };
  }
  const empty = (w) => !w || !(text(w.headline) || text(w.line) || (w.items || []).some((c) => c && ('title' in c ? text(c.title) : text(c.line))));

  // ── One text of a role ──
  const at = (path) => { const m = /^(\d)\.(title|line)$/.exec(path); return m ? [Number(m[1]), m[2]] : null; };
  function get(w, path) {
    const p = at(path);
    return (p ? w.items[p[0]] && w.items[p[0]][p[1]] : w[path]) || '';
  }
  function set(w, path, value) {
    const p = at(path);
    if (p) { if (w.items[p[0]]) w.items[p[0]][p[1]] = value; } else w[path] = value;
  }
  function fields(role, w, chapters) {
    const f = (path, label, cap, rows = 1) => ({ path, label, cap, value: get(w, path), rows });
    const title = new Map((chapters || []).map((c) => [c.n, c.title]));
    return [f('headline', 'Headline', CAPS.headline), f('line', 'Line', CAPS.line),
      ...w.items.flatMap((c, i) => (!c ? [] : role === 'inside'
        ? [f(`${i}.line`, `Chapter ${c.chapter}${title.get(c.chapter) ? ` · ${title.get(c.chapter)}` : ''}`, CAPS.line)]
        : [f(`${i}.title`, `Card ${i + 1} title`, CAPS.title), f(`${i}.line`, `Card ${i + 1} line`, CAPS.card)])),
      f('alt', 'Alt text', CAPS.alt, 2), f('prompt', 'Prompt for an outside AI', CAPS.prompt, 3)];
  }

  // ── The page ──
  function targets(modules) {
    const out = [];
    modules.forEach((module, index) => {
      const pic = module.pics && module.pics[0];
      if (pic && !pic.own && pic.made && M.ROLES.includes(pic.made.template)) out.push({ index, id: module.id, role: pic.made.template, module, pic });
    });
    return out;
  }

  /** JSON with sorted keys: the database gives a picture back with its keys in another order. */
  const flat = (v) => (Array.isArray(v) ? `[${v.map(flat).join()}]` : isObj(v) ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${flat(v[k])}`).join()}}` : JSON.stringify(v));
  /** What the writer can change on a picture: its background, its layers, the alt text and the prompt. */
  function content(pic) {
    const p = M.readPicture(pic);
    return p ? flat({ bg: p.bg, layers: p.layers, alt: p.alt.trim(), prompt: p.prompt.trim(), made: p.made && p.made.template }) : '';
  }
  const make = (t, facts, words) => T.make(t.role, facts, words, { ids: { picture: () => t.pic.id }, size: M.SIZES[t.module.type] });

  function touched(modules, facts, opt) {
    const o = opt || {}, out = { edited: [], unsure: [] };
    for (const t of targets(modules)) {
      const now = content(t.pic);
      if (o.placed && o.placed.get(t.pic.id) === now) continue;
      const book = make(t, facts, null).pic;
      if (book && content(book) === now) continue;
      const old = t.pic.made.key !== T.key(t.role, facts);
      (o.drafts || old ? out.unsure : out.edited).push(t);
    }
    return out;
  }

  function place(modules, roles, facts) {
    const done = [], kept = [], notes = [], next = new Map();
    for (const t of targets(modules)) {
      const w = roles[t.role];
      const r = empty(w) ? null : make(t, facts, { [t.role]: w });
      if (!r || !r.pic) { kept.push(t); continue; }
      // No alt text or prompt in the answer: the ones on the page stay.
      if (!r.pic.alt) r.pic.alt = t.pic.alt;
      if (!r.pic.prompt) r.pic.prompt = t.pic.prompt;
      next.set(t.id, r.pic);
      done.push(t);
      for (const n of r.notes) notes.push({ index: t.index, shown: n.shown });
    }
    return { modules: modules.map((m) => (next.has(m.id) ? Object.assign({}, m, { pics: [next.get(m.id), ...m.pics.slice(1)] }) : m)), done, kept, notes };
  }

  // ── Verify: no source ──
  const numbers = (t) => t.match(/\d+(?:[.,]\d+)*/g) || [];
  /** A marked text still stands while one of its numbers is there; a number written as a word: while the text is there. */
  function stands(marked, now) {
    const had = numbers(marked), has = new Set(numbers(now));
    return had.length ? had.some((n) => has.has(n)) : now.includes(marked);
  }
  const verify = (w, seen) => (w.marks || []).filter((m) => stands(m.text, seen(m.path) || '')).map((m) => m.text);

  // ── What went wrong (99d card 12, 99c for the wrong form) ──
  function problem(code, missing) {
    const p = (level, title, words, more) => Object.assign({ level, title, text: words, go: null, retry: false, signIn: false }, more);
    switch (code) {
      case 'positioning_not_locked': return p('warn', '03 Positioning is not locked', 'Draft A+ words writes from your locked promise.', { go: [3, 'Open 03 Positioning'] });
      case 'not_enough_facts': return missing === 'brief'
        ? p('warn', 'Not enough to write from', 'Add the topic, the target reader and the reader problem in 01 Brief.', { go: [1, 'Open 01 Brief'] })
        : p('warn', 'Not enough to write from', 'Add at least 3 chapters in 05 Outline.', { go: [5, 'Open 05 Outline'] });
      case 'monthly_limit': return p('error', 'Monthly AI limit reached', `Draft A+ words works again on ${root.kdpUi.nextMonthUtc()}. Your pictures still work.`);
      case 'rate_limited': return p('error', 'Too many AI calls', 'Wait a minute, then try again. This try was not counted.');
      case 'ai_bad_shape': return p('warn', 'The AI answer came back in the wrong form', 'Nothing was changed and the call was not counted.', { retry: true });
      // The server took the answer as good, so it is in the usage; the page cannot read it.
      case 'unreadable': return p('warn', 'The AI answer came back in the wrong form', 'Nothing was changed.', { retry: true });
      case 'offline': return p('warn', 'You are offline', 'Nothing was changed. Draft A+ words works again when you are back online.', { retry: true });
      case 'network': return p('error', 'We couldn’t reach NicheInk', 'Nothing was changed. Check your connection, then try again.', { retry: true });
      case 'unauthorized': return p('warn', 'Your session has ended', 'Nothing was changed. Sign in, then open A+ Content again.', { signIn: true });
      default: return p('error', 'The AI service is not answering', 'Nothing was changed and the call was not counted. Try again in a few minutes.', { retry: true });
    }
  }

  A.draft = { CAPS, read, empty, targets, fields, get, set, content, touched, place, verify, problem };
})(globalThis);
