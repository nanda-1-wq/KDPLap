// NicheInk · 08 Format · the print interior (E13.1, template t1).
// /js/format/book.typ, imported by the main.typ that js/format/md2typst.js
// writes. Typst 0.14.2 (typst.ts 0.7.0). From the E13.0 proof template.
//
// Page: the Brief's trim (group A: 5 x 8, 5.25 x 8, 5.5 x 8.5, 6 x 9 in;
// E13.2b: also 8 x 10 and 8.5 x 11 in).
// Margins are mirrored. Up to 6 x 9: 0.75 in inside, 0.5 in outside, 0.75 in
// top and bottom (MARGIN). KDP's minimum is 0.375 in inside for 24 to 150
// pages and 0.25 in outside; 0.75 in inside is enough up to 700 pages.
// E13.2b (STOP 1, layout A): the large trims get wider margins and type
// x 1.1, so the text is 5.5 in wide. The margins and the scale come from
// kdpFormatRules.layout(trim) through book(margin:, type-scale:); every size in
// pt below is multiplied by the scale (1 up to 6 x 9: the same bytes).
//
// Order: title page (right-hand), copyright (left-hand), contents (right-hand),
// the body (page 1 is a right-hand page), About the author, Also by.
// Front matter, chapter first pages and blank pages have no header and no
// page number. With "recto start" on, every chapter starts on a right-hand
// page. Running header: the header title (or the book title) on left-hand
// pages, the chapter title on right-hand pages, cut with "…" to fit.
// The page count is made even with one blank page at the end.
// No date in the PDF (`date: none`): the same inputs give the same bytes.
//
// Markers (metadata with a label) let the header, the contents and the
// checks read the layout back:
//   <part-start>  first page of each chapter (value: title, toc, page)
//   <part-end>    end of the front matter and of each chapter (value: page)
//   <content-end> the last page before the even-count padding
//   <last-page>   the final page (the engine's page count)
//   <headings>    every heading: level, page, top position
//   <typst-version> the Typst version that compiled the book

#import "/droplet.typ": dropcap

// The four styles. Sizes and leading are set so the words per page stay
// within 10% of each other (measured in tests/browser/format/t-engine-real.mjs).
// Modern is the E13.0 proof's body (Source Serif 4, 11 pt, 0.62 em).
#let STYLES = (
  classic: (body: "EB Garamond", head: "EB Garamond", size: 12pt, leading: 0.63em, head-weight: "bold"),
  modern: (body: "Source Serif 4", head: "Source Sans 3", size: 11pt, leading: 0.62em, head-weight: "bold"),
  clean: (body: "Literata", head: "Literata", size: 10.5pt, leading: 0.70em, head-weight: "bold"),
  warm: (body: "Lora", head: "Lora", size: 10.5pt, leading: 0.73em, head-weight: "bold"),
)

#let MARGIN = (inside: 0.75in, outside: 0.5in, top: 0.75in, bottom: 0.75in)

// Set once by book(); read by the header, the chapter openings and the drop cap.
#let geo = state("nicheink-geo", (width: 6in, height: 9in, style: STYLES.modern, running: true, header-title: "", margin: MARGIN, sc: 1))

// Page p (physical) is blank when a part ended before it and the next part starts after it.
#let is-blank(p) = {
  let starts = query(<part-start>).map(m => m.location().page())
  let ends = query(<part-end>).map(m => m.location().page())
  ends.any(e => e < p and starts.filter(s => s > e).all(s => s > p))
}

#let is-front(p) = {
  let front = query(<part-end>)
  front.len() == 0 or p <= front.first().location().page()
}

#let is-part-start(p) = query(<part-start>).any(m => m.location().page() == p)

#let quiet(p) = is-front(p) or is-blank(p) or is-part-start(p)

// The longest start of s (by grapheme) that fits in w, with "…". Needs context.
#let fit(s, w) = {
  if measure(s).width <= w { return s }
  let cs = s.clusters()
  let lo = 0
  let hi = cs.len()
  while lo < hi {
    let mid = calc.quo(lo + hi + 1, 2)
    if measure(cs.slice(0, mid).join().trim(at: end) + "…").width <= w { lo = mid } else { hi = mid - 1 }
  }
  if lo == 0 { "…" } else { cs.slice(0, lo).join().trim(at: end) + "…" }
}

#let header() = context {
  let g = geo.get()
  if not g.running { return none }
  let p = here().page()
  if quiet(p) { return none }
  set text(font: g.style.head, size: 8pt * g.sc, tracking: 0.08em, hyphenate: false)
  let w = g.width - g.margin.inside - g.margin.outside
  if calc.even(p) {
    align(left, fit(upper(g.header-title), w))
  } else {
    let starts = query(<part-start>).filter(m => m.location().page() <= p)
    if starts.len() > 0 { align(right, fit(upper(starts.last().value.title), w)) }
  }
}

#let footer() = context {
  let p = here().page()
  if quiet(p) { return none }
  let g = geo.get()
  set text(size: 9pt * g.sc)
  align(center, counter(page).display("1"))
}

// A chapter (or Introduction, Conclusion, About the author, Also by).
//   label  "Chapter 2", "2" or none (shown above the title)
//   title  the title as markup; plain: the same as a string (header)
//   toc    the contents line as markup, or none (not in the contents)
//   recto  start on a right-hand page
#let chapter(label: none, title: [], plain: "", toc: none, recto: true, body) = {
  pagebreak(to: if recto { "odd" } else { none }, weak: true)
  context [#metadata((title: plain, toc: toc, page: here().page())) <part-start>]
  context {
    let g = geo.get()
    // The chapter title one third down the page.
    v(g.height / 3 - g.margin.top - 0.3in)
    if label != none {
      align(center, text(font: g.style.head, size: 0.82em, tracking: 0.14em, hyphenate: false, upper(label)))
      v(0.12in)
    }
  }
  heading(level: 1, title)
  body
  context [#metadata(here().page()) <part-end>]
}

// The first paragraph of a chapter with a drop cap (print only). Three lines high.
#let drop(body) = dropcap(height: 3, gap: 0.06in, justify: true, body)

// The paragraph right after a drop cap: Typst does not indent a paragraph that
// follows a block, so its indent is set here (the same 0.25 in as the book).
#let after-drop(body) = par(first-line-indent: (amount: 0.25in, all: true), body)

// Also by: the writer's other books, in print order.
#let also-by-list(books) = {
  set par(first-line-indent: 0pt, justify: false)
  set align(center)
  for b in books {
    block(above: 1.1em, ({
      text(style: "italic", b.title)
      if b.subtitle != none { linebreak(); text(size: 0.85em, b.subtitle) }
    }))
  }
}

// E17: dedication or epigraph, alone on its page, centered, one third down. Front matter: no header, no number.
#let quiet-page(body) = context {
  let g = geo.get()
  set par(first-line-indent: 0pt, justify: false)
  set align(center)
  v(g.height / 3 - g.margin.top - 0.3in)
  body
}

// E17: foreword or preface. Front matter (Q-3): no header, no number, and the
// contents shows it without a page number. No <part-start>: is-front() reads
// the first <part-end>, which must stay the end of the front matter.
#let front-part(title, body) = {
  context [#metadata((toc: title)) <front-start>]
  context {
    let g = geo.get()
    v(g.height / 3 - g.margin.top - 0.3in)
  }
  heading(level: 1, title)
  body
}

#let contents(sections: false) = context {
  let g = geo.get()
  set par(first-line-indent: 0pt, justify: false)
  v(g.height / 3 - g.margin.top - 0.3in)
  align(center, text(font: g.style.head, size: 1.45em, weight: g.style.head-weight, hyphenate: false, [Contents]))
  v(0.3in)
  let items = query(selector(<part-start>).or(<front-start>).or(heading.where(level: 2)))
  for it in items {
    let page = counter(page).at(it.location()).first()
    let line(body, indent) = block(above: if indent == 0pt { 0.85em } else { 0.45em }, pad(left: indent,
      box(width: 100%)[#body #box(width: 1fr, repeat[.#h(3pt)]) #str(page)]))
    if it.func() == metadata and it.label == <front-start> {
      block(above: 0.85em, it.value.toc)
    } else if it.func() == metadata {
      if it.value.toc != none { line(it.value.toc, 0pt) }
    } else if sections and not is-front(it.location().page()) {
      line(text(size: 0.92em, it.body), 0.25in)
    }
  }
}

#let book(
  style: "modern",
  trim: (w: 6, h: 9),
  margin: MARGIN, type-scale: 1,
  title: [], plain-title: "", subtitle: none, author: none, plain-author: none,
  copyright: [], isbn: none,
  title-page: true, copyright-page: true, contents-page: true, contents-sections: false,
  running-header: true, header-title: none,
  about: none, about-recto: true,
  also-by: (), also-by-title: [Also by], also-by-plain: "Also by",
  // E17 book parts: markup, or none when the part is not in the file. review: (title, plain, body).
  dedication: none, epigraph: none, foreword: none, preface: none, acknowledgments: none, review: none,
  // E19: the References entries (markup each), in the server's order; () when the part is not in the file.
  references: (),
  body,
) = {
  let st = STYLES.at(style)
  let sc = type-scale
  let width = trim.w * 1in
  let height = trim.h * 1in
  set document(title: plain-title, author: if plain-author != none { plain-author } else { () }, date: none)
  set page(
    width: width,
    height: height,
    margin: margin,
    binding: left,
    header: header(),
    footer: footer(),
    header-ascent: 35%,
    footer-descent: 35%,
  )
  set text(font: st.body, size: st.size * sc, lang: "en", hyphenate: true)
  set par(justify: true, leading: st.leading, spacing: st.leading, first-line-indent: 0.25in)
  set list(indent: 0.15in, body-indent: 0.5em)
  set enum(indent: 0.15in, body-indent: 0.5em)
  set quote(block: true)
  show quote.where(block: true): it => pad(left: 0.25in, right: 0.25in, top: 0.3em, bottom: 0.3em, it.body)
  show list: set block(spacing: 0.9em)
  show enum: set block(spacing: 0.9em)

  show heading: set text(font: st.head, weight: st.head-weight, hyphenate: false)
  show heading: set par(justify: false, first-line-indent: 0pt)
  show heading.where(level: 1): it => block(width: 100%, below: 0.42in, align(center, text(size: 1.7em, it.body)))
  show heading.where(level: 2): set text(size: 1.16em)
  show heading.where(level: 2): set block(above: 1.6em, below: 0.8em)
  show heading.where(level: 3): set text(size: 1.04em, style: "italic")
  show heading.where(level: 3): set block(above: 1.3em, below: 0.7em)
  show heading.where(level: 4): set text(size: 1em)
  show link: underline

  geo.update((width: width, height: height, style: st, running: running-header,
    header-title: if header-title != none { header-title } else { plain-title }, margin: margin, sc: sc))

  // ── Front matter: no header, no number ──
  let front = false
  if title-page {
    set par(first-line-indent: 0pt, justify: false)
    v(height * 0.18)
    align(center, text(font: st.head, size: 24pt * sc, weight: st.head-weight, hyphenate: false, title))
    if subtitle != none {
      v(0.25in)
      align(center, text(size: 12.5pt * sc, style: "italic", hyphenate: false, subtitle))
    }
    if author != none {
      v(1fr)
      align(center, text(font: st.head, size: 13pt * sc, author))
      v(0.6in)
    }
    front = true
  }
  // Copyright page (left-hand when the title page is on), text at the foot.
  if copyright-page {
    if front { pagebreak() }
    set par(first-line-indent: 0pt, justify: false)
    set text(size: 8.5pt * sc)
    v(1fr)
    copyright
    if isbn != none { parbreak(); [ISBN #isbn] }
    front = true
  }
  // E17: dedication, then epigraph, each on its own right-hand page.
  for part in (dedication, epigraph) {
    if part != none {
      if front { pagebreak(to: "odd") }
      quiet-page(part)
      front = true
    }
  }
  // Contents (right-hand). Page numbers are body page numbers.
  if contents-page {
    if front { pagebreak(to: "odd") }
    contents(sections: contents-sections)
    front = true
  }
  // E17: foreword, then preface, each from a right-hand page, still front matter.
  for (t, part) in (([Foreword], foreword), ([Preface], preface)) {
    if part != none {
      if front { pagebreak(to: "odd") }
      front-part(t, part)
      front = true
    }
  }
  context [#metadata(here().page()) <part-end>]

  // ── Body: page 1 is a right-hand page ──
  if front { pagebreak(to: "odd") }
  counter(page).update(1)
  set heading(outlined: true)
  body

  // ── Back matter ──
  if acknowledgments != none {
    chapter(title: [Acknowledgments], plain: "Acknowledgments", toc: [Acknowledgments], recto: about-recto, acknowledgments)
  }
  if references.len() > 0 {
    // E19 (design 90): one paragraph per source, hanging indent, ragged right, one step smaller
    // (the quote size), a small space between entries. Heading and Contents line as Acknowledgments.
    // STOP 2b (Q3): no hyphenation here only, so a name or a title never breaks; a URL still breaks
    // after / . and its own hyphens, with nothing added.
    chapter(title: [References], plain: "References", toc: [References], recto: about-recto, {
      set par(hanging-indent: 0.25in, first-line-indent: 0pt, justify: false, spacing: st.leading + 0.45em)
      set text(size: 0.92em, hyphenate: false)
      for r in references { par(r) }
    })
  }
  if about != none {
    chapter(title: [About the author], plain: "About the author", toc: [About the author], recto: about-recto, {
      set par(first-line-indent: 0pt)
      about
    })
  }
  if review != none {
    chapter(title: review.title, plain: review.plain, toc: none, recto: about-recto, {
      // A short fixed message: ragged right, no hyphen ("re-view"), and 0.75em more
      // between its paragraphs than between its lines (as p.bio in the EPUB, design 81).
      set par(first-line-indent: 0pt, justify: false, spacing: st.leading + 0.75em)
      set text(hyphenate: false)
      review.body
    })
  }
  if also-by.len() > 0 {
    chapter(title: also-by-title, plain: also-by-plain, toc: none, recto: about-recto, also-by-list(also-by))
  }

  // ── Even page count, then the markers the checks read ──
  context [#metadata(here().page()) <content-end>]
  // Test the marker's page, not here(): here() would move to the new page
  // once the break is added, and the odd page would then confirm itself.
  context {
    let end = query(<content-end>)
    if end.len() > 0 and calc.odd(end.first().location().page()) { pagebreak() }
  }
  context [#metadata(here().page()) <last-page>]
  context [#metadata(query(heading).map(h => (
    level: h.level,
    page: h.location().page(),
    y: h.location().position().y.pt(),
  ))) <headings>]
  [#metadata(str(sys.version)) <typst-version>]
}
