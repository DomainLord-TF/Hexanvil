// Tabs for Hexanvil: the four main tools at the top, and a row of sub-tabs
// inside the subnet, crypto and professional calculator views, so only one
// group of panels shows at a time. Follows the WAI-ARIA tabs pattern:
// arrow keys, Home and End move between tabs, and only the selected tab is
// in the Tab order. The last sub-tab used in each view is remembered.

const MODES = [["modeConv", "convView"], ["modeSubnet", "subnetView"], ["modeCrypto", "cryptoView"], ["modePro", "proView"]];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

function keyNav(buttons, activate) {
  buttons.forEach((b, i) => b.addEventListener("keydown", (e) => {
    let n = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % buttons.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + buttons.length) % buttons.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = buttons.length - 1;
    if (n === null) return;
    e.preventDefault();
    buttons[n].focus();
    activate(buttons[n]);
  }));
}

function initModes() {
  const pairs = MODES.map(([b, v]) => [document.getElementById(b), document.getElementById(v)]).filter(([b, v]) => b && v);
  const buttons = pairs.map(([b]) => b);
  pairs.forEach(([b, v]) => { b.setAttribute("aria-controls", v.id); v.setAttribute("role", "tabpanel"); v.setAttribute("aria-labelledby", b.id); });
  function activate(btn) {
    for (const [b, v] of pairs) {
      const on = b === btn;
      v.hidden = !on;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    }
  }
  buttons.forEach((b) => b.addEventListener("click", () => activate(b)));
  keyNav(buttons, activate);
  activate(buttons.find((b) => b.getAttribute("aria-selected") === "true") || buttons[0]);
}

function initSubTabs(bar) {
  const view = bar.dataset.view;
  const buttons = Array.from(bar.querySelectorAll(".sub-tab"));
  const panels = Array.from(document.querySelectorAll('[data-view-tab="' + view + '"]'));
  for (const b of buttons) {
    const mine = panels.filter((p) => p.dataset.tab === b.dataset.tab);
    mine.forEach((p, i) => {
      p.id = p.id || "panel-" + view + "-" + b.dataset.tab + (i ? "-" + (i + 1) : "");
      p.setAttribute("role", "tabpanel");
      p.setAttribute("aria-labelledby", b.id);
    });
    b.setAttribute("aria-controls", mine.map((p) => p.id).join(" "));
  }
  function activate(btn) {
    for (const b of buttons) {
      const on = b === btn;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    }
    for (const p of panels) p.hidden = p.dataset.tab !== btn.dataset.tab;
    store.set("hexanvil.tab." + view, btn.dataset.tab);
    if (btn.scrollIntoView && bar.scrollWidth > bar.clientWidth) btn.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  buttons.forEach((b) => b.addEventListener("click", () => activate(b)));
  keyNav(buttons, activate);
  const saved = store.get("hexanvil.tab." + view);
  activate(buttons.find((b) => b.dataset.tab === saved) || buttons[0]);
}

export function initTabs() {
  initModes();
  document.querySelectorAll(".sub-tabs[data-view]").forEach(initSubTabs);
}
