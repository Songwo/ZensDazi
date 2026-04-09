"use client";

import { create } from "zustand";

interface SessionUiState {
  latestRecordId: string | null;
  quickSwitchOpen: boolean;
  setLatestRecordId: (value: string | null) => void;
  setQuickSwitchOpen: (value: boolean) => void;
}

export const useSessionStore = create<SessionUiState>((set) => ({
  latestRecordId: null,
  quickSwitchOpen: false,
  setLatestRecordId: (latestRecordId) => set({ latestRecordId }),
  setQuickSwitchOpen: (quickSwitchOpen) => set({ quickSwitchOpen })
}));
