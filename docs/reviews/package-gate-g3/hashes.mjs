// NicheInk · PACKAGE gate G3: output hashes (read only, TEST text only).
//
//   deno run --allow-read docs/reviews/package-gate-g3/hashes.mjs      (from the repo root)
//
// = the G2 tool (docs/reviews/package-gate-g2/hashes.mjs), sections 1 to 3 unchanged: its 67 lines and its
// total line (line 68) are byte-equal to the G2 output (`head -68`). Then section 4, the G3 fixtures
// (tests/fixtures/export-g3-cases.js: DOCX and Markdown of each case), its own total, and a total of all.
//
// Builds, in memory, with the app's own code (the files tools/epubcheck.mjs golden() and
// tools/e17-samples.mjs load), and prints one sha256 per line, then one total:
//   - the 24 golden EPUBs of tests/fixtures/epub-books.js (fixed `now`), and the all-parts EPUB;
//   - the DOCX and the Markdown of each distinct fixture book of the golden set (include "all" and
//     "final"), and of the all-parts book (tests/fixtures/part-cases.js, as e17-samples.mjs).
// A DOCX is hashed per zip entry (name + text), because the docx library writes the clock into
// docProps/core.xml (dcterms:created, dcterms:modified: masked here) and into the zip entry dates.
// Writes nothing. Needs the cached docx 9.5.1 (tests/browser/.cache/docx-9.5.1.js, as the tests).

const REPO = new URL("../../../", import.meta.url);
for (const f of ["js/markdown-lite.js", "js/word-budget.js", "js/sentences.js", "js/text-checks.js", "js/export-rules.js",
  "js/shared/md-grammar.js", "js/export-build.js", "js/format-rules.js", "js/format/md2typst.js", "js/shared/zip.js", "js/format/epub.js",
  "tests/fixtures/epub-books.js", "tests/fixtures/part-cases.js",
  "tests/fixtures/export-g3-cases.js"]) await import(new URL(f, REPO).href);
(0, eval)(`${await Deno.readTextFile(new URL("tests/browser/.cache/docx-9.5.1.js", REPO))}\nglobalThis.docx = docx;`);
const { unzip } = await import(new URL("tests/lib/unzip.js", REPO).href);

const { kdpExportRules: R, kdpExportBuild: X, kdpFormatRules: F, kdpEpub: E, kdpEpubBooks: B, kdpPartCases: PC, kdpExportG3Cases: G3, docx } = globalThis;
const enc = new TextEncoder();
const hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
const lines = [];
const out = async (name, bytes) => lines.push(`${await hex(bytes)}  ${name}`);

// DOCX: every entry, in zip order; core.xml dates masked. Only XML entries and folder entries
// (a name ending in "/", empty) are expected, so hashing the decoded text is safe.
const MASK = /(<dcterms:(?:created|modified)[^>]*>)[^<]*(<)/g;
// G3 K19: docx 9.5.1 names each external link relationship "rId" + a random 21-character id (nanoid).
// Each is masked to rIdLINK1, rIdLINK2, ... in the order it first shows (entries in zip order). A file
// with no external link holds no such id, so its hash is the same as before.
const LINK_ID = /rId[a-z0-9_-]{21}(?![a-z0-9_-])/g;
async function docxHash(name, m) {
  const files = await unzip(await docx.Packer.toArrayBuffer(X.toDocx(m, docx, { year: 2026 })));
  const parts = [], ids = new Map();
  const link = (id) => { if (!ids.has(id)) ids.set(id, `rIdLINK${ids.size + 1}`); return ids.get(id); };
  for (const [entry, text] of files) {
    if (!/(\.(xml|rels)|\/)$/.test(entry)) throw new Error(`hashes: ${name} has a non-XML entry ${entry}`);
    const body = (entry === "docProps/core.xml" ? text.replace(MASK, "$1MASKED$2") : text).replace(LINK_ID, link);
    parts.push(`${entry}\n${await hex(enc.encode(body))}`);
  }
  await out(`${name}.docx (${files.size} entries)`, enc.encode(parts.join("\n")));
}

// 1. The golden EPUBs (as tools/epubcheck.mjs golden()).
for (const g of B.golden) {
  const st = { ...F.defaults(), ...g.settings };
  await out(`epub/${g.name}.epub`, E.make(F.modelOf(B.data(g.data || {}), st), st, { year: 2026, bookId: B.BOOK_ID, now: B.NOW }));
}

// 2. DOCX and Markdown of each distinct fixture book of the golden set.
const seen = new Set();
for (const g of B.golden) {
  const key = JSON.stringify(g.data || {});
  if (seen.has(key)) continue;
  seen.add(key);
  const d = B.data(g.data || {});
  for (const include of ["all", "final"]) {
    await docxHash(`docx/${g.name}-${include}`, R.model(d, { include, format: "docx", parts: B.ALL_PARTS }));
    await out(`md/${g.name}-${include}.md`, enc.encode(X.toMarkdown(R.model(d, { include, format: "md", parts: B.ALL_PARTS }), { year: 2026 })));
  }
}

// 3. The all-parts book (as tools/e17-samples.mjs).
const data = { ...B.data(), book_parts: PC.all() };
const st = { ...F.defaults(), parts: B.ALL_PARTS, trim: "6x9" };
await out("all-parts/all-parts.epub", E.make(F.modelOf(data, st), st, { year: 2026, bookId: B.BOOK_ID, now: B.NOW }));
const all = { title: true, copyright: true, contents: true, intro: true, conclusion: true, about: true };
await docxHash("all-parts/all-parts", R.model(data, { include: "final", format: "docx", parts: all }));
await out("all-parts/all-parts.md", enc.encode(X.toMarkdown(R.model(data, { include: "final", format: "md", parts: all }), { year: 2026 })));

// Lines 1 to 68: the G2 output, byte for byte.
const g2 = lines.splice(0);
for (const l of g2) console.log(l);
console.log(`total ${await hex(enc.encode(g2.join("\n")))}  (${g2.length} files)`);

// 4. G3 fixtures: the DOCX and the Markdown of each case (include "final", every part).
for (const c of G3.cases) {
  const d = c.data();
  await docxHash(`g3/${c.name}`, R.model(d, { include: "final", format: "docx", parts: G3.PARTS }));
  await out(`g3/${c.name}.md`, enc.encode(X.toMarkdown(R.model(d, { include: "final", format: "md", parts: G3.PARTS }), { year: 2026 })));
}
for (const l of lines) console.log(l);
console.log(`total g3 ${await hex(enc.encode(lines.join("\n")))}  (${lines.length} files)`);
console.log(`total all ${await hex(enc.encode([...g2, ...lines].join("\n")))}  (${g2.length + lines.length} files)`);
