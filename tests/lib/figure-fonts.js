// The body fonts of the 4 book styles as js/figures/layout.js wants them: { regular, bold }, each with
// advance(codePoint) → em or null. From tests/fixtures/font-widths.json (tools/figure-widths.mjs makes it
// again), because Deno tests have no network.
const DATA = JSON.parse(Deno.readTextFileSync(new URL("../fixtures/font-widths.json", import.meta.url)));

const face = ({ em, blocks }) => ({
  advance(cp) {
    for (const [first, units] of blocks) if (cp >= first && cp < first + units.length) { const u = units[cp - first]; return u === null ? null : u / em; }
    return null;
  }
});
export const FONT_DATA = DATA;
export const STYLES = Object.keys(DATA);
export const FONTS = Object.fromEntries(STYLES.map((s) => [s, { regular: face(DATA[s].regular), bold: face(DATA[s].bold) }]));
