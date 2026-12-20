import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir:'tests', testMatch:'**/*.spec.ts',
  use:{ baseURL:'http://127.0.0.1:15109', launchOptions:{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH} },
  webServer:{ command:'npm run dev -- --host 127.0.0.1 --port 15109 --strictPort', url:'http://127.0.0.1:15109', reuseExistingServer:false },
})
