/* ═══════════════════════════════════════════════════
   NicheInk · Create image: the rules of the result card (v4, Part 5b)
   /js/figures/card-rules.js   (pure, no DOM; loaded before card.js, needs js/shared/figures.js;
                                tested by tests/figure-card.test.js)

   THE DRAFT is the figure as its fields hold it:
     { type, items, caption, alt, ids, next, past }
     items  as in js/shared/figures.js, but the value of a bar is the text the author typed
     ids    one id for each entry, in reading order (a tree: every box; a comparison: every row
            under the header). They stay with an entry through add, remove and a type switch.
     past   for each type that was left: its items and ids. It brings back what another type has
            no place for (when, the groups of a tree, the header and the other columns).
   A draft is never changed: every function gives a new one.

   A TARGET is an entry that can go: ["items", 2] · ["items", 1, "children", 0] · ["items", "bars", 3]
   · ["row", 1] and ["col", 2] of a comparison. A PATH is one text: ["items", 1, "when"], ["caption"].

   kdpFigureCardRules
     draftOf(figure, fresh)     fresh: "Start empty", so the numbers of a Bar chart start blank
     figureOf(draft)            the figure (a number that cannot be read is 0)
     title(type) · countLine(d) "LABELS · 3 OF 8" · nameOf(d, path) "Step 3", "When 2"
     fields(d)                  [{ path, name, max, kind, value, entry }]
     fit(old, now, caret, max)  → { value, caret, left }: a text that is too long keeps what fits
     lengthWords(n, max, kind, left, type)   the line under a field, or "". type: a comparison is long later
     readNumber(text)           → { value, blank, error }
     addOff(d, what) · removeOff(d, target)   why it is off, or ""
     add(d, what) → { draft, focus } · remove(d, target) → { draft, focus } · removeName(d, target)
         what: "entry" · "col" · ["under", 1] (a box under the box 2 of a tree)
     typeOff(d, type) · typeLine(d) · switchTo(d, type) · hidden(d)   the type row (diagram types only)
     insertOff(draft or figure) why Insert must stay off, or ""
     isWork({ origin, mode, draft, start }) · changed(draft, start)
     researchText(rows)         02 Research as the server's researchText builds it
     numberLines(d, o)          the rows of design S10
     entryAt(d, path)           the box of the picture a path belongs to, or -1
     longest(d)                 the names of the longest labels
     altKey(d)                  changes when the alt text may be out of date
     placeLabel(chapters, sectionId, md, at) → "Figure 1.1", the number it gets there
     sectionLabels(chapters, sectionId, count) → the names of the figures of one section, in order
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const F = () => root.kdpFigures;
  const size = (s) => [...s].length;                       // code points, as figures.js counts
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // [one entry, "Add …", its plural in a limit, the head of the count line]
  const WORDS = {
    steps: ['Step', 'a step', 'boxes', 'LABELS'], cycle: ['Stage', 'a stage', 'stages', 'LABELS'], comparison: ['Row', 'a row', 'rows', 'ROWS'],
    timeline: ['Point', 'a point', 'points', 'LABELS'], tree: ['Box', 'a box', 'boxes', 'BOXES'], matrix: ['Label', 'a label', 'labels', 'LABELS'],
    pyramid: ['Level', 'a level', 'levels', 'LABELS'], venn: ['Circle', 'a circle', 'circles', 'LABELS'], bars: ['Bar', 'a bar', 'bars', 'BARS'],
    numbers: ['Number', 'a number', 'numbers', 'NUMBERS'], icons: ['Point', 'a point', 'points', 'POINTS']
  };
  const CORNERS = ['Top left', 'Top right', 'Bottom left', 'Bottom right'];
  const TITLES = { bars: 'bar chart', numbers: 'key numbers', icons: 'icon list' };
  const short = (type) => (type === 'matrix' ? 'Matrix' : F().NAMES[type]);
  const title = (type) => `Check your ${has(TITLES, type) ? TITLES[type] : 'diagram'}`;

  /* ── The draft ── */

  const FLAT = {
    comparison: (v) => v.slice(1).map((r) => r[0]),
    timeline: (v) => v.map((x) => x.label),
    tree: (v) => v.flatMap((x) => [x.label, ...x.children]),
    bars: (v) => v.bars.map((x) => x.label),
    numbers: (v) => v.map((x) => x.label),
    icons: (v) => v.map((x) => x.label)
  };
  /** The label of each entry, in reading order. */
  const labels = (d) => (has(FLAT, d.type) ? FLAT[d.type](d.items) : d.items.slice());
  const count = (d) => labels(d).length;

  function draftOf(figure, fresh) {
    const items = copy(figure.items);
    if (figure.type === 'bars') items.bars.forEach((b) => { b.value = fresh && !b.value ? '' : String(b.value); });
    const d = { type: figure.type, items, caption: figure.caption, alt: figure.alt, past: {} };
    d.ids = labels(d).map((_, i) => i);
    d.next = d.ids.length;
    return d;
  }

  function figureOf(d) {
    const items = d.type === 'bars' ? { unit: d.items.unit, bars: d.items.bars.map((b) => ({ label: b.label, value: readNumber(b.value).value || 0 })) } : copy(d.items);
    return { v: 1, kind: 'drawing', type: d.type, items, caption: d.caption, alt: d.alt };
  }

  /* ── Fields and their names ── */

  function nameOf(d, path) {
    const [a, i, k, j] = path;
    if (a === 'caption') return 'Caption';
    if (a === 'alt') return 'Alt text';
    if (i === 'unit') return 'Unit';
    if (i === 'bars') return `${j === 'value' ? 'Number' : 'Bar'} ${k + 1}`;
    const n = i + 1;
    switch (d.type) {
      case 'matrix': return CORNERS[i];
      case 'pyramid': return i === 0 ? 'Level 1 (top)' : `Level ${n}`;
      case 'comparison': return i === 0 ? `Header ${k + 1}` : `Row ${i}, column ${k + 1}`;
      case 'timeline': return `${k === 'when' ? 'When' : 'Point'} ${n}`;
      case 'tree': return k === 'children' ? `Box ${n}.${j + 1}` : `Box ${n}`;
      case 'numbers': return `${k === 'value' ? 'Value' : 'Label'} ${n}`;
      case 'icons': return `${k === 'icon' ? 'Icon' : 'Label'} ${n}`;
      default: return `${WORDS[d.type][0]} ${n}`;
    }
  }

  function fields(d) {
    const out = [], C = F().CAPS, max = F().LABEL.max;
    const put = (path, value, cap = max, kind = 'label') => out.push({ path, name: nameOf(d, path), max: cap, kind, value, entry: entryAt(d, path) });
    const v = d.items;
    if (d.type === 'comparison') v.forEach((r, i) => r.forEach((c, k) => put(['items', i, k], c)));
    else if (d.type === 'timeline') v.forEach((x, i) => { put(['items', i, 'when'], x.when, C.when, 'when'); put(['items', i, 'label'], x.label); });
    else if (d.type === 'tree') v.forEach((x, i) => { put(['items', i, 'label'], x.label); x.children.forEach((c, j) => put(['items', i, 'children', j], c)); });
    else if (d.type === 'bars') { put(['items', 'unit'], v.unit, C.unit, 'unit'); v.bars.forEach((b, i) => { put(['items', 'bars', i, 'label'], b.label); put(['items', 'bars', i, 'value'], b.value, NUMBER_CHARS, 'number'); }); }
    else if (d.type === 'numbers') v.forEach((x, i) => { put(['items', i, 'value'], x.value, C.value, 'value'); put(['items', i, 'label'], x.label); });
    else if (d.type === 'icons') v.forEach((x, i) => { put(['items', i, 'icon'], x.icon, C.icon, 'icon'); put(['items', i, 'label'], x.label); });
    else v.forEach((x, i) => put(['items', i], x));
    put(['caption'], d.caption, C.caption, 'caption');
    put(['alt'], d.alt, C.alt, 'alt');
    return out;
  }

  /** One text changed: a new draft. */
  function set(d, path, value) {
    if (path.length === 1) return { ...d, [path[0]]: value };
    const items = copy(d.items);
    let o = items;
    path.slice(1, -1).forEach((k) => { o = o[k]; });
    o[path[path.length - 1]] = value;
    return { ...d, items };
  }

  function entryAt(d, path) {
    const [a, i, k, j] = path;
    if (a !== 'items' || i === 'unit') return -1;
    if (i === 'bars') return k;
    if (d.type === 'comparison') return i * d.items[0].length + k;
    if (d.type === 'tree') return d.items.slice(0, i).reduce((n, x) => n + 1 + x.children.length, 0) + (k === 'children' ? j + 1 : 0);
    return i;
  }

  function countLine(d) {
    const L = F().LIMITS[d.type], line = `${WORDS[d.type][3]} · ${count(d)} OF ${L.max}`;
    return d.type === 'comparison' ? `${line} · COLUMNS · ${d.items[0].length} OF ${L.cols.max}` : line;
  }

  /* ── Lengths ── */

  const NUMBER_CHARS = 16;                                  // "1,000,000,000.00"
  const graphemes = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s), (x) => x.segment) : [...s]);

  /**
   * old → now, with the cursor at `caret` (UTF-16, as inputs count). Too long: what stood there before
   * stays, and the new part keeps its first characters that fit. left: how many did not go in.
   */
  function fit(old, now, caret, max) {
    if (size(now) <= max) return { value: now, caret, left: 0 };
    const after = now.slice(caret);
    let at = 0;
    const most = Math.min(caret, Math.max(0, old.length - after.length));
    while (at < most && old[at] === now[at]) at++;
    if (at > 0 && /[\uD800-\uDBFF]/.test(now[at - 1])) at--;     // never between the two halves of one character
    const before = now.slice(0, at), typed = now.slice(at, caret);
    let room = max - size(before) - size(after), kept = '';
    if (room < 0) {                                         // not an edit of `old`: the first characters of all of it
      room = max;
      for (const g of graphemes(now)) { if (size(g) > room) break; kept += g; room -= size(g); }
      return { value: kept, caret: Math.min(caret, kept.length), left: size(now) - size(kept) };
    }
    for (const g of graphemes(typed)) { if (size(g) > room) break; kept += g; room -= size(g); }
    return { value: before + kept + after, caret: at + kept.length, left: size(typed) - size(kept) };
  }

  function lengthWords(n, max, kind, left, type) {
    if (left > 1) return `Too long: ${max} characters at most. The rest was left out.`;
    if (n >= max) return `Full: ${max} characters at most.`;
    return kind === 'label' && n > F().labelWarn(type) ? `Long label: ${n} of ${max} characters.` : '';
  }

  /** The number of a bar, as typed. It is never changed: it is read, or the error says what is wrong. */
  function readNumber(text) {
    const t = String(text === undefined || text === null ? '' : text).trim();
    const bad = (error) => ({ value: null, blank: false, error });
    if (!t) return { value: 0, blank: true, error: '' };
    if (/^[-\u2212]\s*[\d.]/.test(t)) return bad('Use 0 or more.');
    if (/[%$£€¥]/.test(t)) return bad('Use digits only. The sign goes in Unit.');
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)?(?:\.\d*)?$/.test(t) || !/\d/.test(t)) return bad('Use digits only, like 1200 or 12.5.');
    if (/\.\d{3,}$/.test(t)) return bad('Use 2 decimals at most.');
    const value = Number(t.replace(/,/g, ''));
    return value > F().CAPS.number ? bad('The most is 1,000,000,000.') : { value, blank: false, error: '' };
  }

  /* ── Add and remove ── */

  const NOTHING = {
    timeline: () => ({ when: '', label: '' }), tree: () => ({ label: '', children: [] }), bars: () => ({ label: '', value: '' }),
    numbers: () => ({ value: '', label: '' }), icons: () => ({ icon: '', label: '' })
  };
  const list = (d, items) => (d.type === 'bars' ? items.bars : items);
  const most = (type, max, what) => `${short(type)} can have ${max} ${what} at most. Split it into two figures.`;
  const least = (n, what) => `Keep at least ${n} ${what}.`;
  /** "boxes" → "box" for one. */
  const plural = (n, what) => (n === 1 ? what.replace(/xes$/, 'x').replace(/s$/, '') : what);

  function addOff(d, what) {
    const L = F().LIMITS[d.type];
    if (d.type === 'matrix') return 'Matrix has exactly 4 labels.';
    if (what === 'col') return d.items[0].length >= L.cols.max ? most(d.type, L.cols.max, 'columns') : '';
    return count(d) >= L.max ? most(d.type, L.max, WORDS[d.type][2]) : '';
  }

  /** How many entries go with a target: a box of a tree takes the boxes under it. */
  const weight = (d, t) => (d.type === 'tree' && t.length === 2 ? 1 + d.items[t[1]].children.length : 1);

  function removeOff(d, t) {
    const L = F().LIMITS[d.type];
    if (d.type === 'matrix') return 'Matrix has exactly 4 labels.';
    if (t[0] === 'col') return d.items[0].length <= L.cols.min ? least(L.cols.min, 'columns') : '';
    return count(d) - weight(d, t) < L.min ? least(L.min, plural(L.min, WORDS[d.type][2])) : '';
  }

  function removeName(d, t) {
    if (t[0] === 'col') return `Remove column ${t[1] + 1}`;
    if (t[0] === 'row') return `Remove row ${t[1]}`;
    if (d.type === 'tree') {
      const under = t.length === 2 ? d.items[t[1]].children.length : 0;
      return `Remove ${nameOf(d, t.length === 2 ? [...t, 'label'] : t).toLowerCase()}${under ? ` and the ${under === 1 ? 'box' : `${under} boxes`} under it` : ''}`;
    }
    return `Remove ${WORDS[d.type][0].toLowerCase()} ${t[t.length - 1] + 1}`;
  }

  const FIRST = { timeline: 'when', tree: 'label', numbers: 'value', icons: 'label' };
  /** The first field of an entry. */
  const firstOf = (d, i) => (d.type === 'comparison' ? ['items', i, 0] : d.type === 'bars' ? ['items', 'bars', i, 'label'] : has(FIRST, d.type) ? ['items', i, FIRST[d.type]] : ['items', i]);

  function add(d, what) {
    const items = copy(d.items);
    if (what === 'col') {
      items.forEach((r) => r.push(''));
      return { draft: { ...d, items }, focus: ['items', 0, items[0].length - 1] };
    }
    const ids = d.ids.slice(), id = d.next, next = d.next + 1;
    if (Array.isArray(what)) {
      const kids = items[what[1]].children;
      const at = entryAt(d, ['items', what[1], 'children', kids.length]);
      kids.push('');
      ids.splice(at, 0, id);
      return { draft: { ...d, items, ids, next }, focus: ['items', what[1], 'children', kids.length - 1] };
    }
    const rows = list(d, items);
    rows.push(d.type === 'comparison' ? rows[0].map(() => '') : has(NOTHING, d.type) ? NOTHING[d.type]() : '');
    ids.push(id);
    const draft = { ...d, items, ids, next };
    return { draft, focus: firstOf(draft, rows.length - 1) };
  }

  /** The focus goes to the entry that takes the place, else to the one before it. */
  function remove(d, t) {
    const items = copy(d.items), ids = d.ids.slice();
    if (t[0] === 'col') {
      items.forEach((r) => r.splice(t[1], 1));
      return { draft: { ...d, items }, focus: ['items', 0, Math.min(t[1], items[0].length - 1)] };
    }
    const child = t[2] === 'children', at = t[t.length - 1];
    if (child) {
      ids.splice(entryAt(d, t), 1);
      const kids = items[t[1]].children;
      kids.splice(at, 1);
      return { draft: { ...d, items, ids }, focus: kids.length ? ['items', t[1], 'children', Math.min(at, kids.length - 1)] : ['items', t[1], 'label'] };
    }
    ids.splice(d.type === 'comparison' ? at - 1 : d.type === 'tree' ? entryAt(d, t) : at, weight(d, t));
    const rows = list(d, items);
    rows.splice(at, 1);
    const draft = { ...d, items, ids };
    return { draft, focus: firstOf(draft, Math.min(at, rows.length - 1)) };
  }

  /* ── The type row ── */

  /** Why this type is off for the labels there are, or "". */
  function typeOff(d, type) {
    if (type === d.type) return '';
    const n = count(d), L = F().LIMITS[type];
    if (F().fits(type, n)) return '';
    return L.min === L.max ? `${short(type)} needs ${L.min} labels` : n > L.max ? `${short(type)} takes ${L.max} at most` : `${short(type)} needs at least ${L.min}`;
  }

  function typeLine(d) {
    const off = F().TYPES.diagram.map((t) => typeOff(d, t)).filter(Boolean);
    const start = 'Switching type keeps your labels. No new AI call.';
    return !off.length ? start : off.length === 1 ? `${start} ${off[0]}, so it is off here.` : `${start} Off here: ${off.join(', ')}.`;
  }

  /** The words of the labels, with what this type had before for the same entry. */
  const BUILD = {
    comparison(names, ids, old) {
      const head = old ? old.items[0].slice() : ['', ''];
      const row = new Map(old ? old.ids.map((id, i) => [id, old.items[i + 1]]) : []);
      return [head, ...names.map((t, i) => [t, ...(row.get(ids[i]) || head).slice(1).map((c) => (row.has(ids[i]) ? c : ''))])];
    },
    timeline(names, ids, old) {
      const when = new Map(old ? old.ids.map((id, i) => [id, old.items[i].when]) : []);
      return names.map((label, i) => ({ when: when.get(ids[i]) || '', label }));
    },
    /** Each box goes back under the box it was under. A new one, or one whose box is gone, stands on its own. */
    tree(names, ids, old) {
      const over = new Map();
      if (old) { let k = 0; old.items.forEach((x) => { const top = old.ids[k++]; x.children.forEach(() => over.set(old.ids[k++], top)); }); }
      const out = [];
      let top = null;
      names.forEach((label, i) => {
        if (over.has(ids[i]) && over.get(ids[i]) === top) out[out.length - 1].children.push(label);
        else { out.push({ label, children: [] }); top = ids[i]; }
      });
      return out;
    }
  };

  function switchTo(d, type) {
    if (type === d.type || typeOff(d, type)) return d;
    const names = labels(d), old = has(d.past, type) ? d.past[type] : null;
    const items = has(BUILD, type) ? BUILD[type](names, d.ids, old) : names;
    return { ...d, type, items, past: { ...d.past, [d.type]: { items: d.items, ids: d.ids } } };
  }

  /** What the author wrote and this type cannot show, as one line, or "". It comes back with its type. */
  function hidden(d) {
    const here = new Set(d.ids), out = [];
    const line = d.past.timeline, table = d.past.comparison;
    if (line && d.type !== 'timeline' && line.items.some((x, i) => here.has(line.ids[i]) && str(x.when))) out.push(['the times', 'Timeline']);
    if (table && d.type !== 'comparison' && (table.items[0].some(str) || table.items.slice(1).some((r, i) => here.has(table.ids[i]) && r.slice(1).some(str)))) out.push(['the header and the other columns', 'Comparison']);
    if (!out.length) return '';
    return `${short(d.type)} does not show ${out.map((x) => x[0]).join(', or ')}. They come back when you pick ${out.map((x) => x[1]).join(' or ')}.`;
  }

  /* ── Insert, work ── */

  const words = (d) => JSON.stringify([d.type, d.items]);
  const changed = (d, start) => words(d) !== words(start) || d.caption !== start.caption || d.alt !== start.alt;
  /** Work: the AI made the figure, or the author changed something. A saved figure (edit) is work only when it changed. */
  const isWork = ({ origin, mode, draft, start }) => changed(draft, start) || (origin === 'a' && mode !== 'edit');

  const SIZE = 'This figure has too many characters to save. Shorten the labels, the caption or the alt text.';
  /** Why the figure cannot go in, or "": the first thing to do. It takes a draft or a figure. */
  function insertOff(f) {
    if (f.type === 'bars') {
      for (const [i, b] of f.items.bars.entries()) {
        const r = readNumber(b.value);
        if (r.error) return `Number ${i + 1}: ${r.error}`;
        if (r.blank) return `Type a number for bar ${i + 1}. 0 is fine.`;
      }
    }
    if (F().check(figureOf(f)).error === 'size') return SIZE;
    return str(f.alt) ? '' : 'Write the alt text first. It is read aloud on Kindle.';
  }

  /* ── Numbers and their sources ── */

  /** As generate/lib/context.ts builds it from the same rows. */
  function researchText({ competitors, sources, insights }) {
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const texts = (v) => (Array.isArray(v) ? v : []).map((x) => str(obj(x).text)).filter(Boolean);
    const i = obj(insights);
    return [...texts(i.loves), ...texts(i.hates), ...texts(i.gaps), ...(competitors || []).map((c) => c.title), ...(sources || []).flatMap((s) => [s.body, s.citation])].map(str).join('\n');
  }

  /**
   * missing: the numbers with no source. claims: every number that needs one. own: those the text does not
   * have. from: "your selected text" or "this section". Every missing one has its line; one with a source
   * only when it is the value of Key numbers or the number of a Bar chart. A number in a sentence marked
   * Verify is in the text and has no source there, so the line never says that it is not in the text.
   * → [{ text, path, where, ok, line, target }]   target: the entry "Remove this number" takes, or null
   */
  function numberLines(d, { missing, claims, own, from }) {
    const key = (x) => JSON.stringify([x.place, x.text]);
    const no = new Set(missing.map(key)), notInText = new Set(own.map(key));
    const target = (p) => {
      const t = p[0] !== 'items' ? null : d.type === 'numbers' ? ['items', p[1]] : d.type === 'bars' && p[1] === 'bars' ? ['items', 'bars', p[2]] : null;
      return t && !removeOff(d, t) ? t : null;
    };
    const line = (x, ok) => ({ text: x.text, path: x.place, where: nameOf(d, x.place), ok, line: ok ? `from ${notInText.has(key(x)) ? '02 Research' : from}` : `no source in ${from} or 02 Research`, target: ok ? null : target(x.place) });
    const good = claims.filter((x) => x.place[x.place.length - 1] === 'value' && !no.has(key(x)));
    const order = (r) => { const e = entryAt(d, r.path); return e < 0 ? 1e6 + (r.path[0] === 'alt' ? 2 : 1) : e; };
    return [...good.map((x) => line(x, true)), ...missing.map((x) => line(x, false))].sort((a, b) => order(a) - order(b));
  }

  /** Too tall for a page: the names of the two longest labels. */
  function longest(d) {
    return fields(d).filter((f) => f.path[0] === 'items' && f.kind === 'label' && str(f.value)).sort((a, b) => size(b.value) - size(a.value)).slice(0, 2).map((f) => f.name);
  }

  /** What the alt text speaks of: the type and the words, not the icons. */
  const altKey = (d) => words(d.type === 'icons' ? { type: d.type, items: labels(d) } : d);

  /**
   * "Figure 1.1", "Figure 1.2", …: the names of the figures of one section, when it has `count` of them.
   * chapters: the rows of outline_json. A draft that waits counts as it is on the screen of 06.
   */
  function sectionLabels(chapters, id, count) {
    const i = chapters.findIndex((c) => c.sections.some((s) => s.id === id));
    if (i < 0) return [];
    const first = F().numbering(chapters.map((c) => ({ kind: c.kind, sections: c.sections.map((s) => ({ figures: s.id === id ? count : s.draft_figures ?? s.figures ?? 0 })) })));
    const from = first[i][chapters[i].sections.findIndex((s) => s.id === id)];
    const own = chapters[i].kind === 'chapter' ? chapters.slice(0, i + 1).filter((c) => c.kind === 'chapter').length : null;
    return Array.from({ length: count }, (_, n) => F().label(own, from + n));
  }

  /** The name a figure gets at the place `at` of the open section's text md (null: its end). */
  function placeLabel(chapters, id, md, at) {
    const mine = F().find(md);
    const before = at === null || at === undefined ? mine.length : mine.filter((f) => f.start < at).length;
    return sectionLabels(chapters, id, mine.length + 1)[before] || '';
  }

  root.kdpFigureCardRules = Object.freeze({
    altKey, sectionLabels, placeLabel, draftOf, figureOf, title, short, countLine, nameOf, fields, set, size, fit, lengthWords, readNumber, addOff, removeOff, removeName, add, remove,
    typeOff, typeLine, switchTo, hidden, insertOff, isWork, changed, words, researchText, numberLines, entryAt, longest, count,
    addName: (d) => `Add ${WORDS[d.type][1]}`
  });
})(globalThis);
