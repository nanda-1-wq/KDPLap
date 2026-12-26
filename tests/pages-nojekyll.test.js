// deno test --allow-read tests/pages-nojekyll.test.js   (from the repo root)
// Without .nojekyll, GitHub Pages runs Jekyll, reads "{{" in our docs as template code and stops the build (Dec 26, 2026).
import { assert } from "jsr:@std/assert@1";

const ROOT = new URL("../", import.meta.url);
const isFile = (p) => { try { return Deno.statSync(new URL(p, ROOT)).isFile; } catch { return false; } };

Deno.test(".nojekyll is in the repo root, so Pages serves the files as they are", () => {
  assert(isFile(".nojekyll"), ".nojekyll is missing: GitHub Pages would stop at \"{{\" in docs/ and the site would not be updated");
});
