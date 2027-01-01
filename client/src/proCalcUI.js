// Wires the Pro Calculators panels (markup in pageHtml.ts) to proCalc.js.
// Every panel recalculates as you type.
import {
  SIZE_UNITS, RATE_UNITS, fmtDuration, fmtBytes, fmtRate, transferSeconds,
  bdpBytes, windowLimitBps, mathisBps, FIBER_PRESETS, dbmToMw, mwToDbm, linkBudget,
  CVSS_METRICS, CVSS_ORDER, cvssScore, cvssVector, parseCvss,
  PERIODS, downtimeSeconds, availabilityFromDowntime, availabilityFromMtbf, compositeAvailability,
  runwayHeading, windComponents, inHgFromHpa, pressureAltitude, isaTempC, densityAltitudeRule, densityAltitudeNws,
  parseEpoch,
} from "./proCalc.js";

const $ = (id) => document.getElementById(id);
const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
const show = (el, msg) => { el.textContent = msg; el.hidden = !msg; };
const num = (id) => { const t = String($(id).value).trim().replace(/,/g, "").replace(/\u2212/g, "-"); return t === "" ? NaN : Number(t); };
const fmt = (n, d = 2) => (isFinite(n) ? Number(n.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d }) : "—");
const live = (ids, fn) => { ids.forEach((id) => { const e = $(id); e.addEventListener(e.tagName === "SELECT" ? "change" : "input", fn); }); fn(); };
function clearKv(ids) { ids.forEach((id) => set(id, "—")); }

function initTransfer() {
  const ids = ["xfSize", "xfSizeUnit", "xfRate", "xfRateUnit", "xfEff"], out = ["xfTime", "xfBytes", "xfGoodput", "xfPerDay"];
  live(ids, () => {
    const err = $("xfErr");
    const size = num("xfSize"), rate = num("xfRate"), eff = num("xfEff");
    if (!(size >= 0) || !(rate > 0)) { show(err, "Enter an amount of data and a link speed above zero."); clearKv(out); return; }
    if (!(eff > 0 && eff <= 100)) { show(err, "Efficiency is a percentage from just above 0 to 100."); clearKv(out); return; }
    show(err, "");
    const bytes = size * SIZE_UNITS[$("xfSizeUnit").value], bps = rate * RATE_UNITS[$("xfRateUnit").value];
    set("xfTime", fmtDuration(transferSeconds(bytes, bps, eff / 100)));
    set("xfBytes", fmtBytes(bytes));
    set("xfGoodput", fmtRate(bps * eff / 100));
    set("xfPerDay", fmtBytes((bps * eff / 100) * 86400 / 8));
  });
}

function initTcp() {
  const ids = ["tcpBw", "tcpBwUnit", "tcpRtt", "tcpWin", "tcpMss", "tcpLoss"], out = ["tcpBdp", "tcpWinLimit", "tcpMathis", "tcpBest"];
  live(ids, () => {
    const err = $("tcpErr");
    const bw = num("tcpBw") * RATE_UNITS[$("tcpBwUnit").value], rtt = num("tcpRtt"), win = num("tcpWin") * 1024, mss = num("tcpMss"), loss = num("tcpLoss");
    if (!(bw > 0) || !(rtt > 0) || !(win > 0) || !(mss > 0) || !(loss >= 0 && loss < 100)) {
      show(err, "Enter a link speed, round-trip time, window and MSS above zero, and packet loss from 0 to under 100%."); clearKv(out); set("tcpNote", ""); return;
    }
    show(err, "");
    const bdp = bdpBytes(bw, rtt), wl = windowLimitBps(win, rtt), ml = mathisBps(mss, rtt, loss / 100);
    const best = Math.min(bw, wl, ml);
    set("tcpBdp", fmtBytes(bdp));
    set("tcpWinLimit", fmtRate(wl));
    set("tcpMathis", isFinite(ml) ? fmtRate(ml) : "No loss entered");
    set("tcpBest", fmtRate(best));
    const limit = best === bw ? "the link speed" : best === wl ? "the TCP window" : "packet loss";
    let note = "One flow is limited by " + limit + ".";
    if (best === wl) note += " A window of at least " + fmtBytes(bdp) + " would fill the link; most systems reach that with TCP window scaling.";
    if (best === ml) note += " Even a large window cannot get past the loss limit; fixing the loss, or using several flows, helps.";
    set("tcpNote", note);
  });
}

function initOptical() {
  const ids = ["olTx", "olSens", "olOver", "olLen", "olFiber", "olDb", "olConn", "olConnLoss", "olSplice", "olSpliceLoss", "olSafety"];
  const out = ["olTotal", "olBudget", "olRx", "olMargin", "olMaxKm", "olParts"];
  $("olFiber").addEventListener("change", () => { const p = FIBER_PRESETS[$("olFiber").value]; if (p && p.db !== null) $("olDb").value = String(p.db); });
  $("olDb").addEventListener("input", () => { const v = num("olDb"); const match = Object.entries(FIBER_PRESETS).find(([, p]) => p.db === v); $("olFiber").value = match ? match[0] : "custom"; });
  live(ids, () => {
    const err = $("olErr"), st = $("olStatus");
    const o = { txDbm: num("olTx"), rxSensDbm: num("olSens"), lengthKm: num("olLen"), dbPerKm: num("olDb"), connectors: num("olConn"), connLoss: num("olConnLoss"), splices: num("olSplice"), spliceLoss: num("olSpliceLoss"), safetyDb: num("olSafety"), rxOverloadDbm: String($("olOver").value).trim() === "" ? null : num("olOver") };
    const bad = ["txDbm", "rxSensDbm"].some((k) => !isFinite(o[k])) || ["lengthKm", "dbPerKm", "connectors", "connLoss", "splices", "spliceLoss", "safetyDb"].some((k) => !(o[k] >= 0)) || !Number.isInteger(o.connectors) || !Number.isInteger(o.splices) || (o.rxOverloadDbm !== null && !isFinite(o.rxOverloadDbm));
    if (bad) { show(err, "Powers are numbers in dBm (they can be negative); lengths, losses and margins are zero or more, and connector and splice counts are whole numbers."); clearKv(out); st.textContent = ""; return; }
    if (o.rxSensDbm >= o.txDbm) { show(err, "Receiver sensitivity should be below the transmit power, for example −28 dBm against −3 dBm."); clearKv(out); st.textContent = ""; return; }
    show(err, "");
    const r = linkBudget(o);
    set("olTotal", fmt(r.total) + " dB");
    set("olBudget", fmt(r.budget) + " dB");
    set("olRx", fmt(r.rxDbm) + " dBm");
    set("olMargin", (r.margin >= 0 ? "+" : "") + fmt(r.margin) + " dB");
    set("olMaxKm", isFinite(r.maxKm) ? fmt(r.maxKm, 1) + " km" : "No fiber limit");
    set("olParts", fmt(r.fiber) + " / " + fmt(r.conn) + " / " + fmt(r.splice) + " dB");
    st.className = "au-note " + (r.status === "ok" ? "ov-ok" : "ov-bad");
    st.textContent = r.status === "ok" ? "The link works, with " + fmt(r.margin) + " dB to spare beyond the " + fmt(o.safetyDb) + " dB safety margin."
      : r.status === "overload" ? "Too much light: " + fmt(r.rxDbm) + " dBm reaches the receiver, above its " + fmt(o.rxOverloadDbm) + " dBm overload level. Add an attenuator of at least " + fmt(r.rxDbm - o.rxOverloadDbm) + " dB."
      : "Not enough power: the link is " + fmt(-r.margin) + " dB short of the safety margin. Shorten the run to " + fmt(r.maxKm, 1) + " km, remove connectors or splices, or use stronger optics.";
  });
}

function initPower() {
  const err = $("pwErr2");
  function fromDbm() {
    const d = num("pwDbm");
    if (!isFinite(d)) { show(err, "Enter a power in dBm, like −3 or 10."); return; }
    show(err, "");
    const mw = dbmToMw(d);
    $("pwMw").value = String(Number(mw.toPrecision(6)));
    set("pwW", Number((mw / 1000).toPrecision(6)) + " W"); set("pwUw", Number((mw * 1000).toPrecision(6)).toLocaleString("en-US") + " µW");
  }
  function fromMw() {
    const m = num("pwMw");
    if (!(m > 0)) { show(err, "Milliwatts must be above zero; 0 mW has no dBm value."); return; }
    show(err, "");
    $("pwDbm").value = String(Number(mwToDbm(m).toFixed(4)));
    set("pwW", Number((m / 1000).toPrecision(6)) + " W"); set("pwUw", Number((m * 1000).toPrecision(6)).toLocaleString("en-US") + " µW");
  }
  $("pwDbm").addEventListener("input", fromDbm);
  $("pwMw").addEventListener("input", fromMw);
  fromDbm();
}

function initCvss() {
  const grid = $("cvssGrid"), vec = $("cvssVector"), err = $("cvssErr");
  let m = { AV: "N", AC: "L", PR: "N", UI: "N", S: "U", C: "H", I: "H", A: "H" };
  for (const k of CVSS_ORDER) {
    const g = document.createElement("div");
    g.className = "cvss-metric"; g.setAttribute("role", "radiogroup"); g.setAttribute("aria-label", CVSS_METRICS[k].name);
    const lab = document.createElement("div"); lab.className = "k"; lab.textContent = CVSS_METRICS[k].name + " (" + k + ")";
    const row = document.createElement("div"); row.className = "seg";
    for (const [v, [name]] of Object.entries(CVSS_METRICS[k].values)) {
      const b = document.createElement("button");
      b.type = "button"; b.dataset.metric = k; b.dataset.value = v; b.setAttribute("role", "radio"); b.textContent = name;
      b.addEventListener("click", () => { m = { ...m, [k]: v }; vec.value = cvssVector(m); render(); });
      row.appendChild(b);
    }
    g.append(lab, row); grid.appendChild(g);
  }
  function render() {
    show(err, "");
    grid.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", m[b.dataset.metric] === b.dataset.value ? "true" : "false"));
    const r = cvssScore(m);
    set("cvssScore", r.base.toFixed(1)); set("cvssSeverity", r.severity);
    $("cvssScore").parentElement.dataset.sev = r.severity.toLowerCase();
    set("cvssImpact", r.impact.toFixed(1)); set("cvssExpl", r.exploitability.toFixed(1));
  }
  vec.addEventListener("input", () => {
    const p = parseCvss(vec.value);
    if (p.error) { show(err, p.error); return; }
    m = p; render();
  });
  $("cvssCopy").addEventListener("click", () => { if (navigator.clipboard) navigator.clipboard.writeText(cvssVector(m)).catch(() => {}); });
  const p = parseCvss(vec.value); if (!p.error) m = p;
  render();
}

function initUptime() {
  const body = $("upBody"), err = $("upErr");
  function render() {
    body.innerHTML = "";
    const a = num("upPct");
    if (!(a >= 0 && a <= 100)) { show(err, "Availability is a percentage from 0 to 100."); return; }
    show(err, "");
    for (const [name, sec] of PERIODS) {
      const tr = document.createElement("tr");
      [[name, "Period"], [fmtDuration(downtimeSeconds(a, sec)), "Downtime allowed"]].forEach(([t, l]) => { const td = document.createElement("td"); td.dataset.label = l; td.textContent = t; tr.appendChild(td); });
      body.appendChild(tr);
    }
  }
  $("upPresets").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { $("upPct").value = b.dataset.pct; render(); }));
  live(["upPct"], render);
  live(["upDown", "upDownPeriod"], () => {
    const d = num("upDown"), per = PERIODS.find(([n]) => n === $("upDownPeriod").value)[1];
    set("upFromDown", d >= 0 && d * 60 <= per ? fmt(availabilityFromDowntime(d * 60, per), 5) + "%" : "—");
  });
  live(["mtbf", "mttr"], () => {
    const f = num("mtbf"), r = num("mttr");
    if (!(f > 0) || !(r >= 0)) { set("mtbfAvail", "—"); set("mtbfDown", "—"); return; }
    const a = availabilityFromMtbf(f, r);
    set("mtbfAvail", fmt(a, 5) + "%"); set("mtbfDown", fmtDuration(downtimeSeconds(a, PERIODS[0][1])));
  });
  live(["compList", "compMode"], () => {
    const ce = $("compErr");
    const vals = $("compList").value.split(/[\n,]+/).map((x) => x.trim().replace(/%$/, "")).filter(Boolean).map(Number);
    if (!vals.length || vals.some((v) => !(v >= 0 && v <= 100))) { show(ce, "List each part's availability as a percentage from 0 to 100, one per line."); set("compOut", "—"); set("compDown", "—"); return; }
    show(ce, "");
    const a = compositeAvailability(vals, $("compMode").value);
    set("compOut", fmt(a, 6) + "%"); set("compDown", fmtDuration(downtimeSeconds(a, PERIODS[0][1])));
  });
}

function initWind() {
  const out = ["wxHead", "wxCross", "wxGustHead", "wxGustCross"];
  const words = (c) => ({
    head: Math.abs(c.head) < 0.5 ? "None" : Math.round(Math.abs(c.head)) + " kt " + (c.head > 0 ? "headwind" : "tailwind"),
    cross: Math.abs(c.cross) < 0.5 ? "None" : Math.round(Math.abs(c.cross)) + " kt from the " + (c.cross > 0 ? "right" : "left"),
  });
  live(["wxRwy", "wxDir", "wxSpd", "wxGust"], () => {
    const err = $("wxErr");
    const rwy = runwayHeading($("wxRwy").value), dir = num("wxDir"), spd = num("wxSpd"), gustRaw = String($("wxGust").value).trim(), gust = gustRaw === "" ? null : num("wxGust");
    if (rwy === null) { show(err, "Enter a runway number from 1 to 36 (like 27 or 09L) or a heading from 001 to 360."); clearKv(out); return; }
    if (!(dir >= 0 && dir <= 360) || !(spd >= 0) || (gust !== null && !(gust >= spd))) { show(err, "Wind direction is 0 to 360 degrees, speed is 0 or more, and gusts (if any) are at least the wind speed."); clearKv(out); return; }
    show(err, "");
    const c = words(windComponents(rwy, dir, spd));
    set("wxHead", c.head); set("wxCross", c.cross);
    if (gust !== null) { const g = words(windComponents(rwy, dir, gust)); set("wxGustHead", g.head); set("wxGustCross", g.cross); }
    else { set("wxGustHead", "No gusts entered"); set("wxGustCross", "No gusts entered"); }
  });
}

function initDensity() {
  const out = ["daPa", "daIsa", "daRule", "daNws"];
  live(["daElev", "daAlt", "daAltUnit", "daOat", "daOatUnit"], () => {
    const err = $("daErr");
    const elev = num("daElev"), altRaw = num("daAlt"), oatRaw = num("daOat");
    const alt = $("daAltUnit").value === "hPa" ? inHgFromHpa(altRaw) : altRaw;
    const oat = $("daOatUnit").value === "F" ? (oatRaw - 32) / 1.8 : oatRaw;
    if (!(elev >= -1500 && elev <= 30000) || !(alt >= 25 && alt <= 32) || !(oat >= -60 && oat <= 60)) {
      show(err, "Use a field elevation from −1,500 to 30,000 ft, an altimeter setting from 25 to 32 inHg (847 to 1,084 hPa), and a temperature from −60 to 60 °C."); clearKv(out); return;
    }
    show(err, "");
    const pa = pressureAltitude(elev, alt);
    set("daPa", fmt(pa, 0) + " ft");
    set("daIsa", fmt(isaTempC(pa), 1) + " °C");
    set("daRule", fmt(densityAltitudeRule(elev, alt, oat), 0) + " ft");
    set("daNws", fmt(densityAltitudeNws(elev, alt, oat), 0) + " ft");
  });
}

function initEpoch() {
  const out = ["epUtc", "epLocal", "epRel", "epSec", "epMs", "epDay"];
  const rel = (ms) => {
    const d = (ms - Date.now()) / 1000, a = Math.abs(d);
    if (a < 1) return "Now";
    return d < 0 ? fmtDuration(a) + " ago" : "In " + fmtDuration(a);
  };
  function render() {
    const err = $("epErr"), note = $("ep2038");
    const ms = parseEpoch($("epIn").value);
    if (ms === null) { show(err, "Enter a Unix timestamp: whole seconds like 1767225600, or milliseconds like 1767225600000."); clearKv(out); note.hidden = true; return; }
    show(err, "");
    const d = new Date(ms);
    set("epUtc", d.toISOString()); set("epLocal", d.toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" }));
    set("epRel", rel(ms)); set("epSec", String(Math.floor(ms / 1000))); set("epMs", String(Math.round(ms)));
    set("epDay", d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }));
    const s = ms / 1000;
    note.hidden = !(s > 2147483647 || s < -2147483648);
    note.textContent = "This time is outside what a signed 32-bit timestamp can hold (the limit is 19 January 2038, 03:14:07 UTC), so older systems may show it wrongly.";
  }
  $("epNow").addEventListener("click", () => { $("epIn").value = String(Math.floor(Date.now() / 1000)); render(); });
  live(["epIn"], render);
  live(["epDate"], () => {
    const raw = String($("epDate").value).trim();
    const okFormat = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?(Z|[+-]\d{2}:\d{2})?$/i.test(raw);
    const t = okFormat ? Date.parse(raw.replace(" ", "T")) : NaN;
    set("epFromDate", isFinite(t) ? String(Math.floor(t / 1000)) : "—"); set("epFromDateMs", isFinite(t) ? String(t) : "—");
  });
}

export function initProCalc() {
  if (!$("proView")) return;
  initTransfer(); initTcp(); initOptical(); initPower(); initCvss(); initUptime(); initWind(); initDensity(); initEpoch();
}
