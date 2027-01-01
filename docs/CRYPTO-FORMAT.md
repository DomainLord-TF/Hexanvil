# Hexanvil crypto formats

All blobs are shown as base64. Integers are big-endian.

## Version 2 (current)

Every v2 blob starts with a 4-byte header prefix: `48 58` ("HX"), the version
`02`, and a type byte.

| Type | Meaning |
|---|---|
| `01` | Text encrypted with a password (Encrypt / decrypt panel) |
| `02` | ML-KEM-768 private key protected with a password |
| `03` | Steganography payload encrypted with a password |
| `04` | File encrypted with a password (written as raw bytes, `.hxe`) |
| `05` | ML-DSA-65 or Ed25519 signing private key protected with a password |
| `10` | Message sealed to an older ML-KEM-768 public key (read only) |
| `11` | Message sealed to an X-Wing (ML-KEM-768 + X25519) public key |

### Password blobs (types 01 to 05)

New blobs use Argon2id (`kdf` = `02`):

```
"HX" | 02 | type | 02 | memory in KiB (4 bytes) | passes (1) | lanes (1) | salt (16) | iv (12) | ciphertext + tag (16)
```

- New blobs use 65,536 KiB (64 MiB), 3 passes and 1 lane, Argon2 version
  0x13, with a 32-byte output used as the AES-256-GCM key. That is above the
  OWASP Password Storage Cheat Sheet minimum and matches the memory of RFC 9106's
  second recommended setting.
- On reading, memory must be 8,192 to 131,072 KiB (128 MiB), passes 1 to 4
  and lanes 1 to 4, twice what this page writes, so a crafted blob cannot
  freeze the tab by asking for far more.
- The whole 39-byte header is the GCM additional data.

Blobs from the previous version use PBKDF2-HMAC-SHA256 (`kdf` = `01`) and
still open:

```
"HX" | 02 | type | 01 | iterations (4 bytes) | salt (16) | iv (12) | ciphertext + tag (16)
```

- 600,000 iterations when made; on reading, the count must be between
  100,000 and 10,000,000. The 37-byte header is the GCM additional data.

In both, changing any header byte, the salt or the IV makes decryption fail.

### Sealed messages, X-Wing (type 11, new keys)

```
"HX" | 02 | 11 | X-Wing ciphertext (1120) | iv (12) | ciphertext + tag (16)
```

- X-Wing is the ML-KEM-768 + X25519 hybrid of draft-connolly-cfrg-xwing-kem.
  Public keys are 1,216 bytes and private keys are the 32-byte seed.
- The AES-256-GCM key is HKDF-SHA256 of the X-Wing shared secret, with an
  empty salt and the info string `hexanvil/v2 X-Wing HKDF-SHA256 AES-256-GCM`.
- The additional data is the 4-byte header followed by the X-Wing ciphertext.

### Sealed messages, ML-KEM-768 (type 10, older keys)

```
"HX" | 02 | 10 | ML-KEM-768 ciphertext (1088) | iv (12) | ciphertext + tag (16)
```

- Made by earlier versions when sealing to an older 1,184-byte ML-KEM-768
  public key. These still open, but the page no longer seals new messages to
  ML-KEM-only keys, because X-Wing adds the X25519 backup.
- The AES-256-GCM key is HKDF-SHA256 of the ML-KEM shared secret, with an
  empty salt and the info string `hexanvil/v2 ML-KEM-768 HKDF-SHA256 AES-256-GCM`.
- The additional data is the 4-byte header followed by the ML-KEM ciphertext.

### Protected private keys (type 02)

A password blob whose plaintext is the raw private key: 32 bytes for X-Wing
or 2,400 bytes for ML-KEM-768.

### Encrypted files (type 04)

A `.hxe` file is a type `04` password blob written as raw bytes, not base64.
Its plaintext is:

```
name length (2 bytes, big-endian) | file name (UTF-8, at most 255 bytes) | file bytes
```

The file name is inside the encrypted part, so it is hidden too. On
decryption, path separators and control characters are removed from the name
and a leading dot is dropped. Files up to 200 MB are accepted.

### Signatures (no Hexanvil header)

Keys and signatures are plain base64 of each algorithm's standard raw form, so
other tools can read them. The algorithm is told apart by length:

| | Public key | Private key | Signature |
|---|---:|---:|---:|
| ML-DSA-65 (FIPS 204, pure, empty context, hedged signing) | 1,952 bytes | 4,032 bytes | 3,309 bytes |
| Ed25519 (RFC 8032) | 32 bytes | 32 bytes (seed) | 64 bytes |

A file is signed over its exact bytes; a typed message over its UTF-8 bytes.

A signing private key can be locked with a key password: it becomes a type
`05` password blob whose plaintext is the raw private key (4,032 bytes for
ML-DSA-65, 32 bytes for Ed25519). Signing asks for the key password and
unlocks the key only for that signature. Type `05` is kept apart from the
X-Wing key type `02`, so a locked key cannot be used by the wrong tool.

### Steganography payload

```
length (4) | flags (1) | body
```

Bits are stored one per R, G and B channel, most significant bit first,
skipping alpha. `flags` bit 0 set means the body is a type `03` password blob;
otherwise the body is the UTF-8 message. Covers with transparent pixels in the
payload area are refused, because browsers cannot keep the hidden bits there.

## Version 1 (legacy, read only)

Blobs made before version 2 still open:

- Password blobs: `salt (16) | iv (12) | ciphertext + tag`, PBKDF2-HMAC-SHA256
  with 210,000 iterations, no additional data.
- Sealed messages: `ML-KEM ciphertext (1088) | iv (12) | ciphertext + tag`,
  with the ML-KEM shared secret used directly as the AES key.

A blob is read as version 2 only if it starts with the matching `HX 02 type`
prefix; anything else is tried as version 1.
