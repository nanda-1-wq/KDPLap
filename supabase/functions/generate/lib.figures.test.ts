// v4 Create image, Part 4: no figure code in any old AI prompt, and none in a reply that becomes text.
// The rule: a prompt made from a text with figures is, byte for byte, the prompt made from the same text
// without them. The snapshots hold the prompts of texts with no figure (snapshot.test.ts, unchanged).
// deno test --allow-read=supabase/functions/generate,supabase/migrations supabase/functions/generate/  (from the repo root)
import { assert, assertEquals } from "jsr:@std/assert@1";
import * as L from "./lib.ts";
import {
  ABOUT_SEL, ABOUT_TEXT, anthropic, anthropicEvents, CHECK_TEXT, checkCtx, chkid, FAST, IMPROVE_SEL, IMPROVE_TEXT, improveCtx, iid, json, partCtx, pid, post, PREV_TEXT,
  promiseCtx, ptid, PV_ID, quiet, readEvents, SECTION_ID, setup, streamReply, V_ID, wid, writeCtx,
} from "./test_fakes.ts";

const token = (o: unknown, origin = "a") => {
  let bin = "";
  for (const b of new TextEncoder().encode(JSON.stringify(o))) bin += String.fromCharCode(b);
  return `{{figure:${origin}.${btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")}}}`;
};
const FIG = token({ v: 1, kind: "drawing", type: "steps", items: ["Sit tall", "Lift 52 kg"], caption: "Two moves by Ruth", alt: "Two steps" });
const HAND = token({ v: 1, kind: "drawing", type: "venn", items: ["", ""], caption: "", alt: "" }, "m");
const BROKEN = "{{figure:a.eyJ2IjoxfQ}}";

/** The text with a figure at its start, at every blank line and at its end. */
const withFigures = (md: string) => {
  const three = [FIG, HAND, BROKEN];
  let k = 0;
  return `${FIG}\n\n${md.replace(/\n\n/g, () => `\n\n${three[k++ % 3]}\n\n`)}\n\n${HAND}`;
};
const clean = (s: string) => assert(!s.includes("{{figure") && !s.includes("eyJ2") && !/ {4}/.test(s), "a figure is in the prompt");

type Def = ReturnType<typeof L.stageDef>;
const jobOf = (stage: L.Stage, body: unknown, ctx: unknown): L.Job => {
  const def: Def = L.stageDef(stage);
  const r = def.check(L.parseInput(JSON.stringify(body))!, ctx) as L.Job | L.StageFail;
  assert(!L.isFail(r), `${stage}: ${JSON.stringify(r).slice(0, 80)}`);
  return r;
};
const request = (stage: L.Stage, body: unknown, ctx: unknown) => {
  const job = jobOf(stage, body, ctx);
  return JSON.stringify(stage === "section_write" ? { user: (job as L.WriteJob).user, max: (job as L.WriteJob).maxTokens } : L.buildRequest(job));
};

Deno.test("Write: own text, the previous section and book_so_far go out without their figures", () => {
  const own = IMPROVE_TEXT.slice(0, 700);
  const base = (f: (s: string) => string) => {
    const ctx = writeCtx({ current: { id: V_ID, content: f(own) }, previous: f(PREV_TEXT) });
    return { ...ctx, soFar: ctx.soFar!.map((s) => ({ ...s, text: f(s.text) })) };
  };
  const body = { ...wid, baseVersionId: V_ID };
  const a = request("section_write", body, base(withFigures)), b = request("section_write", body, base((s) => s));
  assertEquals(a, b);
  clean(a);
  // A cut end stays a cut end behind a figure, so the AI is never handed half a sentence.
  const cut = (f: string) => request("section_write", { ...wid }, writeCtx({ previous: `Turn your head. Then slowly${f}`, soFar: [] }));
  assertEquals(cut(`\n\n${FIG}`), cut(""));
});

Deno.test("Write: a section with only a figure is an empty section for the AI, and counts no words", () => {
  const ctx = (content: string | null) => writeCtx({ current: content === null ? null : { id: V_ID, content } });
  const a = jobOf("section_write", { ...wid, baseVersionId: V_ID }, ctx(`${FIG}\n\n${BROKEN}`)) as L.WriteJob;
  const b = jobOf("section_write", wid, ctx(null)) as L.WriteJob;
  assertEquals([a.user, a.aim, a.maxTokens], [b.user, b.aim, b.maxTokens]);
  assert(a.user.includes("<section_so_far>(not given)</section_so_far>"));
});

Deno.test("Improve (sections and book parts): before, after and the passage go out without figures; the place check reads the stored text", () => {
  const text = `${FIG}\n\n${IMPROVE_TEXT.replace(IMPROVE_SEL, `${FIG}\n\n${IMPROVE_SEL}\n\n${HAND}`)}`;
  const [before, after] = text.split(IMPROVE_SEL);
  const ctx = (content: string) => improveCtx({ current: { id: V_ID, content } });
  const a = request("section_improve", { ...iid, before, after }, ctx(text)), b = request("section_improve", iid, ctx(IMPROVE_TEXT));
  assertEquals(a, b);
  clean(a);
  // A passage with a figure in it is refused before the call: Accept would lose the figure. No other text is.
  const check = (selection: string) => L.stageDef("section_improve").check(L.parseInput(JSON.stringify({ ...iid, selection, before: "", after: "" }))!, ctx(selection));
  for (const f of [FIG, HAND, BROKEN]) assertEquals(check(`${IMPROVE_SEL}\n\n${f}\n\nThen rest here.`), { fail: "selection_has_figure" }, f);
  for (const t of ["See the figure: it shows how.", "Write {{name}} here, please.", "Use {figure:1} and {{ figure:1 }} here."]) assert(!("fail" in check(t)), t);
  // The stored text, not the dropped one: a context that hides the figure is not the text around the passage.
  const fail = L.stageDef("section_improve").check(L.parseInput(JSON.stringify(iid))!, ctx(text));
  assertEquals(fail, { fail: "selection_not_in_text" });

  const pText = `${FIG}\n\n${ABOUT_TEXT.replace(ABOUT_SEL, `${ABOUT_SEL}\n\n${BROKEN}`)}`;
  const [pb, pa] = pText.split(ABOUT_SEL);
  const pctx = (content: string) => partCtx({ current: { id: PV_ID, content } });
  const c = request("part_improve", { ...ptid, before: pb, after: pa }, pctx(pText)), d = request("part_improve", ptid, pctx(ABOUT_TEXT));
  assertEquals(c, d);
  clean(c);
});

Deno.test("Improve: before and after are cut to a number of characters; half a figure at the cut goes too", () => {
  for (const f of [FIG, HAND]) {
    const half = Math.floor(f.length / 2);
    assertEquals(L.dropCut(`${f.slice(half)}\n\nSit tall.\n\n`), "Sit tall.\n\n");
    assertEquals(L.dropCut(`\n\nSit tall. ${f.slice(0, half)}`), "\n\nSit tall. ");
    assertEquals(L.dropCut(f.slice(half)), "");
    const text = `${"Sit tall and breathe. ".repeat(3)}\n\n${f}\n\n${IMPROVE_SEL}\n\n${f}\n\nRest now.`;
    const at = text.indexOf(IMPROVE_SEL), before = text.slice(at - 2 - half, at), after = text.slice(at + IMPROVE_SEL.length, at + IMPROVE_SEL.length + 2 + half);
    assert(before.includes("}}") && !before.includes("{{") && after.includes("{{figure:") && !after.includes("}}"));
    clean(request("section_improve", { ...iid, before, after }, improveCtx({ current: { id: V_ID, content: text } })));
  }
  // Plain text at a cut stays: a word, a link, other braces.
  for (const s of ["breathing slowly. Lift.", "see}} this. Lift.", "https://example.com/a Lift.", "Lift {{chapter", ""]) assertEquals(L.dropCut(s), s);
});

Deno.test("AI section check and promise check: the text goes out without figures; a number or a name in a figure's code is no source", () => {
  const ctx = (content: string) => checkCtx({ current: { id: V_ID, content } });
  const a = request("section_check", chkid, ctx(withFigures(CHECK_TEXT))), b = request("section_check", chkid, ctx(CHECK_TEXT));
  assertEquals(a, b);
  clean(a);
  const code = "{{figure:a.Zm9v-77-YmFy}}";   // digits that stand alone in the code
  assertEquals(L.numbersIn(L.checkKnown(ctx(""), `Sit.\n${code}`)).includes("77"), false);

  const p = promiseCtx();
  const figs = { ...p, versions: p.versions.map((v) => ({ ...v, content: withFigures(v.content) })) };
  const c = request("promise_check", pid, figs), d = request("promise_check", pid, p);
  assertEquals(c, d);
  clean(c);
  const s = L.promiseSections(p.outline.find((x) => x.id === pid.chapterId)!, 4, p.versions);
  assertEquals(L.numbersIn(L.promiseKnown(p.positioning, p.outline[0], [{ ...s[0], text: `Sit.\n${code}` }])).includes("77"), false);
  // The versions a check is about do not change: the same key, the same words.
  const [j1, j2] = [jobOf("promise_check", pid, figs), jobOf("promise_check", pid, p)] as L.PromiseJob[];
  assertEquals([j1.key, j1.words, j1.sections.map((x) => x.versionId)], [j2.key, j2.words, j2.sections.map((x) => x.versionId)]);
});

Deno.test("quotes: right before and right after a figure they are found in the stored text, in both checks; one across a figure is left out", async () => {
  const stored = `Sit tall and breathe out slowly.\n\n${FIG}\n\nThen lift your arms above your head.`;
  const before = "breathe out slowly.", after = "Then lift your arms", across = "breathe out slowly.\n\nThen lift your arms";
  assertEquals([L.findQuote(before, stored), L.findQuote(after, stored), L.findQuote(across, stored)], [before, after, null]);
  const p = promiseCtx();
  const ids = L.promiseSections(p.outline.find((x) => x.id === pid.chapterId)!, 4, p.versions)[0];
  for (const [quote, want] of [[before, before], [after, after], [across, ""]] as const) {
    const body = await anthropic("end_turn", { verdict: "drifts", reason: "It leaves the promise.", quote }).json();
    const out = L.interpretPromiseCheck(true, body, [{ ...ids, text: stored }], "", L.sectionRefs([]));
    assertEquals([out.promise!.quote, out.promise!.sectionId], [want, want ? ids.id : null]);
  }
});

Deno.test("a figure the AI writes never reaches a section: Improve and Generate, whole, inline and cut short", quiet(async () => {
  const wrote = `Lift your shoulders toward your ears.\n\n${FIG}\n\nThen rest ${BROKEN} for five breaths.`;
  const want = "Lift your shoulders toward your ears.\n\nThen rest for five breaths.";
  assertEquals(L.cleanSubset(wrote, null), want);
  assertEquals(L.cleanSubset(`Then rest.\n\n{{figure:a.[S3]eyJ2IjoxfQ}}`, null), "Then rest.");
  assertEquals(L.cleanSubset(FIG, null), "");

  const t = setup({ write: improveCtx(), provider: () => Promise.resolve(anthropic("end_turn", { text: wrote })) });
  const r = await json(await t.handle(post(iid)));
  assertEquals([r.text, t.suggestionSaves[0].output], [want, want]);
  // Only a figure: a reply with no text, as before (failed, not counted).
  const none = setup({ write: improveCtx(), provider: () => Promise.resolve(anthropic("end_turn", { text: FIG })) });
  assertEquals([(await none.handle(post(iid))).status, none.suggestionSaves.length, none.logged[0].counted], [502, 0, false]);

  const w = setup({ write: writeCtx(), provider: streamReply(anthropicEvents([`Lift slowly. ${FIG}`, "\n\nThen rest. {{figure:a.eyJ2"])), timing: FAST });
  await readEvents(await w.handle(post(wid)));
  assertEquals(w.finishes.map((f) => f.text), ["Lift slowly.\n\nThen rest."]);
}));

Deno.test("Improve notes: a figure inside the passage is not a paragraph that went missing, and its code holds no name", async () => {
  const md = `${IMPROVE_SEL}\n\n${FIG}\n\nThen rest here.`;
  // The stage refuses this passage now, so the job is made by hand: the notes stay right without that check.
  const job = { ...jobOf("section_improve", iid, improveCtx()) as L.ImproveJob, selection: md, before: "", after: "" };
  const body = await anthropic("end_turn", { text: "Lift your shoulders and roll them back. Do this five times.\n\nThen rest here." }).json();
  assertEquals(L.interpretImprove(job, true, body).improve!.notes, { markersLost: 0, newNames: [], structureChanged: null });
  assertEquals(SECTION_ID, iid.sectionId);
});
