import { randomBytes } from "node:crypto";

import { UserStatus } from "@prisma/client";
import QRCode from "qrcode";

import {
  getLinuxDoAvatarAgeMs,
  getLinuxDoCacheFileInfo,
  getLinuxDoProfileSnapshot
} from "@/lib/linuxdo-cache";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { prisma } from "@/lib/prisma";
import { buildTotpUri, generateTotpSecret, verifyTotpToken } from "@/lib/two-factor";

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createFallbackName(email: string) {
  return email.split("@")[0] || "ZensDaZi 用户";
}

export function maskAccessCardCode(code: string) {
  if (code.length <= 8) {
    return code;
  }

  return `${code.slice(0, 4)}-${"*".repeat(Math.max(0, code.length - 8))}-${code.slice(-4)}`;
}

function normalizeAccessCardCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

function generateAccessCardCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(12);
  let output = "ZD";

  for (const byte of bytes) {
    output += alphabet[byte % alphabet.length];
  }

  return `${output.slice(0, 6)}-${output.slice(6, 10)}-${output.slice(10, 14)}`;
}

function parseDateInput(value?: string) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function addDays(base: Date, days: number) {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

export async function getUserCenterSnapshot(userId: string) {
  const linuxDoSnapshot = await getLinuxDoProfileSnapshot(userId);
  const linuxDoCacheFiles = await getLinuxDoCacheFileInfo(userId);
  const linuxDoAvatarAgeMs = await getLinuxDoAvatarAgeMs(linuxDoSnapshot?.profile?.localAvatarPath);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      bio: true,
      headline: true,
      role: true,
      status: true,
      twoFactorEnabled: true,
      twoFactorSecret: true,
      twoFactorCreatedAt: true,
      creditBalance: true,
      vipExpiresAt: true,
      createdAt: true,
      updatedAt: true,
      credential: {
        select: {
          userId: true
        }
      },
      accounts: {
        select: {
          provider: true
        },
        orderBy: [{ createdAt: "desc" }]
      },
      comments: {
        select: {
          id: true,
          articleId: true,
          articleTitle: true,
          content: true,
          createdAt: true
        },
        orderBy: [{ createdAt: "desc" }],
        take: 6
      },
      accessCardRedemptions: {
        select: {
          id: true,
          redeemedAt: true,
          accessCard: {
            select: {
              code: true,
              title: true,
              creditAmount: true,
              vipDays: true
            }
          }
        },
        orderBy: [{ redeemedAt: "desc" }],
        take: 6
      },
      _count: {
        select: {
          typingRecords: true,
          comments: true,
          accessCardRedemptions: true
        }
      }
    }
  });

  if (!user) {
    throw new Error("User not found.");
  }

  const providerNames = [...new Set(user.accounts.map((account) => account.provider))];
  const accountName = user.email ?? `${user.id}@zensdazi.local`;
  const pendingTwoFactorSecret = !user.twoFactorEnabled ? user.twoFactorSecret : null;
  const pendingTwoFactorUri = pendingTwoFactorSecret
    ? buildTotpUri({
        secret: pendingTwoFactorSecret,
        accountName
      })
    : null;
  const pendingTwoFactorQrDataUrl = pendingTwoFactorUri
    ? await QRCode.toDataURL(pendingTwoFactorUri, {
        margin: 1,
        width: 256,
        color: {
          dark: "#111111",
          light: "#00000000"
        }
      })
    : null;

  return {
    user: {
      id: user.id,
      name: user.name ?? "",
      email: user.email ?? "",
      image: user.image ?? "",
      bio: user.bio ?? "",
      headline: user.headline ?? "",
      role: user.role,
      status: user.status,
      twoFactorEnabled: user.twoFactorEnabled,
      pendingTwoFactorSecret,
      pendingTwoFactorUri,
      pendingTwoFactorQrDataUrl,
      creditBalance: user.creditBalance,
      vipExpiresAt: user.vipExpiresAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString()
    },
    security: {
      hasPassword: Boolean(user.credential),
      providerNames
    },
    externalProfiles: {
      linuxdo: linuxDoSnapshot
        ? {
            profile: linuxDoSnapshot.profile
              ? {
                  linuxDoUserId: linuxDoSnapshot.profile.linuxDoUserId,
                  username: linuxDoSnapshot.profile.username,
                  login: linuxDoSnapshot.profile.login,
                  displayName: linuxDoSnapshot.profile.displayName,
                  email: linuxDoSnapshot.profile.email,
                  avatarUrl: linuxDoSnapshot.profile.avatarUrl,
                  localAvatarPath: linuxDoSnapshot.profile.localAvatarPath,
                  title: linuxDoSnapshot.profile.title,
                  trustLevel: linuxDoSnapshot.profile.trustLevel,
                  badgeCount: linuxDoSnapshot.profile.badgeCount,
                  groups: linuxDoSnapshot.profile.groups,
                  website: linuxDoSnapshot.profile.website,
                  bioRaw: linuxDoSnapshot.profile.bioRaw,
                  profileUrl: linuxDoSnapshot.profile.profileUrl,
                  active: linuxDoSnapshot.profile.active,
                  silenced: linuxDoSnapshot.profile.silenced,
                  syncedAt: linuxDoSnapshot.profile.syncedAt,
                  avatarDownloadedAt: linuxDoSnapshot.profile.avatarDownloadedAt
                }
              : null,
            session: linuxDoSnapshot.session
              ? {
                  providerAccountId: linuxDoSnapshot.session.providerAccountId,
                  username: linuxDoSnapshot.session.username,
                  tokenExpiresAt: linuxDoSnapshot.session.tokenExpiresAt,
                  hasRefreshToken: linuxDoSnapshot.session.hasRefreshToken,
                  status: linuxDoSnapshot.session.status,
                  lastValidatedAt: linuxDoSnapshot.session.lastValidatedAt,
                  lastSyncAt: linuxDoSnapshot.session.lastSyncAt
                }
              : null,
            cache: {
              profileCachePath: linuxDoCacheFiles.profileCachePath,
              sessionCachePath: linuxDoCacheFiles.sessionCachePath,
              avatarAgeMs: linuxDoAvatarAgeMs,
              avatarCacheFresh: linuxDoSnapshot.avatarCacheFresh
            },
            needsReauth: linuxDoSnapshot.needsReauth
          }
        : null
    },
    stats: {
      typingRecordCount: user._count.typingRecords,
      commentCount: user._count.comments,
      redeemedCardCount: user._count.accessCardRedemptions
    },
    recentComments: user.comments.map((comment) => ({
      id: comment.id,
      articleId: comment.articleId,
      articleTitle: comment.articleTitle,
      content: comment.content,
      createdAt: comment.createdAt.toISOString()
    })),
    recentRedemptions: user.accessCardRedemptions.map((redemption) => ({
      id: redemption.id,
      redeemedAt: redemption.redeemedAt.toISOString(),
      title: redemption.accessCard.title,
      code: maskAccessCardCode(redemption.accessCard.code),
      creditAmount: redemption.accessCard.creditAmount,
      vipDays: redemption.accessCard.vipDays
    }))
  };
}

export async function updateUserProfile(userId: string, input: {
  name: string;
  email: string;
  image?: string;
  headline?: string;
  bio?: string;
}) {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const image = String(input.image ?? "").trim();
  const headline = String(input.headline ?? "").trim();
  const bio = String(input.bio ?? "").trim();

  if (!email || !isValidEmail(email)) {
    return {
      ok: false as const,
      message: "请输入有效邮箱。"
    };
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true }
  });

  if (existing && existing.id !== userId) {
    return {
      ok: false as const,
      message: "这个邮箱已经被其他账号使用。"
    };
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      name: name || createFallbackName(email),
      email,
      image: image || null,
      headline: headline || null,
      bio: bio || null
    },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      headline: true,
      bio: true
    }
  });

  return {
    ok: true as const,
    message: "个人资料已更新。",
    user
  };
}

export async function updateUserPassword(userId: string, input: {
  currentPassword?: string;
  newPassword: string;
}) {
  const currentPassword = String(input.currentPassword ?? "");
  const newPassword = input.newPassword.trim();

  if (newPassword.length < 8) {
    return {
      ok: false as const,
      message: "新密码至少需要 8 个字符。"
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      credential: {
        select: {
          passwordHash: true
        }
      }
    }
  });

  if (!user || user.status === UserStatus.BLOCKED) {
    return {
      ok: false as const,
      message: "当前账号不可用。"
    };
  }

  if (user.credential) {
    if (!currentPassword || !verifyPassword(currentPassword, user.credential.passwordHash)) {
      return {
        ok: false as const,
        message: "当前密码不正确。"
      };
    }

    await prisma.userCredential.update({
      where: { userId },
      data: {
        passwordHash: hashPassword(newPassword)
      }
    });
  } else {
    await prisma.userCredential.create({
      data: {
        userId,
        passwordHash: hashPassword(newPassword)
      }
    });
  }

  return {
    ok: true as const,
    message: user.credential ? "登录密码已更新。" : "已为当前账号设置登录密码。"
  };
}

export async function generateUserTwoFactorSecret(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true
    }
  });

  if (!user) {
    return {
      ok: false as const,
      message: "用户不存在。"
    };
  }

  const secret = generateTotpSecret();
  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorEnabled: false,
      twoFactorSecret: secret,
      twoFactorCreatedAt: new Date()
    }
  });

  return {
    ok: true as const,
    message: "已生成新的二次验证密钥。",
    secret,
    uri: buildTotpUri({
      secret,
      accountName: user.email ?? `${userId}@zensdazi.local`
    })
  };
}

export async function enableUserTwoFactor(userId: string, code: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      twoFactorSecret: true
    }
  });

  if (!user?.twoFactorSecret) {
    return {
      ok: false as const,
      message: "请先生成二次验证密钥。"
    };
  }

  if (!verifyTotpToken(user.twoFactorSecret, code)) {
    return {
      ok: false as const,
      message: "验证码无效，请检查身份验证器时间后重试。"
    };
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorEnabled: true,
      twoFactorCreatedAt: new Date()
    }
  });

  return {
    ok: true as const,
    message: "二次验证已启用。"
  };
}

export async function disableUserTwoFactor(userId: string, code: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      twoFactorEnabled: true,
      twoFactorSecret: true
    }
  });

  if (!user?.twoFactorEnabled || !user.twoFactorSecret) {
    return {
      ok: false as const,
      message: "当前账号未启用二次验证。"
    };
  }

  if (!verifyTotpToken(user.twoFactorSecret, code)) {
    return {
      ok: false as const,
      message: "验证码无效，无法关闭二次验证。"
    };
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorCreatedAt: null
    }
  });

  return {
    ok: true as const,
    message: "二次验证已关闭。"
  };
}

export async function redeemAccessCardForUser(userId: string, rawCode: string) {
  const code = normalizeAccessCardCode(rawCode);

  if (!code) {
    return {
      ok: false as const,
      message: "请输入卡密。"
    };
  }

  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const [user, card] = await Promise.all([
      tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          vipExpiresAt: true
        }
      }),
      tx.accessCard.findUnique({
        where: { code },
        select: {
          id: true,
          title: true,
          creditAmount: true,
          vipDays: true,
          maxRedemptions: true,
          redeemedCount: true,
          isActive: true,
          expiresAt: true
        }
      })
    ]);

    if (!user) {
      return {
        ok: false as const,
        message: "用户不存在。"
      };
    }

    if (!card || !card.isActive) {
      return {
        ok: false as const,
        message: "卡密不存在或已停用。"
      };
    }

    if (card.expiresAt && card.expiresAt.getTime() < now.getTime()) {
      return {
        ok: false as const,
        message: "卡密已过期。"
      };
    }

    if (card.redeemedCount >= card.maxRedemptions) {
      return {
        ok: false as const,
        message: "卡密已被兑换完。"
      };
    }

    const existingRedemption = await tx.accessCardRedemption.findUnique({
      where: {
        accessCardId_userId: {
          accessCardId: card.id,
          userId
        }
      },
      select: {
        id: true
      }
    });

    if (existingRedemption) {
      return {
        ok: false as const,
        message: "你已经兑换过这张卡密。"
      };
    }

    const vipAnchor = user.vipExpiresAt && user.vipExpiresAt.getTime() > now.getTime() ? user.vipExpiresAt : now;
    const nextVipExpiresAt = card.vipDays > 0 ? addDays(vipAnchor, card.vipDays) : user.vipExpiresAt;

    await tx.accessCardRedemption.create({
      data: {
        accessCardId: card.id,
        userId
      }
    });

    await tx.accessCard.update({
      where: { id: card.id },
      data: {
        redeemedCount: {
          increment: 1
        }
      }
    });

    await tx.user.update({
      where: { id: userId },
      data: {
        creditBalance: {
          increment: card.creditAmount
        },
        vipExpiresAt: nextVipExpiresAt ?? null
      }
    });

    return {
      ok: true as const,
      message:
        card.vipDays > 0
          ? `兑换成功，已到账 ${card.creditAmount} 点余额并延长 ${card.vipDays} 天会员。`
          : `兑换成功，已到账 ${card.creditAmount} 点余额。`
    };
  });
}

export async function createAccessCardForAdmin(adminUserId: string, input: {
  title: string;
  description?: string;
  customCode?: string;
  creditAmount?: number;
  vipDays?: number;
  maxRedemptions?: number;
  expiresAt?: string;
}) {
  const title = input.title.trim();
  const description = String(input.description ?? "").trim();
  const requestedCode = normalizeAccessCardCode(String(input.customCode ?? ""));
  const creditAmount = Math.max(0, Math.floor(input.creditAmount ?? 0));
  const vipDays = Math.max(0, Math.floor(input.vipDays ?? 0));
  const maxRedemptions = Math.max(1, Math.floor(input.maxRedemptions ?? 1));
  const expiresAt = parseDateInput(input.expiresAt);

  if (!title) {
    return {
      ok: false as const,
      message: "请输入卡密标题。"
    };
  }

  const code = requestedCode || generateAccessCardCode();
  const existing = await prisma.accessCard.findUnique({
    where: { code },
    select: { id: true }
  });

  if (existing) {
    return {
      ok: false as const,
      message: "卡密编码已存在，请更换自定义编码或留空自动生成。"
    };
  }

  const card = await prisma.accessCard.create({
    data: {
      code,
      title,
      description: description || null,
      creditAmount,
      vipDays,
      maxRedemptions,
      expiresAt,
      createdById: adminUserId
    },
    select: {
      id: true,
      code: true
    }
  });

  return {
    ok: true as const,
    message: `卡密已创建：${card.code}`,
    card
  };
}

export async function setAccessCardActiveState(cardId: string, isActive: boolean) {
  await prisma.accessCard.update({
    where: { id: cardId },
    data: {
      isActive
    }
  });

  return {
    ok: true as const,
    message: isActive ? "卡密已重新启用。" : "卡密已停用。"
  };
}
