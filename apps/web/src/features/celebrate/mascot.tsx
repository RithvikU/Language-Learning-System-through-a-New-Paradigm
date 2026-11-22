import { cn } from "@mh/ui/lib/utils";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCheer } from "./cheer.ts";

/** Confetti pieces: angle (deg), distance factor, and hue. */
const CONFETTI = [
  [-170, 1, 245],
  [-145, 0.8, 65],
  [-120, 1, 295],
  [-95, 0.85, 355],
  [-70, 1, 155],
  [-45, 0.8, 65],
  [-20, 1, 245],
  [5, 0.75, 355],
  [175, 0.75, 155],
  [-160, 0.6, 295],
  [-35, 0.6, 30],
  [-110, 0.55, 30],
] as const;

/**
 * "Koda", the wolf mascot who cheers learners on in each stage's banner.
 * Decorative: the words are also announced politely for screen readers.
 */
export function WolfBuddy({ className }: { className?: string }) {
  const shown = useCheer((state) => state.current);

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn("relative flex shrink-0 items-center", className)}>
        <AnimatePresence mode="popLayout">
          {shown && (
            <motion.p
              key={shown.id}
              role="status"
              initial={{ opacity: 0, x: 10, scale: 0.85 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className="absolute z-20 rounded-2xl bg-white px-3 py-1.5 text-sm font-extrabold whitespace-nowrap text-foreground shadow-md ring-1 ring-black/10 max-sm:top-full max-sm:right-0 max-sm:mt-1 max-sm:rounded-tr-sm sm:right-full sm:mr-2 sm:rounded-r-sm dark:bg-card"
            >
              {shown.text}
            </motion.p>
          )}
        </AnimatePresence>
        <div className="relative size-20 sm:size-24">
          <Confetti id={shown?.id} big={false} />
          <motion.div
            key={shown?.id ?? "idle"}
            aria-hidden
            animate={shown ? { y: [0, -14, 0], rotate: [0, -6, 6, 0] } : { y: [0, -3, 0] }}
            transition={
              shown
                ? { duration: 0.55, ease: "easeOut" }
                : { duration: 3, repeat: Infinity, ease: "easeInOut" }
            }
            className="size-full"
          >
            <Wolf happy={shown != null} />
          </motion.div>
        </div>
      </div>
    </MotionConfig>
  );
}

export function Confetti({ id, big }: { id: number | undefined; big: boolean }) {
  const pieces = big ? CONFETTI : CONFETTI.slice(0, 6);
  return (
    <AnimatePresence>
      {id != null &&
        pieces.map(([angle, far, hue], i) => {
          const reach = (big ? 120 : 56) * far;
          const rad = (angle * Math.PI) / 180;
          return (
            <motion.span
              key={`${id}-${i}`}
              aria-hidden
              initial={{ opacity: 1, x: 0, y: 0, scale: 0.5 }}
              animate={{
                opacity: 0,
                x: Math.cos(rad) * reach,
                y: Math.sin(rad) * reach,
                scale: 1,
                rotate: big ? 220 : 90,
              }}
              transition={{ duration: big ? 1.4 : 0.8, ease: "easeOut" }}
              style={{ background: `oklch(0.68 0.19 ${hue})` }}
              className={cn(
                "absolute top-1/2 left-1/2",
                big ? "-mt-1.5 -ml-1 h-3 w-2 rounded-sm" : "-mt-1 -ml-1 size-2 rounded-full",
              )}
            />
          );
        })}
    </AnimatePresence>
  );
}

/**
 * Koda's avatar: bold cartoon outlines, rich cobalt-indigo coat, bright cream
 * husky mask, expressive brows, glossy eyes, and a sporty red bandana with a
 * gold star tag so the character pops clearly against any banner colour.
 */
export function Wolf({ happy = false, className }: { happy?: boolean; className?: string }) {
  const outline = "oklch(0.2 0.045 258)";
  const coatDark = "oklch(0.35 0.11 258)";
  const coatMain = "oklch(0.47 0.125 255)";
  const coatHighlight = "oklch(0.58 0.115 252)";
  const cream = "oklch(0.985 0.008 95)";
  const earInner = "oklch(0.73 0.15 22)";
  const bandana = "oklch(0.58 0.21 25)";
  const gold = "oklch(0.84 0.17 85)";

  return (
    <svg viewBox="0 0 120 120" className={cn("size-full drop-shadow-md", className)} aria-hidden>
      {/* Sporty red bandana & gold star medal at the neck */}
      <path
        d="M34 94 L60 115 L86 94 Q60 100 34 94 Z"
        fill={bandana}
        stroke={outline}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="107" r="5.5" fill={gold} stroke={outline} strokeWidth="2.4" />

      {/* Pointed wolf ears with bold dark outline */}
      <path
        d="M21 54 L25 9 L55 31 Z"
        fill={coatDark}
        stroke={outline}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      <path
        d="M99 54 L95 9 L65 31 Z"
        fill={coatDark}
        stroke={outline}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      <path d="M29 44 L31 19 L47 32 Z" fill={earInner} />
      <path d="M91 44 L89 19 L73 32 Z" fill={earInner} />

      {/* Main head & fluffy double cheek ruffs */}
      <path
        d="M60 19 C84 19 99 35 101 57 L114 67 L102 73 L109 82 L94 84 C87 98 74 104 60 104 C46 104 33 98 26 84 L11 82 L18 73 L6 67 L19 57 C21 35 36 19 60 19 Z"
        fill={coatMain}
        stroke={outline}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />

      {/* Forehead crest highlight */}
      <path d="M48 25 Q60 21 72 25 Q66 33 60 36 Q54 33 48 25 Z" fill={coatHighlight} />

      {/* Husky cream face mask & brow markings */}
      <path
        d="M60 36 C65 49 84 52 87 72 C85 91 74 101 60 101 C46 101 35 91 33 72 C36 52 55 49 60 36 Z"
        fill={cream}
      />
      <ellipse cx="45" cy="46" rx="5.5" ry="3.2" transform="rotate(-14 45 46)" fill={cream} />
      <ellipse cx="75" cy="46" rx="5.5" ry="3.2" transform="rotate(14 75 46)" fill={cream} />

      {/* Confident expressive eyebrows */}
      <path
        d={happy ? "M35 49 Q44 43 52 48" : "M36 50 Q44 45 52 49"}
        stroke={outline}
        strokeWidth="3.2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d={happy ? "M85 49 Q76 43 68 48" : "M84 50 Q76 45 68 49"}
        stroke={outline}
        strokeWidth="3.2"
        fill="none"
        strokeLinecap="round"
      />

      {/* Eyes */}
      {happy ? (
        <g stroke={outline} strokeWidth="3.8" fill="none" strokeLinecap="round">
          <path d="M37 61 Q44 52 51 61" />
          <path d="M69 61 Q76 52 83 61" />
        </g>
      ) : (
        <g>
          <ellipse cx="44" cy="60" rx="6.2" ry="6.8" fill={outline} />
          <ellipse cx="76" cy="60" rx="6.2" ry="6.8" fill={outline} />
          <circle cx="46.2" cy="57.6" r="2.3" fill="white" />
          <circle cx="78.2" cy="57.6" r="2.3" fill="white" />
          <circle cx="42.2" cy="62.5" r="1.1" fill="white" opacity="0.85" />
          <circle cx="74.2" cy="62.5" r="1.1" fill="white" opacity="0.85" />
        </g>
      )}

      {/* Rosy cheeks */}
      <ellipse cx="36.5" cy="74" rx="5.2" ry="3.5" fill="oklch(0.76 0.14 20)" opacity="0.65" />
      <ellipse cx="83.5" cy="74" rx="5.2" ry="3.5" fill="oklch(0.76 0.14 20)" opacity="0.65" />

      {/* Sculpted glossy nose */}
      <path
        d="M51 73 Q60 69 69 73 Q67 81 60 82.5 Q53 81 51 73 Z"
        fill={outline}
        stroke={outline}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <ellipse cx="58" cy="73.8" rx="3.8" ry="1.4" fill="white" opacity="0.45" />

      {/* Mouth */}
      {happy ? (
        <g strokeLinejoin="round">
          <path
            d="M48 85 Q60 99 72 85 Z"
            fill="oklch(0.46 0.17 22)"
            stroke={outline}
            strokeWidth="2.8"
          />
          <path d="M53.5 90 Q60 97.5 66.5 90 Z" fill="oklch(0.72 0.16 18)" />
        </g>
      ) : (
        <path
          d="M60 82.5 V86.5 M51.5 87.5 Q55.8 92 60 87.5 Q64.2 92 68.5 87.5"
          stroke={outline}
          strokeWidth="2.8"
          fill="none"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
