import { uniqueId } from "@/lib/utils";
import type { HistoryRecord, SessionProgress } from "@/types";

const ACTIVE_SESSION_KEY = "zensdazi.active-session";

export function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}

export function removeFromStorage(key: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(key);
}

export function saveActiveSession(session: SessionProgress) {
  saveToStorage(ACTIVE_SESSION_KEY, session);
}

export function loadActiveSession() {
  return loadFromStorage<SessionProgress | null>(ACTIVE_SESSION_KEY, null);
}

export function clearActiveSession() {
  removeFromStorage(ACTIVE_SESSION_KEY);
}

export function createHistoryRecordId() {
  return uniqueId("record");
}

export function buildBestRecordKey(record: Pick<HistoryRecord, "articleId" | "mode" | "preset">) {
  return `${record.articleId}:${record.mode}:${record.preset}`;
}
