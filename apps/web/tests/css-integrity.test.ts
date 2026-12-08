import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { collectSourceTokens, FULL_PATH, OUT_PATH, purgeBootstrap } from "../scripts/purge-bootstrap.mjs";

const styles = path.resolve(import.meta.dirname, "../src/styles");

describe("stylesheets", () => {
  it("bootstrap-custom.css is purged from the current source (run `node scripts/purge-bootstrap.mjs`)", () => {
    const expected = purgeBootstrap(readFileSync(FULL_PATH, "utf8"), collectSourceTokens());
    expect(readFileSync(OUT_PATH, "utf8") === expected).toBe(true);
  });

  it("declares the cascade-layer order before any layered CSS", () => {
    // Without this file Turbopack lets Bootstrap become the weakest layer, under Tailwind's preflight.
    const order = readFileSync(path.join(styles, "layer-order.css"), "utf8");
    expect(order).toContain("@layer properties, theme, base, bootstrap, components, utilities;");
    const layout = readFileSync(path.resolve(import.meta.dirname, "../src/app/[locale]/layout.tsx"), "utf8");
    expect(layout.indexOf('import "@/styles/layer-order.css"')).toBeGreaterThanOrEqual(0);
    expect(layout.indexOf('import "@/styles/layer-order.css"')).toBeLessThan(
      layout.indexOf('import "@/styles/globals.css"'),
    );
  });
});
