# Security policy

## Reporting a problem

Please report security problems privately through GitHub's
**Report a vulnerability** button on this repository's **Security** tab,
not in a public issue. Include the steps to reproduce, the browser you used
and, if it is about the crypto tools, a sample blob or image if you can.

You should get a first reply within a week. Fixes are released on `main`,
which also updates the live demo.

## Scope

In scope: the AES-256-GCM, ML-KEM-768 and steganography tools in this page,
their file and blob formats ([docs/CRYPTO-FORMAT.md](docs/CRYPTO-FORMAT.md)),
and anything that makes the page send data off your device.

Out of scope: TC-9, which is a teaching cipher and is documented as breakable;
weaknesses that need a compromised browser, extension or device; and denial of
service from very large inputs pasted by the user.

## What this project does and does not promise

- The crypto tools use standard algorithms: AES-256-GCM and HKDF from the
  browser's own Web Crypto, Argon2id from the bundled @noble/hashes library,
  X-Wing (ML-KEM-768 + X25519), ML-KEM-768 (FIPS 203) and ML-DSA-65 (FIPS 204)
  from the bundled @noble/post-quantum library, Ed25519 from @noble/curves, and
  the hash tool's SHA-2, SHA-3, BLAKE2b and BLAKE3 from @noble/hashes. These
  are open-source libraries checked against official test vectors here.
  @noble/hashes (audited by Cure53 at version 1.0.0, January 2022, before
  Argon2 was added) and @noble/curves have had independent audits of earlier
  versions; @noble/post-quantum describes itself as auditable, not audited.
  This page's own code has not had an independent audit.
- Every push runs known-answer tests for AES-256-GCM, PBKDF2, HKDF, Argon2id,
  ML-KEM, X-Wing, the hashes, HMAC, Ed25519 and ML-DSA-65 (`tests/kat.mjs`),
  the crypto and network unit tests (`tests/crypto-tools.mjs`,
  `tests/net.mjs`) and the browser checks (`tests/browser-test.mjs`).
- The service worker that makes the app work offline caches only the page's
  own files, fonts included, and the page contacts no other site. A content
  security policy in the page stops it loading scripts from, or sending data
  to, any other site. The page never stores what you type, your keys or
  your files.
- A security self-review of the encryption tools, done on January 1, 2027,
  is published in [docs/security-review.md](docs/security-review.md), with each
  finding and whether it is fixed or planned. It is a self-review, not an
  independent audit.
- SHA-1 and MD5 are offered only to check old published checksums. They are
  broken for security use, and the page labels them as legacy.
- This page has **not** had an independent security audit. Treat it as a
  well-tested demo, not a certified product.
- JavaScript cannot reliably wipe secrets from memory, and anything you paste
  can be read by other code running in the same page, such as a malicious
  browser extension.
