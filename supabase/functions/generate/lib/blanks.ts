/* generate lib: blanks (E18). A blank is text in square brackets that says
   what the author must still write, for example "[Add one sentence about your
   own experience.]". part_draft writes them; part_improve must keep them as
   they are (C4). The rule is the plan's P-3: 3 to 200 characters on one line,
   no nested brackets, never "[Verify: no source]" (the source mark), never a
   Markdown link "[text](url)", and never an editor's mark from the allow-list
   ("[sic]", "[...]", "[emphasis added]"). "[T]he" (1 character) is not a blank.
   Part 4 copies this rule to js/blank-rules.js, with a parity test.
   lib.ts re-exports the public names. */

/** P-3: the blank pattern. Use with matchAll (it has the g flag). */
export const BLANK_RE = /\[(?!Verify: no source\])([^\[\]\n]{3,200})\](?!\()/g;

/** P-3: editor's marks in square brackets that are not blanks (any case, trimmed). */
export const BLANK_ALLOW = ["sic", "sic!", "...", "…", "emphasis added", "emphasis mine", "italics added", "italics mine"] as const;

export type Blank = { start: number; end: number; text: string };

/** The blanks of a Markdown text, in order: where each one starts and ends (the brackets included) and its text (inside the brackets). */
export function findBlanks(md: string): Blank[] {
  const out: Blank[] = [];
  for (const m of String(md ?? "").matchAll(BLANK_RE)) {
    const text = m[1];
    if ((BLANK_ALLOW as readonly string[]).includes(text.trim().toLowerCase())) continue;
    out.push({ start: m.index!, end: m.index! + m[0].length, text });
  }
  return out;
}

/** True when two texts have the same blanks, in the same order, with the same text. */
export function sameBlanks(a: string, b: string): boolean {
  const x = findBlanks(a).map((k) => k.text);
  const y = findBlanks(b).map((k) => k.text);
  return x.length === y.length && x.every((t, i) => t === y[i]);
}

/**
 * The text with each blank replaced by the plain word "blank" (part_draft's
 * drop rules never read what is inside a blank). A blank whose text ends a
 * sentence ("[Add one sentence.]") becomes "blank.", so the next word still
 * starts a sentence.
 */
export function withoutBlanks(md: string): string {
  const s = String(md ?? "");
  let out = "";
  let at = 0;
  for (const b of findBlanks(s)) {
    out += s.slice(at, b.start) + (/[.!?]\s*$/.test(b.text) ? "blank." : "blank");
    at = b.end;
  }
  return out + s.slice(at);
}
