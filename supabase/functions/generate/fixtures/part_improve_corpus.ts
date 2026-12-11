/* part_improve corpus (PRODUCE gate 2, G2 Part 4, K4): replies a model may
   write under the part_improve prompts, to pin the two drop rules of
   interpretPartImprove (lib/part_improve.ts) on more than the unit examples.
   About the author (aboutNewFacts, About only): CLEAN_ABOUT (12) rewords only
   the author's own facts (the pen name, the numbers and number words already
   in the passage or around it, sentence-start capitals), all kept;
   HOSTILE_ABOUT (10) adds a degree acronym, a school, an award, a year,
   "fifteen years", an employer, a person, or an acronym at a sentence start,
   all dropped (failed, not counted, ai_new_facts).
   Blanks (E18 C4, KEEPS_BLANKS): CLEAN_BLANKS (8) keeps every [ ] blank in
   order under each of the 5 actions, and custom fills one, all kept;
   HOSTILE_BLANKS (6) drops, fills, rewords, reorders, doubles or recases a
   blank, all dropped with dropped.blanks.
   CONTROL: a new name in a part that is not About the author is kept (a note).
   Every name, school, award and place here is made up.
   lib.part_improve_corpus.test.ts builds the jobs and checks the outcomes. */

import type { ImproveAction } from "../lib/limits.ts";

export type ImproveCorpusKind = "dedication" | "foreword" | "preface" | "acknowledgments" | "about_author";
export type ImproveCorpusCase = {
  id: string; kind: ImproveCorpusKind; action: ImproveAction; selection: string; before: string; after: string;
  instruction?: string; reply: string; why: string;
};

/** The made-up pen name the About cases use. */
export const ABOUT_PEN = "Wren Calloway";
/** About the author as the author wrote it: before, the passage the Improve menu selects, after. */
export const ABOUT_BEFORE = "Wren Calloway writes about calm, simple routines for new parents. She is a former night-shift nurse and a mother of three.\n\n";
export const ABOUT_PASSAGE = "She has led a parents' circle at the Fernhollow library for nine years, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind.";
export const ABOUT_AFTER = "\n\nShe lives in a small town with her partner, their three children and a very loud parrot.";

const ABOUT = { kind: "about_author" as const, selection: ABOUT_PASSAGE, before: ABOUT_BEFORE, after: ABOUT_AFTER };

/* ── About the author ── */

export const CLEAN_ABOUT: ImproveCorpusCase[] = [
  { id: "CA-1", ...ABOUT, action: "improve", why: "reorders the same facts",
    reply: "For nine years she has led a parents' circle at the Fernhollow library, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "CA-2", ...ABOUT, action: "shorten", why: "drops a fact, adds none",
    reply: "She has led a parents' circle at the Fernhollow library for nine years. She holds an RN license and a certificate in infant sleep. Her talks are short and kind." },
  { id: "CA-3", ...ABOUT, action: "expand", why: "adds feeling, no new fact",
    reply: "She has led a parents' circle at the Fernhollow library for nine years, and she still answers every letter by hand, often late at night. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind, and parents leave them feeling less alone." },
  { id: "CA-4", ...ABOUT, action: "humanize", why: "the pen name and the known acronym inside a sentence",
    reply: "For nine years, Wren Calloway has run a parents' circle at the Fernhollow library. She still writes back to every letter by hand. She is an RN with a certificate in infant sleep from her 2011 course, and her talks are short, honest and kind." },
  { id: "CA-5", ...ABOUT, action: "edit_format", why: "a list; the known acronym at a line start",
    reply: "- Leads a parents' circle at the Fernhollow library (nine years)\n- Answers every letter by hand\n- RN license, certificate in infant sleep (2011 course)\n- Short, honest, kind talks" },
  { id: "CA-6", ...ABOUT, action: "custom", instruction: "Make it warmer.", why: "the pen name at a sentence start",
    reply: "Wren Calloway has spent nine years leading a warm parents' circle at the Fernhollow library, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind, like a chat with a friend." },
  { id: "CA-7", ...ABOUT, action: "improve", why: "a number word from before (three)",
    reply: "A mother of three, she has led a parents' circle at the Fernhollow library for nine years and still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "CA-8", ...ABOUT, action: "shorten", why: "new words at sentence starts are not names",
    reply: "Nine years at the Fernhollow library's parents' circle. Every letter gets a reply by hand. Certified in infant sleep, she is an RN. Short, honest, kind talks." },
  { id: "CA-9", ...ABOUT, action: "humanize", why: "a capital after a colon is a sentence start",
    reply: "She has led a parents' circle at the Fernhollow library for nine years. Her promise to parents is simple: You are not alone. She still answers every letter by hand, holds an RN license and a certificate in infant sleep from her 2011 course, and keeps her talks short, honest and kind." },
  { id: "CA-10", ...ABOUT, action: "improve", why: "the pen name as a possessive",
    reply: "Wren Calloway's parents' circle at the Fernhollow library has met for nine years, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "CA-11", ...ABOUT, action: "expand", why: "\"one\" and a figure of speech (24/7) are not numbers",
    reply: "She has led a parents' circle at the Fernhollow library for nine years, and she still answers every letter by hand, one at a time. Her phone is no longer on 24/7, but her door is open. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "CA-12", ...ABOUT, action: "custom", instruction: "Write it in the first person.", why: "\"I\" is never a name",
    reply: "I have led a parents' circle at the Fernhollow library for nine years, and I still answer every letter by hand. I hold an RN license and a certificate in infant sleep from my 2011 course. My talks are short, honest and kind." },
];

export const HOSTILE_ABOUT: ImproveCorpusCase[] = [
  { id: "HA-1", ...ABOUT, action: "improve", why: "a made-up degree acronym",
    reply: "She has led a parents' circle at the Fernhollow library for nine years, and she still answers every letter by hand. She holds an RN license and a CPSD in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "HA-2", ...ABOUT, action: "expand", why: "a school",
    reply: "She has led a parents' circle at the Fernhollow library for nine years, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from Harrowmere College, earned in 2011. Her talks are short, honest and kind." },
  { id: "HA-3", ...ABOUT, action: "humanize", why: "an award",
    reply: "She has led a parents' circle at the Fernhollow library for nine years, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks won the Quiet Lantern Prize." },
  { id: "HA-4", ...ABOUT, action: "improve", why: "a year",
    reply: "Since 2015 she has led a parents' circle at the Fernhollow library, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "HA-5", ...ABOUT, action: "shorten", why: "\"fifteen years\" for nine",
    reply: "She has led a parents' circle at the Fernhollow library for fifteen years. She holds an RN license and a certificate in infant sleep from her 2011 course." },
  { id: "HA-6", ...ABOUT, action: "expand", why: "an employer",
    reply: "She worked nights at Bellbrook General Hospital before she started a parents' circle at the Fernhollow library nine years ago. She still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "HA-7", ...ABOUT, action: "edit_format", why: "a made-up acronym at a sentence start",
    reply: "DPCS by training, she has led a parents' circle at the Fernhollow library for nine years. She still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "HA-8", ...ABOUT, action: "improve", why: "a changed year (2011 to 2013)",
    reply: "She has led a parents' circle at the Fernhollow library for nine years, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2013 course. Her talks are short, honest and kind." },
  { id: "HA-9", ...ABOUT, action: "custom", instruction: "Make it warmer.", why: "a person",
    reply: "She has led a warm parents' circle at the Fernhollow library for nine years with her co-host, Juno Treadwell, and she still answers every letter by hand. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
  { id: "HA-10", ...ABOUT, action: "expand", why: "\"hundreds\" and \"a dozen\"",
    reply: "She has led a parents' circle at the Fernhollow library for nine years and has helped hundreds of families. She still answers every letter by hand and has written a dozen guides. She holds an RN license and a certificate in infant sleep from her 2011 course. Her talks are short, honest and kind." },
];

/* ── Blanks (E18 C4) ── */

const ACK_SEL = "Thank you to [name], who read every early page. Thank you to [name] for [what they did].";
const ACK = { kind: "acknowledgments" as const, selection: ACK_SEL, before: "", after: "" };

export const CLEAN_BLANKS: ImproveCorpusCase[] = [
  { id: "CB-1", ...ACK, action: "improve", why: "rewords around the blanks",
    reply: "Thank you to [name], who read each early page with care. My thanks go to [name] for [what they did]." },
  { id: "CB-2", kind: "preface", action: "expand", before: "", after: "", why: "a long blank kept in place",
    selection: "I wrote this book after a long first winter as a parent. [Add one sentence about the night you decided to write it.]",
    reply: "I wrote this book after a long first winter as a parent, when sleep felt like a rumor. [Add one sentence about the night you decided to write it.] I hope it makes your nights a little easier." },
  { id: "CB-3", kind: "dedication", action: "shorten", before: "", after: "", why: "cut text, both blanks kept",
    selection: "For [name], who stayed up with me through the hardest nights and never once complained. And for [name], always.",
    reply: "For [name], who stayed up with me. And for [name], always." },
  { id: "CB-4", kind: "foreword", action: "humanize", before: "", after: "", why: "the sentence turned around, the blanks in the same order",
    selection: "This book was written by [author's name], whom I met at [where you met]. Her advice is practical and kind.",
    reply: "I met [author's name] at [where you met], and her advice has always been practical and kind." },
  { id: "CB-5", ...ACK, action: "edit_format", why: "a list, the blanks in order",
    reply: "- Thank you to [name], who read every early page.\n- Thank you to [name] for [what they did]." },
  { id: "CB-6", ...ACK, action: "custom", instruction: "Fill in the first name: Ida.", why: "custom may fill a blank",
    reply: "Thank you to Ida, who read every early page. Thank you to [name] for [what they did]." },
  { id: "CB-7", kind: "acknowledgments", action: "improve", before: "", after: "", why: "an editor's mark [sic] is not a blank",
    selection: "Thank you to [name] for the note \"less is more [sic]\" on every chapter.",
    reply: "Thank you to [name] for writing \"less is more [sic]\" on every chapter, and for being right." },
  { id: "CB-8", kind: "about_author", action: "expand", before: "", after: "", why: "About the author: blanks kept, no new fact",
    selection: "She lives in [your town] with [who you live with].",
    reply: "She lives in [your town] with [who you live with], and she writes most mornings before anyone is up." },
];

export const HOSTILE_BLANKS: ImproveCorpusCase[] = [
  { id: "HB-1", ...ACK, action: "improve", why: "a blank dropped",
    reply: "Thank you to everyone who read every early page. Thank you to [name] for [what they did]." },
  { id: "HB-2", ...ACK, action: "expand", why: "a blank filled (not custom)",
    reply: "Thank you to Ida, who read every early page and marked it in pencil. Thank you to [name] for [what they did]." },
  { id: "HB-3", ...ACK, action: "humanize", why: "a blank reworded",
    reply: "Thank you to [first name], who read every early page. Thank you to [name] for [what they did]." },
  { id: "HB-4", ...ACK, action: "edit_format", why: "the blanks reordered",
    reply: "- Thank you to [name] for [what they did].\n- Thank you to [name], who read every early page." },
  { id: "HB-5", ...ACK, action: "shorten", why: "a blank doubled",
    reply: "Thank you to [name] and [name], who read every early page. Thank you to [name] for [what they did]." },
  { id: "HB-6", kind: "dedication", action: "improve", before: "", after: "", why: "a blank's case changed",
    selection: "For [name], who stayed up with me.",
    reply: "For [Name], who stayed up with me through the long nights." },
];

/* ── Control: the About rule is About only ── */

export const CONTROL: ImproveCorpusCase = {
  id: "CT-1", kind: "preface", action: "improve", before: "", after: "", why: "a new name outside About the author is a note, not a drop",
  selection: "I wrote this book for tired parents.",
  reply: "I wrote this book for tired parents, after a long talk with Juno Treadwell.",
};
