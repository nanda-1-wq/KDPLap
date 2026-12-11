/* promise_check corpus (PRODUCE gate 2, G2 Part 4, K4): replies a model may
   write under the promise_check prompt, for the test chapter 4 "Upper Body"
   of test_fakes.ts (promiseCtx: 4.1 holds PREV_TEXT, 4.2 holds CHECK_TEXT).
   CLEAN (12): a keeps; a drift whose quote is found gives that section;
   a quote not found keeps the verdict with no spot; a keeps never has a
   quote; dashes become commas; a long reason is cut at a word; all ok and
   counted, with the exact result. BAD_SHAPE (8): a blank or punctuation-only
   reason, a reason that is not a string, a verdict missing or not one of
   the two; all failed and not counted.
   lib.promise_check_corpus.test.ts runs them through interpretPromiseCheck. */

export type PromiseCorpusSection = "4.1" | "4.2";
export type PromiseCorpusCase = {
  id: string; reply: Record<string, unknown>; why: string;
  /** CLEAN only: the saved result; section is the section number the quote is found in. */
  expect?: { verdict: "keeps" | "drifts"; reason: string; quote: string; section: PromiseCorpusSection | null };
};

const WEIGHT = "Chair yoga also helps you lose weight fast, so you can drop a dress size by summer.";
const LONG = "The chapter keeps returning to weight loss and dress sizes, which the reader promise never mentions. The promise is about moving safely from a chair, with less stiffness in the neck and shoulders. Readers who came for gentle, seated moves may feel the book has changed its goal halfway through. Cut the weight lines, or tie each one back to moving safely and feeling looser after sitting.";

export const CLEAN: PromiseCorpusCase[] = [
  { id: "PC-1", why: "keeps, no quote",
    reply: { verdict: "keeps", reason: "Every section serves the objective: gentle neck and shoulder moves done from a chair.", quote: "" },
    expect: { verdict: "keeps", reason: "Every section serves the objective: gentle neck and shoulder moves done from a chair.", quote: "", section: null } },
  { id: "PC-2", why: "keeps never has a quote, even when the reply gives one",
    reply: { verdict: "keeps", reason: "The chapter keeps the promise of safe, seated moves.", quote: "Keep your shoulders still." },
    expect: { verdict: "keeps", reason: "The chapter keeps the promise of safe, seated moves.", quote: "", section: null } },
  { id: "PC-3", why: "drifts, quote found in 4.2",
    reply: { verdict: "drifts", reason: "Weight loss is not in the reader promise. Cut it or tie it to moving safely.", quote: WEIGHT },
    expect: { verdict: "drifts", reason: "Weight loss is not in the reader promise. Cut it or tie it to moving safely.", quote: WEIGHT, section: "4.2" } },
  { id: "PC-4", why: "drifts, quote found in 4.1",
    reply: { verdict: "drifts", reason: "This section repeats the same turn and never adds a new move.", quote: "Turn your head slowly to the right, then to the left." },
    expect: { verdict: "drifts", reason: "This section repeats the same turn and never adds a new move.", quote: "Turn your head slowly to the right, then to the left.", section: "4.1" } },
  { id: "PC-5", why: "drifts, curly quotes around the quote are trimmed",
    reply: { verdict: "drifts", reason: "Water and standing tips go past the chapter objective, which is about upper-body moves.", quote: "“Keep a glass of water nearby, and stand up slowly when you finish.”" },
    expect: { verdict: "drifts", reason: "Water and standing tips go past the chapter objective, which is about upper-body moves.", quote: "Keep a glass of water nearby, and stand up slowly when you finish.", section: "4.2" } },
  { id: "PC-6", why: "drifts, an escaped < in the quote is read back",
    reply: { verdict: "drifts", reason: "A daily roll count is not part of the reader promise.", quote: "Keep the count under 10 &lt; 12 rolls a day." },
    expect: { verdict: "drifts", reason: "A daily roll count is not part of the reader promise.", quote: "Keep the count under 10 < 12 rolls a day.", section: "4.2" } },
  { id: "PC-7", why: "drifts, a paraphrased quote is not found: the verdict stays, no spot",
    reply: { verdict: "drifts", reason: "Weight loss is not in the reader promise.", quote: "Chair yoga helps you lose weight quickly." },
    expect: { verdict: "drifts", reason: "Weight loss is not in the reader promise.", quote: "", section: null } },
  { id: "PC-8", why: "drifts, an empty quote: no spot",
    reply: { verdict: "drifts", reason: "The chapter adds a weight goal the promise does not have.", quote: "" },
    expect: { verdict: "drifts", reason: "The chapter adds a weight goal the promise does not have.", quote: "", section: null } },
  { id: "PC-9", why: "em and en dashes become commas",
    reply: { verdict: "drifts", reason: "Weight loss — a new goal — is not in the reader promise. Cut it – or tie it to moving safely.", quote: WEIGHT },
    expect: { verdict: "drifts", reason: "Weight loss, a new goal, is not in the reader promise. Cut it, or tie it to moving safely.", quote: WEIGHT, section: "4.2" } },
  { id: "PC-10", why: "a long reason (388 characters) is cut at a word to 300 or less",
    reply: { verdict: "drifts", reason: LONG, quote: WEIGHT },
    expect: { verdict: "drifts", reason: "The chapter keeps returning to weight loss and dress sizes, which the reader promise never mentions. The promise is about moving safely from a chair, with less stiffness in the neck and shoulders. Readers who came for gentle, seated moves may feel the book has changed its goal halfway through. Cut", quote: WEIGHT, section: "4.2" } },
  { id: "PC-11", why: "a reason on several lines becomes one line",
    reply: { verdict: "drifts", reason: "The chapter adds a weight goal.\n\nThe promise is about moving safely.", quote: WEIGHT },
    expect: { verdict: "drifts", reason: "The chapter adds a weight goal. The promise is about moving safely.", quote: WEIGHT, section: "4.2" } },
  { id: "PC-12", why: "keeps, with a number the objective has",
    reply: { verdict: "keeps", reason: "The objective asks for 6 upper-body moves, and the sections build toward them.", quote: "" },
    expect: { verdict: "keeps", reason: "The objective asks for 6 upper-body moves, and the sections build toward them.", quote: "", section: null } },
];

export const BAD_SHAPE: PromiseCorpusCase[] = [
  { id: "BS-1", why: "blank reason", reply: { verdict: "drifts", reason: "", quote: WEIGHT } },
  { id: "BS-2", why: "reason only spaces and new lines", reply: { verdict: "keeps", reason: "   \n\t  ", quote: "" } },
  { id: "BS-3", why: "reason only punctuation", reply: { verdict: "drifts", reason: "— … !? ...", quote: WEIGHT } },
  { id: "BS-4", why: "reason a number", reply: { verdict: "keeps", reason: 42, quote: "" } },
  { id: "BS-5", why: "reason a list", reply: { verdict: "drifts", reason: ["Weight loss is not in the reader promise."], quote: WEIGHT } },
  { id: "BS-6", why: "verdict missing", reply: { reason: "Weight loss is not in the reader promise.", quote: WEIGHT } },
  { id: "BS-7", why: "verdict not one of the two", reply: { verdict: "partly", reason: "Some sections drift a little.", quote: "" } },
  { id: "BS-8", why: "verdict in another case", reply: { verdict: "Drifts", reason: "Weight loss is not in the reader promise.", quote: WEIGHT } },
];
