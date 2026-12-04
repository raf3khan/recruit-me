import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Seals small secrets (mail OAuth tokens) with AES-256-GCM before they are stored.
 * The key is MAIL_TOKEN_KEY: 32 random bytes, base64. Output is one base64 string:
 * iv (12 bytes) | auth tag (16 bytes) | ciphertext.
 */

type Env = Record<string, string | undefined>;

export function sealingKey(env: Env = process.env): Buffer {
  const raw = env.MAIL_TOKEN_KEY;
  if (!raw) throw new Error("MAIL_TOKEN_KEY is not set (32 random bytes, base64).");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("MAIL_TOKEN_KEY must be 32 bytes, base64 encoded.");
  return key;
}

export function seal(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function unseal(sealed: string, key: Buffer): string {
  const buf = Buffer.from(sealed, "base64");
  if (buf.length < 29) throw new Error("Sealed value is too short.");
  const decipher = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
}
