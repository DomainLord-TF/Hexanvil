// Crypto libraries bundled into the page from the pinned npm packages (no
// network calls). They come from the open-source @noble libraries; the test
// suite checks each one against official test vectors (tests/kat.mjs).
// - Argon2id from @noble/hashes, for deriving keys from passwords.
// - X-Wing (ML-KEM-768 + X25519, draft-connolly-cfrg-xwing-kem) from
//   @noble/post-quantum, for sealing messages to a public key.
// - ML-KEM-768 (FIPS 203) from @noble/post-quantum, kept only to open
//   messages sealed to older ML-KEM-768 keys.
// legacy.js reads them from globalThis.HEXANVIL_LIBS and window.MLKEM768.
import { argon2idAsync } from "@noble/hashes/argon2.js";
import { ml_kem768_x25519 } from "@noble/post-quantum/hybrid.js";
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";

const g = globalThis as unknown as { HEXANVIL_LIBS: unknown; MLKEM768: unknown };
g.HEXANVIL_LIBS = {
  argon2idAsync,
  xwing: ml_kem768_x25519,
};
g.MLKEM768 = {
  keygen: (seed?: Uint8Array) => ml_kem768.keygen(seed),
  encapsulate: (publicKey: Uint8Array, msg?: Uint8Array) => ml_kem768.encapsulate(publicKey, msg),
  decapsulate: (cipherText: Uint8Array, secretKey: Uint8Array) => ml_kem768.decapsulate(cipherText, secretKey),
};
