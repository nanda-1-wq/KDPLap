// The figures of the picture sheet (tests/browser/figures/make-sheet.mjs) and the "long real" labels of
// tests/figures-layout.test.js (v4 Create image, Part 3a). Made-up words only. A plain script, so a page can load it too:
//   figureSheet.LONG     whole English sentences of exactly 80 characters
//   figureSheet.longReal → label(i, max) for types() of figure-cases.js: LONG, cut at a word for the short texts
//   figureSheet.NORMAL   one figure of each type as an author would write it
//   figureSheet.many(n)  n figures, the types in turn, no two with the same words (a kept picture is never used twice)
globalThis.figureSheet = (() => {
  const LONG = [
    "Write one line about what you did today and what you want to try again tomorrow.",
    "Ask a friend to join you for the first ten minutes and tell them why it matters.",
    "Put your notebook on the kitchen table tonight so you will see it before coffee.",
    "Choose the smallest task that still counts and do only that one until it's easy.",
    "When a week goes badly, look at the plan first and at yourself only after a rest",
    "Most people stop in the second week, so plan something pleasant for that Monday.",
    "Everybody who measured their progress weekly understood their own habits better.",
    "Keep the phone in another room while you work, and collect it when you are done.",
    "Our grandmothers knew this method well: small steps, taken daily, move mountains",
    "Somewhere between breakfast and the school run there are fifteen unused minutes.",
    "Remember that comfortable progress without measurement is mostly wishful hoping.",
    "Even a slow morning gives you time to write six words, and six words will do it.",
  ];
  const cut = (s, m) => (s.length <= m ? s : s.slice(0, m + 1).replace(/\s+\S*$/, "").slice(0, m));
  const longReal = (i, max) => cut(LONG[i % LONG.length], max);
  const fig = (type, items, caption) => ({ v: 1, kind: "drawing", type, items, caption, alt: caption });
  const NORMAL = [
    fig("steps", ["Plan one small block", "Study for ten minutes", "Review the next morning"], "Your evening study routine"),
    fig("cycle", ["Plan the week", "Do one small task", "Write down the result", "Change one thing"], "The weekly loop"),
    fig("comparison", [["", "Old plan", "New plan"], ["Time", "One hour, twice a week", "Ten minutes a day"], ["Place", "At the library", "At the kitchen table"], ["After a bad week", "Start again", "Do the smallest task"]], "Two ways to study"),
    fig("timeline", [{ when: "Week 1", label: "Ten minutes a day" }, { when: "Week 2", label: "Add a short review" }, { when: "Week 4", label: "First full chapter" }, { when: "Week 8", label: "Teach it to a friend" }], "Your first two months"),
    fig("tree", [{ label: "Your study plan", children: ["Read", "Practice", "Review"] }], "Three parts of a plan"),
    fig("matrix", ["Do it now", "Plan a time for it", "Ask someone to help", "Leave it out"], "Four kinds of tasks"),
    fig("pyramid", ["Teach it", "Use it in your work", "Practice it every day", "Read about it"], "What you remember best"),
    fig("venn", ["What you enjoy", "What you can do well", "What people need"], "Where a good topic sits"),
    fig("bars", { unit: "min", bars: [{ label: "Mon", value: 10 }, { label: "Tue", value: 15 }, { label: "Wed", value: 0 }, { label: "Thu", value: 20 }, { label: "Fri", value: 12.5 }] }, "Minutes of study in one week"),
    fig("numbers", [{ value: "10 min", label: "a day is enough to start" }, { value: "80%", label: "of adult learners quit in month one" }], "Two numbers to remember"),
    fig("icons", [{ icon: "alarm", label: "Pick one fixed time" }, { icon: "book", label: "Keep the book open on the table" }, { icon: "mug", label: "Tie it to your morning coffee" }, { icon: "not-an-icon", label: "Stop while it is still easy" }], "Four small habits"),
  ];
  const many = (n) => Array.from({ length: n }, (_, i) => {
    let done = false;
    const f = NORMAL[i % NORMAL.length];
    const items = JSON.parse(JSON.stringify(f.items), (key, v) => {
      if (done || typeof v !== "string" || v.length < 3 || ["icon", "unit", "value"].includes(key)) return v;
      done = true;
      return `${v} ${i + 1}`;
    });
    return { ...f, items };
  });
  return { LONG, longReal, NORMAL, many };
})();
