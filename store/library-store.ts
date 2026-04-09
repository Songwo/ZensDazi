"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface LibraryState {
  favoriteIds: string[];
  recentArticleIds: string[];
  toggleFavorite: (articleId: string) => void;
  pushRecent: (articleId: string) => void;
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set) => ({
      favoriteIds: [],
      recentArticleIds: [],
      toggleFavorite: (articleId) =>
        set((state) => ({
          favoriteIds: state.favoriteIds.includes(articleId)
            ? state.favoriteIds.filter((id) => id !== articleId)
            : [articleId, ...state.favoriteIds]
        })),
      pushRecent: (articleId) =>
        set((state) => ({
          recentArticleIds: [articleId, ...state.recentArticleIds.filter((id) => id !== articleId)].slice(0, 8)
        }))
    }),
    {
      name: "zensdazi.library"
    }
  )
);
