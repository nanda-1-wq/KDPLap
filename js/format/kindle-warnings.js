/* =====================================================
   NicheInk - 08 Format: the Kindle Ready box lines (E13.3, design 41e E)
   /js/format/kindle-warnings.js   (used by js/book-format.js; needs
   kdpEpub and kdpExportBuild, no DOM)

   Moved as is from js/book-format.js (PACKAGE G2 Part 5a, K15, owner B1).
   The lines, only the true ones, in this order: not Final, needs review,
   no pen name, links to other ebook stores (Q8: a warning only). The store
   links are the ones the EPUB really carries (kdpEpub's own reading of the
   text), read once per model.

   S, from js/book-format.js, bound once by create (08 has one screen):
     S.STORE_HOSTS        the short list of other ebook stores
     S.model              a getter: the Final-only export model, always live
     S.sectionHref(id)    the 06 Write link of a section

   kdpKindleWarnings.create(S)   -> { kindleWarnings }
   kindleWarnings()              -> [{ text, link: { href } or { go }, text }]
   ===================================================== */
(function (root) {
  'use strict';
  let S = null;

  /** A link to another ebook store (Q8): the host from the short list, or null. */
  function storeHost(href) {
    let u;
    try { u = new URL(href); } catch (e) { return null; }
    const h = u.hostname.toLowerCase().replace(/\.$/, '');
    if (h === 'play.google.com') return u.pathname.startsWith('/store/books') ? 'play.google.com' : null;
    return S.STORE_HOSTS.find((s) => h === s || h.endsWith(`.${s}`)) || null;
  }

  /** Sections whose EPUB text links to another ebook store: [{ id, where, host }], in book order (one per section). */
  const storeCache = new WeakMap();
  function storeLinks() {
    if (storeCache.has(S.model)) return storeCache.get(S.model);
    const out = [];
    for (const c of S.model.chapters) {
      const where = c.kind === 'intro' ? 'The Introduction' : c.kind === 'conclusion' ? 'The Conclusion' : `Chapter ${c.fileNumber || c.number}`;
      for (const s of c.sections) {
        // The links the EPUB really carries (kdpEpub's own reading of the text).
        const htmls = kdpEpub.blockList(kdpExportBuild.mdBody(s.content)).map((b) => b.html).join('');
        for (const m of htmls.matchAll(/href="([^"]+)"/g)) {
          const host = storeHost(m[1].replace(/&amp;/g, '&'));
          if (host) { out.push({ id: s.id, where, host }); break; }
        }
      }
    }
    storeCache.set(S.model, out);
    return out;
  }

  /** The Kindle Ready box lines (41e E), only the true ones, in this order: not Final, needs review, no pen name, store links. */
  function kindleWarnings() {
    const w = [];
    const nf = [...S.model.notFinal, ...S.model.noText.filter((s) => s.status !== 'final')];
    if (nf.length) {
      w.push({ text: `${nf.length === 1 ? '1 section is' : `${nf.length} sections are`} not Final. The EPUB leaves ${nf.length === 1 ? 'it' : 'them'} out.`,
        link: { href: S.sectionHref(nf[0].id), text: nf.length === 1 ? 'Show it' : 'Show them' } });
    }
    const secs = S.model.needsReview.filter((x) => !x.chapter).length;
    const chs = S.model.needsReview.length - secs;
    if (secs + chs) {
      const what = [secs ? (secs === 1 ? '1 section' : `${secs} sections`) : '', chs ? (chs === 1 ? '1 chapter' : `${chs} chapters`) : ''].filter(Boolean).join(' and ');
      w.push({ text: `${what} ${secs + chs === 1 ? 'needs' : 'need'} review in 07 Quality Control.`, link: { go: 7, text: 'See results' } });
    }
    if (!String((S.model.book && S.model.book.pen_name) || '').trim()) {
      w.push({ text: 'No pen name. The EPUB will have no author, and KDP needs it to match your title setup.', link: { go: 1, text: 'Add a pen name' } });
    }
    const sl = storeLinks();
    if (sl.length) {
      const f = sl[0];
      const text = sl.length === 1
        ? `${f.where} links to another ebook store (${f.host}). KDP may remove links like this.`
        : `${sl.length} sections link to other ebook stores (${[...new Set(sl.map((x) => x.host))].join(', ')}), first in ${f.where}. KDP may remove links like this.`;
      w.push({ text, link: { href: S.sectionHref(f.id), text: 'Go to the section' } });
    }
    return w;
  }

  root.kdpKindleWarnings = {
    create(s) { S = s; return { kindleWarnings }; }
  };
})(globalThis);
