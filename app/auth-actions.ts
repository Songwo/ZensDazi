"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";

import { signIn, signOut } from "@/auth";
import { getCurrentUser } from "@/lib/auth";
import { getPublicAuthProviderAvailability } from "@/lib/auth-providers";
import { markLinuxDoSessionSignedOut } from "@/lib/linuxdo-cache";
import { isDatabaseAvailable } from "@/lib/prisma";
import { getSuperAdminConfig } from "@/lib/superadmin-auth";
import {
  registerPasswordUser,
  type UserCredentialLoginReason,
  type UserCredentialRegisterReason,
  validateUserCredentialsLogin
} from "@/lib/user-credentials";

function redirectToLogin(error: string) {
  redirect(`/login?error=${error}`);
}

function redirectToAdminLogin(error: string) {
  redirect(`/admin/login?error=${error}`);
}

async function ensureAuthDatabaseAvailable(destination: "login" | "admin") {
  if (await isDatabaseAvailable()) {
    return;
  }

  if (destination === "admin") {
    redirectToAdminLogin("unavailable");
  }

  redirectToLogin("service-unavailable");
}

function mapLoginError(reason: UserCredentialLoginReason) {
  switch (reason) {
    case "missing":
      return "login-missing";
    case "blocked":
      return "login-blocked";
    case "unavailable":
      return "service-unavailable";
    case "two-factor-required":
      return "login-two-factor";
    case "two-factor-invalid":
      return "login-two-factor-invalid";
    default:
      return "login-invalid";
  }
}

function mapRegisterError(reason: UserCredentialRegisterReason) {
  switch (reason) {
    case "missing":
      return "register-missing";
    case "invalid-email":
      return "register-invalid-email";
    case "password-too-short":
      return "register-password-short";
    case "blocked":
      return "register-blocked";
    case "unavailable":
      return "service-unavailable";
    default:
      return "register-email-taken";
  }
}

export async function signInWithGitHubAction() {
  if (!getPublicAuthProviderAvailability().github) {
    redirectToLogin("oauth-unavailable");
  }

  await ensureAuthDatabaseAvailable("login");
  await signIn("github", { redirectTo: "/me" });
}

export async function signInWithLinuxDoAction() {
  if (!getPublicAuthProviderAvailability().linuxdo) {
    redirectToLogin("oauth-unavailable");
  }

  await ensureAuthDatabaseAvailable("login");
  await signIn("linuxdo", { redirectTo: "/me" });
}

export async function signInWithAdminCredentialsAction(formData: FormData) {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!getSuperAdminConfig()) {
    redirect("/admin/login?error=config");
  }

  if (!username || !password) {
    redirect("/admin/login?error=missing");
  }

  await ensureAuthDatabaseAvailable("admin");

  try {
    await signIn("admin-credentials", {
      username,
      password,
      redirectTo: "/admin/articles"
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/admin/login?error=credentials");
    }

    throw error;
  }
}

export async function signInWithPasswordAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const twoFactorCode = String(formData.get("twoFactorCode") ?? "").trim();

  await ensureAuthDatabaseAvailable("login");

  const result = await validateUserCredentialsLogin({
    email,
    password,
    twoFactorCode
  });

  if (!result.ok) {
    redirectToLogin(mapLoginError(result.reason));
  }

  try {
    await signIn("user-credentials", {
      email,
      password,
      twoFactorCode,
      redirectTo: "/me"
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirectToLogin("login-invalid");
    }

    throw error;
  }
}

export async function registerWithPasswordAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  await ensureAuthDatabaseAvailable("login");

  const result = await registerPasswordUser({
    name,
    email,
    password
  });

  if (!result.ok) {
    redirectToLogin(mapRegisterError(result.reason));
  }

  try {
    await signIn("user-credentials", {
      email,
      password,
      redirectTo: "/me?welcome=1"
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirectToLogin("login-invalid");
    }

    throw error;
  }
}

export async function signOutAction() {
  const user = await getCurrentUser();

  if (user?.id) {
    await markLinuxDoSessionSignedOut(user.id).catch(() => undefined);
  }

  await signOut({ redirectTo: "/" });
}
