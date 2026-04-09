"use server";

import { revalidatePath } from "next/cache";

import {
  disableUserTwoFactor,
  enableUserTwoFactor,
  generateUserTwoFactorSecret,
  redeemAccessCardForUser,
  updateUserPassword,
  updateUserProfile
} from "@/lib/account-center";
import { saveAvatarFileForUser } from "@/lib/avatar-storage";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function updateProfileAction(input: {
  name: string;
  email: string;
  image?: string;
  headline?: string;
  bio?: string;
}) {
  const user = await requireUser();
  const result = await updateUserProfile(user.id, input);

  if (result.ok) {
    revalidatePath("/me");
  }

  return result;
}

export async function updatePasswordAction(input: {
  currentPassword?: string;
  newPassword: string;
}) {
  const user = await requireUser();
  return updateUserPassword(user.id, input);
}

export async function generateTwoFactorSecretAction() {
  const user = await requireUser();
  const result = await generateUserTwoFactorSecret(user.id);

  if (result.ok) {
    revalidatePath("/me");
  }

  return result;
}

export async function enableTwoFactorAction(input: { code: string }) {
  const user = await requireUser();
  const result = await enableUserTwoFactor(user.id, input.code);

  if (result.ok) {
    revalidatePath("/me");
  }

  return result;
}

export async function disableTwoFactorAction(input: { code: string }) {
  const user = await requireUser();
  const result = await disableUserTwoFactor(user.id, input.code);

  if (result.ok) {
    revalidatePath("/me");
  }

  return result;
}

export async function redeemAccessCardAction(input: { code: string }) {
  const user = await requireUser();
  const result = await redeemAccessCardForUser(user.id, input.code);

  if (result.ok) {
    revalidatePath("/me");
  }

  return result;
}

export async function uploadAvatarAction(formData: FormData) {
  const user = await requireUser();
  const file = formData.get("avatar");

  if (!(file instanceof File)) {
    return {
      ok: false as const,
      message: "请选择头像文件。"
    };
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      image: true
    }
  });

  const image = await saveAvatarFileForUser(user.id, file, currentUser?.image);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      image
    }
  });

  revalidatePath("/me");

  return {
    ok: true as const,
    message: "头像已上传。",
    image
  };
}
