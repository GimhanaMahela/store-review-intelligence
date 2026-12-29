import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM. Format shared with services/ai/app/security.py:
 *   v1:<base64(iv[12] | ciphertext | tag[16])>
 */
function key(keyB64?: string): Buffer {
  const raw = Buffer.from(keyB64 ?? process.env.ENCRYPTION_KEY ?? "", "base64");
  if (raw.length !== 32) throw new Error("ENCRYPTION_KEY must be 32 bytes, base64 encoded");
  return raw;
}

export function encrypt(plaintext: string, keyB64?: string, iv: Buffer = randomBytes(12)): string {
  const cipher = createCipheriv("aes-256-gcm", key(keyB64), iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return "v1:" + Buffer.concat([iv, ct, cipher.getAuthTag()]).toString("base64");
}

export function decrypt(token: string, keyB64?: string): string {
  if (!token.startsWith("v1:")) throw new Error("unknown ciphertext version");
  const blob = Buffer.from(token.slice(3), "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(keyB64), blob.subarray(0, 12));
  decipher.setAuthTag(blob.subarray(blob.length - 16));
  return Buffer.concat([decipher.update(blob.subarray(12, blob.length - 16)), decipher.final()]).toString("utf8");
}
