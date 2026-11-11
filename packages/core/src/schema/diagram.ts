import { z } from "zod";

/**
 * A "moving diagram" attached to a lexical item.
 *
 * Diagrams are *data*, not components: content describes what to draw, and a
 * renderer registered for `kind` (see `@mh/diagrams`) decides how to draw it.
 * This keeps content portable (a Go/Python backend can serve the same JSON)
 * and lets new diagram kinds be added without touching existing content.
 *
 * To add a kind: add a schema to the union below, then write and register a
 * renderer for it in `@mh/diagrams`.
 */

/** A fraction of the scene: 0 = left/bottom edge, 1 = right/top edge. */
const Unit = z.number().min(0).max(1);

/**
 * `normal`: the shot does what it is meant to do.
 * `mishit`: the outcome is a mistake; renderers contrast it with the intended shot.
 */
export const DiagramToneSchema = z.enum(["normal", "mishit"]);

/** Shape of one ball flight, as fractions of the scene. */
export const ShotShapeSchema = z.object({
  /** Horizontal distance flown through the air. */
  carry: Unit,
  /** Peak height of the flight. */
  apex: Unit,
  /** Distance rolled along the ground after landing. */
  roll: Unit,
});
export type ShotShape = z.infer<typeof ShotShapeSchema>;

/** Ball flight seen from the side: distance (→) against height (↑). */
export const BallFlightSideDiagramSchema = z.object({
  kind: z.literal("ball-flight-side"),
  /** Where the ball sits before the shot. */
  lie: z.enum(["tee", "fairway", "fringe", "green"]).default("fairway"),
  /** Ball's starting position along the ground. */
  start: Unit.default(0.08),
  /** What actually happens. All zero = the ball never moves. */
  shot: ShotShapeSchema,
  /** What the player meant to do, drawn faint and dashed for comparison. */
  intended: ShotShapeSchema.optional(),
  /** How the club meets the ball: `fat` digs turf first, `miss` passes over it. */
  contact: z.enum(["clean", "fat", "miss"]).default("clean"),
  club: z.enum(["iron", "putter"]).default("iron"),
  /** Putting green span along the ground. */
  green: z.object({ from: Unit, to: Unit }).optional(),
  /** Flagstick (and cup) position along the ground. */
  pin: Unit.optional(),
  /** Ball finishes by dropping into the cup at `pin`. */
  holed: z.boolean().default(false),
  /** A tree the ball has to stay under. `at` is the trunk position. */
  obstacle: z.object({ type: z.literal("tree"), at: Unit }).optional(),
  tone: DiagramToneSchema.default("normal"),
  /** Short label drawn in the scene, e.g. "stops quickly". */
  caption: z.string().max(40).optional(),
});

/**
 * Ball flight seen from above, from behind the ball: the target is straight
 * up the screen, so "right" means the right-handed golfer's right.
 */
export const BallFlightTopDiagramSchema = z.object({
  kind: z.literal("ball-flight-top"),
  /** Starting direction in degrees off the target line; positive = right. */
  launch: z.number().min(-90).max(90),
  /** Total change of direction during the flight; negative = curves left. */
  curve: z.number().min(-120).max(120),
  /** Length of the flight relative to the distance to the target. */
  distance: Unit,
  /** Also draw the intended straight line to the target. */
  intended: z.boolean().default(false),
  tone: DiagramToneSchema.default("normal"),
  caption: z.string().max(40).optional(),
});

/** A schematic golfer performing a body motion. */
export const GolferDiagramSchema = z.object({
  kind: z.literal("golfer"),
  /**
   * `swing` and `address` are face-on views; `pivot` and `align` are seen
   * from above, from behind the ball (target up).
   */
  motion: z.enum(["swing", "address", "pivot", "align"]),
});

/** A zoomed-in view of a detail of play. */
export const CloseupDiagramSchema = z.object({
  kind: z.literal("closeup"),
  subject: z.enum(["grip", "waggle", "tee-up"]),
});

/**
 * A hand-made image sequence (drawn by an artist or an image model), played
 * in order. Frames should share one camera angle and background.
 */
export const FramesDiagramSchema = z.object({
  kind: z.literal("frames"),
  /** Image URLs in playing order, relative to the site root. */
  frames: z.array(z.string().min(1)).min(2),
  /** Seconds each frame stays on screen. */
  interval: z.number().positive().default(0.8),
});

/** A pre-rendered video clip (e.g. from a video generation model), played muted on loop. */
export const VideoDiagramSchema = z.object({
  kind: z.literal("video"),
  /** Video URL, relative to the site root. */
  src: z.string().min(1),
  /** Still image shown before playback and while paused. */
  poster: z.string().min(1).optional(),
  /** The clip has a soundtrack: show playback controls so learners can unmute it. */
  audio: z.boolean().default(false),
});

export const DiagramSpecSchema = z.discriminatedUnion("kind", [
  BallFlightSideDiagramSchema,
  BallFlightTopDiagramSchema,
  GolferDiagramSchema,
  CloseupDiagramSchema,
  FramesDiagramSchema,
  VideoDiagramSchema,
]);

export type DiagramSpec = z.infer<typeof DiagramSpecSchema>;
export type DiagramKind = DiagramSpec["kind"];
export type DiagramSpecOfKind<K extends DiagramKind> = Extract<DiagramSpec, { kind: K }>;
export type DiagramTone = z.infer<typeof DiagramToneSchema>;
