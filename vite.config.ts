import { defineConfig } from "vite-plus";

/**
 * Workspace-wide toolchain config (Vite+).
 *
 * Lint / format / type-check rules live here once for every package; each
 * app or library keeps its own `vite.config.ts` only for build/dev/test.
 */
export default defineConfig({
  fmt: {
    ignorePatterns: ["**/routeTree.gen.ts", "packages/core/schema/**"],
    sortPackageJson: true,
    sortTailwindcss: {
      stylesheet: "./apps/web/src/styles.css",
      functions: ["cn", "cva"],
    },
  },
  lint: {
    ignorePatterns: ["**/routeTree.gen.ts", "**/dist/**"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    plugins: ["typescript", "unicorn", "oxc", "import"],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "typescript/consistent-type-imports": "error",
      "import/no-cycle": "error",
    },
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        files: ["apps/**", "packages/ui/**", "packages/diagrams/**"],
        plugins: ["react", "jsx-a11y"],
        rules: {
          "react/rules-of-hooks": "error",
          "react/exhaustive-deps": "warn",
          "react/self-closing-comp": "error",
          // role="img" on <svg> is the correct pattern for accessible inline SVG.
          "jsx-a11y/prefer-tag-over-role": "off",
        },
      },
      {
        // Platform-agnostic layers must never reach for React or the DOM.
        files: ["packages/core/src/**", "packages/content/src/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                {
                  group: ["react", "react-dom", "@mh/ui*", "@mh/diagrams*"],
                  message: "core/content must stay UI-agnostic.",
                },
              ],
            },
          ],
        },
      },
    ],
  },
  run: {
    cache: true,
  },
});
