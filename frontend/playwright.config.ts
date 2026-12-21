import { defineConfig } from "@playwright/test";
const port = Number(process.env.CHESSCAPE_TEST_PORT || 4173);
const dist = process.env.CHESSCAPE_DIST || "dist";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  outputDir: process.env.CHESSCAPE_TEST_RESULTS || "test-results-" + port,
  use: {
    serviceWorkers: "block",
    baseURL: `http://127.0.0.1:${port}`,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium-browser",
    },
  },
  webServer: {
    command: `node_modules/.bin/vite preview --outDir "${dist}" --host 127.0.0.1 --port ${port} --strictPort`,
    port,
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 920 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
});
