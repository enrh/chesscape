import {defineConfig} from '@playwright/test'
import base from './playwright.config'

export default defineConfig({...base,testIgnore:[],testMatch:'**/agent-game.spec.ts',
  use:{baseURL:'http://127.0.0.1:4218'},
  webServer:{command:'cd .. && python -m uvicorn server.scripted:app --host 127.0.0.1 --port 4218',
    url:'http://127.0.0.1:4218'}
})
