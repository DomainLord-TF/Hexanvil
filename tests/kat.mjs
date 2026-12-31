// Known-answer tests for the primitives Hexanvil relies on.
// Run: node tests/kat.mjs   (exits non-zero on any failure)
//
// - AES-256-GCM: test cases 13-16 from McGrew & Viega, "The Galois/Counter Mode
//   of Operation (GCM)", the vectors NIST SP 800-38D was validated against.
// - PBKDF2-HMAC-SHA256: the vectors in RFC 7914, section 11.
// - HKDF-SHA256: RFC 5869, appendix A.1.
// - ML-KEM-768: the bundled client/src/assets/mlkem.js must agree byte for byte
//   with the reference @noble/post-quantum build for fixed seeds (keygen and
//   encapsulation are deterministic given the seed and message).
// - Argon2id: RFC 9106, section 5.3 (the @noble/hashes build the page bundles).
// - X-Wing (ML-KEM-768 + X25519): the first test vector of
//   draft-connolly-cfrg-xwing-kem-11, appendix C (the @noble/post-quantum build
//   the page bundles). Only the start and end of the long pk/ct values are
//   compared, plus the full 32-byte shared secret.
import { argon2id } from '@noble/hashes/argon2.js';
import { ml_kem768_x25519 as xwing } from '@noble/post-quantum/hybrid.js';
import { webcrypto as wc } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';

const hex = h => Uint8Array.from(Buffer.from(h.replace(/\s+/g, ''), 'hex'));
const toHex = u => Buffer.from(u).toString('hex');
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' [kat] ' + name + (ok || !detail ? '' : ' :: ' + detail)); };

/* AES-256-GCM */
const K0 = hex('0000000000000000000000000000000000000000000000000000000000000000');
const K1 = hex('feffe9928665731c6d6a8f9467308308feffe9928665731c6d6a8f9467308308');
const P1 = hex('d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b391aafd255');
const gcm = [
  { n: 'case 13 (zero key, empty)', k: K0, iv: hex('000000000000000000000000'), p: new Uint8Array(0), a: new Uint8Array(0), c: '', t: '530f8afbc74536b9a963b4f1c4cb738b' },
  { n: 'case 14 (zero key, one block)', k: K0, iv: hex('000000000000000000000000'), p: hex('00000000000000000000000000000000'), a: new Uint8Array(0), c: 'cea7403d4d606b6e074ec5d3baf39d18', t: 'd0d1c8a799996bf0265b98b5d48ab919' },
  { n: 'case 15 (64-byte message)', k: K1, iv: hex('cafebabefacedbaddecaf888'), p: P1, a: new Uint8Array(0),
    c: '522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662898015ad', t: 'b094dac5d93471bdec1a502270e3cc6c' },
  { n: 'case 16 (with additional data)', k: K1, iv: hex('cafebabefacedbaddecaf888'), p: P1.subarray(0, 60), a: hex('feedfacedeadbeeffeedfacedeadbeefabaddad2'),
    c: '522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662', t: '76fc6ece0f4e1768cddf8853bb2d551b' },
];
for (const v of gcm) {
  const key = await wc.subtle.importKey('raw', v.k, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const out = new Uint8Array(await wc.subtle.encrypt({ name: 'AES-GCM', iv: v.iv, additionalData: v.a, tagLength: 128 }, key, v.p));
  check('AES-256-GCM ' + v.n, toHex(out) === v.c + v.t, toHex(out));
  const back = new Uint8Array(await wc.subtle.decrypt({ name: 'AES-GCM', iv: v.iv, additionalData: v.a }, key, out));
  check('AES-256-GCM ' + v.n + ' decrypts', toHex(back) === toHex(v.p));
}

/* PBKDF2-HMAC-SHA256, RFC 7914 section 11 */
const pbkdf2 = async (pw, salt, c, len) => {
  const base = await wc.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await wc.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: c, hash: 'SHA-256' }, base, len * 8));
};
check('PBKDF2-HMAC-SHA256 RFC 7914 (passwd/salt, c=1)', toHex(await pbkdf2('passwd', 'salt', 1, 64)) ===
  '55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783');
check('PBKDF2-HMAC-SHA256 RFC 7914 (Password/NaCl, c=80000)', toHex(await pbkdf2('Password', 'NaCl', 80000, 64)) ===
  '4ddcd8f60b98be21830cee5ef22701f9641a4418d04c0414aeff08876b34ab56a1d425a1225833549adb841b51c9b3176a272bdebba1d078478f62b397f33c8d');

/* HKDF-SHA256, RFC 5869 A.1 */
{
  const ikm = await wc.subtle.importKey('raw', hex('0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b'), 'HKDF', false, ['deriveBits']);
  const okm = new Uint8Array(await wc.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: hex('000102030405060708090a0b0c'), info: hex('f0f1f2f3f4f5f6f7f8f9') }, ikm, 42 * 8));
  check('HKDF-SHA256 RFC 5869 A.1', toHex(okm) === '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865');
}

/* ML-KEM-768: bundled build vs reference build, fixed seeds */
{
  const here = path.dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(path.join(here, '..', 'client', 'src', 'assets', 'mlkem.js'), 'utf8');
  const sandbox = { Uint8Array, Uint32Array, Uint16Array, Int32Array, Int16Array, DataView, ArrayBuffer, Error, TypeError, RangeError, Math, Number, Object, Array, Symbol, BigInt, crypto: wc, TextEncoder };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(src, sandbox);
  const B = sandbox.MLKEM768;
  check('bundled ML-KEM-768 loads', !!B && typeof B.keygen === 'function');
  for (let i = 0; i < 3; i++) {
    const seed = new Uint8Array(64).map((_, j) => (j * 7 + i * 31) & 255);
    const msg = new Uint8Array(32).map((_, j) => (j * 13 + i * 5 + 1) & 255);
    const ref = ml_kem768.keygen(seed), bun = B.keygen(seed);
    check(`ML-KEM-768 keygen seed #${i + 1}: bundled = reference`, toHex(ref.publicKey) === toHex(bun.publicKey) && toHex(ref.secretKey) === toHex(bun.secretKey));
    const er = ml_kem768.encapsulate(ref.publicKey, msg), eb = B.encapsulate(bun.publicKey, msg);
    check(`ML-KEM-768 encapsulate #${i + 1}: bundled = reference`, toHex(er.cipherText) === toHex(eb.cipherText) && toHex(er.sharedSecret) === toHex(eb.sharedSecret));
    check(`ML-KEM-768 decapsulate #${i + 1}`, toHex(B.decapsulate(er.cipherText, bun.secretKey)) === toHex(er.sharedSecret));
    const bad = Uint8Array.from(er.cipherText); bad[0] ^= 1;
    check(`ML-KEM-768 implicit rejection #${i + 1} (tampered ciphertext gives a different secret)`, toHex(B.decapsulate(bad, bun.secretKey)) !== toHex(er.sharedSecret));
  }
}

/* Argon2id, RFC 9106 section 5.3 */
{
  const tag = argon2id(new Uint8Array(32).fill(1), new Uint8Array(16).fill(2), { t: 3, m: 32, p: 4, key: new Uint8Array(8).fill(3), personalization: new Uint8Array(12).fill(4), dkLen: 32 });
  check('Argon2id RFC 9106 5.3', toHex(tag) === '0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659', toHex(tag));
}

/* X-Wing, draft-connolly-cfrg-xwing-kem-11 appendix C, first vector */
{
  const kp = xwing.keygen(hex('7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26'));
  const pk = toHex(kp.publicKey);
  check('X-Wing keygen: 32-byte secret key is the seed', toHex(kp.secretKey) === '7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26');
  check('X-Wing keygen: public key (1,216 bytes, start and end match)', kp.publicKey.length === 1216 &&
    pk.startsWith('e2236b35a8c24b39b10aa1323a96a919a2ced88400633a7b07131713fc14b2b5') && pk.endsWith('859edb06eff389b27dce59844570216223593d4ba32d9abac8cd049040ef6534'));
  const e = xwing.encapsulate(kp.publicKey, hex('3cb1eea988004b93103cfb0aeefd2a686e01fa4a58e8a3639ca8a1e3f9ae57e235b8cc873c23dc62b8d260169afa2f75ab916a58d974918835d25e6a435085b2'));
  const ct = toHex(e.cipherText);
  check('X-Wing encapsulate: ciphertext (1,120 bytes, start and end match)', e.cipherText.length === 1120 &&
    ct.startsWith('b83aa828d4d62b9a83ceffe1d3d3bb1ef31264643c070c5798927e41fb07914a') && ct.endsWith('e56f17576740ce2a32fc5145030145cfb97e63e0e41d354274a079d3e6fb2e15'));
  check('X-Wing encapsulate: shared secret', toHex(e.sharedSecret) === 'd2df0522128f09dd8e2c92b1e905c793d8f57a54c3da25861f10bf4ca613e384', toHex(e.sharedSecret));
  check('X-Wing decapsulate: shared secret', toHex(xwing.decapsulate(e.cipherText, kp.secretKey)) === 'd2df0522128f09dd8e2c92b1e905c793d8f57a54c3da25861f10bf4ca613e384');
}

console.log(`\nKAT TOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
if (fail) process.exit(1);
