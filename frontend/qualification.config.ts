import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testDir: "qualification",
  use: { ...base.use, serviceWorkers: "allow" },
});
