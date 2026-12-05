// NicheInk · E17 book parts: shared test fixture (TEST text only, never a real book).
// The shape of book_parts_files() (0035): the parts in the file with their Final text.
// Every part kind and every typed Also by title carries the hostile characters
// (plan C4): # $ @ * _ & < > " '
// Used by tests/format-typst.test.js, tests/format-epub.test.js, tests/export-build.test.js,
// tools/print-fingerprint.mjs (second fingerprint), tools/e17-samples.mjs and
// tests/browser/format/t-parts.mjs. E19: references, refsPart() and withRefs() (tests/*, tools/print-fingerprint.mjs
// third fingerprint, tools/e19-samples.mjs, tests/browser/format/t-refs.mjs).
(function (root) {
  const HOSTILE = `# $ @ * _ & < > " '`;
  const text = (name) => `${name} text. Hostile: ${HOSTILE} and <b>not bold</b> & "quotes" 'single' 5" tall.`;
  const parts = [
    { kind: 'dedication', version_id: 'pv-ded', content: `For my mother.\n${text('Dedication')}` },
    { kind: 'epigraph', version_id: 'pv-epi', content: `*Small steps add up.*\n\n${text('Epigraph')}` },
    { kind: 'foreword', version_id: 'pv-fwd', content: `${text('Foreword')}\n\nA second paragraph with **bold** and *italic*.\n\n## A heading inside\n\n- one\n- two` },
    { kind: 'preface', version_id: 'pv-pre', content: `${text('Preface')} [Verify: no source]\n\nWhy I wrote this book.` },
    { kind: 'acknowledgments', version_id: 'pv-ack', content: `${text('Acknowledgments')}\n\nThank you, readers.` },
    { kind: 'about_author', version_id: 'pv-abo', content: `${text('About')}\nShe lives by the sea.\n\nTwo cats.` },
    { kind: 'review_request', version_id: null, content: null },
    { kind: 'also_by', version_id: null, content: null, entries: [
      { title: `Typed ${HOSTILE}`, subtitle: `Subtitle ${HOSTILE}` },
      { title: 'Chair Yoga for Seniors', subtitle: null },
      { title: `1. Looks like a list`, subtitle: '' }] }
  ];
  // E19 References (0040 book_parts_files: entries = reference_list, already cleaned on the server, F1).
  // The sample list of design 90, in the server's order (lower(citation collate "C"), then citation).
  // Not in parts or all(): the two print fingerprints keep their inputs. withRefs() = all() + References.
  const references = [
    'Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., and Rohrer, D. (2006). Distributed practice in verbal recall tasks. Psychological Bulletin, 132(3), 354-380.',
    'Clear, J. (2018). Atomic Habits. New York: Avery.',
    "Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., and Willingham, D. T. (2013). Improving students' learning with effective learning techniques. Psychological Science in the Public Interest, 14(1), 4-58.",
    'Ebbinghaus, H. (1885). Memory: A Contribution to Experimental Psychology.',
    'Lally, P., van Jaarsveld, C. H. M., Potts, H. W. W., and Wardle, J. (2010). How are habits formed. European Journal of Social Psychology, 40(6), 998-1009.',
    'The Learning Scientists. Six strategies for effective learning. https://www.learningscientists.org/downloadable-materials'
  ];
  const refsPart = (entries = references) => ({ kind: 'references', version_id: null, content: null, entries: [...entries] });
  root.kdpPartCases = { HOSTILE, parts, all: () => JSON.parse(JSON.stringify(parts)),
    references, refsPart, withRefs: (entries) => [...JSON.parse(JSON.stringify(parts)), refsPart(entries)] };
})(globalThis);
