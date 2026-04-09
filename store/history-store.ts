"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { buildBestRecordKey } from "@/lib/persistence";
import type { HistoryRecord } from "@/types";

interface HistoryState {
  records: HistoryRecord[];
  bestByKey: Record<string, number>;
  addRecord: (record: HistoryRecord) => HistoryRecord;
  deleteRecord: (id: string) => void;
  getRecord: (id: string) => HistoryRecord | null;
  clearAll: () => void;
}

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set, get) => ({
      records: [],
      bestByKey: {},
      addRecord: (record) => {
        const key = buildBestRecordKey(record);
        const currentBest = get().bestByKey[key] ?? 0;
        const brokeBest = record.cpm > currentBest;
        const finalRecord = { ...record, brokeBest };

        set((state) => ({
          records: [finalRecord, ...state.records].slice(0, 120),
          bestByKey: {
            ...state.bestByKey,
            [key]: Math.max(currentBest, record.cpm)
          }
        }));

        return finalRecord;
      },
      deleteRecord: (id) =>
        set((state) => ({
          records: state.records.filter((record) => record.id !== id)
        })),
      getRecord: (id) => get().records.find((record) => record.id === id) ?? null,
      clearAll: () => set({ records: [], bestByKey: {} })
    }),
    {
      name: "zensdazi.history"
    }
  )
);
