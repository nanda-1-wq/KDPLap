# NicheInk Roadmap (formerly KDP Lab)

> Product: AI-assisted medium- and high-content nonfiction books for Amazon KDP.
> Rule: design before code. Each version repeats review → flow → wireframes → final design → code.

## v1 · Write your first real book in KDP Lab
Design: ✅ approved (see `design/`)
Status: ✅ done (E1 to E12, both review gates)

- [x] **E1** Project setup: design files, CLAUDE.md, this roadmap
- [x] **E2** Data model: tables, relations, Row Level Security (SQL migrations)
- [x] **E3** App shell + Books page + New Book + Delete, wired to Supabase
- [x] **E4** Topic Lab + Topic detail + Add topic (market validation scoring)
- [x] **E5** Pen Names + Pen name detail (bio facts, voice profile)
- [x] **E6** Edge Function `generate`: auth, usage limits, prompt templates, token logging
- [x] **E6.5** Import from Amazon page: the user pastes Amazon page 1, AI turns it into a competitor table, counts the 5 market checks, marks each number "Imported", and the user confirms. No scraping.
- [x] **E7** Book wizard shell + 01 Brief + 02 Research
- [x] **E8** 03 Positioning (drift check, lock) + 04 Title
- [x] **PLAN review gate** (after E8): Batches A, B1, B2, C, the ultrareview fixes and C2. Plans and results in `docs/reviews/`.
- [x] **E9** 05 Outline (E9.1 structure and generate, E9.2 AI check and approve). Plan and results in `docs/reviews/2026-10-07-e9-plan.md`.
- [x] **E10** 06 Write: sections, versions, improve menu, checks
  - E10.1 editor, drafts, versions: done (0018, merged 734b849)
  - E10.1 fix: no blank first version (0019, merged 6e919ef)
  - E10.2 Generate section (streaming): done (0020, generate v16, merged 81a2e34)
  - E10.3 Improve menu: done (0021, generate v18, merged ec664c1)
  - E10.4 Checks tab: done (0022, generate v19, merged cd9966f)
- [x] **PRODUCE gate** (after E10): G4 owner walk-through, G1 review, G2 clean-up, G3 fixes (0023, generate v20), G5 severity, Keep as is, Fix, Fix major (0024, generate v21), G6 all suites green on main. Merged bec800e. Results in `docs/reviews/produce-gate-g1.md` to `produce-gate-g5.md` (G4 answers in g1 section 7).
- [x] **E11** Export DOCX + Markdown · Settings + AI usage: Export dialog (DOCX built in the browser with docx 9.5.1, Markdown), Settings, name-only sidebar, Books badge, 0025 live (20261025213500). Merged 1c9b932. Plans and results in `docs/reviews/2026-10-25-e11-plan.md` and `2026-10-25-e11-build-plan.md`.
- [x] **E12** Real test: write one full book, fix what hurts
  - Step 1 AI prompt review: done (report `docs/reviews/2026-10-26-e12-prompt-review.md`)
  - Step 2 fix batch: done (one number rule, point of view, examples, style, previews, `<book_so_far>`, bio, "ends mid-sentence" and "Mentions another part of the book" checks; generate v22 + v23; merged e6c0737). Plans and live checks in `docs/reviews/2026-10-26-e12-fix-batch-plan.md` and `2026-10-26-e12-part3-plan.md`
  - Step 3, the real book: "Micro Study Habits for Busy Adult Learners" (5 chapters, about 11,000 words, DOCX) was written on the owner's account
  - Step 4, fix batch 2 from the real book: done (merged f0f2145, generate v24). The 11 items except item 3 (the Topic Lab note, postponed to v2; done Dec 14 in PRODUCE gate 2 G5):
    - competitor BSR read from the page;
    - outline "Let the AI choose" 2 to 5 sections a chapter;
    - Needs review with "Mark as reviewed";
    - "Ready to mark Final" with the owner's rule for a check that still holds (its own Fixes, own edits under 20%);
    - Generate chapter with the cost line;
    - repeats as info, not the section's own topic;
    - no source labels like [S3] (prompts, server strip, Checks row, Export strip);
    - sources named by their citation;
    - a richer `<book_so_far>` and "Also in another section" in Checks and Export.
    - Plan, live checks A and B and the security review: `docs/reviews/2026-10-27-e12-fix-batch-2-plan.md`
  - Step 5, fix batch 3 from finishing the real book: done (merged f46ca03; migration 0026 live as 20261028093000; generate stays v24):
    - the Books card counts the saved words of each section against the section targets (the old card never counted words);
    - "Words this month" counts the words added since the 1st, UTC (0026 `words_month`);
    - "Mark book as completed" in 06 Write (every section Final with text, nothing needs review), Reopen in 06, the book strip and the card menu, and a reopen on its own when the rule breaks (0026 `complete_book`, `books.completed_at`);
    - "Mark all as reviewed" for a chapter or the whole book;
    - Checks: "according to one source" in Source not named, plus two info rows, "Check that the source is named" and "Points back to another part";
    - the card title keeps room for the ⋯ button.
    - Plan, designs 01b and 22f, STOPs and the live check: `docs/reviews/2026-10-28-e12-fix-batch-3-plan.md`, `docs/reviews/e12-fix3-live/results.md`
  - The real book is final, exported and marked completed (Oct 29). Publishing moves to v2, after 09 Cover (owner decision, Oct 28).

### Watch list for the real book
- Practices taught again: a practice from an earlier section is named, but its steps are taught a second time (Part 3 live check; Live check A: 7.1 copied two steps word for word; "Also in another section" now flags it).
- An example given its own subheading ("## A short example", Live check A).
- The same opener across sections, for example "This is common, and it does not mean…" (`<book_so_far>` shows subheadings only).
- AI Verify marks on claims without numbers (H1): the AI rarely marks them, and no check flags them yet.
- Unnamed sources in the Write prompt (fix batch 3, Q6): "research shows", "studies show" and "experts say" are not in the prompt rule yet (v24 names "research suggests" only). The Checks info row shows them. Widen the rule in a later generate version if the real book still has them.
- Test flake: the `write/t-chapter` "done" check fails about 2 in 5 runs, on main too (fix batch 3, STOP 4; the rename saw it in 2 of 3 runs on main).

## Rename to NicheInk · ✅ done (Oct 29)
- [x] Plan, owner answers: `docs/reviews/2026-10-29-rename-nicheink-plan.md` (14b)
- [x] Design 40, the wordmark "Niche" navy + "Ink" blue; 40b: a 2 px gap, the size stays 19 px (the 260 px sidebar at 200% text decides)
- [x] Every user-facing name, PUZZLE TOOLS, the landing text, `robots.txt`; `KDP referance/` and `Inspriations/` no longer tracked
- [x] generate v25: CORS allows https://nicheink.com and www (STOP 3: `docs/reviews/rename-stop3/`)
- [x] DNS, GitHub Pages custom domain and HTTPS; Supabase Site URL https://nicheink.com; Google sign-in works on nicheink.com
- [x] Live check on nicheink.com, steps 1 to 5 and 8 (`docs/reviews/rename-live/`)
- Pending:
  - the Google OAuth consent-screen app name (NicheInk);
  - drop the github.io origin (generate and stock CORS, Supabase redirect URLs, Google origins) in generate v29 (v27 and v28 kept it), no earlier than Nov 12, 2026 (14 days after Oct 29), and only if the Edge logs show no github.io calls for 7 days.

## E14 · 07 Quality Control · ✅ done (Nov 6)
- [x] Migration 0028 live Nov 5
- [x] generate v26 live Nov 6 (promise_check)
- [x] Live check passed (E14.7, $0.089 on the test account): `docs/reviews/2026-11-06-e14-7-live.md`
- Plan: `docs/reviews/2026-11-05-e14-qc-plan.md`
- Open items:
  - the `write/t-chapter` "done" flake (see the watch list): a small separate task;
  - the server "AI failed, not counted" path: only mock and server tests cover it, not a live run;
  - the estimate: input about 12% low, output about 60% high. Watch it on the real book.

## E13.2 · 08 Format · ✅ done (Nov 10)
- [x] Migration 0027 live since Nov 3; no generate change
- [x] 08 Format screen (designs 41 to 43, 50, 51b) with the Print PDF and the Export files panel; owner design changes D2 and D3 (plan F13)
- [x] Owner's real book: Classic, 6 × 9 in, 54 pages, spine 0.122 in; KDP Print Previewer passed the interior (`docs/reviews/e13-2-live/results.md`)
- Plan: `docs/reviews/2026-11-08-e13-2-plan.md`; report: `docs/reviews/2026-11-09-e13-2-stop5.md`
- Open items:
  - the cold first visit can be slow on jsdelivr (55 to 142 s seen); self-hosting the engine was measured as the fallback (median 4.8 s vs 9.9 s, STOP 4);
  - private windows download the engine again on every visit;
  - EPUB and the Kindle preview: done in E13.3 (0034, Nov 25);
  - Notes and references: references done in E19 (0040, Dec 6); inline notes stay parked.

## E16 · 09 Cover · ✅ done (Nov 18; merged to main 773f746, live on nicheink.com)
- [x] Migrations 0029 (Nov 11), 0030 (Nov 15) and 0031 (Nov 16, "stock") live; generate v28 (`cover_blurb` v2) live; Edge Function `stock` v1 live (Nov 16)
- [x] 09 Cover editor (designs 58 to 74b): text, effects, shapes and icons, layers, uploads and PDF pages, crop and picture tools, Pixabay and Unsplash, ready layouts, My layouts, series colors, Book data, the AI back blurb, KDP checks, Preview final, size changes, offline, narrow windows, export (print wrap PDF, PNG, Kindle JPG) with one insert of its records
- [x] E13.2b trims 8 × 10 and 8.5 × 11 (01 Brief, 08 Format)
- [x] E16.1 (owner, Nov 18; designs 75 to 77b): the KDP template on top with lines only, Pixabay searches the topic on open and loads more on scroll, snap with a lit guide and a magnet (trim and bleed edges too), Replace takes the new picture's name, no "marked completed" note on any step
- [x] Live check on the test account (Part 11 A, E16.1 E3) and the owner's real book (B): the KDP Print Previewer passed the 120-page spine sheet and the real book's cover (6 × 9, 50 pages); every live row is the test user's (Claude chat's row checks)
- Plan: `docs/reviews/2026-11-13-e16-plan.md`; reports: `docs/reviews/2026-11-13-e16-stop0.md` to `2026-11-16-e16-stop10.md`, `2026-11-18-e16-stop11.md`, `2026-11-18-e16-1.md`; numbers `docs/reviews/e16-live/results.md`
- Open items:
  - [x] **E16.2 live Nov 20 (0032, stock v2, main c0a0ce0):** the Pixabay pick retry with a countdown, the atomic stock limits (0032 `stock_reserve`, `stock_release`), My layouts up to 5 per book with date and time. Plan and reports `docs/reviews/2026-11-20-e16-2-plan.md`, `-stop0.md` to `-stop4.md`. Live: 7 Pixabay requests (1 over the cap of 6); the busy pick's 3 downloads were 429 "retry-after 0" from Cloudflare
  - [x] **E16.3 live Nov 23 (main 3842994, stock v3, 0033):** Retry-After under 2 s = no header (the busy line says 20 s); the Pixabay preview shows webformatURL (no 1280 px load); B2 cleanup in 0033 (`0033_stock_cleanup.sql`, 20261123172100: no direct insert on `stock_calls`, `stock_usage()` gone). Plan and reports `docs/reviews/2026-11-20-e16-3-plan.md`, `-stop1.md` to `-stop4.md`. Live: 5 Pixabay requests; the pick after the preview still got 3 download 429s from Cloudflare with no 1280 px load, so H1 is ruled out
  - **E16.4 (research, later, on the owner's word):** the Pixabay 429 is most likely Cloudflare on Supabase's shared egress IP (H2)
  - Unsplash production approval (until then it searches only on Search, N10; 45 calls an hour for the whole app);
  - Pixabay full API access (pictures are 1,280 px on the long side without it);
  - iPad memory for large covers (N6);
  - Safari: the window focus note (STOP 10);
  - the cold first open of 09 on the CDN (184 s seen in A3; a reload 4.8 s), as 08;
  - a "Type my own" choice in the blurb dialog (owner: a later idea; typing on the cover works today);
  - phone layout: after v2 (the editor needs 900 px).

## E13.3 · 08 EPUB and Kindle preview · ✅ done (Nov 25; merged to main 2a92ba8, live on nicheink.com)
- [x] Migration 0034 live since Nov 24
- [x] EPUB export in 08 with its 3 checks before download, the Kindle preview, the Books mark and the E11 row
- [x] Live check on the test account (A) and the owner's book as a KDP eBook draft (B): the online Kindle Previewer converted it, 544 locations, 0 quality issues
- Plan: `docs/reviews/2026-11-23-e13-3-plan.md`; reports: `docs/reviews/2026-11-23-e13-3-stop1.md` to `2026-11-24-e13-3-stop4.md` and the security review `2026-11-25-e13-3-security.md`; numbers `docs/reviews/e13-3-live/results.md`

## E17 · 06 Book parts + Also by · ✅ done (Nov 28; merged to main 182e403, live on nicheink.com)
- [x] Migration 0035 (book parts) live since Nov 28; generate v29 (`part_improve`) live
- [x] 06 Book parts (designs 78 to 84): front and back matter with their own editor, versions and Improve, About the author and Also by in 06, the 06 shell (panel toggle, compact head, Export from 08); book parts in Print PDF, EPUB, Word and Markdown, in the 08 rows and Ready box, and as 07 items
- [x] Live check on the test account: all steps pass, EPUBCheck 0 errors, 0 warnings; security review 0 high, 0 medium, 4 low
- Plan / reports: plan `docs/reviews/2026-11-25-e17-plan.md`; reports `docs/reviews/2026-11-27-e17-stop3.md` to `2026-11-28-e17-stop8.md`, the live check `2026-11-28-e17-live.md` and the security review `2026-11-28-e17-security.md`

## E17.1 · 08 scroll bug + 06 text column 760 px · ✅ done (Nov 30; merged to main 3b60e27, live on nicheink.com)
- [x] 08 Format no longer scrolls and leaves an empty band (the hidden "Open in 06" labels are held by their column)
- [x] 06 Write text column 760 px (was 680)
- [x] Checked in the browser at 1287 × 728 and 1440 × 900 (before and after shots); no migration
- Plan / reports: `docs/reviews/2026-11-29-e17-1-stop1.md`; shots `docs/reviews/e17-1/`

## E18 · AI drafts for book parts · ✅ done (Dec 1; merged to main 70224a9, live on nicheink.com)
- [x] Migration 0036 (part drafts) live since Dec 1; generate `part_draft` live (v31)
- [x] 06 AI draft button for Preface, Dedication and Acknowledgments (designs 85 to 88): draft cards and states, [ ] blanks in 06, 07 and 08, the AI DRAFT tag, drop rules for new facts
- [x] Live check on the test account: Part 5a stopped early (drop rules too strict), Part 6 fixed them, Part 5b re-run all 6 steps pass; security review 0 high, 0 medium, 3 low
- Plan / reports: plan `docs/reviews/2026-11-30-e18-plan.md`; reports `docs/reviews/2026-12-01-e18-stop4.md`, `2026-12-01-e18-part6.md`, the live check `2026-12-01-e18-live.md` and the security review `2026-12-01-e18-security.md`

## E18.1 · Security lows L2 + L3, blank limits, Kindle words · ✅ done (Dec 1; merged to main 2fdc9ca, live on nicheink.com)
- [x] Migration 0037 live since Dec 1: applying a draft deletes its row only after a check (L3); generate platform version 34 live
- [x] Drop rules read inside the [ ] blanks (L2), blank limits per part (Preface 3, Dedication 0, Acknowledgments 8), the 08 Kindle Ready box says "They stay in the Kindle file as they are.", "1 word" (not "1 words")
- [x] Live check on the test account: all steps pass, 2 AI calls, no drop; security review 0 high, 0 medium, 3 low
- Plan / reports: plan `docs/reviews/2026-12-01-e18-1-plan.md`; reports `docs/reviews/2026-12-01-e18-1-stop3.md`, the live check `2026-12-01-e18-1-live.md` and the security review `2026-12-01-e18-1-security.md`

## E18.2 · Drop the old 0027 About / Also by fields · ✅ done (Dec 1; front end merged to main 892a029, docs main ca9dc92, live on nicheink.com)
- [x] The app no longer reads the old 08 About and Also by fields (E17 moved them to 06 book parts)
- [x] Migration 0038 applied Dec 1: drops the old `also_by` column and the 2 old `parts` keys (L0 backup taken before)
- [x] Live check on the test account: L0 and L1 all steps pass, 0 AI calls; security review 0 high, 0 medium, 3 low
- Plan / reports: plan `docs/reviews/2026-12-01-e18-2-plan.md`; reports `docs/reviews/2026-12-01-e18-2-stop1.md`, `2026-12-01-e18-2-stop2.md`, the security review `2026-12-01-e18-2-security.md` and the live check `2026-12-01-e18-2-live.md`; backup and read-back `docs/reviews/e18-2-live/`

## E18.3 · Part-draft feature check · ✅ done (Dec 2; merged to main 641fb11, live on nicheink.com)
- [x] AI drafts for the Preface, Dedication and Acknowledgments no longer name a book feature (photos, diagrams, worksheets, a website...) that the author's own texts never name; generate platform version 35 live
- [x] Dedication and Acknowledgments drop message: "The draft added a name, a number or something not in your Brief, so we didn't show it."; no migration
- [x] Live check on the test account: 3 AI calls, all kept correctly; security review 0 high, 0 medium, 3 low
- Plan / reports: plan `docs/reviews/2026-12-02-e18-3-plan.md`; reports the security review `docs/reviews/2026-12-02-e18-3-security.md` and the live check `2026-12-02-e18-3-live.md`; shots `docs/reviews/e18-3-stop2/` and `docs/reviews/e18-3-live/`

## E18.4 · Builders' old About / Also by path removed · ✅ done (Dec 2; merged to main 27a5859, live on nicheink.com)
- [x] The Print PDF, EPUB and font check builders read About and Also by only from the book parts; the old pre-0035 path is gone
- [x] New print fingerprint 6c329ff7 (measured on the old code first), parts fingerprint unchanged; no migration, no deploy
- [x] Live check on the test account: main and branch gave byte-equal files; security review 0 high, 0 medium, 3 low
- Plan / reports: plan `docs/reviews/2026-12-02-e18-4-plan.md`; reports the live check `docs/reviews/2026-12-02-e18-4-live.md` and the security review `2026-12-02-e18-4-security.md`; shots `docs/reviews/e18-4-live/`

## N2 · Part drafts stop inventing facts about the author · ✅ done (Dec 2; merged to main e25b3d1, live on nicheink.com)
- [x] Measured first: 8 of 8 Acknowledgments drafts made up helpers (early readers, family, people who shared their stories)
- [x] New prompt rules: drafts never state what the author did or who helped them; Acknowledgments keep who and what as blanks; generate platform version 36 live; no migration
- [x] Re-measured on the test account: made-up helpers 30 -> 0; Preface and Dedication still clean; security review 0 high, 0 medium, 3 low
- Plan / reports: measure `docs/reviews/2026-12-02-n2-measure.md`; plan `2026-12-02-n2-b-plan.md`; re-measure `2026-12-02-n2-b-measure.md`; security review `2026-12-02-n2-b-security.md`

## N3 · Wrong-form part drafts show true words and log their cause · ✅ done (Dec 2; merged to main 7bad59d, live on nicheink.com)
- [x] A part-draft reply in the wrong form now returns `ai_bad_shape`, not `ai_unavailable`, so the 06 card no longer says "The AI service did not respond."; still failed and not counted; no migration
- [x] The function log names the cause (9 shape cases, fixed words and counts only, never draft text); generate platform version 37 live
- [x] Live check on the test account: a real wrong-form reply (a Dedication idea over 25 words) showed the new card and logged its cause; security review 0 high, 0 medium, 3 low
- Plan / reports: plan `docs/reviews/2026-12-02-n3-plan.md`; reports the live check `2026-12-02-n3-live.md` and the security review `2026-12-02-n3-security.md`; shots `docs/reviews/n3-stop2/`

## PACKAGE review gate · 08 Format + 09 Cover + 3 exports + stock · ✅ done (Dec 2 to Dec 5; merged to main 91a667f, live on nicheink.com)
- [x] G1 review (main 1f5d3a2): code review of 08 Format, 09 Cover, the Print PDF, EPUB and cover exports, and `stock`; findings K1 to K32
- [x] G2 clean-up (main 5969dba): no behavior change; baseline and proof tools for G3
- [x] G3 fixes (main 91a667f): K18 (a Word file Word calls corrupt), K8 (a cover that keeps old book words) with migration 0039 `cover_key_words` (applied Dec 5), K19, K7 measured, K11, K23, K21, K26, K3, K5, K32, and K35 + K36 found in the live check
- [x] generate platform version 38 and stock platform version 5 live; live check on the test account passed; security review 0 high, 0 medium, 3 low
- [x] G4 owner walk-through: all OK; G5 empty (the N1 template text was cancelled); G6 records
- Plan / reports: report `docs/reviews/package-gate-g3.md`; G1 `docs/reviews/package-gate-g1.md`, G2 `package-gate-g2.md`; plans `2026-12-02-package-gate-g1-plan.md`, `2026-12-03-package-gate-g2-plan.md`, `2026-12-03-package-gate-g3-plan.md`; security review `2026-12-04-package-g3-security.md`; live check `docs/reviews/package-gate-g3/live.md`

## E19 · References · ✅ done (Dec 6; merged to main 024e595, live on nicheink.com)
- [x] A References page at the back, built by code from the book's 02 Research sources (A to Z, a duplicate (same text after spacing is cleaned) prints once); off by default for every book
- [x] 08 References row with "Open in 02" (design 89); the page in the Print PDF, Kindle (EPUB), Word and Markdown files (design 90); 07 item (design 91)
- [x] Migration 0040 `references` part (applied Dec 5); no AI, no Edge Function deploy (generate 38 and stock 5 unchanged)
- [x] Live check on the test account passed; security review 0 high, 0 medium, 3 low; L2 (hostile References tests) and L3 (builders strip C0/C1) fixed
- Plan / reports: plan `docs/reviews/2026-12-05-e19-plan.md`; find-out `2026-12-05-notes-refs-findout.md`; live check `2026-12-05-e19-live.md`; security review `2026-12-06-e19-security.md`; readback `docs/reviews/e19/0040-readback.sql`

## E20 · 09 AI cover suggestion (idea B) · ✅ done (Dec 7; main 3769996; generate platform 41; no migration)
- [x] Picks a layout, palette, title font and title break from ready parts; picture idea for Pixabay on photo layouts. Does not draw new art.

## E21 · 09 Split cover · ✅ done (Dec 8; main 3756f08, live on nicheink.com; browser only, no migration, no deploy)
- [x] A 7th 09 tool reads a finished 1-page cover PDF in the browser and makes each part its own layer (text, pictures, free shapes). No AI. Live check passed; security review 0 high, 0 medium, 3 low (level 3 stays parked, i30).

## E21.1 · Split cover accepts any size · ✅ done (Dec 9; main 0e4033b, live on nicheink.com; browser only, no migration, no deploy)
- [x] A cover PDF of another size is no longer refused: it is fitted to the book as a front or a full wrap, with an amber note. Live check passed.

## E21.2 · Split cover text lines and the layer cap · ✅ done (Dec 9; main 07cc266, live on nicheink.com; browser only, no migration, no deploy)
- [x] Words on one line join into one text layer; space-only and fully hidden parts are dropped. A safety net joins small parts into 1 picture, so no cover is refused for the 200-layer cap. Live check passed.

## PRODUCE review gate 2 · 06 Write + 07 Quality Control · ✅ done (Dec 10 to Dec 14; merged to main 8e06ed5, live on nicheink.com)
- [x] G1 review (main 0364ca9): code review of 06 Write and 07 Quality Control; 17 findings, all low
- [x] G2 clean-up (main be4ad72): no behavior change; found I2 (a blank soft-mask picture in Split cover) for G3
- [x] G3 fixes (main b3ca1fe): the 13 findings the owner chose, I2, and the 2 Split cover words items; design 94 (07 sources card); migration 0041 `g3_draft_keep_qc_pen` (applied Dec 13)
- [x] generate platform version 42 live; live check on the test account passed; security review 0 high, 0 medium, 2 low
- [x] G4 owner walk-through: 4 notes; 3 built in G5, the type filters moved to v4
- [x] G5 owner notes (main 8e06ed5): the steps rail on every step (design 95), the imported number in Topic Lab, the exported cover on bigger Books cards (design 96); front end only, no migration, no deploy; no live check on the test account; after the merge Claude chat compared the 21 changed files on nicheink.com with 8e06ed5: all byte-identical
- [x] G6 records
- Plan / reports: reports `docs/reviews/produce-gate-2-g1.md`, `produce-gate-2-g2.md`, `produce-gate-2-g3.md`, `produce-gate-2-g5.md`; plans `2026-12-10-produce-gate-2-g1-plan.md`, `2026-12-10-produce-gate-2-g2-plan.md`, `2026-12-11-produce-gate-2-g3-plan.md`; security review `produce-gate-2-g3-security.md`; live check `docs/reviews/produce-gate-2-g3/live.md`

## v3 RELEASE · stage 1 · 10 Metadata · ✅ done (Dec 16; main 4532dd9)
- [x] 10 Metadata screen (designs 97 and 97b): KDP book details, description editor with kept versions, 7 keywords, 3 categories, AI answers, print details and the Ready list
- [x] Finish and the title lock (04, 01, Books and Pen Names), unlock, and Needs review
- [x] 4 AI helpers: Draft and Shorten the description, suggest keywords, search ideas for categories
- [x] Migration 0042 `book_metadata` live; generate platform version 44 live
- [x] Live check on the test account passed; security review 0 high, 0 medium, 2 low (plus 3 accepted lows from the Part 1 check of 0042)
- Plan / reports: plan `docs/reviews/2026-12-15-v3-stage1-plan.md`; find-out `2026-12-15-v3-release-findout.md`; sweep `2026-12-15-v3-stage1-sweep.md`; security review `2026-12-15-v3-stage1-security.md`; live check `2026-12-16-v3-stage1-live.md`

## v3 RELEASE · stage 2 · 11 Publish · ✅ done (Dec 17; main a089642, live on nicheink.com; no migration, no deploy)
- [x] Upload kit (designs 98, 98b and 98c): every field in KDP's order with Copy
- [x] Files card and one zip: Print PDF, cover PDF, EPUB, Kindle JPG and the Metadata sheet, rebuilt from the current exports; it writes nothing
- [x] Finish book (`complete_book`, as 06) and the finished book
- [x] Price, release date and publication date stay with the author on KDP ("Pick on KDP")
- [x] Live check on the test account passed (Mark as OK skipped: no test book has a web-link note); security review 0 high, 0 medium; full proof 7,411 browser checks, 0 fails
- ASIN + Published mark: cancelled by the owner (Dec 16, "the user hates the unwanted steps")
- Plan / reports: plan `docs/reviews/2026-12-16-v3-stage2-plan.md`; sweep `2026-12-17-v3-stage2-sweep.md`; security review `2026-12-17-v3-stage2-security.md`; live check `2026-12-17-v3-stage2-live.md`

## v3 RELEASE · stage 3 · A+ Content · ✅ done (Dec 22; main e112d62, live on nicheink.com)
- [x] A+ Content page in 11 (designs 99 to 99f): KDP's 17 modules listed, 7 of them made here, up to 5 on a page
- [x] Five story pictures made from the book, the picture editor and own pictures
- [x] Draft A+ words: one AI call for the short lines, the alt texts and the picture prompts
- [x] KDP's A+ rules card with Mark as OK, Earlier versions, and the Download zip
- [x] Migrations 0043 `book_aplus` and 0044 `aplus_fixes` live; generate platform version 49 live
- [x] Live check on the test account passed (on generate 48; its two findings are fixed in e112d62); security review 0 high, 1 medium (fixed); full proof 8,293 browser checks, 0 fails
- Later (after stage 3): the list is in `docs/reviews/2026-12-17-v3-stage3-plan.md`, section "Later (after stage 3)"
- Plan / reports: plan `docs/reviews/2026-12-17-v3-stage3-plan.md`; sweep `2026-12-22-v3-stage3-sweep.md`; security review `2026-12-22-v3-stage3-security.md`; live check `2026-12-22-v3-stage3-live.md`

## v4 · Create image in 06 · stage 1 (Diagram + Infographic) · ✅ done (Dec 26; main 7314b69, live on nicheink.com)
- [x] The Create image panel and the result card in 06 (designs 100 to 100d, and card S14 on 101)
- [x] 8 diagrams and 3 infographics, drawn by NicheInk
- [x] Suggest from my text (one AI call) or Start empty
- [x] Edit, Remove, Undo and copy of a figure in the editor
- [x] The figure rows in 07, and the AI answer in 10 counts the figures whose words AI suggested
- [x] Figures in the Print PDF, EPUB, Kindle preview, Word file and Markdown
- [x] Migration 0045 `figures` live; generate platform version 53 live
- [x] Live check on the test account passed (on generate 52; its two findings are fixed in c638b61, and 3 more Venn calls on generate 53 were right); security review 0 high, 1 medium (fixed), 2 low (for later)
- [x] Full proof 9,195 browser checks, no real failure (before the Safari fix of Part 9b; every suite that loads 06 ran again after it); real Safari 218 of 225 passed, 0 failed, 7 not run (they need an input method)
- Later (after stage 1), in this order; the rest is in the plan, in its "Later list" lines:
  1. Improve on a whole paragraph also takes the next line (**done Dec 26**)
  2. The two low security points (L2, L1): moved to the launch list (owner, Dec 26)
  3. The bookmark ids of the Word file (**done Dec 26**)
  4. The figure number on the Create image card when the selection goes over a figure into the heading below (**done Dec 26**)
- Stage 2 (Line drawing, Photo style and Your own style, with an outside image service): designs approved (101 to 103), not started. It begins with a provider find-out, on the owner's word.
- Plan / reports: plan `docs/reviews/2026-12-23-v4-create-image-plan.md`; security review `2026-12-25-v4-create-image-security.md`; live check `2026-12-26-v4-create-image-live.md`

## Next
v2 building, v3 RELEASE (stages 1 to 3) and v4 Create image stage 1 are done. Live: migrations up to 0045, generate platform version 53 and stock platform version 6 (Dec 26).
- E22 09 AI cover images: cancelled by the owner (Dec 8).
- Next: the owner's pick.

## v2 · KDP-ready files
Scope: owner decisions, v2 step A (Oct 31).

**v2a · publish path**
1. 08 Format + Print PDF + EPUB (4 styles, book parts on/off, paper type). Print PDF ✅ done Nov 10 (E13.2); EPUB ✅ done Nov 25 (E13.3)
2. 09 Cover (4 templates + upload + blurb; print wrap PDF + Kindle JPG) ✅ done Nov 18 (E16, E16.1)
3. Owner publishes the real book "Micro Study Habits for Busy Adult Learners"

**v2b · complete**
4. 06 Book parts (front and back matter) + Also by ✅ done Nov 28 (E17); AI drafts Dec 1 (E18)
5. 07 Quality Control ✅ done Nov 6 (E14)
6. AI cover images: cancelled by the owner Dec 8 (E22)
7. PACKAGE review gate ✅ done Dec 5

Tidy-up: Topic Lab note (fix batch 2 item 3) ✅ done Dec 14 (PRODUCE gate 2 G5, main 8e06ed5): the imported number shows next to a manual count; no "Why" note.

Design: two design batches on a new canvas. Batch 1 is 08 + 09. Batch 2 is the rest.
No code before its design is approved.

Parked idea, not v2: book assistant chat (E10.5).

## v3 · Publish and open to users
**v3 RELEASE** ✅ done Dec 22 (10 Metadata, 11 Publish, A+ Content)
1. Stage 1: 10 Metadata ✅ done Dec 16 (main 4532dd9)
2. Stage 2: 11 Publish ✅ done Dec 17 (main a089642); ASIN + Published mark cancelled by the owner Dec 16
3. Stage 3: A+ Content ✅ done Dec 22 (main e112d62)

**Rest of v3:** new landing page · usage plans and billing · name and trademark check ·
Google Drive export · browser extension.

**After v2 (owner):**
- Landing page redesign. The owner redesigns the landing page once v2 is done. The NicheInk rename
  changed only its wordmark, chip, lead, description, title and footer (design 40).
- Responsive on all devices: every page works on phones, tablets and desktops, with a mobile layout.
- App dark mode.

**Launch list (owner, Nov 28; before sign-ups open, together with the landing page).** The full list is in the project brief. From the Create image security review (`docs/reviews/2026-12-25-v4-create-image-security.md`):
- L2: the code of a figure can come back as text in the EPUB, Word or Markdown file when a hand-made text breaks it.
- L1: 06 opens a section with hundreds of figures in one long hang. Only a text saved through the API has so many.

From the landing and login pages (designs 104 and 105, Dec 27):
- Supabase, Redirect URLs: add `https://nicheink.com/login.html`.
- The Terms and Privacy pages. The links in the design go nowhere yet.
- Our own mail server (SMTP) in Supabase.
- "Keep me logged in" must work. Today the tick changes nothing.
- A Resend link on Log in for an email that is not confirmed.
- The "no emails" tick on Sign up is saved.
- A busy look on the login buttons while a call runs.
- `css/auth.css` is unused: remove it.
- Google recommends "Sign in with Google" or "Continue with Google"; our button says "Log in with Google".

## v4 · Business
Research Vault · Templates · Assets · Launch tracker · Analytics (royalty report upload) ·
low-content generators return under Puzzle Tools.
- Type filters on Books (Non-fiction, Fiction, Sudoku, Word search, Coloring, Journals) on the
  All / In progress / Completed row, once a second book type exists (owner G4 note, Dec 14).
