/* generate lib: numbers in a figure that have no source (v4 Create image, Part 4).
   The Deno copy of js/shared/figure-numbers.js, line for line: the list of number
   words, what is the same number and what is never a claim are written there.
   tests/figure-numbers.test.js runs both on the same cases.
   Not lib/numbers.ts: that rule reads sentences and leaves out numbers that make no
   claim ("5 breaths"); a label is no sentence, and in a figure every number needs a
   source. Only its sentence rule and its marker are used here. Its files and the
   older stages do not change. */

import type { Figure } from "./figures.ts";
import { MARKER, sentencesOf } from "./numbers.ts";

const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const SCALE: Record<string, number> = { dozen: 12, hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };
const SHORT: Record<string, number> = { k: 1e3, K: 1e3, M: 1e6, bn: 1e9 };
const ORDINAL = "first second third fourth fifth sixth seventh eighth ninth tenth".split(" ");
const UNIT = "(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?|decades?|centur(?:y|ies))";
const SCALES = Object.keys(SCALE).join("|");

const WORD = `(?:${[...SMALL, ...TENS].join("|")}|${SCALES})`;
const PHRASE = new RegExp(`\\b(?:an?[ \\t-]{1,3}(?=(?:${SCALES})\\b))?${WORD}(?:[ \\t-]{1,3}(?:and[ \\t]{1,3})?${WORD})*\\b`, "gi");
const CODE = /(?<![\p{L}\p{N}])[A-Za-z]+\d[A-Za-z0-9]*/gu;
const CLOCK = /(?<![\d:.,])(\d{1,2}):(\d{2})(?![\d:])/g;
const SLASH = /(?<![\d/.,])(\d{1,4})\/(\d{1,4})(?![\d/])/g;
const MIXED = /(?:(\d{1,4}) ?)?([\u00BC-\u00BE])/g;
const DIGITS = /\d+(?:,\d{3})+(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?/g;
const FRACTION = /\b(?:(half a dozen)|(half an hour|half[ -]hour)|(?:(?:an?|one)[ -])?(half)|(an?|one|three)[ -](quarters?)|(an?|one|two)[ -](thirds?))\b/gi;
const HOUR_HALF = /\b(?:an|one) hour and a half\b/gi;
const VAGUE = /\b(?:tens|dozens|hundreds|thousands|millions|billions)\b/gi;
const GIVES = new RegExp(`\\b(?:(once)|(twice)|(${ORDINAL.join("|")})|an?[ -](?=${UNIT}\\b))`, "gi");

const AFTER_SHORT = /^(?:bn|[kKM])(?![\p{L}\p{N}])/u;
const AFTER_SCALE = new RegExp(`^[ \\t-]{1,3}(${SCALES})\\b`, "i");
const AFTER_HALF = /^ and (?:a|one) half\b/i;
const AFTER_PERCENT = /^(?: ?%|[ \t-]{1,3}per ?cent\b)/i;
const AFTER_ONE = new RegExp(`^[ \\t-]{1,3}(?:minutes?|hours?|weeks?|months?|years?|decades?|centur(?:y|ies))\\b`, "i");
const UNIT_AFTER = new RegExp(`^[ \\t-]{1,3}${UNIT}\\b`, "i");
const RATIO = /^ (?:(in)|out of) (?:every )?$/i;
const RANGE = /^ ?(?:-|to|or|and) ?$/i;
const OF_AFTER = /^ (?:of|the|an?|all|my|your|our|their|his|her|its)\b/i;
const HALF_BEFORE = /\b(?:first|second|other|last|top|bottom|upper|lower|left|right|this|that|each|either) $/i;

/** The same length, so every offset stays: other digits, percent signs, spaces and dashes as plain ones. */
const plain = (s: unknown): string => String(s || "")
  .replace(/[\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/g, (c) => String(c.charCodeAt(0) & 15))
  .replace(/[\u066A\uFF05]/g, "%").replace(/\u066B/g, ".").replace(/\u066C/g, ",")
  .replace(/[\u00A0\u2000-\u200A\u202F\u3000]/g, " ").replace(/[\u2010-\u2015\u2212]/g, "-");

const pct = (v: number) => `${v}%`;
/** 3 of 4 → 75%. 1 of 3 has no short percent, 24 of 7 is no part: "1/3", "24/7". */
function part(a: number, b: number): string {
  const p = a * 1000 / b;
  return b > 0 && a <= b && Number.isInteger(p) ? pct(p / 10) : `${a}/${b}`;
}

/** The numbers of one run of number words: "two hundred and fifty" is one, "two three" are two. */
function phrase(s: string, base: number): { at: number; end: number; value: number; one: boolean }[] {
  const out: { at: number; end: number; value: number; one: boolean }[] = [];
  let total = 0, cur = 0, last = "", at = 0, end = 0, and = false;
  const emit = () => {
    if (last && last !== "a") out.push({ at, end, value: total + cur, one: s.slice(at - base, end - base).toLowerCase() === "one" });
    total = 0; cur = 0; last = ""; and = false;
  };
  for (const m of s.matchAll(/[a-z]+/gi)) {
    const w = m[0].toLowerCase();
    if (w === "and") { and = true; continue; }
    const kind = w === "a" || w === "an" ? "a" : w === "hundred" || w === "dozen" ? w : w in SCALE ? "big"
      : TENS.includes(w) ? "tens" : SMALL.indexOf(w) % 10 === 0 || SMALL.indexOf(w) > 9 ? "teen" : "unit";
    const joins = kind === "a" ? false
      : kind === "unit" ? (last === "tens" && !and) || last === "hundred" || last === "big"
      : kind === "teen" || kind === "tens" ? last === "hundred" || last === "big"
      : last !== "" && last !== "big" && last !== "dozen" && !and && (kind !== "hundred" || cur < 100);
    if (!joins) emit();
    and = false;
    if (!last) {
      if (kind === "hundred" || kind === "dozen" || kind === "big") continue;
      at = base + m.index!;
    }
    if (kind === "a") cur = 1;
    else if (kind === "hundred" || kind === "dozen") cur *= SCALE[w];
    else if (kind === "big") { total += cur * SCALE[w]; cur = 0; }
    else cur += kind === "tens" ? 20 + 10 * TENS.indexOf(w) : SMALL.indexOf(w);
    last = kind;
    end = base + m.index! + m[0].length;
  }
  emit();
  return out;
}

/** A number of a text. claims: a source needs one of these keys (none: no source needed). gives: what it brings as a source. */
export type FigureNumber = { raw: string; at: number; end: number; value: number | null; claims: string[]; gives: string[] };
type Base = { at: number; end: number; value: number; one?: boolean; digits?: boolean; half?: boolean; pct?: boolean; scale?: number };

/** Every number of a text, in order. */
export function numbers(text: unknown): FigureNumber[] {
  const t = plain(text);
  const raw = String(text || "");
  if (!/[\d\u00BC-\u00BE]|[a-z]{3}/i.test(t)) return [];
  const used = new Uint8Array(t.length);
  const found: { at: number; end: number; value?: number | null; claims: string[]; gives: string[] }[] = [];
  const free = (at: number, end: number) => used.subarray(at, end).indexOf(1) < 0;
  const take = (m: RegExpMatchArray, claims: string[], gives?: string[]) => {
    const at = m.index!, end = at + m[0].length;
    if (!free(at, end)) return;
    used.fill(1, at, end);
    found.push({ at, end, claims, gives: gives || claims });
  };
  for (const m of t.matchAll(CODE)) take(m, [m[0].toLowerCase()]);
  for (const m of t.matchAll(CLOCK)) take(m, [m[2] === "00" ? String(Number(m[1])) : `${Number(m[1])}:${m[2]}`]);
  for (const m of t.matchAll(SLASH)) { const k = part(Number(m[1]), Number(m[2])); take(m, [k], [k, String(Number(m[1])), String(Number(m[2]))]); }
  for (const m of t.matchAll(MIXED)) {
    const q = m[2].charCodeAt(0) - 0xBB;
    take(m, m[1] ? [String(Number(m[1]) + q / 4)] : [pct(q * 25), String(q / 4)]);
  }
  for (const m of t.matchAll(HOUR_HALF)) take(m, ["1.5", "90"]);
  for (const m of t.matchAll(FRACTION)) {
    const end = m.index! + m[0].length;
    if (m[1]) take(m, ["6"]);
    else if (m[2]) take(m, [], ["30", "50%", "0.5"]);
    else if (m[3]) {
      if (/ and $/i.test(t.slice(Math.max(0, m.index! - 5), m.index))) continue;
      const claim = OF_AFTER.test(t.slice(end, end + 12)) && !HALF_BEFORE.test(t.slice(Math.max(0, m.index! - 12), m.index));
      take(m, claim ? ["50%", "0.5"] : [], ["50%", "0.5"]);
    } else if (m[4]) take(m, [/three/i.test(m[4]) ? "75%" : "25%"]);
    else {
      const two = /two/i.test(m[6]);
      take(m, two || /one/i.test(m[6]) || /^ of\b/i.test(t.slice(end, end + 4)) ? [two ? "2/3" : "1/3"] : [], [two ? "2/3" : "1/3", "3"]);
    }
  }
  for (const m of t.matchAll(VAGUE)) take(m, [m[0].toLowerCase()]);

  const base: Base[] = [];
  for (const m of t.matchAll(DIGITS)) base.push({ at: m.index!, end: m.index! + m[0].length, value: Number(m[0].replace(/,/g, "")), digits: true });
  for (const m of t.matchAll(PHRASE)) base.push(...phrase(m[0], m.index!));
  const list = base.filter((b) => free(b.at, b.end)).sort((a, b) => a.at - b.at);
  for (const b of list) {
    const next = () => t.slice(b.end, b.end + 24);
    const scale = () => {
      const s = b.digits ? AFTER_SHORT.exec(next()) : null;
      const m = s || (b.digits || b.half ? AFTER_SCALE.exec(next()) : null);
      if (!m) return;
      b.scale = s ? SHORT[s[0]] : SCALE[m[1].toLowerCase()];
      b.value = Number((b.value * b.scale).toPrecision(15));
      b.end += m[0].length;
    };
    scale();
    const h = Number.isInteger(b.value) ? AFTER_HALF.exec(next()) : null;
    if (h) { b.value += 0.5; b.end += h[0].length; b.half = true; scale(); }
    const p = AFTER_PERCENT.exec(next());
    if (p) { b.pct = true; b.end += p[0].length; }
  }
  for (let i = 0; i < list.length; i++) {
    const b = list[i], n: Base | undefined = list[i + 1];
    const between = n && n.at - b.end < 20 ? t.slice(b.end, n.at) : "";
    const r = n && !b.pct && !n.pct ? RATIO.exec(between) : null;
    if (r && b.value <= n.value && n.value <= 1000 && !(r[1] && UNIT_AFTER.test(t.slice(n.end, n.end + 12)))) {
      const k = part(b.value, n.value);
      found.push({ at: b.at, end: n.end, claims: [k], gives: [k, String(b.value), String(n.value)] });
      i++;
      continue;
    }
    const keys = [b.pct ? pct(b.value) : String(b.value)];
    if (n && RANGE.test(between)) {
      if (n.pct && !b.pct) keys.push(pct(b.value));
      else if (n.scale && !b.scale) keys.push(String(b.value * n.scale));
    }
    const word = b.one && !b.pct && !AFTER_ONE.test(t.slice(b.end, b.end + 12));
    found.push({ at: b.at, end: b.end, value: b.pct ? null : b.value, claims: word ? [] : keys, gives: keys });
  }
  for (const m of t.matchAll(GIVES)) {
    if (/^an?/i.test(m[0]) && !free(m.index!, m.index! + m[0].length)) continue;   // "half an hour" is not 1 hour
    const second = m[3] && /second/i.test(m[3]) && /\b(?:an?|per|each|every) $/i.test(t.slice(Math.max(0, m.index! - 6), m.index));
    if (!second) found.push({ at: m.index!, end: m.index! + m[0].length, claims: [], gives: [String(m[2] ? 2 : m[3] ? ORDINAL.indexOf(m[3].toLowerCase()) + 1 : 1)] });
  }
  return found.sort((a, b) => a.at - b.at || a.end - b.end)
    .map((x) => ({ raw: raw.slice(x.at, x.end), at: x.at, end: x.end, value: x.value ?? null, claims: x.claims, gives: x.gives }));
}

/* ── A figure ── */

const STEP_BEFORE = /\b(?:step|stage|phase|part|level|box|circle|item|point|number|no\.) ?#?$/i;
const NOUNS = "steps?|stages?|phases?|parts?|levels?|layers?|circles?|boxes|bars?|columns?|rows?|options?|items?|points?|numbers?|icons?|quadrants?|squares?|dates?|events?|branches|groups?|areas?|entries|labels?|figures?|types?|kinds?|ways?|ideas?|things?|moves?|sets?|sections?|segments?|techniques?|practices?|methods?|exercises?|habits?|tips?";
const COUNT_AFTER = new RegExp(`^(?:,?[ -](?!(?:of|in|for|to|at|on|per|${UNIT})\\b)[\\p{L}-]+){0,2}?[ -](?:${NOUNS})\\b`, "iu");
const BY_AFTER = /^ ?-?(?:x|×|by)(?![a-z])/i, BY_BEFORE = /(?:x|×|by)[ -]?$/i;
const PERCENT = /%|\bper ?cent/i;

/** What the figure itself counts: its entries, rows, columns, boxes. */
function counts(f: Figure): number[] {
  if (f.type === "comparison") return [f.items.length - 1, f.items.length, f.items[0].length, f.items[0].length - 1];
  if (f.type === "tree") {
    const v = f.items;
    return [2, v.length, v.reduce((n, x) => n + 1 + x.children.length, 0), v.reduce((n, x) => n + x.children.length, 0), ...v.map((x) => x.children.length)];
  }
  if (f.type === "matrix") return [2, 4];
  return [f.type === "bars" ? f.items.bars.length : f.items.length];
}

function valueText(value: number, unit: string): string {
  const n = value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (!unit) return n;
  return /^[$£€¥]$/.test(unit) ? `${unit}${n}` : unit === "%" ? `${n}%` : `${n} ${unit}`;
}

export type Place = (string | number)[];
/** A number of the figure with no source: its text, and where it is, from the figure down. */
export type UnsourcedNumber = { text: string; place: Place };
type Entry = { x: FigureNumber; text: string };
type About = { index?: number; about?: boolean; percent?: boolean };

/** A source without its stars and without the sentences marked "[Verify: no source]". The stars go first: they hide a sentence's end. */
function sourced(s: unknown): string {
  const t = String(s || "").replace(/\*/g, "");
  if (!t.includes(MARKER)) return t;
  return t.split("\n").map((line) => sentencesOf(line).filter((p) => !p.includes(MARKER)).join("")).join("\n");
}

/** The numbers of a clean figure that no source has. Reported, never changed. */
export function unsourced(figure: Figure, sources: readonly unknown[]): UnsourcedNumber[] {
  const known = new Set<string>();
  for (const s of sources || []) for (const x of numbers(sourced(s))) for (const k of x.gives) known.add(k);
  const out: UnsourcedNumber[] = [];
  const own = counts(figure);
  const report = (list: Entry[], place: Place, o: About) => {
    const seen = new Set<string>();
    for (const { x, text } of list) {
      const t = plain(text);
      const before = t.slice(Math.max(0, x.at - 12), x.at), after = t.slice(x.end, x.end + 48);
      if (!x.claims.length) continue;
      const n = x.value;
      if (n !== null && o.index === n && (STEP_BEFORE.test(before) || (x.at === 0 && /^[.):] ?/.test(after)))) continue;
      if (n !== null && o.about) {
        if (STEP_BEFORE.test(before) && Number.isInteger(n) && n >= 1 && n <= own[0]) continue;
        if (own.includes(n) && COUNT_AFTER.test(after)) continue;
        if (figure.type === "matrix" && n === 2 && (BY_AFTER.test(after) || BY_BEFORE.test(before))) continue;
      }
      const claims = o.percent && n !== null ? [pct(n)] : x.claims;
      if (claims.some((k) => known.has(k)) || seen.has(claims[0])) continue;
      seen.add(claims[0]);
      out.push({ text: x.raw, place });
    }
  };
  const read = (text: string): Entry[] => numbers(text).map((x) => ({ x, text }));
  const field = (text: string, place: Place, o: About = {}) => report(read(text), place, o);

  if (figure.type === "comparison") {
    const v = figure.items;
    v.forEach((row, r) => row.forEach((cell, c) => field(cell, ["items", r, c], { index: r, percent: r > 0 && (PERCENT.test(plain(v[0][c])) || (c > 0 && PERCENT.test(plain(row[0])))) })));
  } else if (figure.type === "timeline") {
    figure.items.forEach((x, i) => { field(x.when, ["items", i, "when"], { index: i + 1 }); field(x.label, ["items", i, "label"], { index: i + 1 }); });
  } else if (figure.type === "tree") {
    figure.items.forEach((x, i) => {
      field(x.label, ["items", i, "label"], { index: i + 1 });
      x.children.forEach((c, j) => field(c, ["items", i, "children", j], { index: j + 1 }));
    });
  } else if (figure.type === "bars") {
    const v = figure.items;
    v.bars.forEach((b, i) => {
      field(b.label, ["items", "bars", i, "label"], { index: i + 1 });
      const text = valueText(b.value, v.unit), lead = /^[$£€¥]/.test(text) ? 1 : 0;
      report(numbers(text).filter((x) => x.at === lead).map((x) => ({ x: { ...x, raw: text }, text })), ["items", "bars", i, "value"], {});
    });
    field(v.unit, ["items", "unit"]);
  } else if (figure.type === "numbers") {
    // Two fields read as one text ("80%" and "of readers"): a number belongs to the field it starts in.
    figure.items.forEach((x, i) => {
      const all = read(`${x.value} ${x.label}`);
      report(all.filter((e) => e.x.at < x.value.length), ["items", i, "value"], {});
      report(all.filter((e) => e.x.at > x.value.length), ["items", i, "label"], {});
    });
  } else if (figure.type === "icons") {
    figure.items.forEach((x, i) => field(x.label, ["items", i, "label"], { index: i + 1 }));
  } else figure.items.forEach((x, i) => field(x, ["items", i], { index: i + 1 }));
  field(figure.caption, ["caption"], { about: true });
  field(figure.alt, ["alt"], { about: true });
  return out;
}
