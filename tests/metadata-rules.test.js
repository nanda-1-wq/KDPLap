// deno test --allow-read tests/metadata-rules.test.js   (from the repo root)
// v3 stage 1, Part 2: the rules of 10 Metadata. No DOM, no network. Two tables of
// cases are read from supabase/tests/sql/t0042.sql, where Postgres answered them.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/title-checks.js";
import "../js/metadata-rules.js";

const R = globalThis.kdpMetadataRules;
const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));
const M42 = read("supabase/migrations/0042_book_metadata.sql");
const T42 = read("supabase/tests/sql/t0042.sql");
const codes = (list) => list.map((x) => `${x.code}:${x.level}`);

// The rule of metadata_html_ok, read from 0042 itself.
const [, TAGS] = M42.match(/regexp_replace\(p, '([^']+)', '', 'g'\) !~ '\[<>\]'/);
const htmlOk = (s) => !/[<>]/.test(s.replace(new RegExp(TAGS, "g"), ""));

const CTX = {
  title: "Micro Study Habits for Busy Adult Learners",
  subtitle: "Ten-minute routines that fit a full workday",
  categories: ["Books › Education & Teaching › Studying & Workbooks › Study Skills", "Books › Self-Help › Time Management"],
  competitors: [{ title: "Atomic Habits: An Easy & Proven Way", author: "James Clear" }, { title: "The Complete Study Plan", author: "Mara Quinn & Dev Shah" }, { title: "Grit", author: "A. Duckworth" }],
};
const kw = (text, more) => R.checkKeyword(text, { ...CTX, ...more });

// ── keywords ──
Deno.test("keyword: the phrases of design 97 have no red or amber, and an empty box has nothing", () => {
  for (const k of ["study habits for adults", "learning while working full time", "time management for students", "how to focus when studying", "", "  "]) assertEquals(kw(k), [], k);
  // all four words are in the title and the categories of design 97
  assertEquals(kw("adult education study skills"), [{ code: "used", level: "info", text: "These words are already in your title and categories, so this box can carry something new." }]);
  assertEquals(R.checkKeyword("chair yoga"), []);   // no ctx at all
});

Deno.test("keyword: over 50 is red and says how many (design 97b: 52/50)", () => {
  assertEquals(kw("k".repeat(50)), []);
  assertEquals(kw("k".repeat(51)), [{ code: "long", level: "red", text: "1 character too long. KDP keeps 50." }]);
  assertEquals(kw("k".repeat(52))[0].text, "2 characters too long. KDP keeps 50.");
  assertEquals(kw("é".repeat(50)), []);
  assertEquals(kw("𝒌".repeat(50)), []);   // characters, as char_length counts them, not UTF-16 units
});

Deno.test("keyword: HTML and quotation marks are red, an apostrophe is not", () => {
  assertEquals(codes(kw("<b>yoga")), ["html:red"]);
  assertEquals(codes(kw("a > b")), ["html:red"]);
  assertEquals(codes(kw("yoga &amp; rest")), ["html:red"]);
  assertEquals(codes(kw('"yoga"')), ["quotes:red"]);
  assertEquals(codes(kw("“yoga”")), ["quotes:red"]);
  assertEquals(kw("women's yoga"), []);
  assertEquals(kw("women’s yoga"), []);
  assertEquals(kw("mind & body"), []);
});

Deno.test("keyword: sales, rank and “free” are red (design 97b wording)", () => {
  assertEquals(kw("study habits book bestseller"), [{ code: "sales", level: "red", text: "Remove “bestseller”. KDP does not allow sales claims in keywords." }]);
  for (const k of ["#1 study guide", "best sellers study", "study guide on sale", "sales rank study", "cheap study guide", "free study guide", "number 1 study guide"]) assertEquals(codes(kw(k)), ["sales:red"], k);
  assertEquals(kw("gluten-free recipes"), []);
  assertEquals(kw("freedom and salesforce"), []);
});

Deno.test("keyword: “free” alone, first, or after a small word or a number is a sales claim (red)", () => {
  for (const k of ["free", "Free book", "recipes for free", "a free guide", "100 free recipes"]) {
    assertEquals(codes(kw(k)), ["sales:red"], k);
    assertEquals(kw(k)[0].text, `Remove “${k.startsWith("Free") ? "Free" : "free"}”. KDP does not allow sales claims in keywords.`);
  }
});

Deno.test("keyword: “free” after a claim word is a sales claim (red), not “get-free” (Part 6, item 6)", () => {
  for (const k of ["get free recipes", "Download Free planner", "totally free yoga", "completely free guide", "absolutely free", "all free recipes", "100% free yoga", "100 % free yoga"]) {
    assertEquals(codes(kw(k)), ["sales:red"], k);
  }
  assertEquals(kw("get free recipes")[0].text, "Remove “free”. KDP does not allow sales claims in keywords.");
  // a word that only holds a claim word is a real word
  for (const k of ["allergen free", "small free", "target free", "get stress free"]) assertEquals(codes(kw(k)), ["free_word:amber"], k);
});

Deno.test("keyword: “free” after a real word is amber with the hyphen hint (gluten free, stress free)", () => {
  assertEquals(kw("gluten free recipes"), [{ code: "free_word", level: "amber", text: "KDP can read “free” as a sales claim. If you mean “gluten-free”, write it with a hyphen." }]);
  for (const k of ["sugar free", "Stress Free living", "dairy, free"]) assertEquals(codes(kw(k)), ["free_word:amber"], k);
  for (const k of ["gluten-free recipes", "Stress-Free living"]) assertEquals(kw(k), [], k);
  // both kinds in one box: both are said; another sales word stays red on its own
  assertEquals(codes(kw("free gluten free recipes")), ["sales:red", "free_word:amber"]);
  const both = kw("gluten free bestseller");
  assertEquals([codes(both), both[0].text], [["sales:red", "free_word:amber"], "Remove “bestseller”. KDP does not allow sales claims in keywords."]);
});

Deno.test("keyword: words about time are red, “new” on its own is not", () => {
  for (const k of ["study guide available now", "new release study guide", "Coming-Soon study"]) assertEquals(codes(kw(k)), ["time:red"], k);
  assertEquals(kw("study guide available now")[0].text, "Remove “available now”. KDP does not allow words about time in keywords.");
  for (const k of ["new moms", "moving to new york", "2026 planner"]) assertEquals(kw(k), [], k);
});

Deno.test("keyword: quality claims are red, “best practices” is not", () => {
  for (const k of ["best study guide", "must-read study guide", "study tips best"]) assertEquals(codes(kw(k)), ["quality:red"], k);
  assertEquals(kw("best study guide")[0].text, "Remove “best”. KDP does not allow claims about quality in keywords.");
  for (const k of ["nursing best practices", "best friend activities", "best man speech"]) assertEquals(kw(k), [], k);
  assertEquals(codes(kw("best seller")), ["sales:red"]);   // said once
});

Deno.test("keyword: Amazon program names are red, Amazon and Kindle alone are not", () => {
  for (const k of ["kindle unlimited study", "Kindle-Unlimited", "KDP Select books", "prime reading"]) assertEquals(codes(kw(k)), ["program:red"], k);
  assertEquals(kw("kindle unlimited study")[0].text, "Remove “kindle unlimited”. KDP does not allow Amazon program names in keywords.");
  for (const k of ["amazon rainforest animals", "prime numbers", "kindle user guide"]) assertEquals(kw(k), [], k);
});

Deno.test("keyword: an author or a book from 02 Research is amber", () => {
  assertEquals(kw("atomic habits study method"), [{ code: "book", level: "amber", text: "“Atomic Habits” is another author’s book. KDP can remove keywords that name other books." }]);
  assertEquals(kw("james clear method"), [{ code: "author", level: "amber", text: "“James Clear” is an author from your Research. KDP can remove keywords that name other authors." }]);
  assertEquals(codes(kw("dev shah learning")), ["author:amber"]);
  assertEquals(codes(kw("complete study plan")), ["book:amber"]);   // without its "The"
  assertEquals(kw("grit for students"), []);                        // a one-word title is a plain word
  assertEquals(R.checkKeyword("atomic habits study method", {}), []);
  // the words of my own title are mine, also when a competitor has them
  assertEquals(kw("study habits at work", { competitors: [{ title: "Study Habits", author: "" }] }), []);
});

Deno.test("keyword: a box with only words of the title, subtitle or a category is an info", () => {
  assertEquals(kw("micro study habits"), [{ code: "used", level: "info", text: "These words are already in your title, so this box can carry something new." }]);
  assertEquals(kw("routines for a workday")[0].text, "These words are already in your subtitle, so this box can carry something new.");
  assertEquals(kw("time management")[0].text, "These words are already in your categories, so this box can carry something new.");
  assertEquals(kw("micro study routines")[0].text, "These words are already in your title and subtitle, so this box can carry something new.");
  assertEquals(kw("Workday")[0].text, "This word is already in your subtitle, so this box can carry something new.");
  assertEquals(kw("micro study planner"), []);   // one new word is enough
  assertEquals(kw("how to"), []);
});

Deno.test("keyword: a plural or spacing repeat of an earlier box is an info on the later one", () => {
  const boxes = ["work sheet", "memory games", "worksheets", "memory game", "stories", "story", "movie", "movies"];
  const at = (i) => kw(boxes[i], { keywords: boxes, index: i });
  assertEquals(at(0), []);
  assertEquals(at(2), [{ code: "repeat", level: "info", text: "This repeats keyword 1. Use this box for something new." }]);
  assertEquals(at(3)[0].text, "This repeats keyword 2. Use this box for something new.");
  assertEquals([codes(at(5)), codes(at(7))], [["repeat:info"], ["repeat:info"]]);
  assertEquals(kw("", { keywords: ["", ""], index: 1 }), []);
});

Deno.test("keyword: several problems are all named, red first, then amber, then info", () => {
  assertEquals(codes(kw('free "atomic habits" available now', { keywords: ["free atomic habits available now", ""], index: 1 })), ["quotes:red", "sales:red", "time:red", "book:amber", "repeat:info"]);
});

// ── description ──
const desc = (s) => R.checkDescription(s, {});
const DESIGN = "<h4>Study in ten minutes a day, even after a full shift.</h4><p>You want to learn, but work, family and errands take the hours. This book turns study into small habits you can start tonight, with no all-night sessions and no guilt.</p>"
  + "<ul><li>Build a ten-minute routine that survives busy weeks</li><li>Remember more with short reviews spaced over days</li><li>Pick the right time of day for your energy</li></ul><p>Written for adults who learn around a job, one small step at a time.</p>";

Deno.test("description: design 97's text has nothing to say, an empty one neither", () => {
  assertEquals([desc(DESIGN), desc(""), desc(null)], [[], [], []]);
});

Deno.test("description: tags count, over 4,000 is red (design 97b: 212 over)", () => {
  assertEquals(R.descriptionLength("<p>ab</p>"), 9);
  assertEquals(desc(`<p>${"d".repeat(3993)}</p>`), []);
  assertEquals(desc(`<p>${"d".repeat(3994)}</p>`), [{ code: "long", level: "red", text: "1 character over. KDP stops the description at 4,000, so the end would be cut." }]);
  assertEquals(desc("d".repeat(4212))[0].text, "212 characters over. KDP stops the description at 4,000, so the end would be cut.");
  assertEquals(R.descriptionLength("𝒌"), 1);
});

Deno.test("description: web, email, phone and emoji are red", () => {
  for (const t of ["See https://x.y", "See WWW.x.y", "Go to mysite.com today"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["web:red"], t);
  for (const t of ["Write to me@site.com", "Write to me&#64;site.com"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["email:red"], t);
  for (const t of ["Call (555) 123-4567", "555-123-4567", "+92 300 1234567", "WhatsApp 0300 1234567", "Ring 03001234567"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["phone:red"], t);
  for (const t of ["Learn fast 🚀", "I ❤\ufe0f books", "🇵🇰", "1\ufe0f\u20e3 Start"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["emoji:red"], t);
  for (const t of ["From 2019-2024, 1,000,000 people", "ISBN 978-0-306-40615-7", "ISBN 0306406152", "Ages 8-12 and 13-18, 10 20 30", "Nicorette® and Lego™ © 2026 ✓", "The end.Community starts", "awww.that is nice"]) assertEquals(desc(`<p>${t}</p>`), [], t);
});

Deno.test("description: a web address with a part in front is red too (v3 stage 3, Part 3b)", () => {
  for (const t of ["Go to shop.corven-habits.com today", "See studyhabits.example.com.", "My.Shop.Corven-Habits.NET", "Files at a.b.c.corven.org"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["web:red"], t);
  for (const t of ["Protect your .com name", "The end.Community starts", "Save it as notes.final.docx", "Use Node.js and i.e. or e.g.", "Pages 3.5 to 4.2", "Wait...com", "One.Two.Commas"]) assertEquals(desc(`<p>${t}</p>`), [], t);
  // An email address is an email address, not a web address.
  for (const t of ["Write to me@mail.site.com", "Write to first.last@site.com", "Write to me@site.co.org"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["email:red"], t);
});

Deno.test("description: price, time words, review quotes and review requests are amber", () => {
  for (const t of ["Only $9.99", "Save 20 dollars", "Get a discount", "Now on sale"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["price:amber"], t);
  for (const t of ["Available now", "For a limited time", "Order now"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["time:amber"], t);
  for (const t of ["“This book changed my life.” — Jane", "&quot;A wonderful small book&quot; - a reader", "★★★★★ great", "A 5-star read"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["quote:amber"], t);
  for (const t of ["Please leave a review", "Leave an honest review on Amazon", "Write us a short review", "Rate this book"]) assertEquals(codes(desc(`<p>${t}</p>`)), ["review:amber"], t);
  for (const t of ["How to write a literature review", "Use short weekly reviews", "The word “study” - explained"]) assertEquals(desc(`<p>${t}</p>`), [], t);
});

Deno.test("keyword and description: a very long pasted text does not hang", () => {
  const t0 = performance.now();
  for (const t of ["a".repeat(200000) + "@", "1".repeat(200000), '"a'.repeat(50000), "leave " + " ".repeat(200000), "a.".repeat(100000), "leave a ".repeat(20000)]) { desc(t); kw(t); }
  assert(performance.now() - t0 < 10000, `${Math.round(performance.now() - t0)} ms`);
});

// ── categories and names ──
Deno.test("category: over 250 and a 4th are red, the same one twice amber, one without levels an info", () => {
  const A = "Books › Self-Help › Time Management";
  assertEquals([R.checkCategory(A), R.checkCategory(" "), R.checkCategory(A, { categories: [A], index: 0 })], [[], [], []]);
  assertEquals(codes(R.checkCategory(`Books › ${"c".repeat(242)}`)), []);
  assertEquals(R.checkCategory(`Books › ${"c".repeat(243)}`), [{ code: "long", level: "red", text: "1 character too long. Keep it to 250." }]);
  assertEquals(codes(R.checkCategory("g › h", { categories: ["a › b", "c › d", "e › f", "g › h"], index: 3 })), ["count:red"]);
  assertEquals(codes(R.checkCategory("books > self-help > time management", { categories: [A, "books > self-help > time management"], index: 1 })), ["repeat:amber"]);
  assertEquals(R.checkCategory("Time Management"), [{ code: "levels", level: "info", text: "Type it the way KDP shows it, with › between levels." }]);
});

Deno.test("name: no last name and over 100 are red, a name that differs from the cover is amber", () => {
  assertEquals(R.checkName("Nora Mae", "Hale", { penName: "Nora  Mae Hale" }), []);
  assertEquals(R.checkName(null, "Plato", { penName: "Plato" }), []);
  assertEquals(codes(R.checkName("Nora", " ")), ["last:red"]);
  assertEquals(codes(R.checkName("n".repeat(101), "h".repeat(101))), ["first_long:red", "last_long:red"]);
  assertEquals(R.checkName("n".repeat(100), "h".repeat(100)), []);
  assertEquals(R.checkName("Nora", "Hale", { penName: "Nora Mae Hale" }), [{ code: "cover", level: "amber", text: "The cover says “Nora Mae Hale”. KDP checks that the author matches the cover." }]);
});

Deno.test("splitName: the rule of book_metadata_guard (last word is the last name, spaces cleaned)", () => {
  for (const [pen, first, last] of [["Nora Mae Hale", "Nora Mae", "Hale"], ["  Nora \t Mae\n Hale ", "Nora Mae", "Hale"], ["Plato", null, "Plato"], ["", null, null], ["   ", null, null], [null, null, null],
    ["J. R. R. Tolkien", "J. R. R.", "Tolkien"], ["Ana-Maria O’Neil", "Ana-Maria", "O’Neil"], ["a\u2003b", "a", "b"], ["a\u00a0b", "a", "b"], ["李 小龍", "李", "小龍"]]) {
    assertEquals(R.splitName(pen), { first, last }, JSON.stringify(pen));
  }
  // the guard still reads the name this way
  assert(M42.includes(String.raw`btrim(regexp_replace(p.name, '\s+', ' ', 'g'))`) && M42.includes("substring(v_name from '[^ ]+$')"));
});

Deno.test("splitName: a name splits at the 29 spaces of the live database, and at no other mark", () => {
  // Checked on live by Claude chat, Dec 15: the code points that match the space class there.
  const SPACES = [0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x85, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000];
  assertEquals(SPACES.length, 29);
  const at = (n) => R.splitName(`a${String.fromCodePoint(n)}b`), hex = (n) => `U+${n.toString(16)}`;
  for (const n of SPACES) assertEquals(at(n), { first: "a", last: "b" }, hex(n));
  for (const n of [0x200b, 0xfeff, 0x180e]) assertEquals(at(n), { first: null, last: `a${String.fromCodePoint(n)}b` }, hex(n));
});

// ── cleanHtml ──
const HTML = [
  ["plain words stay plain", "Hello world", "Hello world"],
  ["the 8 tags stay", "<h4>Study</h4><p><b>Bold</b> <i>it</i><br>next</p><ul><li>one</li></ul><ol><li>two</li></ol>", "<h4>Study</h4><p><b>Bold</b> <i>it</i><br>next</p><ul><li>one</li></ul><ol><li>two</li></ol>"],
  ["strong is b, em is i, joined", "<strong>a</strong><b>b</b> <em>c</em>", "<b>ab</b> <i>c</i>"],
  ["h1 to h6 are h4", "<h1>a</h1><H2 class=x>b</H2><h3>c</h3><h5>d</h5><h6>e</h6>", "<h4>a</h4><h4>b</h4><h4>c</h4><h4>d</h4><h4>e</h4>"],
  ["attributes go", "<p class=\"a\" onclick=\"x()\" style='color:red'>x</p >", "<p>x</p>"],
  ["a > inside an attribute does not end the tag", "<p title=\"a>b\" data-x='<b>'>x</p>", "<p>x</p>"],
  ["u, span, a and font go, the text stays", '<p><u>a</u> <span>b</span> <a href="javascript:alert(1)">c</a><font size=7>d</font></p>', "<p>a b cd</p>"],
  ["img, svg and iframe go", "a<img src=x onerror=alert(1)><svg/onload=alert(1)>b<iframe src=x></iframe>c", "abc"],
  ["script and style go with their text", "a<script>alert('<p>1</p>')</script><STYLE type='x'>p{}</STYLE ><p>b</p>", "<p>a</p><p>b</p>"],
  ["an open script takes the rest", "<p>a</p><script>alert(1)<p>b", "<p>a</p>"],
  ["</scripty> does not close a script", "a<script>x</scripty>y</script>b", "ab"],
  ["a tag hidden in a tag", "<scr<b>ipt>alert(1)</scr</b>ipt>", "ipt&gt;alert(1)ipt&gt;"],
  ["a tag made by removing one", "<<b>p onclick=x>", "&lt;<b>p onclick=x&gt;</b>"],
  ["a double tag", "<scr<script>ipt>alert(1)</scr</script>ipt>", "ipt&gt;alert(1)ipt&gt;"],
  ["comments go", "a<!-- <p>x</p> -->b<!--[if gte mso 9]><xml><w:x>1</w:x></xml><![endif]-->c", "abc"],
  ["an open comment takes the rest", "a<!-- <b>x", "a"],
  ["CDATA goes", "a<![CDATA[<script>alert(1)</script> x > y]]>b", "ab"],
  ["doctype, xml and Word marks go", "<!DOCTYPE html><?xml version='1.0'?><p>a<o:p></o:p><![if !supportLists]>b<![endif]></p>", "<p>ab</p>"],
  ["a lone < or > is escaped", "a < b > c <3 5<", "a &lt; b &gt; c &lt;3 5&lt;"],
  ["a tag that never ends is text", "x <img src=x onerror=alert(1)", "x &lt;img src=x onerror=alert(1)"],
  ["open tags are closed", "<p>a <b>b <i>c", "<p>a <b>b <i>c</i></b></p>"],
  ["crossed tags", "<b>a<i>b</b>c</i>", "<b>a<i>b</i></b><i>c</i>"],
  ["bold over two paragraphs", "<b><p>a</p><p>b</p></b><p>c</p>", "<p><b>a</b></p><p><b>b</b></p><p>c</p>"],
  ["the Google Docs wrapper is not bold", '<b style="font-weight:normal;" id="docs-internal-guid-1"><p><span>a</span></p><p><b>b</b></p></b>', "<p>a</p><p><b>b</b></p>"],
  ["stray closing tags", "</p></b></li></ul>a</i>", "a"],
  ["empty tags go", "<p></p><p><br></p><p>&nbsp;</p><h4> </h4><ul><li></li></ul><b></b><p>a</p>", "<p>a</p>"],
  ["div, quote and table rows are paragraphs", "<div>a</div><div><div>b</div>c</div><blockquote>d</blockquote><table><tr><td>e</td><td>f</td></tr></table>", "<p>a</p><p>b</p><p>c</p><p>d</p><p>e f</p>"],
  ["text next to a block gets its own paragraph", "a<p>b</p>c", "<p>a</p><p>b</p><p>c</p>"],
  ["a paragraph inside a list item", "<ul><li><p>a</p></li><li><p>b</p><p>c</p></li></ul>", "<ul><li>a</li><li>b<br>c</li></ul>"],
  ["nested lists", "<ul><li>a<ul><li>b</li><li>c</li></ul></li><li>d</li></ul>", "<ul><li>a<ul><li>b</li><li>c</li></ul></li><li>d</li></ul>"],
  ["a list directly in a list goes into the item above", "<ul><li>a</li><ol><li>b</li></ol><li>c</li></ul>", "<ul><li>a<ol><li>b</li></ol></li><li>c</li></ul>"],
  ["an empty list in an item is a new line, not two words together", "<ul><li><i>a<ul><li></li></ul>b</i></li><li>c<ul></ul></li></ul>", "<ul><li><i>a<br>b</i></li><li>c</li></ul>"],
  ["a list item without a list", "<li>a</li><li>b</li>", "<p>a</p><p>b</p>"],
  ["words in a list without an item", "<ul>a<li>b</ul>c", "<ul><li>a</li><li>b</li></ul><p>c</p>"],
  ["hard spaces and line marks are spaces", "a&nbsp;b\u00a0c\u2028d\u2029e&#160;f &#x2028; g\r\n\th", "a b c d e f g h"],
  ["spaces move out of the tags", "<p> a<b> b </b>c </p>", "<p>a <b>b</b> c</p>"],
  ["entities: one & once, names read, unknown ones kept", "R&D &amp; &AMP; &mdash; &#8217; &#146; &eacute; &bogus; &copy", "R&amp;D &amp; &amp; — ’ ’ &eacute; &bogus; &amp;copy"],
  ["an escaped tag stays text", "&lt;script&gt; &#60;b&#62; &#x3C;i> &amp;lt;u&amp;gt;", "&lt;script&gt; &lt;b&gt; &lt;i&gt; &amp;lt;u&amp;gt;"],
  ["bytes Postgres or KDP cannot take go", "a\u0000b\u0007c&#0;d&#xD800;e\ud800f&#99999999999;g\ufeffh😀", "abcdefgh😀"],
  ["br forms, at most one empty line", "a<br/>b</br>c<BR clear=all><br><br><br>d<br>", "a<br>b<br>c<br><br>d"],
  ["uppercase tags", "<P>a</P><UL><LI>b</LI></UL>", "<p>a</p><ul><li>b</li></ul>"],
  ["nothing", "", ""],
  ["null", null, ""],
  ["only tags", "<div><span></span><br></div>", ""],
];
for (const [name, html, want] of HTML) {
  Deno.test(`cleanHtml: ${name}`, () => {
    const got = R.cleanHtml(html);
    assertEquals(got, want);
    assert(htmlOk(got), `0042 refuses ${got}`);
    assertEquals(R.cleanHtml(got), got, "cleaned twice is the same");
  });
}

Deno.test("cleanHtml: every tag case of t0042.sql is saved after cleaning; the ones Postgres took are unchanged", () => {
  const rows = [...T42.match(/insert into tags values\n([\s\S]*?);\n/)[1].matchAll(/\('((?:[^']|'')*)', E?'((?:[^']|'')*)', (true|false)\)/g)].map((m) => [m[1], m[2].replace(/''/g, "'").replace(/\\n/g, "\n"), m[3] === "true"]);
  assertEquals(rows.length, 26);
  for (const [name, html, ok] of rows) {
    assertEquals(htmlOk(html), ok, `the mirror of metadata_html_ok: ${name}`);
    const got = R.cleanHtml(html);
    assert(htmlOk(got), `${name}: ${got}`);
    if (ok && name !== "plain text") assertEquals(got, html, name);   // "plain text" has a bare &, which becomes &amp;
  }
});

Deno.test("cleanHtml: 40,000 random mixes of hostile pieces all pass 0042, are balanced and stay the same when cleaned again", () => {
  const P = ["<", ">", "</", "<!", "<!--", "-->", "<![CDATA[", "]]>", "<?", "'", '"', "=", "&", "&lt", ";", "&#60;", "&nbsp;", " ", "\n", "\u2028", "\u0000", "a", "b x", "p", "script", "<script>", "</script>", "<style", "<b>", "</b>", "<strong", "<i>", "</em>", "<p>", "</p>", '<p title=">">', "<h1>", "</h4>",
    "<ul>", "<ol>", "</ul>", "</ol>", "<li>", "</li>", "<br>", "<br/", "<div>", "</div>", "<td>", "<img src=x onerror=alert(1)", "/>", "</>", "<hr>", "<tr>", "</br>", "</script ", "<b style='font-weight:400'>", "&#x3c", "😀", "\ud83d", "\ude00"];
  let seed = 42;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let k = 0; k < 40000; k++) {
    let s = "";
    for (let i = 1 + rnd(24); i > 0; i--) s += P[rnd(P.length)];
    const got = R.cleanHtml(s), stack = [];
    assert(htmlOk(got), `${JSON.stringify(s)} → ${got}`);
    assertEquals(R.cleanHtml(got), got, JSON.stringify(s));
    for (const [, end, tag] of got.matchAll(/<(\/?)(p|b|i|h4|ul|ol|li)>/g)) {
      if (end) assertEquals(stack.pop(), tag, `${JSON.stringify(s)} → ${got}`); else stack.push(tag);
    }
    assertEquals(stack, [], JSON.stringify(s));
    assert(!/\p{Cs}|\0/u.test(got), JSON.stringify(s));   // Postgres takes every character
  }
});

Deno.test("cleanHtml: very long input keeps every word and does not hang", () => {
  const n = 60000, t0 = performance.now();
  assertEquals(R.cleanHtml("<p>word</p>".repeat(n)), "<p>word</p>".repeat(n));
  for (const piece of ["<", "<a ", '<a ="', "<!--", "<![CDATA[", "<script>", "<ul><li>a", "<b><i>a", "&", "&#", "</", '<a =">" ', "<!", "a <"]) assert(htmlOk(R.cleanHtml(piece.repeat(n))), piece);
  assert(htmlOk(R.cleanHtml("<a ".repeat(n) + '=">"')));
  assert(performance.now() - t0 < 10000, `${Math.round(performance.now() - t0)} ms`);
});

Deno.test("cleanHtml: lists go at most 4 deep, deeper words stay", () => {
  const got = R.cleanHtml("<ul><li>a".repeat(9));
  assertEquals((got.match(/<ul>/g) || []).length, 4);
  assertEquals((got.match(/a/g) || []).length, 9);
});

// ── missing and ready ──
const GOOD = {
  book: { title: "Chair Yoga", subtitle: "Gentle moves", pen_name_id: "p1", pen_name: "Nora Hale" },
  metadata: { author_first: "Nora", author_last: "Hale", description: "<p>Good text.</p>", keywords: ["chair yoga", "", "gentle exercise"], categories: ["Books › Health"], explicit: false, rights: "own",
    ai_used: "no", ai_text: null, ai_images: null, ai_translations: null, ai_tools: null, isbn_choice: "kdp", needs_review: false, review_reasons: [] },
  print: { trim: "6x9", paper: "white", isbn: null, pdf: { pages: 48, current: true } },
  ai: { sections: 4, sections_ai: 0, parts_ai: 0, back_cover_ai: false },
};
const state = (metadata, more) => ({ ...GOOD, ...more, metadata: metadata === null ? null : { ...GOOD.metadata, ...metadata } });

// "keywords = array[repeat('k', 50)]" and the like, as in t0042.sql, read into a plain object.
function value(e) {
  if (/^(null|true|false)$/.test(e)) return JSON.parse(e);
  if (e === "'{}'") return [];
  if (e.startsWith("array[")) return [value(e.slice(6, -1))];   // the cases have one item each
  return e.split(" || ").map((x) => {
    const r = x.match(/^repeat\('(.)', (\d+)\)$/);
    if (r) return r[1].repeat(Number(r[2]));
    const s = x.match(/^'((?:[^']|'')*)'$/);
    if (!s) throw new Error(`t0042.sql: cannot read ${x}`);
    return s[1].replace(/''/g, "'");
  }).join("");
}
const sets = (sql) => Object.fromEntries(sql.split(/, (?=\w+ = )/).map((x) => x.match(/^(\w+) = ([\s\S]*)$/)).map(([, k, e]) => [k, value(e)]));
const WRONG = [...T42.match(/insert into wrong values\n([\s\S]*?);\n/)[1].matchAll(/\('((?:[^']|'')*)', '((?:[^']|'')*)', '([^']*)'\)/g)].map((m) => [m[1], m[2].replace(/''/g, "'"), m[3]]);

Deno.test("missing: the 31 cases Postgres answered in t0042.sql get the same answer", () => {
  assertEquals(WRONG.length, 31);
  assertEquals(R.missingForFinish(state({})), []);
  for (const [name, sql, want] of WRONG) assertEquals(R.missingForFinish(state(sets(sql))).join(","), want, name);
});

Deno.test("missing: no row yet, no title, no pen name, needs review; the subtitle is never asked; no book is null", () => {
  const none = "description_empty,categories,explicit,rights,ai_used,isbn_choice";
  assertEquals(R.missingForFinish(state(null)).join(","), `author_last,${none}`);   // t0042: pg_temp.miss(:K5)
  assertEquals(R.missingForFinish({ book: { title: " ", subtitle: null, pen_name_id: null }, metadata: null }).join(","), `title,pen_name,author_last,${none}`);
  assertEquals(R.missingForFinish(state({}, { book: { ...GOOD.book, subtitle: null } })), []);
  assertEquals(R.missingForFinish(state({ needs_review: true })), ["needs_review"]);
  assertEquals([R.missingForFinish(null), R.missingForFinish({ book: null })], [null, null]);
});

Deno.test("missing: everything wrong at once comes in the order of 0042", () => {
  const all = R.missingForFinish({ book: { title: "", pen_name_id: null }, metadata: { description: `<p>www.x.com ${"d".repeat(4000)}</p>`, keywords: ["k".repeat(51), '"a"'], categories: [], ai_used: "yes", needs_review: true } });
  assertEquals(all, R.MISSING.map(([c]) => c).filter((c) => !["description_empty", "ai_used", "ai_answers_conflict"].includes(c)));
});

const row = (s, code) => R.readyRows(s).find((r) => r.code === code);
Deno.test("ready: the 7 rows of design 97, with its words", () => {
  const s = state({ description: `<p>${"d".repeat(1233)}</p>`, keywords: ["a", "b", "c", "d", "e", "", ""], categories: ["Books › A", "Books › B"], ai_used: null });
  assertEquals(R.readyRows(s).map((r) => [r.label, r.text, r.done]), [
    ["Title, subtitle, author", "Done", true], ["Description", "1,240 characters", true], ["Keywords", "5 of 7 · optional", true], ["Categories", "2 of 3", true],
    ["Audience and rights", "Done", true], ["AI-generated content", "Not answered", false], ["Print details and ISBN", "Done", true]]);
  assertEquals(row(s, "ai").missing, ["ai_used"]);
  assertEquals(R.readyRows(null), []);
});

Deno.test("ready: every missing code belongs to one row, and that row is not done", () => {
  for (const [name, sql, want] of WRONG) {
    const rows = R.readyRows(state(sets(sql)));
    assertEquals(rows.flatMap((r) => r.missing).join(","), want, name);
    for (const r of rows) assertEquals(r.done, r.missing.length === 0, `${name}: ${r.code}`);
  }
  assertEquals(R.readyRows(state({}, { book: { title: "", pen_name_id: null } }))[0].missing, ["title", "pen_name"]);
  assertEquals(R.readyRows(state({ needs_review: true }))[0], { code: "title", label: "Title, subtitle, author", done: false, level: "amber", text: "Needs review", missing: ["needs_review"] });
});

Deno.test("ready: a red check SQL cannot make still keeps the row open (plan D2)", () => {
  const free = state({ keywords: ["free yoga", "", "best yoga"] });
  assertEquals(R.missingForFinish(free), []);
  assertEquals(row(free, "keywords"), { code: "keywords", label: "Keywords", done: false, level: "red", text: "2 to fix", missing: [] });
  const gluten = row(state({ keywords: ["gluten free recipes"] }), "keywords");
  assertEquals([gluten.done, gluten.level, gluten.text], [true, "amber", "1 of 7 · optional · check it"]);
  const phone = state({ description: "<p>Call 555-123-4567</p>" });
  assertEquals([R.missingForFinish(phone), row(phone, "description").level, row(phone, "description").done, row(phone, "description").text], [[], "red", false, "1 to fix"]);
  assertEquals(row(state({ description: "d".repeat(4212) }), "description").text, "212 characters over");
});

Deno.test("ready: amber marks a row but leaves it done", () => {
  assertEquals(row(state({ description: "<p>Only $5</p>" }), "description"), { code: "description", label: "Description", done: true, level: "amber", text: "14 characters · check it", missing: [] });
  assertEquals(row(state({ author_first: "N." }), "title"), { code: "title", label: "Title, subtitle, author", done: true, level: "amber", text: "Check the name", missing: [] });
  const ai = { sections: 4, sections_ai: 2, parts_ai: 0, back_cover_ai: false };
  assertEquals(row(state({ ai_used: "no" }, { ai }), "ai").text, "Check your answer");
  assertEquals(row(state({ ai_used: "yes", ai_text: "none", ai_images: "few_minimal", ai_translations: "none", ai_tools: "x" }, { ai }), "ai").level, "amber");
  assertEquals(row(state({ ai_used: "yes", ai_text: "some_minimal", ai_images: "none", ai_translations: "none", ai_tools: "x" }, { ai }), "ai"), { code: "ai", label: "AI-generated content", done: true, level: null, text: "Answered", missing: [] });
  assertEquals(row(state({ ai_used: "yes", ai_text: "none", ai_images: "none", ai_translations: "none", ai_tools: "x" }), "ai").text, "Answers do not agree");
  const pr = (print, m) => { const r = row(state(m || {}, { print }), "print"); return [r.text, r.level, r.done]; };
  assertEquals(pr({ pdf: null }), ["No Print PDF yet", "amber", true]);
  assertEquals(pr({ pdf: { pages: 48, current: false } }), ["Print PDF out of date", "amber", true]);
  assertEquals(pr({ isbn: null, pdf: { pages: 48, current: true } }, { isbn_choice: "own" }), ["Add your ISBN in 08", "amber", true]);
});

Deno.test("AI suggestion: no drafts, some, all; parts and the back cover count as AI text but never make it the entire work", () => {
  const S = (sections, sections_ai, parts_ai, back_cover_ai) => R.aiSuggestion({ sections, sections_ai, parts_ai, back_cover_ai });
  assertEquals(S(4, 0, 0, false), { used: "no", text: "none", codes: ["none"], line: "AI wrote a first draft in 0 of 4 sections." });
  assertEquals(S(20, 3, 0, false), { used: "yes", text: "some", codes: ["some_minimal", "some_extensive"], line: "AI wrote a first draft in 3 of 20 sections." });
  assertEquals(S(4, 4, 1, false), { used: "yes", text: "entire", codes: ["entire_minimal", "entire_extensive"], line: "AI wrote a first draft in 4 of 4 sections and 1 book part." });
  assertEquals(S(4, 0, 2, true), { used: "yes", text: "some", codes: ["some_minimal", "some_extensive"], line: "AI wrote a first draft in 0 of 4 sections, 2 book parts and the back cover text." });
  assertEquals(S(1, 0, 0, true).line, "AI wrote a first draft in 0 of 1 section and the back cover text.");
  assertEquals(S(0, 0, 0, false).used, "no");
  assertEquals(R.aiSuggestion(null).text, "none");
});

Deno.test("AI suggestion, v4 figures: their words count as AI text, never as the entire work; the hint stands only with them", () => {
  const S = (sections, sections_ai, figures_ai, more) => R.aiSuggestion({ sections, sections_ai, parts_ai: 0, back_cover_ai: false, figures_ai, ...more });
  assertEquals(S(12, 3, 2), { used: "yes", text: "some", codes: ["some_minimal", "some_extensive"], line: "AI wrote a first draft in 3 of 12 sections and the words of 2 figures." });
  assertEquals(S(12, 3, 1).line, "AI wrote a first draft in 3 of 12 sections and the words of 1 figure.");
  assertEquals(S(12, 0, 2), { used: "yes", text: "some", codes: ["some_minimal", "some_extensive"], line: "AI wrote a first draft in 0 of 12 sections and the words of 2 figures." });
  assertEquals(S(0, 0, 4).text, "some");
  assertEquals(S(4, 4, 1).text, "entire");
  assertEquals(S(12, 3, 2, { parts_ai: 2, back_cover_ai: true }).line, "AI wrote a first draft in 3 of 12 sections, 2 book parts, the back cover text and the words of 2 figures.");
  // No figure of the AI, and a reply from before 0045: as it was.
  assertEquals(S(12, 3, 0), S(12, 3, undefined));
  assertEquals(S(12, 0, 0), { used: "no", text: "none", codes: ["none"], line: "AI wrote a first draft in 0 of 12 sections." });
  // The hint.
  const HINT = "NicheInk drew these figures. AI suggested their words. KDP does not name this case, so this is the careful answer. You can change it.";
  assertEquals([1, 2, 900].map((n) => R.aiFiguresHint({ figures_ai: n })), [HINT, HINT, HINT]);
  assertEquals([null, undefined, {}, { figures_ai: 0 }, { figures_ai: null }, { sections: 4, sections_ai: 4 }].map((x) => R.aiFiguresHint(x)), ["", "", "", "", "", ""]);
  // The answers are checked against the suggestion as before: "none" for the text does not agree with a figure of the AI.
  const ai = { sections: 4, sections_ai: 0, parts_ai: 0, back_cover_ai: false, figures_ai: 1 };
  assertEquals(row(state({ ai_used: "no" }, { ai }), "ai").text, "Check your answer");
  assertEquals(row(state({ ai_used: "yes", ai_text: "some_minimal", ai_images: "none", ai_translations: "none", ai_tools: "x" }, { ai }), "ai").text, "Answered");
});

Deno.test("code lists: every code has its words in one place", () => {
  for (const k of ["AI_TEXT", "AI_IMAGES", "AI_TRANSLATIONS", "RIGHTS", "ISBN_CHOICE", "CONTRIBUTOR_ROLES", "REVIEW_REASONS", "MISSING"]) {
    assertEquals(R[k].every(([c, w]) => /^[a-z_]+$/.test(c) && w.length > 2 && !w.includes("—")), true, k);
    assertEquals(new Set(R[k].map(([c]) => c)).size, R[k].length, k);
  }
  assertEquals(R.wordsFor(R.AI_TEXT, "some_minimal"), "Some sections, with minimal or no editing");
  assertEquals(R.wordsFor(R.AI_IMAGES, "many_extensive"), "Many AI-generated images, with extensive editing");
  assertEquals(R.wordsFor(R.RIGHTS, "nope"), "");
});

Deno.test("title-checks.js shares its sales words and word helpers (one list for 04 and 10)", () => {
  const T = globalThis.kdpTitleChecks;
  assert(T.SALES_WORDS.has("bestseller") && T.SALES_PHRASES.includes("limited time") && T.SMALL.has("the"));
  assertEquals([T.words("Pain-Free, now"), T.plain("Pain-Free, now"), T.wholeWords("Pain-Free, now"), T.rawWords("#1 Pain-Free!")], [["pain", "free", "now"], "pain free now", ["pain-free", "now"], ["#1", "Pain-Free"]]);
  assertEquals([T.stem("routines"), T.mainTitle("A: b"), T.salesClaims("Free Bonus"), T.authorNames("by dev shah", CTX.competitors)], ["routine", "A", ["Free", "Bonus"], ["Dev Shah"]]);
});

// ── v3 stage 1 Part 6: the description's numbers and the preview ──
Deno.test("stillUnsourced: a number leaves the list when it leaves the text, as whole numbers only", () => {
  const s = (list, html) => R.stillUnsourced(list, html);
  assertEquals(s(["10", "1200", "1 in 4", "2.5"], "<p>10 steps, 1,200 readers.</p><ul><li>1 in 4 adults</li><li>2.5 hours</li></ul>"), ["10", "1200", "1 in 4", "2.5"]);
  assertEquals(s(["10"], "<p>100 steps, 10.5 or 10,5 or 210.</p>"), []);
  assertEquals(s(["10"], "<p>Only 10.</p>"), ["10"]);
  assertEquals(s(["200"], "<p>1,200 readers</p>"), []);
  assertEquals(s(["1 in 4"], "<p>1 out of 4 adults</p>"), ["1 in 4"]);
  assertEquals(s(["1 in 4"], "<p>1 in 40 adults, 4 in 1</p>"), []);
  assertEquals(s(["70"], "<p><b>70</b>% of adults</p>"), ["70"]);
  // not a number of ours, a repeat, too long or over 10: never sent to 0042 (text_items_ok 10, 20)
  assertEquals(s(["5", "5", "", null, "a.*", "9".repeat(21)], `<p>5 a.* ${"9".repeat(21)}</p>`), ["5"]);
  assertEquals(s(Array.from({ length: 12 }, (_, i) => String(i + 20)), `<p>${Array.from({ length: 12 }, (_, i) => i + 20).join(" ; ")}</p>`).length, 10);
  assertEquals(s(null, "<p>1</p>"), []);
});

Deno.test("previewText: about 200 characters of plain words, cut between words", () => {
  const p = R.previewText;
  assertEquals(p(""), { text: "", more: false });
  assertEquals(p("<p><br></p>"), { text: "", more: false });
  assertEquals(p("<p><b>Study</b> in ten &amp; more.</p><p>Next one</p>"), { text: "Study in ten & more. Next one", more: false });
  assertEquals(p("<h4>Inside</h4><ul><li>One</li><li>Two</li></ul><p>A<br>B</p>"), { text: "Inside • One • Two A B", more: false });
  assertEquals(p("<p>&lt;b&gt; stays words</p>").text, "<b> stays words");
  const long = p(`<p>${"word ".repeat(80)}</p>`);
  assertEquals([long.more, long.text.endsWith("word…"), [...long.text].length <= 201], [true, true, true]);
  assertEquals(p(`<p>${"abcd ".repeat(39)}abc, next words here</p>`).text.endsWith("abc…"), true);   // no comma before …
  assertEquals([...p(`<p>${"x".repeat(500)}</p>`).text].length, 201);
  assertEquals([...p(`<p>${"😀".repeat(300)}</p>`).text].length, 201);   // never half an emoji
});
