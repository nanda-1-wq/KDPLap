# PRODUCE gate 2, G1: verifier report

Status: **STOP 3 (Dec 10).** Written in a new session by a verifier who did not write the report. Read only. Not
committed. Branch `claude/produce-gate-2-g1`, `git log -1 main` = `dc9087d`, only untracked review files at the start.
No app code, test, migration or design file changed. No AI call, no live account, no Supabase CLI, no subagent.

Scope (the owner's prompt): every row planned for G3 (K1, K2, K5, K6, K7, K8, K11, K12, K13, K14, K15, K16, K17)
plus 3 G2 spot-checks (K3, K9, K18). For each row, every cited file:line was opened, callers and tests were grepped,
and the verifier tried to prove the row wrong.

Suites: `deno test --allow-read tests/` = 2,477 pass, 0 fail (equal to the baseline). Scratch browser checks for K8
and K16 (text in §4). The K9 and K15 timings were not run again: the report's raw file
(`/private/tmp/claude-501/s/506295413978/scratchpad/k9/raw.txt`) was read and matches §3.1 of the report.

## 1. Verdicts

| ID | Verdict | Level | Note |
|---|---|---|---|
| K1 | CONFIRMED | low (agree) | Narrower than written: the trigger `books_pen_about_draft` (0035:577-597) moves a Final About to Draft when `pen_name_id` changes, and part status is in the key, so **that** case marks 07 out of date. The gap stays for a pen name renamed in Pen Names (same id), and for a switch while About is off or not Final. 08 checks the pen name's characters itself (`js/book-format.js:194-213`, the copyright line through `kdpFontCmap`), so no PDF goes out with a missing glyph and no warning. Low is right, not medium. |
| K2 | CONFIRMED (save) / REJECTED (restore) | low (agree) | `save_part_version` deletes any draft at :685 (same-text path) and :701. `restore_part_version` does **not**: it raises `unsaved_draft` first when the draft differs from the current text (0035:738-739), so its delete at :743 only removes a draft equal to the saved text. `supabase/tests/sql/t0035.sql:161` proves it ("restore waits for the typed text"). The section twin `0019:81` and `:101` is the same as the part save. Low matches E18.1, which rated the same class low. G3 fix: save only (parts :685, :701; sections 0019:81, :101). Restore needs no change. |
| K3 | REJECTED | (drop) | The row has the reader the wrong way round. 08 never reads `has_draft` (grep: no hit in `js/book-format.js`, `js/format-rules.js`, `js/format/*`). Its only part reader is **06**, `js/book-write.js:163` (`partWords`: `p.words \|\| (p.has_draft ? 1 : 0)`), a word-count fallback where a trimmed compare is right. When the part opens, `:390` sets `has_draft` from the real draft. The stated failure (08 shows no unsaved mark) cannot happen. Drop from G3 item 9. |
| K5 | CONFIRMED | low (agree) | `promiseKey` (:88-90) and the browser twin `js/qc-promise-key.js:27` have no section titles; the prompt (:151) and `promiseKnown` (:98) read them. 07's own `qc_inputs_key` has section titles, so 07 as a whole goes out of date; only the Promise row stays current. |
| K6 | CONFIRMED | low (agree) | The code is as stated (:185-189). The example does not happen: every stage calls with `output_config.format = { type: "json_schema" }` (`lib/stages.ts:768`), so the enum blocks `verdict: "partly"`. Only a blank or no-letter reason (:188-189) reaches the shape rule. Fix the scenario text. It stays a scope choice (owner Q4). |
| K7 | CONFIRMED | low (agree) | No `part.enabled` check in part_improve (`check` from :411). part_draft has it at **:495** (cited :494). Caveat for G3: 06 keeps an off part open while it has unsaved text (`js/book-write.js:289`), and `save_part_version` saves an off part. So a `part_off` refusal can hit a writer mid-edit in their own tab. The 06 error words need a plan with the fix. |
| K8 | CONFIRMED | low (agree) | Scratch check (§4 A): keyboard Restore from the Versions list leaves focus on **BODY**. Also true for Restore in the Compare dialog (§4 A, case B), which the row does not name. One correction: the next Tab goes to the side panel's Versions tab, not to the top of the page (Chromium keeps the focus start point). Lost focus is still the defect. |
| K9 | CONFIRMED | low (agree) | `bookRepeats` (`js/text-checks.js:387-397`) builds the keys of every other section on each refresh; the memo key holds the text (`js/write-checks.js:97-100`). Raw timings match. |
| K11 | CONFIRMED | low (agree) | `hidden()` :47, `full()` counts `entries()` :51, `payload` sends hidden ticks :57. The server keeps old ticks on purpose (0035:1056-1058). Hiding is tested (`tests/browser/write/t-e17-about-alsoby.js:252-256`); the cap against hidden ticks is not (T10 holds). |
| K12 | CONFIRMED (bold, italic) / REJECTED (`&`, `<`) | low (agree) | `markBlanks` (:69-77) splits on tags, so a blank with `<strong>` or `<em>` inside is never marked. `&` and `<` become `&amp;` and `&lt;` inside one text piece, and `kdpBlanks.RE` (`js/blank-rules.js:29`, `[^\[\]\n]{3,200}`) still matches, so those blanks **are** marked. The only miss is a blank near 200 characters, which the entities push past the cap. Fix the row and T9 to bold or italic. |
| K13 | CONFIRMED (fact) | low, owner question, not a defect | The list is built (`js/qc-rules.js:400-430`) and only its length is read (`js/book-qc.js:266`, chip at `:183`). Design 53 draws the card with its title and note only (`design/screens/53-step07-qc-results.html:146-147`), and `tests/browser/qc/t-run.js:77` checks only the label. So the code matches the approved design. Q1 stands as a design choice. |
| K14 | CONFIRMED | low (agree) | Shared keys at :172, :193, :627 (verify_mark), :666, :687, :688. `verdict()` counts open items one by one and marks by unique key (`js/qc-rules.js:719-724`). Q2 stands. |
| K15 | CONFIRMED | low (agree) | The first chunk is `context()` (the full model) plus `T.check` of every section, before `yield { group: 0 }` (:593). The run loop yields only between groups (`js/book-qc.js:557-562`, `tick` at :83). Note: the progress box shows only after 300 ms on purpose (`SHOW_AFTER`, `js/book-qc.js:42`), so "before the progress box paints" is part design. On a slower machine the block still delays it past 300 ms. |
| K16 | CONFIRMED | low (agree) | Scratch check (§4 B): Undo in the side card with the row's group **open** lands on the row's Mark as OK (`button {"ok":"0"}`); with the group **closed**, focus is on **BODY**. `:651` targets a button inside a `hidden` group body (`:281`), and `el.focus()` (`:450`) does nothing there. |
| K17 | CONFIRMED | low (agree) | Cap at 0028:550. Only a section delete removes rows (0028:472 `on delete cascade`). Keys with a version id (`not_final` :598, `under_target` :600, `needs_review` :607, `stopped_run` :610) leave an orphan row on every new version. The side card lists only matching rows (`js/book-qc.js:377`). |
| K18 | CONFIRMED | low (agree), G2 | Three copies: `js/outline-key.js:27-36`, `js/section-check-key.js:28-37`, `js/book-research.js:111-118`. `kdpSectionCheckKey.hash` is exported (`js/section-check-key.js:62`), and `js/qc-promise-key.js:26` already uses it. Caution for G2: `tests/outline-key.test.js:8` imports `js/outline-key.js` alone, so a lazy call needs that test to import `js/section-check-key.js` too (a test edit, so G2 should name it). |

Totals: 16 rows checked. 14 CONFIRMED (3 of them narrowed: K1, K6, K15), 2 split (K2, K12: one half CONFIRMED,
one half REJECTED), 1 REJECTED in full (K3). No level change up. One drop: K3. HIGH and MEDIUM stay 0.

## 2. Wrong cites

| Row | Report says | Is |
|---|---|---|
| K2 | `0035_book_parts.sql:703` (save delete) | `:701` (and `:685`, the same-text path) |
| K2 | `0035_book_parts.sql:741` (restore delete) | `:743`, and it runs only after the `unsaved_draft` guard at `:738-739` |
| K3 | `0035_book_parts.sql:990` | `:988` |
| K3 | "06 never reads `has_draft`; its only reader is 08" | 06 reads it (`js/book-write.js:163`, `:390`); 08 never does |
| K7 | `lib/stages.ts:494` | `:495` (`:410` is `read`, `check` starts at `:411`) |
| K9 | `js/write-checks.js:108-117` | That is `loadOthers`; the refresh is `:97-100` |
| K16 | `js/book-qc.js:446-449` | `:448-450` |
| K17 | `0028_quality_control.sql:487` | The comment text is `:488` (`:487` opens the statement): close enough |
| K6 | `docs/reviews/2026-12-02-n3-plan.md:8` | Says only "Q1 to Q5 are approved"; the Q2 scope is at `:58` and `:102` |

All other cites open on the right lines: K1 (0035:1780, qc-rules.js:555), K5 (:88-90, :98, :151), K6 (:185-189),
K8 (book-write.js:490-514, :1761), K11 (:47, :51, :57), K12 (:69-77), K13 (:386-389, :400-430, :266),
K14 (:172, :193, :666, :687-688), K15 (:587-593), K16 (:650-651, t-ok.js:52-56), K17 (0028:550,
book-qc.js:621-622, :377), K18 (outline-key.js:27-36, section-check-key.js:28, book-research.js:111, book.html:65,
:70, :78), 0019:101.

## 3. Changes to the split (§4 of the report)

- G3 item 2 (K2): save only, parts and sections. Restore stays as is.
- G3 item 8 (K12): bold and italic only.
- G3 item 9 (K3): drop.
- G3 item 4 (K7): plan the 06 words for a `part_off` refusal while an off part is still open with unsaved text.
- G3 item 6 (K8): include Restore from the Compare dialog.
- G2 item 1 (K18): name `tests/outline-key.test.js` as a needed test import.
- §5 test gaps: T9 bold and italic only; T5 holds (no SQL test that a part **save** keeps a newer typed draft).
- §6 G4 watch list: no change.

## 4. Scratch browser checks (K8, K16)

Mocked suites only (`tests/browser/write/mock.js`, `tests/browser/qc/mock.js`), no sign-in, no real data, the
static server on 5500 that was already running. Own playwright sessions `kdp-verify-write` and `kdp-verify-qc`,
closed after. Nothing in the repo was written; screenshots none.

Runner `/private/tmp/claude-501/s/914721111988/scratchpad/verify/vrun.sh` (the same code as `tests/browser/run.sh`,
without the cache downloads, with the test file taken from the scratchpad):

```zsh
#!/bin/zsh
set -euo pipefail
ROOT=/Users/adnan/Desktop/KDPLap; HERE=$ROOT/tests/browser
SUITE=$1; FILE=$2; CACHE=$HERE/.cache; SHOTS=/private/tmp/claude-501/s/914721111988/scratchpad/verify/shots
mkdir -p "$SHOTS"
lsof -nP -iTCP:5500 -sTCP:LISTEN -t >/dev/null 2>&1 || { echo "no server on 5500"; exit 1; }
MOCK=$(cat "$HERE/$SUITE/mock.js")
SHARED=$(print -r -- "$MOCK" | sed -n '1s#^// shared: \([a-z0-9-]*\)$#\1#p')
[[ -n $SHARED ]] && MOCK="$(cat "$HERE/shared/$SHARED.js")
$MOCK"
CODE="async page => { const CACHE = '$CACHE'; const SHOTS = '$SHOTS';
$MOCK
$(cat "$FILE")
globalThis.__modes = {}; const perr = []; page.on('pageerror', (e) => perr.push(e.message));
if (typeof setup === 'function') await setup(page);
try { const out = await test(page); return out + (perr.length ? '\nPAGEERR ' + perr.join(' | ') : ''); }
catch (e) { return (globalThis.__log || []).join('\n') + '\nERR ' + e.message + ' @ ' + page.url() + (perr.length ? '\nPAGEERR ' + perr.join(' | ') : ''); } }"
playwright-cli list 2>/dev/null | grep -q "kdp-verify-$SUITE" || playwright-cli -s="kdp-verify-$SUITE" open >/dev/null
playwright-cli -s="kdp-verify-$SUITE" run-code "$CODE" 2>&1 | sed -n '/### Result/,/### Ran/p' | sed 's/\\n/\n/g'
```

### A. K8 (`vrun.sh write …/k8.js`)

```js
// Verifier scratch check K8: where is the focus after a keyboard Restore in 06 Versions?
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store;
  const ver = (sid, n) => st.versions.find((v) => v.section_id === sid && v.version_no === n);
  const restores = () => st.writes.filter((w) => w.fn === 'restore_version');
  const where = () => page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return 'BODY';
    return `${a.tagName.toLowerCase()}${a.className ? '.' + String(a.className).trim().replace(/\s+/g, '.') : ''} ${JSON.stringify(Object.assign({}, a.dataset))} "${(a.getAttribute('aria-label') || a.innerText || '').trim().slice(0, 40)}"`;
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&section=${st.s42}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.wr-editor', { timeout: 10000 });
  await page.waitForSelector('.wr-ver', { timeout: 10000 });
  await page.waitForTimeout(400);
  // A. Restore from the Versions list, keyboard only.
  const n0 = restores().length;
  await page.focus(`[data-restore="${ver(st.s42, 1).id}"]`);
  log.push(`A before Enter: ${await where()}`);
  await page.keyboard.press('Enter');
  for (let i = 0; i < 40 && restores().length === n0; i++) await page.waitForTimeout(100);
  await page.waitForTimeout(1000);
  log.push(`A restore sent: ${restores().length === n0 + 1}`);
  log.push(`A after restore: ${await where()}`);
  await page.keyboard.press('Tab');
  log.push(`A after one Tab: ${await where()}`);
  // B. Restore from the Compare dialog, keyboard only.
  const n1 = restores().length;
  await page.focus(`[data-compare="${ver(st.s42, 2).id}"]`);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.wr-cmp[open]', { timeout: 5000 });
  await page.focus('[data-cmp-restore]');
  log.push(`B before Enter: ${await where()}`);
  await page.keyboard.press('Enter');
  for (let i = 0; i < 40 && restores().length === n1; i++) await page.waitForTimeout(100);
  await page.waitForTimeout(1000);
  log.push(`B restore sent: ${restores().length === n1 + 1}; dialog open: ${!!(await page.$('.wr-cmp[open]'))}`);
  log.push(`B after restore: ${await where()}`);
  return log.join('\n');
};
```

Output:
```
A before Enter: button.btn.btn-secondary.btn-sm {"restore":"70000040-0000-4000-8000-000000000000"} "Restore v1"
A restore sent: true
A after restore: BODY
A after one Tab: button.tab {"tab":"versions"} "Versions"
B before Enter: button.btn.btn-secondary.btn-sm {"cmpRestore":""} "Restore v2"
B restore sent: true; dialog open: false
B after restore: BODY
```

### B. K16 (`vrun.sh qc …/k16.js`)

```js
// Verifier scratch check K16: focus after Undo in the 07 side card, row's group open vs closed.
const test = async page => {
  const { log, ok } = QC.log();
  const st = globalThis.__store;
  const where = () => page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return 'BODY';
    const hid = !!a.closest('[hidden]');
    return `${a.tagName.toLowerCase()} ${JSON.stringify(Object.assign({}, a.dataset))}${hid ? ' (inside hidden)' : ''}`;
  });
  const markFirst = async () => {
    await page.click('#qc-g1 .qc-it:first-child [data-ok]');
    await page.waitForFunction(() => { const b = document.querySelector('[data-marked] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  };
  const undoAside = async () => {
    await page.focus('[data-marked] [data-undo]');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('[data-marked]'), null, { timeout: 3000 });
    await page.waitForTimeout(300);
  };
  await page.setViewportSize({ width: 1440, height: 1200 });
  st.sample();
  await QC.open7(page);
  await QC.run(page);
  // A. Control: group 1 open, Undo from the side card.
  await markFirst();
  log.push(`A group 1 expanded: ${await page.$eval('[data-group="1"]', (b) => b.getAttribute('aria-expanded'))}`);
  await undoAside();
  log.push(`A after Undo (group open): ${await where()}`);
  // B. Group 1 closed, Undo from the side card.
  await markFirst();
  await page.click('[data-group="1"]');
  await page.waitForTimeout(200);
  log.push(`B group 1 expanded: ${await page.$eval('[data-group="1"]', (b) => b.getAttribute('aria-expanded'))}`);
  await undoAside();
  log.push(`B after Undo (group closed): ${await where()}`);
  await page.keyboard.press('Tab');
  log.push(`B after one Tab: ${await where()}`);
  return log.join('\n');
};
```

Output:
```
A group 1 expanded: true
A after Undo (group open): button {"ok":"0"}
B group 1 expanded: false
B after Undo (group closed): BODY
B after one Tab: button {"run":""}
```
