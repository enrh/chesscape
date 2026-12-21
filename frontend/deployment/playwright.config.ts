import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  workers: 1,
  timeout: 120000,
  outputDir: process.env.CHESSCAPE_TEST_RESULTS || "../test-results-deploy",
  use: {
    baseURL: "http://127.0.0.1:" + process.env.FRONTEND_PORT,
    serviceWorkers: "block",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium-browser",
    },
  },
});
