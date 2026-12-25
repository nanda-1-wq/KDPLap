/* ═══════════════════════════════════════════════════
   NicheInk · figures in Compare versions (v4 Create image, Part 6b2)
   /js/figures/compare.js   (pure, no DOM; used by js/book-write.js; tested by tests/figure-compare.test.js)

   Compare shows a figure as its caption and its labels (kdpMarkdown.toPlain), so the word by word part
   cannot show a change of the alt text or of the type. These lines say it, in plain words.

   kdpFigureCompare.changes(oldMd, nowMd, { was, now }) → [{ text, old?, now? }], in the order of the new text,
     then what was removed. [] : the figures are the same.
     was, now: the names of the figures in each text ("Figure 1.2"), in order.

   Which old figure is which new one: the figures that did not change hold their place, and what is left between
   them is paired in order when it still has something in common. No pair: it was removed, or it was added.
   A change of only the caption or the labels is not repeated here: the word by word part shows it.
   Never the code of a figure.
═══════════════════════════════════════════════════ */

(function (root) {
  'use strict';

  const F = () => root.kdpFigures;
  const SAME = 1000;

  /** Everything we know of the figures of one text. */
  const read = (md, names) => F().numbered(md, null).map((f, i) => ({
    token: f.token, origin: f.origin, figure: f.figure, words: F().words(f.token), name: (names || [])[i] || `Figure ${i + 1}`
  }));

  const bag = (s) => new Set(String(s).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);

  /** How much two figures have in common: SAME, 0 (nothing), or between them. */
  function score(a, b) {
    if (a.token === b.token) return SAME;
    if (!a.figure || !b.figure) return 0;
    if (a.words === b.words) return 100;
    const x = bag(a.words), y = bag(b.words), both = [...x].filter((w) => y.has(w)).length;
    const part = Math.round((90 * both) / Math.max(1, x.size, y.size));
    const alt = a.figure.alt === b.figure.alt || (a.figure.caption && a.figure.caption === b.figure.caption);
    return alt ? Math.max(50, part) : part >= 30 ? part : 0;
  }

  /** The best pairs that keep the order: [[i, j], …]. */
  function align(a, b) {
    const best = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
      const s = score(a[i], b[j]);
      best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], s ? s + best[i + 1][j + 1] : 0);
    }
    const out = [];
    for (let i = 0, j = 0; i < a.length && j < b.length;) {
      const s = score(a[i], b[j]);
      if (s && best[i][j] === s + best[i + 1][j + 1]) out.push([i++, j++]);
      else if (best[i][j] === best[i + 1][j]) i++;
      else j++;
    }
    return out;
  }

  /** One figure changed: its lines. */
  function lines(a, b) {
    if (a.token === b.token) return [];
    const at = b.name, x = a.figure, y = b.figure;
    if (!x || !y) return [{ text: `${at} changed. One of the two can’t be read.` }];
    const out = [];
    if (x.type !== y.type) out.push({ text: `${at}: ${F().NAMES[x.type]} → ${F().NAMES[y.type]}` });
    if (x.alt !== y.alt) out.push({ text: `${at}: the alt text changed`, old: x.alt, now: y.alt });
    // An icon, or the order of a tree: the words can be the same.
    else if (x.type === y.type && a.words === b.words && JSON.stringify(x.items) !== JSON.stringify(y.items)) out.push({ text: `${at}: the drawing changed, its words did not` });
    if (!out.length && a.words === b.words) out.push({ text: `${at} changed, its words did not` });
    return out;
  }

  /** "Steps, “Sit and rest”": what a figure is, without its number. */
  function what(f) {
    if (!f.figure) return 'a figure that can’t be read';
    const first = f.words.split('\n')[0];
    return `${F().NAMES[f.figure.type]}${first && first !== F().NAMES[f.figure.type] ? `, “${first}”` : ''}`;
  }

  function changes(oldMd, nowMd, { was, now } = {}) {
    const a = read(oldMd, was), b = read(nowMd, now), out = [];
    const old = new Map(align(a, b).map(([i, j]) => [j, i])), used = new Set(old.values()), moved = new Set();
    // Out of order: the same figure at another place.
    b.forEach((f, j) => {
      if (old.has(j)) return;
      const i = a.findIndex((x, k) => !used.has(k) && x.token === f.token);
      if (i >= 0) { used.add(i); old.set(j, i); moved.add(j); }
    });
    b.forEach((f, j) => {
      if (moved.has(j)) out.push({ text: `${f.name} has another place. It was ${a[old.get(j)].name}.` });
      else if (old.has(j)) out.push(...lines(a[old.get(j)], f));
      else out.push({ text: `${f.name} was added: ${what(f)}` });
    });
    a.forEach((f, i) => { if (!used.has(i)) out.push({ text: `${f.name} of the old text was removed: ${what(f)}` }); });
    return out;
  }

  root.kdpFigureCompare = Object.freeze({ changes });
})(globalThis);
