"use client";

import { useEffect } from "react";

interface ShortcutHandlers {
  enabled?: boolean;
  onRestart?: () => void;
  onPauseToggle?: () => void;
  onOpenPalette?: () => void;
}

export function useKeyboardShortcuts({
  enabled = true,
  onRestart,
  onPauseToggle,
  onOpenPalette
}: ShortcutHandlers) {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenPalette?.();
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        onPauseToggle?.();
        return;
      }

      if (event.key === "Tab") {
        event.preventDefault();
        onRestart?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [enabled, onOpenPalette, onPauseToggle, onRestart]);
}
