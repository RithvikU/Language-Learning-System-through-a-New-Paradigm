import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Learner preferences, persisted locally. Kept deliberately small and
 * serializable so it can later be synced to a user profile on the backend.
 */
interface PreferencesState {
  /** Id of the preferred presentation mode ("taste"); see presentation/modes/registry. */
  presentationMode: string;
  setPresentationMode: (modeId: string) => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      presentationMode: "overview",
      setPresentationMode: (presentationMode) => set({ presentationMode }),
    }),
    {
      name: "mh.preferences",
      // v2 made "overview" the default; reset earlier saved choices to it.
      version: 2,
      migrate: (persisted) => ({
        ...(persisted as PreferencesState),
        presentationMode: "overview",
      }),
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
