// v3 stage 3, Part 4: prints the shared A+ page cases (tests/lib/aplus-cases.js) as JSON on stdout, for
// supabase/tests/sql/t0043_model.sql. The same list is checked by kdpAplus.model.pageOk in
// tests/aplus-model.test.js, so the browser's answer and 0043's aplus_modules_ok are one answer. Writes no file.
//   deno run --allow-read tools/aplus-page.mjs
import { cases } from "../tests/lib/aplus-cases.js";

console.log(JSON.stringify({ cases: cases() }));
