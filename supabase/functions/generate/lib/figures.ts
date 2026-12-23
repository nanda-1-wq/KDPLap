/* generate lib: figures in a section's text (v4 Create image, Part 4).
   The Deno copy of js/shared/figures.js: the line rule of 0045, drop, the strict
   check, the limits. The reasons are written there; this file holds the same rules
   and nothing else (tests/figures-server.test.js runs both on the same cases).
   Two rules live only here:
     dropCut        drop, for a text that was cut to a number of characters (Improve's before and after)
     withoutTokens  a figure line the AI wrote, whole or in pieces, never becomes section text
   No figure code in any AI prompt: every prompt that holds a section's text takes drop or dropCut. */

// As md_figure_count (0045) and js/shared/figures.js have it, letter for letter.
export const PATTERN = String.raw`^[ \t]*\{\{figure:([a-z])\.[A-Za-z0-9_-]+\}\}[ \t]*$`;
// A line ends at \n only, as in Postgres: never at \r, U+2028 or U+2029, so no "m" flag.
const LINE = new RegExp(`(?<![^\\n])${PATTERN.slice(1, -1)}(?![^\\n])`, "g");
const OPEN = "{{figure:";

type Range = { readonly min: number; readonly max: number };
export const LIMITS = {
  steps: { min: 2, max: 8 }, cycle: { min: 2, max: 6 },
  comparison: { min: 1, max: 5, cols: { min: 2, max: 4 } },   // rows under the header
  timeline: { min: 2, max: 10 }, tree: { min: 2, max: 12 }, matrix: { min: 4, max: 4 },
  pyramid: { min: 2, max: 5 }, venn: { min: 2, max: 3 },
  bars: { min: 2, max: 8 }, numbers: { min: 1, max: 4 }, icons: { min: 2, max: 6 },
} as const;
export type FigureType = keyof typeof LIMITS;
export const LABEL = { warn: 40, max: 80 } as const;
export const CAPS = { token: 8000, perSection: 5, when: 24, value: 12, unit: 12, icon: 40, caption: 200, alt: 500, number: 1e9 } as const;
export const TYPES = {
  diagram: ["steps", "cycle", "comparison", "timeline", "tree", "matrix", "pyramid", "venn"],
  infographic: ["bars", "numbers", "icons"],
} as const satisfies Record<string, readonly FigureType[]>;
export const NAMES: Record<FigureType, string> = {
  steps: "Steps", cycle: "Cycle", comparison: "Comparison", timeline: "Timeline", tree: "Tree", matrix: "Matrix 2×2",
  pyramid: "Pyramid", venn: "Venn", bars: "Bar chart", numbers: "Key numbers", icons: "Icon list",
};

export type TreeBox = { label: string; children: string[] };
export type FigureItems = {
  steps: string[]; cycle: string[]; matrix: string[]; pyramid: string[]; venn: string[];
  comparison: string[][];
  timeline: { when: string; label: string }[];
  tree: TreeBox[];
  bars: { unit: string; bars: { label: string; value: number }[] };
  numbers: { value: string; label: string }[];
  icons: { icon: string; label: string }[];
};
export type Figure = { [T in FigureType]: { v: 1; kind: "drawing"; type: T; items: FigureItems[T]; caption: string; alt: string } }[FigureType];
export type FigureError = "shape" | "version" | "kind" | "type" | "count" | "long" | "number" | "size";

const text = (md: unknown): string => (typeof md === "string" ? md : "");

/* ── The line ── */

export type FigureLine = { start: number; end: number; lineStart: number; lineEnd: number; origin: string; token: string };

export function find(md: unknown): FigureLine[] {
  const t = text(md);
  if (!t.includes(OPEN)) return [];
  return [...t.matchAll(LINE)].map((m) => {
    const token = m[0].trim();
    const start = m.index! + m[0].indexOf(OPEN);
    return { start, end: start + token.length, lineStart: m.index!, lineEnd: m.index! + m[0].length, origin: m[1], token };
  });
}

export const count = (md: unknown, origin?: string | null): number =>
  find(md).filter((f) => origin === undefined || origin === null || f.origin === origin).length;

/** The figure lines go, each with one blank line. Text right above and right below it stays two paragraphs. */
export function drop(md: unknown): string {
  const t = text(md);
  const found = find(t);
  if (!found.length) return t;
  const at = new Set(found.map((f) => f.lineStart));
  const blank = (l: string | undefined) => l === undefined || /^[ \t\r]*$/.test(l);
  const out: string[] = [];
  const lines = t.split("\n");
  let from = 0, skip = false;
  lines.forEach((line, i) => {
    const fig = at.has(from);
    from += line.length + 1;
    if (!fig) {
      if (skip && blank(line)) { skip = false; return; }
      skip = false;
      out.push(line);
      return;
    }
    const before = blank(out[out.length - 1]), after = blank(lines[i + 1]);
    if (!before && !after) out.push("");            // "A, figure, B" → two paragraphs
    else if (before && i + 1 >= lines.length) { if (out.length) out.pop(); }
    else if (before && after) skip = true;          // the blank line after it goes too
  });
  return out.join("\n");
}

/** drop, and the half of a figure line that a cut left at the start or the end. */
export const dropCut = (md: string): string =>
  drop(md).replace(/^[ \t]*[A-Za-z0-9_.:-]{8,}\}\}[ \t]*(?:\n\s*|$)/, "").replace(/\{\{figure:[^\s}]*$/, "");

const WRITTEN = /\{\{[ \t]*figure[ \t]*:/i;
const WRITTEN_WHOLE = /(?<![ \t])([ \t]*)\{\{[ \t]*figure[ \t]*:[^{}\n]*\}\}(?=(\w?))/gi;
const WRITTEN_CUT = /(?<![ \t])[ \t]*\{\{[ \t]*figure[ \t]*:[ \t]*\S*/gi;
/** A line with only its mark left: "- ", "## ", "3. ", "**". */
const BARE = /^\s*(?:#{1,6}|[-+*>]|\d{1,9}[.)])?[\s*_]*$/;

/**
 * An AI reply without any figure code: on its own line, inside a sentence, cut
 * short, or with other spaces and capitals. Again until nothing is left, because
 * taking one out can join the two halves of another. A text without one is
 * returned as it is.
 */
export function withoutTokens(md: string): string {
  if (!WRITTEN.test(md)) return md;
  return md.split("\n").map((line) => {
    if (!WRITTEN.test(line)) return line;
    let l = line;
    for (let i = 0; WRITTEN.test(l); i++) {
      const whole = i < 50 ? l.replace(WRITTEN_WHOLE, (_m, space: string, next: string) => (space && next ? " " : "")) : l;
      l = whole !== l ? whole : l.replace(WRITTEN_CUT, "");
    }
    return BARE.test(l) ? "" : l;
  }).join("\n");
}

/* ── The strict check ── */

export function clean(s: string): string {
  return s.replace(/[\t\n\v\f\r\u0085\u2028\u2029]+/g, " ")
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u001F\u007F-\u009F\uFEFF\uFFFE\uFFFF]/g, "")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
    .replace(/ {2,}/g, " ").trim();
}

class Refused extends Error {
  constructor(readonly code: FigureError) { super(code); }
}
const no = (code: FigureError): never => { throw new Refused(code); };
const size = (s: string) => [...s].length;
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function str(v: unknown, max: number): string {
  if (typeof v !== "string") return no("shape");
  const s = clean(v);
  return size(s) > max ? no("long") : s;
}
const label = (v: unknown) => str(v, LABEL.max);
/** o has exactly these keys. */
function only(o: unknown, keys: string[]): Record<string, unknown> {
  if (!o || typeof o !== "object" || Array.isArray(o)) return no("shape");
  if (Object.keys(o).length !== keys.length || !keys.every((k) => has(o, k))) return no("shape");
  return o as Record<string, unknown>;
}
function list<T>(v: unknown, lim: Range, each: (x: unknown) => T): T[] {
  if (!Array.isArray(v)) return no("shape");
  if (v.length < lim.min || v.length > lim.max) return no("count");
  return Array.from(v, (x) => each(x));
}
const labels = (type: FigureType) => (v: unknown) => list(v, LIMITS[type], label);
const boxes = (tops: TreeBox[]) => tops.reduce((n, t) => n + 1 + t.children.length, 0);
/** 0 to a billion with at most 2 decimals. */
function number(v: unknown): number {
  if (typeof v !== "number") return no("shape");
  if (!(v >= 0 && v <= CAPS.number) || Number(v.toFixed(2)) !== v) return no("number");
  return v + 0;   // -0 → 0
}

const READ: { [T in FigureType]: (v: unknown) => FigureItems[T] } = {
  steps: labels("steps"), cycle: labels("cycle"), matrix: labels("matrix"), pyramid: labels("pyramid"), venn: labels("venn"),
  comparison(v) {
    const L = LIMITS.comparison;
    const rows = list(v, { min: L.min + 1, max: L.max + 1 }, (row) => list(row, L.cols, label));
    return rows.some((r) => r.length !== rows[0].length) ? no("shape") : rows;
  },
  timeline: (v) => list(v, LIMITS.timeline, (x) => { const o = only(x, ["when", "label"]); return { when: str(o.when, CAPS.when), label: label(o.label) }; }),
  tree(v) {
    const L = LIMITS.tree;
    const tops = list(v, { min: 1, max: L.max }, (x) => { const o = only(x, ["label", "children"]); return { label: label(o.label), children: list(o.children, { min: 0, max: L.max }, label) }; });
    const n = boxes(tops);
    return n < L.min || n > L.max ? no("count") : tops;
  },
  bars(v) {
    const o = only(v, ["unit", "bars"]);
    return { unit: str(o.unit, CAPS.unit), bars: list(o.bars, LIMITS.bars, (x) => { const b = only(x, ["label", "value"]); return { label: label(b.label), value: number(b.value) }; }) };
  },
  numbers: (v) => list(v, LIMITS.numbers, (x) => { const o = only(x, ["value", "label"]); return { value: str(o.value, CAPS.value), label: label(o.label) }; }),
  icons: (v) => list(v, LIMITS.icons, (x) => {
    const o = only(x, ["icon", "label"]);
    if (typeof o.icon !== "string" || o.icon.length > CAPS.icon || !/^[a-z0-9-]*$/.test(o.icon)) return no("shape");
    return { icon: o.icon, label: label(o.label) };
  }),
};

function read(o: unknown): Figure {
  if (!o || typeof o !== "object" || Array.isArray(o)) return no("shape");
  const f = o as Record<string, unknown>;
  if (f.v !== 1) return no("version");
  if (f.kind !== "drawing") return no("kind");
  only(f, ["v", "kind", "type", "items", "caption", "alt"]);
  if (typeof f.type !== "string" || !has(READ, f.type)) return no("type");
  const type = f.type as FigureType;
  return { v: 1, kind: "drawing", type, items: READ[type](f.items), caption: str(f.caption, CAPS.caption), alt: str(f.alt, CAPS.alt) } as Figure;
}

/** The length of the figure's token: OPEN, the origin letter, ".", the base64url of its JSON, "}}". */
const tokenLength = (f: Figure) => OPEN.length + 2 + Math.ceil(new TextEncoder().encode(JSON.stringify(f)).length * 4 / 3) + 2;

/** The clean copy of a figure, or why it is none. The browser's check gives the same (Insert, Part 5). */
export function check(figure: unknown): { figure: Figure; error: null } | { figure: null; error: FigureError } {
  try {
    const f = read(figure);
    return tokenLength(f) > CAPS.token ? { figure: null, error: "size" } : { figure: f, error: null };
  } catch (e) { return { figure: null, error: e instanceof Refused ? e.code : "shape" }; }
}

/** How many entries a figure has, to compare with LIMITS: a table's rows under its header, a tree's boxes. */
export function entries(f: Figure): number {
  if (f.type === "comparison") return f.items.length - 1;
  if (f.type === "tree") return boxes(f.items);
  return f.type === "bars" ? f.items.bars.length : f.items.length;
}
