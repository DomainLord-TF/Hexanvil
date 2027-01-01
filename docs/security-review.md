# Hexanvil security self-review

**Date:** January 1, 2027
**Code reviewed:** commit `3f434d4` on `main`
**Fixes released:** commit `d367a0d`, January 1, 2027
**Reviewed by:** the project, with Claude (an AI assistant by Anthropic)

> **This is a self-review, not an independent audit.** It was done by the
> project itself, not by an outside security firm. No review can show that
> software is free of security problems: it can only find the problems the
> reviewer knew to look for. Hexanvil has **not** had an independent security
> audit, and nothing here is a guarantee. The end of this page describes what
> an independent audit would involve.

Everything below assumes your own device and browser are not compromised.
Malware, a malicious browser extension or someone with your unlocked device
can read what you type, whatever the encryption.

## Summary

The review found no way to read a message or file encrypted with a strong
password, or to forge a signature. The algorithms and settings match current
published guidance, and each one is checked against official test vectors on
every push.

It found **4 medium and 8 low findings**, and no high or critical ones.

- **Fixed:** 10 findings, in commit `d367a0d`.
- **Planned:** 2 findings (L3 and L6), for a future format version 3,
  because they change the file format.

## What was checked

- **Algorithms and settings:** Argon2id, PBKDF2 (old blobs only),
  AES-256-GCM, HKDF-SHA256, X-Wing (ML-KEM-768 + X25519), ML-KEM-768,
  ML-DSA-65, Ed25519, the hash and HMAC tools, and the password generator.
- **Formats:** the version 2 header, type bytes, `.hxe` files, locked keys
  (types 02 and 05), and how version 1 blobs are still read
  ([CRYPTO-FORMAT.md](CRYPTO-FORMAT.md)).
- **Keys and nonces:** where every salt, IV and key comes from, and whether
  any can repeat.
- **Randomness:** every random source in the code.
- **Error messages:** whether they could help an attacker guess passwords or
  keys.
- **Side channels:** timing, memory, and what the browser keeps.
- **Dependencies:** versions, pinning, known advisories, and each library's
  audit status.
- **Browser risks:** script injection, storage, the offline service worker,
  spellcheck, the clipboard and framing.
- **Build and deploy:** the GitHub Actions workflow that tests and deploys the
  live demo.

## What held up

- **No repeated keys or nonces.** Each password seal uses a fresh random
  16-byte salt and 12-byte IV, so each blob gets its own key. Each public-key
  seal uses a fresh shared secret.
- **Headers are protected.** The whole header is bound into the AES-GCM
  integrity check: version, type, key settings, salt and IV, plus the KEM
  ciphertext for sealed messages.
- **Types can't be mixed.** Text, files, locked keys and steganography
  payloads each have their own type byte.
- **Settings match guidance:**
  - Argon2id uses 64 MiB, 3 passes and 1 lane, in line with RFC 9106 and the
    OWASP Password Storage Cheat Sheet.
  - HKDF uses a separate label for each format.
  - X-Wing follows draft-connolly-cfrg-xwing-kem.
  - ML-DSA-65 follows FIPS 204, with randomised (hedged) signing.
- **Randomness:** all secrets come from `crypto.getRandomValues`, and
  `Math.random` is never used.
- **Unbiased password generator:** it uses rejection sampling.
- **Errors give nothing away.** A wrong password, a wrong key and a damaged
  blob get the same kind of message.
- **No data leaves the device.** No secrets are stored, and secret fields
  have spellcheck turned off.
- **Official test vectors:** from NIST (including ACVP), RFC 9106, RFC 5869,
  RFC 4231, RFC 8032 and the X-Wing draft.

## Findings

| # | Severity | Finding | Status |
|---|---|---|---|
| M1 | Medium | Two libraries were called "audited" when only one was, and at an older version | Fixed in `d367a0d` |
| M2 | Medium | No content security policy | Fixed in `d367a0d` |
| M3 | Medium | Very weak passwords were accepted with only a short hint | Fixed in `d367a0d` |
| M4 | Medium | The page didn't say that sealed messages don't show who sent them | Fixed in `d367a0d` |
| L1 | Low | The live build could be changed by later CI steps before upload, and the actions were pinned by tag | Fixed in `d367a0d` |
| L2 | Low | A crafted blob could ask for 256 MiB and 10 Argon2id passes and freeze the tab | Fixed in `d367a0d` |
| L3 | Low | AES-GCM doesn't commit to one key | Planned (format version 3) |
| L4 | Low | New messages could be sealed to old ML-KEM-only keys | Fixed in `d367a0d` |
| L5 | Low | A second, hand-bundled copy of ML-KEM shipped with the page | Fixed in `d367a0d` |
| L6 | Low | Passwords weren't Unicode-normalised | Planned (format version 3) |
| L7 | Low | Text, file and steganography encryption asked for the password only once | Fixed in `d367a0d` |
| L8 | Low | New private keys were shown unlocked, with no note about the clipboard | Fixed in `d367a0d` |

### M1. Library audit claims (fixed)

The page described the X-Wing, ML-KEM and Argon2id code as coming from
"audited" libraries. In fact:

- `@noble/post-quantum` describes itself as auditable, not audited.
- `@noble/hashes` was audited by Cure53 at version 1.0.0 in January 2022.
  Hexanvil uses 2.5.1, and the Argon2 code was added after that audit.

**Fix:** the page, the code comments and [SECURITY.md](../SECURITY.md) now
say which libraries were audited and at which versions.

### M2. Content security policy (fixed)

The page set no content security policy. GitHub Pages can't send security
headers, but a policy can go in a meta tag.

**Fix:** the page now has one. Scripts, styles, fonts and connections may come
only from the page itself, and plugins, `<base>` and form targets are blocked.
A browser check confirms that the policy is present and that using every tool
never breaks it.

### M3. Weak passwords (fixed)

For password encryption, file encryption, steganography and key locking, the
password is the whole of the security. Anyone who has an encrypted blob can
keep guessing offline.

**Fix:** a local strength estimate now shows a hint with a rough number of
bits. It is computed on the device, and no password is sent anywhere.
Encrypting with a weak password now takes a second press.

### M4. Sealed messages and the sender (fixed)

Post-quantum sealing works like a sealed envelope. Anyone with the public key
can seal a message to it, and the recipient can't tell who sealed it.

**Fix:** the panel now says so, and suggests signing the message too when the
sender matters.

### L1. Build isolation in CI (fixed)

The same CI job built the site, downloaded a browser for the tests and only
then uploaded the build for deployment. The actions were pinned by version
tag.

**Fix:**
- The live page is now packaged straight after the build, before any test
  downloads run. Deployment still waits for every check to pass.
- Each action is pinned to an exact commit.
- Bun is pinned to 1.4.5.

### L2. Argon2id limits when reading a blob (fixed)

A crafted blob could ask the page for up to 256 MiB of memory and 10 passes,
which could freeze a phone's browser tab.

**Fix:** the page now accepts at most 128 MiB, 4 passes and 4 lanes, which is
twice what it writes. A crafted blob over the limits is refused before any key
derivation runs.

### L3. Key commitment (planned)

AES-GCM, like most fast encryption modes, doesn't commit to a single key. It
is possible to craft one blob that opens to two different messages under two
different passwords or keys. This can't be used to read anyone's data. It
matters only if a blob is sent to more than one person, or used as proof of
what was said.

**Plan:** add a short key-commitment tag, checked before decryption, in format
version 3. Blobs made today will still open.

### L4. Sealing to old ML-KEM-only keys (fixed)

The page still sealed new messages to older ML-KEM-768 public keys, which lack
X-Wing's X25519 backup.

**Fix:** new messages are sealed only to X-Wing keys. Messages sealed to older
keys still open.

### L5. Hand-bundled ML-KEM copy (fixed)

A prebuilt copy of ML-KEM shipped alongside the npm packages. The lockfile
didn't cover it.

**Fix:** the copy is removed. ML-KEM-768 now comes from the pinned npm
package, and it is checked against NIST's ACVP keyGen, encapsulation and
decapsulation vectors.

### L6. Password normalisation (planned)

A password with an accented letter can be stored as different bytes on
different devices, so the same-looking password might fail to decrypt. This
would mean lost data, not a leak.

**Plan:** in format version 3, normalise passwords (NFC) and record this in
the header, so older blobs open exactly as before.

### L7. Typing the password twice (fixed)

A typo in the password would make encrypted data unrecoverable.

**Fix:** text, file and steganography encryption now ask for the password
twice.

### L8. Unlocked new keys and the clipboard (fixed)

New private keys appeared unlocked. Copied keys stay in the clipboard, where
clipboard history and cross-device sync may keep them.

**Fix:** new private keys now show a note that they aren't locked yet and that
copied text stays in the clipboard.

## Noted, with no change needed

- **Timing:** pure JavaScript can't guarantee constant-time code, and
  `@noble/post-quantum` says its ML-DSA signing is not constant-time.
  Everything runs on your own device, with no server for an attacker to time,
  so this matters less here.
- **Memory:** JavaScript can't reliably wipe passwords from memory. The page
  zeroes raw key bytes where it can.
- **TC-9:** the playground cipher is breakable by design. The page says so,
  and nothing else uses it.
- **Steganography without a password:** the message is only hidden, not
  encrypted, and careful analysis can detect LSB hiding.
- **File size:** `.hxe` files hide the original file name but not the
  approximate size.
- **Ed25519:** verification uses the lenient ZIP-215 rules, which is the
  library default.
- **X-Wing:** X-Wing is still an IETF draft. The library version is pinned and
  tested against draft 11's vectors.
- **Web delivery:** like any web app, the live demo runs whatever code is
  published from this repository. Strong sign-in and branch protection on the
  repository are what protect that. The installed app shows a Reload prompt
  before it takes a new version.
- **Framing:** GitHub Pages can't stop other sites from showing the demo in a
  frame.

## What an independent audit would involve

To be described as audited, Hexanvil would need a paid review by an outside
firm that works on web cryptography. A typical engagement includes:

- **Scope document:** the code, formats and threats in scope. This page is a
  starting point.
- **Cryptographic design review:** the formats, key handling and choice of
  algorithms.
- **Code review:** the page code and how it uses the libraries.
- **Web application test:** script injection, the service worker, storage,
  and the build and deploy pipeline.
- **Written report:** each issue ranked, usually published.
- **Retest:** the firm checks the fixes.

Even after an independent audit, the honest claim would be "audited on this
date, at this version", not "guaranteed secure".

To report a security problem, see [SECURITY.md](../SECURITY.md).
