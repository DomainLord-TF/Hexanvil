import { chromium as pw } from 'playwright-core';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { ml_kem768_x25519 as xwing } from '@noble/post-quantum/hybrid.js';
import { argon2id } from '@noble/hashes/argon2.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import nodeCrypto from 'node:crypto';
import { webcrypto } from 'node:crypto';
import fs from 'node:fs';

// Browser checks for the built page in client/dist/.
// Serve client/dist/ first (bun tests/serve.mjs), then: bun tests/browser-test.mjs
// BASE_URL  page to test (default http://127.0.0.1:8765/)
// OUT_DIR   where screenshots and results.json go (default test-results/)
// CHROME_PATH  optional Chromium binary; otherwise Playwright's own Chromium.
const URL0 = process.env.BASE_URL || 'http://127.0.0.1:8765/';
const ORIGIN = new URL(URL0).origin;
const OUT = process.env.OUT_DIR || 'test-results';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const rec = (area, name, ok, detail = '') => { results.push({ area, name, ok, detail }); console.log((ok ? 'PASS' : 'FAIL') + ' [' + area + '] ' + name + (detail ? ' :: ' + detail : '')); };
const close = (a, b, tol = 1e-12) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

const b = await pw.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {}) });
const ctx = await b.newContext({ acceptDownloads: true });
// record any content security policy violation on any page of this context
await ctx.addInitScript(() => { window.__cspViolations = []; document.addEventListener('securitypolicyviolation', (e) => window.__cspViolations.push(e.violatedDirective + ' ' + e.blockedURI)); });
const pg = await ctx.newPage();
const reqs = [], errs = [];
pg.on('request', r => reqs.push(r.url()));
pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
pg.on('pageerror', e => errs.push('pageerror: ' + e.message));
await pg.goto(URL0, { waitUntil: 'load' });
await pg.waitForTimeout(800);
const tab = async (view, key, page = pg) => { await page.click('#tab-' + view + '-' + key); await page.waitForTimeout(60); };

/* ---------------- Unit converter ---------------- */
const catIdx = { length: 0, mass: 1, volume: 2, temperature: 3, area: 4, speed: 5, time: 6, pressure: 7, energy: 8, power: 9, data: 10, fuel: 11, angle: 12, force: 13, torque: 14, frequency: 15, density: 16 };
const nCats = await pg.$$eval('#cats .cat-btn', bs => bs.length);
rec('converter', '17 category buttons', nCats === 17, String(nCats));
async function conv(cat, from, to, val) {
  await pg.locator('#cats .cat-btn').nth(catIdx[cat]).click();
  await pg.selectOption('#fromUnit', from);
  await pg.selectOption('#toUnit', to);
  await pg.fill('#fromVal', String(val));
  const exact = await pg.textContent('#exactVal');
  const toVal = await pg.inputValue('#toVal');
  const m = exact.match(/= (-?[0-9.]+(?:e[-+]?\d+)?) /);
  return { exact, toVal, num: m ? Number(m[1]) : NaN };
}
// Reference values: NIST SP 811 / exact definitions
const cases = [
  ['length', 'mi', 'km', 1, 1.609344], ['length', 'nmi', 'ft', 1, 1852 / 0.3048], ['length', 'ly', 'm', 1, 9460730472580800], ['length', 'au', 'km', 1, 149597870.7],
  ['mass', 'lb', 'kg', 1, 0.45359237], ['mass', 'ozt', 'g', 1, 31.1034768], ['mass', 'st', 'lb', 1, 14], ['mass', 'impton', 'lb', 1, 2240], ['mass', 'uston', 'lb', 1, 2000],
  ['volume', 'usgal', 'l', 1, 3.785411784], ['volume', 'impgal', 'l', 1, 4.54609], ['volume', 'tbspus', 'tspus', 1, 3], ['volume', 'usgal', 'usfloz', 1, 128], ['volume', 'impgal', 'impfloz', 1, 160],
  ['temperature', 'c', 'f', 100, 212], ['temperature', 'f', 'c', -40, -40], ['temperature', 'k', 'c', 0, -273.15], ['temperature', 'f', 'k', 98.6, 310.15],
  ['area', 'acre', 'ft2', 1, 43560], ['area', 'mi2', 'acre', 1, 640], ['area', 'ha', 'acre', 1, 10000 / 4046.8564224],
  ['speed', 'kn', 'kmh', 1, 1.852], ['speed', 'mph', 'ms', 1, 0.44704], ['speed', 'mach', 'ms', 1, 340.29],
  ['time', 'wk', 'h', 1, 168], ['time', 'yr', 'd', 1, 365.25],
  ['pressure', 'atm', 'psi', 1, 101325 / (0.45359237 * 9.80665 / 0.0254 ** 2)], ['pressure', 'atm', 'torr', 1, 760], ['pressure', 'bar', 'kpa', 1, 100], ['pressure', 'mmhg', 'pa', 1, 133.322387415],
  ['energy', 'kcal', 'kj', 1, 4.184], ['energy', 'kwh', 'kj', 1, 3600], ['energy', 'btu', 'j', 1, 1055.05585262], ['energy', 'ev', 'j', 1, 1.602176634e-19],
  ['power', 'hp', 'w', 1, 550 * 0.3048 * 0.45359237 * 9.80665], ['power', 'ps', 'w', 1, 735.49875],
  ['data', 'gib', 'gb', 1, 1.073741824], ['data', 'byte', 'bit', 1, 8], ['data', 'pib', 'byte', 1, 2 ** 50],
  ['fuel', 'mpgus', 'l100', 30, 100 * 3.785411784 / (30 * 1.609344)], ['fuel', 'l100', 'mpgus', 10, 100 * 3.785411784 / (10 * 1.609344)], ['fuel', 'l100', 'kml', 10, 10], ['fuel', 'mpgimp', 'mpgus', 1, 3.785411784 / 4.54609], ['fuel', 'l100', 'l100', 7, 7],
  ['angle', 'rad', 'deg', Math.PI, 180], ['angle', 'gon', 'turn', 400, 1], ['angle', 'deg', 'arcsec', 1, 3600],
  ['force', 'lbf', 'n', 1, 0.45359237 * 9.80665], ['force', 'kgf', 'n', 1, 9.80665], ['force', 'n', 'dyn', 1, 100000],
  ['torque', 'lbft', 'lbin', 1, 12], ['torque', 'lbft', 'nm', 1, 0.3048 * 0.45359237 * 9.80665],
  ['frequency', 'hz', 'rpm', 60, 3600], ['frequency', 'ghz', 'mhz', 1, 1000],
  ['density', 'gcm3', 'lbft3', 1, 1000 / (0.45359237 / 0.3048 ** 3)], ['density', 'lbgal', 'kgm3', 1, 0.45359237 / 0.003785411784],
];
const seenCats = new Set();
for (const [cat, f, t, v, exp] of cases) {
  const r = await conv(cat, f, t, v);
  seenCats.add(cat);
  rec('converter', `${cat}: ${v} ${f} -> ${t}`, close(r.num, exp, 1e-12), `got ${r.num} want ${exp}`);
}
rec('converter', 'all 17 categories exercised', seenCats.size === 17, String(seenCats.size));
// reverse direction typing in To box
await pg.locator('#cats .cat-btn').nth(catIdx.length).click();
await pg.selectOption('#fromUnit', 'm'); await pg.selectOption('#toUnit', 'ft');
await pg.fill('#toVal', '1');
rec('converter', 'typing in To box back-converts (1 ft -> 0.3048 m)', (await pg.inputValue('#fromVal')) === '0.3048', await pg.inputValue('#fromVal'));
// swap
await pg.fill('#fromVal', '2'); await pg.click('#swapBtn');
rec('converter', 'swap units', (await pg.inputValue('#fromUnit')) === 'ft' && (await pg.inputValue('#toUnit')) === 'm', await pg.textContent('#exactVal'));
// comma input
await pg.fill('#fromVal', '1,000');
rec('converter', 'accepts 1,000 with comma', /1000 ft = 304\.8 m/.test(await pg.textContent('#exactVal')), await pg.textContent('#exactVal'));
// temperature below absolute zero
let r = await conv('temperature', 'c', 'k', -300);
rec('converter', 'temp below absolute zero flagged (-300 C)', /Below absolute zero/.test(r.exact), r.exact + ' | toVal=' + r.toVal);
const kList = await pg.$$eval('#allUnits .uval', els => els.map(e => e.textContent));
rec('converter', 'all-units list shows "below 0 K"', kList.some(s => s.startsWith('below 0 K')), kList.join(' | '));
r = await conv('temperature', 'k', 'c', -1);
rec('converter', 'negative kelvin flagged', /Below absolute zero/.test(r.exact), r.exact);
r = await conv('temperature', 'c', 'k', -273.15);
rec('converter', 'exactly absolute zero not flagged', !/Below/.test(r.exact), r.exact);
// fuel zero
r = await conv('fuel', 'mpgus', 'l100', 0);
rec('converter', 'fuel 0 -> "not defined"', /Not defined for 0/.test(r.exact) && r.toVal === '', r.exact);
// garbage input
r = await conv('length', 'm', 'ft', 'abc');
rec('converter', 'non-numeric input shows dash, no crash', r.exact === '—' && r.toVal === '', r.exact);
// precision control
await pg.fill('#fromVal', '1'); await pg.selectOption('#fromUnit', 'm'); await pg.selectOption('#toUnit', 'ft');
const precBtns = await pg.$$eval('#precSeg button[data-sig]', bs => bs.map(x => x.getAttribute('data-sig')));
await pg.click('#precSeg button[data-sig="' + precBtns[0] + '"]');
const v0 = await pg.inputValue('#toVal');
await pg.click('#precSeg button[data-sig="full"]').catch(() => {});
const vF = await pg.inputValue('#toVal');
rec('converter', 'precision buttons change digits', v0 !== vF, `${precBtns.join(',')} -> ${v0} vs ${vF}`);
// volume cooking panel visible only for volume
await pg.locator('#cats .cat-btn').nth(catIdx.volume).click();
const cookVol = await pg.$eval('#cookPanel', e => !e.hidden);
await pg.locator('#cats .cat-btn').nth(catIdx.mass).click();
const cookMass = await pg.$eval('#cookPanel', e => !e.hidden);
rec('converter', 'cooking panel only on Volume', cookVol && !cookMass);
// click a unit in "every unit" list
await pg.locator('#cats .cat-btn').nth(catIdx.mass).click();
await pg.locator('#allUnits .au-btn').nth(4).click();
rec('converter', 'clicking an "every unit" row sets To unit', (await pg.inputValue('#toUnit')) === 'oz', await pg.inputValue('#toUnit'));

/* ---------------- IPv4 ---------------- */
await pg.click('#modeSubnet');
await tab('subnet', 'ipv4');
const T = async id => (await pg.textContent('#' + id)).trim();
async function v4(ip) { await pg.fill('#ipInput', ip); }
await v4('192.168.1.10/24');
let got = { n: await T('rNetwork'), bc: await T('rBroadcast'), m: await pg.inputValue('#maskInput'), w: await T('rWildcard'), f: await T('rFirst'), l: await T('rLast'), t: await T('rTotal'), u: await T('rUsable'), c: await T('rClass'), ty: await T('rType') };
rec('ipv4', '192.168.1.10/24 basics', got.n === '192.168.1.0/24' && got.bc === '192.168.1.255' && got.m === '255.255.255.0' && got.w === '0.0.0.255' && got.f === '192.168.1.1' && got.l === '192.168.1.254' && got.t === '256' && got.u === '254' && got.c === 'C' && /192\.168/.test(got.ty), JSON.stringify(got));
{
  // Address type value must not break inside a number ("19" / "2.168..."): each word stays on one line.
  const split = await pg.$eval('#rType', el => {
    const node = el.firstChild; const text = node.textContent; const bad = [];
    const re = /[0-9][0-9./]*[0-9]/g; let m;
    while ((m = re.exec(text))) { const r = document.createRange(); r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length); const tops = new Set(Array.from(r.getClientRects()).map(x => Math.round(x.top))); if (tops.size > 1) bad.push(m[0]); }
    return bad;
  });
  rec('ipv4', 'address type does not split a number across lines', split.length === 0, split.join(', '));
}
await v4('203.0.113.77/20');
rec('ipv4', '203.0.113.77/20', (await T('rNetwork')) === '203.0.112.0/20' && (await T('rBroadcast')) === '203.0.127.255' && (await pg.inputValue('#maskInput')) === '255.255.240.0' && (await T('rUsable')) === '4,094', `${await T('rNetwork')} ${await T('rBroadcast')} ${await T('rUsable')}`);
await v4('10.20.30.40');
await pg.fill('#maskInput', '255.255.255.192');
rec('ipv4', 'mask -> prefix sync (255.255.255.192 = /26)', (await pg.inputValue('#prefixNum')) === '26' && (await pg.inputValue('#prefixRange')) === '26' && (await T('rNetwork')) === '10.20.30.0/26', `${await pg.inputValue('#prefixNum')} ${await T('rNetwork')}`);
await pg.fill('#prefixNum', '19');
rec('ipv4', 'prefix -> mask sync (/19 = 255.255.224.0)', (await pg.inputValue('#maskInput')) === '255.255.224.0' && (await T('rNetwork')) === '10.20.0.0/19', `${await pg.inputValue('#maskInput')} ${await T('rNetwork')}`);
await pg.locator('#prefixRange').fill('28');
rec('ipv4', 'slider -> mask sync (/28)', (await pg.inputValue('#maskInput')) === '255.255.255.240' && (await pg.inputValue('#prefixNum')) === '28');
await v4('10.0.0.1/31');
rec('ipv4', '/31 RFC 3021', (await T('rFirst')) === '10.0.0.0' && (await T('rLast')) === '10.0.0.1' && (await T('rUsable')) === '2' && await pg.$eval('#rNote', e => !e.hidden && /3021/.test(e.textContent)), `${await T('rFirst')}-${await T('rLast')} usable ${await T('rUsable')}`);
await v4('10.0.0.7/32');
rec('ipv4', '/32 host route', (await T('rFirst')) === '10.0.0.7' && (await T('rLast')) === '10.0.0.7' && (await T('rUsable')) === '1' && (await pg.inputValue('#maskInput')) === '255.255.255.255');
await v4('8.8.8.8/0');
rec('ipv4', '/0', (await T('rNetwork')) === '0.0.0.0/0' && (await T('rBroadcast')) === '255.255.255.255' && (await T('rTotal')) === '4,294,967,296', `${await T('rNetwork')} ${await T('rTotal')}`);
await v4('255.255.255.254/30');
rec('ipv4', 'top-of-range 255.255.255.254/30', (await T('rNetwork')) === '255.255.255.252/30' && (await T('rBroadcast')) === '255.255.255.255' && (await T('rClass')).startsWith('E'));
for (const [ip, want] of [['127.0.0.1', 'Loopback'], ['169.254.3.4', 'Link-local'], ['172.20.1.1', '172.16.0.0/12'], ['172.32.1.1', 'Public'], ['224.0.0.5', 'Multicast'], ['8.8.8.8', 'Public']]) {
  await v4(ip); rec('ipv4', 'type ' + ip, (await T('rType')).includes(want), await T('rType'));
}
await pg.fill('#maskInput', '255.0.255.0');
rec('ipv4', 'non-contiguous mask rejected', await pg.$eval('#v4Err', e => !e.hidden && /contiguous/.test(e.textContent)));
for (const bad of ['256.1.1.1', '1.2.3', '1.2.3.4/33', '1.2.3.4/']) { await v4(bad); rec('ipv4', 'rejects ' + bad, await pg.$eval('#v4Err', e => !e.hidden)); }
await v4('192.168.1.0/24');
await pg.fill('#splitCount', '4');
let rows = await pg.$$eval('#splitBody tr', trs => trs.map(tr => Array.from(tr.children).map(td => td.textContent)));
rec('ipv4', 'split /24 into 4 -> /26', (await pg.inputValue('#splitPrefix')) === '26' && rows.length === 4 && rows[1].join('|') === '2|192.168.1.64/26|192.168.1.64|192.168.1.127|192.168.1.65 – 192.168.1.126|62', JSON.stringify(rows[1]));
await pg.fill('#splitCount', '5');
rows = await pg.$$eval('#splitBody tr', trs => trs.length);
rec('ipv4', 'split count 5 rounds up to 8 subnets (/27)', rows === 8 && (await pg.inputValue('#splitPrefix')) === '27', `rows ${rows}`);
await pg.fill('#splitPrefix', '31');
rows = await pg.$$eval('#splitBody tr', trs => trs.map(tr => Array.from(tr.children).map(td => td.textContent)));
rec('ipv4', 'split to /31 (128 rows, 2 hosts)', rows.length === 128 && rows[0][5] === '2' && rows[127][1] === '192.168.1.254/31', JSON.stringify(rows[127]));
await pg.fill('#splitPrefix', '32');
rows = await pg.$$eval('#splitBody tr', trs => trs.length);
rec('ipv4', 'split to /32 (256 rows)', rows === 256 && (await T('splitNote')) === '', `rows ${rows} note "${await T('splitNote')}"`);
await pg.fill('#splitPrefix', '20');
rec('ipv4', 'split prefix shorter than base rejected', await pg.$eval('#splitErr', e => !e.hidden));
await v4('10.0.0.0/8'); await pg.fill('#splitPrefix', '24');
rec('ipv4', 'large split capped at 256 rows with note', (await pg.$$eval('#splitBody tr', t => t.length)) === 256 && /65,536/.test(await T('splitNote')), await T('splitNote'));
await pg.fill('#splitCount', '0');
rec('ipv4', 'split count 0 rejected', await pg.$eval('#splitErr', e => !e.hidden));
const bin = await pg.$$eval('#v4Binary .bin-bits', e => e.map(x => x.textContent));
rec('ipv4', 'binary view', bin[1] === '11111111.00000000.00000000.00000000', bin.join(' '));

/* ---------------- IPv6 ---------------- */
await tab('subnet', 'ipv6');
async function v6(a) { await pg.fill('#v6Input', a); }
await v6('2001:db8::1/64');
got = { c: await T('r6AddrComp'), e: await T('r6AddrExp'), n: await T('r6Network'), l: await T('r6Last'), t: await T('r6Total'), ty: await T('r6Type'), rv: await T('r6Rev'), s64: await T('r6Sub64') };
rec('ipv6', '2001:db8::1/64 basics', got.c === '2001:db8::1' && got.e === '2001:0db8:0000:0000:0000:0000:0000:0001' && got.n === '2001:db8::/64' && got.l === '2001:db8::ffff:ffff:ffff:ffff' && got.t.startsWith('2^64 = 18,446,744,073,709,551,616') && /Documentation/.test(got.ty), JSON.stringify(got));
rec('ipv6', 'ip6.arpa reverse name', got.rv === '1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.8.b.d.0.1.0.0.2.ip6.arpa', got.rv);
await v6('2001:0db8:0000:0000:0001:0000:0000:0001');
rec('ipv6', 'RFC 5952 compression (first longest zero run)', (await T('r6AddrComp')) === '2001:db8::1:0:0:1', await T('r6AddrComp'));
await v6('2001:db8:0:1:1:1:1:1');
rec('ipv6', 'single zero group not compressed', (await T('r6AddrComp')) === '2001:db8:0:1:1:1:1:1', await T('r6AddrComp'));
await v6('2001:DB8::ABCD');
rec('ipv6', 'uppercase input normalised', (await T('r6AddrComp')) === '2001:db8::abcd');
for (const [a, want] of [['::', 'Unspecified'], ['::1', 'Loopback'], ['::ffff:c000:201', 'IPv4-mapped'], ['ff02::1', 'Multicast'], ['fe80::1', 'Link-local'], ['febf::1', 'Link-local'], ['fec0::1', 'Global / other'], ['fd12:3456::1', 'Unique local'], ['fc00::1', 'Unique local'], ['2001::1', 'Teredo'], ['2001:2::5', 'Benchmarking'], ['2606:4700::1111', 'Global unicast'], ['3fff::1', 'Global unicast']]) {
  await v6(a); rec('ipv6', 'type ' + a, (await T('r6Type')).includes(want), await T('r6Type'));
}
await v6('2001:db8:abcd:12::/56');
rec('ipv6', '/56 network math', (await T('r6Network')) === '2001:db8:abcd::/56' && (await T('r6Last')) === '2001:db8:abcd:ff:ffff:ffff:ffff:ffff' && (await T('r6Sub64')).startsWith('2^8 = 256'), `${await T('r6Network')} ${await T('r6Last')} ${await T('r6Sub64')}`);
await v6('2001:db8::5/128');
rec('ipv6', '/128 single address', (await T('r6Network')) === '2001:db8::5/128' && (await T('r6Last')) === '2001:db8::5' && (await T('r6Total')).startsWith('2^0 = 1'), await T('r6Total'));
await v6('2001:db8::/0');
rec('ipv6', '/0', (await T('r6Network')) === '::/0' && (await T('r6Last')) === 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', await T('r6Network'));
await pg.fill('#v6Prefix', '48');
rec('ipv6', 'prefix box -> recompute', (await T('r6Network')) === '2001:db8::/48' && (await pg.inputValue('#v6PrefixRange')) === '48');
for (const bad of ['2001:db8:::1', '1:2:3:4:5:6:7:8:9', 'gggg::1', '1::2::3', '1:2:3:4:5:6:7', '::ffff:192.0.2.1', '2001:db8::1/129']) { await v6(bad); rec('ipv6', 'rejects ' + bad, await pg.$eval('#v6Err', e => !e.hidden), await T('v6Err')); }
await v6('2001:db8:abcd::/48');
await pg.fill('#split6Prefix', '64');
rows = await pg.$$eval('#split6Body tr', trs => trs.map(tr => Array.from(tr.children).map(td => td.textContent)));
rec('ipv6', 'split /48 into /64 (capped 256, note)', rows.length === 256 && rows[1][1] === '2001:db8:abcd:1::/64' && rows[1][4] === '2001:db8:abcd:1:ffff:ffff:ffff:ffff' && /65,536/.test(await T('split6Note')), `${JSON.stringify(rows[1])} / ${await T('split6Note')}`);
await pg.fill('#split6Count', '3');
rows = await pg.$$eval('#split6Body tr', t => t.length);
rec('ipv6', 'split count 3 -> 4 x /50', rows === 4 && (await pg.inputValue('#split6Prefix')) === '50', `rows ${rows} prefix ${await pg.inputValue('#split6Prefix')}`);
await pg.fill('#split6Prefix', '40');
rec('ipv6', 'split prefix shorter than base rejected', await pg.$eval('#split6Err', e => !e.hidden));
await v6('2001:db8:abcd::/56');
rec('ipv6', 'changing the base prefix keeps the subnet count (4 x /58)', (await pg.inputValue('#split6Count')) === '4' && (await pg.inputValue('#split6Prefix')) === '58' && (await pg.$$eval('#split6Body tr', t => t.length)) === 4, `count ${await pg.inputValue('#split6Count')} prefix ${await pg.inputValue('#split6Prefix')}`);
const blocks = await pg.$$eval('#v6Blocks .vb-hex', e => e.map(x => x.textContent));
rec('ipv6', 'per-block view', blocks.length === 8 && blocks[1] === '0db8', blocks.join(':'));

/* ---------------- Crypto ---------------- */
await pg.click('#modeCrypto');
await tab('crypto', 'text');
const waitVal = async (id, prev = '') => { for (let i = 0; i < 60; i++) { const v = await pg.inputValue('#' + id); if (v && v !== prev) return v; await pg.waitForTimeout(100); } return ''; };
const errOf = id => pg.$eval('#' + id, e => e.hidden ? '' : e.textContent);
const msg = 'Hello, OmniForge ✓ 🔐 — ünïcödé\nline 2';
// AES
await pg.fill('#aesText', msg); await pg.fill('#aesPass', 'correct horse battery'); await pg.fill('#aesPass2', 'correct horse battery');
await pg.click('#aesEncBtn');
const aesBlob = await waitVal('aesOut');
rec('aes', 'encrypt produces base64 blob', /^[A-Za-z0-9+/]+=*$/.test(aesBlob), aesBlob.slice(0, 40) + '…');
await pg.fill('#aesText', aesBlob); await pg.$eval('#aesOut', e => { e.value = '' }); await pg.click('#aesDecBtn');
rec('aes', 'decrypt round trip', (await waitVal('aesOut')) === msg);
{
  // the two password boxes must match before encrypting
  await pg.fill('#aesText', 'confirm check'); await pg.fill('#aesPass', 'correct horse battery'); await pg.fill('#aesPass2', 'correct horse batery');
  await pg.$eval('#aesOut', e => { e.value = '' }); await pg.click('#aesEncBtn'); await pg.waitForTimeout(150);
  rec('aes', 'mismatched password boxes: refused, nothing encrypted', /do not match/.test(await errOf('aesErr')) && (await pg.inputValue('#aesOut')) === '', await errOf('aesErr'));
  // a weak password needs a second press
  await pg.fill('#aesPass', 'summer2026'); await pg.fill('#aesPass2', 'summer2026');
  const hint = await pg.$eval('#aesPassHint', e => e.hidden ? '' : e.textContent);
  rec('aes', 'weak password shows a strength hint with an estimate', /Weak password \(rough estimate: about \d+ bits\)/.test(hint), hint);
  await pg.click('#aesEncBtn'); await pg.waitForTimeout(150);
  rec('aes', 'weak password: first press explains and encrypts nothing', /weak .*Press Encrypt again/.test(await errOf('aesErr')) && (await pg.inputValue('#aesOut')) === '', await errOf('aesErr'));
  await pg.click('#aesEncBtn');
  const weakBlob = await (async () => { for (let i = 0; i < 80; i++) { const v = await pg.inputValue('#aesOut'); if (v) return v; await pg.waitForTimeout(100); } return ''; })();
  rec('aes', 'weak password: second press goes ahead', /^SFgC/.test(weakBlob), weakBlob.slice(0, 12));
  await pg.fill('#aesPass', 'a much longer passphrase here'); const hint2 = await pg.$eval('#aesPassHint', e => e.hidden ? '' : e.textContent);
  rec('aes', 'strong passphrase clears the hint', hint2 === '', hint2);
  await pg.fill('#aesPass', 'correct horse battery'); await pg.fill('#aesPass2', 'correct horse battery');
}
const waitErr = async (id, ms = 8000) => { for (let t = 0; t < ms; t += 100) { const e = await errOf(id); if (e) return e; await pg.waitForTimeout(100); } return ''; };
const clearOut = id => pg.$eval('#' + id, e => { e.value = '' });
async function pbkdfKey(pw, salt, iterations, usage = ['decrypt']) {
  const base = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, usage);
}
async function argonKey(pw, salt, m, t, p, usage = ['decrypt']) {
  const raw = argon2id(new TextEncoder().encode(pw), salt, { m, t, p, dkLen: 32 });
  return webcrypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, usage);
}
async function hkdfAes(ss, info, usage = ['decrypt']) {
  const hk = await webcrypto.subtle.importKey('raw', ss, 'HKDF', false, ['deriveKey']);
  return webcrypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode(info) }, hk, { name: 'AES-GCM', length: 256 }, false, usage);
}
// independent decrypt in Node (format v2, Argon2id: "HX" 02 01 02 | m u32 | t | p | salt16 | iv12 | ct, header = GCM AAD)
{
  const raw = Buffer.from(aesBlob, 'base64');
  const hdrOk = raw.subarray(0, 5).toString('hex') === '4858020102' && raw.readUInt32BE(5) === 65536 && raw[9] === 3 && raw[10] === 1;
  rec('aes', 'v2 header: magic HX, version 2, text type, Argon2id 64 MiB, 3 passes, 1 lane', hdrOk, raw.subarray(0, 11).toString('hex'));
  const key = await argonKey('correct horse battery', raw.subarray(11, 27), 65536, 3, 1);
  const pt = new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(27, 39), additionalData: raw.subarray(0, 39) }, key, raw.subarray(39)));
  rec('aes', 'blob decrypts independently in Node (reference Argon2id, AES-256-GCM, header as AAD)', pt === msg);
  // header tampering: lower the memory setting in the header
  const t = Buffer.from(raw); t.writeUInt32BE(32768, 5);
  await pg.fill('#aesText', t.toString('base64')); await clearOut('aesOut'); await pg.click('#aesDecBtn');
  const te = await waitErr('aesErr');
  rec('aes', 'changing the header (Argon2id memory) makes decryption fail', /Could not decrypt/.test(te) && (await pg.inputValue('#aesOut')) === '', te);
  // v2 PBKDF2 blob (kdf 01, 600k) made in Node still decrypts
  {
    const salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12));
    const hdr = Buffer.alloc(37); hdr.write('HX', 0, 'latin1'); hdr[2] = 2; hdr[3] = 1; hdr[4] = 1; hdr.writeUInt32BE(600000, 5); Buffer.from(salt).copy(hdr, 9); Buffer.from(iv).copy(hdr, 25);
    const k = await pbkdfKey('correct horse battery', salt, 600000, ['encrypt']);
    const c = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: hdr }, k, new TextEncoder().encode('pbkdf2 v2 ' + msg)));
    await pg.fill('#aesText', Buffer.concat([hdr, c]).toString('base64')); await clearOut('aesOut'); await pg.click('#aesDecBtn');
    rec('aes', 'v2 PBKDF2 blob (600k) from the previous version still decrypts', (await waitVal('aesOut')) === 'pbkdf2 v2 ' + msg, await errOf('aesErr'));
  }
  // legacy v1 blob made in Node (210k, no header) still decrypts
  const salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const lk = await pbkdfKey('correct horse battery', salt, 210000, ['encrypt']);
  const lct = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, lk, new TextEncoder().encode('legacy ' + msg)));
  await pg.fill('#aesText', Buffer.concat([salt, iv, lct]).toString('base64')); await clearOut('aesOut'); await pg.click('#aesDecBtn');
  rec('aes', 'legacy v1 blob (210k, no header) still decrypts', (await waitVal('aesOut')) === 'legacy ' + msg, await errOf('aesErr'));
  await pg.fill('#aesText', aesBlob);
}
await pg.fill('#aesPass', 'wrong'); await clearOut('aesOut'); await pg.click('#aesDecBtn');
let we = await waitErr('aesErr');
rec('aes', 'wrong password rejected', /wrong password/.test(we), we);
const tampered = aesBlob.slice(0, -6) + (aesBlob.slice(-6, -5) === 'A' ? 'B' : 'A') + aesBlob.slice(-5);
await pg.fill('#aesPass', 'correct horse battery'); await pg.fill('#aesText', tampered); await pg.click('#aesDecBtn');
we = await waitErr('aesErr');
rec('aes', 'tampered blob rejected', /Could not decrypt/.test(we), we);
await pg.fill('#aesText', ''); await pg.click('#aesEncBtn');
rec('aes', 'empty text error', /Type the text/.test(await errOf('aesErr')));
// X-Wing (ML-KEM-768 + X25519)
await tab('crypto', 'pq');
await pg.click('#pqGenBtn');
const pub = await pg.inputValue('#pqPub'), priv = await pg.inputValue('#pqPriv');
rec('mlkem', 'X-Wing keygen sizes (public 1,216 / private 32 bytes)', Buffer.from(pub, 'base64').length === 1216 && Buffer.from(priv, 'base64').length === 32);
await pg.fill('#pqText', msg); await pg.click('#pqEncBtn');
const pqBlob = await waitVal('pqOut');
{
  const r = Buffer.from(pqBlob, 'base64');
  rec('mlkem', 'seal produces X-Wing v2 blob (header + X-Wing ct + IV + ct + tag)', r.length === 4 + 1120 + 12 + Buffer.from(msg).length + 16 && r.subarray(0, 4).toString('hex') === '48580211', String(r.length));
}
await pg.fill('#pqText', pqBlob); await clearOut('pqOut'); await pg.click('#pqDecBtn');
rec('mlkem', 'X-Wing open round trip', (await waitVal('pqOut')) === msg, await errOf('pqErr'));
{
  const raw = Buffer.from(pqBlob, 'base64');
  const ss = xwing.decapsulate(new Uint8Array(raw.subarray(4, 1124)), new Uint8Array(Buffer.from(priv, 'base64')));
  const key = await hkdfAes(ss, 'hexanvil/v2 X-Wing HKDF-SHA256 AES-256-GCM');
  const pt = new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(1124, 1136), additionalData: raw.subarray(0, 1124) }, key, raw.subarray(1136)));
  rec('mlkem', 'X-Wing blob opens independently with reference @noble/post-quantum + HKDF', pt === msg);
  // older ML-KEM-768 keys: new sealing is refused, but v2 (type 10) and v1 (no header) blobs still open
  const mk = ml_kem768.keygen();
  await pg.fill('#pqPub', Buffer.from(mk.publicKey).toString('base64')); await pg.fill('#pqPriv', Buffer.from(mk.secretKey).toString('base64'));
  await pg.fill('#pqText', 'mlkem v2'); await clearOut('pqOut'); await pg.click('#pqEncBtn'); await pg.waitForTimeout(150);
  rec('mlkem', 'new messages are not sealed to an older ML-KEM-only key', /sealed only to X-Wing keys/.test(await errOf('pqErr')) && (await pg.inputValue('#pqOut')) === '', await errOf('pqErr'));
  const e10 = ml_kem768.encapsulate(mk.publicKey), h10 = Buffer.from('48580210', 'hex'), iv10 = webcrypto.getRandomValues(new Uint8Array(12));
  const k10 = await hkdfAes(e10.sharedSecret, 'hexanvil/v2 ML-KEM-768 HKDF-SHA256 AES-256-GCM', ['encrypt']);
  const c10 = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv: iv10, additionalData: Buffer.concat([h10, e10.cipherText]) }, k10, new TextEncoder().encode('mlkem v2')));
  const b10 = Buffer.concat([h10, e10.cipherText, iv10, c10]).toString('base64');
  await pg.fill('#pqText', b10); await clearOut('pqOut'); await pg.click('#pqDecBtn');
  rec('mlkem', 'ML-KEM-768 v2 blob opens with the ML-KEM private key', (await waitVal('pqOut')) === 'mlkem v2', await errOf('pqErr'));
  const enc1 = ml_kem768.encapsulate(mk.publicKey);
  const k1 = await webcrypto.subtle.importKey('raw', enc1.sharedSecret, { name: 'AES-GCM' }, false, ['encrypt']);
  const iv1 = webcrypto.getRandomValues(new Uint8Array(12));
  const c1 = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv: iv1 }, k1, new TextEncoder().encode('legacy kem')));
  await pg.fill('#pqText', Buffer.concat([enc1.cipherText, iv1, c1]).toString('base64')); await clearOut('pqOut'); await pg.click('#pqDecBtn');
  rec('mlkem', 'legacy v1 ML-KEM blob (no header, no HKDF) still opens', (await waitVal('pqOut')) === 'legacy kem', await errOf('pqErr'));
  await pg.fill('#pqText', pqBlob); await clearOut('pqOut'); await pg.click('#pqDecBtn');
  let ke = await waitErr('pqErr');
  rec('mlkem', 'X-Wing blob with an ML-KEM private key gives a clear wrong-kind error', /wrong kind/.test(ke), ke);
  await pg.fill('#pqPub', pub); await pg.fill('#pqPriv', priv);
  // tampering with the X-Wing ciphertext breaks the seal
  const t = Buffer.from(raw); t[1050] ^= 1;
  await pg.fill('#pqText', t.toString('base64')); await clearOut('pqOut'); await pg.click('#pqDecBtn');
  ke = await waitErr('pqErr');
  rec('mlkem', 'tampered X-Wing ciphertext rejected', /Could not open/.test(ke), ke);
  // password-protected private key
  await pg.fill('#pqKeyPass', 'key pass phrase 2026'); await pg.click('#pqLockBtn');
  let wrapped = ''; for (let i = 0; i < 100; i++) { wrapped = await pg.inputValue('#pqPriv'); if (wrapped !== priv) break; await pg.waitForTimeout(100); }
  const wb = Buffer.from(wrapped, 'base64');
  rec('mlkem', 'Protect private key wraps it in a v2 Argon2id key blob', wb.subarray(0, 5).toString('hex') === '4858020202' && wb.length === 39 + 32 + 16 && await pg.$eval('#pqLockNote', e => !e.hidden), String(wb.length));
  await pg.fill('#pqText', pqBlob); await clearOut('pqOut'); await pg.click('#pqDecBtn');
  rec('mlkem', 'protected key opens a sealed message with the key password', (await waitVal('pqOut')) === msg, await errOf('pqErr'));
  await pg.fill('#pqKeyPass', 'wrong key pass'); await clearOut('pqOut'); await pg.click('#pqDecBtn');
  ke = await waitErr('pqErr');
  rec('mlkem', 'wrong key password rejected', /Could not unlock the private key/.test(ke) && (await pg.inputValue('#pqOut')) === '', ke);
  await pg.fill('#pqKeyPass', ''); await pg.click('#pqDecBtn');
  ke = await waitErr('pqErr');
  rec('mlkem', 'protected key without password asks for it', /password-protected/.test(ke), ke);
  {
    const k = await argonKey('key pass phrase 2026', wb.subarray(11, 27), wb.readUInt32BE(5), wb[9], wb[10]);
    const unwrapped = Buffer.from(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: wb.subarray(27, 39), additionalData: wb.subarray(0, 39) }, k, wb.subarray(39)));
    rec('mlkem', 'protected key unwraps independently in Node to the original key', unwrapped.toString('base64') === priv);
  }
  await pg.fill('#pqPriv', priv); await pg.fill('#pqKeyPass', '');
  // weak-password hint
  await pg.fill('#pqKeyPass', 'short'); const hint = await pg.$eval('#pqKeyPassHint', e => e.hidden ? '' : e.textContent);
  await pg.fill('#pqKeyPass', 'a much longer passphrase'); const hint2 = await pg.$eval('#pqKeyPassHint', e => e.hidden ? '' : e.textContent);
  rec('mlkem', 'weak key password shows a hint, long one clears it', /Weak password/.test(hint) && hint2 === '', hint);
  await pg.fill('#pqKeyPass', '');
  const kp = ml_kem768.keygen();
  const enc = ml_kem768.encapsulate(kp.publicKey);
  const ss2 = await pg.evaluate(([c, s]) => Array.from(window.MLKEM768.decapsulate(new Uint8Array(c), new Uint8Array(s))), [Array.from(enc.cipherText), Array.from(kp.secretKey)]);
  rec('mlkem', 'ML-KEM lib in the page decapsulates a reference-library ciphertext (interop)', Buffer.from(ss2).equals(Buffer.from(enc.sharedSecret)));
  const xk = xwing.keygen();
  const xe = xwing.encapsulate(xk.publicKey);
  const ss3 = await pg.evaluate(([c, s]) => Array.from(globalThis.HEXANVIL_LIBS.xwing.decapsulate(new Uint8Array(c), new Uint8Array(s))), [Array.from(xe.cipherText), Array.from(xk.secretKey)]);
  rec('mlkem', 'bundled X-Wing decapsulates a reference-library ciphertext (interop)', Buffer.from(ss3).equals(Buffer.from(xe.sharedSecret)));
}
await pg.click('#pqGenBtn'); // new keys, old blob
await pg.fill('#pqText', pqBlob); await clearOut('pqOut'); await pg.click('#pqDecBtn');
we = await waitErr('pqErr');
rec('mlkem', 'wrong private key rejected', /Could not open/.test(we), we);
await pg.fill('#pqPub', 'AAAA'); await pg.fill('#pqText', 'x'); await pg.click('#pqEncBtn');
rec('mlkem', 'bad public key rejected', /1,216 bytes/.test(await errOf('pqErr')) && /1,184 bytes/.test(await errOf('pqErr')));
// TC-9
await tab('crypto', 'toy');
const long = 'The quick brown fox jumps over the lazy dog. '.repeat(9) + '✓🔐';
for (const [label, text] of [['short', msg], ['multi-block 400+ bytes', long], ['1 char', 'x']]) {
  await pg.fill('#toyText', text); await pg.fill('#toyPass', 'tc9-pass'); await pg.$eval('#toyOut', e => { e.value = '' }); await pg.click('#toyEncBtn');
  const tb = await pg.inputValue('#toyOut');
  await pg.fill('#toyText', tb); await pg.$eval('#toyOut', e => { e.value = '' }); await pg.click('#toyDecBtn');
  rec('tc9', 'round trip ' + label, (await pg.inputValue('#toyOut')) === text, (await errOf('toyErr')));
  if (label === 'short') {
    await pg.fill('#toyPass', 'tc9-wrong'); await pg.$eval('#toyOut', e => { e.value = '' }); await pg.click('#toyDecBtn');
    rec('tc9', 'wrong password rejected', /Could not decrypt/.test(await errOf('toyErr')) && (await pg.inputValue('#toyOut')) === '');
    await pg.fill('#toyText', msg); await pg.fill('#toyPass', 'tc9-pass'); await pg.click('#toyEncBtn'); const b1 = await pg.inputValue('#toyOut');
    await pg.click('#toyEncBtn'); const b2 = await pg.inputValue('#toyOut');
    rec('tc9', 'random salt: same input gives different blobs', b1 !== b2);
  }
}

/* ---------------- Steganography ---------------- */
await tab('crypto', 'steg');
function makePng(w, h, alphaFn = () => 255) {
  const p = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) { p.data[i * 4] = (i * 37) & 255; p.data[i * 4 + 1] = (i * 91) & 255; p.data[i * 4 + 2] = (i * 13 + 7) & 255; p.data[i * 4 + 3] = alphaFn(i); }
  return PNG.sync.write(p);
}
function makeJpg(w, h) {
  const data = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = (i * 3) & 255; data[i * 4 + 1] = 128; data[i * 4 + 2] = (i >> 4) & 255; data[i * 4 + 3] = 255; }
  return jpeg.encode({ data, width: w, height: h }, 90).data;
}
async function setCover(buf, name, mime) {
  await pg.setInputFiles('#stegFile', { name, mimeType: mime, buffer: buf });
  for (let i = 0; i < 50; i++) { const t = await pg.textContent('#stegCap'); if (/can hold/.test(t) || !(await pg.$eval('#stegErr', e => e.hidden))) break; await pg.waitForTimeout(100); }
}
async function hide(text, pass) {
  await pg.fill('#stegMsg', text); await pg.fill('#stegPass', pass || ''); await pg.fill('#stegPassConfirm', pass || '');
  await pg.click('#stegHideBtn');
  for (let i = 0; i < 80; i++) { if (await pg.$('#stegResult a') || !(await pg.$eval('#stegErr', e => e.hidden))) break; await pg.waitForTimeout(100); }
  const a = await pg.$('#stegResult a');
  if (!a) return null;
  const bytes = await pg.evaluate(async () => { const r = await fetch(document.querySelector('#stegResult a').href); return Array.from(new Uint8Array(await r.arrayBuffer())); });
  return Buffer.from(bytes);
}
async function extract(buf, pass, name = 'stego.png', mime = 'image/png') {
  await pg.$eval('#stegOut', e => { e.value = '' });
  await pg.setInputFiles('#stegFile2', { name, mimeType: mime, buffer: buf });
  await pg.fill('#stegPass2', pass || '');
  await pg.click('#stegReadBtn');
  for (let i = 0; i < 60; i++) { if ((await pg.inputValue('#stegOut')) || !(await pg.$eval('#stegReadErr', e => e.hidden))) break; await pg.waitForTimeout(100); }
  return { out: await pg.inputValue('#stegOut'), err: await errOf('stegReadErr') };
}
await setCover(makePng(80, 60), 'cover.png', 'image/png');
await pg.fill('#stegMsg', ''); await pg.waitForTimeout(200);
const cap = await pg.textContent('#stegCap');
rec('steg', 'capacity readout (80x60 -> 1,796 bytes)', /80×60/.test(cap) && /1,796 bytes/.test(cap), cap);
rec('steg', 'capacity readout uses singular "1 byte"', /needs 1 byte —/.test(cap) && !/\b1 bytes\b/.test(cap), cap);
let png = await hide(msg);
rec('steg', 'hide in PNG produces PNG download', !!png && png.subarray(1, 4).toString() === 'PNG', await errOf('stegErr'));
fs.writeFileSync(OUT + '/stego.png', png);
let ex = await extract(png);
rec('steg', 'PNG cover round trip (no password)', ex.out === msg, ex.err);
png = await hide(msg, 'steg-pass');
ex = await extract(png, 'steg-pass');
rec('steg', 'PNG cover round trip (with password)', ex.out === msg, ex.err);
{
  // legacy v1 password payload (flags 1 | salt16 | iv12 | ct, 210k) embedded in Node still extracts
  const salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const lk = await pbkdfKey('steg-pass', salt, 210000, ['encrypt']);
  const lct = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, lk, new TextEncoder().encode('legacy steg')));
  const payload = Buffer.concat([Buffer.from([1]), salt, iv, lct]);
  const stream = Buffer.concat([Buffer.alloc(4), payload]); stream.writeUInt32BE(payload.length, 0);
  const img = PNG.sync.read(makePng(80, 60));
  let px = 0;
  for (let bit = 0; bit < stream.length * 8; bit++) { const v = (stream[bit >> 3] >> (7 - (bit & 7))) & 1; img.data[px] = (img.data[px] & 0xfe) | v; px++; if (px % 4 === 3) px++; }
  const lx = await extract(PNG.sync.write(img), 'steg-pass');
  rec('steg', 'legacy v1 password payload still extracts', lx.out === 'legacy steg', lx.err);
}
ex = await extract(png, '');
rec('steg', 'password-protected: asks for password', /password-protected/.test(ex.err), ex.err);
ex = await extract(png, 'nope');
rec('steg', 'wrong password rejected', /wrong password/.test(ex.err), ex.err);
ex = await extract(makePng(40, 40));
rec('steg', 'plain PNG: "no hidden message"', /No hidden message|not readable/.test(ex.err), ex.err);
await pg.fill('#stegMsg', 'x'.repeat(2000));
rec('steg', 'capacity readout flags too long', /too long/.test(await pg.textContent('#stegCap')));
await pg.click('#stegHideBtn'); await pg.waitForTimeout(300);
rec('steg', 'too-long message refused with clear error', /can only hold/.test(await errOf('stegErr')), await errOf('stegErr'));
// re-saved as JPG destroys message
{
  const dec = PNG.sync.read(png); const j = jpeg.encode({ data: dec.data, width: dec.width, height: dec.height }, 95).data;
  ex = await extract(j, 'steg-pass', 'resaved.jpg', 'image/jpeg');
  rec('steg', 'stego PNG re-saved as JPG -> clean error (expected loss)', ex.out === '' && ex.err !== '', ex.err);
}
// JPG cover
await setCover(makeJpg(96, 64), 'cover.jpg', 'image/jpeg');
const capJ = await pg.textContent('#stegCap');
png = await hide(msg);
ex = png ? await extract(png) : { out: '', err: 'no output: ' + (await errOf('stegErr')) };
rec('steg', 'JPG cover -> PNG output round trip (no password)', ex.out === msg, capJ + ' / ' + ex.err);
png = await hide(msg, 'jpeg cover passphrase 42');
ex = png ? await extract(png, 'jpeg cover passphrase 42') : { out: '', err: 'no output' };
rec('steg', 'JPG cover -> PNG output round trip (with password)', ex.out === msg, ex.err);
{
  await pg.fill('#stegMsg', msg); await pg.fill('#stegPass', 'jpeg cover passphrase 42'); await pg.fill('#stegPassConfirm', 'jpeg cover passphrase 24');
  await pg.$eval('#stegResult', e => { e.innerHTML = ''; }); await pg.click('#stegHideBtn'); await pg.waitForTimeout(150);
  rec('steg', 'mismatched password boxes: refused, no image made', /do not match/.test(await errOf('stegErr')) && !(await pg.$('#stegResult a')), await errOf('stegErr'));
  await pg.fill('#stegPass', ''); await pg.fill('#stegPassConfirm', '');
}
// transparent PNG covers: browsers can't keep LSBs in non-opaque pixels, so the tool must refuse cleanly
for (const [label, fn] of [['fully transparent', () => 0], ['partly translucent', i => (i % 7 === 0 ? 128 : 255)]]) {
  await setCover(makePng(80, 60, fn), label + '.png', 'image/png');
  png = await hide(msg);
  const e = await errOf('stegErr');
  rec('steg', label + ' PNG cover refused with clear message (no false "Done")', !png && /transparent/.test(e), e);
}
await setCover(makePng(80, 60, i => (i >= 2400 ? 0 : 255)), 'bottom-transparent.png', 'image/png');
png = await hide(msg);
ex = png ? await extract(png) : { out: '', err: 'no output: ' + (await errOf('stegErr')) };
rec('steg', 'PNG with transparency outside the payload area still works', ex.out === msg, ex.err);
// tiny image
await setCover(makePng(2, 2), 'tiny.png', 'image/png');
await pg.fill('#stegMsg', 'hi'); await pg.click('#stegHideBtn'); await pg.waitForTimeout(300);
rec('steg', 'tiny 2x2 cover refused cleanly', /can only hold/.test(await errOf('stegErr')), await errOf('stegErr'));
// non-image
await pg.setInputFiles('#stegFile', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await pg.waitForTimeout(500);
rec('steg', 'non-image file refused', /could not be read as an image/.test(await errOf('stegErr')), await errOf('stegErr'));

{
/* ---------------- File encryption ---------------- */
await tab('crypto', 'files');
const fileBytes = (sel) => pg.evaluate(async (q) => { const a = document.querySelector(q); if (!a) return null; const r = await fetch(a.href); return { name: a.download, bytes: Array.from(new Uint8Array(await r.arrayBuffer())) }; }, sel);
async function waitFor(sel, errSel) { for (let i = 0; i < 100; i++) { if (await pg.$(sel) || !(await pg.$eval(errSel, e => e.hidden))) break; await pg.waitForTimeout(100); } }
const original = nodeCrypto.randomBytes(300000);
await pg.setInputFiles('#fileEncIn', { name: 'Q4 plan.pdf', mimeType: 'application/pdf', buffer: original });
await pg.fill('#fileEncPass', 'correct horse battery'); await pg.fill('#fileEncPass2', 'correct horse battery');
await pg.click('#fileEncBtn'); await waitFor('#fileEncResult a', '#fileEncErr');
const enc = await fileBytes('#fileEncResult a');
const hxe = enc && Buffer.from(enc.bytes);
rec('file', 'encrypt gives a .hxe download', !!enc && enc.name === 'Q4 plan.pdf.hxe' && hxe.length === original.length + 39 + 16 + 2 + 11, enc ? enc.name + ' ' + hxe.length : await errOf('fileEncErr'));
rec('file', 'header: v2, type 04, Argon2id 64 MiB / 3 / 1', !!hxe && hxe.subarray(0, 11).toString('hex') === '48580204020001000003' + '01', hxe && hxe.subarray(0, 11).toString('hex'));
if (hxe) {
  const key = await argonKey('correct horse battery', hxe.subarray(11, 27), 65536, 3, 1);
  const pt = Buffer.from(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: hxe.subarray(27, 39), additionalData: hxe.subarray(0, 39) }, key, hxe.subarray(39)));
  const nl = pt.readUInt16BE(0);
  rec('file', 'decrypts independently in Node: name sealed inside, bytes identical', pt.subarray(2, 2 + nl).toString() === 'Q4 plan.pdf' && Buffer.compare(pt.subarray(2 + nl), original) === 0);
  rec('file', 'file name does not appear in the encrypted file', !hxe.includes(Buffer.from('Q4 plan')));
}
async function decFile(buf, pw, name = 'x.hxe') {
  await pg.$eval('#fileDecResult', e => { e.innerHTML = ''; });
  await pg.setInputFiles('#fileDecIn', { name, mimeType: 'application/octet-stream', buffer: buf });
  await pg.fill('#fileDecPass', pw);
  await pg.click('#fileDecBtn'); await waitFor('#fileDecResult a', '#fileDecErr');
  return { file: await fileBytes('#fileDecResult a'), err: await errOf('fileDecErr') };
}
let fd = await decFile(hxe, 'correct horse battery');
rec('file', 'decrypt in the page restores name and bytes', !!fd.file && fd.file.name === 'Q4 plan.pdf' && Buffer.compare(Buffer.from(fd.file.bytes), original) === 0, fd.err);
fd = await decFile(hxe, 'wrong password');
rec('file', 'wrong password: plain error, no download', !fd.file && /wrong password/.test(fd.err), fd.err);
const tampered = Buffer.from(hxe); tampered[5000] ^= 1;
fd = await decFile(tampered, 'correct horse battery');
rec('file', 'one changed byte: refused', !fd.file && /changed or damaged/.test(fd.err), fd.err);
const hdrTampered = Buffer.from(hxe); hdrTampered[9] = 2;
fd = await decFile(hdrTampered, 'correct horse battery');
rec('file', 'changed Argon2id setting in the header: refused', !fd.file && /wrong password|changed/.test(fd.err), fd.err);
fd = await decFile(Buffer.from('just some text, not encrypted'), 'x', 'notes.txt');
rec('file', 'a file that is not .hxe is named as such', !fd.file && /not a file encrypted by Hexanvil/.test(fd.err), fd.err);
const textBlob = Buffer.from(await pg.evaluate(async () => Array.from(await globalThis.HEXANVIL_PW.seal('pw', new TextEncoder().encode('hi'), 1))));
fd = await decFile(textBlob, 'pw');
rec('file', 'a text blob is not accepted as a file', !fd.file && /not a file encrypted by Hexanvil/.test(fd.err), fd.err);
await pg.setInputFiles('#fileEncIn', { name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) });
await pg.click('#fileEncBtn'); await waitFor('#fileEncResult a', '#fileEncErr');
const encEmpty = await fileBytes('#fileEncResult a');
fd = encEmpty ? await decFile(Buffer.from(encEmpty.bytes), 'correct horse battery') : { err: 'no file' };
rec('file', 'empty file round trip', !!fd.file && fd.file.name === 'empty.txt' && fd.file.bytes.length === 0, fd.err);
await pg.$eval('#fileEncIn', e => { e.value = ''; });
await pg.click('#fileEncBtn');
rec('file', 'no file chosen: asks for one', /Choose a file/.test(await errOf('fileEncErr')), await errOf('fileEncErr'));
await pg.fill('#fileEncPass', 'short');
rec('file', 'weak password hint', /Weak password/.test(await pg.$eval('#fileEncPassHint', e => e.hidden ? '' : e.textContent)));
{
  await pg.setInputFiles('#fileEncIn', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') });
  await pg.$eval('#fileEncResult', e => { e.innerHTML = ''; });
  await pg.fill('#fileEncPass', 'correct horse battery'); await pg.fill('#fileEncPass2', 'different');
  await pg.click('#fileEncBtn'); await pg.waitForTimeout(150);
  rec('file', 'mismatched password boxes: refused, no download', /do not match/.test(await errOf('fileEncErr')) && !(await pg.$('#fileEncResult a')), await errOf('fileEncErr'));
  await pg.fill('#fileEncPass', 'password1'); await pg.fill('#fileEncPass2', 'password1');
  await pg.click('#fileEncBtn'); await pg.waitForTimeout(150);
  rec('file', 'weak password: first press explains, no download', /weak .*Press Encrypt file again/.test(await errOf('fileEncErr')) && !(await pg.$('#fileEncResult a')), await errOf('fileEncErr'));
  await pg.click('#fileEncBtn'); await waitFor('#fileEncResult a', '#fileEncErr');
  rec('file', 'weak password: second press goes ahead', !!(await pg.$('#fileEncResult a')), await errOf('fileEncErr'));
  await pg.fill('#fileEncPass', ''); await pg.fill('#fileEncPass2', '');
}

/* ---------------- Signatures ---------------- */
await tab('crypto', 'sign');
const sigOk = () => pg.$eval('#sigOk', e => e.hidden ? '' : e.textContent);
const sigBad = () => pg.$eval('#sigOk', e => e.classList.contains('sig-bad'));
const b64 = (s) => Buffer.from(s.replace(/\s+/g, ''), 'base64');
for (const alg of ['ML-DSA-65', 'Ed25519']) {
  await pg.selectOption('#sigAlg', alg);
  await pg.click('#sigGenBtn');
  const pk = b64(await pg.inputValue('#sigPub')), sk = b64(await pg.inputValue('#sigPriv'));
  const want = alg === 'Ed25519' ? [32, 32, 64] : [1952, 4032, 3309];
  rec('sign', alg + ' keypair sizes', pk.length === want[0] && sk.length === want[1], pk.length + '/' + sk.length);
  await pg.fill('#sigMsg', 'Release 1.4.0 is ready.');
  await pg.click('#sigSignBtn');
  const sig = b64(await pg.inputValue('#sigOut'));
  rec('sign', alg + ' signature size', sig.length === want[2], String(sig.length));
  const m = Buffer.from('Release 1.4.0 is ready.');
  let indep;
  if (alg === 'Ed25519') indep = nodeCrypto.verify(null, m, nodeCrypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), pk]), format: 'der', type: 'spki' }), sig);
  else indep = ml_dsa65.verify(sig, m, pk);
  rec('sign', alg + ' signature verifies outside the page (' + (alg === 'Ed25519' ? 'Node/OpenSSL' : 'reference @noble build') + ')', indep);
  await pg.click('#sigVerifyBtn');
  rec('sign', alg + ' verify in the page: valid', /^Valid /.test(await sigOk()) && !(await sigBad()), await sigOk());
  await pg.fill('#sigMsg', 'Release 1.4.1 is ready.');
  await pg.click('#sigVerifyBtn');
  rec('sign', alg + ' changed message: not valid', /^Not valid/.test(await sigOk()) && (await sigBad()), await sigOk());
}
// Ed25519 signature made by Node verifies in the page
{
  const { publicKey, privateKey } = nodeCrypto.generateKeyPairSync('ed25519');
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(12);
  const m = Buffer.from('signed outside');
  await pg.fill('#sigPub', raw.toString('base64')); await pg.fill('#sigMsg', 'signed outside');
  await pg.fill('#sigOut', nodeCrypto.sign(null, m, privateKey).toString('base64'));
  await pg.click('#sigVerifyBtn');
  rec('sign', 'Ed25519 signature made by Node/OpenSSL verifies in the page', /^Valid /.test(await sigOk()), await sigOk());
  await pg.fill('#sigOut', Buffer.alloc(3309).toString('base64'));
  await pg.click('#sigVerifyBtn');
  rec('sign', 'signature of the wrong length for the key is named', /should be 64 bytes, but it is 3,309/.test(await errOf('sigErr')), await errOf('sigErr'));
}
await pg.fill('#sigPriv', 'AAAA'); await pg.click('#sigSignBtn');
rec('sign', 'bad private key explained', /4,032 bytes.*32 bytes/.test(await errOf('sigErr')), await errOf('sigErr'));
// password-locked signing keys
for (const alg of ['ML-DSA-65', 'Ed25519']) {
  await pg.selectOption('#sigAlg', alg); await pg.click('#sigGenBtn');
  const rawB64 = await pg.inputValue('#sigPriv');
  const raw = b64(rawB64), pk = b64(await pg.inputValue('#sigPub'));
  rec('sign', alg + ' new key: note says it is not locked yet and mentions the clipboard', /not locked yet.*clipboard/.test(await pg.$eval('#sigLockNote', e => e.hidden ? '' : e.textContent)));
  await pg.fill('#sigKeyPass', 'key passphrase 2026');
  await pg.click('#sigLockBtn');
  for (let i = 0; i < 80; i++) { if ((await pg.inputValue('#sigPriv')) !== rawB64 || !(await pg.$eval('#sigErr', e => e.hidden))) break; await pg.waitForTimeout(100); }
  const locked = b64(await pg.inputValue('#sigPriv'));
  rec('sign', alg + ' locked key: v2 header, type 05, Argon2id, ' + (raw.length + 55) + ' bytes', locked.length === raw.length + 39 + 16 && locked.subarray(0, 11).toString('hex') === '4858020502' + '000100000301', locked.length + ' ' + locked.subarray(0, 11).toString('hex'));
  const lk = await argonKey('key passphrase 2026', locked.subarray(11, 27), 65536, 3, 1);
  const un = Buffer.from(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: locked.subarray(27, 39), additionalData: locked.subarray(0, 39) }, lk, locked.subarray(39)));
  rec('sign', alg + ' locked key unlocks independently in Node to the same key', Buffer.compare(un, raw) === 0);
  rec('sign', alg + ' raw key bytes do not appear in the locked key', !locked.includes(raw.subarray(0, 16)));
  await pg.fill('#sigMsg', 'signed with a locked key');
  await pg.fill('#sigOut', '');
  await pg.click('#sigSignBtn');
  for (let i = 0; i < 60; i++) { if ((await pg.inputValue('#sigOut')) || !(await pg.$eval('#sigErr', e => e.hidden))) break; await pg.waitForTimeout(100); }
  const ls = b64(await pg.inputValue('#sigOut'));
  const lok = alg === 'Ed25519' ? nodeCrypto.verify(null, Buffer.from('signed with a locked key'), nodeCrypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), pk]), format: 'der', type: 'spki' }), ls) : ml_dsa65.verify(ls, Buffer.from('signed with a locked key'), pk);
  rec('sign', alg + ' signing with the locked key and its password gives a valid signature', lok, await errOf('sigErr'));
  await pg.fill('#sigKeyPass', 'wrong one'); await pg.fill('#sigOut', '');
  await pg.click('#sigSignBtn');
  for (let i = 0; i < 60; i++) { if (!(await pg.$eval('#sigErr', e => e.hidden))) break; await pg.waitForTimeout(100); }
  rec('sign', alg + ' wrong key password: plain error, no signature', /wrong key password/.test(await errOf('sigErr')) && (await pg.inputValue('#sigOut')) === '', await errOf('sigErr'));
  await pg.fill('#sigKeyPass', '');
  await pg.click('#sigSignBtn'); await pg.waitForTimeout(100);
  rec('sign', alg + ' locked key without a password asks for it', /locked\. Enter its key password/.test(await errOf('sigErr')), await errOf('sigErr'));
  await pg.fill('#sigKeyPass', 'x'); await pg.click('#sigLockBtn'); await pg.waitForTimeout(100);
  rec('sign', alg + ' locking twice is refused', /already locked/.test(await errOf('sigErr')), await errOf('sigErr'));
}
{
  // An X-Wing locked key (type 02) is not taken as a signing key, and vice versa.
  const xwLocked = Buffer.from(await pg.evaluate(async () => Array.from(await globalThis.HEXANVIL_PW.seal('pw', crypto.getRandomValues(new Uint8Array(32)), 2))));
  await pg.fill('#sigPriv', xwLocked.toString('base64')); await pg.fill('#sigKeyPass', 'pw'); await pg.fill('#sigMsg', 'm');
  await pg.click('#sigSignBtn'); await pg.waitForTimeout(150);
  rec('sign', 'a locked X-Wing key is not accepted for signing', /Paste a private key first/.test(await errOf('sigErr')), await errOf('sigErr'));
  await pg.fill('#sigKeyPass', '');
  // unlocked keys still work
  await pg.selectOption('#sigAlg', 'Ed25519'); await pg.click('#sigGenBtn');
  await pg.click('#sigSignBtn'); await pg.waitForTimeout(150); await pg.click('#sigVerifyBtn');
  rec('sign', 'unlocked keys still sign and verify', /^Valid /.test(await sigOk()), await sigOk());
  await pg.fill('#sigKeyPass', 'short');
  rec('sign', 'weak key password hint', /Weak password/.test(await pg.$eval('#sigKeyPassHint', e => e.hidden ? '' : e.textContent)));
  await pg.fill('#sigKeyPass', '');
}
// sign a file
await pg.selectOption('#sigAlg', 'ML-DSA-65'); await pg.click('#sigGenBtn');
const sfile = nodeCrypto.randomBytes(70000);
await pg.setInputFiles('#sigFile', { name: 'release.tar.gz', mimeType: 'application/gzip', buffer: sfile });
await pg.click('#sigSignBtn'); await pg.waitForTimeout(300);
const fsig = b64(await pg.inputValue('#sigOut')), fpk = b64(await pg.inputValue('#sigPub'));
rec('sign', 'signing a file signs its bytes', ml_dsa65.verify(fsig, sfile, fpk) && /file release\.tar\.gz/.test(await sigOk()), await sigOk());
await pg.click('#sigFileNote button');
await pg.click('#sigVerifyBtn');
rec('sign', '"Use the text instead" switches back to the message', /^Not valid. The message/.test(await sigOk()), await sigOk());

/* ---------------- Hash and HMAC ---------------- */
await tab('crypto', 'hash');
const hashRows = async () => Object.fromEntries((await pg.$$eval('#hashBody tr', trs => trs.map(tr => [tr.children[0].textContent, tr.children[1].textContent, tr.className]))).map(r => [r[0], r]));
await pg.fill('#hashText', 'abc'); await pg.fill('#hmacKey', ''); await pg.fill('#hashCompare', ''); await pg.waitForTimeout(250);
let hr = await hashRows();
rec('hash', '9 algorithms listed', Object.keys(hr).length === 9, Object.keys(hr).join());
rec('hash', 'SHA-256 of "abc"', hr['SHA-256'][1] === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
rec('hash', 'BLAKE3-256 of "abc"', hr['BLAKE3-256'][1] === '6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85');
rec('hash', 'SHA-1 and MD5 marked legacy', /legacy/.test(hr['SHA-1'][2]) && /legacy/.test(hr['MD5'][2]));
await pg.fill('#hashCompare', 'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD'); await pg.waitForTimeout(250);
hr = await hashRows();
rec('hash', 'compare: matching line highlighted', /match/.test(hr['SHA-256'][2]) && /matches SHA-256/.test(await T('hashSummary')), await T('hashSummary'));
await pg.fill('#hashCompare', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ae'); await pg.waitForTimeout(250);
rec('hash', 'compare: one digit off matches nothing', /does not match any line/.test(await T('hashSummary')), await T('hashSummary'));
await pg.fill('#hashCompare', '');
await pg.check('#hashB64'); await pg.waitForTimeout(100);
hr = await hashRows();
rec('hash', 'base64 view', hr['SHA-256'][1] === Buffer.from('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'hex').toString('base64') && (await T('hashValTh')) === 'Base64');
await pg.uncheck('#hashB64');
await pg.fill('#hashText', 'what do ya want for nothing?'); await pg.fill('#hmacKey', 'Jefe'); await pg.waitForTimeout(250);
hr = await hashRows();
rec('hash', 'HMAC-SHA-256 RFC 4231 test case 2', hr['HMAC-SHA-256'] && hr['HMAC-SHA-256'][1] === '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843', JSON.stringify(hr['HMAC-SHA-256']));
rec('hash', 'HMAC mode lists only the 5 HMAC hashes', Object.keys(hr).length === 5 && !hr['HMAC-MD5'], Object.keys(hr).join());
await pg.fill('#hashText', 'Hi There'); await pg.fill('#hmacKey', '0b'.repeat(20)); await pg.check('#hmacKeyHex'); await pg.waitForTimeout(250);
hr = await hashRows();
rec('hash', 'hex key: HMAC-SHA-512 RFC 4231 test case 1', hr['HMAC-SHA-512'] && hr['HMAC-SHA-512'][1] === '87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854');
await pg.fill('#hmacKey', 'xyz'); await pg.waitForTimeout(250);
rec('hash', 'bad hex key explained', /not valid hex/.test(await errOf('hashErr')), await errOf('hashErr'));
await pg.uncheck('#hmacKeyHex'); await pg.fill('#hmacKey', ''); await pg.waitForTimeout(200);
const hfile = nodeCrypto.randomBytes(2.5 * 1024 * 1024);
await pg.setInputFiles('#hashFile', { name: 'image.iso', mimeType: 'application/octet-stream', buffer: hfile });
for (let i = 0; i < 50; i++) { if (/the file image\.iso/.test(await T('hashSummary'))) break; await pg.waitForTimeout(100); }
hr = await hashRows();
rec('hash', '2.5 MB file: SHA-256, SHA3-512 and BLAKE2b match Node/OpenSSL', hr['SHA-256'][1] === nodeCrypto.createHash('sha256').update(hfile).digest('hex') && hr['SHA3-512'][1] === nodeCrypto.createHash('sha3-512').update(hfile).digest('hex') && hr['BLAKE2b-512'][1] === nodeCrypto.createHash('blake2b512').update(hfile).digest('hex'), await T('hashSummary'));
await pg.click('#hashFileNote button'); await pg.waitForTimeout(250);
rec('hash', '"Use the text instead" goes back to the text', /bytes of text/.test(await T('hashSummary')), await T('hashSummary'));

/* ---------------- Password generator ---------------- */
await tab('crypto', 'pass');
const pwOut = () => pg.inputValue('#pwOut');
let pw1 = await pwOut();
rec('password', 'default: 20 characters with all four kinds', pw1.length === 20 && /[a-z]/.test(pw1) && /[A-Z]/.test(pw1) && /\d/.test(pw1) && /[^A-Za-z0-9]/.test(pw1), pw1);
await pg.click('#pwGenBtn');
rec('password', 'new password each press', (await pwOut()) !== pw1);
await pg.$eval('#pwLen', e => { e.value = '64'; e.dispatchEvent(new Event('input', { bubbles: true })); });
rec('password', 'length slider', (await pwOut()).length === 64 && (await T('pwLenVal')) === '64');
await pg.uncheck('#pwSymbols'); await pg.check('#pwNoLook');
let many = '';
for (let i = 0; i < 40; i++) { await pg.click('#pwGenBtn'); many += await pwOut(); }
rec('password', 'no symbols and no look-alikes over 40 passwords', /^[A-Za-z0-9]+$/.test(many) && !/[Il1O0o]/.test(many));
rec('password', 'entropy line', /^About \d+ bits of randomness/.test(await T('pwBits')), await T('pwBits'));
for (const id of ['#pwLower', '#pwUpper', '#pwDigits']) await pg.uncheck(id);
rec('password', 'no kinds chosen: asks for one', /Pick at least one kind/.test(await errOf('pwErr')) && (await pwOut()) === '', await errOf('pwErr'));
for (const id of ['#pwLower', '#pwUpper', '#pwDigits', '#pwSymbols']) await pg.check(id);
await pg.uncheck('#pwNoLook');
}

/* ---------------- Network planning tools ---------------- */
await pg.click('#modeSubnet'); await pg.waitForTimeout(200);
await tab('subnet', 'vlsm');
const rowsOf = (id) => pg.$$eval('#' + id + ' tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent)));
const errVis = (id) => pg.$eval('#' + id, el => el.hidden ? '' : el.textContent);
let nrows = await rowsOf('vlsmBody');
rec('vlsm', 'default plan: 4 subnets, largest first', JSON.stringify(nrows.map(r => [r[0], r[2], r[5]])) === JSON.stringify([['Engineering', '10.0.0.0/25', '126'], ['Sales', '10.0.0.128/26', '62'], ['Guest Wi-Fi', '10.0.0.192/27', '30'], ['WAN link', '10.0.0.224/30', '2']]), JSON.stringify(nrows));
rec('vlsm', 'usable range and broadcast', nrows[0][3] === '10.0.0.1 – 10.0.0.126' && nrows[0][4] === '10.0.0.127', nrows[0].join(' | '));
rec('vlsm', 'summary counts used addresses', /228 of 256 addresses in 10\.0\.0\.0\/24/.test(await T('vlsmSummary')), await T('vlsmSummary'));
rec('vlsm', 'free space listed', (await T('vlsmFree')) === 'Still free: 10.0.0.228/30, 10.0.0.232/29, 10.0.0.240/28.', await T('vlsmFree'));
await pg.fill('#vlsmNeeds', 'WAN 2\nLoopback 1');
nrows = await rowsOf('vlsmBody');
rec('vlsm', 'default sizes 1 and 2 hosts as /30', nrows.map(r => r[2]).join() === '10.0.0.0/30,10.0.0.4/30', nrows.map(r => r[2]).join());
await pg.check('#vlsmP2p');
nrows = await rowsOf('vlsmBody');
rec('vlsm', 'RFC 3021 option gives /31 and /32', nrows.map(r => r[2] + ' ' + r[5]).join() === '10.0.0.0/31 2,10.0.0.2/32 1', nrows.map(r => r[2] + ' ' + r[5]).join());
await pg.uncheck('#vlsmP2p');
await pg.fill('#vlsmNeeds', 'A 200\nB 100');
rec('vlsm', 'too much demand gives a plain error', /need 384 addresses, but the \/24 base network has 256\. B is the first/.test(await errVis('vlsmErr')) && (await rowsOf('vlsmBody')).length === 0, await errVis('vlsmErr'));
await pg.fill('#vlsmNeeds', 'A 10\nbanana split');
rec('vlsm', 'bad line named', /^Line 2 \(banana split\)/.test(await errVis('vlsmErr')), await errVis('vlsmErr'));
await pg.fill('#vlsmBase', 'nonsense');
rec('vlsm', 'bad base network', /base network as a CIDR block/.test(await errVis('vlsmErr')), await errVis('vlsmErr'));
await pg.fill('#vlsmBase', '2001:db8:abcd::/48'); await pg.fill('#vlsmNeeds', 'Users 500\nServers /60\nLink /127');
nrows = await rowsOf('vlsmBody');
rec('vlsm', 'IPv6 plan', JSON.stringify(nrows.map(r => [r[0], r[2]])) === JSON.stringify([['Servers', '2001:db8:abcd::/60'], ['Users', '2001:db8:abcd:10::/64'], ['Link', '2001:db8:abcd:11::/127']]) && (await T('vlsmBcastTh')) === 'Last address' && (await errVis('vlsmErr')) === '', JSON.stringify(nrows));
await pg.fill('#vlsmBase', '10.0.0.77/24'); await pg.fill('#vlsmNeeds', 'Sales 50');
rec('vlsm', 'base with host bits rounded and noted', (await rowsOf('vlsmBody'))[0][2] === '10.0.0.0/26' && /rounded down to 10\.0\.0\.0\/24/.test(await T('vlsmSummary')), await T('vlsmSummary'));

const mergeOut = () => pg.$eval('#mergeOut', el => el.value);
rec('merge', 'default sample merges to 7 blocks', (await mergeOut()) === '10.0.0.5/32\n10.0.0.6/31\n10.0.0.8/29\n10.0.0.16/30\n10.0.0.20/32\n192.168.0.0/22\n2001:db8::/48', await mergeOut());
rec('merge', 'summary', /^6 entries merged into 7 blocks, covering 1,040 IPv4 addresses and 1,208,925,819,614,629,174,706,176 IPv6 addresses/.test(await T('mergeSummary')), await T('mergeSummary'));
await tab('subnet', 'merge');
await pg.fill('#mergeIn', '10.0.0.5/24\nfoo\n10.0.1.0/24 # second half');
rec('merge', 'bad lines and host bits reported, rest merged', (await mergeOut()) === '10.0.0.0/23' && /Line 2 \(foo\)/.test(await errVis('mergeErr')) && /Line 1 had host bits set/.test(await errVis('mergeErr')), (await mergeOut()) + ' :: ' + (await errVis('mergeErr')));
await pg.fill('#mergeIn', '0.0.0.0 - 255.255.255.255\n::/0');
rec('merge', 'whole address spaces', (await mergeOut()) === '0.0.0.0/0\n::/0', await mergeOut());
await pg.fill('#mergeIn', '1.1.1.1\n'.repeat(1001));
rec('merge', '1,000-line cap', /Up to 1000 lines/.test(await errVis('mergeErr')) && (await mergeOut()) === '', await errVis('mergeErr'));

nrows = await rowsOf('ovBody');
rec('overlap', 'default sample: 3 overlaps', nrows.length === 3 && nrows[0][1] === 'HQ LAN (10.1.0.0/16)' && nrows[0][3] === 'First contains the second' && nrows[2][3] === 'Partly overlap' && nrows[2][4] === '512', JSON.stringify(nrows));
rec('overlap', 'summary flags overlaps', (await T('ovSummary')) === '3 overlaps found among 5 networks.' && (await pg.$eval('#ovSummary', el => el.className)).includes('ov-bad'), await T('ovSummary'));
await tab('subnet', 'overlap');
await pg.fill('#ovIn', 'A 10.0.0.0/24\nB 10.0.1.0/24\nC 2001:db8::/33\nD 2001:db8:8000::/33');
rec('overlap', 'clean plan says no overlaps', (await T('ovSummary')) === 'No overlaps among 4 networks.' && (await rowsOf('ovBody')).length === 0 && (await pg.$eval('#ovSummary', el => el.className)).includes('ov-ok'), await T('ovSummary'));
await pg.fill('#ovIn', 'Small 10.0.0.0/25\nBig 10.0.0.0/24\nCopy 10.0.0.0/25');
nrows = await rowsOf('ovBody');
rec('overlap', 'containment direction and duplicates', JSON.stringify(nrows.map(r => [r[1], r[2], r[3]])) === JSON.stringify([['Small (10.0.0.0/25)', 'Big (10.0.0.0/24)', 'Second contains the first'], ['Small (10.0.0.0/25)', 'Copy (10.0.0.0/25)', 'Same addresses'], ['Big (10.0.0.0/24)', 'Copy (10.0.0.0/25)', 'First contains the second']]), JSON.stringify(nrows));

/* ---------------- Tabs ---------------- */
{
  const tabInfo = (sel) => pg.$$eval(sel, bs => bs.map(b => [b.textContent, b.getAttribute('role'), b.getAttribute('aria-selected'), b.tabIndex, b.getAttribute('aria-controls')]));
  const modes = await tabInfo('.mode-switch .mode-btn');
  rec('tabs', '4 main tabs with tab roles and panels', modes.length === 4 && modes.every(m => m[1] === 'tab' && m[4]) && modes.map(m => m[0]).join('|') === 'Unit Converter|Subnet & Network|Crypto & Security|Pro Calculators', JSON.stringify(modes));
  const counts = await pg.$$eval('.sub-tabs', bars => bars.map(b => b.dataset.view + ':' + b.querySelectorAll('[role=tab]').length));
  rec('tabs', 'sub-tabs: 5 subnet, 8 crypto, 6 pro', counts.join() === 'subnet:5,crypto:8,pro:6', counts.join());
  await pg.click('#modeCrypto'); await tab('crypto', 'text');
  const visible = () => pg.$$eval('#cryptoView section.panel', ps => ps.filter(p => !p.hidden).map(p => p.getAttribute('aria-label')));
  rec('tabs', 'only the selected crypto tab shows', JSON.stringify(await visible()) === JSON.stringify(['Password encryption — AES-256-GCM']), JSON.stringify(await visible()));
  await pg.focus('#tab-crypto-text'); await pg.keyboard.press('ArrowRight');
  rec('tabs', 'arrow right moves to the next tab and shows it', (await pg.$eval('#tab-crypto-files', b => b.getAttribute('aria-selected'))) === 'true' && JSON.stringify(await visible()) === JSON.stringify(['File encryption']) && (await pg.evaluate(() => document.activeElement.id)) === 'tab-crypto-files');
  await pg.keyboard.press('End');
  rec('tabs', 'End jumps to the last tab', JSON.stringify(await visible()) === JSON.stringify(['Custom cipher playground']));
  await pg.keyboard.press('ArrowRight');
  rec('tabs', 'arrow right on the last tab wraps to the first', JSON.stringify(await visible()) === JSON.stringify(['Password encryption — AES-256-GCM']));
  const roving = await pg.$$eval('#cryptoView .sub-tab', bs => bs.map(b => b.tabIndex).join(''));
  rec('tabs', 'only the selected tab is in the Tab order', roving === '0' + '-1'.repeat(7), roving);
  await tab('subnet', 'ipv4').catch(() => {});
  await pg.click('#modeSubnet'); await tab('subnet', 'ipv6');
  const sv = await pg.$$eval('#subnetView section.panel', ps => ps.filter(p => !p.hidden).map(p => p.getAttribute('aria-label')));
  rec('tabs', 'IPv6 tab shows the calculator and its splitter', JSON.stringify(sv) === JSON.stringify(['IPv6 subnet calculator', 'IPv6 subnet splitting']), JSON.stringify(sv));
  const panelA11y = await pg.$eval('#tab-subnet-ipv6', b => b.getAttribute('aria-controls').split(' ').map(id => { const p = document.getElementById(id); return p && p.getAttribute('role') === 'tabpanel' && p.getAttribute('aria-labelledby') === b.id; }));
  rec('tabs', 'tabs point to their panels and panels name their tab', panelA11y.length === 2 && panelA11y.every(Boolean));
  await pg.focus('#modeSubnet'); await pg.keyboard.press('ArrowRight');
  rec('tabs', 'arrow keys move between the main tabs too', !(await pg.$eval('#cryptoView', v => v.hidden)) && (await pg.$eval('#subnetView', v => v.hidden)));
  await pg.click('#modeCrypto'); await tab('crypto', 'hash');
  const pg2 = await ctx.newPage();
  await pg2.goto(URL0, { waitUntil: 'load' }); await pg2.waitForTimeout(600);
  await pg2.click('#modeCrypto');
  rec('tabs', 'the last tab used is remembered on the next visit', (await pg2.$eval('#tab-crypto-hash', b => b.getAttribute('aria-selected'))) === 'true');
  await pg2.close();
  await pg.click('#modeSubnet'); await tab('subnet', 'vlsm');
}

/* ---------------- Pro calculators ---------------- */
{
  await pg.click('#modePro'); await tab('pro', 'net');
  rec('pro', '500 GB at 1 Gbit/s takes 1 h 6 min 40 s', (await T('xfTime')) === '1 h 6 min 40 s', await T('xfTime'));
  await pg.fill('#xfEff', '94');
  rec('pro', 'at 94% efficiency: 1 h 10 min 55 s', (await T('xfTime')) === '1 h 10 min 55 s', await T('xfTime'));
  await pg.fill('#xfSize', '1'); await pg.selectOption('#xfSizeUnit', 'GiB'); await pg.fill('#xfEff', '100'); await pg.fill('#xfRate', '100'); await pg.selectOption('#xfRateUnit', 'Mbit/s');
  rec('pro', '1 GiB at 100 Mbit/s: 1 min 26 s', (await T('xfTime')) === '1 min 26 s' && (await T('xfBytes')) === '1.074 GB (1 GiB)', (await T('xfTime')) + ' ' + (await T('xfBytes')));
  await pg.fill('#xfRate', '0');
  rec('pro', 'zero link speed explained', /above zero/.test(await errOf('xfErr')));
  await pg.fill('#xfRate', '100');
  rec('pro', 'TCP defaults: BDP 5 MB, 64 KiB window caps one flow at 13.11 Mbit/s', (await T('tcpBdp')) === '5 MB (4.768 MiB)' && (await T('tcpWinLimit')) === '13.11 Mbit/s' && /limited by the TCP window/.test(await T('tcpNote')), (await T('tcpBdp')) + ' | ' + (await T('tcpWinLimit')) + ' | ' + (await T('tcpNote')));
  await pg.fill('#tcpWin', '16384'); await pg.fill('#tcpLoss', '0.01');
  rec('pro', 'with 0.01% loss the Mathis estimate limits one flow to 35.62 Mbit/s', (await T('tcpMathis')) === '35.62 Mbit/s' && (await T('tcpBest')) === '35.62 Mbit/s' && /packet loss/.test(await T('tcpNote')), (await T('tcpMathis')) + ' ' + (await T('tcpNote')));
  await tab('pro', 'optical');
  rec('pro', 'optical defaults: 1.9 dB short, 36.2 km reach', /1\.9 dB short/.test(await T('olStatus')) && (await T('olMaxKm')) === '36.2 km' && (await T('olTotal')) === '23.9 dB' && (await T('olRx')) === '-26.9 dBm', (await T('olStatus')) + ' ' + (await T('olMaxKm')));
  await pg.fill('#olLen', '30');
  rec('pro', '30 km leaves +3.1 dB', (await T('olMargin')) === '+3.1 dB' && /works, with 3\.1 dB/.test(await T('olStatus')), await T('olStatus'));
  await pg.selectOption('#olFiber', 'mmf-850');
  rec('pro', 'fiber preset fills in its loss', (await pg.inputValue('#olDb')) === '3');
  await pg.fill('#olDb', '0.4');
  rec('pro', 'a typed loss switches the preset to custom', (await pg.inputValue('#olFiber')) === 'custom');
  await pg.fill('#olTx', '0'); await pg.fill('#olLen', '0'); await pg.fill('#olConn', '0'); await pg.fill('#olSplice', '0');
  rec('pro', 'too much light: attenuator suggested', /attenuator of at least 3 dB/.test(await T('olStatus')), await T('olStatus'));
  await pg.fill('#olConn', '1.5');
  rec('pro', 'fractional connector count refused', /whole numbers/.test(await errOf('olErr')));
  await pg.fill('#olConn', '2');
  await pg.fill('#pwDbm', '10');
  rec('pro', '10 dBm is 10 mW', (await pg.inputValue('#pwMw')) === '10' && (await T('pwW')) === '0.01 W');
  await pg.fill('#pwMw', '0.5');
  rec('pro', '0.5 mW is -3.0103 dBm', (await pg.inputValue('#pwDbm')) === '-3.0103', await pg.inputValue('#pwDbm'));
  await tab('pro', 'security');
  const cv = async () => [(await T('cvssScore')), (await T('cvssSeverity'))].join(' ');
  rec('pro', 'CVSS default vector scores 9.8 Critical', (await cv()) === '9.8 Critical', await cv());
  await pg.click('#cvssGrid button[data-metric="S"][data-value="C"]');
  rec('pro', 'changing scope to Changed gives 10.0 and updates the vector', (await cv()) === '10.0 Critical' && (await pg.inputValue('#cvssVector')) === 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', await pg.inputValue('#cvssVector'));
  for (const [v, want] of [['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N', '7.5 High'], ['CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N', '6.1 Medium'], ['AV:L/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:H', '5.5 Medium'], ['CVSS:3.0/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N', '0.0 None'], ['CVSS:3.1/AV:P/AC:H/PR:H/UI:R/S:U/C:L/I:N/A:N/E:U/RL:O', '1.6 Low']]) {
    await pg.fill('#cvssVector', v); rec('pro', 'CVSS ' + v + ' = ' + want, (await cv()) === want, await cv());
  }
  rec('pro', 'pasted vector selects its buttons', (await pg.$$eval('#cvssGrid button[aria-checked=true]', bs => bs.map(b => b.dataset.metric + ':' + b.dataset.value).join('/'))) === 'AV:P/AC:H/PR:H/UI:R/S:U/C:L/I:N/A:N');
  await pg.fill('#cvssVector', 'CVSS:3.1/AV:X/AC:L');
  rec('pro', 'bad vector explained', /not a valid Attack Vector value/.test(await errOf('cvssErr')), await errOf('cvssErr'));
  await pg.fill('#cvssVector', 'CVSS:3.1/AV:N/AC:L');
  rec('pro', 'incomplete vector names what is missing', /missing PR, UI, S, C, I, A/.test(await errOf('cvssErr')), await errOf('cvssErr'));
  await tab('pro', 'uptime');
  const up = async () => Object.fromEntries(await pg.$$eval('#upBody tr', trs => trs.map(tr => [tr.children[0].textContent, tr.children[1].textContent])));
  let u = await up();
  rec('pro', '99.9% allows 8 h 45 min 36 s a year, 43 min 48 s a month', u.Year === '8 h 45 min 36 s' && u.Month === '43 min 48 s' && u.Day === '1 min 26 s', JSON.stringify(u));
  await pg.click('#upPresets button[data-pct="99.999"]'); u = await up();
  rec('pro', 'five nines: 5 min 15 s a year', u.Year === '5 min 15 s' && (await pg.inputValue('#upPct')) === '99.999', JSON.stringify(u));
  rec('pro', '60 minutes a month is 99.86301%', (await T('upFromDown')) === '99.86301%', await T('upFromDown'));
  rec('pro', 'MTBF 8,760 h and MTTR 4 h is 99.95436%', (await T('mtbfAvail')) === '99.95436%', await T('mtbfAvail'));
  rec('pro', 'two 99.9% parts in parallel: 99.9999%', (await T('compOut')) === '99.9999%', await T('compOut'));
  await pg.selectOption('#compMode', 'series');
  rec('pro', 'two 99.9% parts in series: 99.8001%', (await T('compOut')) === '99.8001%', await T('compOut'));
  await pg.fill('#upPct', '101');
  rec('pro', 'availability over 100% refused', /0 to 100/.test(await errOf('upErr')));
  await pg.fill('#upPct', '99.9');
  await tab('pro', 'aviation');
  rec('pro', 'runway 27, wind 300 at 20 gusting 28', (await T('wxHead')) === '17 kt headwind' && (await T('wxCross')) === '10 kt from the right' && (await T('wxGustHead')) === '24 kt headwind' && (await T('wxGustCross')) === '14 kt from the right', [await T('wxHead'), await T('wxCross'), await T('wxGustHead'), await T('wxGustCross')].join(' | '));
  await pg.fill('#wxRwy', '09L');
  rec('pro', 'runway 09L, same wind: tailwind and crosswind from the left', (await T('wxHead')) === '17 kt tailwind' && (await T('wxCross')) === '10 kt from the left');
  await pg.fill('#wxRwy', '40');
  rec('pro', 'runway 40 refused', /runway number from 1 to 36/.test(await errOf('wxErr')));
  await pg.fill('#wxRwy', '27'); await pg.fill('#wxGust', '15');
  rec('pro', 'gusts below the wind speed refused', /at least the wind speed/.test(await errOf('wxErr')));
  await pg.fill('#wxGust', '');
  rec('pro', 'no gusts entered', (await T('wxGustHead')) === 'No gusts entered');
  rec('pro', 'density altitude, 5,431 ft at 35 °C', (await T('daPa')) === '5,431 ft' && (await T('daIsa')) === '4.2 °C' && (await T('daRule')) === '9,121 ft' && (await T('daNws')) === '8,867 ft', [await T('daPa'), await T('daIsa'), await T('daRule'), await T('daNws')].join(' | '));
  await pg.selectOption('#daOatUnit', 'F'); await pg.fill('#daOat', '95');
  rec('pro', '95 °F gives the same result', (await T('daRule')) === '9,121 ft');
  await pg.selectOption('#daAltUnit', 'hPa'); await pg.fill('#daAlt', '1013.2');
  rec('pro', '1013.2 hPa is read as 29.92 inHg', (await T('daPa')) === '5,431 ft', await T('daPa'));
  await pg.fill('#daElev', '0'); await pg.fill('#daOat', '59');
  rec('pro', 'sea level at standard temperature is about 0 ft', Math.abs(Number((await T('daRule')).replace(/[^\d-]/g, ''))) <= 5 && Math.abs(Number((await T('daNws')).replace(/[^\d-]/g, ''))) <= 50, (await T('daRule')) + ' ' + (await T('daNws')));
  await tab('pro', 'time');
  rec('pro', 'Unix 1767225600 is 2026-01-01 00:00 UTC, a Thursday', (await T('epUtc')) === '2026-01-01T00:00:00.000Z' && (await T('epDay')) === 'Thursday', await T('epUtc'));
  await pg.fill('#epIn', '1767225600000');
  rec('pro', 'milliseconds are recognised', (await T('epUtc')) === '2026-01-01T00:00:00.000Z' && (await T('epSec')) === '1767225600');
  await pg.fill('#epIn', '2147483648');
  rec('pro', 'past the 2038 limit is flagged', /2038/.test(await pg.$eval('#ep2038', e => e.hidden ? '' : e.textContent)) && (await T('epUtc')) === '2038-01-19T03:14:08.000Z');
  await pg.fill('#epIn', 'yesterday');
  rec('pro', 'text that is not a timestamp is explained', /Enter a Unix timestamp/.test(await errOf('epErr')));
  await pg.click('#epNow');
  rec('pro', '"Use the time now" is within a few seconds', Math.abs(Number(await pg.inputValue('#epIn')) - Date.now() / 1000) < 5 && (await T('epRel')) === 'Now');
  rec('pro', 'date to timestamp: 2027-01-01T00:00:00Z is 1798761600', (await T('epFromDate')) === '1798761600');
  await pg.fill('#epDate', '2027-01-01T05:30:00+05:30');
  rec('pro', 'date with an offset', (await T('epFromDate')) === '1798761600');
  await pg.fill('#epDate', 'next Tuesday');
  rec('pro', 'unreadable date shows a dash', (await T('epFromDate')) === '—');
}

/* ---------------- Layout at phone width ---------------- */
const mob = await ctx.newPage();
const merrs = [];
mob.on('pageerror', e => merrs.push(e.message));
await mob.setViewportSize({ width: 390, height: 844 });
await mob.goto(URL0, { waitUntil: 'load' }); await mob.waitForTimeout(1200);
async function overflow(tag) {
  const o = await mob.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const offenders = [];
    document.querySelectorAll('body *').forEach(el => {
      if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return;
      const r = el.getBoundingClientRect();
      if (r.width && r.right > vw + 1) {
        // ignore if an ancestor clips horizontally (scroll container)
        let p = el.parentElement, clipped = false;
        while (p && p !== document.body) { const ox = getComputedStyle(p).overflowX; if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') { const pr = p.getBoundingClientRect(); if (pr.right <= vw + 1) { clipped = true; break; } } p = p.parentElement; }
        if (!clipped) offenders.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + el.className) + ' right=' + Math.round(r.right));
      }
    });
    return { vw, sw: document.documentElement.scrollWidth, offenders: offenders.slice(0, 12) };
  });
  rec('layout', tag + ' at 390px: no page-level horizontal scroll', o.sw <= o.vw, JSON.stringify(o));
  return o;
}
await overflow('Converter');
await mob.screenshot({ path: OUT + '/m-converter.png', fullPage: true });
await mob.click('#modeSubnet'); await mob.waitForTimeout(300);
await tab('subnet', 'ipv4', mob); await mob.fill('#splitCount', '4'); await overflow('Subnet: IPv4');
await tab('subnet', 'ipv6', mob); await mob.fill('#v6Input', '2001:db8:abcd:12:3456:789a:bcde:f012/64'); await overflow('Subnet: IPv6');
await tab('subnet', 'vlsm', mob); await mob.fill('#vlsmBase', '2001:db8:abcd::/48'); await mob.fill('#vlsmNeeds', 'Users 500\nServers /60'); await overflow('Subnet: VLSM');
await tab('subnet', 'overlap', mob); await mob.fill('#ovIn', 'Data centre 2001:db8:abcd:1234::/64\nOverlay 2001:db8:abcd:1234:8000::/65'); await overflow('Subnet: overlaps');
await mob.screenshot({ path: OUT + '/m-subnet.png', fullPage: true });
await mob.click('#modeCrypto'); await mob.waitForTimeout(300);
await tab('crypto', 'pq', mob); await mob.click('#pqGenBtn'); await overflow('Crypto: post-quantum');
await tab('crypto', 'sign', mob); await mob.click('#sigGenBtn'); await overflow('Crypto: signatures');
await tab('crypto', 'hash', mob); await mob.fill('#hashText', 'abc'); await overflow('Crypto: hash');
await mob.click('#modePro'); await mob.waitForTimeout(200);
for (const k of ['net', 'optical', 'security', 'uptime', 'aviation', 'time']) { await tab('pro', k, mob); await overflow('Pro: ' + k); }
await mob.screenshot({ path: OUT + '/m-crypto.png', fullPage: true });
rec('layout', 'no script errors on phone page', merrs.length === 0, merrs.join(' | '));

/* ---------------- Home-screen app (PWA) and offline use ---------------- */
{
  const dist = new URL('../client/dist/', import.meta.url).pathname;
  const walk = (d, base = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name, base + e.name + '/') : [base + e.name]);
  const built = walk(dist.replace(/\/$/, '')).filter(f => f !== 'sw.js' && !f.endsWith('.svg')).sort();
  const pctx = await b.newContext({ serviceWorkers: 'allow' });
  const pp = await pctx.newPage();
  const perrs = [];
  pp.on('pageerror', e => perrs.push(e.message));
  await pp.goto(URL0, { waitUntil: 'load' });
  const ready = await pp.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(r => !!r.active), new Promise(r => setTimeout(() => r(false), 15000))]));
  rec('pwa', 'service worker installs and activates', ready);
  await pp.reload({ waitUntil: 'load' }); await pp.waitForTimeout(800);
  rec('pwa', 'page is controlled by the service worker after a reload', await pp.evaluate(() => !!navigator.serviceWorker.controller));
  const cached = await pp.evaluate(async () => { const keys = await caches.keys(); const k = keys.find(n => /^hexanvil-[0-9a-f]{16}$/.test(n)); if (!k) return null; const c = await caches.open(k); return (await c.keys()).map(r => new URL(r.url).pathname.replace(/^\//, '')).sort(); });
  rec('pwa', 'every built file is precached (' + built.length + ' files)', !!cached && built.every(f => cached.includes(f)) && cached.includes(''), JSON.stringify({ built, cached }));
  const head = await pp.evaluate(() => ({ manifest: document.querySelector('link[rel=manifest]')?.getAttribute('href'), theme: document.querySelector('meta[name=theme-color]')?.content, apple: document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href'), title: document.querySelector('meta[name=apple-mobile-web-app-title]')?.content }));
  rec('pwa', 'head has the manifest, theme colour and iPhone icon and title', head.manifest === './manifest.webmanifest' && head.theme === '#06030d' && head.apple === './icons/apple-touch-icon.png' && head.title === 'Hexanvil', JSON.stringify(head));
  const man = await pp.evaluate(async () => (await fetch('./manifest.webmanifest')).json());
  rec('pwa', 'manifest: name, standalone, relative start and scope for GitHub Pages', man.name === 'Hexanvil' && man.display === 'standalone' && man.start_url === './' && man.scope === './' && man.background_color === '#06030d', JSON.stringify(man));
  const sizes = await pp.evaluate(async (icons) => Promise.all(icons.map(i => new Promise(res => { const im = new Image(); im.onload = () => res(i.sizes + ' ' + im.naturalWidth + 'x' + im.naturalHeight + ' ' + i.purpose); im.onerror = () => res('error ' + i.src); im.src = i.src; }))), man.icons);
  rec('pwa', 'manifest icons load at their stated sizes, one maskable', sizes.every(s => { const [st, got] = s.split(' '); return st === got; }) && sizes.some(s => s.endsWith('maskable')) && sizes.some(s => s.startsWith('192x192')) && sizes.some(s => s.startsWith('512x512 512x512 any')), sizes.join(' | '));
  const apple = await pp.evaluate(() => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth + 'x' + im.naturalHeight); im.onerror = () => res('error'); im.src = './icons/apple-touch-icon.png'; }));
  rec('pwa', 'iPhone home-screen icon is 180x180', apple === '180x180', String(apple));
  for (let i = 0; i < 30; i++) { if (await pp.$eval('#offlineStatus', e => !e.hidden)) break; await pp.waitForTimeout(100); }
  rec('pwa', 'page says it now works offline', /works offline/.test(await pp.$eval('#offlineStatus', e => e.hidden ? '' : e.textContent)));
  rec('pwa', 'install panel stays hidden until the browser offers installing', await pp.$eval('#installBox', e => e.hidden));
  // offline
  await pctx.setOffline(true);
  await pp.reload({ waitUntil: 'load' }); await pp.waitForTimeout(800);
  rec('pwa', 'offline: page loads from the cache', (await pp.title()) === 'Hexanvil' && !!(await pp.$('#modeCrypto')));
  await pp.locator('#cats .cat-btn').nth(0).click(); await pp.selectOption('#fromUnit', 'mi'); await pp.selectOption('#toUnit', 'km'); await pp.fill('#fromVal', '1');
  rec('pwa', 'offline: converter works', (await pp.inputValue('#toVal')).startsWith('1.609344'), await pp.inputValue('#toVal'));
  await pp.click('#modeSubnet'); await tab('subnet', 'vlsm', pp); await pp.fill('#vlsmBase', '10.0.0.0/24'); await pp.fill('#vlsmNeeds', 'A 50');
  rec('pwa', 'offline: VLSM planner works', (await pp.$$eval('#vlsmBody tr', t => t.length)) === 1);
  await pp.click('#modeCrypto'); await tab('crypto', 'text', pp);
  await pp.fill('#aesText', 'offline secret'); await pp.fill('#aesPass', 'correct horse battery'); await pp.fill('#aesPass2', 'correct horse battery'); await pp.click('#aesEncBtn');
  for (let i = 0; i < 60; i++) { if (await pp.inputValue('#aesOut')) break; await pp.waitForTimeout(100); }
  const offBlob = await pp.inputValue('#aesOut');
  rec('pwa', 'offline: Argon2id encryption works', offBlob.startsWith('SFgC'), offBlob.slice(0, 12));
  await tab('crypto', 'sign', pp); await pp.selectOption('#sigAlg', 'ML-DSA-65'); await pp.click('#sigGenBtn'); await pp.fill('#sigMsg', 'offline'); await pp.click('#sigSignBtn'); await pp.waitForTimeout(400); await pp.click('#sigVerifyBtn');
  rec('pwa', 'offline: ML-DSA-65 signing works', /^Valid /.test(await pp.$eval('#sigOk', e => e.textContent)));
  rec('pwa', 'offline: no script errors', perrs.length === 0, perrs.join(' | '));
  await pctx.setOffline(false);
  // the generated worker lists exactly the built files
  const swText = fs.readFileSync(dist + 'sw.js', 'utf8');
  const listed = JSON.parse(swText.match(/const PRECACHE = (\[.*\]);/)[1]);
  rec('pwa', 'service worker precache list matches the build', JSON.stringify(listed) === JSON.stringify(['./', ...built.map(f => './' + f)]) && /const VERSION = "[0-9a-f]{16}"/.test(swText));
  await pctx.close();
}

/* ---------------- Security hardening ---------------- */
{
  const csp = await pg.$eval('meta[http-equiv="Content-Security-Policy"]', e => e.content).catch(() => '');
  rec('security', 'content security policy: scripts and connections only from this site, no plugins, no base or form targets',
    /script-src 'self'(;|$)/.test(csp) && /connect-src 'self'/.test(csp) && /object-src 'none'/.test(csp) && /base-uri 'none'/.test(csp) && /form-action 'none'/.test(csp) && /default-src 'self'/.test(csp), csp);
  const v = await pg.evaluate(() => window.__cspViolations || ['no recorder']);
  rec('security', 'no content security policy violations after using every tool', v.length === 0, v.join(' | '));
  const txt = await pg.evaluate(() => document.body.textContent);
  rec('security', 'page no longer calls @noble/post-quantum "audited"', !/audited @noble/.test(txt));
  rec('security', 'post-quantum panel says sealing does not prove who sent a message', /does not prove who sent it/.test(txt));
  // a crafted blob that asks for more than the reading limit (256 MiB) is refused at once
  const crafted = Buffer.alloc(39 + 32);
  Buffer.from('4858020102', 'hex').copy(crafted, 0); crafted.writeUInt32BE(262144, 5); crafted[9] = 3; crafted[10] = 1;
  const t0 = Date.now();
  const res = await pg.evaluate(async (b) => { try { await globalThis.HEXANVIL_PW.open('pw', new Uint8Array(b), 1, false); return 'opened'; } catch (e) { return e.message; } }, Array.from(crafted));
  rec('security', 'crafted blob asking for 256 MiB of Argon2id memory is refused without running it', res === 'bad argon2 settings' && Date.now() - t0 < 2000, res + ' ' + (Date.now() - t0) + ' ms');
  crafted.writeUInt32BE(65536, 5); crafted[9] = 10;
  const res2 = await pg.evaluate(async (b) => { try { await globalThis.HEXANVIL_PW.open('pw', new Uint8Array(b), 1, false); return 'opened'; } catch (e) { return e.message; } }, Array.from(crafted));
  rec('security', 'crafted blob asking for 10 Argon2id passes is refused', res2 === 'bad argon2 settings', res2);
}

/* ---------------- Neon Grid look ---------------- */
{
  const look = await pg.evaluate(async () => {
    await document.fonts.ready;
    const cs = (sel) => getComputedStyle(document.querySelector(sel));
    return {
      orbitron: document.fonts.check('800 16px Orbitron'), rajdhani: document.fonts.check('600 16px Rajdhani'), mono: document.fonts.check('16px "Share Tech Mono"'),
      body: cs('body').fontFamily, h1: cs('.lede h1').fontFamily, bg: cs('html').backgroundColor,
      scheme: document.querySelector('meta[name="color-scheme"]')?.content,
    };
  });
  rec('look', 'bundled fonts load: Orbitron, Rajdhani, Share Tech Mono', look.orbitron && look.rajdhani && look.mono, JSON.stringify(look));
  rec('look', 'body text uses Rajdhani and the title uses Orbitron', /Rajdhani/.test(look.body) && /Orbitron/.test(look.h1), look.body + ' / ' + look.h1);
  rec('look', 'dark neon background and dark colour scheme', look.bg === 'rgb(6, 3, 13)' && look.scheme === 'dark', look.bg + ' ' + look.scheme);
}

/* ---------------- Console / network ---------------- */
const external = [...new Set(reqs.filter(u => !u.startsWith(ORIGIN) && !u.startsWith('blob:') && !u.startsWith('data:')).map(u => new URL(u).host))];
rec('network', 'no other site contacted (fonts are bundled)', external.length === 0, external.join(', '));
rec('console', 'no console errors or warnings', errs.length === 0, errs.slice(0, 8).join(' | '));

await b.close();
const fails = results.filter(r => !r.ok);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1));
if (fails.length) {
  for (const f of fails) console.error('FAILED [' + f.area + '] ' + f.name + (f.detail ? ' :: ' + f.detail : ''));
  process.exit(1);
}
