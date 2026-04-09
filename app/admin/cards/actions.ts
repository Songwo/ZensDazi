"use server";

import { redirect } from "next/navigation";

import { createAccessCardForAdmin, setAccessCardActiveState } from "@/lib/account-center";
import { requireAdmin } from "@/lib/auth";

function getString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function getInt(formData: FormData, key: string) {
  const value = Number(formData.get(key) ?? 0);
  return Number.isFinite(value) ? value : 0;
}

export async function createAccessCardAction(formData: FormData) {
  const admin = await requireAdmin();
  const result = await createAccessCardForAdmin(admin.id, {
    title: getString(formData, "title"),
    description: getString(formData, "description"),
    customCode: getString(formData, "customCode"),
    creditAmount: getInt(formData, "creditAmount"),
    vipDays: getInt(formData, "vipDays"),
    maxRedemptions: getInt(formData, "maxRedemptions"),
    expiresAt: getString(formData, "expiresAt")
  });

  if (!result.ok) {
    redirect(`/admin/cards?error=${encodeURIComponent(result.message)}`);
  }

  redirect("/admin/cards?created=1");
}

export async function toggleAccessCardAction(formData: FormData) {
  await requireAdmin();

  const cardId = getString(formData, "cardId");
  const nextState = getString(formData, "nextState") === "1";

  if (!cardId) {
    redirect("/admin/cards");
  }

  await setAccessCardActiveState(cardId, nextState);
  redirect("/admin/cards?toggled=1");
}
