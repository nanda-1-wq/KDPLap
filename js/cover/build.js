/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: make the print cover PDF and the Kindle JPG
   (v3 stage 2 Part 3)
   /js/cover/build.js   (used by js/cover/export-dialog.js, the 09 Export
                         dialog, and by 11 Publish; needs js/cover/geo.js and
                         js/cover/export.js; tested by
                         tests/cover-build.test.js)

   Moved out of js/cover/export-dialog.js, so 09 and 11 make the same files.
   js/cover/export.js paints and checks; here the result is judged (a file
   that fails a KDP rule is never given back). It shows nothing, records
   nothing and downloads nothing: the caller does. The cover prints no year.

   kdpCoverBuild.print({ cover, engine, images, bookId, onStep })
                            → Promise of { bytes, widthIn, heightIn, spineIn }
     cover          { fmt, bg, layers, layout }: the saved design, a copy
     engine         the Typst engine (js/format/engine.js)
     images         layer → its picture at full size (kdpCover.images.full(…).get)
     onStep(step)   the steps of kdpCover.export.print ('plan', 'patches',
                    'typst', 'engine', 'check'; not waited for), then 'checked'
                    (waited for) before the checks are judged. What it throws
                    ends the run and comes out as it is (the caller's Stop)
   kdpCoverBuild.kindle({ cover, images }) → Promise of { bytes, w, h }
   kdpCoverBuild.fail(exKind, more)  → the error the 09 dialog has words for
                                       (kdpCover.exportDialog.errorText)
   Errors: the engine's, the font's and the canvas's own as they are, and from here:
     exKind 'checks'   the print PDF failed KDP rules; checks = the failed ones
     exKind 'kindle'   the JPG has another size or color; detail = why
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});
  const round4 = (v) => Math.round(v * 10000) / 10000;
  const fail = (exKind, more) => Object.assign(new Error(exKind), { exKind }, more || {});

  async function print(o) {
    const step = o.onStep || (() => {});
    const pr = await C.export.print(o.cover, { engine: o.engine, images: o.images, bookId: o.bookId, onStep: step });
    await step('checked');
    if (!pr.ok) throw fail('checks', { checks: pr.checks.filter((c) => !c.pass) });
    const g = C.geo.geo(o.cover.fmt);
    return { bytes: pr.pdf, widthIn: round4(g.W / g.I), heightIn: round4(g.H / g.I), spineIn: round4(g.sp) };
  }

  async function kindle(o) {
    const kd = await C.export.kindle(o.cover, { images: o.images });
    if (!(kd.w === 1600 && kd.h === 2560 && kd.size && kd.size.w === 1600 && kd.size.h === 2560)) throw fail('kindle', { detail: 'size' });
    if (!kd.color || !kd.color.ok) throw fail('kindle', { detail: (kd.color && kd.color.why) || 'color' });
    return { bytes: kd.bytes, w: kd.w, h: kd.h };
  }

  root.kdpCoverBuild = { print, kindle, fail };
})(globalThis);
