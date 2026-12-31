// Hexanvil network planning tools: VLSM planner, range merging and an
// overlap checker. Pure functions with exact BigInt math for IPv4 and IPv6,
// so the same code runs in the page and in the Node tests (tests/net.mjs).

export const MAX_LINES = 1000;

const BITS = { 4: 32, 6: 128 };

/* ---------- parsing ---------- */

export function parseV4(str) {
  const parts = String(str).trim().split(".");
  if (parts.length !== 4) return null;
  let n = 0n;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = (n << 8n) | BigInt(v);
  }
  return n;
}

export function parseV6(str) {
  let s = String(str).trim().toLowerCase();
  if (s === "" || s.includes("%")) return null;
  let tail = [];
  const lastColon = s.lastIndexOf(":");
  if (s.includes(".")) {
    const v4 = parseV4(s.slice(lastColon + 1));
    if (v4 === null || lastColon === -1) return null;
    tail = [Number(v4 >> 16n), Number(v4 & 0xffffn)];
    s = s.slice(0, lastColon + 1);
    if (s.endsWith("::")) { /* keep the "::" */ } else s = s.slice(0, -1);
  }
  const side = (t) => {
    if (t === "") return [];
    const out = [];
    for (const g of t.split(":")) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      out.push(parseInt(g, 16));
    }
    return out;
  };
  const halves = s.split("::");
  if (halves.length > 2) return null;
  let groups;
  const want = 8 - tail.length;
  if (halves.length === 2) {
    const l = side(halves[0]), r = side(halves[1]);
    if (l === null || r === null || l.length + r.length > want - 1) return null;
    groups = [...l, ...new Array(want - l.length - r.length).fill(0), ...r];
  } else {
    groups = side(halves[0]);
    if (groups === null || groups.length !== want) return null;
  }
  groups = groups.concat(tail);
  let n = 0n;
  for (const g of groups) n = (n << 16n) | BigInt(g);
  return n;
}

function parseAddr(str) {
  const s = String(str).trim();
  if (s.includes(":")) { const n = parseV6(s); return n === null ? null : { fam: 6, n }; }
  const n = parseV4(s);
  return n === null ? null : { fam: 4, n };
}

export function fmtV4(n) {
  return [24n, 16n, 8n, 0n].map((s) => String((n >> s) & 255n)).join(".");
}

export function fmtV6(n) {
  if (n >> 32n === 0xffffn) return "::ffff:" + fmtV4(n & 0xffffffffn); // IPv4-mapped, RFC 5952 §5
  const g = [];
  for (let i = 7; i >= 0; i--) g.push(Number((n >> BigInt(i * 16)) & 0xffffn));
  let bs = -1, bl = 0, cs = -1, cl = 0;
  for (let k = 0; k < 8; k++) {
    if (g[k] === 0) { if (cs === -1) cs = k; cl++; if (cl > bl) { bl = cl; bs = cs; } }
    else { cs = -1; cl = 0; }
  }
  const hex = g.map((x) => x.toString(16));
  if (bl < 2) return hex.join(":");
  return hex.slice(0, bs).join(":") + "::" + hex.slice(bs + bl).join(":");
}

export function fmtAddr(fam, n) { return fam === 4 ? fmtV4(n) : fmtV6(n); }
export function fmtCidr(b) { return fmtAddr(b.fam, b.start) + "/" + b.prefix; }

export function blockSize(fam, prefix) { return 1n << BigInt(BITS[fam] - prefix); }

/**
 * Parse one entry: a CIDR block, a single address, or a range "a - b".
 * Returns { fam, start, end, prefix|null, label, hostBits } or { error }.
 */
export function parseEntry(text) {
  const s = String(text).trim();
  const whole = parseEntryCore(s);
  if (!whole.error) return { ...whole, label: "" };
  // Otherwise look for a label beside the network: "HQ LAN 10.0.0.0/16",
  // "HQ LAN, 10.0.0.0/16", "10.0.0.0/16, HQ LAN" or "Pool 10.0.0.1 - 10.0.0.9".
  const cands = [];
  const c = s.match(/^(.*?)\s*,\s*(.+)$/);
  if (c) cands.push([c[1], c[2]], [c[2], c[1]]);
  const r = s.match(/^(.*\S)\s+(\S+\s*[-–]\s*\S+)$/);
  if (r) cands.push([r[1], r[2]]);
  const w = s.match(/^(.*\S)\s+(\S+)$/);
  if (w) cands.push([w[1], w[2]]);
  const w2 = s.match(/^(\S+)\s+(.*\S)$/);
  if (w2) cands.push([w2[2], w2[1]]);
  for (const [label, net] of cands) {
    const l = label.trim();
    if (!l || /^[-–]|[-–]$/.test(l) || !parseEntryCore(l).error) continue; // a broken range, or two addresses
    const e = parseEntryCore(net);
    if (!e.error) return { ...e, label: l };
  }
  return { ...whole, label: "" };
}

function parseEntryCore(s) {
  s = s.trim();
  const range = s.match(/^(\S+)\s*[-–]\s*(\S+)$/);
  if (range && !s.includes("/")) {
    const a = parseAddr(range[1]), b = parseAddr(range[2]);
    if (!a || !b) return { error: "not a valid address range" };
    if (a.fam !== b.fam) return { error: "the range mixes IPv4 and IPv6" };
    if (b.n < a.n) return { error: "the range ends before it starts" };
    return { fam: a.fam, start: a.n, end: b.n, prefix: null, hostBits: false };
  }
  const slash = s.indexOf("/");
  const addr = parseAddr(slash === -1 ? s : s.slice(0, slash));
  if (!addr) return { error: "not a valid IPv4 or IPv6 address" };
  const max = BITS[addr.fam];
  let prefix = max;
  if (slash !== -1) {
    const ps = s.slice(slash + 1).trim();
    if (!/^\d{1,3}$/.test(ps) || Number(ps) > max) return { error: "the prefix should be 0 to " + max };
    prefix = Number(ps);
  }
  const size = blockSize(addr.fam, prefix);
  const start = addr.n & ~(size - 1n);
  return { fam: addr.fam, start, end: start + size - 1n, prefix, hostBits: start !== addr.n };
}

export function parseLines(text) {
  const lines = String(text).split(/\r?\n/).map((l, i) => ({ raw: l.replace(/#.*$/, "").trim(), line: i + 1 })).filter((l) => l.raw);
  if (lines.length > MAX_LINES) return { error: "Up to " + MAX_LINES + " lines at a time — this has " + lines.length + "." };
  const entries = [], errors = [];
  for (const l of lines) {
    const e = parseEntry(l.raw);
    if (e.error) errors.push("Line " + l.line + " (" + l.raw + "): " + e.error + ".");
    else entries.push({ ...e, line: l.line, raw: l.raw });
  }
  return { entries, errors };
}

/* ---------- range to CIDR ---------- */

export function rangeToCidrs(fam, start, end) {
  const max = BITS[fam];
  const out = [];
  let cur = start;
  while (cur <= end) {
    let bits = 0;
    while (bits < max && (cur & ((1n << BigInt(bits + 1)) - 1n)) === 0n && cur + (1n << BigInt(bits + 1)) - 1n <= end) bits++;
    out.push({ fam, start: cur, prefix: max - bits });
    cur += 1n << BigInt(bits);
    if (out.length > 100000) throw new Error("too many blocks");
  }
  return out;
}

/* ---------- merge (summarise / aggregate) ---------- */

export function mergeIntervals(entries) {
  const byFam = { 4: [], 6: [] };
  for (const e of entries) byFam[e.fam].push([e.start, e.end]);
  const res = {};
  for (const fam of [4, 6]) {
    const iv = byFam[fam].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const merged = [];
    for (const [s, e] of iv) {
      const last = merged[merged.length - 1];
      if (last && s <= last[1] + 1n) { if (e > last[1]) last[1] = e; }
      else merged.push([s, e]);
    }
    res[fam] = merged;
  }
  return res;
}

export function aggregate(entries) {
  const merged = mergeIntervals(entries);
  const out = { 4: [], 6: [] }, total = { 4: 0n, 6: 0n };
  for (const fam of [4, 6]) {
    for (const [s, e] of merged[fam]) {
      out[fam].push(...rangeToCidrs(fam, s, e));
      total[fam] += e - s + 1n;
    }
  }
  return { blocks: out, total, ranges: merged };
}

/* ---------- overlap checker ---------- */

export function findOverlaps(entries, limit = 500) {
  const sorted = entries.map((e, i) => ({ ...e, idx: i })).sort((a, b) =>
    a.fam - b.fam || (a.start < b.start ? -1 : a.start > b.start ? 1 : (a.end > b.end ? -1 : a.end < b.end ? 1 : a.idx - b.idx)));
  const pairs = [];
  let truncated = false;
  for (let i = 0; i < sorted.length && !truncated; i++) {
    const a = sorted[i];
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      if (b.fam !== a.fam || b.start > a.end) break;
      let kind;
      if (a.start === b.start && a.end === b.end) kind = "same";
      else if (b.end <= a.end) kind = "contains";
      else kind = "partial";
      const [first, second] = a.idx <= b.idx ? [a, b] : [b, a];
      const shared = (b.end < a.end ? b.end : a.end) - b.start + 1n;
      pairs.push({ a: first, b: second, outer: a, inner: b, kind, shared });
      if (pairs.length >= limit) { truncated = true; break; }
    }
  }
  pairs.sort((x, y) => x.a.idx - y.a.idx || x.b.idx - y.b.idx);
  return { pairs, truncated };
}

/* ---------- VLSM planner ---------- */

function ceilLog2(n) { let b = 0; while ((1n << BigInt(b)) < n) b++; return b; }

/**
 * Parse one requirement line: "name hosts", "name, hosts", "hosts",
 * "name /len" or "/len".
 */
export function parseNeed(text, fam) {
  const s = String(text).trim();
  const m = s.match(/^(?:(.*?)[\s,:=]+)?(\/?)(\d+)\s*(?:hosts?)?$/i);
  if (!m) return { error: "use a name and a host count, like Sales 50, or a prefix like /26" };
  const name = (m[1] || "").replace(/[,:=]\s*$/, "").trim();
  const max = BITS[fam];
  if (m[2] === "/") {
    const p = Number(m[3]);
    if (p > max) return { error: "the prefix should be 0 to " + max };
    return { name, prefix: p, hosts: null };
  }
  const hosts = BigInt(m[3]);
  if (hosts < 1n) return { error: "a subnet needs at least 1 host" };
  return { name, prefix: null, hosts };
}

export function prefixForHosts(fam, hosts, opts = {}) {
  if (fam === 6) {
    // IPv6 LANs are /64 (RFC 4291 interface identifiers); bigger needs get a bigger block.
    const p = 128 - ceilLog2(hosts);
    return Math.min(64, p);
  }
  if (opts.rfc3021 && hosts <= 2n) return hosts === 1n ? 32 : 31;
  return Math.max(0, 32 - Math.max(2, ceilLog2(hosts + 2n)));
}

export function usableHosts(fam, prefix) {
  const size = blockSize(fam, prefix);
  if (fam === 6) return size;
  if (prefix >= 31) return size;
  return size - 2n;
}

/**
 * Plan VLSM allocations inside base (a parsed CIDR entry).
 * Largest blocks first, each aligned to its size, so nothing overlaps.
 */
export function planVlsm(base, needsText, opts = {}) {
  const fam = base.fam;
  const lines = String(needsText).split(/\r?\n/).map((l, i) => ({ raw: l.replace(/#.*$/, "").trim(), line: i + 1 })).filter((l) => l.raw);
  if (lines.length === 0) return { error: "Add at least one subnet, like Sales 50." };
  if (lines.length > MAX_LINES) return { error: "Up to " + MAX_LINES + " subnets at a time — this has " + lines.length + "." };
  const needs = [];
  for (const l of lines) {
    const n = parseNeed(l.raw, fam);
    if (n.error) return { error: "Line " + l.line + " (" + l.raw + "): " + n.error + "." };
    const prefix = n.prefix !== null ? n.prefix : prefixForHosts(fam, n.hosts, opts);
    needs.push({ ...n, prefix, order: needs.length, name: n.name || "Subnet " + (needs.length + 1) });
  }
  for (const n of needs) {
    if (n.prefix < base.prefix) {
      return { error: n.name + " needs a /" + n.prefix + ", which is bigger than the whole /" + base.prefix + " base network." };
    }
  }
  const sorted = needs.slice().sort((a, b) => a.prefix - b.prefix || a.order - b.order);
  const baseSize = blockSize(fam, base.prefix);
  let cursor = base.start, used = 0n;
  const rows = [];
  for (const n of sorted) {
    const size = blockSize(fam, n.prefix);
    const start = ((cursor + size - 1n) / size) * size; // already aligned when largest go first
    if (start + size - 1n > base.end) {
      const needTotal = sorted.reduce((t, x) => t + blockSize(fam, x.prefix), 0n);
      return {
        error: "These subnets need " + needTotal.toLocaleString("en-US") + " addresses, but the /" + base.prefix + " base network has " + baseSize.toLocaleString("en-US") + ". " + n.name + " is the first that does not fit.",
        needTotal, baseSize,
      };
    }
    rows.push({ ...n, fam, start, end: start + size - 1n, size, usable: usableHosts(fam, n.prefix) });
    cursor = start + size;
    used += size;
  }
  const free = [];
  if (cursor <= base.end) free.push(...rangeToCidrs(fam, cursor, base.end));
  return { rows, used, baseSize, free, order: rows.slice().sort((a, b) => a.order - b.order) };
}
