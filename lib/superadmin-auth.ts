import { UserRole, UserStatus } from "@prisma/client";

import { parsePasswordHash, verifyPassword } from "@/lib/passwords";
import { isDatabaseUnavailableError, prisma } from "@/lib/prisma";

const FALLBACK_EMAIL_DOMAIN = "internal.zensdazi.local";

type SuperAdminConfig = {
  username: string;
  passwordHash: string;
  name: string;
  email: string;
  userId: string;
};

function readEnv(name: string) {
  return process.env[name]?.trim() ?? "";
}

function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function buildFallbackEmail(username: string) {
  return `${username}@${FALLBACK_EMAIL_DOMAIN}`;
}

function loadSuperAdminConfig(): SuperAdminConfig | null {
  const username = normalizeUsername(readEnv("AUTH_SUPERADMIN_USERNAME"));
  const passwordHash = readEnv("AUTH_SUPERADMIN_PASSWORD_HASH");
  const name = readEnv("AUTH_SUPERADMIN_NAME");
  const email = normalizeEmail(readEnv("AUTH_SUPERADMIN_EMAIL"));
  const hasConfiguredValues = [username, passwordHash, name, email].some(Boolean);

  if (!hasConfiguredValues) {
    return null;
  }

  if (!username || !passwordHash) {
    throw new Error(
      "AUTH_SUPERADMIN_USERNAME and AUTH_SUPERADMIN_PASSWORD_HASH must be configured together."
    );
  }

  parsePasswordHash(passwordHash);

  return {
    username,
    passwordHash,
    name: name || username,
    email: email || buildFallbackEmail(username),
    userId: `superadmin:${username}`
  };
}

const superAdminConfig = loadSuperAdminConfig();
export function getSuperAdminConfig() {
  return superAdminConfig;
}

export function isSuperAdminEmail(email?: string | null) {
  return Boolean(superAdminConfig && email && normalizeEmail(email) === superAdminConfig.email);
}

export async function authorizeSuperAdmin(rawUsername: string, rawPassword: string) {
  if (!superAdminConfig) {
    return null;
  }

  const username = normalizeUsername(rawUsername);
  const password = rawPassword;

  if (!username || !password || username !== superAdminConfig.username) {
    return null;
  }

  if (!verifyPassword(password, superAdminConfig.passwordHash)) {
    return null;
  }

  try {
    return await prisma.user.upsert({
      where: { email: superAdminConfig.email },
      update: {
        name: superAdminConfig.name,
        email: superAdminConfig.email,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE
      },
      create: {
        id: superAdminConfig.userId,
        name: superAdminConfig.name,
        email: superAdminConfig.email,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE
      },
      select: {
        id: true,
        name: true,
        email: true,
        image: true
      }
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return null;
    }

    throw error;
  }
}
