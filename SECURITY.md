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

- The crypto tools use standard algorithms: AES-256-GCM and PBKDF2-HMAC-SHA256
  from the browser's own Web Crypto, and ML-KEM-768 (FIPS 203) from the
  bundled @noble/post-quantum library.
- Every push runs known-answer tests for AES-256-GCM, PBKDF2, HKDF and ML-KEM
  (`tests/kat.mjs`) and the browser checks (`tests/browser-test.mjs`).
- This page has **not** had an independent security audit. Treat it as a
  well-tested demo, not a certified product.
- JavaScript cannot reliably wipe secrets from memory, and anything you paste
  can be read by other code running in the same page, such as a malicious
  browser extension.
