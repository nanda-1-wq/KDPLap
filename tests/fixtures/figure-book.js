// Made-up books with figures in their text, for the Print PDF (v4 Create image, Part 8a). Never a real book.
// Needs js/shared/figures.js and tests/fixtures/figure-sheet.js loaded before it. Used by tests/figures-print.test.js,
// tests/browser/figures/t-book*.mjs and make-sheet-8a.mjs.
//   prose(i, n)       n sentences of plain text, always the same for the same i
//   token(figure)     its figure line; throws when kdpFigures.check says no
//   allTypes(figs)    chapters: an Introduction, 3 chapters and a Conclusion, one figure after each second paragraph
//   hard()            chapters: the places of the prompt's A5, one chapter for each, named by its title
//   WANT(figs)        the numbers that allTypes prints, in order

const SENTENCES = [
  "A small plan is easier to keep than a large one.",
  "Most of the work happens before you sit down, when you choose the time and the place.",
  "Pick one evening this week and treat it as a trial, not as a promise.",
  "You will learn more from seven short sessions than from one long afternoon.",
  "Keep the book open on the table, and put the pen on top of it.",
  "If a day goes wrong, do the smallest task and call it done.",
  "The next morning, read the page again and say it in your own words.",
  "Nobody needs a perfect week to make progress.",
  "Write the time next to the task, so that you do not have to decide twice.",
  "After a month, look back at the notes and keep only what helped.",
  "A friend who asks how it went is worth more than any app.",
  "Tired readers skim, so stop while the words are still clear.",
];
export const prose = (i, n = 4) => Array.from({ length: n }, (_, k) => SENTENCES[(i * 5 + k * 7) % SENTENCES.length]).join(" ");

export function token(figure, origin = "m") {
  const t = globalThis.kdpFigures.encode(figure, origin);
  if (!t) throw new Error(`not a figure: ${JSON.stringify(figure).slice(0, 80)}`);
  return t;
}

const TITLES = ["Start small", "Ten good minutes", "When a week goes wrong", "Keep what helps"];

export function allTypes(figs = globalThis.figureSheet.NORMAL) {
  let n = 0;
  const part = (list) => list.map((f) => [prose(++n), prose(++n, 3), token(f), prose(++n)].join("\n\n")).join("\n\n");
  const left = figs.slice(), take = (k) => left.splice(0, k);
  const out = [{ kind: "intro", title: "Introduction", sections: [{ content: part(take(1)) }] }];
  const last = left.length > 1 ? left.pop() : null, each = Math.ceil(left.length / 3);
  for (let c = 0; c < 3; c++) {
    const mine = take(each), half = Math.ceil(mine.length / 2);
    out.push({ kind: "chapter", title: TITLES[c], sections: [
      { title: "The idea", content: mine.length ? part(mine.slice(0, half)) : prose(++n) },
      { title: "How to do it", content: mine.length > half ? part(mine.slice(half)) : prose(++n) },
    ] });
  }
  out.push({ kind: "conclusion", title: "Conclusion", sections: [{ content: last ? part([last]) : prose(++n) }] });
  return out;
}

export function WANT(figs = globalThis.figureSheet.NORMAL) {
  const mid = figs.length > 2 ? figs.length - 2 : Math.max(0, figs.length - 1), each = Math.ceil(mid / 3), out = ["Figure 1"];
  for (let i = 0; i < mid; i++) out.push(`Figure ${Math.floor(i / each) + 1}.${(i % each) + 1}`);
  if (figs.length > 2) out.push("Figure 2");
  return out;
}

/** The hard places. A title says what the chapter shows. */
export function hard() {
  const by = Object.fromEntries(globalThis.figureSheet.NORMAL.map((f) => [f.type, token(f)]));
  const ch = (title, content, section = "") => ({ kind: "chapter", title, sections: [{ title: section, content: content.join("\n\n") }] });
  return [
    ch("First in a chapter", [by.steps, prose(1), prose(2)]),
    ch("Last in a chapter", [prose(3), prose(4), by.numbers]),
    ch("Two in a row", [prose(5), by.steps, by.numbers, prose(6)]),
    ch("Between a list and text", [prose(7, 2), "- Pick one fixed time\n- Keep the book open\n- Stop while it is easy", by.icons, prose(8), "1. Read\n2. Practice", by.steps, prose(9, 2)]),
    ch("Between two headings", [prose(1), "## Before the figure", by.pyramid, "## After the figure", prose(2)]),
    // The section title, then the figure: the title must never stay alone at the foot of the page.
    { kind: "chapter", title: "A heading at the foot", sections: [
      { title: "", content: [prose(3, 6), prose(4, 6), prose(5, 6)].join("\n\n") },
      { title: "This title goes with its figure", content: [by.matrix, prose(6)].join("\n\n") },
    ] },
  ];
}
