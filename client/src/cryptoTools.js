// Hexanvil crypto tools: hashing and HMAC, a password generator, Ed25519 and
// ML-DSA-65 signatures, and the payload packing used by file encryption.
// Pure functions over the open-source @noble libraries, so the page and the Node
// tests (tests/kat.mjs, tests/crypto-tools.mjs) run the same code.
import { sha256, sha384, sha512 } from "@noble/hashes/sha2.js";
import { sha3_256, sha3_512 } from "@noble/hashes/sha3.js";
import { blake2b } from "@noble/hashes/blake2.js";
import { blake3 } from "@noble/hashes/blake3.js";
import { sha1, md5 } from "@noble/hashes/legacy.js";
import { hmac } from "@noble/hashes/hmac.js";
import { ed25519 } from "@noble/curves/ed25519.js";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";

/* ---------- hashing ---------- */

export const HASHES = {
  "SHA-256": { fn: sha256, hmac: true },
  "SHA-384": { fn: sha384, hmac: true },
  "SHA-512": { fn: sha512, hmac: true },
  "SHA3-256": { fn: sha3_256, hmac: true },
  "SHA3-512": { fn: sha3_512, hmac: true },
  "BLAKE2b-512": { fn: blake2b, hmac: false },
  "BLAKE3-256": { fn: blake3, hmac: false },
  "SHA-1": { fn: sha1, hmac: false, legacy: true },
  "MD5": { fn: md5, hmac: false, legacy: true },
};

export const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export function fromHex(s) {
  const t = String(s).replace(/\s+/g, "").replace(/^0x/i, "");
  if (t.length % 2 || /[^0-9a-f]/i.test(t)) return null;
  const out = new Uint8Array(t.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(t.substr(i * 2, 2), 16);
  return out;
}
export function toB64(b) { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
export function fromB64(s) {
  const t = String(s).replace(/\s+/g, "");
  if (!t || /[^A-Za-z0-9+/=_-]/.test(t)) return null;
  try { const bin = atob(t.replace(/-/g, "+").replace(/_/g, "/")); const o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; } catch { return null; }
}

/** Hash bytes with one of HASHES. Large inputs are fed in chunks. */
export function digest(name, bytes) {
  const h = HASHES[name].fn.create();
  for (let i = 0; i < bytes.length; i += 1 << 20) h.update(bytes.subarray(i, i + (1 << 20)));
  return h.digest();
}

export const HMAC_HASHES = Object.keys(HASHES).filter((k) => HASHES[k].hmac);
export function hmacDigest(name, key, bytes) {
  if (!HASHES[name] || !HASHES[name].hmac) throw new Error("no HMAC for " + name);
  const h = hmac.create(HASHES[name].fn, key);
  for (let i = 0; i < bytes.length; i += 1 << 20) h.update(bytes.subarray(i, i + (1 << 20)));
  return h.digest();
}

/** Constant-time comparison of two hex or base64 digests, ignoring case and spaces. */
export function sameDigest(a, b) {
  const norm = (s) => {
    const t = String(s).trim();
    return fromHex(t) || fromB64(t);
  };
  const x = norm(a), y = norm(b);
  if (!x || !y || x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

/* ---------- password generator ---------- */

export const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!#$%&*+-=?@^_~.,:;()[]{}",
};
export const LOOKALIKE = "Il1O0o|";

/** Uniform integer in [0, n) by rejection sampling, from a byte source. */
export function randomBelow(n, randomBytes) {
  if (n < 1 || n > 65536) throw new Error("range");
  const limit = 65536 - (65536 % n);
  for (;;) {
    const b = randomBytes(2);
    const v = (b[0] << 8) | b[1];
    if (v < limit) return v % n;
  }
}

export function alphabetFor(opts) {
  const sets = [];
  for (const k of ["lower", "upper", "digits", "symbols"]) {
    if (!opts[k]) continue;
    let chars = SETS[k];
    if (opts.noLookalike) chars = [...chars].filter((c) => !LOOKALIKE.includes(c)).join("");
    sets.push(chars);
  }
  return sets;
}

/**
 * Generate a password of `length` characters, with at least one character
 * from every chosen set. Whole passwords that miss a set are thrown away and
 * drawn again, so every allowed password stays equally likely.
 */
export function generatePassword(opts, randomBytes) {
  const sets = alphabetFor(opts);
  if (!sets.length) throw new Error("Pick at least one kind of character.");
  const len = opts.length;
  if (!Number.isInteger(len) || len < 4 || len > 128) throw new Error("Length must be 4 to 128.");
  if (len < sets.length) throw new Error("Length is shorter than the number of character kinds.");
  const all = sets.join("");
  for (let tries = 0; tries < 10000; tries++) {
    let pw = "";
    for (let i = 0; i < len; i++) pw += all[randomBelow(all.length, randomBytes)];
    if (sets.every((s) => [...pw].some((c) => s.includes(c)))) return pw;
  }
  throw new Error("Could not build a password with these settings.");
}

/** Bits of entropy of a uniform password over the alphabet (upper bound when every set is required). */
export function passwordBits(opts) {
  const n = alphabetFor(opts).join("").length;
  return n ? Math.floor(opts.length * Math.log2(n)) : 0;
}

/* ---------- signatures ---------- */

export const SIG = {
  "ML-DSA-65": { lib: ml_dsa65, pk: 1952, sk: 4032, sig: 3309 },
  "Ed25519": { lib: ed25519, pk: 32, sk: 32, sig: 64 },
};
export function sigKeygen(alg, seed) {
  const s = SIG[alg];
  const k = s.lib.keygen(seed);
  return { publicKey: k.publicKey, secretKey: k.secretKey };
}
/** Which algorithm a raw key or signature belongs to, by its length. */
export function sigAlgFor(kind, len) {
  for (const [name, s] of Object.entries(SIG)) if (s[kind] === len) return name;
  return null;
}
export function sign(alg, msg, secretKey) {
  return SIG[alg].lib.sign(msg, secretKey);
}
/** Returns true or false; throws only on unusable input lengths. */
export function verify(alg, sig, msg, publicKey) {
  try { return SIG[alg].lib.verify(sig, msg, publicKey); } catch { return false; }
}

/* ---------- file encryption payload ---------- */
// The encrypted file is a standard Hexanvil password blob (type 04) written as
// raw bytes. Its plaintext is: name length (u16 BE) | file name (UTF-8) | file bytes.

export const MAX_FILE_BYTES = 200 * 1024 * 1024;
const TE = new TextEncoder(), TD = new TextDecoder("utf-8", { fatal: false });

export function cleanFileName(name) {
  let n = String(name || "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "_").trim();
  n = n.replace(/^\.+/, "");
  if (!n) n = "decrypted-file";
  while (TE.encode(n).length > 255) n = n.slice(0, -1);
  return n;
}

export function packFile(name, bytes) {
  const nb = TE.encode(cleanFileName(name));
  const out = new Uint8Array(2 + nb.length + bytes.length);
  out[0] = nb.length >> 8; out[1] = nb.length & 255;
  out.set(nb, 2); out.set(bytes, 2 + nb.length);
  return out;
}

export function unpackFile(pt) {
  if (pt.length < 2) throw new Error("short payload");
  const nl = (pt[0] << 8) | pt[1];
  if (nl > 255 || 2 + nl > pt.length) throw new Error("bad name length");
  return { name: cleanFileName(TD.decode(pt.subarray(2, 2 + nl))), bytes: pt.subarray(2 + nl) };
}

/* ---------- password strength (rough estimate) ---------- */
// A small, local estimate in the spirit of zxcvbn, so nothing is sent anywhere.
// It counts the characters an attacker could not easily predict (repeats,
// runs like "abcd" or "4321" and keyboard rows like "qwerty" count for less),
// multiplies by the size of the character set used, and treats a very common
// password or word at the start as nearly free to guess. It errs towards
// calling a password weaker, never stronger, than it looks.

const COMMON = new Set((
  "password passwd passw0rd p@ssw0rd pass letmein welcome admin administrator root login qwerty qwertyuiop asdf asdfgh asdfghjkl zxcvbn " +
  "iloveyou love lovely monkey dragon football baseball basketball soccer hockey sunshine princess master shadow superman batman " +
  "trustno1 hello hello123 freedom whatever michael jordan jennifer charlie thomas jessica ashley daniel matthew andrew joshua " +
  "summer winter spring autumn fall secret secure security changeme default guest test testing user abc abcd abc123 " +
  "starwars pokemon minecraft fortnite google facebook apple samsung microsoft computer internet hunter ranger killer " +
  "cookie cheese chocolate banana orange purple yellow silver golden diamond flower angel blessed jesus god heaven " +
  "hexanvil omniforge marine marines usmc army navy america freedom1 liberty eagle eagles tiger tigers bears lakers cowboys"
).split(" "));
const KEY_ROWS = ["`1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./", "1234567890", "abcdefghijklmnopqrstuvwxyz"];

function predictable(prev, cur) {
  if (prev === undefined) return false;
  if (prev === cur) return true;
  const a = prev.toLowerCase(), b = cur.toLowerCase();
  const d = b.charCodeAt(0) - a.charCodeAt(0);
  if ((d === 1 || d === -1) && /[a-z0-9]/.test(a) && /[a-z0-9]/.test(b)) return true;
  for (const row of KEY_ROWS) {
    const i = row.indexOf(a), j = row.indexOf(b);
    if (i >= 0 && j >= 0 && Math.abs(i - j) === 1) return true;
  }
  return false;
}

/** Returns { bits, level: "empty" | "weak" | "fair" | "strong" }. Weak is under 40 bits, fair under 60. */
export function passwordStrength(pw) {
  const s = String(pw || "");
  const chars = [...s];
  if (!chars.length) return { bits: 0, level: "empty" };
  let set = 0;
  if (/[a-z]/.test(s)) set += 26;
  if (/[A-Z]/.test(s)) set += 26;
  if (/[0-9]/.test(s)) set += 10;
  if (/[^A-Za-z0-9\s]/.test(s) && /[\x21-\x7e]/.test(s.replace(/[A-Za-z0-9]/g, ""))) set += 33;
  if (/\s/.test(s)) set += 1;
  if (/[^\x00-\x7f]/.test(s)) set += 100;
  const perChar = Math.log2(Math.max(set, 2));
  // A common password or word at the start, with only digits or symbols after it, counts as about 10 bits.
  const m = s.toLowerCase().match(/^([a-z@0]+?)([^a-z]*)$/);
  let bits;
  if (m && COMMON.has(m[1].replace(/@/g, "a").replace(/0/g, "o")) || m && COMMON.has(m[1])) {
    const tail = [...m[2]];
    let tailBits = 0;
    for (let i = 0; i < tail.length; i++) tailBits += predictable(tail[i - 1], tail[i]) ? 1 : (/[0-9]/.test(tail[i]) ? 3.3 : 5);
    bits = 10 + tailBits;
  } else {
    let eff = 0;
    for (let i = 0; i < chars.length; i++) eff += predictable(chars[i - 1], chars[i]) ? 0.25 : 1;
    bits = eff * perChar;
    if (/^(19|20)\d\d$/.test(s)) bits = Math.min(bits, 7);
  }
  bits = Math.max(0, Math.round(bits));
  return { bits, level: bits < 40 ? "weak" : bits < 60 ? "fair" : "strong" };
}
