# OmniForge Toolkit

A multi-tool utility that runs entirely in your browser: convert, calculate, conceal.

OmniForge began as a personal in-app toolkit. This repository is its public,
client-side edition, published under a distinct name because "OmniForge" alone
is already used by several unrelated projects. (The in-app title stays
"OmniForge"; only the repo name differs.) This edition contains the
browser-based tools only — there is no server component, and every
calculation happens locally on your machine.

## What's inside

- **Unit converter** — 17 categories: length, mass, volume, temperature
  (with below-absolute-zero flagging), area, speed (Mach labelled at ISA sea
  level, 15 °C), time, pressure, energy, power, data (SI and IEC units
  labelled), fuel economy (reciprocal US/imperial mpg ↔ L/100 km), angle,
  force, torque, frequency, and density. Conversion factors verified against
  NIST/BIPM references.
- **Subnet calculators** — full IPv4 (CIDR/mask sync, /31 RFC 3021 and /32
  host-route handling, split tables) and IPv6 (complete address math, type
  classification, ip6.arpa reverse names, split tables).
- **Crypto & steganography demos** (run locally in your browser):
  - AES-256-GCM encryption with PBKDF2 key derivation (210,000 iterations,
    SHA-256), output as a self-contained base64 blob.
  - ML-KEM-768 (FIPS 203) post-quantum key encapsulation, hybrid sealing.
  - TC-9 — a small experimental playground cipher, included for learning.
  - LSB image steganography, PNG output only, with live capacity readout.

## Running it

You need [Bun](https://bun.sh) (1.x) to build; the output is plain static
files that any web server — or a local file server — can host.

```sh
bun install
bun run build        # bundles the app into client/dist/
```

Then serve `client/dist/` with any static file server, for example:

```sh
bunx serve client/dist
```

One honest caveat: the tools themselves make no network calls (the ML-KEM
library is bundled locally for exactly that reason), but the stylesheet
loads the page's fonts from Google Fonts. If you want the page fully
offline, remove the `@import` at the top of `client/src/theme.css` and the
page will fall back to system fonts.

## Status

Early release. The calculation core has been adversarially tested (an
independent QA pass on 2026-12-24 found no breaks and no mislabelled factors).
A browser QA pass on 2026-12-29 corrected the miles-per-gallon factors in
the fuel economy category, made the steganography tool refuse covers with
transparent pixels (which browsers cannot carry hidden bits in), and checked
JPG cover handling and the phone-width layout of the Subnet and Crypto &
Steganography tabs.

## Security notes — read before trusting the crypto tab

- **TC-9 is a teaching/playground cipher. Do not protect real data with it.**
- The AES-256-GCM and ML-KEM-768 demos illustrate standard algorithms; they
  are not audited products and carry no security guarantee.
- Steganography hides data inside an image; it does not encrypt it. Combine
  with encryption first if the content matters.

## Licence

MIT — see [LICENSE](LICENSE). The bundled @noble/post-quantum library is
also MIT; see [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
