// The page server of tests/safari (README.md there). It serves the repo as it is, on 127.0.0.1 only, and puts two
// things into app/book.html on the way out, never on disk:
//   before supabase-js   a shim and a suite's own mock.js: the page answers every Supabase call itself.
//                        Safari's WebDriver cannot answer for the network, as Playwright does in tests/browser.
//                        The suite is write (06), or what server.suite says: qc (07) or format (08), for pages.mjs
//   a CSP header         connect-src without the Supabase host: a call that slipped past the mock is blocked and noted
// And js/format/files.js asks this server first for the pinned files of 08 (the cache of tests/browser, still checked
// against their sha384 by the app).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Another copy of the app can be served, to compare: APP_ROOT=/path/to/copy */
export const ROOT = process.env.APP_ROOT || path.resolve(HERE, '../..');
const TESTS = path.resolve(HERE, '../browser');
const PORT = Number(process.env.SAFARI_TEST_PORT || 5512);
export const BASE = `http://127.0.0.1:${PORT}`;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', json: 'application/json', ttf: 'font/ttf', woff2: 'font/woff2', txt: 'text/plain' };

// What mock.js needs of a Playwright page, inside the real page: routes answer window.fetch.
const SHIM = `
(function () {
  const routes = [], S = window.__net = { unknown: [], csp: [], calls: 0 };
  document.addEventListener('securitypolicyviolation', (e) => S.csp.push(e.blockedURI));
  const real = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const req = input instanceof Request ? input : null;
    const url = req ? req.url : String(input);
    if (!/supabase\\.co/.test(url)) return real(input, init);
    // As Playwright: the last route goes first, and fallback() asks the one before it.
    const next = (i) => { while (i >= 0 && !routes[i].fits(url)) i--; return i; };
    if (next(routes.length - 1) < 0) { S.unknown.push(url); throw new TypeError('tests/safari: no route'); }
    S.calls++;
    const method = ((init && init.method) || (req && req.method) || 'GET').toUpperCase();
    const headers = {}; new Headers((init && init.headers) || (req && req.headers) || {}).forEach((v, k) => { headers[k] = v; });
    const body = init && init.body !== undefined ? init.body : req ? await req.text() : null;
    return new Promise((resolve, reject) => {
      const ask = (i) => { const n = next(i); if (n < 0) { S.unknown.push(url); throw new TypeError('tests/safari: no route'); } return routes[n].fn({ ...route, fallback: async () => ask(n - 1) }); };
      const route = {
        request: () => ({ url: () => url, method: () => method, postData: () => (typeof body === 'string' ? body : null), headers: () => headers }),
        fulfill: async (o) => resolve(new Response(o.status === 204 ? null : o.body || '', { status: o.status || 200, headers: { ...(o.contentType ? { 'content-type': o.contentType } : {}), ...(o.headers || {}) } })),
        abort: async () => reject(new TypeError('Failed to fetch'))
      };
      Promise.resolve().then(() => ask(routes.length - 1)).catch(reject);
    });
  };
  // Only the routes of Supabase: a pattern with "supabase.co" in it, as text ("https://….supabase.co/**") or as a RegExp.
  const route = async (pattern, fn) => {
    if (!/supabase\\\\?\\.co\\b/.test(String(pattern))) return;
    routes.push({ fn, fits: pattern instanceof RegExp ? (u) => pattern.test(u) : (u) => u.startsWith(pattern.split('**')[0]) });
  };
  const ctx = { unrouteAll: async () => {}, unroute: async () => {}, on() {}, clearCookies: async () => {}, route, addInitScript: async (fn, arg) => { fn(arg); } };
  window.__page = { context: () => ctx, waitForTimeout: (ms) => new Promise((r) => setTimeout(r, ms)), goto: async () => {}, evaluate: async (fn, arg) => fn(arg), on() {} };
  globalThis.__withFonts = true;
})();`;

const read = (p) => fs.readFileSync(path.join(TESTS, p), 'utf8');

/** The mock, started in the page. A test leaves { section: text } in sessionStorage, and the mock's store gets it. */
const mock = () => `${shared().SPY}
${SHIM}
(async () => { const CACHE = '', SHOTS = '', page = window.__page;
${read('write/mock.js')}
await setup(page);
const st = globalThis.__store, seed = JSON.parse(sessionStorage.getItem('__seed') || 'null');
if (seed) for (const [k, v] of Object.entries(seed)) st.addVersion(st[k] || k, v, 'manual');
window.__mock = 'ready';
})().catch((e) => { window.__mock = String(e && e.stack); });`;

/**
 * The mock of 07 (qc) or 08 (format), for pages.mjs. A case leaves { "2.1": [figure line, …] } in sessionStorage: the
 * lines go into that section after its second paragraph, and every page load of the case has them again. Each file the
 * page makes stays in window.__blobs, with the name it was given in window.__names; nothing goes to the Downloads folder.
 */
const PUT = {
  qc: `st.clean(); for (const [n, l] of Object.entries(seed)) { const s = st.section(n), t = s.version.content.split('\\n\\n'); st.edit(s, [...t.slice(0, 2), ...l, ...t.slice(2)].join('\\n\\n')); }`,
  format: `await FIG.write(page); for (const [n, l] of Object.entries(seed)) { const [c, s] = n.split('.'); FIG.put(st.chapters[c].sections[s - 1], ...l); }`
};
const pageMock = (suite) => `${SHIM}
window.__names = [];
document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[download]'); if (a) { e.preventDefault(); window.__names.push(a.download); } }, true);
(async () => { const CACHE = '', SHOTS = '', page = window.__page;
${suite === 'format' ? read('format/fixture-figures.js') : ''}
${read(`${suite}/mock.js`)}
await setup(page);
const st = globalThis.__store, seed = JSON.parse(sessionStorage.getItem('__seed') || '{}');
${PUT[suite]}
window.__book = ${suite === 'qc' ? 'QB' : 'FB'};
window.__mock = 'ready';
})().catch((e) => { window.__mock = String(e && e.stack); });`;

/** The shared cases and helpers of tests/browser/write/fixture-fig-editor.js, -more.js and -edit.js (with the figures of fixture-figures.js), as a value here. */
let cases = null;
const FIXTURES = ['fixture-figures.js', 'fixture-fig-editor.js', 'fixture-fig-more.js', 'fixture-fig-edit.js'];
export const shared = () => (cases = cases || vm.runInThisContext(`${FIXTURES.map((f) => read(`write/${f}`)).join('\n')}\n({ ...FIG_EDITOR, MORE: [...figMore(), ...figEdit()] });`));

const CSP = "connect-src 'self' https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com";

export async function serve() {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    const send = (type, body, extra = {}) => { res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...extra }); res.end(body); };
    if (u === '/__test/blank') { send('text/plain', 'blank'); return; }   // a page of this address, to fill sessionStorage before the app starts
    if (u === '/__test/mock.js') { send(TYPES.js, server.suite === 'write' ? mock() : pageMock(server.suite)); return; }
    if (u === '/__test/supabase.js') { send(TYPES.js, read('.cache/supabase-2.49.4.js')); return; }
    const cdn = u.startsWith('/__test/cdn/'), base = cdn ? path.join(TESTS, '.cache/format') : ROOT, p = path.join(base, cdn ? u.slice('/__test/cdn'.length) : u);
    if (!p.startsWith(base + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
    const body = fs.readFileSync(p);
    if (u === '/js/format/files.js') { send(TYPES.js, body.toString('utf8').replace("'https://cdn.jsdelivr.net/npm/'", `'${BASE}/__test/cdn/'`)); return; }
    if (u !== '/app/book.html') { send(TYPES[p.split('.').pop()] || 'application/octet-stream', body); return; }
    const html = body.toString('utf8');
    const tag = html.match(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js[^>]*>\s*<\/script>/);
    if (!tag) { res.writeHead(500); res.end('book.html has changed: no supabase-js tag'); return; }
    send(TYPES.html, html.replace(tag[0], '<script src="/__test/mock.js"></script>\n<script src="/__test/supabase.js"></script>'), { 'content-security-policy': CSP });
  });
  server.suite = 'write';
  await new Promise((ok, no) => { server.once('error', no); server.listen(PORT, '127.0.0.1', ok); });
  return server;
}
