import { create } from "zustand";
import { allRows, api, errorText } from "./api";
import type { GymBootstrap, GymUserAffiliation } from "./types";

export interface AnnouncementDraft {
  title: string;
  body: string;
}

interface TrainerState {
  accountId: string | null;
  gyms: GymBootstrap[];
  selectedGymId: string | null;
  gymsStatus: "idle" | "loading" | "ready" | "error";
  gymsError: string | null;
  requestEpoch: number;
  drafts: Record<string, AnnouncementDraft>;
  sentConfirmation: Record<string, { recipientCount: number; sentAt: string }>;
  permissionNotice: string | null;

  loadGyms: (accountId: string) => Promise<void>;
  selectGym: (gymId: string) => void;
  setDraft: (accountId: string, gymId: string, draft: AnnouncementDraft) => void;
  clearDraft: (accountId: string, gymId: string) => void;
  setSentConfirmation: (
    accountId: string,
    gymId: string,
    recipientCount: number,
  ) => void;
  setPermissionNotice: (notice: string | null) => void;
  resetAll: () => void;
}

export function scopeKey(accountId: string, gymId: string): string {
  return `${accountId}:${gymId}`;
}

export const useTrainerStore = create<TrainerState>((set, get) => ({
  accountId: null,
  gyms: [],
  selectedGymId: null,
  gymsStatus: "idle",
  gymsError: null,
  requestEpoch: 0,
  drafts: {},
  sentConfirmation: {},
  permissionNotice: null,

  loadGyms: async (accountId: string) => {
    const nextEpoch = get().requestEpoch + 1;
    set({
      accountId,
      gymsStatus: "loading",
      gymsError: null,
      requestEpoch: nextEpoch,
    });

    try {
      const affiliations = await allRows<GymUserAffiliation>("/me/gyms");
      if (get().requestEpoch !== nextEpoch || get().accountId !== accountId) {
        return;
      }

      const eligibleLinks = affiliations.filter(
        (a) => a.status === "ACTIVE" && a.roles.includes("TRAINER"),
      );

      const bootstraps = await Promise.all(
        eligibleLinks.map((a) =>
          api.get<GymBootstrap>(`/me/gyms/${a.gymId}/bootstrap`, {
            cache: "no-store",
          }),
        ),
      );

      if (get().requestEpoch !== nextEpoch || get().accountId !== accountId) {
        return;
      }

      const activeTrainerGyms = bootstraps.filter(
        (b) => b.access.status === "ACTIVE" && b.access.roles.includes("TRAINER"),
      );

      const currentSelected = get().selectedGymId;
      const validSelected = activeTrainerGyms.some((b) => b.gym.id === currentSelected)
        ? currentSelected
        : (activeTrainerGyms[0]?.gym.id ?? null);

      set({
        gyms: activeTrainerGyms,
        selectedGymId: validSelected,
        gymsStatus: "ready",
        gymsError: null,
      });
    } catch (err) {
      if (get().requestEpoch !== nextEpoch || get().accountId !== accountId) {
        return;
      }
      set({
        gymsStatus: "error",
        gymsError: errorText(err),
      });
    }
  },

  selectGym: (gymId: string) => {
    const prev = get().selectedGymId;
    if (prev === gymId) return;
    set((state) => ({
      selectedGymId: gymId,
      requestEpoch: state.requestEpoch + 1,
      // Clear old gym's drafts and transient notices immediately on switch.
      drafts: {},
      sentConfirmation: {},
      permissionNotice: null,
    }));
  },

  setDraft: (accountId, gymId, draft) => {
    const key = scopeKey(accountId, gymId);
    set((state) => ({
      drafts: { ...state.drafts, [key]: draft },
    }));
  },

  clearDraft: (accountId, gymId) => {
    const key = scopeKey(accountId, gymId);
    set((state) => {
      const next = { ...state.drafts };
      delete next[key];
      return { drafts: next };
    });
  },

  setSentConfirmation: (accountId, gymId, recipientCount) => {
    const key = scopeKey(accountId, gymId);
    set((state) => ({
      sentConfirmation: {
        ...state.sentConfirmation,
        [key]: { recipientCount, sentAt: new Date().toISOString() },
      },
    }));
  },

  setPermissionNotice: (notice) => set({ permissionNotice: notice }),

  resetAll: () => {
    set((state) => ({
      accountId: null,
      gyms: [],
      selectedGymId: null,
      gymsStatus: "idle",
      gymsError: null,
      requestEpoch: state.requestEpoch + 1,
      drafts: {},
      sentConfirmation: {},
      permissionNotice: null,
    }));
  },
}));
