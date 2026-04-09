import type { KeySuggestion } from "@/types";

export const keyboardRows = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="],
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'"],
  ["Z", "X", "C", "V", "B", "N", "M", ",", ".", "/"],
  ["SPACE"]
] as const;

const leftKeys = new Set(["1", "2", "3", "4", "5", "Q", "W", "E", "R", "T", "A", "S", "D", "F", "G", "Z", "X", "C", "V", "B"]);
const rightKeys = new Set(["6", "7", "8", "9", "0", "Y", "U", "I", "O", "P", "H", "J", "K", "L", "N", "M", ";", "'", "[", "]", ",", ".", "/", "-", "="]);

const keyMap: Record<string, string> = {
  " ": "SPACE",
  "\n": "ENTER",
  ",": ",",
  ".": ".",
  "/": "/",
  ";": ";",
  "'": "'",
  "[": "[",
  "]": "]",
  "-": "-",
  "=": "=",
  "\\": "\\",
  "`": "`"
};

export function getKeySuggestion(char: string | null): KeySuggestion | null {
  if (!char) {
    return null;
  }

  if (/[\u3400-\u9fff]/.test(char) || /[，。！？；：“”‘’（）《》、]/.test(char)) {
    return {
      label: "IME",
      display: "输入法上屏",
      isImeProxy: true
    };
  }

  const normalized = /^[a-z]$/i.test(char) ? char.toUpperCase() : keyMap[char] ?? char.toUpperCase();
  const hand = normalized === "SPACE" ? "thumb" : leftKeys.has(normalized) ? "left" : rightKeys.has(normalized) ? "right" : undefined;
  const row =
    normalized === "SPACE"
      ? "space"
      : "1234567890-=".includes(normalized)
        ? "number"
        : "QWERTYUIOP[]".includes(normalized)
          ? "top"
          : "ASDFGHJKL;'".includes(normalized)
            ? "home"
            : "ZXCVBNM,./".includes(normalized)
              ? "bottom"
              : undefined;

  return {
    label: normalized,
    display: normalized === "SPACE" ? "Space" : normalized,
    hand,
    row
  };
}
