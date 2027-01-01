# ⚒️ Hexanvil

<img src="client/public/icons/icon-192.png" alt="Hexanvil app icon" width="96" height="96">

**[Live demo](https://domainlord-tf.github.io/Hexanvil/)** · **[Install the app](#-install-on-your-phone-or-computer)** · **[Screenshots](#-screenshots)** · **[Quick start](#-quick-start)** · **[Security notes](#-security-notes)** · **[Licence](#-licence)**

[![Build, test and deploy](https://github.com/DomainLord-TF/Hexanvil/actions/workflows/pages.yml/badge.svg)](https://github.com/DomainLord-TF/Hexanvil/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-22d3ee.svg)](LICENSE)
![Client-side only](https://img.shields.io/badge/runs-100%25%20in%20your%20browser-7c3aed.svg)
![Built with Bun](https://img.shields.io/badge/built%20with-Bun-f9f1e1.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6.svg)

### Convert · Calculate · Conceal

*A unit converter, IPv4/IPv6 subnet calculators and crypto & steganography demos in one page, with every calculation done on your own machine.*

**▶ [Try it in your browser](https://domainlord-tf.github.io/Hexanvil/)** — no install, nothing uploaded.

[![Hexanvil unit converter](docs/screenshots/hero.png)](docs/screenshots/hero.png)

Hexanvil began as a personal in-app toolkit, first called OmniForge. This
repository is its public, client-side edition, renamed because "OmniForge" is
already used by many unrelated projects. There is no server component.

---

## 🧰 What's inside

- 📏 **Unit converter:** 17 categories: length, mass, volume, temperature
  (with below-absolute-zero flagging), area, speed (Mach labelled at ISA sea
  level, 15 °C), time, pressure, energy, power, data (SI and IEC units
  labelled), fuel economy (reciprocal US/imperial mpg ↔ L/100 km), angle,
  force, torque, frequency and density. Conversion factors checked against
  NIST/BIPM references.
- 🌐 **Subnet calculators:** full IPv4 (CIDR/mask sync, /31 RFC 3021 and /32
  host-route handling, split tables) and IPv6 (complete address math, type
  classification, ip6.arpa reverse names, split tables).
- 🗺️ **Network planning:** a VLSM planner that sizes and places subnets
  inside a base network (IPv4 or IPv6, optional RFC 3021 /31 links), a range
  merger that turns networks and address ranges into the fewest CIDR blocks,
  and an overlap checker that lists every pair of networks that share
  addresses.
- 🧮 **Pro calculators:** data transfer time, TCP throughput and
  bandwidth-delay product (with the Mathis loss estimate), optical link budget
  and dBm/mW, CVSS v3.1 base score, availability and SLA downtime, MTBF and
  redundancy, aviation wind components and density altitude, and Unix time.
- 🗂️ **Tabs, not clutter:** each toolkit has its own row of tabs, so only one
  tool shows at a time. Arrow keys move between tabs, and the last tab you
  used is remembered.
- 🌃 **Neon Grid look:** a dark cyberpunk style with neon cyan, magenta and
  yellow, angled panels and tabs, and a faint grid. The fonts ship with the
  page, so it looks the same offline and contacts no other site.
- 📲 **Installable app:** add it to the home screen on iPhone or Android, or
  install it on a computer; it then works fully offline.
- 🔐 **Crypto & steganography demos**, all run locally in your browser:
  - AES-256-GCM encryption with Argon2id key derivation (64 MiB, 3 passes),
    output as a self-contained base64 blob whose version header is bound into
    the integrity check.
  - X-Wing post-quantum sealing (ML-KEM-768 from FIPS 203 plus X25519), with an
    HKDF-derived AES-256-GCM key and optional password protection for the
    private key. Messages sealed to older ML-KEM-768 keys still open; new ones
    are sealed only to X-Wing keys.
  - File encryption with the same Argon2id + AES-256-GCM format, as a `.hxe`
    file with the original name sealed inside (files up to 200 MB).
  - Signing and verifying text or files with ML-DSA-65 (FIPS 204,
    post-quantum) or Ed25519 (RFC 8032), in standard raw key formats, with
    optional password locking for the private key.
  - Hashes (SHA-2, SHA-3, BLAKE2b, BLAKE3, plus SHA-1 and MD5 for old
    checksums) and HMAC for text or files, with a checksum comparison.
  - A password generator using the browser's cryptographic random generator,
    with even character picks and an entropy estimate.
  - TC-9, a small experimental playground cipher, included for learning.
  - LSB image steganography, PNG output only, with a live capacity readout.

---

## 📸 Screenshots

### Unit converter

| | | |
|:---:|:---:|:---:|
| [![Fuel economy](docs/screenshots/converter-fuel-economy.png)](docs/screenshots/converter-fuel-economy.png)<br>**Fuel economy**<br>Reciprocal units handled properly: 30 mpg (US) shown in L/100 km. | [![Below absolute zero](docs/screenshots/converter-absolute-zero.png)](docs/screenshots/converter-absolute-zero.png)<br>**Temperature guard**<br>Values below 0 K are flagged instead of silently converted. | [![Every unit](docs/screenshots/converter-every-unit.png)](docs/screenshots/converter-every-unit.png)<br>**Every unit at once**<br>One value shown in every unit of the category; click a row to pick it. |

### Subnet calculators

| | | |
|:---:|:---:|:---:|
| [![IPv4 calculator](docs/screenshots/subnet-ipv4.png)](docs/screenshots/subnet-ipv4.png)<br>**IPv4 calculator**<br>Network, broadcast, masks, host range, class, address type and a binary view. | [![IPv4 split](docs/screenshots/subnet-ipv4-split.png)](docs/screenshots/subnet-ipv4-split.png)<br>**Subnet splitting**<br>Split by count or by new prefix, with a row per subnet. | [![IPv6 calculator](docs/screenshots/subnet-ipv6.png)](docs/screenshots/subnet-ipv6.png)<br>**IPv6 calculator**<br>RFC 5952 compression, expanded form, type, /64 count and ip6.arpa name. |

### Network planning

| | | |
|:---:|:---:|:---:|
| [![VLSM planner](docs/screenshots/network-vlsm.png)](docs/screenshots/network-vlsm.png)<br>**VLSM planner**<br>Name each subnet and its host count; largest blocks go first, with free space listed. | [![Merge ranges](docs/screenshots/network-merge.png)](docs/screenshots/network-merge.png)<br>**Merge into CIDR blocks**<br>Networks and ranges, IPv4 and IPv6 mixed, summarised into the fewest blocks. | [![Overlap checker](docs/screenshots/network-overlap.png)](docs/screenshots/network-overlap.png)<br>**Overlap checker**<br>Every pair that shares addresses, which contains which, and how many are shared. |

### Pro calculators

| | | |
|:---:|:---:|:---:|
| [![TCP throughput](docs/screenshots/pro-tcp.png)](docs/screenshots/pro-tcp.png)<br>**TCP throughput**<br>Bandwidth-delay product, window limit and the loss-limited estimate for one flow. | [![Optical link budget](docs/screenshots/pro-optical.png)](docs/screenshots/pro-optical.png)<br>**Optical link budget**<br>Fiber, connector and splice loss against receiver sensitivity, with the longest run that still works. | [![CVSS](docs/screenshots/pro-cvss.png)](docs/screenshots/pro-cvss.png)<br>**CVSS v3.1**<br>Pick the base metrics or paste a vector; score, severity and subscores. |
| [![Uptime](docs/screenshots/pro-uptime.png)](docs/screenshots/pro-uptime.png)<br>**Availability and downtime**<br>What 99.9% or five nines allows per year, month, week and day. | [![Wind components](docs/screenshots/pro-wind.png)](docs/screenshots/pro-wind.png)<br>**Wind components**<br>Headwind and crosswind for a runway, including gusts. | [![Unix time](docs/screenshots/pro-time.png)](docs/screenshots/pro-time.png)<br>**Unix time**<br>Timestamps to dates and back, with the 2038 limit flagged. |

### Crypto & steganography

| | | |
|:---:|:---:|:---:|
| [![AES-256-GCM](docs/screenshots/crypto-aes.png)](docs/screenshots/crypto-aes.png)<br>**Password encryption**<br>AES-256-GCM with an Argon2id-derived key, as one base64 blob. | [![X-Wing](docs/screenshots/crypto-mlkem.png)](docs/screenshots/crypto-mlkem.png)<br>**Post-quantum sealing**<br>X-Wing (ML-KEM-768 + X25519) keypair, then a message sealed to the public key. | [![TC-9](docs/screenshots/crypto-tc9.png)](docs/screenshots/crypto-tc9.png)<br>**TC-9 playground**<br>A teaching cipher to experiment with. Not for real data. |
| [![File encryption](docs/screenshots/crypto-file.png)](docs/screenshots/crypto-file.png)<br>**File encryption**<br>Any file up to 200 MB into a password-protected .hxe file, name hidden inside. | [![Signatures](docs/screenshots/crypto-sign.png)](docs/screenshots/crypto-sign.png)<br>**Sign and verify**<br>ML-DSA-65 or Ed25519 signatures for a message or a file; private keys can be password-locked. | [![Hash and HMAC](docs/screenshots/crypto-hash.png)](docs/screenshots/crypto-hash.png)<br>**Hash and HMAC**<br>Nine hashes at once, HMAC with a key, and a checksum match check. |
| [![Password generator](docs/screenshots/crypto-password.png)](docs/screenshots/crypto-password.png)<br>**Password generator**<br>Crypto-grade random passwords with an entropy estimate. | [![Steganography](docs/screenshots/steganography.png)](docs/screenshots/steganography.png)<br>**Steganography**<br>Hide text in a PNG or JPG cover, optionally encrypted first; download the PNG. | |

### On a phone

| | | |
|:---:|:---:|:---:|
| [![Phone converter](docs/screenshots/phone-converter.png)](docs/screenshots/phone-converter.png)<br>**Converter** | [![Phone subnet](docs/screenshots/phone-subnet.png)](docs/screenshots/phone-subnet.png)<br>**Subnet** | [![Phone crypto](docs/screenshots/phone-crypto.png)](docs/screenshots/phone-crypto.png)<br>**Crypto** |

---

## 🚀 Quick start

You need [Bun](https://bun.sh) (1.x) to build; the output is plain static
files that any web server, or a local file server, can host.

```sh
bun install
bun run build        # bundles the app into client/dist/
```

Then serve `client/dist/` with any static file server, for example:

```sh
bunx serve client/dist
```

### Run the checks

The same checks that run on every push can be run locally: 69 known-answer
tests for the crypto, 30 crypto tool tests (hashes cross-checked against OpenSSL, the password
generator and strength estimate, signatures and file payloads), 52
unit and property tests for the network planning tools, 49 calculator tests
(including all 2,592 CVSS base vectors), and 382 browser checks covering every
tab, phone layout, the page security policy, the look and its bundled fonts, the installable app and
offline use, and network use:

```sh
bun run build
bun run serve &                          # serves client/dist/ on port 8765
bunx playwright-core install chromium    # first time only
bun run test
```

Screenshots and a `results.json` land in `test-results/`.

> **No outside requests:** the page contacts no other site. The crypto code
> and the fonts (Orbitron, Rajdhani and Share Tech Mono, under the SIL Open
> Font License, see `client/src/assets/fonts/LICENSES.md`) are bundled into the
> build, and a browser check fails if any other host is contacted.

---

## 🌍 Live demo

Every push to `main` is built, checked in a real browser, and, if all checks
pass, published to GitHub Pages at
<https://domainlord-tf.github.io/Hexanvil/>. The demo is the same static
page as the build: everything still runs in your browser.

---

## 📲 Install on your phone or computer

Hexanvil is an installable web app. Once installed it opens in its own
window, has its own icon, and works with no internet connection: every file
of the page is saved on your device the first time you open it. Nothing goes
through an app store.

- **iPhone or iPad:** open the [live demo](https://domainlord-tf.github.io/Hexanvil/)
  in Safari, tap the **Share** button, then **Add to Home Screen**.
- **Android:** open the live demo in Chrome, then tap **Install Hexanvil** on
  the page, or **⋮ → Add to Home screen**.
- **Windows, macOS, Linux, ChromeOS:** open the live demo in Chrome or Edge
  and click **Install Hexanvil** on the page, or the install icon in the
  address bar.

When a new version is published, the app shows a small "A new version is
ready" note with a Reload button, so a reload never surprises you while you
are typing. The page footer says when it is saved for offline use.

---

## 🧪 Status

Early release. The calculation core has been adversarially tested (an
independent QA pass on 2026-12-24 found no breaks and no mislabelled factors).
A browser QA pass on 2026-12-29 corrected the miles-per-gallon factors in
the fuel economy category, made the steganography tool refuse covers with
transparent pixels (which browsers cannot carry hidden bits in), and checked
JPG cover handling and the phone-width layout of the Subnet and Crypto &
Steganography tabs.

---

## ⚠️ Security notes

> **Read before trusting the crypto tab.**

- **TC-9 is a teaching/playground cipher. Do not protect real data with it.**
- The AES-256-GCM, Argon2id, ML-KEM-768, X-Wing, ML-DSA-65, Ed25519, hash and
  HMAC tools use standard algorithms, and every change runs known-answer tests
  against published vectors, including NIST's ACVP vectors for ML-KEM-768
  and ML-DSA-65 (`tests/kat.mjs`).
  They have not had an independent audit and carry no security guarantee.
- A security self-review from January 1, 2027, with each finding and its
  status, is in [docs/security-review.md](docs/security-review.md). It is a
  self-review, not an independent audit.
- The blob formats are documented in [docs/CRYPTO-FORMAT.md](docs/CRYPTO-FORMAT.md).
  Blobs from older versions (PBKDF2, with or without a header) still open.
- Found a security problem? See [SECURITY.md](SECURITY.md).
- Steganography hides data inside an image; it does not encrypt it. Combine
  it with encryption first if the content matters.

---

## 📄 Licence

MIT. See [LICENSE](LICENSE). The bundled @noble/post-quantum library is
also MIT; see [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
