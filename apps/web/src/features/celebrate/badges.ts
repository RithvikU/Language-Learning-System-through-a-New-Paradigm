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
    name: "First answer",
    how: "Get an answer right",
    hue: 165,
    icon: SparklesIcon,
    earned: (p) => p.rightAnswers >= 1,
  },
  {
    id: "stage-1",
    name: "Learner",
    how: "Finish Stage 1",
    hue: 245,
    icon: BookOpenIcon,
    earned: stageDone(1),
  },
  {
    id: "stage-2",
    name: "Translator",
    how: "Finish Stage 2",
    hue: 58,
    icon: LanguagesIcon,
    earned: stageDone(2),
  },
  {
    id: "stage-3",
    name: "Matcher",
    how: "Finish Stage 3",
    hue: 288,
    icon: PuzzleIcon,
    earned: stageDone(3),
  },
  {
    id: "stage-4",
    name: "Chef",
    how: "Finish Stage 4",
    hue: 192,
    icon: ListOrderedIcon,
    earned: stageDone(4),
  },
  {
    id: "stage-5",
    name: "Phrase maker",
    how: "Finish Stage 5",
    hue: 148,
    icon: MessageSquareTextIcon,
    earned: stageDone(5),
  },
  {
    id: "stage-6",
    name: "Speaker",
    how: "Finish Stage 6",
    hue: 28,
    icon: MicIcon,
    earned: stageDone(6),
  },
  {
    id: "stage-7",
    name: "Milkshake chef",
    how: "Finish Stage 7",
    hue: 108,
    icon: CupSodaIcon,
    earned: stageDone(7),
  },
  {
    id: "right-25",
    name: "On fire",
    how: "Get 25 answers right",
    hue: 30,
    icon: FlameIcon,
    earned: (p) => p.rightAnswers >= 25,
  },
  {
    id: "all-stages",
    name: "Champion",
    how: "Finish all seven stages",
    hue: 85,
    icon: TrophyIcon,
    earned: (p) => [1, 2, 3, 4, 5, 6, 7].every((n) => stageDone(n)(p)),
  },
];
