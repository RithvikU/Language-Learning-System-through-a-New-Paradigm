import { registerDiagram } from "../registry.ts";
import { BallFlightSideDiagram } from "./ball-flight-side.tsx";
import { BallFlightTopDiagram } from "./ball-flight-top.tsx";
import { CloseupDiagram } from "./closeup.tsx";
import { FramesDiagram } from "./frames.tsx";
import { GolferDiagram } from "./golfer.tsx";
import { VideoDiagram } from "./video.tsx";

/** Registers every built-in renderer. Called once from the package entry. */
export function registerBuiltInDiagrams(): void {
  registerDiagram("ball-flight-side", BallFlightSideDiagram);
  registerDiagram("ball-flight-top", BallFlightTopDiagram);
  registerDiagram("golfer", GolferDiagram);
  registerDiagram("closeup", CloseupDiagram);
  registerDiagram("frames", FramesDiagram);
  // A clip plays when the learner taps its word, even with reduced motion on.
  registerDiagram("video", VideoDiagram, { playsWithReducedMotion: true });
}
