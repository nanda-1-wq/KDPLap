/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: the cover on a picture (v3 stage 3, Part 4)
   /js/aplus/cover-part.js   (layout pure; draw needs a canvas)

   A picture never holds a copy of the cover. Its marker layer { type: 'image', part: 'cover', look } names the
   live 09 cover, and this file draws the cover's front into the marker's box at export time, in a look:
     flat       the front, fitted in the box
     standing   the front with a narrow spine side on its left and a soft shadow under it (no perspective warp:
                design 99 draws the front square on)
     devices    a paperback, a tablet and a phone, standing on one line; each screen shows the Kindle front
                (09's kdpCover.kindle.plan and paint, the same picture as the Kindle JPG), at 1 : 1.6
   The shadow, the spine shade and the device frames are drawing on the picture, as 09's canvas marks are.

   kdpAplus.coverPart
     front(fmt)                    → { x, y, w, h } of the front trim in 09's cover px (from kdpCover.geo)
     layout(look, box, aspect)     → the parts' boxes inside box (aspect: front w / h), or null for an unknown look
     draw(ctx, layer, cover, images, scale)   (browser) paints the marker; scale: canvas px per picture px
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = root.kdpCover;
  const A = (root.kdpAplus = root.kdpAplus || {});

  const SPINE = 0.07;    // the spine side, as a share of the front's width
  const SHADOW = 0.03;   // the shadow's half height, as a share of the box height
  const SCREEN = 1.6;    // the Kindle screen, h / w (09 kindle SIZE 1600 x 2560)

  function front(fmt) {
    const g = C.geo.geo(fmt);
    return { x: g.foldR, y: g.b, w: g.trimW, h: g.trimH };
  }

  function flat(box, aspect) {
    const w = Math.min(box.w, box.h * aspect), h = w / aspect;
    return { front: { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h } };
  }

  function standing(box, aspect) {
    const ry = box.h * SHADOW, room = box.h - 2 * ry;
    const w = Math.min(box.w / (1 + SPINE), room * aspect), h = w / aspect, sp = w * SPINE;
    const x = box.x + (box.w - w * (1 + SPINE)) / 2 + sp, y = box.y + room - h;
    return {
      front: { x, y, w, h },
      spine: [[x - sp, y + sp * 0.5], [x, y], [x, y + h], [x - sp, y + h - sp * 0.5]],
      shadow: { cx: x + w / 2 - sp / 2, cy: y + h + ry * 0.8, rx: (w + sp) * 0.55, ry },
    };
  }

  /** A device of height h: its frame and its 1 : 1.6 screen, with a bezel of share b. */
  function device(h, b) {
    const bz = h * b, sh = h - 2 * bz, sw = sh / SCREEN;
    return { w: sw + 2 * bz, h, bz, sw, sh };
  }

  function devices(box, aspect) {
    // at a book height of 1: the parts and the gaps, then scaled to fit the box
    const T = device(0.84, 0.045), Ph = device(0.6, 0.06), gap = 0.07;
    const total = aspect + gap + T.w + gap + Ph.w;
    const H = Math.min(box.h, box.w / total), bottom = box.y + box.h;
    let x = box.x + (box.w - total * H) / 2;
    const place = (d) => {
      const frame = { x, y: bottom - d.h * H, w: d.w * H, h: d.h * H };
      x += frame.w + gap * H;
      return { frame, screen: { x: frame.x + d.bz * H, y: frame.y + d.bz * H, w: d.sw * H, h: d.sh * H }, radius: d.bz * H * 1.6 };
    };
    const book = { front: { x, y: bottom - H, w: aspect * H, h: H } };
    x += book.front.w + gap * H;
    return { book, tablet: place(T), phone: place(Ph) };
  }

  function layout(look, box, aspect) {
    if (look === 'flat') return flat(box, aspect);
    if (look === 'standing') return standing(box, aspect);
    if (look === 'devices') return devices(box, aspect);
    return null;
  }

  // ── drawing (browser) ──
  const scaled = (r, k) => ({ x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k });

  /** The cover's front into r (canvas px), clipped to it. */
  function paintFront(ctx, cover, r, images) {
    const f = front(cover.fmt), s = r.w / f.w;
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.fillStyle = cover.bg; ctx.fillRect(r.x, r.y, r.w, r.h);
    C.render.paint(ctx, cover, { scale: s, x0: f.x - r.x / s, y0: f.y - r.y / s, images, bg: false });
    ctx.restore();
  }

  function shade(ctx, r, alpha) {
    const g = ctx.createLinearGradient(r.x, 0, r.x + r.w * 0.08, 0);
    g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w * 0.08, r.h);
  }

  function shadow(ctx, cx, cy, rx, ry) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function roundRect(ctx, r, rad) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(r.x, r.y, r.w, r.h, rad);
    else ctx.rect(r.x, r.y, r.w, r.h);
  }

  /** The Kindle front on one screen: 09's own Kindle picture, drawn on its own canvas, then let go. */
  function screen(ctx, cover, r, images) {
    const w = Math.max(1, Math.round(r.w)), h = Math.max(1, Math.round(r.h));
    const cv = C.render.canvas(w, h);
    C.kindle.paint(cv.getContext('2d'), cover, { w, h }, images);
    ctx.drawImage(cv, r.x, r.y, r.w, r.h);
    cv.width = 0; cv.height = 0;
  }

  function draw(ctx, layer, cover, images, scale) {
    if (!cover || !cover.fmt) return false;
    const f = front(cover.fmt), k = scale || 1;
    const parts = layout(layer.look, { x: layer.x, y: layer.y, w: layer.w, h: layer.h }, f.w / f.h);
    if (!parts) return false;
    ctx.save();
    ctx.globalAlpha = (layer.op == null ? 100 : layer.op) / 100;
    if (layer.look === 'flat') paintFront(ctx, cover, scaled(parts.front, k), images);
    if (layer.look === 'standing') {
      const sh = parts.shadow, fr = scaled(parts.front, k);
      shadow(ctx, sh.cx * k, sh.cy * k, sh.rx * k, sh.ry * k);
      ctx.beginPath();
      parts.spine.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)));
      ctx.closePath();
      ctx.fillStyle = cover.bg; ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
      paintFront(ctx, cover, fr, images);
      shade(ctx, fr, 0.18);
    }
    if (layer.look === 'devices') {
      const b = scaled(parts.book.front, k);
      shadow(ctx, b.x + b.w / 2, b.y + b.h, b.w * 0.6, b.h * 0.025);
      paintFront(ctx, cover, b, images);
      shade(ctx, b, 0.18);
      for (const d of [parts.tablet, parts.phone]) {
        const fr = scaled(d.frame, k);
        shadow(ctx, fr.x + fr.w / 2, fr.y + fr.h, fr.w * 0.6, fr.h * 0.025);
        ctx.fillStyle = '#1C1C1A'; roundRect(ctx, fr, d.radius * k); ctx.fill();
        screen(ctx, cover, scaled(d.screen, k), images);
      }
    }
    ctx.restore();
    return true;
  }

  A.coverPart = { SPINE, SHADOW, SCREEN, front, layout, draw };
})(globalThis);
