import { createHmac, randomBytes } from "node:crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_WINDOW = 1;
const TOTP_PERIOD_SECONDS = 30;

function normalizeSecret(secret: string) {
  return secret.replace(/[\s-]+/g, "").toUpperCase();
}

function encodeBase32(input: Buffer) {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

function decodeBase32(input: string) {
  const normalized = normalizeSecret(input);
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character);

    if (index < 0) {
      throw new Error("Invalid TOTP secret.");
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

function formatCounter(counter: number) {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  return buffer;
}

function generateHotp(secret: string, counter: number) {
  const key = decodeBase32(secret);
  const digest = createHmac("sha1", key).update(formatCounter(counter)).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary =
    ((digest[offset] & 127) << 24) |
    ((digest[offset + 1] & 255) << 16) |
    ((digest[offset + 2] & 255) << 8) |
    (digest[offset + 3] & 255);

  return String(binary % 1_000_000).padStart(6, "0");
}

export function generateTotpSecret() {
  return encodeBase32(randomBytes(20));
}

export function formatTotpSecret(secret: string) {
  return normalizeSecret(secret).replace(/(.{4})/g, "$1 ").trim();
}

export function verifyTotpToken(secret: string, token: string, at = Date.now()) {
  const normalizedToken = token.replace(/\s+/g, "");

  if (!/^\d{6}$/.test(normalizedToken)) {
    return false;
  }

  const currentCounter = Math.floor(at / 1000 / TOTP_PERIOD_SECONDS);

  for (let drift = -TOTP_WINDOW; drift <= TOTP_WINDOW; drift += 1) {
    if (generateHotp(secret, currentCounter + drift) === normalizedToken) {
      return true;
    }
  }

  return false;
}

export function buildTotpUri({
  secret,
  accountName,
  issuer = "ZensDaZi"
}: {
  secret: string;
  accountName: string;
  issuer?: string;
}) {
  const label = encodeURIComponent(`${issuer}:${accountName}`);
  const issuerParam = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${normalizeSecret(secret)}&issuer=${issuerParam}&algorithm=SHA1&digits=6&period=${TOTP_PERIOD_SECONDS}`;
}
