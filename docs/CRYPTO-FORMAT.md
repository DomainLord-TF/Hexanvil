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
| `10` | Message sealed to an ML-KEM-768 public key |

### Password blobs (types 01, 02, 03)

```
"HX" | 02 | type | kdf | iterations (4 bytes) | salt (16) | iv (12) | ciphertext + tag (16)
```

- `kdf` is `01`: PBKDF2-HMAC-SHA256. New blobs use 600,000 iterations
  (the OWASP Password Storage Cheat Sheet figure). On reading, the count must
  be between 100,000 and 10,000,000.
- The key is a 256-bit AES-GCM key derived from the password and salt.
- The whole 37-byte header is the GCM additional data, so changing the type,
  iteration count, salt or IV makes decryption fail.

### Sealed messages (type 10)

```
"HX" | 02 | 10 | ML-KEM-768 ciphertext (1088) | iv (12) | ciphertext + tag (16)
```

- The AES-256-GCM key is HKDF-SHA256 of the ML-KEM shared secret, with an
  empty salt and the info string `hexanvil/v2 ML-KEM-768 HKDF-SHA256 AES-256-GCM`.
- The additional data is the 4-byte header followed by the ML-KEM ciphertext.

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
