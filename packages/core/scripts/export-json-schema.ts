/**
 * Writes JSON Schema files for the content model to `packages/core/schema/`.
 *
 * The TypeScript/zod schemas are the source of truth; these generated files
 * let a backend in any language (Go, Python, …) validate the same content.
 *
 *   pnpm schema
 */
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { LexicalItemSchema, ModuleSchema } from "../src/index.ts";

const outDir = fileURLToPath(new URL("../schema/", import.meta.url));

const schemas = {
  module: ModuleSchema,
  "lexical-item": LexicalItemSchema,
};

await mkdir(outDir, { recursive: true });
for (const [name, schema] of Object.entries(schemas)) {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  const file = `${outDir}${name}.schema.json`;
  await writeFile(file, `${JSON.stringify(json, null, 2)}\n`);
  console.log(`wrote ${file}`);
}
