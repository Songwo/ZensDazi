import { access, mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { prisma } from "@/lib/prisma";

const LINUX_DO_SITE_ORIGIN = "https://linux.do";
const PROFILE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const AVATAR_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const AVATAR_CACHE_PREFIX = "/cache/avatars/linuxdo/";
const SESSION_STATUS = {
  active: "active",
  expired: "expired",
  reauthRequired: "reauth-required",
  signedOut: "signed-out"
} as const;
const runtimeDirectory = path.join(process.cwd(), "data", "runtime", "linuxdo");
const profilesDirectory = path.join(runtimeDirectory, "profiles");
const sessionsDirectory = path.join(runtimeDirectory, "sessions");
const avatarDirectory = path.join(process.cwd(), "public", "cache", "avatars", "linuxdo");

type LinuxDoSessionStatus = (typeof SESSION_STATUS)[keyof typeof SESSION_STATUS];

export interface LinuxDoProfileCache {
  userId: string;
  provider: "linuxdo";
  providerAccountId: string | null;
  linuxDoUserId: string | null;
  username: string | null;
  login: string | null;
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
  avatarTemplate: string | null;
  localAvatarPath: string | null;
  title: string | null;
  trustLevel: number | null;
  badgeCount: number | null;
  groups: Array<{
    id: number | null;
    name: string;
    displayName: string | null;
  }>;
  website: string | null;
  bioRaw: string | null;
  profileUrl: string | null;
  active: boolean | null;
  silenced: boolean | null;
  syncedAt: string;
  expiresAt: string;
  avatarDownloadedAt: string | null;
}

export interface LinuxDoSessionCache {
  userId: string;
  provider: "linuxdo";
  providerAccountId: string | null;
  linuxDoUserId: string | null;
  username: string | null;
  tokenExpiresAt: string | null;
  hasRefreshToken: boolean;
  status: LinuxDoSessionStatus;
  lastValidatedAt: string | null;
  lastSyncAt: string | null;
}

interface LinuxDoAccountRecord {
  provider: string;
  providerAccountId: string;
  access_token: string | null;
  refresh_token: string | null;
  expires_at: number | null;
  token_type: string | null;
  scope: string | null;
  id_token: string | null;
}

interface SyncLinuxDoProfileOptions {
  userId: string;
  account?: {
    provider?: string | null;
    providerAccountId?: string | null;
    access_token?: string | null;
    refresh_token?: string | null;
    expires_at?: number | null;
    token_type?: string | null;
    scope?: string | null;
    id_token?: string | null;
  } | null;
  profile?: unknown;
}

interface LinuxDoDiscoveryDocument {
  token_endpoint?: string;
  userinfo_endpoint?: string;
}

interface LinuxDoUserInfoResponse {
  sub?: string;
  username?: string;
  login?: string;
  name?: string;
  email?: string;
  avatar_url?: string;
  avatar_template?: string;
  active?: boolean;
  trust_level?: number;
  silenced?: boolean;
}

interface LinuxDoPublicProfileResponse {
  user?: {
    id?: number;
    username?: string;
    name?: string;
    avatar_template?: string;
    avatar_url?: string;
    title?: string;
    trust_level?: number;
    groups?: Array<{
      id?: number;
      name?: string;
      display_name?: string;
    }>;
    badge_count?: number;
    website?: string;
    bio_raw?: string;
    active?: boolean;
    silenced?: boolean;
  };
}

function getLinuxDoIssuer() {
  return process.env.AUTH_LINUX_DO_ISSUER?.trim() || "https://connect.linux.do";
}

function sanitizeForFileName(value: string) {
  return value.replace(/[^a-zA-Z0-9-_]/g, "_");
}

function getProfileCachePath(userId: string) {
  return path.join(profilesDirectory, `${sanitizeForFileName(userId)}.json`);
}

function getSessionCachePath(userId: string) {
  return path.join(sessionsDirectory, `${sanitizeForFileName(userId)}.json`);
}

function getAvatarAbsolutePath(publicPath: string) {
  return path.join(process.cwd(), "public", publicPath.replace(/^\//, ""));
}

async function ensureCacheDirectories() {
  await Promise.all([
    mkdir(profilesDirectory, { recursive: true }),
    mkdir(sessionsDirectory, { recursive: true }),
    mkdir(avatarDirectory, { recursive: true })
  ]);
}

async function fileExists(absolutePath: string) {
  try {
    await access(absolutePath);
    return true;
  } catch {
    return false;
  }
}

async function readJsonFile<T>(absolutePath: string) {
  try {
    const content = await readFile(absolutePath, "utf8");
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

async function writeJsonFile(absolutePath: string, value: unknown) {
  await ensureCacheDirectories();
  await writeFile(absolutePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function toIsoString(value: Date | number | null | undefined) {
  if (value === null || value === undefined) {
    return null;
  }

  return new Date(value).toISOString();
}

function isExpired(isoValue?: string | null) {
  return !isoValue || new Date(isoValue).getTime() <= Date.now();
}

function resolveLinuxDoUrl(value?: string | null) {
  if (!value) {
    return null;
  }

  try {
    return new URL(value, LINUX_DO_SITE_ORIGIN).toString();
  } catch {
    return null;
  }
}

function resolveLinuxDoAvatarUrl(value?: string | null) {
  if (!value) {
    return null;
  }

  const normalized = value.replace("{size}", "256");
  return resolveLinuxDoUrl(normalized);
}

function isLinuxDoSessionCacheValid(session: LinuxDoSessionCache | null) {
  if (!session) {
    return false;
  }

  return session.status === SESSION_STATUS.active || session.status === SESSION_STATUS.expired;
}

function pickString(...values: Array<unknown>) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

function pickNumber(...values: Array<unknown>) {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }

  return null;
}

function pickBoolean(...values: Array<unknown>) {
  for (const value of values) {
    if (typeof value === "boolean") {
      return value;
    }
  }

  return null;
}

async function getLinuxDoDiscoveryDocument(): Promise<LinuxDoDiscoveryDocument> {
  const response = await fetch(`${getLinuxDoIssuer()}/.well-known/openid-configuration`, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch linux.do discovery document: ${response.status}`);
  }

  return response.json() as Promise<LinuxDoDiscoveryDocument>;
}

async function refreshLinuxDoAccessToken(account: LinuxDoAccountRecord) {
  if (!account.refresh_token) {
    return account;
  }

  const discovery = await getLinuxDoDiscoveryDocument();

  if (!discovery.token_endpoint) {
    return account;
  }

  const response = await fetch(discovery.token_endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: account.refresh_token,
      client_id: process.env.AUTH_LINUX_DO_ID ?? "",
      client_secret: process.env.AUTH_LINUX_DO_SECRET ?? ""
    }),
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Failed to refresh linux.do access token: ${response.status}`);
  }

  const payload = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
    scope?: string;
    id_token?: string;
  };

  const refreshedAccount = await prisma.account.update({
    where: {
      provider_providerAccountId: {
        provider: account.provider,
        providerAccountId: account.providerAccountId
      }
    },
    data: {
      access_token: payload.access_token ?? account.access_token,
      refresh_token: payload.refresh_token ?? account.refresh_token,
      expires_at:
        typeof payload.expires_in === "number"
          ? Math.floor(Date.now() / 1000) + payload.expires_in
          : account.expires_at,
      token_type: payload.token_type ?? account.token_type,
      scope: payload.scope ?? account.scope,
      id_token: payload.id_token ?? account.id_token
    },
    select: {
      provider: true,
      providerAccountId: true,
      access_token: true,
      refresh_token: true,
      expires_at: true,
      token_type: true,
      scope: true,
      id_token: true
    }
  });

  return refreshedAccount satisfies LinuxDoAccountRecord;
}

async function getPersistedLinuxDoAccount(userId: string) {
  return prisma.account.findFirst({
    where: {
      userId,
      provider: "linuxdo"
    },
    orderBy: [{ updatedAt: "desc" }],
    select: {
      provider: true,
      providerAccountId: true,
      access_token: true,
      refresh_token: true,
      expires_at: true,
      token_type: true,
      scope: true,
      id_token: true
    }
  }) as Promise<LinuxDoAccountRecord | null>;
}

async function getLinuxDoAccount(userId: string, rawAccount?: SyncLinuxDoProfileOptions["account"]) {
  if (rawAccount?.provider === "linuxdo" && rawAccount.providerAccountId) {
    return {
      provider: "linuxdo",
      providerAccountId: rawAccount.providerAccountId,
      access_token: rawAccount.access_token ?? null,
      refresh_token: rawAccount.refresh_token ?? null,
      expires_at: rawAccount.expires_at ?? null,
      token_type: rawAccount.token_type ?? null,
      scope: rawAccount.scope ?? null,
      id_token: rawAccount.id_token ?? null
    } satisfies LinuxDoAccountRecord;
  }

  return getPersistedLinuxDoAccount(userId);
}

async function getValidLinuxDoAccount(userId: string, rawAccount?: SyncLinuxDoProfileOptions["account"]) {
  const account = await getLinuxDoAccount(userId, rawAccount);

  if (!account) {
    return null;
  }

  if (!account.access_token) {
    return account;
  }

  const expiresSoon =
    typeof account.expires_at === "number" &&
    account.expires_at <= Math.floor(Date.now() / 1000) + 60;

  if (!expiresSoon) {
    return account;
  }

  try {
    return await refreshLinuxDoAccessToken(account);
  } catch {
    return {
      ...account,
      expires_at: account.expires_at
    };
  }
}

async function fetchLinuxDoUserInfo(accessToken?: string | null) {
  if (!accessToken) {
    return null;
  }

  const discovery = await getLinuxDoDiscoveryDocument();

  if (!discovery.userinfo_endpoint) {
    return null;
  }

  const response = await fetch(discovery.userinfo_endpoint, {
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    cache: "no-store"
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error("linuxdo-userinfo-unauthorized");
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch linux.do userinfo: ${response.status}`);
  }

  return response.json() as Promise<LinuxDoUserInfoResponse>;
}

async function fetchLinuxDoPublicProfile(username?: string | null) {
  if (!username) {
    return null;
  }

  const response = await fetch(`${LINUX_DO_SITE_ORIGIN}/u/${encodeURIComponent(username)}.json`, {
    headers: {
      Accept: "application/json"
    },
    cache: "no-store"
  });

  if (!response.ok) {
    return null;
  }

  return response.json() as Promise<LinuxDoPublicProfileResponse>;
}

function mergeLinuxDoProfileData(
  userId: string,
  account: LinuxDoAccountRecord | null,
  rawProfile: unknown,
  userInfo: LinuxDoUserInfoResponse | null,
  publicProfile: LinuxDoPublicProfileResponse | null,
  previousProfile: LinuxDoProfileCache | null
) {
  const rawProfileRecord = rawProfile && typeof rawProfile === "object" ? (rawProfile as Record<string, unknown>) : null;
  const publicUser = publicProfile?.user;
  const username = pickString(
    userInfo?.username,
    userInfo?.login,
    rawProfileRecord?.username,
    rawProfileRecord?.login,
    publicUser?.username,
    previousProfile?.username
  );
  const now = new Date();

  return {
    userId,
    provider: "linuxdo" as const,
    providerAccountId: account?.providerAccountId ?? previousProfile?.providerAccountId ?? null,
    linuxDoUserId: pickString(
      userInfo?.sub,
      rawProfileRecord?.sub,
      pickNumber(publicUser?.id)?.toString(),
      previousProfile?.linuxDoUserId
    ),
    username,
    login: pickString(userInfo?.login, rawProfileRecord?.login, previousProfile?.login),
    displayName: pickString(
      userInfo?.name,
      rawProfileRecord?.name,
      publicUser?.name,
      previousProfile?.displayName,
      username
    ),
    email: pickString(userInfo?.email, rawProfileRecord?.email, previousProfile?.email),
    avatarUrl: pickString(
      resolveLinuxDoAvatarUrl(userInfo?.avatar_url),
      resolveLinuxDoAvatarUrl(userInfo?.avatar_template),
      resolveLinuxDoAvatarUrl(
        pickString(rawProfileRecord?.avatar_url, rawProfileRecord?.avatar_template, rawProfileRecord?.picture)
      ),
      resolveLinuxDoAvatarUrl(pickString(publicUser?.avatar_template, publicUser?.avatar_url)),
      previousProfile?.avatarUrl
    ),
    avatarTemplate: pickString(
      userInfo?.avatar_template,
      rawProfileRecord?.avatar_template,
      publicUser?.avatar_template,
      previousProfile?.avatarTemplate
    ),
    localAvatarPath: previousProfile?.localAvatarPath ?? null,
    title: pickString(publicUser?.title, previousProfile?.title),
    trustLevel: pickNumber(userInfo?.trust_level, publicUser?.trust_level, previousProfile?.trustLevel),
    badgeCount: pickNumber(publicUser?.badge_count, previousProfile?.badgeCount),
    groups: Array.isArray(publicUser?.groups)
      ? publicUser.groups
          .filter((group) => pickString(group?.name, group?.display_name))
          .map((group) => ({
            id: pickNumber(group?.id),
            name: pickString(group?.name, group?.display_name) ?? "linuxdo-group",
            displayName: pickString(group?.display_name)
          }))
      : previousProfile?.groups ?? [],
    website: pickString(publicUser?.website, previousProfile?.website),
    bioRaw: pickString(publicUser?.bio_raw, previousProfile?.bioRaw),
    profileUrl: username ? `${LINUX_DO_SITE_ORIGIN}/u/${encodeURIComponent(username)}` : previousProfile?.profileUrl ?? null,
    active: pickBoolean(userInfo?.active, publicUser?.active, previousProfile?.active),
    silenced: pickBoolean(userInfo?.silenced, publicUser?.silenced, previousProfile?.silenced),
    syncedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + PROFILE_CACHE_TTL_MS).toISOString(),
    avatarDownloadedAt: previousProfile?.avatarDownloadedAt ?? null
  } satisfies LinuxDoProfileCache;
}

async function cacheLinuxDoAvatar(
  userId: string,
  remoteUrl: string | null,
  previousProfile: LinuxDoProfileCache | null
) {
  if (!remoteUrl) {
    return previousProfile?.localAvatarPath ?? null;
  }

  const previousLocalAvatarPath = previousProfile?.localAvatarPath ?? null;
  const previousAvatarDownloadedAt = previousProfile?.avatarDownloadedAt ?? null;
  const previousAvatarIsFresh =
    previousLocalAvatarPath &&
    previousAvatarDownloadedAt &&
    new Date(previousAvatarDownloadedAt).getTime() + AVATAR_CACHE_TTL_MS > Date.now() &&
    (await fileExists(getAvatarAbsolutePath(previousLocalAvatarPath)));

  if (previousAvatarIsFresh) {
    return previousLocalAvatarPath;
  }

  const response = await fetch(remoteUrl, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Failed to download linux.do avatar: ${response.status}`);
  }

  const mimeType = response.headers.get("content-type")?.split(";")[0].trim() ?? "";
  const extension =
    (mimeType === "image/png" && ".png") ||
    (mimeType === "image/webp" && ".webp") ||
    (mimeType === "image/gif" && ".gif") ||
    (mimeType === "image/jpeg" && ".jpg") ||
    path.extname(new URL(remoteUrl).pathname) ||
    ".png";
  const fileName = `${sanitizeForFileName(userId)}${extension}`;
  const absolutePath = path.join(avatarDirectory, fileName);
  const buffer = Buffer.from(await response.arrayBuffer());

  await ensureCacheDirectories();
  await writeFile(absolutePath, buffer);

  if (previousLocalAvatarPath && previousLocalAvatarPath !== `${AVATAR_CACHE_PREFIX}${fileName}`) {
    await unlink(getAvatarAbsolutePath(previousLocalAvatarPath)).catch(() => undefined);
  }

  return `${AVATAR_CACHE_PREFIX}${fileName}`;
}

async function persistLinuxDoSessionCache(cache: LinuxDoSessionCache) {
  await writeJsonFile(getSessionCachePath(cache.userId), cache);
}

async function persistLinuxDoProfileCache(cache: LinuxDoProfileCache) {
  await writeJsonFile(getProfileCachePath(cache.userId), cache);
}

async function syncUserRecordFromLinuxDoProfile(userId: string, profile: LinuxDoProfileCache) {
  if (!profile.localAvatarPath && !profile.displayName) {
    return;
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      image: true
    }
  });

  if (!currentUser) {
    return;
  }

  const shouldSyncImage =
    Boolean(profile.localAvatarPath) &&
    (!currentUser.image ||
      currentUser.image.startsWith(AVATAR_CACHE_PREFIX) ||
      currentUser.image.includes("linux.do") ||
      currentUser.image === profile.avatarUrl);
  const shouldSyncName = !currentUser.name && Boolean(profile.displayName);

  if (!shouldSyncImage && !shouldSyncName) {
    return;
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(shouldSyncName ? { name: profile.displayName } : {}),
      ...(shouldSyncImage ? { image: profile.localAvatarPath } : {})
    }
  });
}

function buildLinuxDoSessionCache(
  userId: string,
  account: LinuxDoAccountRecord | null,
  profile: LinuxDoProfileCache | null,
  status: LinuxDoSessionStatus
) {
  const now = new Date().toISOString();

  return {
    userId,
    provider: "linuxdo" as const,
    providerAccountId: account?.providerAccountId ?? profile?.providerAccountId ?? null,
    linuxDoUserId: profile?.linuxDoUserId ?? null,
    username: profile?.username ?? null,
    tokenExpiresAt: toIsoString(typeof account?.expires_at === "number" ? account.expires_at * 1000 : null),
    hasRefreshToken: Boolean(account?.refresh_token),
    status,
    lastValidatedAt: now,
    lastSyncAt: profile?.syncedAt ?? null
  } satisfies LinuxDoSessionCache;
}

export async function readLinuxDoProfileCache(userId: string) {
  return readJsonFile<LinuxDoProfileCache>(getProfileCachePath(userId));
}

export async function readLinuxDoSessionCache(userId: string) {
  return readJsonFile<LinuxDoSessionCache>(getSessionCachePath(userId));
}

export async function markLinuxDoSessionSignedOut(userId: string) {
  const existing = await readLinuxDoSessionCache(userId);

  if (!existing || !isLinuxDoSessionCacheValid(existing)) {
    return;
  }

  await persistLinuxDoSessionCache({
    ...existing,
    status: SESSION_STATUS.signedOut,
    lastValidatedAt: new Date().toISOString()
  });
}

export async function syncLinuxDoProfileCache({
  userId,
  account: rawAccount,
  profile: rawProfile
}: SyncLinuxDoProfileOptions) {
  const previousProfile = await readLinuxDoProfileCache(userId);
  const account = await getValidLinuxDoAccount(userId, rawAccount);

  if (!account) {
    if (previousProfile) {
      await persistLinuxDoSessionCache(buildLinuxDoSessionCache(userId, null, previousProfile, SESSION_STATUS.reauthRequired));
    }

    return previousProfile;
  }

  try {
    const userInfo = await fetchLinuxDoUserInfo(account.access_token);
    const username = pickString(
      userInfo?.username,
      userInfo?.login,
      rawProfile && typeof rawProfile === "object" ? (rawProfile as Record<string, unknown>).username : null,
      rawProfile && typeof rawProfile === "object" ? (rawProfile as Record<string, unknown>).login : null,
      previousProfile?.username
    );
    const publicProfile = await fetchLinuxDoPublicProfile(username);
    const mergedProfile = mergeLinuxDoProfileData(userId, account, rawProfile, userInfo, publicProfile, previousProfile);
    const localAvatarPath = await cacheLinuxDoAvatar(userId, mergedProfile.avatarUrl, previousProfile);
    const completeProfile = {
      ...mergedProfile,
      localAvatarPath,
      avatarDownloadedAt: localAvatarPath ? new Date().toISOString() : mergedProfile.avatarDownloadedAt
    } satisfies LinuxDoProfileCache;

    await Promise.all([
      persistLinuxDoProfileCache(completeProfile),
      persistLinuxDoSessionCache(buildLinuxDoSessionCache(userId, account, completeProfile, SESSION_STATUS.active)),
      syncUserRecordFromLinuxDoProfile(userId, completeProfile)
    ]);

    return completeProfile;
  } catch (error) {
    const status =
      error instanceof Error &&
      (error.message === "linuxdo-userinfo-unauthorized" ||
        (typeof account.expires_at === "number" && account.expires_at <= Math.floor(Date.now() / 1000)))
        ? SESSION_STATUS.reauthRequired
        : SESSION_STATUS.expired;

    const fallbackProfile =
      previousProfile ??
      mergeLinuxDoProfileData(userId, account, rawProfile, null, null, null);

    await Promise.all([
      persistLinuxDoProfileCache(fallbackProfile),
      persistLinuxDoSessionCache(buildLinuxDoSessionCache(userId, account, fallbackProfile, status))
    ]);

    return fallbackProfile;
  }
}

export async function getLinuxDoProfileSnapshot(userId: string) {
  const currentProfile = await readLinuxDoProfileCache(userId);
  const currentSession = await readLinuxDoSessionCache(userId);
  const cachedAvatarExists =
    currentProfile?.localAvatarPath ? await fileExists(getAvatarAbsolutePath(currentProfile.localAvatarPath)) : false;
  const shouldRefresh =
    !currentProfile ||
    isExpired(currentProfile.expiresAt) ||
    !cachedAvatarExists ||
    currentSession?.status === SESSION_STATUS.reauthRequired;
  const profile = shouldRefresh ? await syncLinuxDoProfileCache({ userId }) : currentProfile;
  const session = (await readLinuxDoSessionCache(userId)) ?? currentSession;
  const finalAvatarExists =
    profile?.localAvatarPath ? await fileExists(getAvatarAbsolutePath(profile.localAvatarPath)) : false;

  return profile || session
    ? {
        profile,
        session,
        needsReauth: session?.status === SESSION_STATUS.reauthRequired,
        avatarCacheFresh:
          Boolean(profile?.localAvatarPath) &&
          Boolean(profile?.avatarDownloadedAt) &&
          new Date(profile!.avatarDownloadedAt!).getTime() + AVATAR_CACHE_TTL_MS > Date.now() &&
          finalAvatarExists
      }
    : null;
}

export async function getLinuxDoCacheFileInfo(userId: string) {
  const [profilePathExists, sessionPathExists] = await Promise.all([
    fileExists(getProfileCachePath(userId)),
    fileExists(getSessionCachePath(userId))
  ]);

  return {
    profileCachePath: profilePathExists ? getProfileCachePath(userId) : null,
    sessionCachePath: sessionPathExists ? getSessionCachePath(userId) : null
  };
}

export async function getLinuxDoAvatarAgeMs(publicPath?: string | null) {
  if (!publicPath) {
    return null;
  }

  try {
    const info = await stat(getAvatarAbsolutePath(publicPath));
    return Date.now() - info.mtimeMs;
  } catch {
    return null;
  }
}
