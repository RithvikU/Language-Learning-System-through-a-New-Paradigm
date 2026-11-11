import { GalleryHorizontalIcon, LayoutGridIcon, ListPlusIcon, TableIcon } from "lucide-react";
import type { PresentationMode } from "../types.ts";
import { BuildUpMode } from "./build-up-mode.tsx";
import { FocusMode } from "./focus-mode.tsx";
import { OverviewMode } from "./overview-mode.tsx";
import { WordsMode } from "./words-mode.tsx";

/**
 * The available "tastes". Order here is the order in the switcher; the first
 * entry is the fallback when a saved preference no longer exists.
 * To add a taste: write a component taking `PresentationModeProps`, add it here.
 */
export const presentationModes: readonly [PresentationMode, ...PresentationMode[]] = [
  {
    id: "words",
    label: "Word grid",
    description: "See every word in a numbered grid; click one to play its clip.",
    icon: TableIcon,
    render: (props) => <WordsMode {...props} />,
  },
  {
    id: "focus",
    label: "One at a time",
    description: "Show one word at a time; step forward when ready.",
    icon: GalleryHorizontalIcon,
    render: (props) => <FocusMode {...props} />,
  },
  {
    id: "overview",
    label: "All at once",
    description: "See every word together; open any one to look closer.",
    icon: LayoutGridIcon,
    render: (props) => <OverviewMode {...props} />,
  },
  {
    id: "build-up",
    label: "Build up",
    description: "Add one word at a time while the earlier ones stay on screen.",
    icon: ListPlusIcon,
    render: (props) => <BuildUpMode {...props} />,
  },
];

export function resolvePresentationMode(id: string): PresentationMode {
  return presentationModes.find((mode) => mode.id === id) ?? presentationModes[0];
}
