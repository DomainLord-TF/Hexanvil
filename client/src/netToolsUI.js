// Wires the VLSM planner, range merger and overlap checker panels
// (markup in pageHtml.ts) to the pure functions in netTools.js.
import {
  parseEntry, parseLines, planVlsm, aggregate, findOverlaps,
  fmtAddr, fmtCidr,
} from "./netTools.js";

const $ = (id) => document.getElementById(id);
const num = (n) => n.toLocaleString("en-US");
const SHOW_FREE = 16;

function cell(tr, text, label) {
  const td = document.createElement("td");
  td.setAttribute("data-label", label);
  td.textContent = text;
  tr.appendChild(td);
}
function showErr(el, msg) { el.textContent = msg; el.hidden = !msg; }
function entryText(e) {
  const net = e.prefix !== null ? fmtCidr(e) : fmtAddr(e.fam, e.start) + " – " + fmtAddr(e.fam, e.end);
  return e.label ? e.label + " (" + net + ")" : net;
}
function copyFrom(btn, getText) {
  btn.addEventListener("click", () => {
    const t = getText();
    if (!t) return;
    const done = () => { const old = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = old; }, 1200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => {});
  });
}

function initVlsm() {
  const base = $("vlsmBase"), needs = $("vlsmNeeds"), p2p = $("vlsmP2p");
  const err = $("vlsmErr"), sum = $("vlsmSummary"), body = $("vlsmBody"), free = $("vlsmFree"), bth = $("vlsmBcastTh");
  let planText = "";
  function render() {
    body.innerHTML = ""; sum.textContent = ""; free.textContent = ""; planText = "";
    const b = parseEntry(base.value);
    if (b.error || b.prefix === null) {
      showErr(err, "Enter the base network as a CIDR block, like 10.0.0.0/24 or 2001:db8:abcd::/48.");
      return;
    }
    const plan = planVlsm(b, needs.value, { rfc3021: p2p.checked });
    if (plan.error) { showErr(err, plan.error); return; }
    showErr(err, "");
    bth.textContent = b.fam === 4 ? "Broadcast" : "Last address";
    const lines = ["Name\tNeeded\tSubnet\tUsable range\t" + bth.textContent + "\tUsable hosts"];
    for (const r of plan.rows) {
      const tr = document.createElement("tr");
      const needed = r.hosts !== null ? num(r.hosts) : "/" + r.prefix;
      let range, last;
      if (r.fam === 6 || r.prefix >= 31) { range = fmtAddr(r.fam, r.start) + (r.size > 1n ? " – " + fmtAddr(r.fam, r.end) : ""); last = r.fam === 4 ? "—" : fmtAddr(r.fam, r.end); }
      else { range = fmtAddr(4, r.start + 1n) + " – " + fmtAddr(4, r.end - 1n); last = fmtAddr(4, r.end); }
      const vals = [r.name, needed, fmtCidr(r), range, last, num(r.usable)];
      ["Name", "Needed", "Subnet", "Usable range", bth.textContent, "Usable hosts"].forEach((l, i) => cell(tr, vals[i], l));
      body.appendChild(tr);
      lines.push(vals.join("\t"));
    }
    planText = lines.join("\n");
    const pct = Number((plan.used * 10000n) / plan.baseSize) / 100;
    sum.textContent = plan.rows.length + (plan.rows.length === 1 ? " subnet uses " : " subnets use ") + num(plan.used) + " of " + num(plan.baseSize) + " addresses in " + fmtCidr(b) + " (" + pct + "%). Largest blocks are placed first so every subnet lines up on its own boundary." + (b.hostBits ? " The base address had host bits set, so it was rounded down to " + fmtCidr(b) + "." : "");
    if (plan.free.length) {
      const shown = plan.free.slice(0, SHOW_FREE).map(fmtCidr).join(", ");
      free.textContent = "Still free: " + shown + (plan.free.length > SHOW_FREE ? " and " + (plan.free.length - SHOW_FREE) + " more blocks." : ".");
    } else free.textContent = "The base network is fully used.";
  }
  [base, needs].forEach((el) => el.addEventListener("input", render));
  p2p.addEventListener("change", render);
  copyFrom($("vlsmCopy"), () => planText);
  render();
}

function initMerge() {
  const input = $("mergeIn"), err = $("mergeErr"), sum = $("mergeSummary"), out = $("mergeOut");
  function render() {
    out.value = ""; sum.textContent = "";
    const parsed = parseLines(input.value);
    if (parsed.error) { showErr(err, parsed.error); return; }
    const notes = parsed.errors.slice(0, 5);
    if (parsed.errors.length > 5) notes.push("…and " + (parsed.errors.length - 5) + " more lines that could not be read.");
    const fixed = parsed.entries.filter((e) => e.hostBits);
    if (fixed.length) notes.push(fixed.length === 1 ? "Line " + fixed[0].line + " had host bits set, so " + fixed[0].raw + " was read as " + fmtCidr(fixed[0]) + "." : fixed.length + " lines had host bits set and were rounded down to their network.");
    showErr(err, notes.join(" "));
    if (!parsed.entries.length) return;
    let res;
    try { res = aggregate(parsed.entries); } catch (e) { showErr(err, "Those ranges break into too many blocks to list."); return; }
    const blocks = [...res.blocks[4], ...res.blocks[6]];
    out.value = blocks.map(fmtCidr).join("\n");
    const parts = [];
    if (res.blocks[4].length) parts.push(num(res.total[4]) + " IPv4 addresses");
    if (res.blocks[6].length) parts.push(num(res.total[6]) + " IPv6 addresses");
    sum.textContent = parsed.entries.length + (parsed.entries.length === 1 ? " entry" : " entries") + " merged into " + blocks.length + (blocks.length === 1 ? " block" : " blocks") + ", covering " + parts.join(" and ") + ". Overlapping and touching ranges are joined; nothing outside your input is added.";
  }
  input.addEventListener("input", render);
  copyFrom($("mergeCopy"), () => out.value);
  render();
}

function initOverlap() {
  const input = $("ovIn"), err = $("ovErr"), sum = $("ovSummary"), body = $("ovBody");
  function render() {
    body.innerHTML = ""; sum.textContent = "";
    const parsed = parseLines(input.value);
    if (parsed.error) { showErr(err, parsed.error); return; }
    const notes = parsed.errors.slice(0, 5);
    if (parsed.errors.length > 5) notes.push("…and " + (parsed.errors.length - 5) + " more lines that could not be read.");
    showErr(err, notes.join(" "));
    if (!parsed.entries.length) return;
    const res = findOverlaps(parsed.entries);
    sum.className = "au-note " + (res.pairs.length ? "ov-bad" : "ov-ok");
    if (!res.pairs.length) { sum.textContent = "No overlaps among " + parsed.entries.length + (parsed.entries.length === 1 ? " network." : " networks."); return; }
    sum.textContent = res.pairs.length + (res.truncated ? "+" : "") + (res.pairs.length === 1 ? " overlap found" : " overlaps found") + " among " + parsed.entries.length + " networks." + (res.truncated ? " Showing the first " + res.pairs.length + "." : "");
    res.pairs.forEach((p, i) => {
      const tr = document.createElement("tr");
      let how;
      if (p.kind === "same") how = "Same addresses";
      else if (p.kind === "contains") how = (p.outer === p.a ? "First" : "Second") + " contains the " + (p.outer === p.a ? "second" : "first");
      else how = "Partly overlap";
      [[String(i + 1), "#"], [entryText(p.a), "First"], [entryText(p.b), "Second"], [how, "How"], [num(p.shared), "Shared addresses"]].forEach((c) => cell(tr, c[0], c[1]));
      body.appendChild(tr);
    });
  }
  input.addEventListener("input", render);
  render();
}

export function initNetTools() {
  if (!$("vlsmBase")) return;
  initVlsm();
  initMerge();
  initOverlap();
}
