// Wires the file encryption, signature, hash/HMAC and password generator
// panels (markup in pageHtml.ts) to cryptoTools.js and, for file encryption,
// to the password blob functions that legacy.js shares as HEXANVIL_PW.
import {
  HASHES, HMAC_HASHES, digest, hmacDigest, sameDigest, toHex, fromHex, toB64, fromB64,
  generatePassword, passwordBits, SIG, sigKeygen, sigAlgFor, sign, verify,
  packFile, unpackFile, MAX_FILE_BYTES,
} from "./cryptoTools.js";

const $ = (id) => document.getElementById(id);
const TE = new TextEncoder();
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
const num = (n) => n.toLocaleString("en-US");
const TYPE_FILE = 0x04;
const TYPE_SIGN_KEY = 0x05; // password-locked ML-DSA-65 or Ed25519 private key

function show(el, msg) { el.textContent = msg; el.hidden = !msg; }
function sizeLabel(n) {
  if (n < 1024) return num(n) + " bytes";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  return (n / 1024 / 1024).toFixed(1) + " MB";
}
function copyFrom(btn, getText) {
  const label = btn.textContent;
  btn.addEventListener("click", () => {
    const t = getText();
    if (!t || !navigator.clipboard) return;
    navigator.clipboard.writeText(t).then(() => { btn.textContent = "Copied"; setTimeout(() => { btn.textContent = label; }, 1400); }, () => {});
  });
}
function readFile(file) {
  if (file.size > MAX_FILE_BYTES) return Promise.reject(new Error("too big"));
  return file.arrayBuffer().then((b) => new Uint8Array(b));
}
const urls = new Map();
function downloadLink(box, bytes, name, label) {
  if (urls.has(box)) URL.revokeObjectURL(urls.get(box));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  urls.set(box, url);
  box.innerHTML = "";
  const a = document.createElement("a");
  a.className = "dl-link"; a.href = url; a.download = name; a.textContent = label;
  box.appendChild(a);
}
/** A file input that can be switched back to the text box. */
function fileChooser(input, note, onChange) {
  input.addEventListener("change", () => {
    const f = input.files && input.files[0];
    note.innerHTML = "";
    if (!f) { note.hidden = true; onChange(); return; }
    note.hidden = false;
    note.appendChild(document.createTextNode("Using the file " + f.name + " (" + sizeLabel(f.size) + ") instead of the text. "));
    const b = document.createElement("button");
    b.type = "button"; b.className = "copy-btn"; b.textContent = "Use the text instead";
    b.addEventListener("click", () => { input.value = ""; note.hidden = true; note.innerHTML = ""; onChange(); });
    note.appendChild(b);
    onChange();
  });
  return () => (input.files && input.files[0]) || null;
}

/* ---------- file encryption ---------- */
function initFileCrypto() {
  const PW = globalThis.HEXANVIL_PW;
  const encIn = $("fileEncIn"), encPass = $("fileEncPass"), encBtn = $("fileEncBtn"), encErr = $("fileEncErr"), encOk = $("fileEncOk"), encRes = $("fileEncResult");
  const decIn = $("fileDecIn"), decPass = $("fileDecPass"), decBtn = $("fileDecBtn"), decErr = $("fileDecErr"), decOk = $("fileDecOk"), decRes = $("fileDecResult");
  encPass.addEventListener("input", () => show($("fileEncPassHint"), PW.weakNote(encPass.value)));
  encBtn.addEventListener("click", () => {
    show(encErr, ""); show(encOk, ""); encRes.innerHTML = "";
    const f = encIn.files && encIn.files[0];
    if (!f) { show(encErr, "Choose a file to encrypt first."); return; }
    if (f.size > MAX_FILE_BYTES) { show(encErr, "That file is " + sizeLabel(f.size) + ". Files up to 200 MB can be encrypted here."); return; }
    if (!encPass.value) { show(encErr, "Enter a password. You will need the same password to decrypt the file."); return; }
    if ($("fileEncPass2").value !== encPass.value) { show(encErr, "The two passwords do not match. Type the same password in both boxes, because a typo would make the file impossible to decrypt."); return; }
    const gate = PW.weakGate(encBtn, encPass.value, "Encrypt file");
    if (gate) { show(encErr, gate); return; }
    encBtn.disabled = true; show(encOk, "Encrypting…");
    readFile(f)
      .then((bytes) => PW.seal(encPass.value, packFile(f.name, bytes), TYPE_FILE))
      .then((blob) => {
        const outName = f.name.replace(/[\\/]/g, "_") + ".hxe";
        downloadLink(encRes, blob, outName, "Download " + outName);
        show(encOk, "Encrypted " + f.name + " (" + sizeLabel(f.size) + "). The .hxe file is " + sizeLabel(blob.length) + ".");
      })
      .catch(() => { show(encOk, ""); show(encErr, "The browser could not read or encrypt that file."); })
      .finally(() => { encBtn.disabled = false; });
  });
  decBtn.addEventListener("click", () => {
    show(decErr, ""); show(decOk, ""); decRes.innerHTML = "";
    const f = decIn.files && decIn.files[0];
    if (!f) { show(decErr, "Choose a .hxe file to decrypt first."); return; }
    if (f.size > MAX_FILE_BYTES + 1024) { show(decErr, "That file is too big to have been made here."); return; }
    if (!decPass.value) { show(decErr, "Enter the password the file was encrypted with."); return; }
    decBtn.disabled = true; show(decOk, "Decrypting…");
    readFile(f).then((bytes) => {
      if (!PW.isV2(bytes, TYPE_FILE)) throw Object.assign(new Error("format"), { kind: "format" });
      return PW.open(decPass.value, bytes, TYPE_FILE, false).catch(() => { throw Object.assign(new Error("pw"), { kind: "pw" }); });
    }).then((pt) => {
      const file = unpackFile(pt);
      downloadLink(decRes, file.bytes, file.name, "Download " + file.name);
      show(decOk, "Decrypted " + file.name + " (" + sizeLabel(file.bytes.length) + ").");
    }).catch((e) => {
      show(decOk, "");
      show(decErr, e.kind === "format" ? "This is not a file encrypted by Hexanvil. Encrypted files start with a Hexanvil header and usually end in .hxe."
        : e.kind === "pw" ? "Could not decrypt the file — wrong password, or the file was changed or damaged." : "The browser could not read that file.");
    }).finally(() => { decBtn.disabled = false; });
  });
}

/* ---------- signatures ---------- */
function initSignatures() {
  const alg = $("sigAlg"), pub = $("sigPub"), priv = $("sigPriv"), msg = $("sigMsg"), out = $("sigOut"), err = $("sigErr"), ok = $("sigOk");
  const getFile = fileChooser($("sigFile"), $("sigFileNote"), () => { show(ok, ""); show(err, ""); });
  const clear = () => { show(err, ""); show(ok, ""); ok.classList.remove("sig-bad"); };
  const lens = () => Object.entries(SIG).map(([n, s]) => n + " (" + num(s.pk) + " bytes)").join(" or ");
  function message() {
    const f = getFile();
    if (!f) return Promise.resolve({ bytes: TE.encode(msg.value), what: "message" });
    return readFile(f).then((b) => ({ bytes: b, what: "file " + f.name }));
  }
  const PW = globalThis.HEXANVIL_PW;
  const keyPass = $("sigKeyPass"), lockNote = $("sigLockNote");
  keyPass.addEventListener("input", () => show($("sigKeyPassHint"), PW.weakNote(keyPass.value)));
  /** The raw private key, unlocking it with the key password if it is locked. */
  function privateKey() {
    const raw = fromB64(priv.value);
    if (raw && PW.isV2(raw, TYPE_SIGN_KEY)) {
      if (!keyPass.value) return Promise.reject(new Error("This private key is locked. Enter its key password above to sign."));
      return PW.open(keyPass.value, raw, TYPE_SIGN_KEY, false).then((k) => {
        if (!sigAlgFor("sk", k.length)) throw new Error("This locked key does not hold an ML-DSA-65 or Ed25519 private key.");
        return k;
      }, () => { throw new Error("Could not unlock the private key — wrong key password, or the key was changed."); });
    }
    if (!raw || !sigAlgFor("sk", raw.length)) return Promise.reject(new Error("Paste a private key first: an ML-DSA-65 key is 4,032 bytes and an Ed25519 key is 32 bytes, in base64, or a key locked here with a password."));
    return Promise.resolve(raw);
  }
  $("sigLockBtn").addEventListener("click", () => {
    clear(); show(lockNote, "");
    const raw = fromB64(priv.value);
    if (raw && PW.isV2(raw, TYPE_SIGN_KEY)) { show(err, "This private key is already locked with a password."); return; }
    const a = raw && sigAlgFor("sk", raw.length);
    if (!a) { show(err, "Generate or paste an ML-DSA-65 or Ed25519 private key first."); return; }
    if (!keyPass.value) { show(err, "Enter a key password to lock the private key with."); return; }
    const gate = PW.weakGate($("sigLockBtn"), keyPass.value, "Protect private key");
    if (gate) { show(err, gate); return; }
    const btn = $("sigLockBtn"); btn.disabled = true;
    PW.seal(keyPass.value, raw, TYPE_SIGN_KEY).then((blob) => {
      priv.value = toB64(blob);
      show(lockNote, "The " + a + " private key is now locked with your key password (Argon2id + AES-256-GCM). Copy and store this locked version; signing asks for the password each time.");
    }).catch(() => show(err, "The browser could not lock the key.")).finally(() => { btn.disabled = false; });
  });
  $("sigGenBtn").addEventListener("click", () => {
    clear(); show(lockNote, "");
    const k = sigKeygen(alg.value);
    pub.value = toB64(k.publicKey); priv.value = toB64(k.secretKey); out.value = "";
    show(ok, "New " + alg.value + " keypair: a " + num(k.publicKey.length) + "-byte public key and a " + num(k.secretKey.length) + "-byte private key.");
    show(lockNote, "This private key is not locked yet. Enter a key password and press Protect private key with password to lock it before you copy or store it. Anything you copy stays in the clipboard until you copy something else.");
  });
  $("sigSignBtn").addEventListener("click", () => {
    clear();
    if (!getFile() && !msg.value) { show(err, "Type a message or choose a file to sign."); return; }
    const btn = $("sigSignBtn"); btn.disabled = true;
    privateKey().then((sk) => {
      const a = sigAlgFor("sk", sk.length);
      return message().then(({ bytes, what }) => {
        const s = sign(a, bytes, sk);
        sk.fill(0);
        out.value = toB64(s);
        show(ok, "Signed the " + what + " with " + a + ". The signature is " + num(s.length) + " bytes.");
      }, () => { throw new Error("That file is too big or could not be read. Files up to 200 MB can be signed here."); });
    }).catch((e) => show(err, e.message)).finally(() => { btn.disabled = false; });
  });
  $("sigVerifyBtn").addEventListener("click", () => {
    clear();
    const pk = fromB64(pub.value);
    const a = pk && sigAlgFor("pk", pk.length);
    if (!a) { show(err, "Paste the signer's public key first: " + lens() + ", in base64."); return; }
    const s = fromB64(out.value);
    if (!s) { show(err, "Paste the signature to check, in base64."); return; }
    if (s.length !== SIG[a].sig) { show(err, "This is a " + a + " public key, so the signature should be " + num(SIG[a].sig) + " bytes, but it is " + num(s.length) + "."); return; }
    message().then(({ bytes, what }) => {
      if (verify(a, s, bytes, pk)) show(ok, "Valid " + a + " signature. The " + what + " was signed with the private key that matches this public key, and has not changed since.");
      else { ok.classList.add("sig-bad"); show(ok, "Not valid. The " + what + ", the signature or the public key does not match — the content may have been changed."); }
    }).catch(() => show(err, "That file is too big or could not be read."));
  });
  copyFrom($("sigPubCopy"), () => pub.value);
  copyFrom($("sigPrivCopy"), () => priv.value);
  copyFrom($("sigCopy"), () => out.value);
}

/* ---------- hash and HMAC ---------- */
function initHash() {
  const text = $("hashText"), key = $("hmacKey"), keyHex = $("hmacKeyHex"), b64 = $("hashB64"), cmp = $("hashCompare");
  const err = $("hashErr"), sum = $("hashSummary"), body = $("hashBody"), th = $("hashValTh");
  let fileBytes = null, fileName = "", timer = 0, token = 0;
  const getFile = fileChooser($("hashFile"), $("hashFileNote"), () => {
    const f = getFile();
    fileBytes = null; fileName = "";
    if (!f) { render(); return; }
    const t = ++token;
    sum.textContent = "Reading " + f.name + "…";
    readFile(f).then((b) => { if (t !== token) return; fileBytes = b; fileName = f.name; render(); })
      .catch(() => { if (t === token) { show(err, "That file is too big or could not be read. Files up to 200 MB can be hashed here."); sum.textContent = ""; } });
  });
  function render() {
    show(err, ""); body.innerHTML = "";
    if (getFile() && !fileBytes) return;
    const data = fileBytes || TE.encode(text.value);
    let k = null;
    if (key.value) {
      k = keyHex.checked ? fromHex(key.value) : TE.encode(key.value);
      if (!k) { show(err, "That key is not valid hex. Use pairs of 0–9 and a–f, or untick “The key is hex”."); sum.textContent = ""; return; }
    }
    th.textContent = b64.checked ? "Base64" : "Hex";
    const names = k ? HMAC_HASHES : Object.keys(HASHES);
    let matched = "";
    for (const n of names) {
      const d = k ? hmacDigest(n, k, data) : digest(n, data);
      const v = b64.checked ? toB64(d) : toHex(d);
      const tr = document.createElement("tr");
      if (HASHES[n].legacy) tr.className = "legacy";
      if (cmp.value.trim() && sameDigest(cmp.value, v)) { tr.classList.add("match"); matched = (k ? "HMAC-" : "") + n; }
      [[(k ? "HMAC-" : "") + n, "Algorithm"], [v, b64.checked ? "Base64" : "Hex"]].forEach(([t, l]) => {
        const td = document.createElement("td"); td.setAttribute("data-label", l); td.textContent = t; tr.appendChild(td);
      });
      body.appendChild(tr);
    }
    const src = fileBytes ? "the file " + fileName + " (" + sizeLabel(data.length) + ")" : num(data.length) + (data.length === 1 ? " byte" : " bytes") + " of text";
    let line = (k ? "HMAC values of " : "Hashes of ") + src + ".";
    if (cmp.value.trim()) line += matched ? " The expected value matches " + matched + "." : " The expected value does not match any line.";
    sum.textContent = line;
    sum.className = "au-note" + (cmp.value.trim() ? (matched ? " ov-ok" : " ov-bad") : "");
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(render, 120); };
  [text, key, cmp].forEach((el) => el.addEventListener("input", later));
  [keyHex, b64].forEach((el) => el.addEventListener("change", render));
  render();
}

/* ---------- password generator ---------- */
function initPasswords() {
  const len = $("pwLen"), lenVal = $("pwLenVal"), out = $("pwOut"), err = $("pwErr"), bits = $("pwBits");
  const boxes = { lower: $("pwLower"), upper: $("pwUpper"), digits: $("pwDigits"), symbols: $("pwSymbols"), noLookalike: $("pwNoLook") };
  function opts() {
    const o = { length: Number(len.value) };
    for (const k in boxes) o[k] = boxes[k].checked;
    return o;
  }
  function make() {
    lenVal.textContent = len.value;
    show(err, "");
    const o = opts();
    try { out.value = generatePassword(o, randomBytes); }
    catch (e) { out.value = ""; bits.textContent = ""; show(err, e.message); return; }
    const b = passwordBits(o);
    const word = b >= 100 ? "far beyond any guessing attack" : b >= 80 ? "strong" : b >= 60 ? "fair, but longer is better" : "weak — make it longer or add more kinds of character";
    bits.textContent = "About " + b + " bits of randomness: " + word + ".";
  }
  len.addEventListener("input", make);
  Object.values(boxes).forEach((b) => b.addEventListener("change", make));
  $("pwGenBtn").addEventListener("click", make);
  copyFrom($("pwCopy"), () => out.value);
  make();
}

export function initCryptoTools() {
  if (!$("fileEncIn")) return;
  initFileCrypto();
  initSignatures();
  initHash();
  initPasswords();
}
