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
      presentationMode: "words",
      setPresentationMode: (presentationMode) => set({ presentationMode }),
    }),
    {
      name: "mh.preferences",
      // v3 made "words" (the word grid) the default; reset earlier saved choices to it.
      version: 3,
      migrate: (persisted) => ({
        ...(persisted as PreferencesState),
        presentationMode: "words",
      }),
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
