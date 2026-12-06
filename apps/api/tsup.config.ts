import { defineConfig } from "tsup";

export default defineConfig({
  // migrate.js lets production apply migrations without drizzle-kit: `node dist/db/migrate.js`.
  entry: ["src/server.ts", "src/db/migrate.ts"],
  format: ["esm"],
  target: "node22",
  platform: "node",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // The shared package ships TypeScript source, so it must be bundled in.
  noExternal: ["@phoenix/shared"],
});
