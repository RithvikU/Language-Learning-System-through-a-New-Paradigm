import { t } from "@/app/i18n.ts";
import {
  BookOpenIcon,
  CupSodaIcon,
  FlameIcon,
  LanguagesIcon,
  ListOrderedIcon,
  type LucideIcon,
  MessageSquareTextIcon,
  MicIcon,
  PuzzleIcon,
  SparklesIcon,
  TrophyIcon,
} from "lucide-react";

/**
 * Small achievements, earned from progress the app already keeps:
 * right answers, and stages finished.
 */
export interface Badge {
  id: string;
  name: string;
  /** How to earn it, shown while it is still locked. */
  how: string;
  hue: number;
  icon: LucideIcon;
  earned: (p: { completed: readonly string[]; rightAnswers: number }) => boolean;
}

const stageDone = (level: number) => (p: { completed: readonly string[] }) =>
  p.completed.some((key) => key.endsWith(`:${level}`));

export const BADGES: Badge[] = [
  {
    id: "first-right",
    get name() {
      return t("First answer");
    },
    get how() {
      return t("Get an answer right");
    },
    hue: 165,
    icon: SparklesIcon,
    earned: (p) => p.rightAnswers >= 1,
  },
  {
    id: "stage-1",
    get name() {
      return t("Learner");
    },
    get how() {
      return t("Finish Stage 1");
    },
    hue: 245,
    icon: BookOpenIcon,
    earned: stageDone(1),
  },
  {
    id: "stage-2",
    get name() {
      return t("Translator");
    },
    get how() {
      return t("Finish Stage 2");
    },
    hue: 58,
    icon: LanguagesIcon,
    earned: stageDone(2),
  },
  {
    id: "stage-3",
    get name() {
      return t("Matcher");
    },
    get how() {
      return t("Finish Stage 3");
    },
    hue: 288,
    icon: PuzzleIcon,
    earned: stageDone(3),
  },
  {
    id: "stage-4",
    get name() {
      return t("Chef");
    },
    get how() {
      return t("Finish Stage 4");
    },
    hue: 192,
    icon: ListOrderedIcon,
    earned: stageDone(4),
  },
  {
    id: "stage-5",
    get name() {
      return t("Phrase maker");
    },
    get how() {
      return t("Finish Stage 5");
    },
    hue: 148,
    icon: MessageSquareTextIcon,
    earned: stageDone(5),
  },
  {
    id: "stage-6",
    get name() {
      return t("Speaker");
    },
    get how() {
      return t("Finish Stage 6");
    },
    hue: 28,
    icon: MicIcon,
    earned: stageDone(6),
  },
  {
    id: "stage-7",
    get name() {
      return t("Milkshake chef");
    },
    get how() {
      return t("Finish Stage 7");
    },
    hue: 108,
    icon: CupSodaIcon,
    earned: stageDone(7),
  },
  {
    id: "right-25",
    get name() {
      return t("On fire");
    },
    get how() {
      return t("Get 25 answers right");
    },
    hue: 30,
    icon: FlameIcon,
    earned: (p) => p.rightAnswers >= 25,
  },
  {
    id: "all-stages",
    get name() {
      return t("Champion");
    },
    get how() {
      return t("Finish all seven stages");
    },
    hue: 85,
    icon: TrophyIcon,
    earned: (p) => [1, 2, 3, 4, 5, 6, 7].every((n) => stageDone(n)(p)),
  },
];
