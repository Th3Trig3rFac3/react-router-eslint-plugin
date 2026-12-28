import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  // CommonJS remains a supported package entry point.
  checks: { legacyCjs: false },
  dts: true,
  clean: true,
  sourcemap: false,
  outDir: "dist",
  platform: "node",
  fixedExtension: false,
  outputOptions: { exports: "named" },
  treeshake: true,
});
