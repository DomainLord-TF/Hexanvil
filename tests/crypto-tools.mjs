// Unit and property tests for client/src/cryptoTools.js, cross-checked
// against Node's own OpenSSL-based crypto where it has the same algorithm.
// Run: node tests/crypto-tools.mjs
import * as C from "../client/src/cryptoTools.js";
import nc from "node:crypto";

let pass = 0, fail = 0;
const rec = (name, ok, detail = "") => { ok ? pass++ : fail++; console.log((ok ? "PASS" : "FAIL") + " [crypto-tools] " + name + (detail && !ok ? " :: " + detail : "")); };

/* ---- hashes and HMAC against Node (OpenSSL) ---- */
const NODE = { "SHA-256": "sha256", "SHA-384": "sha384", "SHA-512": "sha512", "SHA3-256": "sha3-256", "SHA3-512": "sha3-512", "BLAKE2b-512": "blake2b512", "SHA-1": "sha1", "MD5": "md5" };
const sizes = [0, 1, 55, 56, 64, 127, 128, 1000, (1 << 20) - 1, 1 << 20, (1 << 20) + 1, 3 * (1 << 20) + 7];
let hOk = true, hDetail = "";
for (const n of sizes) {
  const data = nc.randomBytes(n);
  for (const [name, node] of Object.entries(NODE)) {
    const a = C.toHex(C.digest(name, new Uint8Array(data))), b = nc.createHash(node).update(data).digest("hex");
    if (a !== b) { hOk = false; hDetail = name + " at " + n + " bytes"; }
  }
}
rec("8 hashes match Node/OpenSSL at " + sizes.length + " sizes, across the 1 MiB chunk boundary", hOk, hDetail);

let mOk = true, mDetail = "";
const NODE_HMAC = { "SHA-256": "sha256", "SHA-384": "sha384", "SHA-512": "sha512", "SHA3-256": "sha3-256", "SHA3-512": "sha3-512" };
for (const keyLen of [0, 1, 32, 64, 65, 128, 200]) for (const n of [0, 3, 1 << 20, (1 << 20) + 5]) {
  const key = nc.randomBytes(keyLen), data = nc.randomBytes(n);
  for (const [name, node] of Object.entries(NODE_HMAC)) {
    const a = C.toHex(C.hmacDigest(name, new Uint8Array(key), new Uint8Array(data))), b = nc.createHmac(node, key).update(data).digest("hex");
    if (a !== b) { mOk = false; mDetail = name + " key " + keyLen + " data " + n; }
  }
}
rec("HMAC with 5 hashes matches Node/OpenSSL for keys shorter and longer than the block", mOk, mDetail);
rec("HMAC is not offered for BLAKE2b, BLAKE3, SHA-1 or MD5", C.HMAC_HASHES.join() === "SHA-256,SHA-384,SHA-512,SHA3-256,SHA3-512", C.HMAC_HASHES.join());

const d = C.digest("SHA-256", new TextEncoder().encode("abc"));
rec("sameDigest: hex, upper case and spaces", C.sameDigest(C.toHex(d), "BA7816BF 8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD"));
rec("sameDigest: hex against base64", C.sameDigest(C.toHex(d), C.toB64(d)));
rec("sameDigest: one changed digit fails", !C.sameDigest(C.toHex(d), C.toHex(d).replace(/^b/, "c")));
rec("sameDigest: different lengths fail", !C.sameDigest(C.toHex(d), C.toHex(d).slice(0, 62)));
rec("fromHex rejects odd length and non-hex", C.fromHex("abc") === null && C.fromHex("zz") === null && C.toHex(C.fromHex("0x0A ff")) === "0aff");

/* ---- password generator ---- */
let seed = 12345;
const det = (n) => { const o = new Uint8Array(n); for (let i = 0; i < n; i++) { seed = (seed * 1103515245 + 12345) >>> 0; o[i] = seed >>> 24; } return o; };
const all = { lower: true, upper: true, digits: true, symbols: true };
let gOk = true, gDetail = "";
for (let t = 0; t < 2000; t++) {
  const len = 4 + (t % 61);
  const opts = { ...all, length: len, noLookalike: t % 3 === 0 };
  const pw = C.generatePassword(opts, (n) => nc.randomBytes(n));
  const sets = C.alphabetFor(opts);
  if ([...pw].length !== len) { gOk = false; gDetail = "length"; }
  if (!sets.every((s) => [...pw].some((c) => s.includes(c)))) { gOk = false; gDetail = "missing a set: " + pw; }
  if (![...pw].every((c) => sets.join("").includes(c))) { gOk = false; gDetail = "char outside the alphabet: " + pw; }
  if (opts.noLookalike && /[Il1O0o|]/.test(pw)) { gOk = false; gDetail = "look-alike in " + pw; }
}
rec("2,000 passwords: right length, every chosen kind present, nothing outside the alphabet", gOk, gDetail);
const digitsOnly = C.generatePassword({ digits: true, length: 32 }, (n) => nc.randomBytes(n));
rec("digits-only password", /^\d{32}$/.test(digitsOnly), digitsOnly);
let threw = 0;
for (const o of [{ length: 20 }, { lower: true, length: 3 }, { lower: true, length: 129 }, { lower: true, upper: true, digits: true, symbols: true, length: 3 }]) { try { C.generatePassword(o, det); } catch { threw++; } }
rec("bad settings are refused with a message", threw === 4, threw + " of 4");
// randomBelow is unbiased: rejection keeps only values below the largest multiple of n.
let rejected = false, outOfRange = false;
const feed = [[0xff, 0xff], [0x00, 0x05]]; let fi = 0;
const v = C.randomBelow(10, () => { const r = feed[fi++]; if (fi === 1) rejected = true; return Uint8Array.from(r); });
rec("randomBelow throws away values above the last full multiple", v === 5 && rejected && fi === 2, "v=" + v + " fi=" + fi);
const counts = new Array(83).fill(0);
for (let i = 0; i < 83 * 2000; i++) { const x = C.randomBelow(83, (n) => nc.randomBytes(n)); if (x < 0 || x >= 83) outOfRange = true; counts[x]++; }
const exp = 2000, chi = counts.reduce((s, c) => s + (c - exp) ** 2 / exp, 0);
rec("randomBelow(83): 166,000 draws in range and even (chi-square " + chi.toFixed(1) + ", 82 degrees of freedom)", !outOfRange && chi < 140, "chi " + chi);
rec("entropy estimate: 20 chars of all 4 kinds is about 128 bits", C.passwordBits({ ...all, length: 20 }) === 128, String(C.passwordBits({ ...all, length: 20 })));

/* ---- signatures ---- */
rec("algorithm told apart by key and signature length", C.sigAlgFor("pk", 1952) === "ML-DSA-65" && C.sigAlgFor("pk", 32) === "Ed25519" && C.sigAlgFor("sk", 4032) === "ML-DSA-65" && C.sigAlgFor("sk", 32) === "Ed25519" && C.sigAlgFor("sig", 3309) === "ML-DSA-65" && C.sigAlgFor("sig", 64) === "Ed25519" && C.sigAlgFor("pk", 33) === null);
let eOk = true;
for (let i = 0; i < 20; i++) {
  const k = C.sigKeygen("Ed25519");
  const msg = nc.randomBytes(i * 37);
  const sig = C.sign("Ed25519", new Uint8Array(msg), k.secretKey);
  const spki = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(k.publicKey)]);
  const pub = nc.createPublicKey({ key: spki, format: "der", type: "spki" });
  if (!nc.verify(null, msg, pub, sig)) eOk = false;
  const pkcs8 = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(k.secretKey)]);
  const nodeSig = nc.sign(null, msg, nc.createPrivateKey({ key: pkcs8, format: "der", type: "pkcs8" }));
  if (!C.verify("Ed25519", new Uint8Array(nodeSig), new Uint8Array(msg), k.publicKey)) eOk = false;
  if (Buffer.compare(nodeSig, Buffer.from(sig)) !== 0) eOk = false; // Ed25519 is deterministic
}
rec("Ed25519: 20 random keys sign and verify both ways with Node/OpenSSL, identical signatures", eOk);
const mk = C.sigKeygen("ML-DSA-65"), mm = new TextEncoder().encode("release notes");
const ms = C.sign("ML-DSA-65", mm, mk.secretKey);
const bad = ms.slice(); bad[100] ^= 1;
rec("ML-DSA-65: sizes, valid signature, flipped bit and other key fail", mk.publicKey.length === 1952 && mk.secretKey.length === 4032 && ms.length === 3309 &&
  C.verify("ML-DSA-65", ms, mm, mk.publicKey) && !C.verify("ML-DSA-65", bad, mm, mk.publicKey) && !C.verify("ML-DSA-65", ms, mm, C.sigKeygen("ML-DSA-65").publicKey));
rec("verify returns false, not an exception, on a wrong-length key", C.verify("Ed25519", new Uint8Array(64), mm, new Uint8Array(31)) === false);

/* ---- file payload ---- */
const body = nc.randomBytes(5000);
let u = C.unpackFile(C.packFile("report Q4 — final.pdf", new Uint8Array(body)));
rec("file payload round trip keeps name and bytes", u.name === "report Q4 — final.pdf" && Buffer.compare(Buffer.from(u.bytes), body) === 0);
u = C.unpackFile(C.packFile("../../etc/passwd", new Uint8Array(1)));
rec("path separators and leading dots are removed from names", u.name === "_.._etc_passwd", u.name);
rec("control characters removed; empty name gets a default", C.cleanFileName("a\u0000b\u001fc") === "abc" && C.cleanFileName("") === "decrypted-file" && C.cleanFileName("...") === "decrypted-file");
rec("long names are cut to 255 bytes of UTF-8", new TextEncoder().encode(C.cleanFileName("é".repeat(300))).length <= 255);
rec("empty file round trip", C.unpackFile(C.packFile("empty.txt", new Uint8Array(0))).bytes.length === 0);
let refused = 0;
for (const pt of [new Uint8Array([0]), new Uint8Array([1, 0]), new Uint8Array([0, 5, 65])]) { try { C.unpackFile(pt); } catch { refused++; } }
rec("malformed payloads refused", refused === 3, refused + " of 3");


/* ---------- password strength estimate ---------- */
{
  const lv = (p) => C.passwordStrength(p).level;
  rec("strength: empty is empty", lv("") === "empty");
  rec("strength: common passwords and words with digits are weak", ["password", "Password1!", "summer2026", "qwertyuiop", "letmein123", "iloveyou"].every((p) => lv(p) === "weak"));
  rec("strength: repeats, runs and keyboard rows are weak", ["aaaaaaaaaaaaaaaa", "abcdefghijklmnop", "12345678901234567890", "asdfghjkl"].every((p) => lv(p) === "weak"));
  rec("strength: short passwords are weak", ["short", "x7#K", "2026"].every((p) => lv(p) === "weak"));
  rec("strength: long passphrases and random 16-character passwords are strong", ["correct horse battery", "a much longer passphrase here", "hJ8$kLmQ2wZx9rTb"].every((p) => lv(p) === "strong"));
  let gen = true;
  for (let i = 0; i < 50; i++) { const p = C.generatePassword({ length: 20, lower: true, upper: true, digits: true, symbols: true }, (n) => nc.randomBytes(n)); if (lv(p) !== "strong") { gen = false; break; } }
  rec("strength: 20-character generated passwords always rate strong", gen);
}

console.log("\nCRYPTO-TOOLS TOTAL " + (pass + fail) + "  PASS " + pass + "  FAIL " + fail);
process.exit(fail ? 1 : 0);
