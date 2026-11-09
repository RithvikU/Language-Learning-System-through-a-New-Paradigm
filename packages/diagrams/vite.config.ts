import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

/**
 * `pnpm --filter @mh/diagrams playground` — a gallery of every diagram,
 * for developing renderers without running the full app.
 */
export default defineConfig({
  root: "playground",
  plugins: [react(), tailwindcss()],
  test: {
    root: ".",
    include: ["tests/**/*.test.ts"],
  },
});
