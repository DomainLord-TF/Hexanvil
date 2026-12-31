// Unit and property tests for the network planning tools (client/src/netTools.js).
// Run: node tests/net.mjs
import * as N from "../client/src/netTools.js";

let pass = 0, fail = 0;
const rec = (name, ok, detail = "") => { ok ? pass++ : fail++; console.log((ok ? "PASS" : "FAIL") + " [net] " + name + (detail && !ok ? " :: " + detail : "")); };
const js = (v) => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x.toString() + "n" : x));
const eq = (name, got, want) => rec(name, js(got) === js(want), "got " + js(got) + ", want " + js(want));
const cidrs = (list) => list.map(N.fmtCidr);

/* ---- parsing ---- */
eq("IPv4 parse", N.parseV4("192.168.1.10"), 3232235786n);
eq("IPv4 rejects 256", N.parseV4("1.2.3.256"), null);
eq("IPv4 rejects 3 parts", N.parseV4("1.2.3"), null);
eq("IPv6 parse ::1", N.parseV6("::1"), 1n);
eq("IPv6 full form", N.fmtV6(N.parseV6("2001:0db8:0000:0000:0000:ff00:0042:8329")), "2001:db8::ff00:42:8329");
eq("IPv6 embedded IPv4", N.fmtV6(N.parseV6("::ffff:192.0.2.1")), "::ffff:192.0.2.1");
eq("IPv6 embedded IPv4, full", N.parseV6("64:ff9b::192.0.2.33"), N.parseV6("64:ff9b::c000:221"));
eq("IPv6 rejects two ::", N.parseV6("1::2::3"), null);
eq("IPv6 rejects 9 groups", N.parseV6("1:2:3:4:5:6:7:8:9"), null);
eq("IPv6 rejects zone id", N.parseV6("fe80::1%eth0"), null);
eq("IPv6 RFC 5952 compression (longest run)", N.fmtV6(N.parseV6("2001:db8:0:0:1:0:0:1")), "2001:db8::1:0:0:1");
eq("IPv6 no :: for one zero group", N.fmtV6(N.parseV6("2001:db8:0:1:1:1:1:1")), "2001:db8:0:1:1:1:1:1");

let e = N.parseEntry("HQ LAN 10.1.0.0/16");
eq("entry with label", [e.label, N.fmtCidr(e)], ["HQ LAN", "10.1.0.0/16"]);
e = N.parseEntry("10.1.0.0/16, HQ");
eq("entry with trailing label", [e.label, N.fmtCidr(e)], ["HQ", "10.1.0.0/16"]);
e = N.parseEntry("Pool 10.0.0.1 - 10.0.0.9");
eq("range with label", [e.label, N.fmtV4(e.start), N.fmtV4(e.end), e.prefix], ["Pool", "10.0.0.1", "10.0.0.9", null]);
e = N.parseEntry("10.0.0.5/24");
eq("host bits rounded down", [N.fmtCidr(e), e.hostBits], ["10.0.0.0/24", true]);
eq("bad prefix rejected", !!N.parseEntry("10.0.0.0/33").error, true);
eq("mixed-family range rejected", !!N.parseEntry("10.0.0.1 - ::1").error, true);
eq("two bare addresses rejected", !!N.parseEntry("10.0.0.1 10.0.0.2").error, true);
eq("backwards range rejected", !!N.parseEntry("10.0.0.9 - 10.0.0.1").error, true);
const pl = N.parseLines("10.0.0.0/8 # core\n\n  # only a comment\nnot an ip");
eq("parseLines skips comments and blanks", [pl.entries.length, pl.errors.length], [1, 1]);
eq("parseLines line cap", !!N.parseLines("1.1.1.1\n".repeat(N.MAX_LINES + 1)).error, true);

/* ---- range to CIDR ---- */
eq("range to CIDR, RFC 4632 style", cidrs(N.rangeToCidrs(4, N.parseV4("10.0.0.5"), N.parseV4("10.0.0.20"))), ["10.0.0.5/32", "10.0.0.6/31", "10.0.0.8/29", "10.0.0.16/30", "10.0.0.20/32"]);
eq("whole IPv4 space", cidrs(N.rangeToCidrs(4, 0n, (1n << 32n) - 1n)), ["0.0.0.0/0"]);
eq("whole IPv6 space", cidrs(N.rangeToCidrs(6, 0n, (1n << 128n) - 1n)), ["::/0"]);
eq("single top address", cidrs(N.rangeToCidrs(4, (1n << 32n) - 1n, (1n << 32n) - 1n)), ["255.255.255.255/32"]);

/* ---- aggregate ---- */
let agg = N.aggregate(N.parseLines("192.168.0.0/24\n192.168.1.0/24\n192.168.2.0/23").entries);
eq("four /24s into a /22", cidrs(agg.blocks[4]), ["192.168.0.0/22"]);
agg = N.aggregate(N.parseLines("10.0.0.0/24\n10.0.2.0/24").entries);
eq("gap is kept", cidrs(agg.blocks[4]), ["10.0.0.0/24", "10.0.2.0/24"]);
agg = N.aggregate(N.parseLines("10.0.0.0/8\n10.5.0.0/16\n10.255.255.255").entries);
eq("covered blocks dropped", cidrs(agg.blocks[4]), ["10.0.0.0/8"]);
agg = N.aggregate(N.parseLines("10.0.1.0/24\n10.0.2.0/24").entries);
eq("adjacent but not alignable", cidrs(agg.blocks[4]), ["10.0.1.0/24", "10.0.2.0/24"]);
agg = N.aggregate(N.parseLines("2001:db8::/49\n2001:db8:0:8000::/49\n10.0.0.0/25\n10.0.0.128/25").entries);
eq("mixed families", [cidrs(agg.blocks[4]), cidrs(agg.blocks[6])], [["10.0.0.0/24"], ["2001:db8::/48"]]);
eq("address totals", [agg.total[4], agg.total[6]], [256n, 1n << 80n]);

/* ---- overlaps ---- */
let ov = N.findOverlaps(N.parseLines("HQ 10.1.0.0/16\nBranch 10.1.4.0/22\nPool 10.1.6.0 - 10.1.9.255\nLab 172.16.0.0/24\nLab2 172.16.0.0/24\nDMZ 172.16.1.0/24\nv6 2001:db8::/32\nv6b 2001:db8:1::/48").entries);
eq("overlap pairs", ov.pairs.map((p) => [p.a.label, p.b.label, p.kind, String(p.shared)]), [
  ["HQ", "Branch", "contains", "1024"], ["HQ", "Pool", "contains", "1024"], ["Branch", "Pool", "partial", "512"],
  ["Lab", "Lab2", "same", "256"], ["v6", "v6b", "contains", String(1n << 80n)],
]);
ov = N.findOverlaps(N.parseLines("10.0.0.0/24\n10.0.1.0/24\n::/1\n8000::/1").entries);
eq("adjacent blocks do not overlap", ov.pairs.length, 0);
ov = N.findOverlaps(N.parseLines("10.0.0.0/8\n".repeat(50)).entries, 100);
eq("overlap list is capped", [ov.pairs.length, ov.truncated], [100, true]);

/* ---- VLSM ---- */
const base = N.parseEntry("10.0.0.0/24");
let plan = N.planVlsm(base, "Sales 50\nEngineering 100\nGuest Wi-Fi 20\nWAN link 2");
eq("VLSM classic plan", plan.rows.map((r) => [r.name, N.fmtCidr(r), String(r.usable)]), [
  ["Engineering", "10.0.0.0/25", "126"], ["Sales", "10.0.0.128/26", "62"], ["Guest Wi-Fi", "10.0.0.192/27", "30"], ["WAN link", "10.0.0.224/30", "2"],
]);
eq("VLSM free space", cidrs(plan.free), ["10.0.0.228/30", "10.0.0.232/29", "10.0.0.240/28"]);
eq("VLSM used", [plan.used, plan.baseSize], [228n, 256n]);
eq("VLSM boundary: 62 hosts fit a /26, 63 need a /25", [N.prefixForHosts(4, 62n), N.prefixForHosts(4, 63n)], [26, 25]);
eq("VLSM 1 and 2 hosts default to /30", [N.prefixForHosts(4, 1n), N.prefixForHosts(4, 2n)], [30, 30]);
eq("VLSM RFC 3021 /31 and /32", [N.prefixForHosts(4, 2n, { rfc3021: true }), N.prefixForHosts(4, 1n, { rfc3021: true })], [31, 32]);
plan = N.planVlsm(base, "A /26\nB 10\n/28");
eq("VLSM fixed prefixes and default names", plan.rows.map((r) => [r.name, N.fmtCidr(r)]), [["A", "10.0.0.0/26"], ["B", "10.0.0.64/28"], ["Subnet 3", "10.0.0.80/28"]]);
plan = N.planVlsm(base, "A 200\nB 100");
eq("VLSM too big says so", /384 addresses.*256.*B is the first/.test(plan.error || ""), true);
plan = N.planVlsm(base, "Huge /23");
eq("VLSM block bigger than base", /bigger than the whole \/24/.test(plan.error || ""), true);
eq("VLSM bad line", /Line 2/.test(N.planVlsm(base, "A 10\nbanana").error || ""), true);
eq("VLSM empty", !!N.planVlsm(base, "  \n").error, true);
plan = N.planVlsm(N.parseEntry("2001:db8:abcd::/48"), "Users 500\nServers /60\nLink /127");
eq("VLSM IPv6", plan.rows.map((r) => [r.name, N.fmtCidr(r)]), [["Servers", "2001:db8:abcd::/60"], ["Users", "2001:db8:abcd:10::/64"], ["Link", "2001:db8:abcd:11::/127"]]);
eq("VLSM IPv6 host count gets a /64", N.prefixForHosts(6, 5000n), 64);
eq("VLSM IPv6 huge host count gets more", N.prefixForHosts(6, (1n << 64n) + 1n), 63);

/* ---- property tests (seeded, small address space so brute force is exact) ---- */
let seed = 0x9e3779b9;
const rnd = (n) => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed % n; };
const SPACE = 1024; // 10.0.0.0/22
const B0 = N.parseV4("10.0.0.0");
function randomEntries(k) {
  const out = [];
  for (let i = 0; i < k; i++) {
    if (rnd(2)) {
      const p = 22 + rnd(11), size = 1 << (32 - p), start = rnd(SPACE / size) * size;
      out.push(N.parseEntry(N.fmtV4(B0 + BigInt(start)) + "/" + p));
    } else {
      const a = rnd(SPACE), b = a + rnd(SPACE - a);
      out.push(N.parseEntry(N.fmtV4(B0 + BigInt(a)) + " - " + N.fmtV4(B0 + BigInt(b))));
    }
  }
  return out;
}
const bitmap = (list) => { const m = new Uint8Array(SPACE); for (const x of list) for (let i = Number(x.start - B0); i <= Number(x.end - B0); i++) m[i] = 1; return m; };

let aggOk = true, aggDetail = "";
for (let t = 0; t < 300 && aggOk; t++) {
  const ents = randomEntries(1 + rnd(8));
  const res = N.aggregate(ents).blocks[4].map((b) => ({ ...b, end: b.start + N.blockSize(4, b.prefix) - 1n }));
  const want = bitmap(ents), got = bitmap(res);
  if (want.join() !== got.join()) { aggOk = false; aggDetail = "coverage differs"; break; }
  for (let i = 0; i < res.length; i++) {
    const b = res[i];
    if (b.start % N.blockSize(4, b.prefix) !== 0n) { aggOk = false; aggDetail = "unaligned " + N.fmtCidr(b); }
    if (i && res[i - 1].end >= b.start) { aggOk = false; aggDetail = "overlapping output"; }
    // minimal: two neighbours that could form one bigger aligned block must not both appear
    if (i && res[i - 1].prefix === b.prefix && res[i - 1].end + 1n === b.start && res[i - 1].start % N.blockSize(4, b.prefix - 1) === 0n) { aggOk = false; aggDetail = "not minimal at " + N.fmtCidr(b); }
  }
}
rec("aggregate: 300 random inputs cover exactly the same addresses, minimal and aligned", aggOk, aggDetail);

let ovOk = true, ovDetail = "";
for (let t = 0; t < 300 && ovOk; t++) {
  const ents = randomEntries(2 + rnd(10));
  const got = N.findOverlaps(ents, 10000).pairs.map((p) => p.a.idx + "-" + p.b.idx + ":" + p.shared).sort();
  const want = [];
  for (let i = 0; i < ents.length; i++) for (let j = i + 1; j < ents.length; j++) {
    const lo = ents[i].start > ents[j].start ? ents[i].start : ents[j].start;
    const hi = ents[i].end < ents[j].end ? ents[i].end : ents[j].end;
    if (lo <= hi) want.push(i + "-" + j + ":" + (hi - lo + 1n));
  }
  want.sort();
  if (got.join() !== want.join()) { ovOk = false; ovDetail = "got " + got.join(" ") + " want " + want.join(" "); }
}
rec("overlaps: 300 random inputs match a brute-force pair check", ovOk, ovDetail);

let vOk = true, vDetail = "";
for (let t = 0; t < 300 && vOk; t++) {
  const bp = 20 + rnd(6);
  const b = N.parseEntry("10.0.0.0/" + bp);
  const needs = Array.from({ length: 1 + rnd(8) }, (_, i) => (rnd(4) ? "N" + i + " " + (1 + rnd(300)) : "N" + i + " /" + (bp + rnd(32 - bp + 1)))).join("\n");
  const rfc3021 = !!rnd(2);
  const plan = N.planVlsm(b, needs, { rfc3021 });
  const lines = needs.split("\n").map((l) => N.parseNeed(l, 4));
  const demand = lines.reduce((s, n) => s + N.blockSize(4, n.prefix !== null ? n.prefix : N.prefixForHosts(4, n.hosts, { rfc3021 })), 0n);
  if (plan.error) {
    if (demand <= N.blockSize(4, bp) && !/bigger than the whole/.test(plan.error)) { vOk = false; vDetail = "refused a plan that fits: " + needs; }
    continue;
  }
  const rows = plan.rows.slice().sort((x, y) => (x.start < y.start ? -1 : 1));
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r.start < b.start || r.end > b.end) { vOk = false; vDetail = "outside base"; }
    if (r.start % r.size !== 0n) { vOk = false; vDetail = "unaligned"; }
    if (i && rows[i - 1].end >= r.start) { vOk = false; vDetail = "overlap"; }
    if (r.hosts !== null && r.usable < r.hosts) { vOk = false; vDetail = "too small for " + r.hosts; }
  }
  const freeTotal = plan.free.reduce((s, f) => s + N.blockSize(4, f.prefix), 0n);
  if (freeTotal + plan.used !== plan.baseSize) { vOk = false; vDetail = "used + free != base"; }
}
rec("VLSM: 300 random plans fit, align, never overlap and account for every address", vOk, vDetail);

console.log("\nNET TOTAL " + (pass + fail) + "  PASS " + pass + "  FAIL " + fail);
process.exit(fail ? 1 : 0);
