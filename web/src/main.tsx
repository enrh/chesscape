import { evaluate } from './analysis'
import { start } from './app/start'
import agents from './modes/agents'
import open from './modes/open'
import puzzles from './modes/puzzles'
import vision from './modes/vision'

start({ open, vision, puzzles, agents }, evaluate)
if (import.meta.env.PROD && window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' })
    .then(() => navigator.serviceWorker.ready)
    .then(() => { document.documentElement.dataset.offlineReady = 'true' })
    .catch(() => { /* Online play remains available if installation fails. */ })
}
