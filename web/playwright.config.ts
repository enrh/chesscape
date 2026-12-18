import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'e2e',testIgnore:'**/agent-game.spec.ts',
  use:{baseURL:'http://127.0.0.1:4190'},
  projects:[{name:'desktop',use:{viewport:{width:1280,height:900}}},{name:'mobile',use:{viewport:{width:390,height:844}}}],
  webServer:{command:'npm run preview -- --host 127.0.0.1 --port 4190 --strictPort',url:'http://127.0.0.1:4190'}
})
