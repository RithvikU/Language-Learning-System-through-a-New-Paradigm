import { t } from "@/app/i18n.ts";
import type { GameMishapKind, GameSceneState } from "@mh/core";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

const SCENE_ORDER: readonly GameSceneState[] = [
  "start",
  "defrosted",
  "fruit-prepped",
  "tub-opened",
  "ice-cream-in",
  "milk-in",
  "sugar-in",
  "lid-closed",
  "plugged-in",
  "blended",
  "served",
];

function atLeast(current: GameSceneState, target: GameSceneState): boolean {
  return SCENE_ORDER.indexOf(current) >= SCENE_ORDER.indexOf(target);
}

/**
 * Wordless visual comedy kitchen scene!
 *
 * Every step uses exaggerated cartoon props, motion, and dashed trajectory
 * arrows — with ZERO text labels inside the illustration — so learners read
 * the visual gag and pick the English verb command themselves.
 */
export function MilkshakeScene({
  scene,
  mishap,
  celebrating,
}: {
  scene: GameSceneState;
  mishap: GameMishapKind | null;
  celebrating: boolean;
}) {
  const isFrozen = scene === "start";
  const stepPrepFruit = scene === "defrosted" && !mishap;
  const stepOpenTub = scene === "fruit-prepped" && !mishap;
  const stepScrape = scene === "tub-opened" && !mishap;
  const stepPourMilk = scene === "ice-cream-in" && !mishap;
  const stepUnscrewSugar = scene === "milk-in" && !mishap;
  const stepCloseLid = scene === "sugar-in" && !mishap;
  const stepPlugIn = scene === "lid-closed" && !mishap;
  const stepPushBlend = scene === "plugged-in" && !mishap;
  const stepServe = scene === "blended" && !mishap;

  const fruitSliced = atLeast(scene, "fruit-prepped");
  const fruitInBlender = atLeast(scene, "tub-opened");
  const tubOpen = atLeast(scene, "tub-opened");
  const scoopsInBlender = atLeast(scene, "ice-cream-in");
  const milkInBlender = atLeast(scene, "milk-in");
  const sugarAdded = atLeast(scene, "sugar-in");
  const lidClosed = atLeast(scene, "lid-closed") && scene !== "served" && mishap !== "splat";
  const pluggedIn = scene === "plugged-in" || scene === "blended";
  const blended = atLeast(scene, "blended");
  const served = scene === "served";

  const ink = "oklch(0.27 0.03 255)";
  const accent = "oklch(0.62 0.2 42)";

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative overflow-hidden rounded-3xl border border-black/5 bg-[oklch(0.97_0.02_75)] shadow-inner dark:border-white/10 dark:bg-[oklch(0.24_0.03_260)]">
        <svg
          role="img"
          aria-label={t("Milkshake kitchen counter scene")}
          viewBox="0 0 680 315"
          className="block h-auto w-full select-none"
        >
          <defs>
            <clipPath id="pitcher-interior">
              <path d="M294 102 L386 102 L376 206 Q340 212 304 206 Z" />
            </clipPath>
            <clipPath id="glass-interior">
              <path d="M556 152 L608 152 L601 236 Q582 241 563 236 Z" />
            </clipPath>
          </defs>

          {/* Soft pastel kitchen backsplash */}
          <g aria-hidden="true" opacity="0.45">
            <line x1="0" y1="80" x2="680" y2="80" stroke="oklch(0.88 0.03 75)" strokeWidth="2" />
            <line x1="0" y1="155" x2="680" y2="155" stroke="oklch(0.88 0.03 75)" strokeWidth="2" />
            <rect x="44" y="24" width="98" height="36" rx="12" fill="oklch(0.93 0.04 190)" />
            <circle cx="66" cy="42" r="8" fill="oklch(0.84 0.09 80)" />
            <rect x="84" y="37" width="42" height="10" rx="5" fill="oklch(0.82 0.07 210)" />
          </g>

          {/* Chef Koda behind the counter */}
          <motion.g
            animate={
              mishap
                ? { x: [0, -5, 5, -4, 0], y: [0, 3, 0] }
                : celebrating || served
                  ? { y: [0, -10, 0] }
                  : { y: [0, -2, 0] }
            }
            transition={
              mishap
                ? { duration: 0.4 }
                : celebrating || served
                  ? { duration: 0.55, ease: "easeOut" }
                  : { duration: 3, repeat: Infinity, ease: "easeInOut" }
            }
          >
            <ChefWolf
              x={208}
              y={58}
              happy={celebrating || served}
              shocked={mishap != null}
              splatted={mishap === "splat"}
            />
          </motion.g>

          {/* Wall Electrical Socket */}
          <g transform="translate(492, 118)">
            {stepPlugIn && (
              <motion.rect
                x="-8"
                y="-8"
                width="58"
                height="70"
                rx="16"
                fill="oklch(0.9 0.16 85 / 0.35)"
                stroke={accent}
                strokeWidth="3"
                strokeDasharray="6 4"
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
                style={{ transformOrigin: "21px 27px" }}
              />
            )}
            <rect
              x="0"
              y="0"
              width="42"
              height="54"
              rx="10"
              fill="oklch(0.99 0.005 85)"
              stroke={ink}
              strokeWidth="2.5"
            />
            <rect x="13" y="13" width="4" height="10" rx="2" fill={ink} />
            <rect x="25" y="13" width="4" height="10" rx="2" fill={ink} />
            <circle cx="21" cy="34" r="3.5" fill={ink} />
            {pluggedIn && <circle cx="34" cy="10" r="4.2" fill="oklch(0.72 0.18 150)" />}
            {/* Cartoon lightning sparks around socket on Step 8 */}
            {stepPlugIn && (
              <motion.g
                fill="oklch(0.84 0.18 85)"
                stroke={ink}
                strokeWidth="1.6"
                animate={{ scale: [0.9, 1.15, 0.9], opacity: [0.75, 1, 0.75] }}
                transition={{ duration: 0.9, repeat: Infinity }}
                style={{ transformOrigin: "21px -8px" }}
              >
                <path d="M18 -24 L10 -10 H19 L14 2 L28 -13 H19 Z" />
              </motion.g>
            )}
          </g>

          {/* Wooden Kitchen Countertop */}
          <rect x="0" y="236" width="680" height="79" fill="oklch(0.86 0.06 68)" />
          <rect x="0" y="236" width="680" height="12" fill="oklch(0.79 0.07 65)" />
          <line x1="0" y1="236" x2="680" y2="236" stroke={ink} strokeWidth="2.5" />

          {/* 1. Ice Cream Tub (far left) — GIANT SHIVERING ICE BLOCK on Step 1! */}
          <motion.g
            animate={
              isFrozen
                ? { x: [-2.2, 2.2, -2.2] }
                : stepScrape
                  ? { scale: [1, 1.05, 1] }
                  : { x: 0, scale: 1 }
            }
            transition={
              isFrozen
                ? { duration: 0.28, repeat: Infinity, ease: "easeInOut" }
                : { duration: 1.3, repeat: Infinity, ease: "easeInOut" }
            }
            style={{ transformOrigin: "82px 205px" }}
          >
            <g transform="translate(36, 170)">
              {/* Melted water puddle right after defrosting */}
              {!isFrozen && !tubOpen && (
                <ellipse cx="46" cy="70" rx="48" ry="6" fill="oklch(0.82 0.11 230 / 0.55)" />
              )}

              {/* Towering pink swirl of ice cream when tub is open */}
              {tubOpen && (
                <path
                  d="M12 22 Q28 -10 46 -4 Q66 -12 80 22 Z"
                  fill="oklch(0.88 0.11 10)"
                  stroke={ink}
                  strokeWidth="2.5"
                />
              )}

              {/* Tub body */}
              <path
                d="M8 22 L84 22 L76 68 L16 68 Z"
                fill="oklch(0.95 0.06 355)"
                stroke={ink}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <rect x="22" y="36" width="48" height="16" rx="8" fill="oklch(0.84 0.12 355)" />

              {/* Tub Lid: rattling wildly on Step 3, popped off on Step 4+ */}
              <motion.g
                animate={
                  tubOpen
                    ? { x: -24, y: 36, rotate: -38 }
                    : stepOpenTub
                      ? { y: [0, -9, 0], rotate: [-6, 6, -6] }
                      : mishap === "closed-tub"
                        ? { y: [0, -6, 0] }
                        : { x: 0, y: 0, rotate: 0 }
                }
                transition={
                  stepOpenTub
                    ? { duration: 0.75, repeat: Infinity, ease: "easeInOut" }
                    : { type: "spring", stiffness: 260, damping: 20 }
                }
                style={{ transformOrigin: "46px 18px" }}
              >
                <rect
                  x="4"
                  y="13"
                  width="84"
                  height="11"
                  rx="5.5"
                  fill="oklch(0.74 0.14 355)"
                  stroke={ink}
                  strokeWidth="2.5"
                />
              </motion.g>

              {/* EXAGGERATED GIANT TRANSLUCENT ICE CUBE ENCASING THE ENTIRE TUB (Step 1) */}
              {(isFrozen || mishap === "frozen") && (
                <g>
                  {/* Back ice aura */}
                  <rect
                    x="-14"
                    y="-16"
                    width="120"
                    height="90"
                    rx="14"
                    fill="oklch(0.84 0.11 230 / 0.58)"
                    stroke="oklch(0.58 0.15 235)"
                    strokeWidth="3"
                  />
                  {/* Glossy diagonal ice reflections */}
                  <path
                    d="M-2 60 L44 -8 M22 66 L70 -6 M58 64 L92 14"
                    stroke="white"
                    strokeWidth="5"
                    strokeLinecap="round"
                    opacity="0.65"
                  />
                  {/* Hanging icicles along the top edge of the ice block */}
                  <path
                    d="M-8 -14 L0 8 L8 -14 L15 2 L22 -14 M72 -14 L80 6 L88 -14 L95 10 L102 -14"
                    fill="oklch(0.92 0.07 230)"
                    stroke="oklch(0.58 0.15 235)"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  {/* Floating snowflakes */}
                  {[
                    [-18, -28],
                    [48, -34],
                    [108, -24],
                  ].map(([sx, sy], idx) => (
                    <g
                      key={idx}
                      transform={`translate(${sx}, ${sy})`}
                      stroke="oklch(0.6 0.16 235)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    >
                      <line x1="-7" y1="0" x2="7" y2="0" />
                      <line x1="0" y1="-7" x2="0" y2="7" />
                      <line x1="-5" y1="-5" x2="5" y2="5" />
                      <line x1="-5" y1="5" x2="5" y2="-5" />
                    </g>
                  ))}
                </g>
              )}

              {/* Hovering shiny silver ice-cream scoop on Step 4 */}
              {stepScrape && (
                <motion.g
                  animate={{ y: [0, -9, 0], rotate: [-18, 8, -18] }}
                  transition={{ duration: 1.05, repeat: Infinity, ease: "easeInOut" }}
                  style={{ transformOrigin: "54px -18px" }}
                >
                  {/* Scoop bowl */}
                  <circle
                    cx="46"
                    cy="-16"
                    r="13"
                    fill="oklch(0.88 0.02 245)"
                    stroke={ink}
                    strokeWidth="2.5"
                  />
                  {/* Handle */}
                  <path
                    d="M56 -22 L88 -46"
                    stroke="oklch(0.58 0.14 30)"
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                  <path d="M56 -22 L88 -46" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
                </motion.g>
              )}
            </g>
          </motion.g>

          {/* 2. Cutting Board & Exaggerated Fruit + Hovering Chef Knife (Step 2) */}
          <g transform="translate(142, 214)">
            <rect
              x="0"
              y="12"
              width="104"
              height="12"
              rx="6"
              fill="oklch(0.78 0.08 75)"
              stroke={ink}
              strokeWidth="2.5"
            />
            {!fruitInBlender && !fruitSliced && (
              <motion.g
                animate={stepPrepFruit ? { scale: [1.18, 1.28, 1.18] } : { scale: 1 }}
                transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                style={{ transformOrigin: "52px 4px" }}
              >
                {/* Big unpeeled banana with curly peel flaps */}
                <path
                  d="M8 10 Q38 -18 72 6 Q44 18 8 10 Z"
                  fill="oklch(0.88 0.16 92)"
                  stroke={ink}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {stepPrepFruit && (
                  <path
                    d="M18 2 Q8 -12 2 -4 M22 4 Q16 -14 28 -10"
                    fill="none"
                    stroke="oklch(0.82 0.16 90)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}
                {/* Plump whole strawberry with green leafy crown */}
                <path
                  d="M78 -8 C92 -8 96 10 84 15 C72 10 70 -8 78 -8 Z"
                  fill="oklch(0.63 0.21 22)"
                  stroke={ink}
                  strokeWidth="2.3"
                />
                <path
                  d="M76 -9 L84 -14 L89 -8"
                  fill="none"
                  stroke="oklch(0.68 0.17 145)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </motion.g>
            )}

            {/* Hovering Cartoon Chef Knife chopping motion over fruit on Step 2 */}
            {stepPrepFruit && (
              <motion.g
                animate={{ y: [0, -14, 0], rotate: [-16, 6, -16] }}
                transition={{ duration: 0.85, repeat: Infinity, ease: "easeInOut" }}
                style={{ transformOrigin: "78px -32px" }}
              >
                {/* Blade */}
                <path
                  d="M22 -34 L72 -34 L72 -14 Q42 -12 22 -34 Z"
                  fill="oklch(0.93 0.015 245)"
                  stroke={ink}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {/* Knife Handle */}
                <rect
                  x="72"
                  y="-36"
                  width="24"
                  height="9"
                  rx="4"
                  fill="oklch(0.45 0.08 55)"
                  stroke={ink}
                  strokeWidth="2.4"
                />
              </motion.g>
            )}

            {/* Sliced banana coins & berry halves (hopping eagerly on Step 3!) */}
            {!fruitInBlender && fruitSliced && (
              <motion.g
                animate={stepOpenTub ? { y: [0, -6, 0] } : { y: 0 }}
                transition={{ duration: 0.85, repeat: Infinity, ease: "easeInOut" }}
              >
                {[16, 32, 48].map((cx) => (
                  <circle
                    key={cx}
                    cx={cx}
                    cy="5"
                    r="7.5"
                    fill="oklch(0.93 0.12 92)"
                    stroke={ink}
                    strokeWidth="2.2"
                  />
                ))}
                {[68, 84].map((cx) => (
                  <circle
                    key={cx}
                    cx={cx}
                    cy="5"
                    r="7"
                    fill="oklch(0.65 0.2 22)"
                    stroke={ink}
                    strokeWidth="2.2"
                  />
                ))}
              </motion.g>
            )}
          </g>

          {/* Electrical Cord & Levitating Plug on Step 8 */}
          {pluggedIn ? (
            <g>
              <path
                d="M386 226 C432 232, 468 188, 513 152"
                fill="none"
                stroke={ink}
                strokeWidth="4"
                strokeLinecap="round"
              />
              <rect x="505" y="144" width="16" height="14" rx="3" fill={ink} />
            </g>
          ) : (
            <motion.g
              animate={
                stepPlugIn
                  ? { y: [0, -14, 0], rotate: [-8, -2, -8] }
                  : mishap === "unplugged"
                    ? { rotate: [0, -8, 8, -5, 0] }
                    : { y: 0, rotate: 0 }
              }
              transition={
                stepPlugIn
                  ? { duration: 0.95, repeat: Infinity, ease: "easeInOut" }
                  : { duration: 0.45 }
              }
              style={{ transformOrigin: "386px 226px" }}
            >
              <path
                d="M386 226 C418 232, 434 212, 452 218"
                fill="none"
                stroke={ink}
                strokeWidth="4"
                strokeLinecap="round"
              />
              <g transform="translate(450, 209) rotate(-18)">
                <rect x="0" y="0" width="18" height="14" rx="3.5" fill={ink} />
                <line x1="18" y1="4" x2="26" y2="4" stroke={ink} strokeWidth="2.8" />
                <line x1="18" y1="10" x2="26" y2="10" stroke={ink} strokeWidth="2.8" />
              </g>
            </motion.g>
          )}

          {/* 3. Centerpiece Blender */}
          <motion.g
            animate={
              scene === "blended"
                ? { x: [0, -2, 2, -1.5, 1.5, 0] }
                : mishap === "splat"
                  ? { x: [0, -6, 6, -4, 4, 0] }
                  : { x: 0 }
            }
            transition={{ duration: 0.45 }}
          >
            <path
              d="M382 116 H402 Q412 116 412 128 V178 Q412 190 400 190 H378"
              fill="none"
              stroke="oklch(0.82 0.04 230)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M382 116 H402 Q412 116 412 128 V178 Q412 190 400 190 H378"
              fill="none"
              stroke={ink}
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            <path
              d="M292 100 L388 100 L378 208 Q340 214 302 208 Z"
              fill="oklch(0.97 0.015 225 / 0.82)"
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />

            <g clipPath="url(#pitcher-interior)">
              {milkInBlender && !blended && (
                <motion.rect
                  initial={{ y: 210 }}
                  animate={{ y: 128 }}
                  transition={{ duration: 0.45, ease: "easeOut" }}
                  x="288"
                  width="104"
                  height="94"
                  fill="oklch(0.99 0.01 90)"
                />
              )}

              {fruitInBlender && !blended && (
                <g>
                  <circle
                    cx="318"
                    cy="196"
                    r="8"
                    fill="oklch(0.91 0.13 92)"
                    stroke={ink}
                    strokeWidth="2"
                  />
                  <circle
                    cx="338"
                    cy="198"
                    r="7.5"
                    fill="oklch(0.65 0.2 22)"
                    stroke={ink}
                    strokeWidth="2"
                  />
                  <circle
                    cx="358"
                    cy="195"
                    r="8"
                    fill="oklch(0.91 0.13 92)"
                    stroke={ink}
                    strokeWidth="2"
                  />
                  <circle
                    cx="328"
                    cy="184"
                    r="7"
                    fill="oklch(0.65 0.2 22)"
                    stroke={ink}
                    strokeWidth="2"
                  />
                </g>
              )}

              {scoopsInBlender && !blended && (
                <g>
                  <circle
                    cx="326"
                    cy="168"
                    r="16"
                    fill="oklch(0.92 0.08 12)"
                    stroke={ink}
                    strokeWidth="2.2"
                  />
                  <circle
                    cx="353"
                    cy="166"
                    r="15"
                    fill="oklch(0.96 0.04 85)"
                    stroke={ink}
                    strokeWidth="2.2"
                  />
                </g>
              )}

              {sugarAdded && !blended && (
                <g fill="oklch(0.78 0.12 80)">
                  <circle cx="318" cy="142" r="3" />
                  <circle cx="335" cy="138" r="3" />
                  <circle cx="352" cy="144" r="3" />
                  <circle cx="364" cy="139" r="3" />
                </g>
              )}

              {blended && (
                <motion.g
                  initial={{ opacity: 0.5 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.35 }}
                >
                  <rect
                    x="288"
                    y={served ? 192 : 116}
                    width="104"
                    height="100"
                    fill="oklch(0.84 0.12 8)"
                  />
                  {!served && (
                    <>
                      <ellipse cx="340" cy="116" rx="44" ry="6" fill="oklch(0.92 0.07 8)" />
                      <path
                        d="M312 148 Q340 160 366 146 M318 172 Q342 182 362 170"
                        fill="none"
                        stroke="oklch(0.94 0.06 8)"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </>
                  )}
                </motion.g>
              )}
            </g>

            {/* Hovering Wooden Mixing Spoon above pitcher on Step 6 */}
            {stepUnscrewSugar && (
              <motion.g
                animate={{ x: [-8, 8, -8], y: [0, -6, 0] }}
                transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
              >
                <line
                  x1="340"
                  y1="44"
                  x2="340"
                  y2="92"
                  stroke="oklch(0.68 0.11 65)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <ellipse
                  cx="340"
                  cy="94"
                  rx="8"
                  ry="11"
                  fill="oklch(0.74 0.11 68)"
                  stroke={ink}
                  strokeWidth="2.2"
                />
              </motion.g>
            )}

            {/* Open-top sloshing droplets warning when lid is still off on Step 7! */}
            {stepCloseLid && (
              <motion.g
                fill="oklch(0.99 0.01 90)"
                stroke={ink}
                strokeWidth="2"
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 0.85, repeat: Infinity, ease: "easeInOut" }}
              >
                <circle cx="316" cy="92" r="5" />
                <circle cx="340" cy="86" r="6" />
                <circle cx="364" cy="92" r="5" />
              </motion.g>
            )}

            <g stroke={ink} strokeWidth="2" strokeLinecap="round" opacity="0.45">
              <line x1="306" y1="126" x2="316" y2="126" />
              <line x1="308" y1="150" x2="318" y2="150" />
              <line x1="310" y1="174" x2="320" y2="174" />
            </g>

            {/* Blender Lid — hopping dramatically on Step 7 when it needs closing! */}
            <motion.g
              animate={
                lidClosed
                  ? { x: 0, y: 0, rotate: 0 }
                  : stepCloseLid
                    ? { x: -58, y: [132, 114, 132], rotate: [-18, -6, -18] }
                    : { x: -58, y: 132, rotate: -18 }
              }
              transition={
                stepCloseLid
                  ? { duration: 0.85, repeat: Infinity, ease: "easeInOut" }
                  : { type: "spring", stiffness: 280, damping: 22 }
              }
            >
              <rect
                x="286"
                y="88"
                width="108"
                height="14"
                rx="7"
                fill="oklch(0.58 0.11 195)"
                stroke={ink}
                strokeWidth="2.8"
              />
              <rect
                x="326"
                y="78"
                width="28"
                height="12"
                rx="5"
                fill="oklch(0.76 0.09 195)"
                stroke={ink}
                strokeWidth="2.5"
              />
            </motion.g>

            {/* Blender Motor Base */}
            <path
              d="M298 208 L382 208 L392 240 L288 240 Z"
              fill="oklch(0.76 0.11 195)"
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />

            {/* Giant Throbbing Push Button + Concentric Ripple Rings on Step 9! */}
            {stepPushBlend && (
              <motion.circle
                cx="340"
                cy="224"
                r="20"
                fill="oklch(0.82 0.18 145 / 0.32)"
                stroke="oklch(0.58 0.2 145)"
                strokeWidth="3"
                animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.95, 0.35, 0.95] }}
                transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
                style={{ transformOrigin: "340px 224px" }}
              />
            )}
            <motion.circle
              cx="340"
              cy="224"
              r={stepPushBlend ? 12 : 9}
              animate={stepPushBlend ? { scale: [1, 1.25, 1] } : { scale: 1 }}
              transition={{ duration: 0.75, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "340px 224px" }}
              fill={
                stepPushBlend || scene === "blended"
                  ? "oklch(0.74 0.19 148)"
                  : "oklch(0.96 0.02 90)"
              }
              stroke={ink}
              strokeWidth="2.6"
            />
          </motion.g>

          {/* 4. Sugar Jar — Exaggerated Wiggling Screw-Lid & Rotation Arrows on Step 6! */}
          <g transform="translate(476, 192)">
            <motion.g
              animate={stepUnscrewSugar ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "25px 24px" }}
            >
              <rect
                x="4"
                y="12"
                width="42"
                height="36"
                rx="9"
                fill="oklch(0.98 0.01 90)"
                stroke={ink}
                strokeWidth="2.5"
              />
              <rect x="10" y="24" width="30" height="18" rx="4" fill="oklch(0.94 0.03 85)" />
              <motion.rect
                animate={
                  sugarAdded
                    ? { x: 24, y: 26, rotate: 28 }
                    : stepUnscrewSugar
                      ? { y: [0, -7, 0], rotate: [-12, 12, -12] }
                      : { x: 0, y: 0, rotate: 0 }
                }
                transition={
                  stepUnscrewSugar
                    ? { duration: 0.75, repeat: Infinity, ease: "easeInOut" }
                    : { type: "spring", stiffness: 260, damping: 20 }
                }
                style={{ transformOrigin: "25px 8px" }}
                x="6"
                y="3"
                width="38"
                height="10"
                rx="5"
                fill="oklch(0.8 0.15 70)"
                stroke={ink}
                strokeWidth="2.5"
              />
              {/* Wordless circular twist arrow above cap on Step 6 */}
              {stepUnscrewSugar && (
                <path
                  d="M 6 -10 A 20 8 0 1 1 42 -10"
                  fill="none"
                  stroke={accent}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}
            </motion.g>
          </g>

          {/* 5. Tall Serving Glass (sparkles eagerly on Step 10!) */}
          <g>
            {served && (
              <path
                d="M588 166 L608 114"
                stroke="oklch(0.68 0.19 18)"
                strokeWidth="6"
                strokeLinecap="round"
              />
            )}
            <motion.g
              animate={stepServe ? { scale: [1, 1.07, 1] } : { scale: 1 }}
              transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "582px 195px" }}
            >
              <path
                d="M554 150 L610 150 L602 238 Q582 243 562 238 Z"
                fill="oklch(0.97 0.015 225 / 0.78)"
                stroke={stepServe ? accent : ink}
                strokeWidth={stepServe ? "3.4" : "2.8"}
                strokeLinejoin="round"
              />
            </motion.g>
            <g clipPath="url(#glass-interior)">
              {served && (
                <motion.g
                  initial={{ y: 80 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                >
                  <rect x="550" y="162" width="64" height="82" fill="oklch(0.84 0.12 8)" />
                  <ellipse cx="582" cy="162" rx="28" ry="6" fill="oklch(0.96 0.03 15)" />
                </motion.g>
              )}
            </g>
            {served && (
              <circle
                cx="556"
                cy="148"
                r="8"
                fill="oklch(0.63 0.21 22)"
                stroke={ink}
                strokeWidth="2.2"
              />
            )}
            {/* Twinkling stars around empty glass on Step 10 */}
            {stepServe && (
              <motion.g
                fill="oklch(0.82 0.17 80)"
                animate={{ scale: [0.85, 1.2, 0.85], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 0.9, repeat: Infinity }}
                style={{ transformOrigin: "582px 135px" }}
              >
                <circle cx="546" cy="138" r="4" />
                <circle cx="618" cy="136" r="4.5" />
                <circle cx="582" cy="126" r="3.5" />
              </motion.g>
            )}
          </g>

          {/* 6. Cold Milk Carton — Lifts & Tilts with Milk Droplets on Step 5! */}
          <motion.g
            animate={
              stepPourMilk
                ? { x: 590, y: [112, 102, 112], rotate: [-42, -34, -42] }
                : { x: 622, y: 168, rotate: 0 }
            }
            transition={
              stepPourMilk
                ? { duration: 1, repeat: Infinity, ease: "easeInOut" }
                : { type: "spring", stiffness: 240, damping: 20 }
            }
            opacity={milkInBlender ? 0.6 : 1}
          >
            <path
              d="M4 18 L22 4 L40 18 Z"
              fill="oklch(0.82 0.1 235)"
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <rect
              x="4"
              y="18"
              width="36"
              height="52"
              rx="4"
              fill="oklch(0.99 0.005 240)"
              stroke={ink}
              strokeWidth="2.4"
            />
            <rect x="4" y="34" width="36" height="18" fill="oklch(0.76 0.12 235)" />
            {/* Pure visual milk drop icon on carton + dripping spout drops on Step 5 */}
            <circle cx="22" cy="43" r="5" fill="white" />
            {stepPourMilk && (
              <g fill="white" stroke={ink} strokeWidth="1.8">
                <circle cx="-4" cy="10" r="4.5" />
                <circle cx="-16" cy="18" r="3.5" />
              </g>
            )}
          </motion.g>

          {/* WORDLESS BOUNCING POINTERS & DASHED ACTION ARROWS */}
          {!served && !mishap && <WordlessGuide scene={scene} color={accent} />}

          {/* Comedic Milkshake Splat & Mishap Visuals */}
          <AnimatePresence>
            {mishap === "splat" && (
              <motion.g
                key="splat-fx"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
                style={{ transformOrigin: "340px 95px" }}
              >
                <path
                  d="M316 100 C292 38, 240 24, 212 52 C250 56, 286 76, 308 102 Z"
                  fill="oklch(0.82 0.14 8)"
                  stroke={ink}
                  strokeWidth="2.5"
                />
                <path
                  d="M364 100 C390 34, 446 22, 474 56 C434 58, 396 78, 372 102 Z"
                  fill="oklch(0.82 0.14 8)"
                  stroke={ink}
                  strokeWidth="2.5"
                />
                <path
                  d="M328 98 C324 30, 356 30, 352 98 Z"
                  fill="oklch(0.86 0.12 8)"
                  stroke={ink}
                  strokeWidth="2.5"
                />
                <ellipse
                  cx="338"
                  cy="252"
                  rx="68"
                  ry="11"
                  fill="oklch(0.82 0.14 8)"
                  stroke={ink}
                  strokeWidth="2.2"
                />
                {[
                  [192, 82, 10],
                  [258, 34, 8],
                  [420, 38, 9],
                  [482, 92, 8],
                  [272, 146, 7],
                  [424, 152, 7],
                ].map(([cx, cy, r], idx) => (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="oklch(0.82 0.14 8)"
                    stroke={ink}
                    strokeWidth="2"
                  />
                ))}
              </motion.g>
            )}

            {mishap === "mess" && (
              <motion.g
                key="mess-fx"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                style={{ transformOrigin: "340px 248px" }}
              >
                <ellipse
                  cx="340"
                  cy="252"
                  rx="58"
                  ry="10"
                  fill="oklch(0.92 0.06 85)"
                  stroke={ink}
                  strokeWidth="2.2"
                />
                <circle
                  cx="268"
                  cy="250"
                  r="7"
                  fill="oklch(0.88 0.13 90)"
                  stroke={ink}
                  strokeWidth="2"
                />
                <circle
                  cx="412"
                  cy="254"
                  r="6"
                  fill="oklch(0.65 0.2 22)"
                  stroke={ink}
                  strokeWidth="2"
                />
              </motion.g>
            )}
          </AnimatePresence>
        </svg>

        {/* Wordless bold red X badge on mishap */}
        <AnimatePresence>
          {mishap && (
            <motion.div
              key={mishap}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 360, damping: 20 }}
              className="pointer-events-none absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-destructive text-xl font-black text-white shadow-lg"
              aria-hidden="true"
            >
              ✕
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

/** Pure wordless visual pointers & curved dashed trajectory arrows for each step. */
function WordlessGuide({ scene, color }: { scene: GameSceneState; color: string }) {
  const pointerAt = (x: number, y: number) => (
    <motion.path
      d={`M ${x - 12} ${y - 18} L ${x + 12} ${y - 18} L ${x} ${y} Z`}
      fill={color}
      stroke="white"
      strokeWidth="2.2"
      strokeLinejoin="round"
      animate={{ y: [0, -8, 0] }}
      transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
    />
  );

  if (scene === "start") {
    return <g aria-hidden="true">{pointerAt(82, 118)}</g>;
  }
  if (scene === "defrosted") {
    return <g aria-hidden="true">{pointerAt(194, 152)}</g>;
  }
  if (scene === "fruit-prepped") {
    return (
      <g aria-hidden="true">
        {pointerAt(82, 156)}
        <path
          d="M 196 198 Q 252 88 330 100"
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeDasharray="7 6"
          strokeLinecap="round"
        />
        <circle cx="330" cy="100" r="6" fill={color} />
      </g>
    );
  }
  if (scene === "tub-opened") {
    return (
      <g aria-hidden="true">
        <path
          d="M 96 160 Q 210 56 330 98"
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeDasharray="7 6"
          strokeLinecap="round"
        />
        <circle cx="330" cy="98" r="6" fill={color} />
      </g>
    );
  }
  if (scene === "ice-cream-in") {
    return (
      <g aria-hidden="true">
        <path
          d="M 572 118 Q 456 54 352 98"
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeDasharray="7 6"
          strokeLinecap="round"
        />
        <circle cx="352" cy="98" r="6" fill={color} />
      </g>
    );
  }
  if (scene === "milk-in") {
    return (
      <g aria-hidden="true">
        {pointerAt(501, 166)}
        <path
          d="M 492 182 Q 422 86 354 98"
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeDasharray="7 6"
          strokeLinecap="round"
        />
        <circle cx="354" cy="98" r="6" fill={color} />
      </g>
    );
  }
  if (scene === "sugar-in") {
    return (
      <g aria-hidden="true">
        <path
          d="M 274 202 Q 248 112 324 88"
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeDasharray="7 6"
          strokeLinecap="round"
        />
        <circle cx="324" cy="88" r="6.5" fill={color} />
      </g>
    );
  }
  if (scene === "lid-closed") {
    return (
      <g aria-hidden="true">
        <path
          d="M 476 204 Q 498 182 511 158"
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeDasharray="6 5"
          strokeLinecap="round"
        />
        <circle cx="511" cy="158" r="6" fill={color} />
      </g>
    );
  }
  if (scene === "plugged-in") {
    return <g aria-hidden="true">{pointerAt(340, 198)}</g>;
  }
  if (scene === "blended") {
    return (
      <g aria-hidden="true">
        <path
          d="M 505 148 L 472 178"
          fill="none"
          stroke={color}
          strokeWidth="3.2"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
        <path
          d="M 380 112 Q 486 58 582 144"
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeDasharray="7 6"
          strokeLinecap="round"
        />
        <circle cx="582" cy="144" r="6.5" fill={color} />
      </g>
    );
  }
  return null;
}

/** Chef Koda in a puffy white chef hat, reacting to every step on the counter. */
function ChefWolf({
  x,
  y,
  happy,
  shocked,
  splatted,
}: {
  x: number;
  y: number;
  happy: boolean;
  shocked: boolean;
  splatted: boolean;
}) {
  const ink = "oklch(0.25 0.02 250)";
  const fur = "oklch(0.62 0.04 250)";
  const dark = "oklch(0.5 0.04 250)";
  const light = "oklch(0.96 0.01 250)";

  return (
    <g transform={`translate(${x}, ${y})`} aria-hidden="true">
      <path
        d="M18 118 Q18 88 55 88 Q92 88 92 118 L96 182 L14 182 Z"
        fill="oklch(0.99 0.005 90)"
        stroke={ink}
        strokeWidth="2.6"
      />
      <path
        d="M38 92 Q55 104 72 92"
        fill="none"
        stroke="oklch(0.68 0.16 20)"
        strokeWidth="5"
        strokeLinecap="round"
      />

      <path
        d="M22 48 L29 10 L52 31 Z"
        fill={dark}
        stroke={ink}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M88 48 L81 10 L58 31 Z"
        fill={dark}
        stroke={ink}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M55 20C75 20 88 33 90 52L99 62L87 65C82 82 69 90 55 90C41 90 28 82 23 65L11 62L20 52C22 33 35 20 55 20Z"
        fill={fur}
        stroke={ink}
        strokeWidth="2.4"
      />
      <path
        d="M55 34C59 44 72 50 75 65C73 80 64 87 55 87C46 87 37 80 35 65C38 50 51 44 55 34Z"
        fill={light}
      />

      <g transform="translate(27, -20)">
        <path
          d="M10 30 C-2 22, 4 4, 18 8 C24 -2, 36 -2, 42 8 C54 4, 60 22, 46 30 Z"
          fill="white"
          stroke={ink}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <rect
          x="10"
          y="26"
          width="36"
          height="9"
          rx="3.5"
          fill="white"
          stroke={ink}
          strokeWidth="2.4"
        />
      </g>

      {shocked ? (
        <g>
          <circle cx="42" cy="52" r="6" fill="white" stroke={ink} strokeWidth="2.4" />
          <circle cx="68" cy="52" r="6" fill="white" stroke={ink} strokeWidth="2.4" />
          <circle cx="42" cy="52" r="2.3" fill={ink} />
          <circle cx="68" cy="52" r="2.3" fill={ink} />
        </g>
      ) : happy ? (
        <g stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M36 52q5-6 10 0" />
          <path d="M64 52q5-6 10 0" />
        </g>
      ) : (
        <g>
          <ellipse cx="42" cy="52" rx="4.2" ry="4.8" fill={ink} />
          <ellipse cx="68" cy="52" rx="4.2" ry="4.8" fill={ink} />
          <circle cx="43.5" cy="50.3" r="1.4" fill="white" />
          <circle cx="69.5" cy="50.3" r="1.4" fill="white" />
        </g>
      )}

      <path d="M49 65Q55 62 61 65Q59 71 55 72Q51 71 49 65Z" fill={ink} />
      {shocked ? (
        <circle cx="55" cy="79" r="4.2" fill="oklch(0.5 0.14 20)" stroke={ink} strokeWidth="2" />
      ) : happy ? (
        <path d="M47 75Q55 85 63 75Z" fill="oklch(0.55 0.15 20)" stroke={ink} strokeWidth="2.2" />
      ) : (
        <path
          d="M55 72v3M49 77q3 2.5 6 0q3 2.5 6 0"
          stroke={ink}
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
      )}

      {splatted && (
        <g fill="oklch(0.82 0.14 8)" stroke={ink} strokeWidth="1.8">
          <circle cx="58" cy="4" r="6.5" />
          <circle cx="72" cy="62" r="5" />
        </g>
      )}
    </g>
  );
}
