// Unit and property tests for the professional calculators (client/src/proCalc.js).
// Run: node tests/pro-calc.mjs
import * as P from "../client/src/proCalc.js";

let pass = 0, fail = 0;
const rec = (name, ok, detail = "") => { ok ? pass++ : fail++; console.log((ok ? "PASS" : "FAIL") + " [pro-calc] " + name + (detail && !ok ? " :: " + detail : "")); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* ---- CVSS v3.1 ---- */
// Published scores for well-known vectors (NVD / FIRST examples).
const known = [
  ["CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H", 9.8, "Critical"],
  ["CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H", 10.0, "Critical"],
  ["CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N", 7.5, "High"],      // e.g. Heartbleed, CVE-2014-0160
  ["CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N", 6.1, "Medium"],    // typical reflected XSS
  ["CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H", 7.8, "High"],      // local privilege escalation
  ["CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:H", 8.8, "High"],
  ["CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:H", 5.5, "Medium"],
  ["CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:N/A:N", 4.3, "Medium"],
  ["CVSS:3.1/AV:N/AC:L/PR:H/UI:N/S:C/C:H/I:H/A:H", 9.1, "Critical"],
  ["CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H", 8.1, "High"],
  ["CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H", 8.8, "High"],
  ["CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H", 7.5, "High"],
  ["CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N", 0.0, "None"],
];
for (const [v, score, sev] of known) {
  const r = P.cvssScore(P.parseCvss(v));
  rec("CVSS " + v.slice(9) + " = " + score + " " + sev, r.base === score && r.severity === sev, r.base + " " + r.severity);
}
rec("Roundup follows the specification (4.02 -> 4.1, 4.00 -> 4.0, float noise ignored)", P.roundup(4.02) === 4.1 && P.roundup(4.0) === 4.0 && P.roundup(4.000001) === 4.0 && P.roundup(0.1 + 0.2 + 3.7) === 4.0);
rec("vector round trip", P.cvssVector(P.parseCvss("AV:A/AC:H/PR:L/UI:R/S:C/C:L/I:H/A:N")) === "CVSS:3.1/AV:A/AC:H/PR:L/UI:R/S:C/C:L/I:H/A:N");
rec("temporal metrics ignored, lower case accepted", P.cvssScore(P.parseCvss("cvss:3.1/av:n/ac:l/pr:n/ui:n/s:u/c:h/i:h/a:h/E:P/RL:O/RC:C")).base === 9.8);
rec("CVSS 4.0 vector refused with a reason", /3\.0 and 3\.1/.test(P.parseCvss("CVSS:4.0/AV:N/AC:L/AT:N").error || ""));
rec("duplicate metric refused", /twice/.test(P.parseCvss("AV:N/AV:L/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H").error || ""));

// Every one of the 2,592 base vectors: score in range, one decimal, severity band matches,
// and raising any impact or exploitability metric never lowers the score.
const vals = (k) => Object.keys(P.CVSS_METRICS[k].values);
const all = [];
for (const AV of vals("AV")) for (const AC of vals("AC")) for (const PR of vals("PR")) for (const UI of vals("UI")) for (const S of vals("S")) for (const C of vals("C")) for (const I of vals("I")) for (const A of vals("A")) all.push({ AV, AC, PR, UI, S, C, I, A });
let rangeOk = true, bandOk = true, monoOk = true, monoDetail = "";
const score = (m) => P.cvssScore(m).base;
const worse = { AV: ["P", "L", "A", "N"], AC: ["H", "L"], PR: ["H", "L", "N"], UI: ["R", "N"], C: ["N", "L", "H"], I: ["N", "L", "H"], A: ["N", "L", "H"] };
for (const m of all) {
  const r = P.cvssScore(m);
  if (!(r.base >= 0 && r.base <= 10) || Math.round(r.base * 10) !== r.base * 10) rangeOk = false;
  if (r.severity !== P.cvssSeverity(r.base)) bandOk = false;
  const zero = m.C === "N" && m.I === "N" && m.A === "N";
  if (zero !== (r.base === 0)) bandOk = false;
  for (const [k, order] of Object.entries(worse)) {
    const i = order.indexOf(m[k]);
    if (i < order.length - 1 && score({ ...m, [k]: order[i + 1] }) < r.base) { monoOk = false; monoDetail = P.cvssVector(m) + " raising " + k; }
  }
}
rec("all " + all.length + " base vectors score 0.0 to 10.0 in tenths", all.length === 2592 && rangeOk);
rec("severity bands match and only no-impact vectors score 0", bandOk);
rec("raising any metric never lowers the score", monoOk, monoDetail);

/* ---- transfer and TCP ---- */
rec("500 GB at 1 Gbit/s is 4,000 s", P.transferSeconds(500e9, 1e9) === 4000);
rec("1 GiB at 100 Mbit/s at 50% is 171.8 s", near(P.transferSeconds(2 ** 30, 100e6, 0.5), 171.8, 0.05));
rec("bad transfer inputs give NaN", Number.isNaN(P.transferSeconds(1, 0)) && Number.isNaN(P.transferSeconds(1, 1, 1.5)));
rec("durations read naturally", P.fmtDuration(4000) === "1 h 6 min 40 s" && P.fmtDuration(0.35) === "350 ms" && P.fmtDuration(90061) === "1 day 1 h 1 min" && P.fmtDuration(59.5) === "59.5 s");
rec("BDP of 1 Gbit/s x 40 ms is 5,000,000 bytes", P.bdpBytes(1e9, 40) === 5e6);
rec("64 KiB window over 40 ms caps at 13.1072 Mbit/s", P.windowLimitBps(65536, 40) === 13107200);
rec("Mathis: MSS 1460, 40 ms, 0.01% loss = 35.62 Mbit/s", near(P.mathisBps(1460, 40, 1e-4), 35.624e6, 1e3), String(P.mathisBps(1460, 40, 1e-4)));
rec("no loss means no Mathis limit", P.mathisBps(1460, 40, 0) === Infinity);
rec("sizes in both unit systems", P.fmtBytes(5e6) === "5 MB (4.768 MiB)" && P.fmtBytes(512) === "512 B");

/* ---- optical ---- */
const lb = P.linkBudget({ txDbm: -3, rxSensDbm: -28, lengthKm: 40, dbPerKm: 0.5, connectors: 2, connLoss: 0.75, splices: 8, spliceLoss: 0.3, safetyDb: 3, rxOverloadDbm: -3 });
rec("link budget totals", near(lb.total, 23.9, 1e-9) && near(lb.rxDbm, -26.9, 1e-9) && near(lb.margin, -1.9, 1e-9) && near(lb.maxKm, 36.2, 1e-9) && lb.status === "short");
rec("link budget overload", P.linkBudget({ txDbm: 0, rxSensDbm: -28, lengthKm: 1, dbPerKm: 0.5, connectors: 0, connLoss: 0.75, splices: 0, spliceLoss: 0.3, safetyDb: 3, rxOverloadDbm: -3 }).status === "overload");
rec("dBm and mW", P.dbmToMw(0) === 1 && near(P.dbmToMw(-3), 0.501187, 1e-6) && near(P.mwToDbm(10), 10, 1e-12) && P.mwToDbm(0) === -Infinity);
let rt = true; for (let d = -60; d <= 40; d += 0.7) if (!near(P.mwToDbm(P.dbmToMw(d)), d, 1e-9)) rt = false;
rec("dBm to mW and back, -60 to +40 dBm", rt);

/* ---- availability ---- */
rec("99.9% allows 31,536 s a year", near(P.downtimeSeconds(99.9, P.PERIODS[0][1]), 31536, 1e-6));
rec("downtime and availability are inverses", near(P.availabilityFromDowntime(P.downtimeSeconds(99.95, 86400 * 7), 86400 * 7), 99.95, 1e-9));
rec("MTBF 8,760 / MTTR 4", near(P.availabilityFromMtbf(8760, 4), 99.95436, 1e-5));
rec("series and parallel", near(P.compositeAvailability([99.9, 99.9], "series"), 99.8001, 1e-9) && near(P.compositeAvailability([99.9, 99.9], "parallel"), 99.9999, 1e-9) && near(P.compositeAvailability([90, 90, 90], "parallel"), 99.9, 1e-9));

/* ---- aviation ---- */
rec("runway numbers", P.runwayHeading("27") === 270 && P.runwayHeading("09L") === 90 && P.runwayHeading("4r") === 40 && P.runwayHeading("36") === 360 && P.runwayHeading("37") === null && P.runwayHeading("00") === null && P.runwayHeading("273") === 273);
let wOk = true;
for (let rwy = 10; rwy <= 360; rwy += 10) for (let dir = 0; dir < 360; dir += 15) {
  const c = P.windComponents(rwy, dir, 20);
  if (!near(Math.hypot(c.head, c.cross), 20, 1e-9)) wOk = false;
  if (dir === rwy % 360 && !near(c.head, 20, 1e-9)) wOk = false;
}
rec("wind components always add back to the wind speed", wOk);
const w = P.windComponents(270, 300, 20);
rec("270 with wind 300/20: 17.3 head, 10 from the right", near(w.head, 17.3205, 1e-3) && near(w.cross, 10, 1e-9));
rec("direct tailwind and left crosswind signs", P.windComponents(90, 270, 10).head < -9.99 && P.windComponents(90, 0, 10).cross < -9.99);
rec("pressure altitude and ISA", near(P.pressureAltitude(5431, 30.12), 5231, 1e-6) && near(P.isaTempC(10000), -4.8, 1e-9));
rec("density altitude: sea level, standard day is about 0", P.densityAltitudeRule(0, 29.92, 15) === 0 && Math.abs(P.densityAltitudeNws(0, 29.92, 15)) < 50);
rec("density altitude: 5,431 ft, 35 °C (rule 9,121 ft, NWS about 8,870 ft)", near(P.densityAltitudeRule(5431, 29.92, 35), 9121.4, 0.1) && near(P.densityAltitudeNws(5431, 29.92, 35), 8866, 15));
let daOk = true;
for (let e = 0; e <= 10000; e += 1000) for (let t = -20; t <= 40; t += 10) {
  const a = P.densityAltitudeRule(e, 29.92, t), b = P.densityAltitudeNws(e, 29.92, t);
  if (Math.abs(a - b) > 600) daOk = false;
  if (P.densityAltitudeNws(e, 29.92, t + 5) <= b) daOk = false; // warmer air is thinner
}
rec("the two density altitude methods agree within 600 ft from 0 to 10,000 ft and -20 to 40 °C, and warmer is always higher", daOk);
rec("hPa to inHg", near(P.inHgFromHpa(1013.25), 29.9213, 1e-4));

/* ---- Unix time ---- */
rec("seconds and milliseconds", P.parseEpoch("1767225600") === 1767225600000 && P.parseEpoch("1767225600000") === 1767225600000 && P.parseEpoch("-86400") === -86400000 && P.parseEpoch("1.5") === 1500);
rec("junk and out-of-range refused", P.parseEpoch("abc") === null && P.parseEpoch("") === null && P.parseEpoch("99999999999999999") === null);

console.log("\nPRO-CALC TOTAL " + (pass + fail) + "  PASS " + pass + "  FAIL " + fail);
process.exit(fail ? 1 : 0);
