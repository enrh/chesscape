import { execFileSync } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect } from '@playwright/test'
import { Chess } from 'chess.js'

// Credentials belong exclusively to the already-running API container.
delete process.env.OPENAI_API_KEY
delete process.env.ANTHROPIC_API_KEY

export const base = 'http://127.0.0.1:15101/'
export const profiles = JSON.parse(await readFile(new URL('../../../docs/design/assets/agents/profiles.json', import.meta.url)))
export const compose = (...args) => execFileSync('docker', ['compose', ...args], {encoding:'utf8'})
export function assertRuntime(kind) {
  expect(process.env.COMPOSE_PROJECT_NAME).toBe('chesscape-run-01')
  const id = compose('ps', '-q', 'api').trim()
  expect(id).toBeTruthy()
  expect(execFileSync('docker', ['inspect','--format','{{.Config.Image}}',id], {encoding:'utf8'}).trim())
    .toBe('chesscape-run-01-api' + (kind === 'scripted' ? '-scripted' : ''))
  expect(compose('port','frontend','80').trim()).toBe('127.0.0.1:15101')
  expect(compose('port','api','8000').trim()).toBe('127.0.0.1:18101')
}
export const saved = page => page.evaluate(()=>JSON.parse(localStorage.getItem('chesscape:/:agents')).snapshot.game)
export function replay(moves) {
  const board = new Chess()
  for (const move of moves) board.move(move)
  return board
}
export async function move(page, uci) {
  for (const square of [uci.slice(0,2), uci.slice(2,4)]) await page.locator('[data-square="'+square+'"]').click()
}
export async function shot(page, name) {
  const dir = process.env.CHESSCAPE_SCREENSHOTS
  if (dir) {
    await mkdir(dir, {recursive:true})
    if (name.includes('-juno-turn-') && await page.getByRole('switch',{name:'Move evaluation'}).isChecked()) {
      try {
        await page.locator('.board .badge').waitFor({state:'visible',timeout:3000})
      } catch (error) {
        if (error.name !== 'TimeoutError') throw error
      }
    }
    await page.evaluate(async ()=>{
      await document.fonts.ready
      await new Promise(requestAnimationFrame)
      const animations = document.querySelector('.board')?.getAnimations({subtree:true}) ?? []
      await Promise.allSettled(animations.map(animation=>animation.finished))
      await new Promise(requestAnimationFrame)
    })
    await page.screenshot({path:join(dir, name+'-'+page.viewportSize().width+'.png'), fullPage:true})
  }
}
export async function offlineRoster(page) {
  await expect(page.getByRole('heading',{name:'Play unavailable'})).toBeVisible({timeout:20000})
  await expect(page.locator('.board, .panel button')).toHaveCount(0)
  const roster = page.getByRole('group',{name:'Agent roster'})
  await expect(roster.getByRole('button')).toHaveCount(12)
  const grid = await roster.boundingBox()
  const panel = await page.locator('.panel').boundingBox()
  if (page.viewportSize().width < 800) expect(panel.y + panel.height).toBeLessThan(grid.y)
  else expect(grid.x + grid.width).toBeLessThan(panel.x)
  for (const profile of profiles) {
    const card = page.getByRole('button',{name:profile.name+' '+profile.elo+' Elo'})
    await card.click()
    await expect(page.getByText(profile.about, {exact:true})).toBeVisible()
    for (const img of [card.locator('img'),page.getByAltText(profile.name+' in full costume')])
      await expect.poll(()=>img.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0)
  }
  await shot(page,'unavailable')
}
export async function vision(page) {
  await page.getByRole('link',{name:'Vision'}).click()
  const target = (await page.locator('.target').innerText()).trim()
  await page.getByRole('button',{name:target+', empty',exact:true}).press('Enter')
  await expect(page.getByText('1 / 1',{exact:true})).toBeVisible()
  await page.reload()
  await expect(page.getByText('1 / 1',{exact:true})).toBeVisible()
  await shot(page,'vision')
  await page.getByRole('button',{name:'Clear saved activity'}).click()
  await expect(page.getByText('0 / 0',{exact:true})).toBeVisible()
}
