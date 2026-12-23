// deno test --allow-read tests/pdf-marks.test.js   (from the repo root)
// v4 Create image, Part 3b: the small PDF reader of the figure tests (tests/lib/pdf-marks.js), on pages made here by
// hand. A reader that misses a thin line would make every KDP check of tests/browser/figures/t-pdf.mjs a false pass.
import { assert, assertAlmostEquals, assertEquals } from "jsr:@std/assert@1";
import { breaches, marks } from "./lib/pdf-marks.js";

/** A PDF of one page of 200 x 100 pt with this content. zip: the stream is compressed. */
async function pdf(content, { resources = "", extra = "", zip = false } = {}) {
  let body = new TextEncoder().encode(content);
  if (zip) body = new Uint8Array(await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
  const text = (s) => new TextEncoder().encode(s);
  const parts = [text(`%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 200 100] >>\nendobj\n` +
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> /ColorSpace << /c0 [/ICCBased 7 0 R] /c1 [/ICCBased 8 0 R] >> ${resources} >> >>\nendobj\n` +
    `4 0 obj\n<< /Length ${body.length}${zip ? " /Filter /FlateDecode" : ""} >>\nstream\n`), body,
    text(`\nendstream\nendobj\n5 0 obj\n<< /Type /Font /Subtype /Type0 /BaseFont /ABCDEF+Test-Bold /DescendantFonts [6 0 R] >>\nendobj\n6 0 obj\n<< /Type /Font /Subtype /CIDFontType2 /DW 1000 /W [1 [500 250] 10 12 600] >>\nendobj\n` +
      `7 0 obj\n<< /N 1 /Length 0 >>\nstream\n\nendstream\nendobj\n8 0 obj\n<< /N 3 /Length 0 >>\nstream\n\nendstream\nendobj\n${extra}%%EOF`)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const page = async (...a) => (await marks(await pdf(...a))).pages[0];

Deno.test("a line's width follows cm and w, and comes back with Q", async () => {
  const p = await page("2 w 10 10 m 50 10 l S q 0.5 0 0 0.5 0 0 cm 1 w 0 0 m 10 0 l S Q 0 0 m 5 5 l S", { zip: true });
  assertEquals(p.strokes.map((s) => s.width), [2, 0.5, 2]);
  assertEquals([p.strokes[0].x0, p.strokes[0].x1, p.strokes[0].y0], [10, 50, 90]);
  assertEquals(breaches(p), ["a line of 0.500 pt"]);
});

Deno.test("a line squeezed one way counts at its thinnest; a turn changes nothing", async () => {
  assertAlmostEquals((await page("q 1 0 0 0.25 0 0 cm 1 w 0 0 m 10 0 l S Q")).strokes[0].width, 0.25, 1e-9);
  assertAlmostEquals((await page("q 0 2 -2 0 50 50 cm 1 w 0 0 m 10 0 l S Q")).strokes[0].width, 2, 1e-9);
});

Deno.test("text: the size follows Tf, Tm and cm; the width comes from the font; Td and TJ move it", async () => {
  const p = await page("q 1 0 0 -1 20 80 cm BT /F1 10 Tf 1 0 0 -1 0 0 Tm <00010002> Tj [<000A> -100 <000B>] TJ ET BT /F1 12 Tf 0.5 0 0 0.5 0 0 Tm 4 6 Td (\\000\\001) Tj ET Q");
  assertEquals(p.texts.map((t) => t.size), [10, 10, 6]);
  assertAlmostEquals(p.texts[0].w, 7.5, 1e-9);
  assertAlmostEquals(p.texts[1].x, 27.5, 1e-9);
  assertAlmostEquals(p.texts[1].w, 13, 1e-9);   // 6 + 1 + 6
  assertAlmostEquals(p.texts[0].y, 20, 1e-9);
  assertAlmostEquals(p.texts[2].x, 22, 1e-9);
  assertEquals(p.texts[0].font, "Test-Bold");
  assertEquals(breaches(p), ["text of 6.000 pt"]);
});

Deno.test("a glyph two letters share is read as the letter the PDF names (/ActualText), once, and only inside its mark", async () => {
  const p = await page("BT /F1 10 Tf /Span << /MCID 1 >> BDC <0001> Tj /Span << /ActualText (-) >> BDC <000A> Tj <000B> Tj EMC EMC /Span << /ActualText <FEFF2014> >> BDC <000A> Tj EMC <0001> Tj /Artifact BMC EMC ET");
  assertEquals(p.texts.map((t) => t.str), ["", "-", "", "—", ""]);
  assertAlmostEquals(p.texts[2].w, 6, 1e-9);
});

Deno.test("grays: DeviceGray, an ICC gray, and the light ones KDP does not print", async () => {
  const p = await page("0.88 g 0 0 10 10 re f /c0 cs 0.95 scn 0 0 5 5 re f 1 g 0 0 5 5 re f 0.9 g 0 0 1 1 re f 0.92 G 1 w 0 0 m 1 1 l S");
  assertEquals(p.fills.map((f) => f.gray), [0.88, 0.95, 1, 0.9]);
  assertEquals(breaches(p), ["a line of 8.0% gray", "a fill of 5.0% gray"]);
});

Deno.test("colour is found, whatever way it is set", async () => {
  for (const set of ["1 0 0 rg", "0 0 0 1 k", "/c1 cs 0 0 0 scn", "/DeviceRGB cs 0 0 0 sc"]) assertEquals(breaches(await page(`${set} 0 0 5 5 re f`)), ["a fill that is not gray"], set);
  assertEquals(breaches(await page("0 0 1 RG 0 0 m 5 5 l S")), ["a line that is not gray"]);
});

Deno.test("see-through, pictures, clips, dashes and what it does not know are never silent", async () => {
  const r = { resources: "/ExtGState << /g0 << /ca 0.5 >> /g1 << /ca 1 /CA 1 >> /g2 << /SMask << >> >> >> /XObject << /im 9 0 R /fm 10 0 R >>",
    extra: "9 0 obj\n<< /Subtype /Image /Length 1 >>\nstream\n0\nendstream\nendobj\n10 0 obj\n<< /Subtype /Form /Matrix [0.5 0 0 0.5 0 0] /Length 22 >>\nstream\n1 w 0 0 m 9 9 l S     \nendstream\nendobj\n" };
  const p = await page("/g1 gs /g0 gs /g2 gs /im Do /fm Do [3] 0 d 0 0 9 9 re W n /s0 sh", r);
  assertEquals(breaches(p), ["a line of 0.500 pt", "1 pictures", "see-through ca 0.5", "a soft mask", "a dash", "a clip", "operator sh"]);
});

Deno.test("the figures of the tag tree, with alt text that looks like PDF", async () => {
  const extra = "11 0 obj\n<< /Type /StructElem /S /Figure /Alt (endobj >> \\(stream\\) 99 0 obj /Alt \\\\) /Pg 3 0 R >>\nendobj\n12 0 obj\n<< /Type /StructElem /S /Figure /Alt <FEFF00E90021> /Pg 3 0 R >>\nendobj\n13 0 obj\n<< /Type /StructElem /S /Figure >>\nendobj\n";
  const r = await marks(await pdf("", { extra }));
  assertEquals(r.figures, [{ alt: "endobj >> (stream) 99 0 obj /Alt \\", page: 0 }, { alt: "é!", page: 0 }, { alt: null, page: -1 }]);
  assert(!breaches(r.pages[0]).length);
});
