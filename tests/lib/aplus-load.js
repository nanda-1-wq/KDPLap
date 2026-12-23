// Loads the A+ picture code (js/aplus/*) in the browser order, on top of the 09 cover files it uses,
// with the A+ rules (js/aplus-rules.js and what it needs) and the test books (v3 stage 3, Part 4).
import { K } from "./cover-load.js";
import "../../js/cover/icon-set.js";
import "../../js/cover/flatten.js";
import "../../js/shared/zip.js";
import "../../js/shared/png.js";
import "../../js/cover/image-prep.js";
import "../../js/cover/export.js";
import "../../js/title-checks.js";
import "../../js/sentences.js";
import "../../js/text-checks.js";
import "../../js/section-check-key.js";
import "../../js/metadata-rules.js";
import "../../js/aplus-rules.js";
import "../../js/aplus/model.js";
import "../../js/aplus/templates.js";
import "../../js/aplus/cover-part.js";
import "../../js/aplus/export.js";
import "../../js/aplus/own.js";
import "../../js/aplus/page-picture.js";
import "../../js/aplus/draft.js";
import "../../js/cover/names.js";
import "../../js/aplus/download.js";
import "../fixtures/aplus-books.js";

export { K };
export const A = globalThis.kdpAplus;
export const R = globalThis.kdpAplusRules;
export const BOOKS = globalThis.kdpAplusBooks;
