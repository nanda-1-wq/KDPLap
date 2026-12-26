// Step 06 Write, E18 Part 3 (designs 85, 85b, 86, 87): the AI start of an empty book part.
// The button and its cost line on an empty Preface, Dedication and Acknowledgments only (never on Foreword,
// Epigraph, About the author, Review request or Also by, never when the part has text); typing hides it at
// once; the gray states (positioning not locked with Open 03, the monthly limit with its date); the request
// (ids only); the writing state with the editor read only; the Preface card (title, words, scrolling text,
// blanks, amber note, Reject / Accept); the Dedication ideas (Use this, None of these, the cost line); the
// errors with Close / Try again (ai_new_facts, its own words for Dedication and Acknowledgments, no connection, the limits); Accept (apply_part_draft, source
// ai_draft, an empty Final part back to Draft); the C2 refusals (exact words, card closed, no new version,
// button back); N3 (ai_bad_shape from the server or a reply in the wrong form, amber; ai_unavailable and an
// unknown code stay red "did not respond"); 06 at 1287 x 728 with no page scroll.
// Run: tests/browser/run.sh write t-e18-draft.js
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (cond, msg) => log.push(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  const st = globalThis.__store;
  const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';
  const g = (fn, arg) => page.evaluate(fn, arg);
  const until = async (fn, arg, ms = 4000) => { try { await page.waitForFunction(([src, a]) => { try { return (0, eval)(`(${src})`)(a); } catch (e) { return false; } }, [fn.toString(), arg], { timeout: ms }); return true; } catch (e) { return false; } };
  const part = (k) => st.partOf(W1, k);
  const versionsOf = (k) => st.parts.versions.filter((v) => v.part_id === part(k).id).sort((a, b) => a.version_no - b.version_no);
  const writes = (t) => st.writes.filter((w) => w.table === t || w.fn === t);
  const text = (sel) => g((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
  const live = () => g(() => [...document.querySelectorAll('[data-live], [aria-live]')].map((e) => e.textContent).join(' | '));
  const reqs = () => g(() => window.__drf.requests.map((r) => r.body));
  const reply = (status, body) => g(([s, b]) => window.__drf.reply(s, b), [status, body]);
  const cardKind = () => g(() => (document.querySelector('[data-draft-card]') || { dataset: {} }).dataset.draftCard || '');
  const waitCard = (k) => until((k) => (document.querySelector('[data-draft-card]') || {}).dataset?.draftCard === k, k);
  /** The error card's two lines: the bold one, then the rest. */
  const errWords = () => g(() => { const n = document.querySelector('[data-draft-card="error"] .wr-draft-note span'); const b = n.querySelector('strong').textContent; return [b, n.textContent.slice(b.length).trim()]; });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  globalThis.__modes.parts = 1;
  const open = async (k, w = 1440, h = 900) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&part=${part(k).id}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector(['review_request', 'also_by'].includes(k) ? '[data-sec-title]' : '[data-editor]', { timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
  };
  /** The slot as the writer sees it. */
  const slot = () => g(() => {
    const s = document.querySelector('[data-draft]');
    const b = document.querySelector('[data-draft-start]');
    const ed = document.querySelector('[data-editor]');
    const t = (sel) => { const e = document.querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
    return { shown: !!s && !s.hidden, btn: b ? b.textContent.trim() : null, off: !!b && b.disabled, cost: t('.wr-draft-start .wr-draft-cost'),
      under: t('.wr-draft-start .wr-draft-under'), why: t('.wr-draft-why'), edShown: !!ed && getComputedStyle(ed).display !== 'none',
      edRo: !!ed && ed.getAttribute('contenteditable') === 'false', focus: document.activeElement ? (document.activeElement.getAttribute('data-draft-start') !== null ? 'start' : document.activeElement.tagName) : '' };
  });
  let sgn = 0;
  /** A suggestion row (as the server saves it), then its reply. */
  const draftReply = async (k, out, extra = {}) => {
    const id = `5d000000-0000-4000-8000-${String(++sgn).padStart(12, '0')}`;
    const ideas = Array.isArray(out) ? out : null;
    st.parts.suggestions[id] = { id, part_id: part(k).id, action: 'ai_draft', selection: '', output: ideas ? ideas.join('\n') : out, notes: ideas ? { ideas } : {}, used_at: null, created_at: new Date().toISOString(), ...extra };
    await reply(200, ideas ? { stage: 'part_draft', suggestionId: id, kind: k, ideas } : { stage: 'part_draft', suggestionId: id, kind: k, text: out, words: st.count(out) });
    return id;
  };
  const ask = async () => {
    const n = (await reqs()).length;
    await page.click('[data-draft-start]');
    await until((n) => window.__drf.requests.length === n + 1, n);
    return (await reqs()).slice(-1)[0];
  };
  const PREFACE = 'This book is for adults who study while they work.\n\n[Add one sentence about your own experience with studying while working.]\n\nMost study advice is written for full-time students. This book starts from your real day.\n\n'
    + Array.from({ length: 8 }, (_, i) => `Paragraph ${i + 1} gives one small habit that fits into the gaps you already have, a few focused minutes at a time.`).join('\n\n')
    + '\n\n[Add one sentence about what you hope the reader gains from this book.]';
  const IDEAS = ['For every adult who studies after a long day. Your small steps count.', 'To the learners who open their notes when they are tired, and do it anyway.', 'For anyone who thought it was too late to learn. It is not.'];
  const ACK = 'Thank you to [name], who [what they did]. Your support made this book possible.\n\nThank you to [group] for sharing your stories with me.';

  for (const k of ['preface', 'dedication', 'acknowledgments', 'foreword', 'epigraph', 'about_author', 'review_request', 'also_by']) part(k).enabled = true;
  st.penBio = '';   // About the author opens empty (no bio): still no button

  /* ══ No button on the other parts, even empty ══ */
  for (const k of ['foreword', 'epigraph', 'about_author', 'review_request', 'also_by']) {
    await open(k);
    const s = await slot();
    ok(!s.shown && s.btn === null, `${k}: no AI button (${JSON.stringify(s.btn)})`);
  }

  /* ══ Gray: positioning not locked ══ */
  const lockedAt = st.books[W1].pos.locked_at;
  st.books[W1].pos.locked_at = null;
  await open('preface');
  let s = await slot();
  ok(s.shown && s.btn === 'Write a first draft' && s.off && s.cost === '' && s.under === '', `positioning: the button is gray, no cost line, no under-text (${JSON.stringify(s)})`);
  ok(s.why === 'Lock your Positioning in 03 first. Open 03', `positioning: the reason line (${s.why})`);
  ok(await g(() => { const a = document.querySelector('.wr-draft-why a'); return !!a && a.dataset.goStep === '3' && /step=3/.test(a.getAttribute('href')) && document.querySelector('[data-draft-start]').getAttribute('aria-describedby') === 'wrDraftWhy'; }), 'positioning: Open 03 goes to step 3; the button is described by the line');
  await page.click('[data-draft-start]', { force: true });
  await page.waitForTimeout(200);
  ok((await reqs()).length === 0, 'positioning: a click on the gray button sends nothing');
  st.books[W1].pos.locked_at = lockedAt;

  /* ══ Gray: the monthly limit ══ */
  st.usage = { month_start: '2026-11-01T00:00:00+00:00', resets: '2026-12-01T00:00:00+00:00', limit: 2000000, tokens: 2000000, by_stage: [{ stage: 'section_write', model: 'claude-sonnet-5-5', calls: 90, input: 1800000, output: 200000 }] };
  await open('preface');
  await until(() => !!document.querySelector('.wr-draft-why'));
  s = await slot();
  ok(s.off && s.why === 'You have used your AI for this month. It resets on December 1.' && s.cost === '', `limit: gray, the reason line with the date (${s.why})`);
  st.usage = null;

  /* ══ Preface: the button, typing hides it at once ══ */
  await open('preface');
  s = await slot();
  ok(s.shown && s.btn === 'Write a first draft' && !s.off && s.cost === 'Uses AI · about 1 cent', `preface: the button and the cost line (${s.btn} · ${s.cost})`);
  ok(s.under === 'A first draft from your Brief and locked Positioning. You read and edit it before it goes in the book.', `preface: the under-text (${s.under})`);
  ok(s.edShown && !s.edRo && await g(() => document.querySelector('[data-editor]').classList.contains('is-empty')), 'preface: the editor shows its gray hint above the button');
  const geo = await g(() => { const e = document.querySelector('[data-editor]').getBoundingClientRect(); const b = document.querySelector('[data-draft-start]').getBoundingClientRect(); return { gap: b.top - e.bottom, h: b.height, left: b.left - e.left }; });
  ok(geo.gap >= 0 && geo.gap <= 40 && geo.h >= 44, `preface: the button sits under the hint, 44 px high (gap ${Math.round(geo.gap)}, h ${geo.h})`);
  await page.click('[data-editor]');
  await page.keyboard.type('Thanks');
  s = await slot();
  ok(!s.shown && s.btn === null, 'typing hides the button at once');
  // E18.1 item 7 (live note 7): one word is "1 word", never "1 words".
  ok(await until(() => document.querySelector('[data-words]').textContent.trim() === '1 word'), `footer: "1 word" (${await text('[data-words]')})`);
  await page.keyboard.type(' all');
  ok(await until(() => document.querySelector('[data-words]').textContent.trim() === '2 words'), `footer: "2 words" (${await text('[data-words]')})`);
  for (let i = 0; i < 'Thanks all'.length; i++) await page.keyboard.press('Backspace');
  s = await slot();
  ok(s.shown && s.btn === 'Write a first draft', 'an empty part again: the button is back');
  await page.waitForTimeout(1000);   // the draft autosave of the typed and deleted letter

  /* ══ Writing, then ai_new_facts ══ */
  let req = await ask();
  ok(JSON.stringify(Object.keys(req).sort()) === '["bookId","partId","stage"]' && req.stage === 'part_draft' && req.bookId === W1 && req.partId === part('preface').id, `request: ids only (${JSON.stringify(req)})`);
  ok(await cardKind() === 'writing' && await text('[data-draft-card="writing"]') === 'Writing a first draft… This takes a few seconds.', `writing: the line (${await text('[data-draft-card]')})`);
  s = await slot();
  const lockedUi = await g(() => ({ tools: [...document.querySelectorAll('.wr-tools [data-cmd]')].every((b) => b.disabled), status: document.querySelector('[data-status]').disabled }));
  ok(!s.edShown && s.edRo && lockedUi.tools && lockedUi.status, `writing: the editor is hidden and read only, tools and Status off (${JSON.stringify(lockedUi)})`);
  ok(await g(() => document.activeElement && document.activeElement.matches('[data-draft-card="writing"]')), 'writing: the focus is on the writing card');
  await reply(502, { error: 'ai_new_facts' });
  await waitCard('error');
  let ew = await errWords();
  ok(ew[0] === 'The draft added facts that are not in your Brief, so we didn’t show it.' && ew[1] === 'Your text is safe. This attempt was not counted in your usage.', `ai_new_facts: the words (${ew.join(' / ')})`);
  ok(await g(() => [...document.querySelectorAll('[data-draft-card="error"] button')].map((b) => b.textContent.trim()).join(',')) === 'Close,Try again', 'ai_new_facts: Close and Try again');
  ok(await g(() => document.activeElement && document.activeElement.hasAttribute('data-draft-retry')), 'ai_new_facts: the focus is on Try again');
  ok(!(await g(() => document.querySelector('[data-draft-card="error"]').classList.contains('is-error'))), 'ai_new_facts: amber (a warning), not red');

  /* ══ Try again → the card ══ */
  const n1 = (await reqs()).length;
  await page.click('[data-draft-retry]');
  await until((n) => window.__drf.requests.length === n + 1, n1);
  ok(await cardKind() === 'writing', 'Try again: writing again');
  const sg1 = await draftReply('preface', PREFACE);
  await waitCard('text');
  const C = await g(() => {
    const c = document.querySelector('[data-draft-card="text"]');
    const t = (sel) => (c.querySelector(sel) || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim();
    const body = c.querySelector('[data-draft-text]');
    return { title: t('h3'), words: t('.wr-draft-head span'), note: t('.wr-draft-note'), blanks: [...body.querySelectorAll('.wr-draft-blank')].map((b) => b.textContent),
      scrolls: body.scrollHeight > body.clientHeight && getComputedStyle(body).overflowY === 'auto', btns: [...c.querySelectorAll('.wr-draft-foot button')].map((b) => b.textContent.trim()),
      focus: document.activeElement === c.querySelector('h3'), border: getComputedStyle(c).borderTopColor };
  });
  ok(C.title === 'First draft · Preface' && C.words === `${st.count(PREFACE)} words`, `card: title and words (${C.title} · ${C.words})`);
  ok(C.blanks.length === 2 && C.blanks[0].startsWith('[Add one sentence about your own'), `card: the 2 blanks are marked (${C.blanks.length})`);
  ok(C.scrolls, 'card: the text scrolls inside the card');
  // The scroll event comes with the next frame, later on a busy Mac: wait for the fade to follow, then read what is there.
  const fadeAt = async (end) => {
    await g((end) => { const b = document.querySelector('[data-draft-text]'); b.scrollTop = end ? b.scrollHeight : 0; }, end);
    await until((end) => document.querySelector('[data-draft-text]').classList.contains('is-more') === !end, end);
    return g(() => {
      const b = document.querySelector('[data-draft-text]');
      const a = getComputedStyle(b, '::after');
      return { more: b.classList.contains('is-more'), shown: a.content !== 'none' && a.display === 'block', h: b.scrollHeight };
    });
  };
  const f0 = await fadeAt(false); const f1 = await fadeAt(true); const f2 = await fadeAt(false);
  ok(f0.more && f0.shown && !f1.more && !f1.shown && f2.more && f0.h === f1.h, `card: the fade shows while more text is below, not at the end, adds no height (${JSON.stringify([f0, f1, f2])})`);
  ok(C.note === 'Fill the [ ] blanks with your own words before you set this part to Final. The draft uses only your Brief and Positioning: check that every line is true for you.', 'card: the amber note');
  ok(C.btns.join(',') === 'Reject,Accept' && C.focus, `card: Reject and Accept, the focus on the title (${C.btns})`);
  ok(/first draft is ready/.test(await live()), 'card: announced');

  /* ══ Reject: nothing saved, the button is back ══ */
  const vBefore = versionsOf('preface').length;
  await page.click('[data-draft-reject]');
  await until(() => !!document.querySelector('[data-draft-start]'));
  s = await slot();
  ok(s.btn === 'Write a first draft' && s.focus === 'start' && s.edShown && !s.edRo, 'Reject: the card closes, the button is back with the focus, the editor is back');
  ok(versionsOf('preface').length === vBefore && writes('apply_part_draft').length === 0 && !st.parts.suggestions[sg1].used_at, 'Reject: nothing saved');

  /* ══ No connection ══ */
  await ask();
  await g(() => window.__drf.fail());
  await waitCard('error');
  ew = await errWords();
  ok(ew[0] === 'We couldn’t reach NicheInk. Check your connection.' && ew[1] === 'Your text is safe. If the AI had already finished, this call may still count.', `network: the words (${ew.join(' / ')})`);
  ok(await g(() => document.querySelector('[data-draft-card="error"]').classList.contains('is-error')), 'network: red (an error)');
  await page.click('[data-draft-close]');
  await until(() => !!document.querySelector('[data-draft-start]'));
  ok((await slot()).btn === 'Write a first draft', 'Close: the button is back');

  /* ══ The limits from the server ══ */
  await ask();
  await reply(429, { error: 'rate_limited' });
  await waitCard('error');
  ok(/^Too many requests\. Wait a minute, then try again\./.test(await text('[data-draft-card="error"] .wr-draft-note')) && !!(await page.$('[data-draft-retry]')), 'rate_limited: the words, Try again');
  await page.click('[data-draft-close]');
  await until(() => !!document.querySelector('[data-draft-start]'));
  await ask();
  await reply(429, { error: 'monthly_limit' });
  await waitCard('error');
  ok(/^You have used this month’s AI allowance\. It resets on /.test(await text('[data-draft-card="error"] .wr-draft-note')) && !(await page.$('[data-draft-retry]')), `monthly_limit: the words, no Try again (${await text('[data-draft-card="error"] .wr-draft-note')})`);
  await page.click('[data-draft-close]');
  await until(() => !!document.querySelector('[data-draft-start]'));
  s = await slot();
  ok(s.off && /^You have used your AI for this month\. It resets on /.test(s.why), `monthly_limit: then the button is gray with the line (${s.why})`);

  /* ══ Accept ══ */
  part('preface').status = 'final';   // R4: an empty Final part goes back to Draft
  await open('preface');
  await ask();
  const sg2 = await draftReply('preface', PREFACE);
  await waitCard('text');
  await page.click('[data-draft-accept]');
  await until(() => !document.querySelector('[data-draft-card]') && !document.querySelector('[data-editor]').classList.contains('is-empty'));
  const aw = writes('apply_part_draft');
  const vA = versionsOf('preface').slice(-1)[0];
  ok(aw.length === 1 && aw[0].body.p_suggestion_id === sg2 && aw[0].body.p_pick === null && Object.keys(aw[0].body).length === 2, `Accept: apply_part_draft with the suggestion only (${JSON.stringify(aw.map((w) => w.body))})`);
  ok(vA.source === 'ai_draft' && vA.content === PREFACE && part('preface').current_version_id === vA.id && !!st.parts.suggestions[sg2].used_at, `Accept: v${vA.version_no} current, source ai_draft`);
  ok((await text('[data-editor]')).startsWith('This book is for adults who study') && !(await slot()).shown, 'Accept: the editor shows the draft, no button (the part has text)');
  ok(part('preface').status === 'draft' && await g(() => document.querySelector('[data-status]').value) === 'draft', 'Accept: an empty Final part is Draft again');
  ok(new RegExp(`Saved as version ${vA.version_no} · AI draft\\.`).test(await live()), 'Accept: announced "· AI draft"');
  await until(() => /AI draft/.test((document.querySelector('#wrSide') || {}).textContent || ''));
  // E18 Part 4 (design 87): the row says "v1" and carries the AI DRAFT tag (the tag holds the name).
  ok(/AI DRAFT/.test(await text('#wrSide')), 'Accept: the Versions list tags it "AI DRAFT"');
  ok(await g(() => document.activeElement && document.activeElement.matches('[data-editor]')), 'Accept: the focus is in the editor');

  /* ══ Acknowledgments: the C2 refusals ══ */
  await open('acknowledgments');
  s = await slot();
  ok(s.btn === 'Start with a frame' && s.cost === 'Uses AI · about 1 cent' && s.under === 'A short frame with blanks like [name] for you to fill. The AI never adds real names.', `acknowledgments: the button and its under-text (${s.btn})`);
  // Part 6, E18.3: a dropped Dedication or Acknowledgments draft says "a name, a number or something not in your Brief" (the Preface keeps its own words).
  await ask();
  await reply(502, { error: 'ai_new_facts' });
  await waitCard('error');
  ew = await errWords();
  ok(ew[0] === 'The draft added a name, a number or something not in your Brief, so we didn’t show it.' && ew[1] === 'Your text is safe. This attempt was not counted in your usage.', `acknowledgments ai_new_facts: the words (${ew.join(' / ')})`);
  ok(!!(await page.$('[data-draft-retry]')) && !(await g(() => document.querySelector('[data-draft-card="error"]').classList.contains('is-error'))), 'acknowledgments ai_new_facts: Try again, amber');
  await page.click('[data-draft-close]');
  await until(() => !!document.querySelector('[data-draft-start]'));
  const c2 = async (setup, want, label, after) => {
    await ask();
    const id = await draftReply('acknowledgments', ACK);
    await waitCard('text');
    setup(id);
    const nv = versionsOf('acknowledgments').length;
    const nw = writes('apply_part_draft').length;
    await page.click('[data-draft-accept]');
    await until(() => !document.querySelector('[data-draft-card]'));
    await page.waitForTimeout(200);
    const notes = await text('[data-notes]');
    ok(notes === want, `${label}: the exact words (${notes})`);
    ok(versionsOf('acknowledgments').length === nv && writes('apply_part_draft').length === nw + 1 && !(await page.$('[data-draft-card]')), `${label}: card closed, no new version`);
    await after();
  };
  await c2((id) => { st.parts.suggestions[id].created_at = new Date(Date.now() - 2 * 3600e3).toISOString(); }, 'This draft is older than 1 hour. Write a new one.', 'expired', async () => {
    const b = await slot();
    ok(b.btn === 'Start with a frame' && !b.off && b.focus === 'start', 'expired: the button is back, with the focus');
  });
  await c2((id) => { st.parts.suggestions[id].used_at = new Date().toISOString(); }, 'This draft is older than 1 hour. Write a new one.', 'used', async () => {
    ok((await slot()).btn === 'Start with a frame', 'used: the button is back');
  });
  await c2(() => { part('acknowledgments').enabled = false; }, 'This part is off.', 'part_off', async () => {
    ok((await slot()).btn === 'Start with a frame', 'part_off: the button is back');
    part('acknowledgments').enabled = true;
  });
  await c2(() => { st.parts.drafts[part('acknowledgments').id] = { part_id: part('acknowledgments').id, content: 'Thanks to my early readers.', base_version_id: null, saved_at: new Date().toISOString() }; },
    'This part has text now, so the draft was not added.', 'part_not_empty', async () => {
      await until(() => /early readers/.test(document.querySelector('[data-editor]').textContent));
      ok(/early readers/.test(await text('[data-editor]')) && !(await slot()).shown, 'part_not_empty: the text from the other tab loads (no button: the part has text)');
      delete st.parts.drafts[part('acknowledgments').id];
    });

  /* ══ Accept fails on the connection: the card stays ══ */
  await open('acknowledgments');
  await ask();
  await draftReply('acknowledgments', ACK);
  await waitCard('text');
  const ackCard = await g(() => ({ title: document.querySelector('[data-draft-card] h3').textContent, note: document.querySelector('[data-draft-card] .wr-draft-note').textContent.trim(), blanks: document.querySelectorAll('.wr-draft-blank').length }));
  ok(ackCard.title === 'A frame for your acknowledgments' && ackCard.note === 'The [ ] blanks are yours to fill. The AI never adds real names.' && ackCard.blanks === 3, `acknowledgments: the card (${JSON.stringify(ackCard)})`);
  globalThis.__modes.applyDraftError = 1;
  await page.click('[data-draft-accept]');
  await until(() => !!document.querySelector('.wr-draft-acc-err'));
  ok(await cardKind() === 'text' && /couldn’t add the draft/.test(await text('.wr-draft-acc-err')) && await g(() => document.activeElement && document.activeElement.hasAttribute('data-draft-accept')), 'Accept error: the card stays, a line, the focus on Accept');
  await page.click('[data-draft-accept]');
  await until(() => !document.querySelector('[data-draft-card]'));
  ok(versionsOf('acknowledgments').slice(-1)[0].source === 'ai_draft', 'Accept again: saved as ai_draft');

  /* ══ Dedication: 3 ideas ══ */
  await open('dedication');
  s = await slot();
  ok(s.btn === 'Suggest 3 ideas' && s.cost === 'Uses AI · about 1 cent' && s.under === '', `dedication: the button, no under-text (${s.btn})`);
  await ask();
  await reply(502, { error: 'ai_new_facts' });
  await waitCard('error');
  ew = await errWords();
  ok(ew[0] === 'The draft added a name, a number or something not in your Brief, so we didn’t show it.' && ew[1] === 'Your text is safe. This attempt was not counted in your usage.', `dedication ai_new_facts: the words (${ew.join(' / ')})`);
  await page.click('[data-draft-close]');
  await until(() => !!document.querySelector('[data-draft-start]'));
  await ask();
  ok(await text('[data-draft-card="writing"]') === 'Writing 3 ideas… This takes a few seconds.', 'dedication: the writing line');
  await draftReply('dedication', IDEAS);
  await waitCard('ideas');
  const D = await g(() => {
    const c = document.querySelector('[data-draft-card="ideas"]');
    return { title: c.querySelector('h3').textContent, sub: c.querySelector('.wr-draft-head span').textContent, rows: [...c.querySelectorAll('.wr-draft-idea')].map((r) => [r.querySelector('q').textContent, r.querySelector('button').textContent.trim()]),
      cost: c.querySelector('.wr-draft-foot .wr-draft-cost').textContent, none: c.querySelector('[data-draft-reject]').textContent.trim(), under: c.querySelector('.wr-draft-under').textContent };
  });
  ok(D.title === '3 ideas for your dedication' && D.sub === 'Pick one, then make it yours', 'ideas: title and line');
  ok(D.rows.length === 3 && D.rows.every((r, i) => r[0] === IDEAS[i] && r[1] === 'Use this'), 'ideas: 3 rows with "Use this"');
  ok(D.cost === 'One AI call · about 1 cent' && D.none === 'None of these', 'ideas: the cost line and None of these');
  ok(D.under === 'The ideas use only your Brief: your reader and your topic. To dedicate the book to someone, add their name after you pick one.', 'ideas: the under-text');
  await page.click('[data-draft-reject]');
  await until(() => !!document.querySelector('[data-draft-start]'));
  ok((await slot()).btn === 'Suggest 3 ideas' && versionsOf('dedication').length === 0, 'None of these: nothing saved, the button is back');

  /* ══ N3: a reply in the wrong form (ai_bad_shape), and the codes around it ══ */
  const BAD = 'The draft came back in the wrong form, so we didn’t show it.';
  const NOT_COUNTED = 'Your text is safe. This attempt was not counted in your usage.';
  const errCard = async () => {
    await waitCard('error');
    const [bold, sub] = await errWords();
    return { bold, sub, red: await g(() => document.querySelector('[data-draft-card="error"]').classList.contains('is-error')),
      btns: await g(() => [...document.querySelectorAll('[data-draft-card="error"] button')].map((b) => b.textContent.trim()).join(',')),
      focus: await g(() => !!document.activeElement && document.activeElement.hasAttribute('data-draft-retry')), live: await live() };
  };
  const closeErr = async () => { await page.click('[data-draft-close]'); await until(() => !!document.querySelector('[data-draft-start]')); };
  // (a) the server says ai_bad_shape: amber, Try again, the focus on it, announced.
  await ask();
  await reply(502, { error: 'ai_bad_shape' });
  let ec = await errCard();
  ok(ec.bold === BAD && ec.sub === NOT_COUNTED && !ec.red && ec.btns === 'Close,Try again' && ec.focus && ec.live.includes(BAD),
    `N3 (a) 502 ai_bad_shape: the words, amber, Close and Try again, the focus on Try again, announced (${JSON.stringify(ec)})`);
  await closeErr();
  // (b) a 200 with 2 ideas fails goodReply: the same card.
  await ask();
  const stale = (await live()).includes(BAD);   // the writing line replaced (a)'s words, so (b) is its own announcement
  await reply(200, { stage: 'part_draft', suggestionId: '5d000000-0000-4000-8000-0000000000b2', kind: 'dedication', ideas: IDEAS.slice(0, 2) });
  ec = await errCard();
  ok(ec.bold === BAD && ec.sub === NOT_COUNTED && !ec.red && ec.btns === 'Close,Try again' && ec.focus && !stale && ec.live.includes(BAD) && versionsOf('dedication').length === 0,
    `N3 (b) 200 with 2 ideas: the same card, nothing saved (${JSON.stringify(ec)})`);
  await closeErr();
  // (c) ai_unavailable keeps its words, red.
  await ask();
  await reply(502, { error: 'ai_unavailable' });
  ec = await errCard();
  ok(ec.bold === 'The AI service did not respond.' && ec.sub === NOT_COUNTED && ec.red && ec.btns === 'Close,Try again',
    `N3 (c) 502 ai_unavailable: still "did not respond", red (${JSON.stringify(ec)})`);
  await closeErr();
  // (d) a code this tab does not know (an old tab, a newer server): the default line, red.
  await ask();
  await reply(502, { error: 'ai_future' });
  ec = await errCard();
  ok(ec.bold === 'The AI service did not respond.' && ec.sub === NOT_COUNTED && ec.red && ec.btns === 'Close,Try again',
    `N3 (d) 502 ai_future (unknown): the default line, red (${JSON.stringify(ec)})`);
  await closeErr();

  await ask();
  const sgD = await draftReply('dedication', IDEAS);
  await waitCard('ideas');
  await page.click('[data-draft-pick="2"]');
  await until(() => !document.querySelector('[data-draft-card]'));
  const vD = versionsOf('dedication').slice(-1)[0];
  const last = writes('apply_part_draft').slice(-1)[0].body;
  ok(last.p_suggestion_id === sgD && last.p_pick === 2 && vD.content === IDEAS[1] && vD.source === 'ai_draft', `Use this: idea 2 saved as ai_draft (${vD && vD.content})`);
  await until((want) => document.querySelector('[data-editor]').textContent.trim() === want, IDEAS[1]);   // the card closes first, then the editor is painted
  ok((await text('[data-editor]')) === IDEAS[1], 'Use this: the editor shows the line');

  /* ══ 1287 x 728: no page scroll with the button, and with the card ══ */
  const fit = () => g(() => document.scrollingElement.scrollHeight === innerHeight);
  // Foreword has no button: use a fresh empty Preface (its text is cleared on the server).
  const pv = part('preface');
  pv.current_version_id = null;
  await open('preface', 1287, 728);
  ok((await slot()).btn === 'Write a first draft' && await fit(), `1287 x 728 with the button: scrollHeight === innerHeight (${await g(() => [document.scrollingElement.scrollHeight, innerHeight])})`);
  await ask();
  await draftReply('preface', PREFACE);
  await waitCard('text');
  ok(await fit(), `1287 x 728 with the card: scrollHeight === innerHeight (${await g(() => [document.scrollingElement.scrollHeight, innerHeight])})`);
  const inView = await g(() => { const f = document.querySelector('[data-draft-accept]').getBoundingClientRect(); const m = document.querySelector('.wr-main').getBoundingClientRect(); return f.bottom <= m.bottom && f.top >= m.top; });
  ok(inView, '1287 x 728: Accept is in view with no scrolling');
  await page.click('[data-draft-reject]');

  /* ══ K12: a blank that holds bold or italic is one mark, as in the editor ══ */
  await open('preface');
  await ask();
  await draftReply('preface', 'Plain [name] first.\n\n[Add **one sentence** about *your own* work.] Then [a <b>tag</b> & *more*].\n\n**[Say** why] and *[who]*, **[the place** and the *year]* here.');
  await waitCard('text');
  const K = await g(() => ({ marks: [...document.querySelectorAll('.wr-draft-blank')].map((b) => b.textContent), text: document.querySelector('[data-draft-text]').textContent,
    strong: [...document.querySelectorAll('.wr-draft-blank strong')].map((b) => b.textContent), em: [...document.querySelectorAll('.wr-draft-blank em')].map((b) => b.textContent), tag: document.querySelectorAll('[data-draft-text] b').length }));
  ok(K.marks.slice(0, 3).join('|') === '[name]|[Add one sentence about your own work.]|[a <b>tag</b> & more]' && K.strong[0] === 'one sentence' && K.em[0] === 'your own' && K.tag === 0,
    `K12: a blank with bold or italic inside is one mark, still bold and italic, never HTML (${JSON.stringify(K.marks)})`);
  await page.click('[data-draft-accept]');
  await until(() => !document.querySelector('[data-draft-card]'));
  await until((n) => !!document.querySelector('[data-blank-n]') && (CSS.highlights.get('kdp-blank') || []).size === n, K.marks.length);   // the row with the blanks comes after the card is gone
  const bar = await g(() => ({ n: (document.querySelector('[data-blank-n]') || { textContent: '' }).textContent, marks: [...(CSS.highlights.get('kdp-blank') || [])].map((r) => r.toString()) }));
  ok(K.marks.length === 6 && bar.n === '6 blanks to fill.' && K.marks.join('|') === bar.marks.join('|') && K.text.includes('[Say why] and [who], [the place and the year] here.'),
    `K12: a blank that starts or ends in bold too: the card marks the same blanks as the editor after Accept (${K.marks.length} and "${bar.n}", ${JSON.stringify(bar.marks)})`);

  ok(errs.length === 0, `no page errors (${errs.join(' | ').slice(0, 200)})`);
  return log.join('\n');
};
