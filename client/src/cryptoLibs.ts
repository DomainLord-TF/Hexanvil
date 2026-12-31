// Audited crypto libraries bundled into the page (no network calls):
// - Argon2id from @noble/hashes, for deriving keys from passwords.
// - X-Wing (ML-KEM-768 + X25519, draft-connolly-cfrg-xwing-kem) from
//   @noble/post-quantum, for sealing messages to a public key.
// legacy.js reads them from globalThis.HEXANVIL_LIBS.
import { argon2idAsync } from "@noble/hashes/argon2.js";
import { ml_kem768_x25519 } from "@noble/post-quantum/hybrid.js";

(globalThis as unknown as { HEXANVIL_LIBS: unknown }).HEXANVIL_LIBS = {
  argon2idAsync,
  xwing: ml_kem768_x25519,
};
