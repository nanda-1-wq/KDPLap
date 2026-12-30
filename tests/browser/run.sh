#!/bin/zsh
# Mocked browser checks (no sign-in, no real data). Needs the static server on
# port 5500 and playwright-cli. Every Supabase call is answered by the mock.
#   tests/browser/run.sh <suite> <test.js>
#   tests/browser/run.sh title t1.js
# Suites: brief (step 01), research (step 02), positioning (step 03),
# title (step 04), outline (step 05), write (step 06), delete (Delete book dialog),
# settings (E11 Settings and the sidebar name), export (E11 Export dialog),
# books (E11 Books badge and card menu), pen (E12 pen name voice field),
# topic (PRODUCE gate 2 G5 Topic detail: the imported number next to a manual count),
# qc (E14.3 07 Quality Control, the shell and the 07 marks), format (E13.2 08 Format),
# cover (E16 09 Cover editor, from Part 4; its fixture-*.js files go before its mock),
# metadata (v3 stage 1, 10 Metadata, and its lock seen from 04, 01 and Pen Names),
# publish (v3 stage 2, 11 Publish: t-shell, the frame; t-kit, the upload kit, Copy and the notes; t-rail, the open
# row in view; t-offline-ok, offline, Mark as OK and 200%; t-zip, the Files card and the zip; t-zip-stop, what ends a
# zip; t-zip-same, its files equal what 08 and 09 export; t-finish, the two Finish dialogs and complete_book;
# t-finish-done, the finished book; t-aplus-card, the A+ card's states; t-shots-p4, t-shots-p5, t-shots-p6 and t-shots-p7 are pictures;
# fixture-build.js, the book that builds),
# aplus (v3 stage 3, A+ Content; what each file checks is in tests/README.md. The page: t-page-first,
# -cards, -save, -versions, -remake, -remove, -narrow; t-nocover, a book with no cover. The picture editor: t-editor-open, -text, -bars, -layers, -panels,
# -save, -upload, -narrow. Own pictures: t-own-page, -list, -upload, -editor, -keys, -missing, -fail, -book. Draft A+ words,
# with a mocked AI answer: t-draft-run, -confirm, -notes, -save, -errors, -a11y. The other modules: t-mods-add, -kinds,
# -three, -tick, -900. The rules: t-rules, t-rules-mark, t-rules-go. The zip, read by fixture-zip.js: t-download,
# t-download-stop, t-download-net. The whole page: t-head-back, t-leave, t-leave-tabs, t-safe. t-shots-p5 to t-shots-p10
# and t-shots-p12b are pictures. t-templates-real.mjs runs with node, not here; it uses harness.js and engine.html).
# auth (the log in pages, design 105: t-login, t-signup, t-forgot, t-link; t-frame, a foreign page that frames them),
# landing (the landing page, design 104. When its pictures load: t-load, the hero book; t-load-fail, failed pictures,
# reduced motion, the hero out of view; t-load-app, the app pictures and the menu links. t-scroll, the wheel and the glide;
# t-glide and t-glide-size, a menu link lands when the fonts come late or the page changes its size).
# A suite's mock.js defines setup(page); each test file defines test(page).
set -euo pipefail
HERE=${0:A:h}
ROOT=${HERE:h:h}
SUITE=${1:?suite}; FILE=${2:?test file}
CACHE=$HERE/.cache; SHOTS=$HERE/shots/$SUITE
mkdir -p "$CACHE" "$SHOTS"

# The static server on 5500: tests/browser/serve.py (many connections at once).
# Started here if nothing listens; another server there is used, with a warning.
SERVER=$(lsof -nP -iTCP:5500 -sTCP:LISTEN -t 2>/dev/null | head -1 || true)
if [[ -z $SERVER ]]; then
  nohup python3 "$HERE/serve.py" >/dev/null 2>&1 &
  for _ in {1..50}; do curl -fs -o /dev/null http://127.0.0.1:5500/ && break; sleep 0.1; done
elif ! ps -o command= -p "$SERVER" | grep -q 'serve\.py'; then
  echo "run.sh: port 5500 is not tests/browser/serve.py; pages may lose scripts. Stop that server to use serve.py." >&2
fi

# supabase-js 2.49.4, checked against the SRI hash the app pages use (jsdelivr is slow in the test browser).
SB=$CACHE/supabase-2.49.4.js
if [[ ! -s $SB ]]; then
  curl -fsSL https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js -o "$SB"
fi
WANT=$(grep -A1 'supabase-js@2.49.4/dist/umd/supabase.js' "$ROOT/app/topic-lab.html" | grep -o 'sha384-[^"]*')
GOT="sha384-$(openssl dgst -sha384 -binary "$SB" | base64)"
[[ $GOT == "$WANT" ]] || { rm -f "$SB"; echo "run.sh: supabase-js hash mismatch"; exit 1; }

# docx 9.5.1 (the Export dialog's Word tool), checked against the SRI hash in js/export-dialog.js.
DX=$CACHE/docx-9.5.1.js
if [[ ! -s $DX ]]; then
  curl -fsSL https://cdn.jsdelivr.net/npm/docx@9.5.1/dist/index.iife.js -o "$DX"
fi
WANT=$(grep -o "DOCX_SRI = 'sha384-[^']*'" "$ROOT/js/export-dialog.js" | grep -o "sha384-[^']*")
GOT="sha384-$(openssl dgst -sha384 -binary "$DX" | base64)"
[[ $GOT == "$WANT" ]] || { rm -f "$DX"; echo "run.sh: docx hash mismatch"; exit 1; }

# E13.2: the format suite serves the print engine's pinned files from the cache (each checked against its sha384).
if [[ $SUITE == format || $SUITE == cover || $SUITE == publish || $SUITE == aplus ]]; then   # E16 Part 10: the cover export builds with the same engine; v3 stage 2 Part 6: the zip of 11 too; v3 stage 3 Part 5: the A+ page's fonts
  node "$HERE/format/cache-files.mjs" >/dev/null || { echo "run.sh: format engine cache failed"; exit 1; }
fi

# Old file versions some tests load to prove a fixed bug (from git, never edited).
[[ -s $CACHE/old-book-positioning.js ]] || git -C "$ROOT" show 32f9dfa:js/book-positioning.js > "$CACHE/old-book-positioning.js"
[[ -s $CACHE/old-book-brief.js ]] || git -C "$ROOT" show 32f9dfa:js/book-brief.js > "$CACHE/old-book-brief.js"

MOCK=""; [[ -f $HERE/$SUITE/mock.js ]] && MOCK=$(cat "$HERE/$SUITE/mock.js")
# A suite's mock may start with "// shared: <name>": tests/browser/shared/<name>.js goes first (E11 suites).
SHARED=$(print -r -- "$MOCK" | sed -n '1s#^// shared: \([a-z0-9-]*\)$#\1#p')
[[ -n $SHARED ]] && MOCK="$(cat "$HERE/shared/$SHARED.js")
$MOCK"
# E16: a suite's fixtures (fixture-*.js) go before its mock.
for F in $HERE/$SUITE/fixture-*.js(N); do MOCK="$(cat "$F")
$MOCK"; done
CODE="async page => { const CACHE = '$CACHE'; const SHOTS = '$SHOTS';
$MOCK
$(cat "$HERE/$SUITE/$FILE")
globalThis.__modes = {}; const perr = []; page.on('pageerror', (e) => perr.push(e.message));
// The test browser stays open between files. It keeps the steps sidebar as the last file left it (localStorage), and the flags
// of init scripts (sessionStorage: a blocked storage, a stub of 09), also when that file ended early. Every file starts with none.
if (!page.url().startsWith('http://127.0.0.1:5500/')) await page.goto('http://127.0.0.1:5500/robots.txt');
await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('nicheink.steps.panel'); });
if (typeof setup === 'function') await setup(page);
try { const out = await test(page); return out + (perr.length ? '\nPAGEERR ' + perr.join(' | ') : ''); }
catch (e) { return (globalThis.__log || []).join('\n') + '\nERR ' + e.message + ' @ ' + page.url() + (perr.length ? '\nPAGEERR ' + perr.join(' | ') : ''); } }"
playwright-cli list 2>/dev/null | grep -q "kdp-$SUITE" || playwright-cli -s="kdp-$SUITE" open --config="$HERE/playwright-cli.json" >/dev/null
playwright-cli -s="kdp-$SUITE" run-code "$CODE" 2>&1 | sed -n '/### Result/,/### Ran/p' | sed 's/\\n/\n/g'
