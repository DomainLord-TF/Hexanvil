# Third-party licences

## Bundled in this repository

### @noble/post-quantum (noble-post-quantum)

Bundled at `client/src/assets/mlkem.js` — the ML-KEM-768 (FIPS 203)
implementation the crypto demos use. It is bundled locally so the page makes
no network calls for crypto.

Attribution as embedded in the bundle:

    noble-post-quantum - MIT License (c) 2024 Paul Miller (paulmillr.com)

MIT License

Copyright (c) 2024 Paul Miller (paulmillr.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### @noble/hashes 2.5.1 and @noble/curves 2.5.2 (installed via npm, bundled into the built page)

Argon2id and the hash and HMAC tool's SHA-2, SHA-3, BLAKE2b, BLAKE3, SHA-1
and MD5 come from @noble/hashes. X-Wing (ML-KEM-768 + X25519) and ML-DSA-65
signatures come from @noble/post-quantum 0.8.2. Ed25519 signatures and X25519
come from @noble/curves. Bun bundles
them into `client/dist/` at build time. All three are MIT-licensed:

    noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com)
    noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com)
    noble-post-quantum - MIT License (c) 2024 Paul Miller (paulmillr.com)

The full licence text is the same MIT text shown above, with these copyright
lines, and ships inside each package.

## Installed via npm (not bundled)

Installed dependencies are fetched by `bun install` and are not part of this
repository; their licence texts ship inside each package.

| Package | Version | Licence |
|---|---|---|
| react | 19.2.5 | MIT |
| react-dom | 19.2.5 | MIT |
| @noble/hashes | 2.5.1 | MIT |
| @noble/post-quantum | 0.8.2 | MIT |
| @noble/curves | 2.5.2 | MIT |
| @types/react (dev) | 19.2.14 | MIT |
| @types/react-dom (dev) | 19.2.3 | MIT |
| typescript (dev) | 5.6.3 | Apache-2.0 |

The page also uses the Web Crypto API (`crypto.subtle`) for AES-256-GCM and
PBKDF2 — a platform API provided by the browser, with no licence burden.

## Test vectors

`tests/vectors/ml-dsa-65-acvp.json` holds a few ML-DSA-65 cases taken from
NIST's ACVP-Server repository (github.com/usnistgov/ACVP-Server). Those files
are a work of the US government and are not subject to copyright in the
United States.

## App icon

The Hexanvil icon (`client/public/icons/icon.svg` and the PNGs made from it by
`scripts/make-icons.mjs`) was drawn for this project and is covered by the
project's MIT licence.
