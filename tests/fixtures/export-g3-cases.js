// NicheInk: PACKAGE gate G3, the export fixture books (TEST text only, never a real book).
// Three export_json replies (the shape of export_json + book_parts_files, as tests/fixtures/epub-books.js
// data() and tests/fixtures/part-cases.js), each built to the Word (DOCX) and Markdown files:
//   control-chars  K18: U+0000, U+0001, U+000B, U+007F, U+0085, U+FFFE, U+FFFF and lone surrogates in the
//                  title, subtitle, pen name, chapter, section and Also by titles, the section and part
//                  texts; a tab (legal in XML) is kept.
//   quotes-links   K19: a quote with a list inside, a nested quote, safe and unsafe links, a link in bold,
//                  "&" in a link (and a '"', which SAFE_URL refuses).
//   md-titles      K21: titles holding * _ # [ ] . - ' " (book title, subtitle, pen name, chapter,
//                  section and Also by titles).
// Read by docs/reviews/package-gate-g3/hashes.mjs (section 4) and the G3 tests.
// Every character outside ASCII is written as a \u escape, so the file stays ASCII.
(function (root) {
  const NOW = '2026-11-23T10:00:00Z';
  const BOOK_ID = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
  // Also by is in the parts (E17), so the parts list is the full "all" set of the file.
  const PARTS = { title: true, copyright: true, contents: true, intro: true, conclusion: true, about: true };

  const v = (id, content) => ({ id: `v-${id}`, version_no: 1, content, partial: false, word_count: 1 });
  const sec = (id, title, content, position = 1) => ({ id, position, title, status: 'final', version: v(id, content) });
  const reply = (book, chapters, parts) => ({
    book: { id: BOOK_ID, trim: '6x9', bio: '', ...book },
    known: { brief: {}, research: { sources: [], competitors: [], insights: null } },
    now: NOW,
    chapters,
    book_parts: parts
  });
  const part = (kind, content) => ({ kind, version_id: `pv-${kind}`, content });

  // K18. BAD holds every character XML 1.0 refuses that the app can store, plus U+0085 (C1).
  const BAD = '\u0000\u0001\u000B\u007F\u0085\uFFFE\uFFFF';
  const LONE = '\uD800 and \uDC00';
  const controlChars = () => reply(
    { title: `Ctrl${BAD} Title ${LONE}`, subtitle: `Sub\u000Btitle\u0001 ${LONE}`, pen_name: `Pen\u007F Name\u0085` },
    [
      { id: 'k1', kind: 'chapter', position: 1, title: `Chapter\u0001 one\uFFFE`, sections: [
        sec('k11', `Section\u000B title\uFFFF`, [
          `Text with${BAD} bad characters.`,
          `A tab\tstays. A lone ${LONE} surrogate goes.`,
          `**Bold\u0001** and *italic\u000B* and a star \\* after U+0000 \u0000 here.`,
          `- item\u0085 one\n- item \uD800two`
        ].join('\n\n'), 1)] },
      { id: 'k2', kind: 'chapter', position: 2, title: `Plain\u007F chapter`, sections: [
        sec('k21', '', `Line one\u0001\nLine two\uFFFE`, 1)] }
    ],
    [
      part('dedication', `For you\u0001.`),
      part('foreword', `Foreword\u000B text ${LONE}.`),
      part('acknowledgments', `Thanks\u0085 all.`),
      { kind: 'also_by', version_id: null, content: null, entries: [{ title: `Other\u0001 book\uFFFF`, subtitle: null }, { title: `Lone ${LONE}`, subtitle: '' }] }
    ]);

  // K19. The quote and link shapes of the 08 grammar (js/shared/md-grammar.js QUOTE, LINK, SAFE_URL).
  const quotesLinks = () => reply(
    { title: 'Quotes and Links', subtitle: 'A test book', pen_name: 'Test Writer' },
    [
      { id: 'q1', kind: 'chapter', position: 1, title: 'Quotes', sections: [
        sec('q11', 'Shapes', [
          '> A plain quote.',
          '> A quote\n> - with a list\n> - inside\n>\n> > and a nested quote',
          '> **Bold** in a quote and a [link](https://example.com/q).',
          'Text after the quote.'
        ].join('\n\n'), 1)] },
      { id: 'q2', kind: 'chapter', position: 2, title: 'Links', sections: [
        sec('q21', 'Kinds', [
          'Safe: [web](https://example.com/a) and [mail](mailto:hello@example.com).',
          'Ampersand: [query](https://example.com/s?a=1&b=2#top). Quote: [quote](https://example.com/"x").',
          'Unsafe: [js](javascript:alert(1)), [file](file:///etc/passwd), [data](data:text/html,x).',
          '**[Bold link](https://example.com/b)** and *[italic link](https://example.com/i)*.'
        ].join('\n\n'), 1)] }
    ],
    [part('preface', '> A quote in the preface with a [link](https://example.com/p).')]);

  // K21. Titles that Markdown would read as marks when written as typed.
  const T = `*Fast* Meals #2 [v.1] - it's "new" _now_`;
  const mdTitles = () => reply(
    { title: T, subtitle: `Sub_title *with* [marks] and 1. dots - "quotes"`, pen_name: `J. O'Neil-Smith *Jr*` },
    [
      { id: 'm0', kind: 'intro', position: 1, title: `Intro #1 *start*`, sections: [sec('m01', '', 'Intro text.', 1)] },
      { id: 'm1', kind: 'chapter', position: 2, title: `#2 *Bold* [link](x) _under_`, sections: [
        sec('m11', `Section *title* [a] #3`, 'Text.', 1)] },
      { id: 'm2', kind: 'chapter', position: 3, title: `1. Looks like a list - "quoted" 'single'`, sections: [sec('m21', '', 'Text.', 1)] },
      { id: 'm9', kind: 'conclusion', position: 4, title: `End_note *done*`, sections: [sec('m91', '', 'Last text.', 1)] }
    ],
    [{ kind: 'also_by', version_id: null, content: null, entries: [{ title: T, subtitle: null }] }]);

  const cases = [
    { name: 'control-chars', data: controlChars },
    { name: 'quotes-links', data: quotesLinks },
    { name: 'md-titles', data: mdTitles }
  ];
  root.kdpExportG3Cases = { NOW, BOOK_ID, PARTS, cases, get: (name) => cases.find((c) => c.name === name).data() };
})(globalThis);
