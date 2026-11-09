/**
 * Diagram palette as CSS custom properties, derived from the shadcn theme
 * tokens and the module accent hue (`--module-hue`, set by the app on module
 * pages). Shipped as a plain stylesheet inside each SVG so diagrams render
 * correctly without relying on the host's Tailwind build.
 */
const HUE = "var(--module-hue, 150)";

const light = {
  "--d-ink": "var(--foreground, #1a1a1a)",
  "--d-faint": "var(--muted-foreground, #737373)",
  "--d-turf": `oklch(0.9 0.06 ${HUE})`,
  "--d-turf-edge": `oklch(0.62 0.12 ${HUE})`,
  "--d-green": `oklch(0.8 0.13 ${HUE})`,
  "--d-canopy": `oklch(0.66 0.12 ${HUE})`,
  "--d-soil": "oklch(0.86 0.035 75)",
  "--d-soil-edge": "oklch(0.7 0.05 70)",
  "--d-trail": `oklch(0.5 0.13 ${HUE})`,
  "--d-miss": "var(--destructive, oklch(0.58 0.22 27))",
  "--d-flag": "oklch(0.63 0.21 28)",
  "--d-ball": "#ffffff",
  "--d-ball-edge": "oklch(0.35 0 0)",
  "--d-skin": "oklch(0.82 0.05 60)",
};

const dark: Partial<typeof light> = {
  "--d-turf": `oklch(0.34 0.05 ${HUE})`,
  "--d-turf-edge": `oklch(0.64 0.11 ${HUE})`,
  "--d-green": `oklch(0.46 0.1 ${HUE})`,
  "--d-canopy": `oklch(0.47 0.09 ${HUE})`,
  "--d-soil": "oklch(0.36 0.03 70)",
  "--d-soil-edge": "oklch(0.5 0.04 70)",
  "--d-trail": `oklch(0.82 0.12 ${HUE})`,
  "--d-ball-edge": "oklch(0.25 0 0)",
  "--d-skin": "oklch(0.62 0.05 60)",
};

const declarations = (vars: Record<string, string>) =>
  Object.entries(vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(";");

export const DIAGRAM_CLASS = "mh-diagram";

export const DIAGRAM_CSS = [
  `.${DIAGRAM_CLASS}{${declarations(light)}}`,
  `.dark .${DIAGRAM_CLASS}{${declarations(dark as Record<string, string>)}}`,
  `.${DIAGRAM_CLASS} text{font-family:inherit;font-size:9.5px;fill:var(--d-faint);letter-spacing:.01em}`,
].join("\n");

/** Shorthands for use in SVG attributes. */
export const c = {
  ink: "var(--d-ink)",
  faint: "var(--d-faint)",
  turf: "var(--d-turf)",
  turfEdge: "var(--d-turf-edge)",
  green: "var(--d-green)",
  canopy: "var(--d-canopy)",
  soil: "var(--d-soil)",
  soilEdge: "var(--d-soil-edge)",
  trail: "var(--d-trail)",
  miss: "var(--d-miss)",
  flag: "var(--d-flag)",
  ball: "var(--d-ball)",
  ballEdge: "var(--d-ball-edge)",
  skin: "var(--d-skin)",
} as const;
