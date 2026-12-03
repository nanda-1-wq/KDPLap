// PACKAGE gate G2 Part 4 (K14, K22, K27): proof that a token-only CSS edit changes no value.
// Resolves every var() (chains and fallbacks included) in a CSS file and in the same file at a git revision, then
// compares rule by rule: same rules in the same order, same selectors, same properties, same resolved values.
// Token sources, in load order: design/design-tokens.css, css/app.css, and the checked file if it is another one.
// A :root inside @media applies to every rule when that media matches, so each comparison runs once per scenario:
// "base", then one scenario per distinct media condition that holds a :root (the tokens' dark mode, app.css
// narrow widths). A var() with no :root definition stays as written (counted as "not resolved").
// Writes nothing. Exit 0 = equal, 1 = differences (listed).
//   node docs/reviews/package-gate-g2/css-resolve.mjs css/app.css [--rev 1f5d3a2] [--new <path>]
//   --new reads the checked file's new side from <path> instead of the working tree (the proof uses a scratch copy).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FILE = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!FILE) { console.error('usage: css-resolve.mjs <css file> [--rev <rev>] [--new <path>]'); process.exit(2); }
const REV = opt('--rev', '1f5d3a2');
const NEW_PATH = opt('--new', FILE);
const TOKENS = 'design/design-tokens.css', APP = 'css/app.css';

const gitShow = (p) => execFileSync('git', ['show', `${REV}:${p}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
const disk = (p) => fs.readFileSync(p, 'utf8');

/** CSS text → flat list of rules { ctx: '@media …>…', sel, decls: [[prop, value]], line }. Comments dropped. */
function parse(src) {
  let i = 0, line = 1;
  const rules = [];
  const skipComment = () => { const e = src.indexOf('*/', i + 2); const end = e < 0 ? src.length : e + 2; for (let k = i; k < end; k++) if (src[k] === '\n') line++; i = end; };
  /** Read until one of the stop chars at paren depth 0 (strings and comments skipped). Returns text, stops on the char. */
  function readUntil(stops) {
    let out = '', depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '*') { skipComment(); out += ' '; continue; }
      if (c === '"' || c === "'") {
        let j = i + 1;
        while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; }
        out += src.slice(i, j + 1); i = j + 1; continue;
      }
      if (c === '(') depth++;
      if (c === ')') depth--;
      if (depth === 0 && stops.includes(c)) return out;
      if (c === '\n') line++;
      out += c; i++;
    }
    return out;
  }
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  function block(ctx) {
    while (i < src.length) {
      for (;;) {   // the rule's line: after blank space and comments
        if (/\s/.test(src[i] || '')) { if (src[i] === '\n') line++; i++; }
        else if (src[i] === '/' && src[i + 1] === '*') skipComment();
        else break;
      }
      const startLine = line;
      const head = readUntil('{};');
      if (i >= src.length) { if (norm(head)) rules.push({ ctx, sel: norm(head), decls: [], line: startLine }); return; }
      const c = src[i++];
      if (c === '}') return;
      if (c === ';') { if (norm(head)) rules.push({ ctx, sel: norm(head), decls: [], line: startLine }); continue; }   // @import and the like
      const sel = norm(head);
      const at = /^@(media|supports|container|layer|document|keyframes|-webkit-keyframes)\b/.test(sel);
      if (at) { block(ctx ? `${ctx} > ${sel}` : sel); continue; }
      const decls = [];
      for (;;) {
        const d = readUntil(';}');
        const t = norm(d);
        if (t) {
          const k = t.indexOf(':');
          decls.push(k < 0 ? [t, ''] : [t.slice(0, k).trim().toLowerCase().startsWith('--') ? t.slice(0, k).trim() : t.slice(0, k).trim().toLowerCase(), t.slice(k + 1).trim()]);
        }
        if (i >= src.length) break;
        if (src[i++] === '}') break;
      }
      rules.push({ ctx, sel, decls, line: startLine });
    }
  }
  block('');
  return rules;
}

const isRoot = (r) => r.sel === ':root';

/** The token maps of one side: { scenario name → Map(name → raw value) }. */
function tokenMaps(sources) {
  const roots = sources.flatMap((s) => parse(s).filter(isRoot));
  const conds = [...new Set(roots.map((r) => r.ctx).filter(Boolean))];
  const build = (active) => {
    const m = new Map();
    for (const r of roots) if (!r.ctx || r.ctx === active) for (const [p, v] of r.decls) if (p.startsWith('--')) m.set(p, v);
    return m;
  };
  return { conds, build };
}

/** Replace every var() in v, using map m; chains resolve; a missing name with no fallback stays as written. */
function resolve(v, m, stats, seen = new Set()) {
  let out = '', k = 0;
  for (;;) {
    const s = v.indexOf('var(', k);
    if (s < 0) return out + v.slice(k);
    let d = 0, e = s + 3;
    for (; e < v.length; e++) { if (v[e] === '(') d++; else if (v[e] === ')' && --d === 0) break; }
    const inner = v.slice(s + 4, e);
    const comma = inner.indexOf(',');
    const name = (comma < 0 ? inner : inner.slice(0, comma)).trim();
    const fb = comma < 0 ? null : inner.slice(comma + 1).trim();
    let rep;
    if (m.has(name) && !seen.has(name)) { stats.resolved++; rep = resolve(m.get(name), m, stats, new Set([...seen, name])); }
    else if (fb !== null) { stats.fallback++; rep = resolve(fb, m, stats, seen); }
    else { stats.unresolved.add(name); rep = v.slice(s, e + 1); }
    out += v.slice(k, s) + rep;
    k = e + 1;
  }
}

function side(label, read) {
  const own = read(FILE);
  const sources = [read(TOKENS), FILE === APP ? own : read(APP)];
  if (FILE !== APP && FILE !== TOKENS) sources.push(own);
  return { label, rules: parse(own), maps: tokenMaps(sources) };
}

const oldS = side(`${REV}:${FILE}`, gitShow);
const newS = side(NEW_PATH === FILE ? `${FILE} (working tree)` : NEW_PATH, (p) => (p === FILE ? disk(NEW_PATH) : disk(p)));

const scenarios = ['', ...new Set([...oldS.maps.conds, ...newS.maps.conds])];
const diffs = [];
let declCount = 0, ruleCount = 0;
const totals = { old: { resolved: 0, fallback: 0, unresolved: new Set() }, new: { resolved: 0, fallback: 0, unresolved: new Set() } };

// 1. Every token the old side defines still resolves to the same value, in every scenario. New names are listed.
const added = new Set();
for (const sc of scenarios) {
  const mo = oldS.maps.build(sc), mn = newS.maps.build(sc);
  for (const [name] of mo) {
    if (!mn.has(name)) { diffs.push(`[${sc || 'base'}] token ${name} is gone`); continue; }
    const z = { resolved: 0, fallback: 0, unresolved: new Set() }, a = resolve(`var(${name})`, mo, z), b = resolve(`var(${name})`, mn, z);
    if (a !== b) diffs.push(`[${sc || 'base'}] token ${name}: ${a} → ${b}`);
  }
  for (const [name] of mn) if (!mo.has(name)) added.add(name);
}

// 2. Every non-:root rule: same order, context, selector, properties, resolved values, in every scenario.
const ro = oldS.rules.filter((r) => !isRoot(r)), rn = newS.rules.filter((r) => !isRoot(r));
if (ro.length !== rn.length) diffs.push(`rule count: ${ro.length} → ${rn.length}`);
for (let i = 0; i < Math.min(ro.length, rn.length); i++) {
  const a = ro[i], b = rn[i];
  ruleCount++;
  if (a.ctx !== b.ctx || a.sel !== b.sel) { diffs.push(`rule ${i + 1} (new line ${b.line}): "${a.ctx} ${a.sel}" → "${b.ctx} ${b.sel}"`); continue; }
  if (a.decls.length !== b.decls.length) { diffs.push(`line ${b.line} ${b.sel}: ${a.decls.length} → ${b.decls.length} declarations`); continue; }
  for (let j = 0; j < a.decls.length; j++) {
    declCount++;
    const [pa, va] = a.decls[j], [pb, vb] = b.decls[j];
    if (pa !== pb) { diffs.push(`line ${b.line} ${b.sel}: property ${pa} → ${pb}`); continue; }
    for (const sc of scenarios) {
      const x = resolve(va, oldS.maps.build(sc), totals.old).replace(/\s+/g, ' ');
      const y = resolve(vb, newS.maps.build(sc), totals.new).replace(/\s+/g, ' ');
      if (x !== y) diffs.push(`[${sc || 'base'}] line ${b.line} ${b.sel} { ${pb} }: ${x} → ${y}   (new text: ${vb})`);
    }
  }
}

const textChanged = (() => { let n = 0; for (let i = 0; i < Math.min(ro.length, rn.length); i++) for (let j = 0; j < Math.min(ro[i].decls.length, rn[i].decls.length); j++) if (ro[i].decls[j][1] !== rn[i].decls[j][1]) n++; return n; })();

console.log(`old: ${oldS.label}\nnew: ${newS.label}`);
console.log(`scenarios: ${scenarios.map((s) => s || 'base').join(' | ')}`);
console.log(`rules compared: ${ruleCount} (old ${ro.length}, new ${rn.length}; :root blocks checked as tokens), declarations: ${declCount}`);
console.log(`declarations whose text changed: ${textChanged}`);
console.log(`var() resolved: old ${totals.old.resolved}, new ${totals.new.resolved}; fallbacks used: old ${totals.old.fallback}, new ${totals.new.fallback}`);
const un = [...new Set([...totals.old.unresolved, ...totals.new.unresolved])].sort();
console.log(`not resolved (no :root definition in the token sources): ${un.length}${un.length ? ' ' + un.join(' ') : ''}`);
console.log(`tokens added: ${added.size}${added.size ? '\n  ' + [...added].sort().map((n) => `${n}: ${newS.maps.build('').get(n) ?? '(media only)'}`).join('\n  ') : ''}`);
if (diffs.length) { console.log(`DIFFERENT: ${diffs.length}`); for (const d of diffs) console.log('  ' + d); process.exit(1); }
console.log('EQUAL: every rule resolves to the same values as before');
