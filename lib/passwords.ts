import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const HASH_PREFIX = "scrypt";

export function parsePasswordHash(passwordHash: string) {
  const [algorithm, saltHex, derivedKeyHex] = passwordHash.split(":");

  if (algorithm !== HASH_PREFIX || !saltHex || !derivedKeyHex) {
    throw new Error("Password hash must use the format scrypt:<salt-hex>:<derived-key-hex>.");
  }

  const salt = Buffer.from(saltHex, "hex");
  const derivedKey = Buffer.from(derivedKeyHex, "hex");

  if (!salt.length || !derivedKey.length) {
    throw new Error("Password hash contains an invalid salt or derived key.");
  }

  return { salt, derivedKey };
}

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const derivedKey = scryptSync(password, salt, 64);
  return `${HASH_PREFIX}:${salt.toString("hex")}:${derivedKey.toString("hex")}`;
}

export function verifyPassword(password: string, passwordHash: string) {
  try {
    const { salt, derivedKey } = parsePasswordHash(passwordHash);
    const candidate = scryptSync(password, salt, derivedKey.length);
    return candidate.length === derivedKey.length && timingSafeEqual(candidate, derivedKey);
  } catch {
    return false;
  }
}
