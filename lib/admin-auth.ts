import { getCurrentUser, requireAdmin } from "@/lib/auth";

export async function getAdminSession() {
  const user = await getCurrentUser();

  if (!user || user.role !== "ADMIN") {
    return null;
  }

  return {
    username: user.name ?? user.email ?? user.id
  };
}

export async function requireAdminSession() {
  const user = await requireAdmin();

  return {
    username: user.name ?? user.email ?? user.id
  };
}

