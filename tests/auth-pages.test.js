// deno test --allow-read tests/auth-pages.test.js   (from the repo root)
// The landing page and the log in pages ARE the owner's designs 104 and 105, run by the design's own runtime.
// The runtime reads the page again after it starts, and one page can show every log in screen, so the four
// files must be the same but for the title. This test keeps them so.
import { assert, assertEquals } from "jsr:@std/assert@1";

const ROOT = new URL("../", import.meta.url);
const read = (p) => Deno.readTextFileSync(new URL(p, ROOT));
const exists = (p) => { try { return Deno.statSync(new URL(p, ROOT)).size > 0; } catch { return false; } };
const TITLES = {
  "login.html": "Sign in · NicheInk",
  "signup.html": "Create account · NicheInk",
  "forgot-password.html": "Reset password · NicheInk",
  "reset-password.html": "Set a new password · NicheInk",
};
const count = (s, x) => s.split(x).length - 1;

Deno.test("the four log in pages are one page: only the title differs", () => {
  const bare = (p) => read(p).replace(/<title>[^<]*<\/title>/, "<title></title>");
  for (const [p, t] of Object.entries(TITLES)) {
    assertEquals(read(p).match(/<title>([^<]*)<\/title>/)[1], t, p);
    assert(bare(p) === bare("login.html"), `${p} is not the same as login.html`);
  }
});

Deno.test("nothing of the design's demo is left in the log in pages", () => {
  const s = read("login.html");
  for (const x of ["PREVIEW", "au-preview\" role", "TABS", "go('welcome')", "[10]", "open-from-disk", "5fdbb1543e643fe1ef77929da656774d"]) assert(!s.includes(x), x);
});

Deno.test("the log in pages: js/auth.js, then supabase-js (pinned, with its hash), then js/supabase.js", () => {
  const src = [...read("login.html").matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assertEquals(src, ["./landing/vendor/react.js", "./landing/vendor/react-dom.js", "./landing/support.js", "./js/auth.js",
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js", "./js/supabase.js"]);
  assert(/supabase\.js" integrity="sha384-[A-Za-z0-9+/=]{64}" crossorigin="anonymous"/.test(read("login.html")));
});

Deno.test("without JavaScript every page says so, and the raw template is hidden", () => {
  const line = (p) => read(p).match(/<noscript><style>x-dc\{display:none\}<\/style><p [^>]*>([^<]*)<\/p><\/noscript>\n<x-dc>/)?.[1];
  for (const p of ["landing/index.html", ...Object.keys(TITLES)]) assertEquals(line(p), "NicheInk needs JavaScript to show this page. Turn it on in your browser, then load the page again.", p);
});

Deno.test("the landing: Log in and Get started go to the real pages, no demo link is left", () => {
  const s = read("landing/index.html"), body = s.slice(s.indexOf("</helmet>"));
  assert(!s.includes("#login") && !s.includes("#start") && !s.includes("open-from-disk") && !/\balert\(/.test(s));
  assertEquals([count(body, 'href="../login.html"'), count(body, 'href="../signup.html"')], [2, 8]);
});

Deno.test("every file the two designs name is there", () => {
  for (const [p, base] of [["landing/index.html", "landing/"], ["login.html", ""]]) {
    const names = new Set([...read(p).matchAll(/["'(](\.\.?\/[\w./-]+\.(?:js|css|webp|png|svg|html|woff2))["')]/g)].map((m) => m[1]));
    assert(names.size > 5, p);
    for (const n of names) assert(exists(base + n), `${p}: ${n}`);
  }
  for (const m of read("landing/vendor/google-fonts/fonts.css").matchAll(/url\(["']?([^"')]+)/g)) assert(exists("landing/vendor/google-fonts/" + m[1]), m[1]);
});

Deno.test("the logos: Google's own file, simple-icons shapes, no empty box, hidden from screen readers", async () => {
  const sha = async (b) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("");
  assertEquals(await sha(Deno.readFileSync(new URL("landing/assets/logos/google-signin-light.png", ROOT))), "2bc2ae8e4c67de66d74bf1deed12cd8f22981270266a487576b671b0b4df361c");
  const s = read("login.html"), l = read("landing/index.html");
  for (const [w, c] of [["Google", "google"], ["Facebook", "facebook"]]) for (const v of ["Log in", "Sign up"]) assert(s.includes(`<span class="au-ico-slot au-ico-${c}" aria-hidden="true"></span><span>${v} with ${w}</span>`), `${v} ${w}`);
  // The sha256 of each shape as it is in simple-icons 16.42.0.
  const shape = Object.fromEntries([...l.matchAll(/<span class="ft-slot" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="([^"]+)"><\/path><\/svg><\/span>(\w+)<\/a>/g)].map((m) => [m[2], m[1]]));
  const got = {};
  for (const [k, d] of Object.entries(shape)) got[k] = (await sha(new TextEncoder().encode(d))).slice(0, 16);
  assertEquals(got, { YouTube: "8142fbc0e697bc1b", TikTok: "4ad895b5783ca940", Instagram: "acf15f9fb76fd2bd", Facebook: "910dcaa575f731d3" });
  const fb = read("landing/assets/logos/facebook.svg");
  assert(fb.includes(`d="${shape.Facebook}"`) && fb.includes('fill="#0866FF"'));
  for (const x of [s, l]) assert(!/-slot\{[^}]*dashed/.test(x));
});

Deno.test("the footer: the 4 links under HANDLES go to the owner's accounts", () => {
  const s = read("landing/index.html"), column = s.match(/>HANDLES<\/p><ul>(.*?)<\/ul>/s)[1];
  const links = [...column.matchAll(/<a href="([^"]*)" target="_blank" rel="noopener"[^>]*>.*?<\/span>(\w+)<\/a>/gs)].map((m) => [m[2], m[1]]);
  assertEquals(links, [
    ["YouTube", "https://www.youtube.com/@nicheink"],
    ["TikTok", "https://www.tiktok.com/@nicheinkai"],
    ["Instagram", "https://www.instagram.com/nicheinkai/"],
    ["Facebook", "https://www.facebook.com/nicheink"],
  ]);
  assertEquals(count(column, "<a "), 4);
  for (const [name, url] of links) assertEquals(count(s, `"${url}"`), 1, name);
  assert(!column.includes('href="#"'));
});

Deno.test("the landing: no brackets and no note to ourselves, each plan has its own words (owner, Jan 1, 2027)", () => {
  const s = read("landing/index.html");
  for (const x of ["[N]", "[20%]", "Add this screen", "SCREENSHOT"]) assert(!s.includes(x), x);
  const plan = (name) => {
    const a = s.match(new RegExp(`<h3>${name}</h3>.*?</article>`, "s"))[0];
    return [...a.matchAll(/<li class="pr-li">.*?<\/span>([^<]*)<\/li>/gs)].map((m) => m[1]);
  };
  for (const [name, at, words] of [
    ["Author", 0, "A few book projects at a time"],
    ["Studio", 1, "More book projects than Author"],
    ["Publisher", 1, "The most book projects of any plan"],
    ["Publisher", 2, "The most pen names of any plan"],
  ]) {
    assertEquals(plan(name)[at], words, name);
    assertEquals(count(s, words), 1, words);
  }
  assertEquals(count(s, "SAVE 20%"), 1);
  // The two boxes wait for their pictures until the whole website is done, like the 3 "coming soon" boxes.
  for (const x of ["WORD SEARCH MAKER", "SUDOKU MAKER"]) assertEquals(count(s, `<b>${x}</b><span>Screen to come</span>`), 1, x);
  // The owner keeps it: he will build the crossword tool.
  assert(s.includes("Crossword, word search and sudoku interiors."));
});

Deno.test("nothing of the real book is on the public pages", () => {
  for (const p of ["landing/index.html", "login.html"]) assert(!/Micro Study Habits/i.test(read(p)), p);
});
