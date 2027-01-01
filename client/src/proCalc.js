// Hexanvil professional calculators: data transfer time, bandwidth-delay
// product and TCP throughput, optical link budget and dBm/mW, CVSS v3.1
// base score, availability (SLA) downtime, aviation wind components and
// density altitude, and Unix time. Pure functions, shared by the page and
// tests/pro-calc.mjs.

/* ---------- units ---------- */

export const SIZE_UNITS = { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 };
export const RATE_UNITS = { "bit/s": 1, "kbit/s": 1e3, "Mbit/s": 1e6, "Gbit/s": 1e9, "Tbit/s": 1e12 };

/** Plain-language duration: "2 h 5 min 7 s", "350 ms", "3.2 days". */
export function fmtDuration(sec) {
  if (!isFinite(sec) || sec < 0) return "—";
  if (sec < 1e-3) return (sec * 1e6).toFixed(1).replace(/\.0$/, "") + " µs";
  if (sec < 1) return (sec * 1e3).toFixed(sec < 0.01 ? 2 : 1).replace(/\.0+$/, "") + " ms";
  if (sec < 60) return (Math.round(sec * 100) / 100) + " s";
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60);
  const parts = [];
  if (d) parts.push(d + (d === 1 ? " day" : " days"));
  if (h) parts.push(h + " h");
  if (m && d < 10) parts.push(m + " min");
  if (!d && (s || !parts.length)) parts.push(s + " s");
  return parts.join(" ");
}

/** Bytes to a readable size in both decimal and binary units. */
export function fmtBytes(n) {
  if (!isFinite(n)) return "—";
  const dec = ["B", "KB", "MB", "GB", "TB", "PB"], bin = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];
  const pick = (base, names) => { let i = 0, v = n; while (v >= base && i < names.length - 1) { v /= base; i++; } return (i ? v.toPrecision(4).replace(/\.?0+$/, "") : Math.round(v)) + " " + names[i]; };
  return pick(1000, dec) + (n >= 1024 ? " (" + pick(1024, bin) + ")" : "");
}

export function fmtRate(bps) {
  if (!isFinite(bps)) return "—";
  const u = [["Tbit/s", 1e12], ["Gbit/s", 1e9], ["Mbit/s", 1e6], ["kbit/s", 1e3], ["bit/s", 1]];
  for (const [name, f] of u) if (bps >= f || f === 1) return Number((bps / f).toPrecision(4)) + " " + name;
}

/* ---------- data transfer ---------- */

/** Seconds to move `bytes` over a link of `bps` bits per second at `efficiency` (0–1]. */
export function transferSeconds(bytes, bps, efficiency = 1) {
  if (!(bytes >= 0) || !(bps > 0) || !(efficiency > 0 && efficiency <= 1)) return NaN;
  return (bytes * 8) / (bps * efficiency);
}

/* ---------- TCP ---------- */

/** Bandwidth-delay product in bytes: how much data is in flight on the path. */
export function bdpBytes(bps, rttMs) { return bps * (rttMs / 1000) / 8; }
/** Most a single TCP flow can carry with this window, in bit/s. */
export function windowLimitBps(windowBytes, rttMs) { return rttMs > 0 ? (windowBytes * 8) / (rttMs / 1000) : Infinity; }
/** Mathis et al. (1997) estimate of TCP throughput under random loss, in bit/s. */
export function mathisBps(mssBytes, rttMs, lossFraction) {
  if (!(lossFraction > 0) || !(rttMs > 0)) return Infinity;
  return ((mssBytes * 8) / (rttMs / 1000)) * (1.22 / Math.sqrt(lossFraction));
}

/* ---------- optical ---------- */

export const FIBER_PRESETS = {
  "smf-osp": { label: "Single-mode, outside plant (0.5 dB/km)", db: 0.5 },
  "smf-isp": { label: "Single-mode, inside plant (1.0 dB/km)", db: 1.0 },
  "mmf-850": { label: "Multimode, 850 nm (3.0 dB/km)", db: 3.0 },
  "mmf-1300": { label: "Multimode, 1300 nm (1.5 dB/km)", db: 1.5 },
  custom: { label: "Custom (enter dB/km)", db: null },
};

export const dbmToMw = (dbm) => 10 ** (dbm / 10);
export const mwToDbm = (mw) => (mw > 0 ? 10 * Math.log10(mw) : -Infinity);

/**
 * Optical link budget. All powers in dBm, losses in dB.
 * Returns the losses, received power, margin left after the safety margin,
 * and the longest fiber that still keeps that margin.
 */
export function linkBudget(o) {
  const fiber = o.lengthKm * o.dbPerKm;
  const conn = o.connectors * o.connLoss;
  const splice = o.splices * o.spliceLoss;
  const total = fiber + conn + splice;
  const budget = o.txDbm - o.rxSensDbm;
  const rxDbm = o.txDbm - total;
  const margin = rxDbm - o.rxSensDbm - o.safetyDb;
  const maxKm = o.dbPerKm > 0 ? Math.max(0, (budget - conn - splice - o.safetyDb) / o.dbPerKm) : Infinity;
  let status = margin >= 0 ? "ok" : "short";
  if (o.rxOverloadDbm !== null && o.rxOverloadDbm !== undefined && isFinite(o.rxOverloadDbm) && rxDbm > o.rxOverloadDbm) status = "overload";
  return { fiber, conn, splice, total, budget, rxDbm, margin, maxKm, status };
}

/* ---------- CVSS v3.1 base score (FIRST specification, section 7 and appendix A) ---------- */

export const CVSS_METRICS = {
  AV: { name: "Attack Vector", values: { N: ["Network", 0.85], A: ["Adjacent", 0.62], L: ["Local", 0.55], P: ["Physical", 0.2] } },
  AC: { name: "Attack Complexity", values: { L: ["Low", 0.77], H: ["High", 0.44] } },
  PR: { name: "Privileges Required", values: { N: ["None", 0.85], L: ["Low", 0.62], H: ["High", 0.27] } },
  UI: { name: "User Interaction", values: { N: ["None", 0.85], R: ["Required", 0.62] } },
  S: { name: "Scope", values: { U: ["Unchanged", 0], C: ["Changed", 0] } },
  C: { name: "Confidentiality", values: { H: ["High", 0.56], L: ["Low", 0.22], N: ["None", 0] } },
  I: { name: "Integrity", values: { H: ["High", 0.56], L: ["Low", 0.22], N: ["None", 0] } },
  A: { name: "Availability", values: { H: ["High", 0.56], L: ["Low", 0.22], N: ["None", 0] } },
};
export const CVSS_ORDER = ["AV", "AC", "PR", "UI", "S", "C", "I", "A"];

/** CVSS v3.1 Roundup: smallest one-decimal number >= x, free of floating-point error. */
export function roundup(x) {
  const i = Math.round(x * 100000);
  return i % 10000 === 0 ? i / 100000 : (Math.floor(i / 10000) + 1) / 10;
}

export function cvssScore(m) {
  const changed = m.S === "C";
  const w = (k) => CVSS_METRICS[k].values[m[k]][1];
  let pr = w("PR");
  if (changed && m.PR === "L") pr = 0.68;
  if (changed && m.PR === "H") pr = 0.5;
  const iss = 1 - (1 - w("C")) * (1 - w("I")) * (1 - w("A"));
  const impact = changed ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15) : 6.42 * iss;
  const exploitability = 8.22 * w("AV") * w("AC") * pr * w("UI");
  let base;
  if (impact <= 0) base = 0;
  else if (changed) base = roundup(Math.min(1.08 * (impact + exploitability), 10));
  else base = roundup(Math.min(impact + exploitability, 10));
  return { base, impact: Math.round(Math.max(impact, 0) * 10) / 10, exploitability: Math.round(exploitability * 10) / 10, severity: cvssSeverity(base) };
}

export function cvssSeverity(s) {
  if (s === 0) return "None";
  if (s < 4) return "Low";
  if (s < 7) return "Medium";
  if (s < 9) return "High";
  return "Critical";
}

export function cvssVector(m) { return "CVSS:3.1/" + CVSS_ORDER.map((k) => k + ":" + m[k]).join("/"); }

/** Parse "CVSS:3.1/AV:N/AC:L/..." (3.0 prefix or none also accepted). Returns metrics or { error }. */
export function parseCvss(str) {
  let s = String(str).trim();
  const pre = s.match(/^CVSS:(3\.[01])\//i);
  if (pre) s = s.slice(pre[0].length);
  else if (/^CVSS:/i.test(s)) return { error: "Only CVSS version 3.0 and 3.1 vectors are supported here." };
  const m = {};
  for (const part of s.split("/").filter(Boolean)) {
    const [k, v] = part.split(":").map((x) => (x || "").toUpperCase());
    if (!CVSS_METRICS[k]) continue; // temporal and environmental metrics are ignored
    if (!CVSS_METRICS[k].values[v]) return { error: "“" + part + "” is not a valid " + CVSS_METRICS[k].name + " value." };
    if (m[k]) return { error: k + " appears twice in the vector." };
    m[k] = v;
  }
  const missing = CVSS_ORDER.filter((k) => !m[k]);
  if (missing.length) return { error: "The vector is missing " + missing.join(", ") + "." };
  return m;
}

/* ---------- availability ---------- */

export const PERIODS = [["Year", 365 * 86400], ["Quarter", 365 * 86400 / 4], ["Month", 365 * 86400 / 12], ["Week", 7 * 86400], ["Day", 86400]];

export function downtimeSeconds(availPct, periodSec) { return periodSec * (1 - availPct / 100); }
export function availabilityFromDowntime(downSec, periodSec) { return 100 * (1 - downSec / periodSec); }
export function availabilityFromMtbf(mtbfH, mttrH) { return (100 * mtbfH) / (mtbfH + mttrH); }
/** Availability of parts in series (all must work) or in parallel (any one is enough), in percent. */
export function compositeAvailability(pcts, mode) {
  const a = pcts.map((p) => p / 100);
  if (mode === "parallel") return 100 * (1 - a.reduce((x, y) => x * (1 - y), 1));
  return 100 * a.reduce((x, y) => x * y, 1);
}

/* ---------- aviation ---------- */

/** Runway heading in degrees from "27", "09L", "4R" or "273". */
export function runwayHeading(str) {
  const s = String(str).trim().toUpperCase();
  let m = s.match(/^(\d{1,2})[LRC]?$/);
  if (m) { const n = Number(m[1]); return n >= 1 && n <= 36 ? n * 10 : null; }
  m = s.match(/^(\d{3})°?$/);
  if (m) { const n = Number(m[1]); return n >= 1 && n <= 360 ? n : null; }
  return null;
}

/** Head/tail and cross components; positive head = headwind, positive cross = from the right. */
export function windComponents(runwayDeg, windFromDeg, speedKt) {
  const a = ((windFromDeg - runwayDeg) * Math.PI) / 180;
  return { head: speedKt * Math.cos(a), cross: speedKt * Math.sin(a) };
}

export const inHgFromHpa = (hpa) => hpa / 33.8639;

/** Pressure altitude (ft) from field elevation (ft) and altimeter setting (inHg), FAA method. */
export function pressureAltitude(elevFt, altInHg) { return elevFt + (29.92 - altInHg) * 1000; }
/** ISA temperature (°C) at a pressure altitude (ft). */
export function isaTempC(paFt) { return 15 - (1.98 * paFt) / 1000; }
/** Density altitude, FAA rule of thumb: 120 ft for every °C above ISA. */
export function densityAltitudeRule(elevFt, altInHg, oatC) {
  const pa = pressureAltitude(elevFt, altInHg);
  return pa + 120 * (oatC - isaTempC(pa));
}
/** Density altitude for dry air, National Weather Service formula (station pressure from the altimeter setting). */
export function densityAltitudeNws(elevFt, altInHg, oatC) {
  // NWS station pressure formula works in hPa and metres.
  const stationHpa = Math.pow(Math.pow(altInHg * 33.8639, 0.190263) - 8.417286e-5 * elevFt * 0.3048, 1 / 0.190263);
  const stationInHg = stationHpa / 33.8639;
  const tR = oatC * 1.8 + 32 + 459.67;
  return 145442.16 * (1 - Math.pow((17.326 * stationInHg) / tR, 0.235));
}

/* ---------- Unix time ---------- */

/** Read a Unix timestamp; 13+ digits are taken as milliseconds. Returns ms or null. */
export function parseEpoch(str) {
  const s = String(str).trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const digits = s.replace(/^-/, "").split(".")[0].length;
  const n = Number(s);
  const ms = digits >= 13 ? n : n * 1000;
  return Math.abs(ms) <= 8.64e15 ? ms : null;
}
