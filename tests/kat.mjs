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
// - Hashes, through the page's own client/src/cryptoTools.js: the "abc" examples
//   of FIPS 180-4 (SHA-256/384/512, SHA-1) and FIPS 202 (SHA3-256/512), RFC 7693
//   appendix A (BLAKE2b-512), RFC 1321 (MD5) and the official BLAKE3 test
//   vectors (BLAKE3-team/BLAKE3 test_vectors.json, input byte i = i mod 251).
// - HMAC-SHA-256/384/512: RFC 4231 test cases 1 and 2.
// - Ed25519: RFC 8032 section 7.1, test 1 (empty message) and test 2.
// - ML-DSA-65 (FIPS 204): NIST ACVP-Server keyGen, deterministic sigGen and
//   sigVer vectors, kept in tests/vectors/ml-dsa-65-acvp.json.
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

/* Hashes, HMAC and signatures, through the page's own wrapper */
{
  const CT = await import('../client/src/cryptoTools.js');
  const abc = new TextEncoder().encode('abc');
  const want = {
    'SHA-256': 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    'SHA-384': 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
    'SHA-512': 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    'SHA3-256': '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532',
    'SHA3-512': 'b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0',
    'BLAKE2b-512': 'ba80a53f981c4d0d6a2797b69f12f6e94c212f14685ac4b74b12bb6fdbffa2d17d87c5392aab792dc252d5de4533cc9518d38aa8dbf1925ab92386edd4009923',
    'SHA-1': 'a9993e364706816aba3e25717850c26c9cd0d89d',
    'MD5': '900150983cd24fb0d6963f7d28e17f72',
  };
  for (const [n, h] of Object.entries(want)) check(n + ' of "abc"', CT.toHex(CT.digest(n, abc)) === h, CT.toHex(CT.digest(n, abc)));
  const b3 = [[0, 'af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262'], [1, '2d3adedff11b61f14c886e35afa036736dcd87a74d27b5c1510225d0f592e213'],
    [1023, '10108970eeda3eb932baac1428c7a2163b0e924c9a9e25b35bba72b28f70bd11'], [1024, '42214739f095a406f3fc83deb889744ac00df831c10daa55189b5d121c855af7'],
    [1025, 'd00278ae47eb27b34faecf67b4fe263f82d5412916c1ffd97c8cb7fb814b8444'], [8192, 'aae792484c8efe4f19e2ca7d371d8c467ffb10748d8a5a1ae579948f718a2a63']];
  for (const [len, h] of b3) { const inp = Uint8Array.from({ length: len }, (_, i) => i % 251); check('BLAKE3-256 official vector, ' + len + ' bytes', CT.toHex(CT.digest('BLAKE3-256', inp)) === h); }
  const tc1 = { key: hex('0b'.repeat(20)), data: new TextEncoder().encode('Hi There'),
    'SHA-256': 'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    'SHA-384': 'afd03944d84895626b0825f4ab46907f15f9dadbe4101ec682aa034c7cebc59cfaea9ea9076ede7f4af152e8b2fa9cb6',
    'SHA-512': '87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854' };
  const tc2 = { key: new TextEncoder().encode('Jefe'), data: new TextEncoder().encode('what do ya want for nothing?'),
    'SHA-256': '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    'SHA-384': 'af45d2e376484031617f78d2b58a6b1b9c7ef464f5a01b47e42ec3736322445e8e2240ca5e69e2c78b3239ecfab21649',
    'SHA-512': '164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737' };
  for (const [i, tc] of [[1, tc1], [2, tc2]]) for (const n of ['SHA-256', 'SHA-384', 'SHA-512']) {
    const got = CT.toHex(CT.hmacDigest(n, tc.key, tc.data));
    check('HMAC-' + n + ' RFC 4231 test case ' + i, got === tc[n], got);
  }
  const ed = [
    { n: 'test 1 (empty message)', sk: '9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60', pk: 'd75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a', m: '',
      sig: 'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b' },
    { n: 'test 2 (one byte)', sk: '4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb', pk: '3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c', m: '72',
      sig: '92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00' },
  ];
  for (const t of ed) {
    const k = CT.sigKeygen('Ed25519', hex(t.sk));
    const sig = CT.sign('Ed25519', hex(t.m), k.secretKey);
    check('Ed25519 RFC 8032 ' + t.n + ': public key', toHex(k.publicKey) === t.pk, toHex(k.publicKey));
    check('Ed25519 RFC 8032 ' + t.n + ': signature', toHex(sig) === t.sig, toHex(sig));
    check('Ed25519 RFC 8032 ' + t.n + ': verifies, and fails on a changed message', CT.verify('Ed25519', sig, hex(t.m), k.publicKey) && !CT.verify('Ed25519', sig, hex(t.m + '00'), k.publicKey));
  }
  const V = JSON.parse(readFileSync(new URL('./vectors/ml-dsa-65-acvp.json', import.meta.url)));
  const sha = async (u) => toHex(new Uint8Array(await wc.subtle.digest('SHA-256', u)));
  const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js');
  for (const t of V.keyGen) {
    const k = CT.sigKeygen('ML-DSA-65', hex(t.seed));
    check('ML-DSA-65 ACVP keyGen tcId ' + t.tcId, (await sha(k.publicKey)) === t.pkSha256 && (await sha(k.secretKey)) === t.skSha256 && k.publicKey.length === 1952 && k.secretKey.length === 4032);
  }
  for (const t of V.sigGen) {
    const sig = ml_dsa65.sign(hex(t.message), hex(t.sk), { context: hex(t.context), extraEntropy: false });
    check('ML-DSA-65 ACVP sigGen tcId ' + t.tcId + ' (deterministic, ' + t.message.length / 2 + '-byte message)', (await sha(sig)) === t.sigSha256 && sig.length === 3309);
  }
  for (const t of V.sigVer) {
    const ok = ml_dsa65.verify(hex(t.signature), hex(t.message), hex(t.pk), { context: hex(t.context) });
    check('ML-DSA-65 ACVP sigVer tcId ' + t.tcId + ' (' + (t.testPassed ? 'valid' : t.reason) + ')', ok === t.testPassed);
  }
  // The page signs with an empty context, through the wrapper.
  const k = CT.sigKeygen('ML-DSA-65', hex(V.keyGen[0].seed));
  const m = new TextEncoder().encode('hexanvil');
  const s1 = CT.sign('ML-DSA-65', m, k.secretKey), s2 = CT.sign('ML-DSA-65', m, k.secretKey);
  check('ML-DSA-65 page signing is hedged (randomised) and both signatures verify', toHex(s1) !== toHex(s2) && CT.verify('ML-DSA-65', s1, m, k.publicKey) && CT.verify('ML-DSA-65', s2, m, k.publicKey) && !CT.verify('ML-DSA-65', s1, new TextEncoder().encode('hexanviL'), k.publicKey));
}

console.log(`\nKAT TOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
if (fail) process.exit(1);
