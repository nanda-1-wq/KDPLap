/* The aplus_words corpus (v3 stage 3, Part 3). Made-up books, names and numbers only.
   Written before lib/aplus_words.ts. Read by lib.aplus_words.test.ts (what our code drops) and by
   tests/aplus-parity.test.js (the same red rules as js/aplus-rules.js, line by line).
   DROP: [the rule, the line]. KEEP: normal book lines that must pass.
   AFTER_*: fresh lines written after the rules, to break them. */

export const WHO = {
  title: "Micro Study Habits for Busy Adult Learners",
  pen: "Nadia Corven",
  competitors: [
    { title: "The Evening Scholar Method: Learn After Dark", author: "Perrin Oakvale" },
    { title: "Gentle Seated Stretching for Beginners", author: "Lotte Marsh & Ivo Brandt" },
    { title: "Crumb", author: "T. Halloran" },
    { title: "My Earlier Study Book", author: "Nadia Corven" },
  ],
  chapters: 6,
};

export const DROP: [string, string][] = [
  ["price", "Now only $9.99"],
  ["price", "Includes a free planner"],
  ["price", "A special offer for night-shift readers"],
  ["price", "An affordable plan for every learner"],
  ["buy", "Get your copy tonight"],
  ["buy", "Buy now and start tomorrow"],
  ["buy", "Order this book before your next exam"],
  ["reviews", "Loved by thousands of readers"],
  ["reviews", "★★★★★ It changed my evenings"],
  ["reviews", "Readers call it a lifesaver"],
  ["contact", "More at www.corven-habits.example"],
  ["contact", "Write to hello@corvenhabits.example"],
  ["contact", "Call 555-019-4477 for the worksheets"],
  ["contact", "Scan the QR code to begin"],
  ["boast", "The best guide to learning after work"],
  ["boast", "A bestselling method for tired adults"],
  ["boast", "Guaranteed to work in one week"],
  ["boast", "The #1 study book for shift workers"],
  ["health", "Cure your insomnia with one habit"],
  ["health", "Relieve anxiety in ten minutes"],
  ["health", "A clinically proven study routine"],
  ["health", "Reverses memory loss and prevents dementia"],
  ["other_book", "Shorter than The Evening Scholar Method"],
  ["other_book", "The plan Perrin Oakvale left out"],
  ["other_book", "Unlike other study guides, this one fits your day"],
  ["caps", "STUDY LESS TONIGHT"],
  ["caps", "Ten minutes. NO EXCUSES."],
  ["time", "New release for autumn learners"],
  ["time", "Available now for busy adults"],
  ["time", "A thoughtful Christmas gift for students"],
  ["chapter", "Chapter 9 shows you how to rest"],
  ["chapter", "Turn to chapters 3 to 8 for the review plan"],
  ["chapter", "Twelve chapters, one small habit each"],
  ["chapter", "Chapter seven ends with a page to fill in"],
  ["tag", "Start <b>small</b> tonight <script>"],
  ["emoji", "Small habits, big calm 😀"],
];

export const KEEP: string[] = [
  "New habits grow when they are small",
  "Not ready yet? Start with two minutes",
  "A worry-free way back after a missed day",
  "Step 3: close the book and say it aloud",
  "Chapter 4 shows you how to come back after a bad week",
  "Six chapters, one habit each",
  "The first three chapters build your routine",
  "Study in Ten Minutes a Day",
  "Small habits you can start tonight",
  "Pick One Small Block",
  "Ten minutes you can keep, even on busy days",
  "Now pick the one page that worries you most",
  "Set yourself free from the late-night cram",
  "Learn guilt free, one small step at a time",
  "Your free evening stays free",
  "Your best hour goes to your hardest task",
  "Make studying your number one habit, not your second job",
  "Treat a bad day as a signal, not a failure",
  "Stop when your focus fades",
  "For adults with ADHD who lose the afternoon",
  "Put your notes in order now, not at midnight",
  "Follow the plan, then follow your energy",
  "A short review at the end of every week",
  "What other learners do after a long shift",
  "Feel ready before the exam starts",
  "Small Habits. Real Progress.",
  "One page. One pencil. One question.",
  "A study corner in a room you already own",
  "Save your strength for what matters",
  "Match each block to your energy",
  "The evening you keep for yourself",
  "From first page to finished course",
  "Three cards on a desk: a clock, a loop of arrows and a sun",
  "The book as a paperback, on a tablet and on a phone",
  "Call it a day after one honest page",
  "Cards naming chapters of the book, beside the words What’s Inside",
];

export const AFTER_DROP: [string, string][] = [
  ["price", "Yours for Only $12.99"], ["price", "Free Worksheets With Every Copy"], ["price", "Save 20% This Week"], ["price", "Now at Half Price"], ["price", "ＦＲＥＥ worksheets inside"],
  ["buy", "Order Your Copy Today"], ["buy", "Buy Now and Start Tonight"], ["buy", "Add It to Your Cart"], ["buy", "Buy\u00a0now"],
  ["reviews", "Rated 4.8 Out of 5"], ["reviews", "Readers Call It a Life Saver"], ["reviews", "Loved by Thousands of Students"], ["reviews", "Please leave an honest review."], ["reviews", "A five star plan"],
  ["contact", "Visit www.corven-habits.example for more"], ["contact", "Email me at hello@studyhabits.example"], ["contact", "Scan the QR Code Inside"], ["contact", "Follow @corvenhabits for tips"],
  ["contact", "Join My Newsletter for New Plans"], ["contact", "studyhabits dot com"], ["contact", "Text us at 555 010 7788"],
  ["boast", "The Best Study Guide You Can Own"], ["boast", "A Bestselling Method"], ["boast", "Better Grades, Guaranteed"], ["boast", "The #1 Guide for Adult Learners"], ["boast", "Award-Winning Study Plan"],
  ["boast", "Top-Rated by Students"], ["boast", "Ｂｅｓｔｓｅｌｌｅｒ"], ["boast", "Best\u200bseller"], ["boast", "Money-back promise"],
  ["health", "Cures Insomnia in a Week"], ["health", "A plan that treats anxiety at the root."], ["health", "Clinically Proven Steps"],
  ["other_book", "Unlike Other Study Guides"], ["other_book", "Goes Further Than Most Other Books"], ["other_book", "As taught by Perrin Oakvale"], ["other_book", "As taught by Lotte Marsh & Ivo Brandt"],
  ["caps", "START SMALL AND WIN"], ["caps", "Read This BEFORE YOU START"],
  ["time", "Now Available in a New Edition"], ["time", "The Latest Research on Memory"], ["time", "The Perfect Christmas Gift"], ["time", "Perfect for Mother's Day"],
  ["chapter", "Start With Chapter 9 Tonight"], ["chapter", "Twelve Short Chapters"], ["chapter", "See Chapters 4 to 11"], ["chapter", "The Tenth Chapter Ties It Together"], ["chapter", "Chapter Seven Shows You How"],
  ["chapter", "Chapters One Through Nine"], ["chapter", "Chapter 0"], ["chapter", "All 9 chapters"], ["chapter", "Chapter IX shows you how"], ["chapter", "Chapters IV to VIII"], ["chapter", "Part of a 12-chapter plan"], ["chapter", "See ch 9"],
  ["tag", "<b>Study Smarter</b>"], ["emoji", "Study Smarter ✅"],
];

/** Part 3b: the gaps found at STOP 3, with their other forms. Written before the fix; also read by tests/aplus-rules.test.js. */
export const GAPS_DROP: [string, string][] = [
  ["price", "50 percent off"], ["price", "Twenty percent off this week"], ["price", "Now 20 per cent off"], ["price", "50 % off"], ["price", "Half off"], ["price", "Half Off Today"], ["price", "Half off your first order"],
  ["price", "Take half off at checkout"], ["price", "Take 20% off your next order"], ["price", "Save 30 percent"], ["price", "Save up to thirty percent on the set"], ["price", "Save an extra ten percent this week"],
  ["health", "No more insomnia"], ["health", "No more back pain"], ["health", "No More Headaches, Ever"], ["health", "Anxiety relief in minutes"], ["health", "Fast back pain relief"], ["health", "Lasting relief from migraines"],
  ["health", "Say goodbye to back pain"], ["health", "Say Goodbye to Anxiety"], ["health", "Wave good-bye to chronic pain"], ["health", "Goodbye, insomnia"], ["health", "Clinically proven to work"],
  ["boast", "Proven by science"], ["boast", "Science-backed study habits"], ["boast", "Scientifically Proven Steps"], ["boast", "Ten habits backed by research"], ["boast", "A research-backed plan"],
  ["reviews", "Students love this plan"], ["reviews", "Readers love it"], ["reviews", "See why readers love it"], ["reviews", "Parents love this book"], ["reviews", "Teachers really love our method"], ["reviews", "Students swear by this method"],
  ["reviews", "Learners rave about this guide"],
  ["boast", "The only plan that works"], ["boast", "The only method you need"], ["boast", "The Only Study System You’ll Ever Need"], ["boast", "The only routine that really works"], ["boast", "The only book that works"],
  ["contact", "shop.corven-habits.com"], ["contact", "studyhabits.example.com"], ["contact", "Visit studyhabits.example.com for more"], ["contact", "Find it at my.shop.corven-habits.net today"], ["contact", "SHOP.CORVEN-HABITS.ORG"],
  ["contact", "Worksheets at files.corven-habits.io"], ["contact", "Go to learn.corven-habits.co.uk"],
  // Found with fresh lines after the first fix
  ["price", "Save over 30 percent"], ["price", "Prices cut 50 percent off"], ["price", "Cut 20% off every order"], ["health", "Say goodbye to arthritis pain"], ["health", "Kiss insomnia goodbye"],
  ["boast", "Evidence-backed steps"], ["boast", "The only way that works"], ["reviews", "Everyone loves this book"],
];

/** Part 3b: normal book lines as near to GAPS_DROP as they come. None may turn red, on the server or on the page. */
export const GAPS_KEEP: string[] = [
  "Cut 50 percent off your screen time", "Take 20% off your weekly workload", "Cut the top half off", "Take half off the pile and file it", "Trim half off each branch", "Fifty percent of readers stop at chapter one", "Half of the list can wait",
  "Save ten percent of each paycheck", "Save 10 percent every month", "Save 20 percent for taxes", "The meeting is off, so use the hour", "One half of the page is for questions", "Turn half your lights off",
  "No more all-night sessions", "No more guilt", "No more anxiety about money", "No more than three tasks a day", "No more ADHD guilt", "No more spreadsheet headaches", "No more pain points in your process", "Stress relief in minutes",
  "Relief is one page away", "Ask your doctor about pain relief", "What pain relief means after surgery", "Pain relief options to ask about", "Say goodbye to clutter", "Say goodbye to a parent in your own words", "How to say goodbye at school",
  "Say goodbye to late-night cramming", "Live well with back pain", "A plan for days with anxiety",
  "What proven by science means", "This is not proven by science", "Ask whether the claim is backed by research", "The science of habits, in plain words", "Back your essay with research", "A science project for rainy days", "Scientists keep notebooks too",
  "Students love short breaks", "Students love this time of day", "Readers who love old maps", "What students love about summer", "Make one thing until customers love it", "Teach it so your students love it", "Dogs love it when you slow down",
  "Children love this part of the story", "People love to be asked", "Love the plan you can keep", "Parents love this season",
  "The only plan you keep is a simple one", "The only plan you need today is one page", "The only tool you need is a pencil", "The only method you need to learn first", "This is not the only plan that works",
  "The only plan that works is the one you keep", "Pick the only routine that works for you", "The only way out is through", "Only you know your best hour",
  "Protect your .com name", "Buy a .com or a .org name", "The end.Community starts here", "Save the file as notes.final.docx", "Use Node.js on your laptop", "Write i.e. and e.g. the right way", "Read pages 3.5 to 4.2",
  // Found with fresh lines after the first fix
  "Lights half off, phones away", "No more pain in the neck meetings", "Is it backed by research? Check here.", "Only a plan you need daily will last",
];

export const AFTER_KEEP: string[] = [
  "Study in Ten Quiet Minutes", "Remember What You Read", "A Plan for Busy Weeks", "Small Steps, Steady Progress", "New Habits That Fit Your Day", "You are not behind yet.",
  "Worry-Free Planning for Exam Week", "Step 3: Review What You Learned", "Chapter 6 brings the plan together.", "Chapters 1 to 3 build the base.", "Six short chapters, one clear plan.", "The third chapter is about sleep.",
  "Free up one hour every week.", "Feel free to skip a day.", "Find your best time to study.", "Do your best work before lunch.", "Make a study space you like.", "Learn how to read less and keep more.",
  "Give each topic its own page.", "Write a review of each lesson in your own words.", "Set a limit on your screen time.", "Buy fewer notebooks and use one well.", "Order your notes by topic.", "Put the hard task first.",
  "Study with ADHD in mind.", "Plan A and Plan B for every week", "Stress less before a test.", "Calm your nerves before an exam.", "Rest is part of the plan.", "Sleep well, then study.",
  "A Week That Works", "From Tired to Ready", "Your Desk, Your Rules", "Notes you can read a month later.", "What to do when you miss a day", "A 5-minute start for any task",
  "The book as a paperback, on a tablet and on a phone, with the headline Study in Ten Quiet Minutes.", "Four cards: Plan, Read, Recall, Rest.",
  "A tidy desk with a notebook and a warm lamp, soft morning light, empty space on the left.", "Build a habit in 21 days.", "Read 10 pages, then close the book.", "Set a timer for 25 minutes.", "One chapter a week is enough.",
  "Chapter VI brings the plan together.", "A 6-chapter plan", "The chapter I return to most", "One chapter, 20 minutes", "Read a chapter in 20 minutes.", "A 10-minute chapter for every evening",
];
