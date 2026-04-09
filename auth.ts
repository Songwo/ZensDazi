import { PrismaAdapter } from "@auth/prisma-adapter";
import { UserRole, UserStatus } from "@prisma/client";
import type { Adapter } from "@auth/core/adapters";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";

import { getPublicAuthProviderAvailability } from "@/lib/auth-providers";
import { syncLinuxDoProfileCache } from "@/lib/linuxdo-cache";
import { prisma, withDatabaseFallback } from "@/lib/prisma";
import { authorizeSuperAdmin, isSuperAdminEmail } from "@/lib/superadmin-auth";
import { authorizeUserCredentials } from "@/lib/user-credentials";

function getAdminEmails() {
  return new Set(
    (process.env.AUTH_ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

function getRoleForEmail(email?: string | null) {
  if (!email) {
    return UserRole.USER;
  }

  const normalizedEmail = email.toLowerCase();

  if (isSuperAdminEmail(normalizedEmail)) {
    return UserRole.ADMIN;
  }

  return getAdminEmails().has(normalizedEmail) ? UserRole.ADMIN : UserRole.USER;
}

async function syncUserAccess(userId: string, email?: string | null) {
  const expectedRole = getRoleForEmail(email);
  const expectedStatus = isSuperAdminEmail(email) ? UserStatus.ACTIVE : null;
  const fallbackAccess = {
    role: expectedRole,
    status: expectedStatus ?? UserStatus.ACTIVE
  };
  const current = await withDatabaseFallback(
    () =>
      prisma.user.findUnique({
        where: { id: userId },
        select: { role: true, status: true }
      }),
    null
  );

  if (!current) {
    return fallbackAccess;
  }

  const nextStatus = expectedStatus ?? current.status;

  if (current.role === expectedRole && current.status === nextStatus) {
    return current;
  }

  return withDatabaseFallback(
    () =>
      prisma.user.update({
        where: { id: userId },
        data: {
          role: expectedRole,
          status: nextStatus
        },
        select: { role: true, status: true }
      }),
    fallbackAccess
  );
}

const publicProviders = getPublicAuthProviderAvailability();
const adapter = createResilientAdapter(PrismaAdapter(prisma));

function createResilientAdapter(baseAdapter: Adapter): Adapter {
  return {
    ...baseAdapter,
    getUser: baseAdapter.getUser
      ? async (id) => withDatabaseFallback(() => baseAdapter.getUser!(id), null)
      : undefined,
    getUserByEmail: baseAdapter.getUserByEmail
      ? async (email) => withDatabaseFallback(() => baseAdapter.getUserByEmail!(email), null)
      : undefined,
    getUserByAccount: baseAdapter.getUserByAccount
      ? async (account) => withDatabaseFallback(() => baseAdapter.getUserByAccount!(account), null)
      : undefined,
    getSessionAndUser: baseAdapter.getSessionAndUser
      ? async (sessionToken) =>
          withDatabaseFallback(() => baseAdapter.getSessionAndUser!(sessionToken), null)
      : undefined,
    useVerificationToken: baseAdapter.useVerificationToken
      ? async (params) => withDatabaseFallback(() => baseAdapter.useVerificationToken!(params), null)
      : undefined,
    getAccount: baseAdapter.getAccount
      ? async (providerAccountId, provider) =>
          withDatabaseFallback(() => baseAdapter.getAccount!(providerAccountId, provider), null)
      : undefined,
    getAuthenticator: baseAdapter.getAuthenticator
      ? async (credentialID) =>
          withDatabaseFallback(() => baseAdapter.getAuthenticator!(credentialID), null)
      : undefined,
    listAuthenticatorsByUserId: baseAdapter.listAuthenticatorsByUserId
      ? async (userId) =>
          withDatabaseFallback(() => baseAdapter.listAuthenticatorsByUserId!(userId), [])
      : undefined
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  session: {
    strategy: "jwt"
  },
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  pages: {
    signIn: "/login",
    error: "/auth/error"
  },
  providers: [
    Credentials({
      id: "user-credentials",
      name: "Email Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        twoFactorCode: { label: "Two Factor Code", type: "text" }
      },
      async authorize(credentials) {
        return authorizeUserCredentials({
          email: String(credentials?.email ?? ""),
          password: String(credentials?.password ?? ""),
          twoFactorCode: String(credentials?.twoFactorCode ?? "")
        });
      }
    }),
    Credentials({
      id: "admin-credentials",
      name: "Admin Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        const username = String(credentials?.username ?? "");
        const password = String(credentials?.password ?? "");

        return authorizeSuperAdmin(username, password);
      }
    }),
    ...(publicProviders.github
      ? [
          GitHub({
            clientId: process.env.AUTH_GITHUB_ID ?? "",
            clientSecret: process.env.AUTH_GITHUB_SECRET ?? "",
            allowDangerousEmailAccountLinking: true
          })
        ]
      : []),
    ...(publicProviders.linuxdo
      ? [
          {
            id: "linuxdo",
            name: "linux.do",
            type: "oidc" as const,
            issuer: process.env.AUTH_LINUX_DO_ISSUER ?? "",
            clientId: process.env.AUTH_LINUX_DO_ID ?? "",
            clientSecret: process.env.AUTH_LINUX_DO_SECRET ?? "",
            checks: ["pkce", "state"] as ("pkce" | "state")[],
            authorization: {
              params: {
                scope: "openid profile email"
              }
            },
            profile(profile: {
              sub?: string;
              name?: string;
              preferred_username?: string;
              username?: string;
              login?: string;
              email?: string;
              picture?: string;
              avatar_url?: string;
            }) {
              return {
                id: String(profile.sub ?? profile.email ?? crypto.randomUUID()),
                name:
                  profile.name ??
                  profile.preferred_username ??
                  profile.username ??
                  profile.login ??
                  "linux.do",
                email: profile.email ?? null,
                image: profile.picture ?? profile.avatar_url ?? null
              };
            }
          }
        ]
      : [])
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!user.id) {
        return true;
      }

      if (account?.provider === "linuxdo") {
        await syncLinuxDoProfileCache({
          userId: user.id,
          account,
          profile
        }).catch(() => undefined);
      }

      const access = await syncUserAccess(user.id, user.email);
      return access.status !== UserStatus.BLOCKED;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        const access = await syncUserAccess(user.id, user.email);
        const currentUser = await withDatabaseFallback(
          () =>
            prisma.user.findUnique({
              where: { id: user.id },
              select: {
                name: true,
                email: true,
                image: true
              }
            }),
          null
        );

        token.sub = user.id;
        token.name = currentUser?.name ?? user.name;
        token.email = currentUser?.email ?? user.email;
        token.picture = currentUser?.image ?? user.image;
        token.role = access.role;
        token.status = access.status;
        return token;
      }

      if (token.sub) {
        const currentUser = await withDatabaseFallback(
          () =>
            prisma.user.findUnique({
              where: { id: token.sub },
              select: {
                name: true,
                email: true,
                image: true,
                role: true,
                status: true
              }
            }),
          null
        );

        if (currentUser) {
          token.name = currentUser.name;
          token.email = currentUser.email;
          token.picture = currentUser.image;
          token.role = currentUser.role;
          token.status = currentUser.status;
        }
      }

      token.role ??= UserRole.USER;
      token.status ??= UserStatus.ACTIVE;
      return token;
    },
    async session({ session, token }) {
      const userId = token.sub;

      if (session.user) {
        session.user.id = userId ?? "";
        session.user.name = typeof token.name === "string" ? token.name : session.user.name;
        session.user.email = typeof token.email === "string" ? token.email : session.user.email;
        session.user.image = typeof token.picture === "string" ? token.picture : session.user.image;
        session.user.role = token.role ?? UserRole.USER;
        session.user.status = token.status ?? UserStatus.ACTIVE;
      }

      return session;
    }
  }
});
