// Home-screen app support: registers the service worker (offline use),
// offers an Install button where the browser allows it, explains Add to
// Home Screen on iPhone and iPad, and offers a reload when an update is ready.

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function el(id: string): HTMLElement | null { return document.getElementById(id); }
function standalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export function initPwa(): void {
  const box = el("installBox"), btn = el("installBtn") as HTMLButtonElement | null, hint = el("installHint"), status = el("offlineStatus");
  let deferred: InstallPrompt | null = null;

  if (box && btn && !standalone()) {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferred = e as InstallPrompt;
      box.hidden = false; btn.hidden = false;
    });
    btn.addEventListener("click", () => {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.finally(() => { deferred = null; btn.hidden = true; });
    });
    const ua = navigator.userAgent;
    const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (iOS && hint) {
      box.hidden = false;
      hint.hidden = false;
      hint.textContent = "To install on iPhone or iPad: open this page in Safari, tap the Share button, then Add to Home Screen.";
    }
  }
  window.addEventListener("appinstalled", () => { if (box) box.hidden = true; });

  const secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if (!("serviceWorker" in navigator) || !secure) return;
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController && !reloading && updateAsked) { reloading = true; location.reload(); }
  });
  let updateAsked = false;
  function offerUpdate(worker: ServiceWorker) {
    if (el("updateToast")) return;
    const t = document.createElement("div");
    t.id = "updateToast"; t.className = "update-toast"; t.setAttribute("role", "status");
    const msg = document.createElement("span");
    msg.textContent = "A new version of Hexanvil is ready. Reloading clears anything you have typed.";
    const b = document.createElement("button");
    b.type = "button"; b.className = "act-btn"; b.textContent = "Reload";
    b.addEventListener("click", () => { updateAsked = true; worker.postMessage("skip-waiting"); });
    const later = document.createElement("button");
    later.type = "button"; later.className = "copy-btn"; later.textContent = "Later";
    later.addEventListener("click", () => t.remove());
    t.append(msg, b, later);
    document.body.appendChild(t);
  }
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener("statechange", () => {
        if (w.state === "installed" && navigator.serviceWorker.controller) offerUpdate(w);
      });
    });
    return navigator.serviceWorker.ready;
  }).then(() => {
    if (status) { status.hidden = false; status.textContent = "Saved on this device: Hexanvil now works offline."; }
  }).catch(() => { /* offline use is optional; the page still works online */ });
}
