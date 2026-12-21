import { defineConfig } from "vitest/config";

export default defineConfig({
  publicDir: ".generated-assets",
  base: "./",
  server: {
    proxy: {
      "^/(?:ready|agents(?:/[^/?]+)?|agent/[^/?]+/move)(?:\\?.*)?$": {
        target: "http://127.0.0.1:" + (process.env.API_PORT || "26121"),
        timeout: 360_000,
        proxyTimeout: 360_000,
      },
    },
  },
  preview: { proxy: {} },
  build: {
    outDir: process.env.CHESSCAPE_DIST || "dist",
    license: { fileName: "notices/dependencies.md" },
  },
  test: { include: ["src/**/*.test.ts", "tests/**/*.test.ts"] },
});
