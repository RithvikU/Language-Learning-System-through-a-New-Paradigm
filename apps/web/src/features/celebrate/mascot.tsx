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
 * "Koda", the wolf who cheers learners on. It lives in each stage's banner:
 * on a right answer it hops and says something kind. A finished stage gets
 * a bigger celebration in the middle of the screen (StageCelebration).
 * Decorative: the words are also announced politely for screen readers.
 */
export function WolfBuddy({ className }: { className?: string }) {
  const current = useCheer((state) => state.current);
  const shown = current?.kind === "right" ? current : null;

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
              className="absolute z-20 rounded-2xl bg-white px-3 py-1.5 text-sm font-extrabold whitespace-nowrap text-foreground shadow-md max-sm:top-full max-sm:right-0 max-sm:mt-1 max-sm:rounded-tr-sm sm:right-full sm:mr-2 sm:rounded-r-sm dark:bg-card"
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

/** A finished stage: a big Koda pops up mid-screen with confetti, then goes. */
export function StageCelebration() {
  const current = useCheer((state) => state.current);
  const shown = current?.kind === "stage" ? current : null;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {shown && (
          <motion.div
            key={shown.id}
            role="status"
            initial={{ opacity: 0, scale: 0.6, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="pointer-events-none fixed inset-x-0 top-1/2 z-50 mx-auto flex w-fit -translate-y-1/2 flex-col items-center gap-3 rounded-[2rem] bg-card/95 px-10 py-7 shadow-2xl ring-1 ring-black/5 backdrop-blur dark:ring-white/10"
          >
            <div className="relative size-36 sm:size-44">
              <Confetti id={shown.id} big />
              <motion.div
                animate={{ y: [0, -24, 0, -12, 0], rotate: [0, -8, 8, -4, 0] }}
                transition={{ duration: 1.1, ease: "easeOut", delay: 0.15 }}
                className="size-full"
              >
                <Wolf happy />
              </motion.div>
            </div>
            <p className="font-display text-2xl font-extrabold">{shown.text}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

function Confetti({ id, big }: { id: number | undefined; big: boolean }) {
  const pieces = big ? CONFETTI : CONFETTI.slice(0, 6);
  return (
    <AnimatePresence>
      {id != null &&
        pieces.map(([angle, far, hue], i) => {
          const reach = (big ? 130 : 56) * far;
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
              style={{ background: `oklch(0.75 0.16 ${hue})` }}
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
 * Koda's face, drawn from simple shapes: pointed ears, a grey-blue head with
 * fur tufts at the cheeks, and a light mask down to the muzzle. Happy = closed
 * smiling eyes and an open grin.
 */
export function Wolf({ happy = false, className }: { happy?: boolean; className?: string }) {
  const ink = "oklch(0.25 0.02 250)";
  const fur = "oklch(0.62 0.04 250)";
  const dark = "oklch(0.5 0.04 250)";
  const light = "oklch(0.96 0.01 250)";
  return (
    <svg viewBox="0 0 120 120" className={cn("size-full drop-shadow-md", className)} aria-hidden>
      {/* Ears. */}
      <path d="M20 56 L28 8 L56 34 Z" fill={dark} strokeLinejoin="round" />
      <path d="M100 56 L92 8 L64 34 Z" fill={dark} strokeLinejoin="round" />
      <path d="M29 44 L32 20 L46 34 Z" fill="oklch(0.8 0.06 20)" />
      <path d="M91 44 L88 20 L74 34 Z" fill="oklch(0.8 0.06 20)" />
      {/* Head, with fur tufts at the cheeks. */}
      <path
        d="M60 22C84 22 99 38 101 60L113 72L98 76C92 96 77 106 60 106C43 106 28 96 22 76L7 72L19 60C21 38 36 22 60 22Z"
        fill={fur}
      />
      {/* Light mask from the forehead down to the muzzle. */}
      <path
        d="M60 38C65 50 80 58 84 76C82 94 71 103 60 103C49 103 38 94 36 76C40 58 55 50 60 38Z"
        fill={light}
      />
      {/* Eyes. */}
      {happy ? (
        <g stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round">
          <path d="M38 60q6-7 12 0" />
          <path d="M70 60q6-7 12 0" />
        </g>
      ) : (
        <g>
          <ellipse cx="44" cy="60" rx="5" ry="5.5" fill={ink} />
          <ellipse cx="76" cy="60" rx="5" ry="5.5" fill={ink} />
          <circle cx="45.8" cy="58" r="1.6" fill="white" />
          <circle cx="77.8" cy="58" r="1.6" fill="white" />
        </g>
      )}
      {/* Cheeks. */}
      <circle cx="40" cy="78" r="4.5" fill="oklch(0.8 0.08 20)" opacity="0.5" />
      <circle cx="80" cy="78" r="4.5" fill="oklch(0.8 0.08 20)" opacity="0.5" />
      {/* Nose. */}
      <path d="M52 76Q60 72 68 76Q66 83 60 84Q54 83 52 76Z" fill={ink} />
      {/* Mouth. */}
      {happy ? (
        <g strokeLinejoin="round">
          <path d="M50 88Q60 100 70 88Z" fill="oklch(0.5 0.14 20)" stroke={ink} strokeWidth="2.5" />
          <path d="M55 92Q60 99 65 92" fill="oklch(0.72 0.14 15)" />
        </g>
      ) : (
        <path
          d="M60 84v4M53 90q3.5 3 7 0q3.5 3 7 0"
          stroke={ink}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
