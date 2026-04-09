import { UserStatus } from "@prisma/client";

import { hashPassword, verifyPassword } from "@/lib/passwords";
import { isDatabaseUnavailableError, prisma } from "@/lib/prisma";
import { verifyTotpToken } from "@/lib/two-factor";

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createFallbackName(email: string) {
  return email.split("@")[0] || "ZensDaZi 用户";
}

export type UserCredentialLoginReason =
  | "missing"
  | "invalid"
  | "blocked"
  | "unavailable"
  | "two-factor-required"
  | "two-factor-invalid";

export type UserCredentialRegisterReason =
  | "missing"
  | "invalid-email"
  | "password-too-short"
  | "email-taken"
  | "blocked"
  | "unavailable";

export async function validateUserCredentialsLogin(input: {
  email: string;
  password: string;
  twoFactorCode?: string;
}) {
  const email = normalizeEmail(input.email);
  const password = input.password;
  const twoFactorCode = input.twoFactorCode?.trim() ?? "";

  if (!email || !password) {
    return {
      ok: false as const,
      reason: "missing" as UserCredentialLoginReason
    };
  }

  let user;

  try {
    user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        status: true,
        twoFactorEnabled: true,
        twoFactorSecret: true,
        credential: {
          select: {
            passwordHash: true
          }
        }
      }
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        ok: false as const,
        reason: "unavailable" as UserCredentialLoginReason
      };
    }

    throw error;
  }

  if (!user || !user.credential) {
    return {
      ok: false as const,
      reason: "invalid" as UserCredentialLoginReason
    };
  }

  if (user.status === UserStatus.BLOCKED) {
    return {
      ok: false as const,
      reason: "blocked" as UserCredentialLoginReason
    };
  }

  if (!verifyPassword(password, user.credential.passwordHash)) {
    return {
      ok: false as const,
      reason: "invalid" as UserCredentialLoginReason
    };
  }

  if (user.twoFactorEnabled) {
    if (!twoFactorCode) {
      return {
        ok: false as const,
        reason: "two-factor-required" as UserCredentialLoginReason
      };
    }

    if (!user.twoFactorSecret || !verifyTotpToken(user.twoFactorSecret, twoFactorCode)) {
      return {
        ok: false as const,
        reason: "two-factor-invalid" as UserCredentialLoginReason
      };
    }
  }

  return {
    ok: true as const,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image
    }
  };
}

export async function authorizeUserCredentials(input: {
  email: string;
  password: string;
  twoFactorCode?: string;
}) {
  const result = await validateUserCredentialsLogin(input);
  return result.ok ? result.user : null;
}

export async function registerPasswordUser(input: {
  name?: string;
  email: string;
  password: string;
}) {
  const email = normalizeEmail(input.email);
  const password = input.password.trim();
  const name = String(input.name ?? "").trim();

  if (!email || !password) {
    return {
      ok: false as const,
      reason: "missing" as UserCredentialRegisterReason
    };
  }

  if (!isValidEmail(email)) {
    return {
      ok: false as const,
      reason: "invalid-email" as UserCredentialRegisterReason
    };
  }

  if (password.length < 8) {
    return {
      ok: false as const,
      reason: "password-too-short" as UserCredentialRegisterReason
    };
  }

  let existingUser;

  try {
    existingUser = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        status: true,
        credential: {
          select: {
            userId: true
          }
        }
      }
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        ok: false as const,
        reason: "unavailable" as UserCredentialRegisterReason
      };
    }

    throw error;
  }

  if (existingUser?.status === UserStatus.BLOCKED) {
    return {
      ok: false as const,
      reason: "blocked" as UserCredentialRegisterReason
    };
  }

  if (existingUser?.credential) {
    return {
      ok: false as const,
      reason: "email-taken" as UserCredentialRegisterReason
    };
  }

  const passwordHash = hashPassword(password);

  let user;

  try {
    user = existingUser
      ? await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            name: existingUser.name ?? (name || createFallbackName(email)),
            email,
            credential: {
              create: {
                passwordHash
              }
            }
          },
          select: {
            id: true,
            name: true,
            email: true,
            image: true
          }
        })
      : await prisma.user.create({
          data: {
            name: name || createFallbackName(email),
            email,
            credential: {
              create: {
                passwordHash
              }
            }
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
      return {
        ok: false as const,
        reason: "unavailable" as UserCredentialRegisterReason
      };
    }

    throw error;
  }

  return {
    ok: true as const,
    user
  };
}
