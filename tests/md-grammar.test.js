// deno test --allow-read tests/md-grammar.test.js   (from the repo root)
// 08 Format, PACKAGE G2 K16: the Markdown grammar the Print PDF and the EPUB share (js/shared/md-grammar.js).
// 1. kdpMdGrammar is frozen and holds exactly the shared names.
// 2. The guard (C2): a /g pattern keeps lastIndex after .test() or .exec(), and every reader shares
//    the one object, so one such call would make the next reader miss a match. No file in js/ may call
//    .test( or .exec( on a /g pattern of kdpMdGrammar: as kdpMdGrammar.X, as G.X where G holds the
//    object, and, in a file that reads kdpMdGrammar, as the bare name (or its destructuring alias).
//    The /g names come from the object itself, so a new /g pattern is guarded too.
//    Comments are scanned as well: stricter, never weaker.
import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import "../js/shared/md-grammar.js";

const G = globalThis.kdpMdGrammar;
const JS = new URL("../js/", import.meta.url);
// G3 K19: LABEL, REAL_WEB, REAL_MAIL moved in from js/format/epub.js (the DOCX reads them too).
// v4 Part 8b: smarten, the curly quotes, moved in from js/format/epub.js as is; curl is smarten for one plain text.
const NAMES = ["CONTROL", "HEADING", "BULLET", "NUMBERED", "QUOTE", "LINK", "SAFE_URL", "LABEL", "REAL_WEB", "REAL_MAIL", "BOLD", "ITALIC",
  "STAR", "B_OPEN", "B_CLOSE", "I_OPEN", "I_CLOSE", "normalize", "unescapeStart", "s0", "smarten", "curl"];
const GLOBAL = Object.keys(G).filter((k) => G[k] instanceof RegExp && G[k].global);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every .js file under js/, as [path, text]. */
async function jsFiles(dir = JS, base = "js/") {
  const out = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.isDirectory) out.push(...await jsFiles(new URL(`${e.name}/`, dir), `${base}${e.name}/`));
    else if (e.name.endsWith(".js")) out.push([`${base}${e.name}`, await Deno.readTextFile(new URL(e.name, dir))]);
  }
  return out;
}

/** The forbidden calls in one file: [{ line, text }]. */
function misuse(text) {
  const reads = /\bkdpMdGrammar\b/.test(text);
  const names = new Set(), owners = new Set(["kdpMdGrammar"]);
  if (reads) {
    for (const n of GLOBAL) names.add(n);
    // const { LINK: L, ... } = root.kdpMdGrammar  → L too
    for (const m of text.matchAll(/\{([^{}]*)\}\s*=\s*(?:[\w$]+\.)?kdpMdGrammar\b/g)) {
      for (const part of m[1].split(",")) {
        const [key, alias] = part.split(":").map((s) => s.trim());
        if (alias && GLOBAL.includes(key)) names.add(alias);
      }
    }
    // const M = root.kdpMdGrammar  → M.LINK too
    for (const m of text.matchAll(/([\w$]+)\s*=\s*(?:[\w$]+\.)?kdpMdGrammar\b(?!\s*\.)/g)) owners.add(m[1]);
  }
  const patterns = [
    ...[...owners].map((o) => new RegExp(`\\b${esc(o)}\\s*\\.\\s*(?:${GLOBAL.join("|")})\\s*\\.\\s*(?:test|exec)\\s*\\(`)),
    ...[...names].map((n) => new RegExp(`(?<![\\w$.])${esc(n)}\\s*\\.\\s*(?:test|exec)\\s*\\(`)),
  ];
  const out = [];
  text.split("\n").forEach((line, i) => {
    if (patterns.some((p) => p.test(line))) out.push({ line: i + 1, text: line.trim() });
  });
  return out;
}

Deno.test("kdpMdGrammar holds exactly the shared names and is frozen", () => {
  assertEquals(Object.keys(G).sort(), [...NAMES].sort());
  assert(Object.isFrozen(G), "kdpMdGrammar must be frozen");
  assertThrows(() => { "use strict"; G.LINK = /x/g; }, TypeError);
  assertThrows(() => { "use strict"; G.extra = 1; }, TypeError);
  assertEquals(G.LINK instanceof RegExp, true);
});

Deno.test("the /g patterns are CONTROL, LINK, BOLD and ITALIC, and they are not frozen (replace writes lastIndex)", () => {
  assertEquals([...GLOBAL].sort(), ["BOLD", "CONTROL", "ITALIC", "LINK"]);
  for (const n of GLOBAL) assert(!Object.isFrozen(G[n]), n);
  assertEquals("a\u0001b".replace(G.CONTROL, ""), "ab");
  assertEquals(G.CONTROL.lastIndex, 0);
});

Deno.test("no file in js/ calls .test( or .exec( on a shared /g pattern", async () => {
  const files = await jsFiles();
  const readers = files.filter(([, t]) => /\bkdpMdGrammar\b/.test(t)).map(([p]) => p).sort();
  // The scan is not empty: the three builders (G3 K19: the DOCX too) and the grammar file itself are read.
  for (const p of ["js/export-build.js", "js/format/epub.js", "js/format/md2typst.js", "js/shared/md-grammar.js"]) assert(readers.includes(p), `${p} reads kdpMdGrammar`);
  const bad = [];
  for (const [path, text] of files) for (const b of misuse(text)) bad.push(`${path}:${b.line}: ${b.text}`);
  assertEquals(bad, [], `a /g pattern of kdpMdGrammar used with .test( or .exec(:\n${bad.join("\n")}`);
});

Deno.test("the guard itself: it finds each forbidden form and lets the safe ones pass", () => {
  const head = "const { CONTROL, LINK: L, HEADING } = root.kdpMdGrammar;\nconst M = root.kdpMdGrammar;\n";
  for (const call of ["LINK.test(s)", "BOLD.exec(s)", "CONTROL .test(s)", "L.test(s)", "M.ITALIC.exec(s)", "globalThis.kdpMdGrammar.LINK.test(s)"]) {
    assertEquals(misuse(head + call).length, 1, call);
  }
  for (const call of ["HEADING.exec(s)", "s.replace(CONTROL, '')", "s.matchAll(LINK)", "M.SAFE_URL.test(s)", "MY_LINK.test(s)", "x.LINK.test(s)"]) {
    assertEquals(misuse(head + call), [], call);
  }
  // A file that never reads kdpMdGrammar may own a LINK of its own.
  assertEquals(misuse("const LINK = /a/g;\nLINK.test(s)"), []);
  assertEquals(misuse("window.kdpMdGrammar.BOLD.exec(s)").length, 1);
});
