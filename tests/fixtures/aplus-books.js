/* ═══════════════════════════════════════════════════
   NicheInk · tests: the A+ test books (v3 stage 3, Part 4)
   /tests/fixtures/aplus-books.js   (classic script: Deno imports it, the browser loads it with <script>)

   kdpAplusBooks.full(cover)   → the facts of a full made-up book (every part the templates read)
   kdpAplusBooks.thin()        → a title, a promise, one selling point, two chapters, no cover
   kdpAplusBooks.empty()       → nothing at all
   kdpAplusBooks.long(cover)   → texts far too long for their boxes (the 28 px floor, then the cut)
   kdpAplusBooks.words()       → AI words in the shape of Part 3's aplus_words (AplusWords.roles)
   kdpAplusBooks.cover(C)      → a 09 cover for the full book: the Band layout at 6 x 9, 120 pages, white
   The book, its pen name and its words are made up. No real account, book or person.
   ═══════════════════════════════════════════════════ */
(function (root) {
  const CHAPTERS = ['Why Short Sessions Work', 'Find Your Ten Minutes', 'Pick One Small Block', 'Review in Short Sessions',
    'Study at Your Best Time', 'Notes That Stay With You', 'When a Week Goes Wrong', 'Your One-Page Plan'];

  const full = (cover) => ({
    title: 'Micro Study Habits for Busy Adult Learners',
    subtitle: 'Ten-minute routines that fit a full workday',
    pen: 'Sam Rivers',
    promise: 'Study in ten minutes a day, even after a full shift, and keep what you learn.',
    approach: 'Small blocks you can keep, short reviews that make it stick, and a study time matched to your energy. Each chapter ends with a one-page plan.',
    points: ['Ten-minute blocks you can keep on busy days', 'Short reviews that make learning stick', 'Study times matched to your energy',
      'A routine built around a full-time job', 'One-page plans at the end of each chapter'],
    tags: ['adult learners', 'study skills', 'time management'],
    chapters: CHAPTERS.map((title, i) => ({ n: i + 1, title })),
    cover: cover || null,
  });

  const thin = () => ({
    title: 'Calm Mornings', subtitle: '', pen: '', promise: 'Start the day without rushing.', approach: '',
    points: ['A plan for the first hour'], tags: [], chapters: [{ n: 1, title: 'The First Hour' }, { n: 2, title: 'Fewer Choices' }], cover: null,
  });

  const empty = () => ({ title: '', subtitle: '', pen: '', promise: '', approach: '', points: [], tags: [], chapters: [], cover: null });

  const LONG = 'Learn to study in short, regular sessions that fit around a full-time job, family time and a long commute, '
    + 'so that every week you keep a little more of what you read, you stop starting over, and you finish the course you signed up for, '
    + 'one small block at a time, with plans that bend when a week goes wrong and reviews that bring back what you learned months ago.';
  const long = (cover) => Object.assign(full(cover), {
    title: 'Micro Study Habits for Busy Adult Learners Who Work Full Time and Still Want to Finish a Course This Year',
    promise: LONG,
    approach: LONG,
    points: ['Ten-minute blocks you can keep on the busiest days of a working week, even when the evening is short and you are tired', 'Short reviews', 'Study times'],
    tags: ['adult learners who work full time and study at night'],
  });

  const role = (o) => Object.assign({ headline: null, line: null, items: [], alt: null, prompt: null, unsourced: [] }, o);
  const words = () => ({
    promise: role({ headline: 'Study in Ten Minutes a Day, Even After a Full Shift', line: 'Small habits you can start tonight. No all-night sessions, no guilt.',
      alt: 'The book cover beside the words Study in Ten Minutes a Day, Even After a Full Shift',
      prompt: 'A calm desk at night with an open notebook and a small clock, soft lamp light, empty space on the left for a headline. No text, no letters, no logos.' }),
    method: role({ headline: 'The Micro Study Method', line: 'Three small moves, repeated, beat one long night.',
      items: [{ title: 'Pick One Small Block', line: 'Ten minutes you can keep.' }, { title: 'Review in Short Sessions', line: 'Spaced over days.' },
        { title: 'Study at Your Best Time', line: 'Match each block to your energy.' }],
      alt: 'Three cards: pick one small block, review in short sessions, study at your best time',
      prompt: 'Three simple flat icons on a cream background: a clock, two curved arrows, a small sun. No text, no letters, no logos.' }),
    benefits: role({ headline: 'What This Book Helps You Do', line: null,
      items: [{ title: 'Start Tonight', line: 'No all-night sessions.' }, { title: 'Remember More', line: 'Reviews that stick.' },
        { title: 'Fit It Around Work', line: 'A routine for busy weeks.' }, { title: 'Learn Without Guilt', line: null }],
      alt: 'Four tiles: start tonight, remember more, fit it around work, learn without guilt',
      prompt: 'Four soft glowing circles in a row on a dark background, calm and clean. No text, no letters, no logos.' }),
    inside: role({ headline: 'What’s Inside the Book', line: 'Tools you can use the same day.',
      items: [{ chapter: 3, line: 'Choose a block you can keep.' }, { chapter: 4, line: 'Spaced reviews in ten minutes.' },
        { chapter: 5, line: 'Find the hour that suits you.' }, { chapter: 8, line: 'Put it all on one page.' }],
      alt: 'Four cards naming four chapters of the book, beside the heading What’s Inside the Book',
      prompt: 'An open book on a cream table seen from above, a pencil and sticky notes beside it. No text, no letters, no logos.' }),
    change: role({ headline: 'Small Habits. Real Progress.', line: 'One small step at a time, built around a full workday.',
      alt: 'The book as a paperback, on a tablet and on a phone, under the words Small Habits. Real Progress.',
      prompt: 'An adult reading a small book on a quiet train at sunset, seen from behind, warm light. No text, no letters, no logos.' }),
  });

  /** The Band layout with the full book's words, normalized as 09 stores it. */
  function cover(C) {
    const fmt = { trim: '6x9', pages: 120, paper: 'white' };
    const b = full();
    const built = C.layouts.build('band', { title: b.title, subtitle: b.subtitle, pen: b.pen }, fmt, 1, '');
    return C.model.normalize({ fmt, bg: built.bg, layers: built.layers, layout: 'band' });
  }

  root.kdpAplusBooks = { CHAPTERS, full, thin, empty, long, words, cover };
})(globalThis);
