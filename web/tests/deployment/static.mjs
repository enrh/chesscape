import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { chromium, expect } from '@playwright/test'

import { offlineRoster, shot, vision } from './helpers.mjs'

const root = new URL('../../dist/', import.meta.url)
const base = 'http://127.0.0.1:15101/chesscape/'
const types = {html:'text/html', css:'text/css', js:'text/javascript', wasm:'application/wasm', svg:'image/svg+xml', json:'application/json'}
let failInstallation = false
let rejectAsset
const withheld = new Promise(resolve => { rejectAsset = resolve })
let upgrade = false
const server = createServer(async (req, res) => {
  const path = new URL(req.url, base).pathname
  if (!path.startsWith('/chesscape/')) { res.writeHead(404).end(); return }
  const file = path.slice('/chesscape/'.length) || 'index.html'
  if (failInstallation && file.endsWith('.wasm')) {
    await withheld
    res.writeHead(503).end()
    return
  }
  try {
    let bytes = await readFile(new URL(file, root))
    if (file === 'sw.js' && upgrade) bytes = bytes.toString().replace(/prefix \+ '[0-9a-f]{64}'/, "prefix + 'upgrade'")
    res.writeHead(200, {'Content-Type':types[file.split('.').at(-1)] || 'application/octet-stream', 'Cache-Control':'no-store'}).end(bytes)
  } catch { res.writeHead(404).end() }
})
server.listen(15101, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH})
try {
  failInstallation = true
  const incomplete = await browser.newContext()
  const cold = await incomplete.newPage()
  await cold.goto(base)
  await cold.waitForFunction(async () => {
    const worker = (await navigator.serviceWorker.getRegistration())?.installing
    if (!worker) return false
    window.installationFailed = new Promise(resolve => worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant') resolve(true)
    }))
    return true
  })
  rejectAsset()
  await cold.waitForFunction(() => window.installationFailed)
  expect(await cold.locator('html').getAttribute('data-offline-ready')).toBeNull()
  await incomplete.close()
  failInstallation = false
  for (const width of [1280,390]) {
    const context = await browser.newContext({viewport:{width,height:900},hasTouch:width===390})
    const page = await context.newPage()
    await page.goto(base)
    await page.waitForFunction(() => document.documentElement.dataset.offlineReady && navigator.serviceWorker.controller)
    await context.setOffline(true)
    await page.reload()
    const square = name => page.locator('[data-square="' + name + '"]')
    const quality = name => square(name).getByRole('img', {name:/Excellent|Good|Inaccuracy|Mistake|Blunder/})
    const toggle = page.getByRole('switch', {name:'Move evaluation'})
    await expect(page.getByRole('group',{name:'Chessboard, White at bottom'})).toBeVisible()
    await square('a2').press('Enter')
    await expect(square('a3')).toHaveAccessibleDescription('Legal target')
    await square('a5').click()
    await expect(square('a2')).toHaveAccessibleName('a2, white pawn')
    await square('a2').press('Enter')
    await square('a3').press('Space')
    await expect(quality('a3')).toBeVisible({timeout:30_000})
    await shot(page, 'open')
    await toggle.click()
    await expect(quality('a3')).toHaveCount(0)
    await page.reload()
    await expect(square('a3')).toHaveAccessibleName('a3, white pawn')
    await page.getByRole('button',{name:'Clear saved activity'}).click()
    await expect(square('a2')).toHaveAccessibleName('a2, white pawn')
    await vision(page)
    await page.evaluate(() => localStorage.setItem('chesscape:/chesscape/:puzzles', JSON.stringify({
      version:1, snapshot:{id:'YETyn',difficulty:500,accepted:[],flipped:false,coordinates:true,evaluation:true}
    })))
    await page.getByRole('link',{name:'Puzzles'}).click()
    await square('b2').click()
    await square('c2').click()
    await expect(square('c2')).toHaveAccessibleName('c2, black rook')
    await page.reload()
    await expect(square('c2')).toHaveAccessibleName('c2, black rook')
    await square('e1').click()
    await square('c2').click()
    await expect(quality('c2')).toBeVisible({timeout:30_000})
    await shot(page,'puzzles')
    await toggle.click()
    await expect(quality('c2')).toHaveCount(0)
    await page.getByRole('button',{name:'Clear saved activity'}).click()
    await expect(page.locator('#difficulty')).toHaveValue('1100')
    await page.getByRole('link',{name:'Agents'}).click()
    await offlineRoster(page)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    if (width===1280) {
      await context.close()
      continue
    }
    await context.setOffline(false)
    const old = await page.evaluate(async () => {
      const [name] = await caches.keys()
      const cache = await caches.open(name)
      if ((await cache.keys()).some(r => r.url.includes('/api/'))) throw Error('Cached API')
      await caches.open('chesscape:another-deployment:old')
      return name
    })
    upgrade = true
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
    await page.waitForFunction(async () => (await navigator.serviceWorker.ready).waiting)
    await page.close()
    const next = await context.newPage()
    await next.goto(base)
    await next.waitForFunction(async old => {
      const names = await caches.keys()
      return !names.includes(old) && names.includes('chesscape:another-deployment:old') && names.some(n=>n.endsWith(':upgrade'))
    }, old)
  }
  console.log('Subpath offline evaluation, roster and scoped upgrade passed')
} finally {
  await browser.close()
  server.close()
}
