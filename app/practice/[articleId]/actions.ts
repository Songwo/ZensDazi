"use server";

import { requireUser } from "@/lib/auth";
import { createTypingRecordForUser } from "@/lib/typing-records";
import type { SessionCompletePayload, TypingMode } from "@/types";

export async function saveTypingRecordAction(input: {
  articleId: string;
  mode: TypingMode;
  payload: SessionCompletePayload;
}) {
  const user = await requireUser();

  return createTypingRecordForUser(user.id, input.articleId, input.mode, input.payload);
}
