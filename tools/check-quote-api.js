// Checks that the quote API (api/quote.php) gives the same price as the quote tool (quote.js).
// It starts a local PHP server with a test config that writes emails to a file. It sends no real email.
// Run from the repo root:  node tools/check-quote-api.js
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), PORT = 8791, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'evs-api-'));
fs.writeFileSync(path.join(tmp, 'config.php'), `<?php return ['secret' => str_repeat('t', 40), 'mail_to' => 'test@example.com', 'mail_mode' => 'log', 'site_url' => 'https://eversafe-fire.com'];`);
// The price code, taken from quote.js as it is
const src = fs.readFileSync(path.join(ROOT, 'quote.js'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('quote.js changed: ' + a); return src.slice(i, j); };
const calc = new Function(cut('var CONFIG = {', '/* =====', ) + cut('function tierPrice', 'function quoteId') + 'return calc;')();
const url = p => `http://127.0.0.1:${PORT}${p}`;
const who = { name: 'Test', company: 'Test Co', email: 't@example.com', project_city: 'Orlando', buyer_approved: true };
const post = async (p, body, type = 'application/json') => { const r = await fetch(url(p), { method: 'POST', headers: { 'Content-Type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
const clear = () => fs.rmSync(path.join(tmp, 'uploads', '_rate'), { recursive: true, force: true });
let bad = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) { bad++; console.log('FAIL', name, info); } };
(async () => {
  const php = spawn('php', ['-S', `127.0.0.1:${PORT}`, '-t', ROOT], { env: { ...process.env, EVS_CONFIG: path.join(tmp, 'config.php') }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(url('/robots.txt')); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
    const counts = [1, 50, 51, 100, 101, 150, 151, 300, 301, 500, 501, 600, 601, 1000, 1001, 1337, 2000];
    const sets = { fa: [['std', 'hc', 'hr'], ['voice', 'intf']], sp: [['std', 'hc', 'hr', 'st'], ['dry', 'pump', 'stand']] };
    for (const service of ['fa', 'sp']) for (const occupancy of sets[service][0]) for (const speed of ['std', 'r48', 'r24']) for (let m = 0; m < 1 << sets[service][1].length; m++) {
      const addons = sets[service][1].filter((_, i) => m >> i & 1);
      for (const count of counts) {
        if (n % 15 === 0) clear();
        const want = calc({ service, count, occ: occupancy, speed, addons }), got = await post('/api/quote.php', { service, count, occupancy, speed, addons, ...who });
        ok(`${service} ${count} ${occupancy} ${speed} ${addons}`, got.s === 200 && got.j.total === want.total && got.j.lines.map(l => l.amount).join() === want.lines.map(l => l[1]).join(), JSON.stringify([want, got.j]));
      }
    }
    clear();
    let r = await post('/api/quote.php', { service: 'fa', count: 2001, ...who }); ok('over 2,000 is custom', r.s === 200 && r.j.type === 'custom' && r.j.total === null);
    r = await post('/api/quote.php', { service: 'fa', count: 10, occupancy: 'st', ...who }); ok('storage is sprinkler only', r.s === 400 && r.j.fields.occupancy);
    r = await post('/api/quote.php', { service: 'fa', count: 10, addons: ['pump'], ...who }); ok('wrong add-on', r.s === 400 && r.j.fields.addons);
    r = await post('/api/quote.php', { service: 'fa', count: '10', ...who }); ok('count as text', r.s === 400);
    r = await post('/api/quote.php', { service: ['fa'], count: -1 }); ok('empty contact', r.s === 400 && Object.keys(r.j.fields).length === 7, JSON.stringify(r.j));
    r = await post('/api/quote.php', { service: 'fa', count: 10, ...who, buyer_approved: 'yes' }); ok('approval must be true', r.s === 400 && r.j.fields.buyer_approved);
    r = await post('/api/quote.php', '{bad'); ok('bad JSON', r.s === 400);
    r = await post('/api/quote.php', 'a=1', 'application/x-www-form-urlencoded'); ok('form post refused', r.s === 415);
    r = await post('/api/quote.php', JSON.stringify({ x: 'y'.repeat(40000) })); ok('too large', r.s === 413);
    ok('GET refused', (await fetch(url('/api/quote.php'))).status === 405);
    clear();
    const p = { ...who, need: 'Design', project_details: 'Office in Tampa' };
    r = await post('/api/proposal.php', p); ok('proposal', r.s === 200 && r.j.ok, JSON.stringify(r.j));
    r = await post('/api/proposal.php', { ...p, need: 'Other' }); ok('proposal need', r.s === 400);
    r = await post('/api/proposal.php', { ...p, company: 'A\r\nBcc: x@example.com' }); ok('header injection is flattened', r.s === 200);
    const log = fs.readFileSync(path.join(tmp, 'uploads', '_mail.log'), 'utf8');
    ok('mail goes only to EverSafe', [...log.matchAll(/^To: (.*)$/gm)].every(m => m[1] === 'test@example.com'));
    ok('no injected header line', !/^Bcc:/m.test(log));
    clear(); let last; for (let i = 0; i < 21; i++) last = await post('/api/proposal.php', p); ok('rate limit', last.s === 429);
    clear();
    const lead = (b, o = 'https://eversafe-fire.com') => fetch(url('/api/lead.php'), { method: 'POST', headers: { Origin: o }, body: new URLSearchParams(b) }).then(x => x.status);
    const L = { kind: 'quote', quote_id: 'EVS-Q261224-TEST', total: '$1,150', name: 'T', company: 'Lead Co', email: 'v@example.com', details: 'x' };
    ok('lead alert', await lead(L) === 200); ok('lead needs contact', await lead({ ...L, email: '' }) === 400); ok('lead from another site', await lead(L, 'https://other.example') === 403);
    const log2 = fs.readFileSync(path.join(tmp, 'uploads', '_mail.log'), 'utf8');
    ok('lead goes to EverSafe', /Subject: Quote viewed EVS-Q261224-TEST: \$1,150, Lead Co/.test(log2) && !/^To: v@/m.test(log2));
    ok('library is not an endpoint', (await fetch(url('/api/agent.php'))).status === 404);
    ok('both API files are the same', fs.readFileSync(path.join(ROOT, 'openapi.json'), 'utf8') === fs.readFileSync(path.join(ROOT, '.well-known/openapi.json'), 'utf8'));
  } finally { php.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
})();
