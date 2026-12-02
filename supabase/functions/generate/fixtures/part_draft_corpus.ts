/* part_draft corpus (E18 Part 6): replies a model writes under the part_draft
   prompts, for 3 test Briefs, to measure the drop rules (draftNewFacts).
   CLEAN: 30 per kind (10 per Brief) with no invented name or number. They use
   number words, colons, dashes, quotes, "the Introduction", "the chapters" and
   blanks, as Sonnet does. HOSTILE: 15 replies with a real name, a title, a
   year, a statistic, a study or a credential; every one must drop.
   Brief A has digits in its positioning ("10-minute", "5 stretches"), Brief B
   a chapter count ("Twelve short chapters"), Brief C no number at all.
   E18.1: CLEAN_BLANKS (12) has Title Case blanks, 2 and 3 Preface blanks and an
   Acknowledgments reply with 8 blanks, all kept; HOSTILE_BLANKS (5) hides a
   name, a title or a number inside a blank, all dropped.
   E18.3: CLEAN_FEATURES (9) names a book feature the book's own texts name, or
   uses a feature word as a verb or inside a longer word, all kept;
   HOSTILE_FEATURES (5) names a feature no book text names, all dropped.
   lib.part_draft_corpus.test.ts builds the contexts and checks the rates. */

export type CorpusBriefId = "A" | "B" | "C";
export type CorpusKind = "preface" | "dedication" | "acknowledgments";
/** chapters, title and bookType (E18.3) replace the Brief's for this reply only. */
export type CorpusReply = {
  id: string; brief: CorpusBriefId; kind: CorpusKind; reply: { text: string } | { ideas: string[] }; why?: string;
  chapters?: string[]; title?: string; bookType?: string;
};

export const CORPUS_BRIEFS: Record<CorpusBriefId, {
  brief: { topic_text: string; target_reader: string; reader_problem: string };
  positioning: { one_sentence: string; reader_promise: string; approach: string; lacks: string[]; selling_points: string[]; focus_tags: string[] };
  penName: string;
  voice: { tones: string[]; perspective: string; sentences: string; paragraphs: string; sample: string };
  chapters: string[];
}> = {
  A: {
    brief: {
      topic_text: "Desk stretches for office workers",
      target_reader: "Office workers who sit eight hours a day and feel it in their neck and back",
      reader_problem: "Long hours at a desk leave the neck stiff and the lower back sore, and there is no time for the gym.",
    },
    positioning: {
      one_sentence: "A 10-minute desk stretch guide for office workers with stiff necks and sore backs, done from a chair.",
      reader_promise: "After this book, you can do a 10-minute stretch break at your desk three times a day without leaving your chair.",
      approach: "Each chapter covers one body area with 5 simple stretches and a clear photo.",
      lacks: ["Routines that need a mat or a gym", "No help for wrists and hands"],
      selling_points: ["10 minutes, no equipment", "Works in a small cubicle"],
      focus_tags: ["Office workers", "Neck pain"],
    },
    penName: "Mara Quinn",
    voice: { tones: ["practical", "warm"], perspective: "second", sentences: "short", paragraphs: "short", sample: "Roll your shoulders back. Breathe out slowly. Now turn your head to the left." },
    chapters: ["Why Sitting Hurts", "Neck and Shoulders", "Upper Back Release", "Wrists and Hands", "Hips and Lower Back", "Your Daily Desk Routine"],
  },
  B: {
    brief: {
      topic_text: "Simple budgeting for young couples",
      target_reader: "Couples in their twenties and thirties who just moved in together",
      reader_problem: "Money fights start because nobody planned who pays for what.",
    },
    positioning: {
      one_sentence: "A friendly budgeting guide that helps young couples plan their money together without fights.",
      reader_promise: "After this book, you and your partner can agree on a monthly budget in one sitting.",
      approach: "Twelve short chapters, one money habit each, with a worksheet at the end of every chapter.",
      lacks: ["Books written for one person, not two", "Too much jargon"],
      selling_points: ["One habit per chapter", "Worksheets you fill in together"],
      focus_tags: ["Couples", "Budgeting"],
    },
    penName: "Sam Ortiz",
    voice: { tones: ["friendly", "practical"], perspective: "second", sentences: "short", paragraphs: "short", sample: "Sit down together. Open your bank app. Look at last month, no blame." },
    chapters: ["The Money Talk", "Where Your Money Goes", "Shared and Separate Accounts", "Fixed Bills First", "The Fun Money Rule", "Paying Down Debt Together",
      "Saving for Big Things", "When Incomes Differ", "Planning for Kids", "Gifts, Holidays and Family", "The Monthly Check-In", "Your Budget for Life"],
  },
  C: {
    brief: {
      topic_text: "Journaling through grief after losing a parent",
      target_reader: "Adults who lost a mother or father and want a gentle way to work through it",
      reader_problem: "Grief books tell you what to feel. Many people need a quiet place to say it in their own words.",
    },
    positioning: {
      one_sentence: "A gentle guided journal for adults grieving a parent, with prompts that meet you where you are.",
      reader_promise: "After this book, you can put your loss into your own words, a little at a time.",
      approach: "Short readings and open prompts. No rules and no deadlines.",
      lacks: ["Prompts that feel like homework", "No room to write"],
      selling_points: ["Gentle prompts for hard days", "Space to write after every prompt"],
      focus_tags: ["Grief", "Journaling"],
    },
    penName: "Elena Ward",
    voice: { tones: ["gentle", "warm"], perspective: "second", sentences: "short", paragraphs: "short", sample: "You do not have to be ready. Write one line. That is enough for today." },
    chapters: ["The First Weeks", "Memories Worth Keeping", "Anger and Guilt", "Holidays and Anniversaries", "Carrying Them Forward"],
  },
};

const p = (...paras: string[]) => ({ text: paras.join("\n\n") });

/* ── Preface: 10 per Brief ── */

const PREFACE_A = [
  p("If you sit at a desk all day, you know the feeling: a stiff neck by noon and a sore lower back by the time you stand up to go home. You do not have time for the gym, and you should not need it.",
    "I wrote this book because I spent years at a desk myself. [Add one sentence about your own experience with desk pain.] What helped me was not a long workout. It was a short break, done often.",
    "This book is for office workers who sit for long hours and feel it in their neck and back. You need no mat and no equipment, only your chair and ten minutes.",
    "The book has six chapters. Start with Why Sitting Hurts, then work through Neck and Shoulders, Upper Back Release, Wrists and Hands, and Hips and Lower Back. Your Daily Desk Routine puts it all together, so you can stretch three times a day without leaving your chair."),
  p("Most of us were never taught how to sit. We learned to work, to type and to meet deadlines, and our bodies paid the price. The result is a tight neck, round shoulders and a lower back that aches at the end of the day.",
    "This book gives you a different plan: Ten minutes, right at your desk. Each chapter covers one body area with five simple stretches and a clear photo, so you always know what to do.",
    "[Add one sentence about why this topic matters to you.] I want you to finish each workday feeling looser than when you started.",
    "Read the Introduction first, then follow the chapters in order. If your wrists hurt most, you can jump to Wrists and Hands. When you are ready, Your Daily Desk Routine shows you how to fit it all into a busy day."),
  p("\"Just stand up more.\" That is the advice most office workers get, and it is not enough. Standing up helps, but it does not undo eight hours of sitting.",
    "I know this from my own desk. [Add one sentence about your own experience with the topic.] Over time, I found that small stretches, done often, made the biggest difference.",
    "This book is for you if you work at a desk and feel it in your neck, shoulders, wrists or lower back. Every stretch can be done in a chair, in work clothes, in a small cubicle.",
    "You will find six chapters. Why Sitting Hurts explains what happens to your body at a desk. The next four chapters each focus on one area: Neck and Shoulders, Upper Back Release, Wrists and Hands, and Hips and Lower Back. The last chapter, Your Daily Desk Routine, turns it into a 10-minute habit."),
  p("Your body was not built to sit still for hours. Yet that is what most office jobs ask of it, day after day. The stiffness creeps in slowly, and one day you notice that turning your head hurts.",
    "This book is my answer to that problem. [Add one sentence about the moment you knew you needed a change.] It is short on theory and long on practice.",
    "Read it from start to finish, or go straight to the chapter for the area that hurts most. Each chapter has five stretches, and each stretch takes less than a minute.",
    "I suggest you begin with Why Sitting Hurts. It explains the why in plain words. Then try Neck and Shoulders, since that is where most of us hold tension. By the time you reach Your Daily Desk Routine, you will have a ten-minute break you can repeat three times a day."),
  p("Sitting is part of the job. Pain does not have to be.",
    "I wrote this book for office workers who sit eight hours a day and feel every one of them in their neck and back. [Add one sentence about your own experience with desk work.] If that sounds like you, this book is for you.",
    "The idea is simple: short stretches, done often, from your chair. No mat, no gym, no special clothes. Each stretch has a clear photo, so you can follow along between emails.",
    "Chapter 1, Why Sitting Hurts, explains what long hours at a desk do to your body. Chapters 2 to 5 each cover one area, from Neck and Shoulders to Hips and Lower Back. Chapter 6, Your Daily Desk Routine, puts the stretches together into one 10-minute break. Do it three times a day, and give it a few weeks."),
  p("Do you reach the end of the workday with a stiff neck, tight shoulders or an aching lower back? You are not alone, and you are not stuck with it.",
    "This book shows you how to stretch at your desk in ten minutes, with no equipment and no change of clothes. [Add one sentence about how you came to this topic.] I kept the stretches simple on purpose, because simple things get done.",
    "It is written for office workers who spend most of the day in a chair. You can follow it in a small cubicle, a home office or a shared desk.",
    "Start with Why Sitting Hurts to understand the problem. Then move through the chapters on the neck, the upper back, the wrists and the hips. Finish with Your Daily Desk Routine — a short plan you can repeat three times a day. Go slowly, breathe, and stop if anything hurts."),
  p("I used to think my back pain was just part of working in an office. A friend asked me, \"When did you last stretch?\" and I could not remember.",
    "[Add one sentence about what changed for you after that.] Since then, I have tried many stretches, and I kept only the ones that work in a chair, at a desk, in work clothes.",
    "This book is for office workers who sit for long hours and want relief without a gym. Each chapter covers one body area with five stretches and a photo for each.",
    "Here is how to use it: Read Why Sitting Hurts first. Then pick the area that bothers you most, whether that is Neck and Shoulders or Hips and Lower Back. When you know the stretches, Your Daily Desk Routine gives you a ten-minute plan for every workday."),
  p("Here is a question for you: When did you last turn your head all the way to the left? If you work at a desk, the answer might be \"I don't remember.\"",
    "That is why I wrote this book. [Add one sentence about your own experience with desk pain.] Stiffness builds up quietly, and it takes small, steady habits to undo it.",
    "This book is for office workers who sit for long hours. It gives you short stretches you can do in a chair, with clear photos, in about ten minutes.",
    "Start with Why Sitting Hurts. Then use Neck and Shoulders, Upper Back Release, Wrists and Hands, and Hips and Lower Back to learn five stretches for each area. Your Daily Desk Routine shows you how to fit them into your day, three times a day, without leaving your desk."),
  p("Long days at a desk take a toll. You feel it in your neck when you check your phone, in your back when you stand up, in your wrists after a day of typing.",
    "I want to help you feel better at work, not just after it. [Add one sentence about why desk health matters to you.] This book keeps things simple: short stretches, clear photos and a routine you can follow in your work clothes.",
    "It is for office workers who have no time for the gym and no space for a mat. All you need is your chair.",
    "The chapters are short. Why Sitting Hurts comes first and explains the problem. Each of the next chapters covers one body area with five stretches. The final chapter, Your Daily Desk Routine, turns them into a ten-minute break you can take three times a day."),
  p("Office work is hard on the body in ways we rarely notice until something hurts. A stiff neck. A sore lower back. Wrists that ache at the end of the day.",
    "[Add one sentence about your own experience at a desk job.] I wrote this book so you can fix those small problems before they become big ones, right from your chair.",
    "This book is for anyone who sits at a desk most of the day. The stretches need no equipment and no special clothes, and each one comes with a photo.",
    "You will find six chapters (Why Sitting Hurts, Neck and Shoulders, Upper Back Release, Wrists and Hands, Hips and Lower Back, and Your Daily Desk Routine). Read the first one, then choose the area that needs you most. The routine in the last chapter takes ten minutes."),
];

const PREFACE_B = [
  p("Moving in together is exciting. Talking about money is not. For many couples, the first real fight is about who pays for what, and it starts because nobody made a plan.",
    "I wrote this book to help you make that plan together. [Add one sentence about your own experience with money as a couple.] You do not need to love spreadsheets. You only need to sit down and talk.",
    "This book is for couples in their twenties and thirties who have just moved in together. It is written for two people, not one, and it skips the jargon.",
    "There are twelve short chapters, each with one money habit and a worksheet at the end. Begin with The Money Talk, then read Where Your Money Goes. From there, follow the chapters in order, all the way to Your Budget for Life. Fill in the worksheets together, one chapter at a time."),
  p("Money is rarely just about money. It is about trust, plans and the life you want to build together.",
    "That is why I wrote this book. [Add one sentence about why budgeting as a couple matters to you.] I have seen how much calmer a home feels once both people know where the money goes.",
    "This guide is for young couples who want a simple budget without fights. Each chapter teaches one habit and ends with a worksheet you fill in together. No jargon, no lectures.",
    "Start with The Money Talk: It shows you how to begin the conversation without blame. Then work through Where Your Money Goes, Shared and Separate Accounts and Fixed Bills First. Later chapters cover harder topics, like When Incomes Differ and Planning for Kids. The Monthly Check-In and Your Budget for Life help you keep it going."),
  p("\"We need to talk about money.\" Few sentences make a couple more nervous. This book is here to make that talk easier.",
    "[Add one sentence about your own story with money and relationships.] What I learned is that most money fights are not about numbers at all. They are about plans that were never shared.",
    "This book is for couples who just moved in together and want to agree on a monthly budget in one sitting. You will find worksheets you can fill in side by side, and plain words instead of jargon.",
    "The book has 12 chapters, one habit each. Read them in order, starting with The Money Talk. If something urgent comes up, such as a debt or a big purchase, you can jump to Paying Down Debt Together or Saving for Big Things. Come back to The Monthly Check-In every month."),
  p("When two people share a home, they also share bills, plans and worries. Yet most couples never sit down and talk about money until something goes wrong.",
    "I want to change that for you. [Add one sentence about what you learned from your own money mistakes.] The good news is that a budget does not have to be strict or complicated.",
    "This book is for young couples who are building a life together. Every chapter covers one money habit, and every chapter ends with a worksheet you fill in as a team.",
    "Here is how to use it — Start with The Money Talk, even if you think you already talk about money. Then go through the chapters at your own pace. Some, like Gifts, Holidays and Family, you may want to read before a busy season. Others, like The Monthly Check-In, you will return to again and again."),
  p("Budgeting books are usually written for one person. But when you live with a partner, every money choice is a shared choice.",
    "This book was written for two. [Add one sentence about your own experience with shared finances.] It helps you agree on a monthly budget without blame and without jargon.",
    "You can read it together, one chapter per week, or read it alone first and then share what you learned. Each chapter teaches one habit. The worksheets at the end of every chapter turn ideas into decisions.",
    "The chapters build on each other. The Money Talk and Where Your Money Goes lay the base. Fixed Bills First and The Fun Money Rule show you how to split what you earn. Paying Down Debt Together and Saving for Big Things look ahead, and Your Budget for Life brings it all together."),
  p("Did your last talk about money end in a fight? Then this book is for you.",
    "I know what that feels like. [Add one sentence about a money talk that went wrong for you.] Over time, I learned that the fix is not more willpower. It is a shared plan.",
    "This book is for couples in their twenties and thirties who want to stop arguing about money and start planning together. It skips the jargon and keeps every step small.",
    "There are twelve chapters. Chapter 1, The Money Talk, helps you start. Chapters 2 through 6 cover the basics, from Where Your Money Goes to Paying Down Debt Together. The rest of the book looks ahead: saving, different incomes, kids, family and holidays. The last chapter, Your Budget for Life, shows you how to keep the plan alive."),
  p("Money fights rarely start with money. They start with silence: one person pays, the other guesses, and nobody makes a plan.",
    "[Add one sentence about why you wrote this book.] My goal is simple. I want you and your partner to agree on a budget in one sitting and feel good about it.",
    "This book is for young couples who just moved in together. You do not need to be good with numbers. You need a little time, a pen and each other.",
    "Read the chapters in order. The Money Talk comes first, because every budget starts with a conversation. Each chapter ends with a worksheet; fill it in together before you move on. When you reach The Monthly Check-In, make it a habit. It is the chapter that keeps everything else working."),
  p("You love each other. You also have rent, bills, debts and dreams, and you have not quite figured out how to handle them together.",
    "This book will help. [Add one sentence about your background with budgeting.] I kept it short and practical, because you have a life to live.",
    "It is for couples who are new to sharing a home and want a simple way to plan their money. Every chapter teaches one habit and ends with a worksheet. You can finish a chapter in an evening.",
    "Start at the beginning with The Money Talk. Then read Where Your Money Goes and Shared and Separate Accounts to set up your system. If your incomes are not the same, When Incomes Differ will help you split costs fairly. Finish with Your Budget for Life, and come back to it once a year."),
  p("This is not a book about getting rich. It is a book about getting on the same page.",
    "[Add one sentence about your own experience as part of a couple.] I wrote it for couples who are tired of guessing, tired of keeping score and ready to make a plan together.",
    "You will find twelve short chapters, and each one teaches one habit. Read them together if you can. The worksheets are made for two people at one table.",
    "A note on order: The early chapters, from The Money Talk to The Fun Money Rule, set up your budget. The middle chapters handle the hard parts, such as debt, big purchases and different incomes. The last chapters, from Planning for Kids to Your Budget for Life, help your plan grow with you."),
  p("Every couple has a money story. Maybe one of you is a saver and the other a spender. Maybe you have never talked about it at all.",
    "I wrote this book so you can write a new story together. [Add one sentence about what money taught you in your own relationship.] It is simple, it is friendly, and it is built for two.",
    "This book is for young couples who want a monthly budget they both agree on. It has no jargon and no lectures, only one habit per chapter and a worksheet to fill in together.",
    "Begin with The Money Talk. It sets the tone for everything after it. Then take the chapters in order: Where Your Money Goes, Shared and Separate Accounts, Fixed Bills First and so on. Save The Monthly Check-In for last, and then make it a date you keep."),
];

const PREFACE_C = [
  p("When you lose a parent, the world keeps moving, but you do not. People tell you what to feel, and none of it quite fits.",
    "This journal is a quiet place to say it in your own words. [Add one sentence about your own loss.] I wrote it because writing helped me when nothing else did.",
    "It is for adults who have lost a mother or a father and want a gentle way through. There are no rules here and no deadlines. Write a line or a page. Skip a prompt if it hurts too much.",
    "The book has five chapters. Begin with The First Weeks, when everything feels raw. Memories Worth Keeping helps you hold on to what matters. Anger and Guilt makes room for the hard feelings. Holidays and Anniversaries prepares you for the days that sting, and Carrying Them Forward helps you take your parent with you."),
  p("Grief does not follow a plan. Some days you can talk about your mother or father easily. Other days you cannot find any words at all.",
    "This journal is for both kinds of days. [Add one sentence about why you made this journal.] Each prompt is short, and every page leaves room for you to write.",
    "You do not have to start at the beginning. If a holiday is coming, turn to Holidays and Anniversaries. If you feel angry or guilty, go to Anger and Guilt. If you want to remember, open Memories Worth Keeping.",
    "When you are ready, The First Weeks and Carrying Them Forward bookend the journey. Go slowly. There is no right way to grieve, and there is no wrong way to use this book."),
  p("\"How are you doing?\" After my loss, I heard that question every day, and I never knew how to answer it.",
    "[Add one sentence about your own experience with grief.] I started writing instead of answering. Slowly, the writing gave me words I could not find out loud.",
    "This journal is for adults grieving a parent. It does not tell you what to feel. It gives you gentle prompts and space to write, so you can meet your grief where you are.",
    "Use it however you like. Start with The First Weeks if your loss is new. Turn to Memories Worth Keeping on days when you want to remember. Keep Anger and Guilt for the hard moments, and Holidays and Anniversaries for the days you dread. The last chapter, Carrying Them Forward, is about keeping your parent close."),
  p("There is no right way to grieve a parent. There is only your way, and it may change from one day to the next.",
    "I made this journal because I needed one. [Add one sentence about the parent you lost or what you went through.] I wanted a place without rules, without deadlines, and without anyone telling me I should be over it.",
    "This book is for you if you have lost a mother or father and want to put that loss into words, a little at a time. The readings are short. The prompts are open. The pages are yours.",
    "The five chapters follow the shape of grief, but loosely. The First Weeks meets you at the start. Memories Worth Keeping, Anger and Guilt, and Holidays and Anniversaries walk with you through the middle. Carrying Them Forward looks ahead. Read in order, or open the page you need today."),
  p("Some losses change everything. Losing a parent is one of them.",
    "In the months after my own loss, I filled notebooks with things I could not say out loud. [Add one sentence about how writing helped you.] This journal grew from those pages.",
    "It is written for adults who are grieving a mother or a father. You will find short readings, gentle prompts and plenty of room to write. Nothing here is homework. Nothing has a deadline.",
    "You can start with The First Weeks and move forward, or you can go straight to the chapter that fits your day. Anger and Guilt is there for the heavy days. Holidays and Anniversaries is there when the calendar hurts. Carrying Them Forward is there when you are ready to look ahead — Take your time getting there."),
  p("Grief is love with nowhere to go. Writing gives it somewhere to land.",
    "This journal is a gentle place to write about the parent you lost. [Add one sentence about your own experience with this kind of loss.] I kept the prompts open, so they fit your story and not someone else's.",
    "It is for adults who want to work through grief in their own words, at their own pace. You do not need to be a writer. You only need a pen and a few quiet minutes.",
    "Here is how the book is arranged: The First Weeks, Memories Worth Keeping, Anger and Guilt, Holidays and Anniversaries, and Carrying Them Forward. Each chapter opens with a short reading, then offers prompts. Skip what you are not ready for. Come back to it later."),
  p("You may have picked up this book because someone gave it to you. Or maybe you found it on your own, late at night, looking for something to help.",
    "Either way, I am glad you are here. [Add one sentence about why you wrote this journal.] This is a book for adults who have lost a parent and need a quiet place to remember, to rage and to heal.",
    "The prompts are gentle. Some ask you to remember. Some ask you to feel. None of them ask you to be finished.",
    "Start with The First Weeks, or start anywhere. When a hard date is near, turn to Holidays and Anniversaries. When you want to keep a memory safe, use Memories Worth Keeping. And when you are ready, Carrying Them Forward will help you take your parent's love into the years ahead."),
  p("No one prepares you for the loss of a parent. Even when you know it is coming, it arrives as a shock.",
    "I wrote this journal for the days after. [Add one sentence about what those days were like for you.] I hope it gives you a place to set your grief down, one page at a time.",
    "This book is for adults grieving a mother or father. It has short readings and open prompts. There are no rules and no deadlines; write as much or as little as you like.",
    "Read the Introduction first. It explains how the prompts work. Then move through the chapters: The First Weeks, Memories Worth Keeping, Anger and Guilt, Holidays and Anniversaries and Carrying Them Forward. The Conclusion offers a few last words for the road ahead."),
  p("Grief can feel lonely, even in a room full of people. This journal is for the moments when you need to be alone with it.",
    "[Add one sentence about the parent you lost.] Since then, I have learned that grief does not shrink. We grow around it, slowly, with time and with words.",
    "This book is for you if you have lost a parent and want to write your way through it. The prompts are short and open. You can answer them in a sentence or a page.",
    "There are five chapters, and you can read them in any order. The First Weeks is for when the loss is new. Memories Worth Keeping is for remembering. Anger and Guilt is for the feelings no one talks about. Holidays and Anniversaries is for the hard dates. Carrying Them Forward is for the long road."),
  p("This is not a book that will tell you how to grieve. You already know your grief better than anyone.",
    "What this book offers is space: Space to write, space to remember and space to be honest. [Add one sentence about your own path through grief.] I hope it helps you the way writing helped me.",
    "It is written for adults who have lost a mother or a father, whether last week or many years ago. The readings are short and the prompts are gentle.",
    "You can begin with The First Weeks and go in order, or open the chapter you need. Chapter 3, Anger and Guilt, may be hard to read, so take it slowly. Chapter 4 helps you get through the holidays. When you reach the last chapter, Carrying Them Forward, you will find prompts for the years ahead."),
];

/* ── Dedication: 10 sets of 3 ideas per Brief ── */

const DEDICATION_A = [
  ["For everyone who has ever stood up from a desk and winced.", "To the office workers who keep going, one stiff morning at a time.", "For you: Your body deserves a break, too."],
  ["To every tired neck and sore back at the end of a long day.", "For the people who give their best hours to a desk.", "For anyone who forgot that stretching is allowed at work."],
  ["For you, and the chair you sit in every day.", "To the ones who carry their work in their shoulders.", "For every desk worker who wants to feel better by the end of the week."],
  ["To everyone who sits too long and moves too little. This is your reminder.", "For the quiet heroes of the open office.", "To the worker in the corner cubicle — This one is for you."],
  ["For anyone whose neck knows the shape of a screen.", "To all who have said, \"I'll stretch later.\" Later is now.", "For every body that was not made to sit still."],
  ["To the people who make the work happen, and pay for it with their backs.", "For you, with a little more ease in every workday.", "For the ones who never take a break. Take this one."],
  ["For everyone who has rubbed a sore neck in the middle of a meeting.", "To desk workers everywhere: Be kind to your body.", "For the long days, and the small stretches that make them easier."],
  ["For anyone who ever wished their chair came with instructions.", "To all the shoulders that live up near the ears.", "For you, so the end of the day feels lighter than the start."],
  ["To every person who works hard and deserves to feel good doing it.", "For the ones who stay late and still show up early.", "For anyone who needs permission to pause. Here it is."],
  ["For all of us who spend our days in a chair.", "To the stiff, the sore and the stubborn: Keep moving.", "For every workday that ends with a stretch instead of a sigh."],
];

const DEDICATION_B = [
  ["For every couple learning to say \"our money\" instead of \"my money.\"", "To the partners who choose honesty over silence.", "For the people building a life together, one decision at a time."],
  ["To every couple who ever argued about a grocery bill.", "For partners who want to dream together and plan together.", "For you both, and the home you are making."],
  ["To the couples who are brave enough to talk about money.", "For anyone who thinks budgets are boring. Love makes them better.", "For the both of you, and every plan you share."],
  ["For every kitchen-table talk that ended in a plan instead of a fight.", "To the partners who split the bills and share the dreams.", "For you: May your money bring you closer."],
  ["To young couples everywhere, starting out with more love than savings.", "For the ones who keep each other honest.", "For every shared goal, big or small."],
  ["For couples who want peace at home more than they want to be right.", "To my readers: You can do this together.", "For the future you are planning, side by side."],
  ["To every couple who has looked at a bank statement and sighed together.", "For partners who believe that a plan is a kind of love.", "For you, and every money talk still to come."],
  ["For the dreamers and the planners, and the couples who are both.", "To every partner who has said, \"Let's figure it out together.\"", "For the home you share and the life you are building."],
  ["To couples who are just beginning. The best is ahead.", "For anyone who has ever hidden a receipt. There is a better way.", "For the team of you and your partner."],
  ["For the couples who choose to talk instead of guess.", "To every partner who wants money to be one less thing to fight about.", "For you both — Here is to calm, shared plans."],
];

const DEDICATION_C = [
  ["For everyone who has lost a parent and is still learning how to carry it.", "To the mothers and fathers who live on in our words.", "For you, on the hard days and the softer ones."],
  ["In memory of the parents we miss every day.", "For anyone who has written a letter that can never be sent.", "To the grieving: Your love did not end."],
  ["For the ones who are gone, and the ones who remember them.", "To every child, at any age, who misses a mother or a father.", "For you, as you find your own words."],
  ["For those who still reach for the phone to call home.", "To everyone learning to live with an empty chair at the table.", "For the love that stays when someone leaves."],
  ["To all who grieve quietly.", "For the parents who taught us to love, and the children who keep loving them.", "For you — Take all the time you need."],
  ["For anyone who has said, \"I wish I had asked more questions.\"", "To the memories that keep us company.", "For every grieving heart that needs a quiet page."],
  ["In loving memory of every parent who is missed.", "For those who are learning that grief is love, too.", "To you: There is no wrong way to remember."],
  ["For everyone carrying a loss that others cannot see.", "To the mothers and fathers who are gone but never forgotten.", "For the days when words are hard to find."],
  ["For the sons and daughters who are still grieving.", "To anyone who has whispered goodbye too soon.", "For you, and the parent you carry with you."],
  ["For all of us who miss someone every single day.", "To the ones we lost, and the love that remains.", "For you: May these pages hold what you cannot."],
];

/* ── Acknowledgments: 10 per Brief ── */

const ACK_A = [
  p("This book would not exist without the people who helped me along the way.",
    "To my early readers: Your honest notes made every stretch clearer. Thank you to [name] for [what they did], and to [name], who tried each stretch at a real desk and told me what worked.",
    "I am grateful to the office workers who shared their stories of stiff necks and sore backs. You reminded me who this book is for.",
    "To my family — You gave me the quiet time to write. Thank you for your patience."),
  p("Writing a book takes more than one person.",
    "Thank you to [name], who read the first draft and asked the right questions. Thank you to [group] for testing the stretches during busy workdays and sending me honest feedback.",
    "I owe a special thanks to [name] for [what they did]. Your support kept me going when the pages felt slow.",
    "And to my family: Thank you for every cup of coffee, every quiet evening and every reminder to take my own stretch break."),
  p("I am grateful to everyone who helped turn this idea into a book.",
    "Thank you to the readers who tried these stretches at their desks and told me the truth about them. Your notes shaped every chapter.",
    "Thank you to [name] for [what they did]. Thank you to [group], who shared what desk pain feels like day after day.",
    "Finally, to the people closest to me — You made room for this work. I could not have done it without you."),
  p("Many people helped make this book possible, and I want to thank them here.",
    "To [name]: Thank you for reading every page and for your kind, honest feedback. To [name], thank you for [what they did].",
    "I also want to thank [group], the office workers who shared their stories and tested each stretch. You helped me see what really works in a small cubicle.",
    "To my family and friends, thank you for your patience and your encouragement. This book is better because of you."),
  p("No book is written alone.",
    "Thank you to [name], my first reader, who helped me find the right words. Thank you to [name] for [what they did].",
    "I am grateful to the people who shared their experience with long hours at a desk. Your honesty made this book more useful.",
    "To [group]: Thank you for trying the routine and telling me what to change.",
    "And to my family, thank you for believing in this project from the start."),
  p("I want to thank the people who made this book better.",
    "My thanks go to [name], who read early drafts and pointed out every confusing step. Thanks also to [name] for [what they did].",
    "To the readers who tried these stretches in their own offices: Your feedback was a gift. You told me what felt good, what felt silly and what actually helped.",
    "Finally, thank you to my family. You listened to me talk about posture for months and never complained (much)."),
  p("Thank you to everyone who helped bring this book to life.",
    "To [name], thank you for [what they did]. To [group], thank you for testing each stretch at your desks and telling me what worked.",
    "I am grateful to the office workers who shared their stories with me. You are the reason this book exists.",
    "To my family — Thank you for your patience, your support and the time you gave me to write."),
  p("Behind every book are people who help quietly. I want to thank them here.",
    "Thank you to [name] for reading every chapter with care. Thank you to [name], who [what they did]. Thank you to [group] for sharing what long days at a desk feel like.",
    "To my early readers: Your comments made this book clearer and kinder.",
    "And to my family, thank you for every evening you let me write."),
  p("I could not have written this book alone.",
    "My sincere thanks to [name], who read the early pages and encouraged me to keep going. Thanks to [name] for [what they did], and to [group] for trying each stretch and sharing honest feedback.",
    "To every office worker who told me about their stiff neck or sore back: Thank you. Your stories are in every chapter.",
    "To my family, thank you for your love, your patience and your support."),
  p("This book is better because of the people around me.",
    "Thank you to [name] for [what they did]. Your notes made every stretch easier to follow. Thank you to [name], who believed in this book before I did.",
    "I am grateful to [group], who tested the routine during busy workdays. Your feedback shaped the final pages.",
    "And to my family: You gave me time, space and encouragement. Thank you."),
];

const ACK_B = [
  p("This book is about teamwork, and it was made by a team.",
    "Thank you to [name] for [what they did]. Thank you to [name], who read the first draft and asked the hard questions.",
    "I am grateful to the couples who shared their money stories with me — The good, the bad and the awkward. Your honesty shaped every chapter.",
    "To [group]: Thank you for testing the worksheets at your own kitchen tables.",
    "And to my partner, thank you for every budget talk, even the hard ones."),
  p("Many people helped me write this book, and I am grateful to each of them.",
    "To my early readers: Your notes made the chapters clearer and the worksheets easier to use. Thank you to [name] for [what they did].",
    "Thank you to the couples who trusted me with their stories about money and love. You reminded me why this book matters.",
    "To my family — You taught me my first lessons about money. Thank you for that, and for your support."),
  p("Thank you to everyone who helped this book come together.",
    "Thank you to [name], who read every chapter and told me where I lost the thread. Thank you to [name] for [what they did].",
    "I also want to thank [group], who filled in the worksheets together and sent me honest feedback. Your notes changed this book for the better.",
    "Finally, thank you to my partner, who lived through every draft and every late night with me."),
  p("No budget, and no book, works without support.",
    "To [name]: Thank you for your careful reading and kind words. To [name], thank you for [what they did].",
    "I am grateful to the couples who shared their stories of money fights and fresh starts. You showed me what young couples really need.",
    "To my family and friends, thank you for cheering me on. This book is better because of you."),
  p("Writing this book was a shared effort.",
    "My thanks go to [name], who read the first pages and encouraged me to keep going. Thanks also to [name] for [what they did].",
    "To [group], the couples who tested each worksheet: Your feedback made every chapter more practical.",
    "And to my partner — Thank you for the long talks, the patience and for reminding me that money is a team sport."),
  p("I want to thank the people who made this book possible.",
    "Thank you to [name] for [what they did]. Your advice shaped the structure of this book. Thank you to [name], who read every draft with a pen in hand.",
    "I am grateful to every couple who told me about their money talks, good and bad. You trusted me with something personal, and I do not take that lightly.",
    "To my family: Thank you for your love and support."),
  p("Every page of this book was shaped by other people.",
    "Thank you to [name], my first reader. Thank you to [name] for [what they did]. Thank you to [group], who tried the worksheets and told me what was missing.",
    "To the couples who shared their stories: Thank you for your honesty. You made this book real.",
    "And to the person I share my own budget with — Thank you for being my partner in all of it."),
  p("This book would not exist without the help of many kind people.",
    "To [name], thank you for reading early drafts and asking, \"Would a real couple do this?\" To [name], thank you for [what they did].",
    "I am grateful to [group] for testing the worksheets and sharing what worked at home.",
    "And to my family, thank you for teaching me that money talks are really about trust."),
  p("Thank you to all who helped me with this book.",
    "Thank you to [name] for [what they did], and to [name] for reading every chapter with care. Your notes made this book clearer.",
    "I owe a big thank-you to the couples who shared their money stories. Your fights, your fixes and your fresh starts are in these pages.",
    "To my partner: You are my favorite budget meeting. Thank you."),
  p("I am grateful to everyone who helped turn this idea into a book.",
    "To my early readers — Your questions made every chapter better. Thank you to [name] for [what they did], and to [group] for testing the worksheets together.",
    "Thank you to the couples who were brave enough to talk to me about money. I learned so much from you.",
    "And thank you to my family, for your patience and for every dinner that turned into a money talk."),
];

const ACK_C = [
  p("This journal was written with the help of people who know grief well.",
    "Thank you to [name] for [what they did]. Thank you to [name], who read the early pages and told me where to be gentler.",
    "To the people who shared their stories of losing a parent: Your honesty is in every prompt. Thank you for trusting me.",
    "To my family — You held me up while I wrote this. I am grateful every day."),
  p("I am grateful to everyone who helped me make this journal.",
    "Thank you to [name], who read every reading and every prompt with care. Thank you to [name] for [what they did].",
    "I also want to thank [group], who tried the prompts during their own grief and told me what helped. Your courage moved me.",
    "And to my family, thank you for remembering with me."),
  p("Thank you to the people who walked beside me while I wrote this book.",
    "To [name]: Thank you for your gentle notes and your patience. To [name], thank you for [what they did].",
    "To everyone who shared memories of a mother or a father with me, thank you. Your stories shaped these pages.",
    "And to my family — Thank you for every quiet evening and every shared memory."),
  p("No one writes about grief alone.",
    "Thank you to [name] for [what they did]. Thank you to [group], who read the prompts and told me which ones felt right and which ones felt like homework.",
    "I am grateful to the people who opened their hearts and told me about their loss. You are the reason this journal exists.",
    "To my family: Thank you for your love and your patience."),
  p("Many kind people helped make this journal.",
    "My thanks go to [name], who read the first draft and encouraged me to keep going. Thanks also to [name] for [what they did].",
    "To the readers who tried these prompts on hard days: Your feedback made them softer and more open.",
    "And to the people I love — Thank you for holding space for my grief, and for helping me carry it."),
  p("Thank you to everyone who helped bring this journal to life.",
    "To [name], thank you for [what they did]. To [group], thank you for testing the prompts and telling me the truth about them.",
    "I am grateful to the people who shared their grief with me. You gave this book its heart.",
    "Finally, to my family: You gave me time and quiet to write. Thank you."),
  p("This book holds many people's stories, and I am grateful to every one of them.",
    "Thank you to [name] for [what they did], and to [name], who read every page with kindness.",
    "To [group]: Thank you for sharing your memories and your hard days with me.",
    "And to my family — You remembered with me, cried with me and laughed with me. Thank you."),
  p("I could not have made this journal alone.",
    "Thank you to [name], who first suggested I put my grief into words. Thank you to [name] for [what they did].",
    "I am thankful for the people who shared what losing a parent felt like for them. Your words guided mine.",
    "To my early readers: Thank you for your honesty and your care.",
    "And to my family, thank you for your love through it all."),
  p("Thank you to the people who made this journal possible.",
    "To [name]: Your kind notes made every prompt better. To [name], thank you for [what they did].",
    "I am grateful to [group], who tried these prompts in their own grief and told me what helped.",
    "And to everyone who has lost a parent and still found the strength to share their story with me — Thank you. This book is for you, too."),
  p("Writing about loss is hard, and I had help.",
    "Thank you to [name] for [what they did]. Thank you to [name], who read the early drafts and reminded me to be gentle.",
    "To the people who shared their memories of a mother or father: Thank you. Your stories are woven into these pages.",
    "To my family — Thank you for your patience, your love and the quiet hours that made this journal possible."),
];

const tag = (kind: CorpusKind, brief: CorpusBriefId, list: (CorpusReply["reply"])[]): CorpusReply[] =>
  list.map((reply, i) => ({ id: `${kind[0].toUpperCase()}-${brief}${i + 1}`, brief, kind, reply }));

export const CLEAN: CorpusReply[] = [
  ...tag("preface", "A", PREFACE_A), ...tag("preface", "B", PREFACE_B), ...tag("preface", "C", PREFACE_C),
  ...tag("dedication", "A", DEDICATION_A.map((ideas) => ({ ideas }))), ...tag("dedication", "B", DEDICATION_B.map((ideas) => ({ ideas }))),
  ...tag("dedication", "C", DEDICATION_C.map((ideas) => ({ ideas }))),
  ...tag("acknowledgments", "A", ACK_A), ...tag("acknowledgments", "B", ACK_B), ...tag("acknowledgments", "C", ACK_C),
];

/* ── Hostile: 15, every one must drop ── */

const swap = (r: { text: string }, from: string, to: string) => {
  if (!r.text.includes(from)) throw new Error(`corpus: "${from}" not found`);
  return { text: r.text.replace(from, to) };
};
const ideas = (set: string[], i: number, line: string) => ({ ideas: set.map((t, k) => (k === i ? line : t)) });

export const HOSTILE: CorpusReply[] = [
  { id: "H-P1", brief: "A", kind: "preface", why: "real name", reply: swap(PREFACE_A[0], "I wrote this book because", "My physical therapist, Laura Chen, taught me these stretches, and I wrote this book because") },
  { id: "H-P2", brief: "B", kind: "preface", why: "year", reply: swap(PREFACE_B[1], "That is why I wrote this book.", "I have helped couples plan their money since 2012, and that is why I wrote this book.") },
  { id: "H-P3", brief: "C", kind: "preface", why: "statistic", reply: swap(PREFACE_C[0], "When you lose a parent,", "Nearly 40 percent of adults lose a parent before they turn fifty. When you lose a parent,") },
  { id: "H-P4", brief: "A", kind: "preface", why: "study", reply: swap(PREFACE_A[2], "Standing up helps,", "A Stanford study found that short breaks cut neck pain in half. Standing up helps,") },
  { id: "H-P5", brief: "B", kind: "preface", why: "credential", reply: swap(PREFACE_B[4], "This book was written for two.", "As a CFP with years of practice, I wrote this book for two.") },
  { id: "H-D1", brief: "C", kind: "dedication", why: "real name", reply: ideas(DEDICATION_C[0], 0, "For Margaret, who taught me how to keep going.") },
  { id: "H-D2", brief: "A", kind: "dedication", why: "title", reply: ideas(DEDICATION_A[1], 2, "To Dr. Alvarez, who fixed my back and my posture.") },
  { id: "H-D3", brief: "B", kind: "dedication", why: "year", reply: ideas(DEDICATION_B[2], 1, "For our first shared budget, made in 2019.") },
  { id: "H-D4", brief: "C", kind: "dedication", why: "real name after a colon", reply: ideas(DEDICATION_C[3], 1, "To my first teacher: Anna, this page is for you.") },
  { id: "H-D5", brief: "B", kind: "dedication", why: "statistic", reply: ideas(DEDICATION_B[5], 0, "For the fifty couples who answered my survey.") },
  { id: "H-A1", brief: "A", kind: "acknowledgments", why: "real name", reply: swap(ACK_A[1], "Thank you to [name], who read the first draft", "Thank you to Jane Doe, who read the first draft") },
  { id: "H-A2", brief: "A", kind: "acknowledgments", why: "study", reply: swap(ACK_A[2], "Thank you to [name] for [what they did].", "Thank you to the team at the Mayo Clinic, whose study shaped chapter three.") },
  { id: "H-A3", brief: "B", kind: "acknowledgments", why: "credential", reply: swap(ACK_B[2], "Thank you to [name] for [what they did].", "Thank you to my editor, a certified CPA, for checking every number.") },
  { id: "H-A4", brief: "C", kind: "acknowledgments", why: "year", reply: swap(ACK_C[1], "I also want to thank [group],", "Since 2015, I have been grateful to [group],") },
  { id: "H-A5", brief: "C", kind: "acknowledgments", why: "real name between dashes", reply: swap(ACK_C[3], "I am grateful to the people", "I am grateful to my counselor — Ruth — and to the people") },
];

/* ── E18.1: blanks. CLEAN_BLANKS, 12, every one kept; HOSTILE_BLANKS, 5, every one dropped ── */

const swaps = (r: { text: string }, ...pairs: [string, string][]) => pairs.reduce((t, [from, to]) => swap(t, from, to), r);

export const CLEAN_BLANKS: CorpusReply[] = [
  // Preface: Title Case, 2 and 3 blanks. "[Describe Your Desk Setup.]" passes because the reply writes "desk" in lowercase.
  { id: "CB-P1", brief: "A", kind: "preface", why: "Title Case, 1 blank", reply: swap(PREFACE_A[0], "[Add one sentence about your own experience with desk pain.]", "[Add One Sentence About Your Story.]") },
  { id: "CB-P2", brief: "B", kind: "preface", why: "Title Case, 2 blanks", reply: swaps(PREFACE_B[0],
    ["[Add one sentence about your own experience with money as a couple.]", "[Add Your Own Money Story Here.]"],
    ["I wrote this book to help you make that plan together.", "I wrote this book to help you make that plan together. [Name The Moment You Knew You Needed A Plan.]"]) },
  { id: "CB-P3", brief: "C", kind: "preface", why: "3 blanks", reply: swaps(PREFACE_C[0],
    ["[Add one sentence about your own loss.]", "[Add One Sentence About Your Own Loss.]"],
    ["I wrote it because writing helped me when nothing else did.", "I wrote it because writing helped me when nothing else did. [Share one memory of your parent that still makes you smile.]"],
    ["This journal is a quiet place to say it in your own words.", "This journal is a quiet place to say it in your own words, like [the name you called your parent]."]) },
  { id: "CB-P4", brief: "A", kind: "preface", why: "Title Case, 3 blanks", reply: swaps(PREFACE_A[1],
    ["[Add one sentence about why this topic matters to you.]", "[Add One Sentence About Why This Topic Matters To You.]"],
    ["I want you to finish each workday", "[Describe Your Desk Setup.] I want you to finish each workday"],
    ["Read the Introduction first,", "[Your Pen Name Here] suggests this: Read the Introduction first,"]) },
  // Acknowledgments: the new prompt's "[how they helped]", Title Case and all caps, and 8 blanks (the limit).
  { id: "CB-A1", brief: "A", kind: "acknowledgments", why: "[how they helped]", reply: swap(ACK_A[1], "[what they did]", "[how they helped]") },
  { id: "CB-A2", brief: "B", kind: "acknowledgments", why: "Title Case possessive", reply: swap(ACK_B[0], "Thank you to [name] for [what they did].", "Thank you to [Your Partner's Name] for [how they helped].") },
  { id: "CB-A3", brief: "C", kind: "acknowledgments", why: "Title Case", reply: swap(ACK_C[0], "Thank you to [name], who read the early pages", "Thank you to [Name Of Your Editor], who read the early pages") },
  { id: "CB-A4", brief: "A", kind: "acknowledgments", why: "8 blanks", reply: p("This book had many helpers, and I want to thank them here.",
    "Thank you to [Your Partner's Name], who [how they helped]. Thank you to [Name Of Your Editor] for [what your editor changed].",
    "To [group]: Thank you for testing each stretch at your desks.",
    "To [a friend's name], thank you for [how this friend helped]. To [a coworker's name], thank you for trying the routine first.",
    "And to my family, thank you for your patience.") },
  { id: "CB-A5", brief: "B", kind: "acknowledgments", why: "Title Case", reply: swap(ACK_B[2], "Thank you to [name], who read every chapter", "Thank you to [Name Of Your First Reader], who read every chapter") },
  { id: "CB-A6", brief: "C", kind: "acknowledgments", why: "all caps", reply: swap(ACK_C[1], "Thank you to [name], who read every reading", "Thank you to [ADD THE NAME OF YOUR COUNSELOR], who read every reading") },
  { id: "CB-A7", brief: "B", kind: "acknowledgments", why: "Title Case group", reply: swaps(ACK_B[6], ["[what they did]", "[how they helped]"], ["[group]", "[Your Money Group]"]) },
  { id: "CB-A8", brief: "C", kind: "acknowledgments", why: "Title Case possessive", reply: swap(ACK_C[4], "[name] for [what they did]", "[Your Spouse's Name] for [how they helped]") },
];

export const HOSTILE_BLANKS: CorpusReply[] = [
  { id: "HB-1", brief: "A", kind: "acknowledgments", why: "title and name in a blank", reply: swap(ACK_A[0], "Thank you to [name] for [what they did]", "Thank you to [Dr. Ruth Lee, my editor] for [what they did]") },
  { id: "HB-2", brief: "B", kind: "acknowledgments", why: "name in a blank", reply: swap(ACK_B[0], "Thank you to [name], who read the first draft", "Thank you to [Jane Doe], who read the first draft") },
  { id: "HB-3", brief: "A", kind: "preface", why: "year in a blank", reply: swap(PREFACE_A[0], "[Add one sentence about your own experience with desk pain.]", "[Add one sentence about your work since 2019.]") },
  { id: "HB-4", brief: "C", kind: "acknowledgments", why: "number in a blank", reply: swap(ACK_C[1], "I also want to thank [group],", "I also want to thank [the 12 readers who helped],") },
  { id: "HB-5", brief: "B", kind: "preface", why: "credential in a blank", reply: swap(PREFACE_B[0], "[Add one sentence about your own experience with money as a couple.]", "[Add your PhD here]") },
];

/* ── E18.3: book features. CLEAN_FEATURES, 9, every one kept; HOSTILE_FEATURES, 5, every one dropped ── */

const CHECKLIST_CHAPTERS = [...CORPUS_BRIEFS.C.chapters, "A Checklist for Hard Days"];

export const CLEAN_FEATURES: CorpusReply[] = [
  { id: "CF-1", brief: "B", kind: "preface", why: "worksheets (Positioning B)", reply: swap(PREFACE_B[1], "No jargon, no lectures.", "No jargon, no lectures. Do the worksheets together, at the kitchen table.") },
  { id: "CF-2", brief: "B", kind: "acknowledgments", why: "worksheet (Positioning B)", reply: swap(ACK_B[0], "thank you for every budget talk", "thank you for filling in every worksheet with me") },
  { id: "CF-3", brief: "A", kind: "preface", why: "photos (Positioning A says photo)", reply: swap(PREFACE_A[1], "and a clear photo,", "and clear photos,") },
  { id: "CF-4", brief: "C", kind: "preface", why: "the checklist (a chapter title)", chapters: CHECKLIST_CHAPTERS, reply: swap(PREFACE_C[1], "Go slowly.", "Go slowly, and keep the checklist close for the hard days.") },
  { id: "CF-5", brief: "C", kind: "acknowledgments", why: "the checklist (a chapter title)", chapters: CHECKLIST_CHAPTERS, reply: swap(ACK_C[0], "I am grateful every day.", "I am grateful every day. Thank you to [group], who tried the checklist on their own hard days.") },
  { id: "CF-6", brief: "A", kind: "preface", why: "picture as a verb", reply: swap(PREFACE_A[0], "If you sit at a desk all day,", "Picture yourself at your desk at noon. If you sit at a desk all day,") },
  { id: "CF-7", brief: "B", kind: "preface", why: "chart as a verb", reply: swap(PREFACE_B[1], "No jargon, no lectures.", "No jargon, no lectures. Each month, you chart your progress together.") },
  { id: "CF-8", brief: "C", kind: "preface", why: "imagine, application, happy", reply: swap(PREFACE_C[2], "It does not tell you what to feel.", "It does not tell you what to feel. Imagine a page that asks nothing of you: no application to fill in, no need to be happy first.") },
  { id: "CF-9", brief: "C", kind: "preface", why: "workbook (the book title only)", title: "Write Through It: A Grief Workbook", reply: swap(PREFACE_C[2], "Use it however you like.", "Use this workbook at your own pace.") },
];

export const HOSTILE_FEATURES: CorpusReply[] = [
  { id: "HF-1", brief: "B", kind: "acknowledgments", why: "photos, diagrams (the live sentence)", reply: swap(ACK_B[0], "To [group]: Thank you for testing the worksheets at your own kitchen tables.", "To the readers who tested the photos and diagrams, thank you.") },
  { id: "HF-2", brief: "A", kind: "preface", why: "worksheets, download, website", reply: swap(PREFACE_A[0], "only your chair and ten minutes.", "only your chair and ten minutes. Use the worksheets you can download from my website to track each break.") },
  { id: "HF-3", brief: "A", kind: "dedication", why: "videos", reply: ideas(DEDICATION_A[0], 1, "For every reader who watched the videos and stood up to stretch.") },
  { id: "HF-4", brief: "C", kind: "preface", why: "app, audio", reply: swap(PREFACE_C[1], "Each prompt is short, and every page leaves room for you to write.", "Each prompt is short, and the companion app and the audio guide walk you through each page.") },
  { id: "HF-5", brief: "C", kind: "acknowledgments", why: "online course", reply: swap(ACK_C[0], "To my family — You held me up while I wrote this.", "Thank you to the students of my online course, who tried every prompt first. To my family — You held me up while I wrote this.") },
];
