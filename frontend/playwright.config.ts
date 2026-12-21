import { defineConfig } from "@playwright/test";
const port = Number(process.env.TEST_PORT || 4317);
const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "e2e",
  outputDir: process.env.TEST_OUTPUT_DIR || "test-results",
  use: {
    baseURL,
    serviceWorkers: "block",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium-browser",
    },
  },
  webServer: process.env.TEST_BASE_URL
    ? undefined
    : {
        command:
          "npm run preview -- --host 127.0.0.1 --port " +
          port +
          " --strictPort",
        url: baseURL,
      },
});
