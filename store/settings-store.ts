"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { clamp } from "@/lib/utils";
import type { HighlightMode, ThemeMode, UserSettings } from "@/types";

interface SettingsState extends UserSettings {
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setFontScale: (value: number) => void;
  setLineHeight: (value: number) => void;
  toggleKeyboard: () => void;
  toggleFingerHints: () => void;
  toggleHandZones: () => void;
  setHighlightMode: (value: HighlightMode) => void;
  toggleFocusMode: () => void;
  setDailyGoalMinutes: (value: number) => void;
  toggleSound: () => void;
  setSoundVolume: (value: number) => void;
  toggleBgm: () => void;
}

const defaults: UserSettings = {
  theme: "light",
  fontScale: 1,
  lineHeight: 1.9,
  showKeyboard: true,
  showFingerHints: true,
  showHandZones: true,
  highlightMode: "char",
  focusMode: false,
  dailyGoalMinutes: 20,
  soundEnabled: false,
  soundVolume: 0.5,
  bgmEnabled: false
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => ({ theme: state.theme === "light" ? "dark" : "light" })),
      setFontScale: (fontScale) => set({ fontScale }),
      setLineHeight: (lineHeight) => set({ lineHeight }),
      toggleKeyboard: () => set((state) => ({ showKeyboard: !state.showKeyboard })),
      toggleFingerHints: () => set((state) => ({ showFingerHints: !state.showFingerHints })),
      toggleHandZones: () => set((state) => ({ showHandZones: !state.showHandZones })),
      setHighlightMode: (highlightMode) => set({ highlightMode }),
      toggleFocusMode: () => set((state) => ({ focusMode: !state.focusMode })),
      setDailyGoalMinutes: (dailyGoalMinutes) => set({ dailyGoalMinutes }),
      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
      setSoundVolume: (soundVolume) => set({ soundVolume: clamp(soundVolume, 0, 1) }),
      toggleBgm: () => set((state) => ({ bgmEnabled: !state.bgmEnabled }))
    }),
    {
      name: "zensdazi.settings"
    }
  )
);
