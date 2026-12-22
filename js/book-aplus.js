/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content, the page (design 99; states 99d and 99e; v3 stage 3, Part 5)
   /js/book-aplus.js   (used by app/book.html; load js/aplus-rules.js and js/aplus/* first)

   A view of step 11: book.html?id=<book>&step=11&view=aplus. js/book-publish.js hands
   the step area to it (kdpAplusPage.render), and the shell shows "Back to 11 Publish".

   Data (0043): one read, kdp.getAplus (aplus_json). It writes only book_aplus (the page,
   with the rev it read: 0 rows changed means another tab saved first) and
   book_aplus_history (the snapshots, with 0043's reasons). Nothing else.
   - First visit (no row): the row is made, a 'visit' snapshot is kept, then the 5 story
     pictures are made from the book in the browser (js/aplus/templates.js). No AI, no cost.
     What the book lacks (cover, locked 03, chapters) is listed with its Open link (99d,
     card 2); fewer facts make fewer modules. Without a locked 03, nothing of 03 is used.
   - Module cards in page order: the picture (drawn by js/aplus, the cover from the live
     cover through its marker), Move up and Move down, the alt text with its counter (red
     over kdpAplusRules.LIMITS.alt), the prompt, "Text under the picture" (99d card 6) and
     Remove (99d card 5: a 'remove' snapshot first).
   - "Your book changed since" (made.key differs; 99d card 4): Remake ('remake' snapshot
     first) or Keep this picture. A picture that could not be drawn: 99d card 3, Retry.
   - Save: 700 ms after typing, at once after a move, a remove or a remake. Saving, Saved,
     Not saved with Retry, Offline (editing goes on, the save waits for the connection).
     Another tab saved first: "Which version do you want to keep?" (99d card 7); the one
     not kept becomes a 'conflict' snapshot. Earlier versions: the last 10, and Restore
     keeps the page as it is first ('restore').
   - Marks (Mark as OK): read with the page; every save sends them cleaned by
     kdpAplusRules.applyMarks, which needs the book's facts (02's books for "other books"):
     the page is never saved before that one read is in (plan, Decided at STOP 2, item 4).
   - Part 6: Edit picture opens the picture editor (js/aplus/editor.js, design 99b) in the page's place, at
     &module=<id>. The header shows the module, Undo, Redo and Done after the save state; Back and Done return
     to the page with the focus on that card's Edit picture. Each edit goes back into the page (layers and
     background, made.key kept) and is saved by the same path, with the rev; the card is drawn again.
   - Part 7: Change picture (js/aplus/change-picture.js, design 99e card 13): a picture from the book, or the
     writer's own. The old picture goes in a 'remake' snapshot first. An own picture ({ asset, no_words_at }) has
     no layers until the writer adds some, and its alt text is the writer's. This Part also writes cover_assets
     and its file (an upload or a page picture), by kdp.uploadCoverAsset.
   - A picture whose file was removed in 09's Uploads keeps its place: "Picture missing" with Change picture (99e
     card 14). The page's read brings the row of every picture it uses, so a picture with no row is gone.
   - Part 8: Draft A+ words (js/aplus/draft-card.js, design 99d cards 10 to 12), in the intro card: one AI call
     (generate's aplus_words) writes the short words, alt text and prompt of the story pictures. Nothing is saved
     before Use these; then a 'draft' snapshot, the new pictures with the same ids, and the save with the rev.
   - Part 9: Add module (99e card 16) lists KDP's 17 modules: 7 are made here (the overlay counts twice, dark and
     light), 10 say "Make this one on KDP". A new one starts empty: no AI, no cost. The cards of 99e card 15: Three
     Images (three pictures, each with its own headline, text and alt text), Single Left and Right (the words beside
     the picture), the overlay (dark or light words on its box, saved as look) and Standard Text (no picture).
     A picture's key is its module's id, or its own id when the module has three: in the address (&module=), in the
     editor and in every action. spot(key) reads it.
   - Part 10: the side cards KDP's A+ rules (js/aplus/rules-card.js; 99, 99d card 8) and Download
     (js/aplus/download-card.js; 99d card 9). judge() reads the live page once for both; they are drawn again 300 ms
     after typing, alone, so the page does not move and the focus stays. Mark as OK and Undo save the marks with the
     rev, by the same path. "Keep mine" after a conflict keeps the marks of this tab too. The one read is joined by
     02's research (kdp.listResearch), for "Verify: no source"; when it fails, no number is called unsourced. card()
     gives 11 the state of the page (99d card 19) from one aplus_json reply.
   - Part 11a: leaving with changes that are not saved saves them first; when that fails (or takes 4 s) a dialog asks
     to stay or to leave without saving. Closing the tab then asks too.

   kdpAplusPage
     init(book, ctx), render(root), mayLeave() → false to stay, leave() → the last save, viewHead(), moduleChanged(),
     card(reply), _debug()
═══════════════════════════════════════════════════ */

(function () {
  const { esc, ICON } = kdpUi;
  const A = () => window.kdpAplus, R = () => window.kdpAplusRules, CV = () => window.kdpCover;
  const MAX = 5;               // KDP's limit, 0043's too
  const SAVE_MS = 700;         // as 09's autosave
  const LEAVE_MS = 4000;       // leaving waits this long for the save, as Exit does
  const LEAVE_FAILED = 'We couldn’t save them. If you leave this page now, they are lost.';
  const LEAVE_OFFLINE = 'You’re offline, so they can’t be saved now. If you leave this page, they are lost.';
  const SIDE_MS = 300;        // Part 10: the rules are read again this long after the last key
  const HEAD_MAX = 160, BODY_MAX = 1000, TEXT_MAX = 6000;   // 99d card 6; Standard Text: 99e card 15
  const PREVIEW = 0.74;        // design 99: the 970 × 600 picture at 718 × 444
  const READING = 'Reading your book and its A+ page…';   // 99d card 1
  const INTRO = '<b>Five modules, one story.</b> NicheInk lays out each picture from your book: your cover, the promise from 03 Positioning and the chapters from 05 Outline, in your cover’s colors and fonts. The short words come from Draft A+ words, and you can edit every one. The pictures themselves use no AI. Edit any picture, or use your own.';
  const ALT_HINT = 'Says what the picture shows, for people using a screen reader.';
  const PROMPT_HINT = 'Paste it into an image AI you use, then upload the result with Change picture. Keep words off it: NicheInk adds the words as layers.';
  const PROMPT_HINT_BARE = 'Paste it into an image AI you use, then upload the result with Change picture. Keep words off it: KDP allows none on this picture.';   // Three Images and the overlays
  const UNDER_HINT = 'Headline and body text under the picture are optional in this module. Leave them empty when the picture holds the words.';
  const UNDER_OPEN = 'KDP shows these words under the picture. Leave them empty when the picture holds the words.';
  const ALT_NEEDED = 'Say what the picture shows.';   // Q6: the writer's own words, asked for after Change picture
  const OWN_HINT = 'NicheInk can’t read words inside your own pictures, so the rule checker uses your answers.';   // 99c
  const FULL = 'A page holds 5 modules, KDP’s limit. Remove one to add another.';
  const OFFLINE_ACT = 'You’re offline. Try again when you are back online.';
  const KEEP_FAILED = 'We couldn’t keep a copy in Earlier versions, so nothing was changed. Check your connection, then try again.';
  const BLOCKED = 'Your browser blocked copying. The text is selected: press Cmd+C (Ctrl+C on Windows).';
  const ROLE = {
    promise: ['The core promise', 'Introduces the book and who it’s for'],
    method: ['The method', 'Explains how the book works'],
    benefits: ['The major benefits', 'What will this help me do?'],
    inside: ['What’s inside the book', 'Tools, exercises and chapters'],
    change: ['The transformation', 'Closes the story with the outcome']
  };
  // Part 9, 99e card 16: KDP's 17 modules by KDP's names, the ones made here first. [type, look, what it is], then
  // [name, what it is, why it is made on KDP]
  const MAKES = [
    ['image_header', null, 'One wide picture. A headline and text can go under it.'],
    ['single_left', null, 'One picture with the words on its right.'],
    ['single_right', null, 'One picture with the words on its left.'],
    ['three_images', null, 'Three pictures, each with its own headline and text.'],
    ['image_overlay', 'dark', 'One very wide picture with your words in dark letters on a light box.'],
    ['image_overlay', 'light', 'One very wide picture with your words in light letters on a dark box.'],
    ['standard_text', null, 'A headline and text. No picture.']
  ];
  const ON_KDP = [
    ['Standard Company Logo', 'Your logo as one wide picture.'],
    ['Standard Comparison Chart', 'A table that compares your books.', 'It needs your books’ ASINs, and KDP has them.'],
    ['Standard Four Image & Text', 'Four pictures in a row, each with its own words.'],
    ['Standard Four Image/Text Quadrant', 'Four pictures in two rows, each with its own words.'],
    ['Standard Multiple Image Module A', 'Several pictures. The reader opens them one at a time.'],
    ['Standard Product Description Text', 'A longer text about the book.'],
    ['Standard Single Image & Highlights', 'One picture, text and a short list of highlights.'],
    ['Standard Single Image & Sidebar', 'One picture and text, with a side column.'],
    ['Standard Single Image & Specs Detail', 'One picture, text and a list of details.'],
    ['Standard Technical Specifications', 'A table of facts.']
  ];
  // The overlay's look names the words, as KDP does: dark = dark words on a light box, light = light words on a dark box.
  const LOOK = { dark: { name: 'Dark words', box: 'a light box' }, light: { name: 'Light words', box: 'a dark box' } };
  // What a picture's key reads (js/aplus/templates.js READS), in words: "Your book changed since" (99d card 4).
  const CHANGED = { promise: 'title, reader promise or cover', method: 'approach, selling points or cover', benefits: 'selling points or cover',
    inside: 'chapters or cover', change: 'reader promise or cover', author: 'pen name or bio' };
  const NEED = {
    cover: ['No cover yet', 9, 'Open 09 Cover'],
    positioning: ['03 Positioning is not locked', 3, 'Open 03 Positioning'],
    outline: ['No chapters in the outline', 5, 'Open 05 Outline']
  };
  // Part 12b: what each story picture needs (js/aplus/templates.js SPEC), said when the book cannot make it: “The method” needs …
  const ROLE_NEED = {
    promise: [() => 'your book’s title', 4, 'Open 04 Title'],
    method: [() => 'your approach or a selling point', 3, 'Open 03 Positioning'],
    benefits: [(f) => { const n = f.points.filter((p) => String(p).trim()).length; return `at least 2 selling points from 4 to 7. You have ${n} selling ${n === 1 ? 'point' : 'points'}`; }, 3, 'Open 03 Positioning'],
    inside: [() => 'chapter titles', 5, 'Open 05 Outline'],
    change: [() => 'your reader promise', 3, 'Open 03 Positioning']
  };
  const REASON = { visit: 'first visit', draft: 'before Draft A+ words', remake: 'before a Remake', remove: 'before a Remove',
    conflict: 'the version not kept', restore: 'before a Restore' };
  const svg = (body, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const UP = svg('<path d="M12 19V5M6 11l6-6 6 6"/>'), DOWN = svg('<path d="M12 5v14M6 13l6 6 6-6"/>');
  const EDIT = svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/>'), SWAP = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 15l5-5 5 5M14 13l2-2 5 5"/>');
  const COPY = svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>', 15);
  const DOT = svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16h.01"/>', 20);
  const UNDO = svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>', 18), REDO = svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>', 18);
  const two = (i) => String(i + 1).padStart(2, '0');
  const chars = (s) => [...String(s || '')].length;
  const offline = () => navigator.onLine === false;
  const nf = (n) => n.toLocaleString('en-US');

  let book = null, ctx = null, host = null;
  let state = 'loading', loadSeq = 0;
  let data = null, facts = null, missing = [];
  let page = null;                          // { modules, marks, rev, updated_at }
  let versions = [];                        // the snapshots, newest first, without their pages
  const sv = { state: 'saved', timer: null, run: null, again: false, dirty: false, waiting: false };
  const canvases = new Map();               // picture id → its drawn canvas (kept across repaints)
  const drawn = new Map();                  // picture id → 'ok' | 'failed'
  let failWhy = '';                         // why the last picture failed (99d card 3)
  let drawRun = null;
  const openText = new Set();               // modules whose "Text under the picture" is open
  let dlg = null, dlgBusy = false;
  let asking = null;                        // Part 11a: mayLeave's answer on its way
  let chg = null;                           // Part 7: what is in the open Change picture dialog
  let edHost = null, ed = null, editing = null;   // Part 6: the picture editor (js/aplus/editor.js) of module `editing`
  let draft = null;                         // Part 8: Draft A+ words (js/aplus/draft-card.js), one for this book
  let rulesCard = null, dlCard = null;      // Part 10: the two side cards, one of each for this book
  let research = null;                      // 02's reply (kdp.listResearch), null when it could not be read
  let sources = null;                       // the author's sources as one text, null with no `research`
  const side = { timer: null, html: ['', ''], said: '' };   // the side cards as drawn, and the last verdict the status line said

  /* ── Facts ── */

  /** What the templates read. Nothing of 03 is used before it is locked; chapters are 05's of kind "chapter". */
  function factsOf(d) {
    const p = d.positioning && d.positioning.locked_at ? d.positioning : {};
    const chapters = (d.chapters || []).filter((c) => c.kind === 'chapter').map((c, i) => ({ n: i + 1, title: c.title || '' }));
    const c = d.cover;
    const cover = c && Array.isArray(c.layers) && c.layers.length ? CV().model.normalize({ fmt: c.fmt, bg: c.bg, layers: c.layers, layout: null }) : null;
    return { title: d.book.title || '', subtitle: d.book.subtitle || '', pen: d.book.pen_name || '', bio: d.book.bio_text || '', promise: p.reader_promise || '',
      approach: p.approach || '', points: p.selling_points || [], tags: p.focus_tags || [], chapters, cover };
  }

  function missingOf(d, f) {
    const out = [];
    if (!f.cover) out.push('cover');
    if (!(d.positioning && d.positioning.locked_at)) out.push('positioning');
    if (!f.chapters.length) out.push('outline');
    return out;
  }

  /** What the red rules read. d: an aplus_json reply, f: factsOf(d). */
  const redFacts = (d, f, modules) => ({ book: { title: f.title, pen: f.pen }, competitors: d.competitors || [], cover: f.cover ? undefined : false, missing: goneIds(modules, d.assets) });
  /** And what the notes read: the sources, and of each picture its text sizes, contrast and today's key. */
  const rulesFacts = () => Object.assign(redFacts(data, facts, page.modules), { sources, pictures: Object.fromEntries(page.modules.flatMap(picsOf).map((p) => [p.id, pictureFacts(p)])) });
  function pictureFacts(pic) {
    const out = { px: Object.fromEntries(pic.layers.filter((l) => l.type === 'text').map((l) => [l.id, A().model.textPx(l)])) };
    try { out.contrast = A().templates.contrasts(pic); } catch (e) { /* the fonts are not measured yet: drawAll asks again */ }
    if (pic.made && CHANGED[pic.made.template]) out.key = A().templates.key(pic.made.template, facts);
    return out;
  }
  /** What a number may come from, as the server reads it for Draft A+ words (generate's outlineCheckKnown), and the
      words the writer gave the book: its title, subtitle and bio. */
  function sourcesOf(d) {
    if (!research) return null;
    const b = Array.isArray(book.book_briefs) ? book.book_briefs[0] : book.book_briefs, chapters = (d.chapters || []).filter((c) => c.kind === 'chapter');
    return [window.kdpTextChecks.knownOf(b, research, d.chapters), chapters.map((_, i) => i + 1).join(' '), d.book.title, d.book.subtitle, d.book.bio_text].filter(Boolean).join('\n');
  }
  /** The marks that still match a text of the page (needs the facts of the one read). */
  const cleanMarks = () => R().applyMarks(R().check(page.modules, rulesFacts()), page.marks).marks;
  /** Part 10: what the rules say about the page now: every finding, the open red ones, the marked ones, the notes. */
  function judge() {
    const found = A().rulesCard.keysOf(R().check(page.modules, rulesFacts())), { open, marked } = R().applyMarks(found, page.marks);
    return { found, red: open.filter((f) => f.level === 'red'), marked, notes: open.filter((f) => f.level === 'amber'), verdict: R().verdict(page.modules, found, page.marks) };
  }

  const roleOf = (m) => (m.role && ROLE[m.role] ? m.role : null);
  const sizeOf = (m) => A().model.SIZES[m.type];
  const isMany = (m) => R().MODULES[m.type].pics > 1;
  /** The pictures of a module that KDP's module takes. */
  const picsOf = (m) => (m.pics || []).slice(0, R().MODULES[m.type].pics);
  /** Part 9: one picture by its key: { m, i (the module), j (the picture in it), pic, many, key }, or null. */
  function spot(key) {
    for (let i = 0; i < page.modules.length; i++) {
      const m = page.modules[i], j = m.id === key ? 0 : picsOf(m).findIndex((p) => p.id === key);
      if (j >= 0 && picsOf(m)[j]) return { m, i, j, pic: picsOf(m)[j], many: isMany(m), key: isMany(m) ? picsOf(m)[j].id : m.id };
    }
    return null;
  }
  /** Where that picture's buttons are: its column in Three Images, else the whole card. */
  const boxOf = (s) => (s.many ? `[data-ap-picture="${CSS.escape(s.key)}"]` : `[data-ap-module="${CSS.escape(s.key)}"]`);
  const titleOf = (s) => (s.many ? `${boxOf(s)} h3` : `${boxOf(s)} h2`);
  /** "Picture 02", or "Picture 1 of module 02" in Three Images. */
  const picName = (s) => (s.many ? `Picture ${s.j + 1} of module ${two(s.i)}` : `Picture ${two(s.i)}`);
  const ofModule = (s) => `module ${two(s.i)}${s.many ? `, picture ${s.j + 1}` : ''}`;
  /** Nothing on it yet (a new module). The rules call it missing. */
  const isEmpty = (pic) => !pic.own && !pic.layers.some((l) => !l.hidden && !l.noExport);
  /** The uploads a picture shows: its own file, and every picture layer that is not hidden (the cover marker has none). */
  const assetsOf = (pic) => [...(pic.own ? [pic.own.asset] : []),
    ...pic.layers.filter((l) => l.type === 'image' && !l.hidden && !A().model.isMarker(l) && l.asset).map((l) => l.asset)];
  const kept = () => new Set((data.assets || []).map((r) => r.id));
  /** The page's pictures that are no longer in Uploads. */
  function goneIds(modules, assets) {
    const have = new Set((assets || []).map((r) => r.id));
    return [...new Set(modules.flatMap((m) => (m.pics || []).flatMap(assetsOf)).filter((id) => !have.has(id)))];
  }
  const isGone = (pic) => { const have = kept(); return assetsOf(pic).some((id) => !have.has(id)); };
  /** The "no words" time this page has for an upload, as a picture or as a layer (0043 and 0044 keep the first one of each). */
  function ticked(asset) {
    for (const p of page.modules.flatMap((m) => m.pics || [])) {
      const at = p.own && p.own.asset === asset ? p.own.no_words_at : null;
      const l = at ? null : p.layers.find((x) => x.type === 'image' && x.asset === asset && x.no_words_at);
      if (at || l) return at || l.no_words_at;
    }
    return null;
  }
  /** A picture was uploaded or drawn (called once for each): its row joins the page's, and the count of 600 goes up.
      The editor may have put the row there already (kdpCover.images.remember). */
  function added(row) {
    if (!data) return;
    if (!kept().has(row.id)) data.assets = (data.assets || []).concat([row]);
    if (typeof data.pictures === 'number') data.pictures += 1;
  }

  function changed(pic) {
    if (!pic || pic.own || !pic.made || !CHANGED[pic.made.template]) return false;
    return A().templates.key(pic.made.template, facts) !== pic.made.key;
  }

  /* ── Data ── */

  async function load() {
    const seq = ++loadSeq;
    state = 'loading';
    data = null;
    paint();
    ctx.say(READING);
    await ctx.settled();
    let res;
    // The story pictures use 09's icons: the icon set (js/cover/icon-set.js) is loaded with the read, once.
    try {
      const [r, , from] = await Promise.all([kdp.getAplus(book.id), CV().shapesUi.loadIcons().then(() => null, (e) => { throw Object.assign(e, { icons: true }); }),
        kdp.listResearch(book.id).then((x) => (x.error ? null : x.data), () => null)]);
      if (seq === loadSeq) research = from;
      res = r;
    } catch (e) { res = { error: e }; }
    if (!alive(seq)) return;
    if (res.error) {
      if (res.error.notFound) { ctx.notFound(); return; }
      state = 'error';
      paint();
      return;
    }
    if (!res.data.aplus && !(await firstVisit(seq))) return;
    if (!alive(seq)) return;
    if (!res.data.aplus) return;   // firstVisit took it over
    take(res.data);
    ready();
  }

  const alive = (seq) => seq === loadSeq && host && host.isConnected && ctx.isActive(11);

  function take(d) {
    data = d;
    facts = factsOf(d);
    missing = missingOf(d, facts);
    sources = sourcesOf(d);
    const a = d.aplus;
    page = { modules: A().model.readPage(a.modules), marks: Array.isArray(a.marks) ? a.marks : [], rev: a.rev, updated_at: a.updated_at };
    versions = (d.history || []).slice(0, 10);
    canvases.clear();
    drawn.clear();
    sv.state = 'saved';
    sv.dirty = false;
  }

  function ready() {
    state = 'ready';
    paint();
    ctx.say('');
    drawAll();
    // Part 6: the address names a module (&module=): its picture editor. An unknown one: the page, and the address drops it.
    const want = ctx.viewModule && ctx.viewModule();
    if (want) openEditor(want, false);
  }

  /* ── The picture editor (Part 6, design 99b) ── */

  /** Opens the editor of one picture in the page's place. push: a new history entry (Edit picture). */
  function openEditor(want, push) {
    const s = spot(want);
    if (!s || state !== 'ready') { if (ctx.viewModule()) ctx.setViewModule(null, { replace: true }); return; }
    const { m, i, pic, key } = s;
    if (ed) closeEditor(null, true);
    editing = key;
    if (push) ctx.setViewModule(key); else ctx.refreshHead();
    host.hidden = true;
    edHost.hidden = false;
    ed = A().editor.open(edHost, {
      module: m, index: i, num: s.many ? s.j + 1 : 0, name: moduleName(m), pic, data, facts, look: A().templates.look(facts.cover),
      rulesFacts,
      hooks: {
        changed: (next, uploads) => edited(key, next, uploads),
        say: (t) => ctx.say(t),
        saveState: () => sv.state,
        added, ticked,
        openUploads: () => ctx.go(9),
        retry: () => { ctx.say('Saving your changes.'); saveNow(); },
        back: () => back()
      }
    });
    paintSave();
  }

  /** Back to the page, the focus on that picture's Edit picture. silent: no focus and no address change (another one opens). */
  function closeEditor(focusKey, silent) {
    if (!ed) return;
    ed.close();
    ed = null;
    editing = null;
    edHost.hidden = true;
    edHost.replaceChildren();
    host.hidden = false;
    if (silent) return;
    ctx.refreshHead();
    const s = focusKey ? spot(focusKey) : null;
    paint(s ? `${boxOf(s)} [data-ap-edit]` : null);
    drawAll();
  }

  /** The header's Back and Done: a new history entry for the page, so the browser's Back opens the editor again. */
  function back() {
    const key = editing;
    if (!key) return;
    closeEditor(key);
    ctx.setViewModule(null);
    ctx.say('Back on the A+ page.');
  }

  /** The editor changed the picture: its layers and background go in the page, saved with the rev (Part 5's path). */
  function edited(key, next, uploads) {
    const s = spot(key), pic = s && s.pic;
    if (!pic) return;
    pic.layers = next.layers;
    pic.bg = next.bg;
    // A picture picked in Upload: its row joins the page's assets, so the card can draw it.
    const have = new Set((data.assets || []).map((r) => r.id));
    for (const l of next.layers) {
      if (l.type !== 'image' || !l.asset || have.has(l.asset)) continue;
      const row = Array.isArray(uploads) ? uploads.find((r) => r.id === l.asset) : null;
      if (row) { data.assets = (data.assets || []).concat([row]); have.add(row.id); }
    }
    canvases.delete(pic.id);
    drawn.delete(pic.id);
    dirty();
  }

  /** A story module by its story name, any other by KDP's (an overlay's follows its look). */
  const moduleName = (m) => (roleOf(m) ? ROLE[roleOf(m)][0] : R().moduleName(m));

  /**
   * No row yet: make it, keep a 'visit' snapshot of it, then the story pictures (fonts and the real measure first).
   * Another tab made the row first: read again. → false when this load is over.
   */
  async function firstVisit(seq) {
    const made = await kdp.createAplus(book.id);
    if (!alive(seq)) return false;
    if (made.error && !made.error.exists) { state = 'error'; paint(); return false; }
    let res = await kdp.getAplus(book.id);
    if (!alive(seq)) return false;
    if (res.error || !res.data.aplus) { state = 'error'; paint(); return false; }
    take(res.data);
    if (made.error) { ready(); return false; }   // the other tab's page
    const snap = await kdp.addAplusSnapshot(book.id, 'visit', page.modules);
    if (!alive(seq)) return false;
    if (!snap.error && snap.data) versions = [snap.data, ...versions].slice(0, 10);
    try { await A().export.ready(null, facts.cover); } catch (e) { /* the layout measures with what loaded; drawing says what failed */ }
    if (!alive(seq)) return false;
    page.modules = A().templates.page(facts, null).modules;
    ready();
    if (page.modules.length) saveNow();
    return false;
  }

  /* ── Save ── */

  function setSave(s) {
    sv.state = s;
    paintSave();
  }

  /** A typed change: saved 700 ms later. */
  function dirty() {
    sv.dirty = true;
    clearTimeout(sv.timer);
    sv.timer = setTimeout(saveNow, SAVE_MS);
    if (sv.state === 'saved') setSave(offline() ? 'offline' : 'idle');
    clearTimeout(side.timer);
    side.timer = setTimeout(() => { rulesCard.forget(); paintSide(null, true); }, SIDE_MS);
  }

  /** Download makes the zip from the saved page. → 'saved', 'asked' (another tab saved first: the question is open) or 'failed'. */
  async function saveAll() {
    for (let n = 0; n < 5 && (sv.dirty || sv.run); n++) {
      await (sv.dirty ? saveNow() : sv.run);
      if (dlg && dlg.dataset.apDialog === 'conflict') return 'asked';
      if (sv.state === 'error' || sv.state === 'offline') return 'failed';
    }
    return sv.dirty || sv.run ? 'failed' : 'saved';
  }

  /** Saves the page now (one save at a time; changes made meanwhile go in the next). */
  async function saveNow() {
    clearTimeout(sv.timer);
    sv.dirty = true;
    if (dlg && dlg.dataset.apDialog === 'conflict') return;
    if (offline()) { sv.waiting = true; setSave('offline'); return; }
    if (sv.run) { sv.again = true; return sv.run; }
    sv.run = (async () => {
      setSave('saving');
      sv.dirty = false;
      const from = page, mods = page.modules, sent = JSON.stringify(mods);
      let res;
      try { res = await kdp.saveAplus(book.id, page.rev, { modules: mods, marks: cleanMarks() }); } catch (e) { res = { error: e }; }
      if (page !== from) return;   // left and opened again meanwhile: this answer is not about the page on screen
      if (res.error) {
        if (res.error.conflict) { sv.dirty = true; await conflict(); return; }
        sv.dirty = true;
        setSave(offline() ? 'offline' : 'error');
        if (offline()) sv.waiting = true; else ctx.say('Not saved. Check your connection, then press Retry.');
        return;
      }
      page.rev = res.data.rev;
      page.updated_at = res.data.updated_at;
      if (JSON.stringify(page.modules) !== sent) sv.dirty = true;
      setSave(sv.dirty ? 'idle' : 'saved');
    })();
    try { await sv.run; } finally { sv.run = null; }
    if (sv.again || (sv.dirty && sv.state === 'idle')) { sv.again = false; return saveNow(); }
  }

  /** Changes that are not saved yet, on the open page. */
  const unsaved = () => !!host && host.isConnected && state === 'ready' && !!page && (sv.dirty || !!sv.run);

  /** Part 11a: may the shell leave this page? What is not saved is saved first. What can't be saved is asked about, so
      nothing is lost without a word. Two presses share one answer. */
  function mayLeave() {
    if (dlgBusy) return Promise.resolve(false);
    if (!unsaved()) return Promise.resolve(true);
    if (!asking) asking = askLeave().finally(() => { asking = null; });
    return asking;
  }
  async function askLeave() {
    const got = await Promise.race([saveAll(), new Promise((r) => setTimeout(() => r('failed'), LEAVE_MS))]);
    if (got === 'saved') return true;
    if (got === 'asked' || !host || dlgBusy) return false;
    const go = await new Promise((done) => {
      showDialog('leave', 'Your last changes are not saved', offline() ? LEAVE_OFFLINE : LEAVE_FAILED, '',
        '<button type="button" class="btn btn-secondary" data-ap-dlg-go>Leave without saving</button><button type="button" class="btn btn-primary" data-ap-dlg-cancel>Stay on this page</button>',
        '[data-ap-dlg-cancel]', { done });
    });
    if (go) { clearTimeout(sv.timer); sv.dirty = sv.again = sv.waiting = false; }   // leave() sends nothing then
    return go;
  }

  function onNetwork() {
    if (!host || !host.isConnected || state !== 'ready') return;
    draft.paint();
    paintSide();
    if (offline()) {
      if (sv.dirty || sv.state === 'idle') setSave('offline');
      ctx.say('You’re offline. Your changes are saved when you are back online.');
      return;
    }
    if (sv.waiting || sv.state === 'offline') {
      sv.waiting = false;
      ctx.say('You’re back online. Saving your changes.');
      saveNow();
    } else ctx.say('You’re back online.');
  }

  /** Another tab saved first (99d card 7). The read fails: Not saved, and Retry asks again. */
  async function conflict() {
    let res;
    try { res = await kdp.getAplus(book.id); } catch (e) { res = { error: e }; }
    setSave('error');
    if (!host || res.error || !res.data.aplus) return;   // no host: the page was left while a slow save ran
    const theirs = res.data;
    const at = new Date(theirs.aplus.updated_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    showDialog('conflict', 'Which version do you want to keep?',
      `A+ Content was saved in another tab at ${esc(at)}. Your changes here are newer on this computer.`,
      '<p class="hint">The one you do not keep goes to Earlier versions.</p><p class="ap-dlg-error" data-ap-dlg-error role="alert" hidden></p>',
      `<button type="button" class="btn btn-secondary" data-ap-use-saved>Use the saved one</button>
        <button type="button" class="btn btn-primary" data-ap-keep-mine>Keep mine</button>`, '[data-ap-keep-mine]', { theirs });
    ctx.say('Another tab saved A+ Content first. Choose the version to keep.');
  }

  async function resolve(keepMine) {
    const theirs = dlg.__theirs;
    const lost = keepMine ? A().model.readPage(theirs.aplus.modules) : page.modules;
    if (!(await keep('conflict', lost))) return;
    closeDialog();
    if (keepMine) {
      page.rev = theirs.aplus.rev;   // the marks of this tab stay: they are part of "mine" (Part 10)
      ctx.say('Your version is kept. The other one is in Earlier versions.');
      saveNow();
      document.querySelector('[data-step-title]').focus();
      return;
    }
    const kept = versions;
    if (ed) closeEditor(null, true);   // ready() opens it again on the saved picture (the address still names the module)
    draft.replaced();
    take(theirs);
    versions = kept;
    ready();
    ctx.say('The saved version is open. Yours is in Earlier versions.');
    document.querySelector('[data-step-title]').focus();
  }

  /** A snapshot before a change (0043 reasons). → true when it is kept; the open dialog shows the error. */
  async function keep(reason, modules) {
    const err = dlg && dlg.querySelector('[data-ap-dlg-error]');
    if (err) err.hidden = true;
    if (offline()) { showDlgError(OFFLINE_ACT); return false; }
    dlgWait(true);
    let res;
    try { res = await kdp.addAplusSnapshot(book.id, reason, modules); } catch (e) { res = { error: e }; }
    dlgWait(false);
    if (res.error) { showDlgError(KEEP_FAILED); return false; }
    if (res.data) versions = [res.data, ...versions].slice(0, 10);
    paintVersions();
    return true;
  }

  function paintVersions() {
    const el = host && host.querySelector('[data-ap-versions]');
    if (el) el.outerHTML = versionsHtml();
  }

  function showDlgError(text) {
    const err = dlg && dlg.querySelector('[data-ap-dlg-error]');
    if (err) { err.innerHTML = `${ICON.warn(16)}<span>${esc(text)}</span>`; err.hidden = false; }
    ctx.say(text);
  }

  /* ── Pictures ── */

  const scale = () => Math.min(2, window.devicePixelRatio || 1) * PREVIEW;

  /** Draws every picture not drawn yet, one at a time. The cover's own pictures are read once, then let go; a
      picture's own files are read for it and let go at once. A picture whose file is gone is not drawn (99e card 14). */
  function drawAll() {
    const run = (async () => {
      const me = {};
      drawRun = me;
      const todo = [], rows = { data: { assets: data.assets || [] } };
      for (const m of page.modules) {
        for (const p of picsOf(m)) {
          if (isGone(p)) { if (drawn.get(p.id) !== 'gone') { canvases.delete(p.id); drawn.set(p.id, 'gone'); paintPic(p.id); } }
          else if (isEmpty(p)) drawn.set(p.id, 'ok');   // nothing to draw: its place says "No picture yet"
          else if (drawn.get(p.id) !== 'ok') todo.push([p, sizeOf(m)]);
        }
      }
      let imgs = null, imgsErr = null;
      try {
        for (const [pic, sz] of todo) {
          if (drawRun !== me || !host || !host.isConnected) return;
          let mine = null;
          try {
            await A().export.ready(pic, facts.cover);
            const own = A().own.layerOf(pic, sz, data.assets);
            const files = [...(own ? [own] : []), ...pic.layers.filter((l) => l.type === 'image' && !A().model.isMarker(l))];
            if (files.length) {
              try { mine = await CV().images.full(rows, files); } catch (e) { throw Object.assign(e, { mine: true }); }
            }
            const marker = pic.layers.some((l) => A().model.isMarker(l) && !l.hidden);
            if (marker && facts.cover && !imgs && !imgsErr) {
              try { imgs = await CV().images.full(rows, facts.cover.layers); } catch (e) { imgsErr = e; }
            }
            if (marker && imgsErr) throw imgsErr;
            if (drawRun !== me) return;
            const s = scale();
            const cv = document.createElement('canvas');
            cv.width = Math.round(sz.w * s);
            cv.height = Math.round(sz.h * s);
            cv.className = 'ap-canvas';
            cv.setAttribute('aria-hidden', 'true');
            A().export.paint(cv.getContext('2d', { alpha: false }), pic, { cover: facts.cover, own, images: (l) => (mine && mine.get(l)) || (imgs && imgs.get(l)) || null, scale: s });
            canvases.set(pic.id, cv);
            drawn.set(pic.id, 'ok');
          } catch (e) {
            drawn.set(pic.id, 'failed');
            failWhy = e && e.exKind === 'picture' ? (e.mine ? `The picture ${e.name} did not load.` : 'The cover picture did not load.') : 'A font or a picture did not load.';
          } finally { if (mine) mine.close(); }
          if (drawRun === me) paintPic(pic.id);
        }
      } finally { if (imgs) imgs.close(); }
      if (drawRun === me) {
        paintSide();   // the fonts are measured now
        // A failed card says how many others are ready: drawn again once they all are.
        for (const [id, v] of drawn) if (v === 'failed') paintPic(id);
        const bad = [...drawn.values()].filter((v) => v === 'failed').length;
        if (bad) ctx.say(`${bad === 1 ? 'One picture' : `${bad} pictures`} could not be made. ${failWhy}`);
      }
    })();
    return run;
  }

  /** One picture's place: the drawn canvas, a gray box while it draws, "No picture yet", or 99d card 3. */
  function picHtml(s) {
    const { m, pic } = s, st = drawn.get(pic.id), name = picName(s), shape = ` data-ap-type="${m.type}"`;
    const band = (inner) => `<div class="ap-pic-band" data-ap-place>${m.type === 'image_overlay' ? `<div class="ap-over">${inner}${boxHtml(m)}</div>` : inner}</div>`;
    if (isGone(pic)) {
      return `<div class="ap-gone" data-ap-gone data-ap-place><div class="ap-pic-band"><div class="ap-pic ap-pic-none"${shape} data-ap-pic="${esc(pic.id)}" data-ap-drawn="none" role="img" aria-label="${name} is missing"><span>Picture missing</span></div></div>
        <div class="ap-ban" data-level="warn"><span class="ap-ban-icon">${ICON.warn(20)}</span><div class="ap-ban-body"><p class="ap-ban-title">This picture was removed</p>
        <p class="ap-ban-text">Its file is gone from Uploads. Choose another picture.</p></div></div></div>`;   // the button: the action row's (STOP 7)
    }
    if (st === 'failed') {
      const ok = page.modules.flatMap(picsOf).filter((p) => !isEmpty(p) && drawn.get(p.id) === 'ok').length;
      return `<div class="ap-ban" data-level="error" data-ap-failed data-ap-place role="alert"><span class="ap-ban-icon">${DOT}</span>
        <div class="ap-ban-body"><p class="ap-ban-title">${name} could not be made</p>
        <p class="ap-ban-text">${esc(failWhy)} ${ok ? `The other ${ok === 1 ? 'picture is' : `${ok} pictures are`} ready.` : ''}</p>
        <button type="button" class="btn btn-secondary btn-sm" data-ap-redraw>Retry</button></div></div>`;
    }
    if (isEmpty(pic)) {
      return band(`<div class="ap-pic ap-pic-none"${shape} data-ap-pic="${esc(pic.id)}" data-ap-drawn="empty" role="img" aria-label="${name}: no picture yet"><span>No picture yet</span></div>`);
    }
    return band(`<div class="ap-pic"${shape} data-ap-pic="${esc(pic.id)}" data-ap-drawn="${st === 'ok' ? '1' : '0'}"
      role="img" aria-label="${esc(`${name}${pic.alt ? `: ${pic.alt}` : ''}`)}"></div>`);
  }

  /** The overlay's box with its words, on the picture (99e card 15). The fields under it hold the words for everybody. */
  function boxHtml(m) {
    const { heading, body } = m.text;
    return `<div class="ap-obox" data-ap-obox data-look="${m.look}" aria-hidden="true">${heading || body ? `${heading ? `<b>${esc(heading)}</b>` : ''}${body ? `<span>${esc(body)}</span>` : ''}` : '<span>Overlay box text</span>'}</div>`;
  }

  /** Puts a drawn canvas in its place, or draws the place of that picture again (failed). */
  function paintPic(id) {
    if (!host) return;
    const s = page.modules.flatMap((m) => picsOf(m)).some((p) => p.id === id) ? spot(id) : null;
    const card = s && host.querySelector(`[data-ap-module="${CSS.escape(s.m.id)}"]`);
    if (!card) return;
    const box = s.many ? card.querySelector(boxOf(s)) : card;
    if (drawn.get(id) === 'gone' && box.querySelector('[data-ap-gone]')) return;
    if (drawn.get(id) === 'failed' || drawn.get(id) === 'gone') {
      const place = box.querySelector('[data-ap-place]');
      if (place) place.outerHTML = picHtml(s);
      paintChip(card, s.m);
      return;
    }
    const el = box.querySelector('[data-ap-pic]');
    const cv = canvases.get(id);
    if (el && cv && !isEmpty(s.pic) && !el.contains(cv)) { el.replaceChildren(cv); el.dataset.apDrawn = '1'; }
    paintChip(card, s.m);
  }

  /** The alt text is the writer's: no story template wrote it (Change picture, and every picture of a new module). */
  const asksAlt = (pic) => !!pic.own || !pic.made || !ROLE[pic.made.template];
  /** Whether the card asks for it now: the picture is there and has none yet. It is not Ready then. */
  const needsAlt = (pic) => asksAlt(pic) && !isEmpty(pic) && !pic.alt.trim();
  function chipHtml(m) {
    const pics = picsOf(m);
    if (!pics.length) return '';
    if (pics.some(changed)) return `<span class="ap-chip" data-level="warn" data-ap-chip>${ICON.warn(13)} Book changed</span>`;
    if (pics.length === R().MODULES[m.type].pics && pics.every((p) => !isEmpty(p) && !needsAlt(p) && drawn.get(p.id) === 'ok')) {
      return `<span class="ap-chip" data-level="ok" data-ap-chip>${ICON.check(13)} Ready</span>`;
    }
    return '';
  }
  function paintChip(card, m) {
    const old = card.querySelector('[data-ap-chip]'), html = chipHtml(m);
    if (old) old.outerHTML = html || '<span hidden></span>';
    else if (html) card.querySelector('.ap-mod-title').insertAdjacentHTML('afterend', html);
  }

  /* ── Drawing the page ── */

  function frame() {
    if (state === 'loading') {
      return `<div class="ap-main"><section class="ap-card" data-ap-loading><p class="ap-reading"><span class="spinner" aria-hidden="true"></span>${READING}</p>
        <div class="ap-bars" aria-hidden="true">${'<div class="skel"></div>'.repeat(4)}</div></section></div>`;
    }
    if (state === 'error') {
      return `<div class="ap-main"><div class="ap-ban" data-level="error" data-ap-error role="alert"><span class="ap-ban-icon">${DOT}</span>
        <div class="ap-ban-body"><p class="ap-ban-title">We couldn’t load A+ Content</p>
        <p class="ap-ban-text">Check your connection, then try again. Nothing was changed.</p>
        <button type="button" class="btn btn-secondary" data-ap-retry>Retry</button></div></div></div>`;
    }
    const mods = page.modules;
    const list = mods.length ? mods.map(moduleHtml).join('') : emptyHtml();
    return `<div class="ap-main">${missingHtml()}${introHtml()}${draft.boxHtml()}<div class="ap-modules" data-ap-modules>${list}</div>${mods.length ? footHtml() : ''}</div>
      <div class="ap-side">${sideHtml(judge()).join('')}${kdpHtml()}${versionsHtml()}</div>`;
  }

  /* ── Part 10: KDP's A+ rules and Download ── */

  const sideHtml = (j) => { side.said = j.verdict.card.text; side.html = [dlCard.html(j), rulesCard.html(j)]; return side.html; };

  /**
   * Draws the two cards again and nothing else, each only when it says something new. The focus stays on the same
   * control; when that one is gone it goes to its card's title. focus: a selector in a card. tell: the status line says
   * a new count of rules.
   */
  function paintSide(focus, tell) {
    if (!host || !host.isConnected || state !== 'ready') return;
    const was = side.html, said = side.said, next = sideHtml(judge());
    ['[data-ap-dl]', '[data-ap-rules]'].forEach((sel, i) => {
      const el = host.querySelector(sel);
      if (!el || was[i] === next[i]) return;
      const at = el.contains(document.activeElement) ? where(document.activeElement) : null;
      el.outerHTML = next[i];
      if (at && !focus) (host.querySelector(at) || host.querySelector(`${sel} h2`)).focus({ preventScroll: true });
    });
    const to = focus && host.querySelector(focus);
    if (to) to.focus();
    if (tell && !ed && side.said !== said && side.said) ctx.say(`KDP’s A+ rules: ${side.said}.`);
  }

  /** The link of a rule: the focus goes to its field, or to the button that opens its picture. */
  function goTo(f) {
    const s = f.picture ? spot(f.picture) : null, box = s ? boxOf(s) : `[data-ap-module="${CSS.escape(f.module)}"]`;
    const el = (f.field && host.querySelector(`${box} [data-ap-${f.field}]`))
      || (s && host.querySelector(`${box} [data-ap-${f.layer ? 'edit' : f.rule === 'book_changed' ? 'remake' : 'change'}]`))
      || host.querySelector(s ? titleOf(s) : `${box} h2`);
    if (!el) return;
    // The picture and its buttons are read together: the picture comes into view first.
    const pic = f.field ? null : host.querySelector(`${box} [data-ap-place]`);
    if (pic) pic.scrollIntoView({ block: 'center' });
    el.focus();
  }

  /** Mark as OK. → false when the page keeps 100 already (0043). */
  function markOk(f) {
    const next = R().addMark(cleanMarks(), f);
    if (!next) return false;
    setMarks(next, 'Marked as OK.');
    return true;
  }
  function setMarks(marks, words) {
    page.marks = marks;
    paintSide();
    ctx.say(`${words} ${side.said}.`);
    saveNow();
  }

  /** Download read a newer page or book. Shown at once, unless something here is not saved or is open. → true when shown. */
  function takeNew(d) {
    if (!d.aplus || sv.dirty || sv.run || ed || dlg || !host || state !== 'ready') return false;
    draft.replaced();
    take(d);
    paint();
    drawAll();
    return true;
  }

  function sideCards() {
    rulesCard = A().rulesCard.make({ nameOf: moduleName, modules: () => page.modules, go: goTo, mark: markOk, stepLink,
      undo: (f) => setMarks(R().dropMark(cleanMarks(), f), 'Undone.'), focus: (sel) => paintSide(sel), say: (t) => ctx.say(t) });
    dlCard = A().downloadCard.make({
      bookId: book.id, host: () => (host && host.isConnected ? host : null), page: () => ({ modules: page.modules, marks: page.marks, rev: page.rev }),
      data: () => data, facts: () => facts, judge, save: saveAll, take: takeNew, go: goTo, edit: (key) => openEditor(key, true),
      rules: () => host.querySelector('[data-ap-rules-title]').focus(), nameOf: moduleName, paint: (sel) => paintSide(sel), say: (t) => ctx.say(t)
    });
  }

  function introHtml() {
    const steps = Object.values(ROLE).map(([name], i) => `<li><span class="ap-step-n" aria-hidden="true">${i + 1}</span><span>${name}</span></li>`).join('');
    return `<section class="ap-card ap-intro" data-ap-intro aria-label="About A+ Content">
      <div class="ap-intro-text"><span class="ap-intro-icon">${ICON.sparkle}</span><p>${INTRO}</p></div>
      <ol class="ap-steps">${steps}</ol>${draft.footHtml()}</section>`;
  }

  /** A link to a step. by: the id of the words it belongs to. */
  const stepLink = (step, words, by) => `<a class="ap-link" href="book.html?id=${encodeURIComponent(book.id)}&amp;step=${step}" data-go="${step}" aria-describedby="${by}">${words}</a>`;

  /**
   * What comes first, above the pictures. 99d card 2: what the book lacks, while a story picture it keeps from being
   * made is not on the page. Part 12b: a story picture the book cannot make for another reason says it there too
   * (ROLE_NEED), and a book with no cover has its own note while pictures show words in the cover's place.
   */
  function missingHtml() {
    const on = new Set(page.modules.map(roleOf).filter(Boolean)), can = makeable();
    const bare = facts.cover ? null : R().coverless(page.modules);
    let lacks = on.size === Object.keys(ROLE).length ? [] : missing;
    if (bare && lacks.join() === 'cover') lacks = [];   // the note says it
    const known = { 3: missing.includes('positioning'), 5: missing.includes('outline') };   // their row says it already
    const why = Object.keys(ROLE).filter((r) => !on.has(r) && !can.includes(r) && !known[ROLE_NEED[r][1]]);
    const rows = [...lacks.map((k) => [k, ...NEED[k]]), ...why.map((r) => [r, `“${ROLE[r][0]}” needs ${ROLE_NEED[r][0](facts)}.`, ...ROLE_NEED[r].slice(1)])]
      .map(([k, text, step, open], i) => `<li data-ap-need="${k}"><span id="ap-need-${i}">${text}</span> · ${stepLink(step, open, `ap-need-${i}`)}</li>`).join('');
    const box = (name, title, text, more) => `<div class="ap-ban" data-level="warn" ${name}><span class="ap-ban-icon">${ICON.warn(20)}</span>
      <div class="ap-ban-body"><p class="ap-ban-title">${title}</p>
      ${text}${more}</div></div>`;
    return (rows ? box('data-ap-missing', 'A few things come first', '<p class="ap-ban-text">A+ pictures are made from your book. Finish these, then come back:</p>', `<ul class="ap-needs">${rows}</ul>`) : '')
      + (bare && !lacks.includes('cover') ? box('data-ap-nocover', 'Your book has no cover yet', `<p class="ap-ban-text" id="ap-nocover-w">${bare.words}</p>`, stepLink(9, 'Open 09 Cover', 'ap-nocover-w')) : '');
  }

  function emptyHtml() {
    const can = makeable().length;
    return `<section class="ap-card ap-empty" data-ap-empty><h2 class="ap-empty-title" tabindex="-1">No modules yet</h2>
      <p class="hint">Make the five story pictures from your book, or add one module.</p>
      <div class="ap-row">${can ? '<button type="button" class="btn btn-primary" data-ap-make>Make the 5 story pictures</button>' : ''}
      <button type="button" class="btn btn-secondary" data-ap-add aria-haspopup="dialog">${ICON.plus} Add module</button></div></section>`;
  }

  function footHtml() {
    const n = page.modules.length, full = n >= MAX;
    return `<div class="ap-foot"><p class="hint" data-ap-count>${n} of ${MAX} modules. KDP allows up to five on a page.</p>
      <div class="ap-foot-add"><button type="button" class="btn btn-secondary" data-ap-add aria-haspopup="dialog"${full ? ' aria-disabled="true" aria-describedby="ap-add-full"' : ''}>${ICON.plus} Add module</button>
      ${full ? `<p class="hint" id="ap-add-full">${FULL}</p>` : ''}</div></div>`;
  }

  function moduleHtml(m, i) {
    const role = roleOf(m), sz = sizeOf(m), name = moduleName(m);
    const pics = !sz ? 'no picture' : isMany(m) ? `${R().MODULES[m.type].pics} pictures, ${sz.w} × ${sz.h} each` : `picture ${sz.w} × ${sz.h}`;
    const what = [role ? ROLE[role][1] : '', role ? `KDP module: ${R().moduleName(m)}` : 'KDP module', pics].filter(Boolean).join(' · ');
    const n = two(i), last = i === page.modules.length - 1, id = esc(m.id), h = `ap-mod-h-${id}`;
    const off = (b) => (b ? ' aria-disabled="true"' : '');
    return `<section class="ap-card ap-mod" data-ap-module="${id}" aria-labelledby="${h}">
      <div class="ap-mod-head"><span class="ap-mod-num" aria-hidden="true">${n}</span>
        <div class="ap-mod-title"><h2 id="${h}" tabindex="-1"><span class="sr-only">Module ${n}, </span>${esc(name)}</h2><p class="hint">${esc(what)}</p></div>
        ${chipHtml(m)}
        <button type="button" class="btn btn-secondary ap-ib" data-ap-up aria-label="Move module ${n} up"${off(i === 0)}>${UP}</button>
        <button type="button" class="btn btn-secondary ap-ib" data-ap-down aria-label="Move module ${n} down"${off(last)}>${DOWN}</button>
        <button type="button" class="btn btn-secondary ap-ib" data-ap-remove aria-label="Remove module ${n}" aria-haspopup="dialog">${ICON.x(16)}</button></div>
      ${cardBody(m)}</section>`;
  }

  /** What is under the head, by KDP's module (99, and 99e card 15). */
  function cardBody(m) {
    if (isMany(m)) {
      return `<p class="hint ap-mod-note">No words on these pictures. Each has its own caption and alt text.</p>
        <div class="ap-three" data-ap-three>${picsOf(m).map((p) => threeHtml(spot(p.id))).join('')}</div>`;
    }
    const s = spot(m.id);
    if (!s) return `<div class="ap-mod-body">${m.type === 'standard_text' ? `${textHtml(m, m.id, m.text)}<p class="hint">Headline and up to ${nf(TEXT_MAX)} characters. No picture.</p>` : underHtml(m)}</div>`;
    const { pic } = s, rest = `${changed(pic) ? changedHtml(pic) : ''}${actsHtml(s)}${pic.own && !isGone(pic) ? ownHtml(m, pic) : ''}`;
    if (m.type === 'single_left' || m.type === 'single_right') {
      const both = [`<div class="ap-beside-pic">${picHtml(s)}</div>`, `<div class="ap-beside-words">${textHtml(m, m.id, m.text)}<p class="hint">KDP shows these words beside the picture.</p></div>`];
      return `<div class="ap-beside" data-ap-beside="${m.type === 'single_left' ? 'left' : 'right'}">${(m.type === 'single_left' ? both : both.reverse()).join('')}</div>${rest}<div class="ap-mod-body">${fieldsHtml(s)}</div>`;
    }
    if (m.type === 'image_overlay') {
      return `${picHtml(s)}<p class="hint ap-mod-note">No words on the background. The words go in the overlay box.</p>${rest}
        <div class="ap-mod-body">${lookHtml(m)}${textHtml(m, m.id, m.text)}${fieldsHtml(s)}</div>`;
    }
    return `${picHtml(s)}${rest}<div class="ap-mod-body">${fieldsHtml(s)}${underHtml(m)}</div>`;
  }

  /** One of the three pictures: its own buttons, headline, text, alt text and prompt. */
  function threeHtml(s) {
    const { m, j, pic } = s;
    return `<div class="ap-three-one" data-ap-picture="${esc(pic.id)}" role="group" aria-labelledby="ap-p-h-${esc(pic.id)}">
      <h3 id="ap-p-h-${esc(pic.id)}" class="ap-three-h" tabindex="-1">Picture ${j + 1}</h3>
      ${picHtml(s)}${changed(pic) ? changedHtml(pic) : ''}${actsHtml(s)}${pic.own && !isGone(pic) ? ownHtml(m, pic) : ''}
      ${textHtml(m, pic.id, pic.text)}${fieldsHtml(s)}</div>`;
  }

  function actsHtml(s) {
    const { pic } = s, by = s.many ? ` aria-describedby="ap-p-h-${esc(pic.id)}"` : '';
    return `<div class="ap-mod-acts"><button type="button" class="btn btn-primary" data-ap-edit${by}>${EDIT} Edit picture</button>
        <button type="button" class="btn btn-secondary" data-ap-change="row" aria-haspopup="dialog"${by}>${SWAP} Change picture</button>
        <span class="hint ap-made">${pic.made && !pic.own && !isGone(pic) ? `${ICON.check(14)}<span>${madeWords(pic)}</span>` : ''}</span></div>`;
  }

  /** The words on the overlay's box: KDP has one module for each look, so the module's name follows (0044). */
  const lookHtml = (m) => `<div class="ap-field" role="group" aria-labelledby="ap-look-${esc(m.id)}"><span class="ap-lb" id="ap-look-${esc(m.id)}">Words on the box</span>
      <div class="apc-tabs">${Object.entries(LOOK).map(([k, w]) => `<button type="button" class="apc-tab" data-ap-look="${k}" aria-pressed="${m.look === k}">${w.name}</button>`).join('')}</div></div>`;

  /** 99c: an own picture's name and what the writer confirmed. A stock picture has no "you own it" (its rights are the site's). */
  function ownHtml(m, pic) {
    const row = (data.assets || []).find((r) => r.id === pic.own.asset), sz = sizeOf(m), yes = (t) => `<span class="ap-chip" data-level="ok">${ICON.check(13)} ${t}</span>`;
    return `<div class="ap-own" data-ap-own><p class="hint">${esc(CV().images.nameOf(row))}, cropped to ${sz.w} × ${sz.h}</p>
      <div class="ap-own-chips">${yes('Your picture')}${pic.own.no_words_at ? yes('You confirmed: no words on it') : ''}${row.rights_at ? yes('You confirmed: you own it') : ''}</div>
      <p class="hint">${OWN_HINT}</p></div>`;
  }

  function madeWords(pic) {
    if (A().pagePicture.KINDS[pic.made.template]) return 'From your Print PDF';
    const small = pic.layers.some((l) => l.type === 'text' && !l.hidden && A().model.textPx(l) < R().LIMITS.textPx);
    return small ? 'Made from your book' : 'Made from your book · words on it readable on phones';
  }

  /** 99d card 4. */
  function changedHtml(pic) {
    const what = CHANGED[pic.made.template];
    return `<div class="ap-changed" data-ap-changed><p class="hint">Your ${what} changed after this picture was made. The picture still shows the old ones.</p>
      <div class="ap-row"><button type="button" class="btn btn-secondary btn-sm" data-ap-remake aria-haspopup="dialog">Remake from the book</button>
      <button type="button" class="btn btn-secondary btn-sm" data-ap-keep>Keep this picture</button></div></div>`;
  }

  function countHtml(kind, id, text, cap) {
    const n = chars(text), over = cap && n > cap;
    return `<span class="ap-count" data-ap-${kind}-count id="ap-${kind}-n-${id}"${over ? ' data-level="over"' : ''}>${over ? `${ICON.warn(13)} ` : ''}${nf(n)} characters${over ? `, ${nf(cap)} at most` : ''}</span>`;
  }

  function fieldsHtml(s) {
    const { pic } = s, id = esc(pic.id), alt = R().LIMITS.alt;
    return `<div class="ap-field"><div class="ap-field-head"><label class="ap-lb" for="ap-alt-${id}">Alt text for ${s.many ? `picture ${s.j + 1}` : 'the picture'}</label>${countHtml('alt', id, pic.alt, alt)}</div>
        <div class="ap-field-row"><textarea class="ap-f" id="ap-alt-${id}" rows="2" maxlength="${A().model.CAPS.alt}" data-ap-alt aria-describedby="ap-alt-n-${id} ap-alt-h-${id}">${esc(pic.alt)}</textarea>
        <button type="button" class="btn btn-secondary" data-ap-copy="alt" aria-label="Copy the alt text of ${ofModule(s)}">${COPY} Copy</button></div>
        ${asksAlt(pic) ? `<p class="ap-alt-need" data-ap-alt-need${needsAlt(pic) ? '' : ' hidden'}>${ICON.warn(14)}<span>${ALT_NEEDED}</span></p>` : ''}
        <p class="hint" id="ap-alt-h-${id}">${ALT_HINT}</p></div>
      <div class="ap-field"><div class="ap-field-head"><label class="ap-lb" for="ap-pr-${id}">Prompt for an outside AI <span class="hint">optional</span></label>${countHtml('prompt', id, pic.prompt, 0)}</div>
        <div class="ap-field-row"><textarea class="ap-f" id="ap-pr-${id}" rows="3" maxlength="${A().model.CAPS.prompt}" data-ap-prompt aria-describedby="ap-prompt-n-${id} ap-pr-h-${id}">${esc(pic.prompt)}</textarea>
        <button type="button" class="btn btn-secondary" data-ap-copy="prompt" aria-label="Copy the prompt of ${ofModule(s)}">${COPY} Copy</button></div>
        <p class="hint" id="ap-pr-h-${id}">${R().MODULES[s.m.type].noText ? PROMPT_HINT_BARE : PROMPT_HINT}</p></div>`;
  }

  /** "Text under the picture": closed (99 foot) or open (99d card 6). */
  function underHtml(m) {
    const t = m.text || { heading: '', body: '' }, id = esc(m.id);
    if (!(openText.has(m.id) || t.heading || t.body)) {
      return `<p class="hint ap-under">${UNDER_HINT} <button type="button" class="link-btn" data-ap-text-open>Add text under the picture</button></p>`;
    }
    return `<div class="ap-under-open" data-ap-under>${textHtml(m, id, t)}
      <p class="hint">${UNDER_OPEN}</p>
      <div class="ap-row"><button type="button" class="btn btn-secondary btn-sm" data-ap-text-remove>Remove text</button></div></div>`;
  }

  /** How many characters a headline or a text has. The words of a Standard Text are the module, so they are not "optional". */
  function capWords(m, k, text) {
    const max = k === 'heading' ? HEAD_MAX : m.type === 'standard_text' ? TEXT_MAX : BODY_MAX;
    return `${m.type === 'standard_text' ? '' : 'optional · '}${nf(chars(text))} / ${nf(max)}`;
  }

  /** The Headline and Body text fields of a module, or of one of three pictures (id: whose they are). */
  function textHtml(m, id0, text) {
    const t = text || { heading: '', body: '' }, id = esc(id0), long = m.type === 'standard_text';
    return `<div class="ap-field"><label class="ap-lb" for="ap-hd-${id}">Headline <span class="hint" data-ap-heading-count>${capWords(m, 'heading', t.heading)}</span></label>
        <input class="ap-f" id="ap-hd-${id}" maxlength="${HEAD_MAX}" data-ap-heading value="${esc(t.heading)}"></div>
      <div class="ap-field"><label class="ap-lb" for="ap-bd-${id}">Body text <span class="hint" data-ap-body-count>${capWords(m, 'body', t.body)}</span></label>
        <textarea class="ap-f" id="ap-bd-${id}" rows="${long ? 8 : 3}" maxlength="${long ? TEXT_MAX : BODY_MAX}" data-ap-body>${esc(t.body)}</textarea></div>`;
  }

  /** Design 99: "Add five Standard Image Header With Text modules". With other modules on the page, each run of the same one. */
  function kdpCount() {
    const runs = [];
    for (const name of page.modules.map((m) => R().moduleName(m))) {
      const last = runs.at(-1);
      if (last && last.name === name) last.n += 1; else runs.push({ name, n: 1 });
    }
    const says = runs.map(({ name, n }) => `${['one', 'two', 'three', 'four', 'five'][n - 1]} ${esc(name)} module${n > 1 ? 's' : ''}`);
    return !says.length ? 'the modules of this page' : says.length === 1 ? says[0] : `${says.slice(0, -1).join(', ')}, then ${says.at(-1)}`;
  }
  /** Words that go in KDP's own fields: a module's, or those under one of three pictures. */
  const hasWords = () => page.modules.some((m) => [m.text, ...picsOf(m).map((p) => p.text)].some((t) => t && (t.heading || t.body)));

  const kdpHtml = () => `<section class="ap-card" data-ap-kdp aria-labelledby="ap-h-kdp"><h2 id="ap-h-kdp" class="ap-label">Add it on KDP</h2>
    <ol class="ap-kdp-steps"><li>Wait until the book is live or on pre-order: KDP adds A+ only then.</li>
    <li>On KDP: Marketing, then Manage A+ Content. Start new content and pick the language.</li>
    <li>Add ${kdpCount()}, in this order.</li><li>Upload each picture and paste its alt text.${hasWords() ? ' Paste each headline and body text too.' : ''}</li>
    <li>Add the book’s ASIN and submit for review.</li></ol></section>`;

  function whenOf(iso) {
    const d = new Date(iso), now = new Date();
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return `Today ${time}`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function versionsHtml() {
    const rows = versions.map((v, i) => `<li data-ap-version="${esc(v.id)}"><span id="ap-v-${i}">${esc(whenOf(v.created_at))} · ${esc(REASON[v.reason] || v.reason)}</span>
      <button type="button" class="btn btn-secondary btn-sm" data-ap-restore aria-describedby="ap-v-${i}">Restore</button></li>`).join('');
    return `<section class="ap-card" data-ap-versions aria-labelledby="ap-h-versions"><h2 id="ap-h-versions" class="ap-label">Earlier versions</h2>
      ${rows ? `<ul class="ap-versions">${rows}</ul>` : '<p class="hint">None yet.</p>'}
      <p class="hint ap-v-msg" data-ap-v-msg role="alert" hidden></p>
      <p class="hint">The last 10 are kept. Restore keeps the page you have now as a new version first.</p></section>`;
  }

  /** The header's save state (99: "Saved"). In the picture editor (99b) Undo, Redo and Done come after it. */
  function paintSave() {
    const el = ctx && ctx.viewSlot && ctx.viewSlot();
    if (!el) return;
    const s = state === 'ready' ? sv.state : '';
    el.dataset.apSave = s;
    const words = s === 'saving' ? '<span class="spinner" aria-hidden="true"></span><span>Saving…</span>'
      : s === 'saved' ? '<span class="hint">Saved</span>'
        : s === 'error' ? `<span class="ap-save-err">${ICON.warn(16)}<span>Not saved</span></span> <button type="button" class="link-btn" data-ap-save-retry>Retry</button>`
          : s === 'offline' ? `<span class="ap-save-off">${ICON.warn(16)}<span>Offline. Saves when you are back online.</span></span>` : '';
    if (!ed) { el.innerHTML = words; return; }
    let line = el.querySelector('[data-ape-saveline]');
    if (!line) {
      el.innerHTML = `<span class="ape-saveline" data-ape-saveline></span>
        <button type="button" class="ape-hbtn" data-ape-undo aria-label="Undo" title="Undo (Cmd+Z)" aria-disabled="${!ed.canUndo()}">${UNDO}</button>
        <button type="button" class="ape-hbtn" data-ape-redo aria-label="Redo" title="Redo (Shift+Cmd+Z)" aria-disabled="${!ed.canRedo()}">${REDO}</button>
        <button type="button" class="btn btn-primary ape-done" data-ape-done>Done</button>`;
      line = el.querySelector('[data-ape-saveline]');
    }
    const keep = line.contains(document.activeElement);
    line.innerHTML = words;
    if (keep) { const r = line.querySelector('[data-ap-save-retry]'); if (r) r.focus(); }
    ed.saveState(s);
  }

  /** Draws the page again; the focus goes to `focus` (a selector), else stays where it was when it can. */
  function paint(focus) {
    if (!host) return;
    const was = !focus && host.contains(document.activeElement) ? where(document.activeElement) : null;
    host.dataset.apState = state;
    host.innerHTML = frame();
    if (state === 'ready') for (const id of canvases.keys()) paintPic(id);
    paintSave();
    const to = focus || was;
    const el = to && host.querySelector(to);
    if (el) el.focus({ preventScroll: !focus });
  }

  /** A selector for the control that has the focus, by its module and its role. */
  function where(el) {
    const card = el.closest('[data-ap-module]'), one = el.closest('[data-ap-picture]');
    const attr = [...el.attributes].map((a) => a.name).find((n) => n.startsWith('data-ap-'));
    if (!attr) return null;
    const v = el.getAttribute(attr);
    const sel = `[${attr}${v ? `="${CSS.escape(v)}"` : ''}]`;
    return one ? `[data-ap-picture="${CSS.escape(one.dataset.apPicture)}"] ${sel}` : card ? `[data-ap-module="${CSS.escape(card.dataset.apModule)}"] ${sel}` : sel;
  }

  /* ── Dialogs (stage 2's: Tab stays inside, Escape closes, the focus goes back) ── */

  function showDialog(name, title, text, body, foot, focus, more) {
    closeDialog();
    const back = document.activeElement;
    dlg = document.createElement('dialog');
    dlg.className = 'dialog ap-dialog';
    dlg.dataset.apDialog = name;
    dlg.setAttribute('aria-labelledby', 'ap-dlg-title');
    if (text) dlg.setAttribute('aria-describedby', 'ap-dlg-text');
    dlg.innerHTML = `<div class="dialog-inner"><h2 id="ap-dlg-title">${title}</h2>${text ? `<p id="ap-dlg-text" class="ap-dlg-text">${text}</p>` : ''}${body}<div class="dialog-foot">${foot}</div></div>`;
    Object.assign(dlg, { __back: back }, more ? { __theirs: more.theirs, __module: more.module, __done: more.done } : {});
    dlg.addEventListener('click', onDialogClick);
    dlg.addEventListener('keydown', onDialogKey);
    // Closing the computer's file window without a file also sends "cancel", from the file field: not for the dialog.
    dlg.addEventListener('cancel', (e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); if (!dlgBusy && name !== 'conflict') closeDialog(true); });
    // A drag in the crop that ends outside is not a click outside.
    dlg.addEventListener('pointerdown', (e) => { e.currentTarget.__outside = e.target === e.currentTarget; });
    document.body.append(dlg);
    dlg.showModal();
    if (focus) dlg.querySelector(focus).focus();
  }

  function closeDialog(returnFocus) {
    const was = dlg;
    if (chg) { const c = chg; chg = null; c.stop(); }
    dlg = null;
    dlgBusy = false;
    if (!was) return;
    was.close();
    was.remove();
    if (returnFocus && was.__back && was.__back.isConnected) was.__back.focus();
    if (was.__done) was.__done(false);   // closed in any way but its own button: stay
  }

  function dlgWait(on) {
    dlgBusy = on;
    if (!dlg) return;
    for (const b of dlg.querySelectorAll('button')) if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  }

  function onDialogKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!dlgBusy && dlg && dlg.dataset.apDialog !== 'conflict') closeDialog(true);
      return;
    }
    if (e.key !== 'Tab') return;
    const all = [...dlg.querySelectorAll('button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), [tabindex="0"]')], first = all[0], last = all.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function onDialogClick(e) {
    const t = e.target.closest('button');
    if (!t) { if (e.target === dlg && dlg.__outside && !dlgBusy && dlg.dataset.apDialog !== 'conflict' && e.detail < 2) closeDialog(true); return; }
    if (dlgBusy || t.getAttribute('aria-disabled') === 'true') return;
    if (t.matches('[data-ap-dlg-cancel]')) { closeDialog(true); return; }
    if (t.matches('[data-ap-keep-mine]')) { resolve(true); return; }
    if (t.matches('[data-ap-use-saved]')) { resolve(false); return; }
    if (t.matches('[data-ap-dlg-go]')) {
      const name = dlg.dataset.apDialog, id = dlg.__module;
      if (name === 'remove') doRemove(id);
      if (name === 'remake') doRemake(id);
      if (name === 'leave') { dlg.__done(true); closeDialog(); }
      if (name === 'draft' || name === 'draft-use') { closeDialog(true); draft.sure(name); }
      return;
    }
    if (t.dataset.apAddRole) addRole(t.dataset.apAddRole);
    if (t.dataset.apAddType) addType(t.dataset.apAddType, t.dataset.apAddLook);
  }

  const errLine = '<p class="ap-dlg-error" data-ap-dlg-error role="alert" hidden></p>';
  const cancelGo = (go) => `<button type="button" class="btn btn-secondary" data-ap-dlg-cancel>Cancel</button><button type="button" class="btn btn-primary" data-ap-dlg-go>${go}</button>`;

  /* ── Actions ── */

  const modIndex = (id) => page.modules.findIndex((m) => m.id === id);

  function move(id, by) {
    const i = modIndex(id), j = i + by;
    if (i < 0 || j < 0 || j >= page.modules.length) return;
    const list = page.modules.slice();
    [list[i], list[j]] = [list[j], list[i]];
    page.modules = list;
    paint(`[data-ap-module="${CSS.escape(id)}"] [data-ap-${by < 0 ? 'up' : 'down'}]`);
    ctx.say(`Module ${two(i)} moved ${by < 0 ? 'up' : 'down'}. It is module ${two(j)} now.`);
    saveNow();
  }

  function askRemove(id) {
    const i = modIndex(id);
    showDialog('remove', `Remove module ${two(i)}?`, 'Its picture, words and alt text leave this page. You can get it back from Earlier versions.',
      errLine, cancelGo('Remove module'), '[data-ap-dlg-cancel]', { module: id });
  }

  async function doRemove(id) {
    if (!(await keep('remove', page.modules))) return;
    const i = modIndex(id);
    closeDialog();
    if (i < 0) return;
    page.modules = page.modules.filter((m) => m.id !== id);
    openText.delete(id);
    const next = page.modules[i] || page.modules[i - 1];
    paint(next ? `[data-ap-module="${CSS.escape(next.id)}"] h2` : '.ap-empty-title');
    ctx.say(`Module ${two(i)} removed. You can get it back from Earlier versions.`);
    saveNow();
  }

  function askRemake(id) {
    showDialog('remake', 'Remake this picture from your book?', 'Your edits on this picture are replaced. The old picture is kept in Earlier versions, so you can get it back.',
      errLine, cancelGo('Remake'), '[data-ap-dlg-cancel]', { module: id });
  }

  async function doRemake(key) {
    const was = spot(key), old = was && was.pic;
    if (!old) { closeDialog(); return; }
    const r = A().templates.make(old.made.template, facts, null, { ids: { picture: () => old.id }, size: sizeOf(was.m) });
    if (!r.pic) { showDlgError('Your book no longer has what this picture needs. Open the steps listed at the top of this page.'); return; }
    if (!(await keep('remake', page.modules))) return;
    closeDialog();
    if (!putPicture(old, Object.assign(r.pic, { alt: old.alt, prompt: old.prompt }))) return;
    ctx.say(`${picName(spot(key))} remade from your book.`);
    saveNow();
    drawAll();
  }

  /** A new picture in the place of `old`, with its id and, in Three Images, its headline and text. → false when old is gone. */
  function putPicture(old, pic) {
    if (!spot(old.id)) return false;
    if (old.text) pic.text = old.text;
    page.modules = page.modules.map((x) => ((x.pics || []).some((p) => p.id === old.id) ? Object.assign({}, x, { pics: x.pics.map((p) => (p.id === old.id ? pic : p)) }) : x));
    canvases.delete(old.id);
    drawn.delete(old.id);
    paint(titleOf(spot(old.id)));
    return true;
  }

  /** Part 7: Change picture (99e card 13). */
  function askChange(key) {
    if (offline()) { ctx.say(OFFLINE_ACT); return; }
    const s = spot(key);
    if (!s) return;
    showDialog('change', `Change picture ${s.many ? `${s.j + 1} ` : ''}of module ${two(s.i)}`, '', '<div class="apc" data-apc></div>', '', null, { module: key });
    chg = A().changePicture.open({
      root: dlg.querySelector('[data-apc]'), foot: dlg.querySelector('.dialog-foot'), module: s.m, pic: s.pic, bookId: book.id, facts,
      hooks: { use: (next, words) => useChange(key, next, words), added, ticked, busy: (on) => { dlgBusy = on; }, say: (t) => ctx.say(t), openUploads: () => ctx.go(9) }
    });
  }

  /** The new picture: the 'remake' snapshot first, then the page. → null, or the words of what went wrong. */
  async function useChange(key, next, words) {
    const title = 'The picture was not changed';
    if (offline()) return { title, text: OFFLINE_ACT };
    let res;
    try { res = await kdp.addAplusSnapshot(book.id, 'remake', page.modules); } catch (e) { res = { error: e }; }
    if (!host || !host.isConnected) return null;
    if (res.error) return { title, text: 'We couldn’t keep a copy in Earlier versions. Check your connection, then try again.' };
    if (res.data) versions = [res.data, ...versions].slice(0, 10);
    closeDialog();
    const was = spot(key);
    if (!was) return null;
    // The id stays: 0043 keeps the first "no words" time of a picture and its file by it.
    putPicture(was.pic, Object.assign(A().model.picture({ id: was.pic.id, bg: next.bg, layers: next.layers, made: next.made, alt: '', prompt: was.pic.prompt }), { own: next.own }));
    ctx.say(`Module ${two(was.i)}${was.many ? `, picture ${was.j + 1}` : ''}: ${words} ${ALT_NEEDED}`);
    saveNow();
    drawAll();
    return null;
  }

  /** Part 8: the 'draft' snapshot, the page before the new words. → true when it is kept. */
  async function keepForDraft(modules) {
    let res;
    try { res = await kdp.addAplusSnapshot(book.id, 'draft', modules); } catch (e) { res = { error: e }; }
    if (res.error) return false;
    if (res.data) versions = [res.data, ...versions].slice(0, 10);
    paintVersions();
    return true;
  }

  /** Part 8: the pictures with the new words (ids: the ones to draw again), saved with the rev. */
  function placeDraft(modules, ids, focus) {
    page.modules = modules;
    for (const id of ids) { canvases.delete(id); drawn.delete(id); }
    paint(focus);
    saveNow();
    drawAll();
  }

  const newDraft = () => A().draftCard.make({
    bookId: book.id, host: () => (host && host.isConnected ? host : null), ready: () => state === 'ready',
    modules: () => page.modules, facts: () => facts, versions: () => versions, nameOf: moduleName,
    href: (step) => `book.html?id=${encodeURIComponent(book.id)}&amp;step=${step}`,
    ask: (name, q) => showDialog(name, q.title, q.text, q.hint ? `<p class="hint">${q.hint}</p>` : '', cancelGo(q.yes), '[data-ap-dlg-cancel]'),
    snapshot: keepForDraft, place: placeDraft, say: (t) => ctx.say(t), notFound: () => ctx.notFound()
  });

  function keepPicture(key) {
    const s = spot(key), pic = s && s.pic;
    if (!pic || !pic.made) return;
    pic.made = { template: pic.made.template, key: A().templates.key(pic.made.template, facts) };
    paint(titleOf(s));
    ctx.say(`${picName(s)} kept as it is.`);
    saveNow();
  }

  /** The words on the overlay's box are dark or light. KDP has a module for each, so the name on the card changes too. */
  function setLook(id, look) {
    const m = page.modules[modIndex(id)];
    if (!m || m.look === look || !A().model.OVERLAY_LOOKS.includes(look)) return;
    m.look = look;
    paint();
    ctx.say(`${LOOK[look].name} on ${LOOK[look].box}. On KDP this is ${R().moduleName(m)}.`);
    saveNow();
  }

  /** The story pictures the book can make that are not on the page. */
  function makeable() {
    const on = new Set(page.modules.map(roleOf).filter(Boolean));
    return A().model.ROLES.filter((r) => !on.has(r) && A().templates.make(r, facts, null).pic);
  }

  function askAdd() {
    if (page.modules.length >= MAX) { ctx.say(FULL); return; }
    const can = makeable();
    const rows = can.map((r) => `<li><button type="button" class="btn btn-secondary ap-add-row" data-ap-add-role="${r}">${ROLE[r][0]}<span class="hint">${ROLE[r][1]}</span></button></li>`).join('');
    const row = (name, what, end) => `<li class="ap-kdp-row" data-ap-kdp-row><span class="ap-kdp-name"><span data-ap-kdp-name>${esc(name)}</span><span class="hint">${esc(what)}</span></span>${end}</li>`;
    const makes = MAKES.map(([type, look, what]) => {
      const name = R().moduleName({ type, look }), sz = A().model.SIZES[type], n = R().MODULES[type].pics;
      return row(name, `${what}${sz ? ` ${n > 1 ? `${n} × ` : ''}${sz.w} × ${sz.h}.` : ''}`,
        `<button type="button" class="btn btn-secondary" data-ap-add-type="${type}"${look ? ` data-ap-add-look="${look}"` : ''} aria-label="Add ${esc(name)}">Add</button>`);
    });
    const kdp = ON_KDP.map(([name, what, why]) => row(name, what, `<span class="hint ap-kdp-off">Make this one on KDP${why ? `. ${why}` : ''}</span>`));
    showDialog('add', 'Add module', can.length ? 'A story picture made from your book, or an empty module that you fill.' : 'Every story picture your book can make is on this page. Add an empty module and fill it.',
      `${rows ? `<h3 class="ap-label">Story pictures</h3><ul class="ap-add-list">${rows}</ul>` : ''}
      <h3 class="ap-label">KDP’s ${makes.length + kdp.length} modules</h3><ul class="ap-kdp-list">${makes.join('')}${kdp.join('')}</ul>
      <p class="hint">NicheInk makes ${makes.length} of KDP’s ${makes.length + kdp.length} modules. Add the others in your A+ manager on KDP.</p>`,
      '<button type="button" class="btn btn-secondary" data-ap-dlg-cancel>Close</button>', rows ? '[data-ap-add-role]' : '[data-ap-add-type]');
  }

  /** Part 9: an empty module at the end of the page. Nothing is made for it: no AI, no cost. */
  function addType(type, look) {
    const n = R().MODULES[type].pics;
    closeDialog();
    if (page.modules.length >= MAX) return;
    const m = A().model.module({ type, look });
    for (let j = 0; j < n; j++) m.pics.push(Object.assign(A().model.picture(), n > 1 ? { text: { heading: '', body: '' } } : {}));
    page.modules = page.modules.concat([m]);
    paint(`[data-ap-module="${CSS.escape(m.id)}"] h2`);
    ctx.say(`${R().moduleName(m)} added as module ${two(modIndex(m.id))}. ${n ? `Its picture${n > 1 ? 's are' : ' is'} empty.` : 'Its words are empty.'}`);
    saveNow();
    drawAll();
  }

  /** In story order among the story modules; after the last one when none comes later. */
  function addRole(role) {
    const r = A().templates.make(role, facts, null);
    closeDialog();
    if (!r.pic || page.modules.length >= MAX) return;
    const m = A().model.module({ type: 'image_header', role });
    m.pics.push(r.pic);
    const order = A().model.ROLES, at = page.modules.findIndex((x) => roleOf(x) && order.indexOf(roleOf(x)) > order.indexOf(role));
    const list = page.modules.slice();
    list.splice(at < 0 ? list.length : at, 0, m);
    page.modules = list;
    paint(`[data-ap-module="${CSS.escape(m.id)}"] h2`);
    ctx.say(`${ROLE[role][0]} added as module ${two(modIndex(m.id))}.`);
    saveNow();
    drawAll();
  }

  async function makeAll() {
    page.modules = A().templates.page(facts, null).modules;
    if (!page.modules.length) return;
    paint(`[data-ap-module="${CSS.escape(page.modules[0].id)}"] h2`);
    ctx.say(`${page.modules.length} story pictures made from your book.`);
    saveNow();
    drawAll();
  }

  async function restore(btn) {
    const id = btn.closest('[data-ap-version]').dataset.apVersion, msg = host.querySelector('[data-ap-v-msg]');
    const say = (t) => { msg.textContent = t; msg.hidden = false; ctx.say(t); };
    msg.hidden = true;
    if (offline()) { say(OFFLINE_ACT); return; }
    btn.setAttribute('aria-disabled', 'true');
    let snap;
    try { snap = await kdp.getAplusSnapshot(id); } catch (e) { snap = { error: e }; }
    if (snap.error) { btn.removeAttribute('aria-disabled'); say('We couldn’t open that version. Check your connection, then try again.'); return; }
    // The old version may show uploads this page does not: their rows first, so a file that is there is not "missing".
    const mods = A().model.readPage(snap.data.modules), have = kept();
    if (mods.some((m) => (m.pics || []).some((p) => assetsOf(p).some((a) => !have.has(a))))) {
      let list;
      try { list = await kdp.listCoverAssets(); } catch (e) { list = { error: e }; }
      if (list.error) { btn.removeAttribute('aria-disabled'); say('We couldn’t open that version. Check your connection, then try again.'); return; }
      data.assets = (data.assets || []).concat(list.data.filter((r) => !have.has(r.id)));
    }
    let copy1;
    try { copy1 = await kdp.addAplusSnapshot(book.id, 'restore', page.modules); } catch (e) { copy1 = { error: e }; }
    if (copy1.error) { btn.removeAttribute('aria-disabled'); say(KEEP_FAILED); return; }
    const label = `${whenOf(snap.data.created_at)} · ${REASON[snap.data.reason] || snap.data.reason}`;
    versions = [copy1.data, ...versions].slice(0, 10);
    page.modules = mods;
    draft.replaced();
    canvases.clear();
    drawn.clear();
    paint('[data-step-title]');
    document.querySelector('[data-step-title]').focus();
    ctx.say(`Restored the version of ${label}. The page you had is in Earlier versions.`);
    saveNow();
    drawAll();
  }

  async function copy(btn) {
    const box = btn.closest('.ap-field').querySelector('textarea');
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('no clipboard');
      await navigator.clipboard.writeText(box.value);
      ctx.say(btn.dataset.apCopy === 'alt' ? 'Alt text copied.' : 'Prompt copied.');
    } catch (e) {
      box.focus();
      box.select();
      ctx.say(BLOCKED);
    }
  }

  function onClick(e) {
    const t = e.target.closest('a, button');
    if (!t || !host.contains(t)) return;
    if (t.getAttribute('aria-disabled') === 'true') {
      if (t.matches('[data-ap-add]')) ctx.say(FULL);
      if (t.matches('[data-ap-dl-start]')) ctx.say(dlCard.why());
      return;
    }
    if (state === 'ready' && (draft.click(t) || rulesCard.click(t) || dlCard.click(t))) return;
    const card = t.closest('[data-ap-module]'), id = card && card.dataset.apModule;
    const one = t.closest('[data-ap-picture]'), key = one ? one.dataset.apPicture : id;   // the picture the button is about
    if (t.matches('[data-ap-retry]')) { document.querySelector('[data-step-title]').focus(); load(); return; }
    if (t.matches('[data-ap-edit]')) { openEditor(key, true); return; }
    if (t.matches('[data-ap-up]')) { move(id, -1); return; }
    if (t.matches('[data-ap-down]')) { move(id, 1); return; }
    if (t.matches('[data-ap-remove]')) { askRemove(id); return; }
    if (t.matches('[data-ap-remake]')) { askRemake(key); return; }
    if (t.matches('[data-ap-change]')) { askChange(key); return; }
    if (t.matches('[data-ap-keep]')) { keepPicture(key); return; }
    if (t.matches('[data-ap-look]')) { setLook(id, t.dataset.apLook); return; }
    if (t.matches('[data-ap-redraw]')) {
      for (const [k, v] of drawn) if (v === 'failed') drawn.delete(k);
      paint(titleOf(spot(key)));
      drawAll();
      return;
    }
    if (t.matches('[data-ap-add]')) { askAdd(); return; }
    if (t.matches('[data-ap-make]')) { makeAll(); return; }
    if (t.matches('[data-ap-copy]')) { copy(t); return; }
    if (t.matches('[data-ap-restore]')) { restore(t); return; }
    if (t.matches('[data-ap-text-open]')) { openText.add(id); paint(`[data-ap-module="${CSS.escape(id)}"] [data-ap-heading]`); return; }
    if (t.matches('[data-ap-text-remove]')) {
      const m = page.modules[modIndex(id)];
      m.text = { heading: '', body: '' };
      openText.delete(id);
      paint(`[data-ap-module="${CSS.escape(id)}"] [data-ap-text-open]`);
      ctx.say('Text under the picture removed.');
      saveNow();
      return;
    }
    if (t.dataset.go && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) { e.preventDefault(); ctx.go(Number(t.dataset.go)); }
  }

  function onInput(e) {
    const t = e.target, card = t.closest('[data-ap-module]');
    if (draft.input(t)) return;
    if (!card) return;
    const m = page.modules[modIndex(card.dataset.apModule)], one = t.closest('[data-ap-picture]');
    if (!m) return;
    const s = spot(one ? one.dataset.apPicture : m.id), pic = s && s.pic, box = one || card;
    if (t.matches('[data-ap-alt]') && pic) {
      pic.alt = t.value;
      box.querySelector('[data-ap-alt-count]').outerHTML = countHtml('alt', esc(pic.id), pic.alt, R().LIMITS.alt);
      const need = box.querySelector('[data-ap-alt-need]');
      if (need) { need.hidden = !needsAlt(pic); paintChip(card, m); }
      const place = box.querySelector('[data-ap-pic]');
      if (place && !isGone(pic) && !isEmpty(pic)) place.setAttribute('aria-label', `${picName(s)}${pic.alt ? `: ${pic.alt}` : ''}`);
    } else if (t.matches('[data-ap-prompt]') && pic) {
      pic.prompt = t.value;
      box.querySelector('[data-ap-prompt-count]').outerHTML = countHtml('prompt', esc(pic.id), pic.prompt, 0);
    } else if (t.matches('[data-ap-heading], [data-ap-body]')) {
      const k = t.matches('[data-ap-heading]') ? 'heading' : 'body', whose = one ? pic : m;   // Three Images: under that picture (0044)
      whose.text = Object.assign({ heading: '', body: '' }, whose.text, { [k]: t.value });
      box.querySelector(`[data-ap-${k}-count]`).textContent = capWords(m, k, t.value);
      const over = card.querySelector('[data-ap-obox]');
      if (over) over.outerHTML = boxHtml(m);
    } else return;
    dirty();
  }

  function onSaveClick(e) {
    if (e.target.closest('[data-ap-save-retry]')) { ctx.say('Saving your changes.'); saveNow(); return; }
    const b = e.target.closest('[data-ape-undo], [data-ape-redo], [data-ape-done]');
    if (!b || !ed || b.getAttribute('aria-disabled') === 'true') return;
    if (b.matches('[data-ape-undo]')) ed.undo();
    else if (b.matches('[data-ape-redo]')) ed.redo();
    else back();
  }

  window.addEventListener('online', onNetwork);
  window.addEventListener('offline', onNetwork);
  // Closing the tab or a reload while a change is not saved: the browser asks, as in 09.
  window.addEventListener('beforeunload', (e) => { if (unsaved()) { e.preventDefault(); e.returnValue = ''; } });

  window.kdpAplusPage = {
    init(b, c) {
      book = b;
      ctx = c;
      draft = newDraft();
      sideCards();
      const slot = ctx.viewSlot && ctx.viewSlot();
      if (slot) slot.addEventListener('click', onSaveClick);
    },
    viewHead() {
      const s = editing ? spot(editing) : null;
      if (s) {
        const sz = sizeOf(s.m);
        return { label: `A+ CONTENT · MODULE ${two(s.i)}${s.many ? `, PICTURE ${s.j + 1}` : ''} · ${sz.w} × ${sz.h}`, title: moduleName(s.m), back: 'Back to A+ Content', backShort: 'Back to A+', onBack: back };
      }
      return { label: 'RELEASE · STEP 11 PUBLISH', title: 'A+ Content', back: 'Back to 11 Publish', backShort: 'Back to 11' };
    },
    /** Part 6: Back or Forward changed only &module=: the editor opens or closes. */
    moduleChanged() {
      if (!host || state !== 'ready') return;
      const want = ctx.viewModule(), s = want && spot(want);
      if (want && !(s && s.key === editing)) openEditor(want, false);
      else if (!want && editing) closeEditor(editing);
    },
    render(root) {
      root.innerHTML = '<div class="ap" data-ap></div><div class="ape-host" data-ape-host hidden></div>';
      host = root.querySelector('[data-ap]');
      edHost = root.querySelector('[data-ape-host]');
      ed = null;
      editing = null;
      host.addEventListener('click', onClick);
      host.addEventListener('input', onInput);
      load();
    },
    /** Leaving the page: the dialog goes, and what is not saved yet is saved (the shell waits at most 4 s). */
    async leave() {
      closeDialog();
      draft.left();
      dlCard.left();
      clearTimeout(side.timer);
      if (ed) closeEditor(null, true);
      drawRun = null;
      const was = host;
      host = null;
      loadSeq++;
      if (!was || state !== 'ready' || !page) return;
      if (sv.dirty || sv.run) {
        clearTimeout(sv.timer);
        if (sv.run) await sv.run;
        if (sv.dirty && !offline()) {
          try { await kdp.saveAplus(book.id, page.rev, { modules: page.modules, marks: cleanMarks() }); } catch (e) { /* the page is gone: nothing to show */ }
        }
      }
    },
    mayLeave,
    /** Part 10: 11's A+ card (99d card 19) from an aplus_json reply: { state, text, button, hint }. It reads and writes nothing. */
    card(d) {
      const modules = d.aplus ? A().model.readPage(d.aplus.modules) : [];
      return R().verdict(modules, R().check(modules, redFacts(d, factsOf(d), modules)), d.aplus ? d.aplus.marks : []).card;
    },
    /** Tests only. */
    _debug: () => ({ state, page, versions, missing, facts, save: sv.state, dirty: sv.dirty, drawn: Object.fromEntries(drawn), marks: page && data ? cleanMarks() : null,
      crop: chg ? chg.debug().crop : null, assets: (data && data.assets) || [], findings: page && data ? R().check(page.modules, rulesFacts()) : [],
      draft: draft.debug(), download: dlCard.debug(),
      editor: ed ? Object.assign(ed.debug(), { forgetUploads: () => A().editor.forgetUploads() }) : null })
  };
})();
