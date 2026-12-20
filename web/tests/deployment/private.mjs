import { chromium, expect } from '@playwright/test'
import { assertRuntime, base, compose, move, offlineRoster, profiles, replay, saved, shot, vision } from './helpers.mjs'

assertRuntime('scripted')
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH})
async function ready(page) {
  await expect.poll(async () => {
    try { return (await page.request.get(base+'api/agents',{timeout:3000})).status() }
    catch (error) {
      if (/ECONNREFUSED|ECONNRESET|socket hang up|Timeout .* exceeded/.test(error.message)) return 0
      throw error
    }
  }, {timeout:30000}).toBe(200)
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
}
async function waitForReply(page, gameId) {
  await expect.poll(async () => {
    const game = await saved(page)
    return {id:game.id, plies:game.moves.length, pending:game.attempt}
  }, {timeout:30000}).toEqual({id:gameId, plies:2, pending:null})
  await expect(page.getByRole('heading',{name:'Your turn'})).toBeVisible()
}
async function configure(page, delay, error='', effort='low') {
  Object.assign(process.env,{SCRIPTED_DELAY:delay,SCRIPTED_ERROR:error,SCRIPTED_EFFORT:effort})
  compose('up','-d','--no-build','--force-recreate','api')
  assertRuntime('scripted')
  await ready(page)
}
try {
  for (const width of [1280,390]) {
    const page = await browser.newPage({viewport:{width,height:900}})
    page.on('dialog',d=>d.accept())
    const posts = []
    const endpoints = []
    page.on('request',r=>{
      if(r.method()==='POST') {
        posts.push(r.postDataJSON().moves)
        endpoints.push(r.url())
      }
    })
    await ready(page)
    const wasm = await page.request.get(base+'engine/stockfish-19-lite-single.wasm')
    expect(wasm.headers()['content-type']).toBe('application/wasm')
    await page.goto(base+'#agents')
    for (const [index,profile] of profiles.entries()) {
      await page.getByRole('button',{name:profile.name+' '+profile.elo+' Elo'}).click()
      await page.getByRole('button',{name:'Start game'}).click()
      await expect.poll(async ()=>(await saved(page))?.opponentId).toBe(profile.id)
      const gameId = (await saved(page)).id
      await move(page,'e2e4')
      await expect.poll(()=>posts.length).toBe(index+1)
      await waitForReply(page,gameId)
      const game = await saved(page)
      expect(game.opponentId).toBe(profile.id)
      expect(endpoints.at(-1)).toBe(base+'api/agent/'+profile.id+'/move')
      expect(posts.at(-1)).toEqual(['e2e4'])
      const tools = profile.elo >= 1400 ? ['legal_moves','stockfish'] : ['legal_moves']
      expect(game.actions).toHaveLength(tools.length*2)
      for (const tool of tools)
        expect(game.actions.filter(a=>a.tool===tool).map(a=>a.status)).toEqual(['started','complete'])
      expect(game.moves.length).toBe(2)
      replay(game.moves)
      if (profile.id==='juno') {
        const observation = page.locator('.agent-commentary')
        await expect(observation).toHaveText(game.observation)
        await page.getByRole('switch',{name:'Agent commentary'}).click()
        await expect(observation).toHaveCount(0)
        await expect(page.getByText('Complete',{exact:true})).toHaveCount(2)
        await page.getByRole('switch',{name:'Tool activity'}).click()
        await page.getByRole('switch',{name:'Agent commentary'}).click()
        await expect(observation).toBeVisible()
        await expect(page.getByText('Complete',{exact:true})).toHaveCount(0)
        await page.getByRole('switch',{name:'Tool activity'}).click()
        await expect(page.locator('.badge')).toBeVisible({timeout:30000})
        const evaluation = page.getByRole('switch',{name:'Move evaluation'})
        await evaluation.click()
        await expect(page.locator('.badge')).toHaveCount(0)
        await evaluation.click()
        await expect(page.locator('.badge')).toBeVisible({timeout:30000})
        await shot(page,'private-agent')
      }
      await page.getByRole('button',{name:'Browse roster'}).click()
    }
    expect(posts).toHaveLength(12)
    await configure(page,'15')
    await page.getByRole('button',{name:'Juno 1550 Elo'}).click()
    await page.getByRole('button',{name:'Start game'}).click()
    await move(page,'e2e4')
    await expect.poll(()=>posts.length).toBe(13)
    await expect(page.getByText('Complete',{exact:true})).toHaveCount(2)
    const pending = await saved(page)
    expect(pending.attempt).toBeTruthy()
    const fen = replay(pending.moves).fen()
    compose('kill','-s','SIGKILL','api')
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await offlineRoster(page)
    await vision(page)
    await page.getByRole('link',{name:'Puzzles'}).click()
    await expect(page.locator('.board button')).toHaveCount(64)
    const puzzleId = page.getByText(/^#[A-Za-z0-9]+$/)
    const oldPuzzle = await puzzleId.innerText()
    await page.getByRole('button',{name:'Next puzzle'}).click()
    await expect(puzzleId).not.toHaveText(oldPuzzle)
    await page.getByRole('link',{name:'Open Board'}).click()
    await move(page,'d2d4')
    await expect(page.getByText('Black to move')).toBeVisible()
    await page.getByRole('link',{name:'Agents'}).click()
    expect((await saved(page)).moves).toEqual(pending.moves)
    expect(replay((await saved(page)).moves).fen()).toBe(fen)
    compose('start','api')
    assertRuntime('scripted')
    await ready(page)
    await page.getByRole('button',{name:'Resume game with Juno'}).click()
    await expect(page.locator('[data-square=e4]')).toHaveAccessibleName('e4, white pawn')
    await expect(page.getByRole('group',{name:'Move list'}).locator('span:not(.index)')).toHaveText(['e4'])
    expect(posts).toHaveLength(13)
    await page.getByRole('button',{name:'Retry'}).click()
    await expect.poll(()=>posts.length).toBe(14)
    await waitForReply(page,pending.id)
    expect(posts.slice(12)).toEqual([pending.moves,pending.moves])
    expect((await saved(page)).moves).toHaveLength(2)
    await page.getByRole('link',{name:'Open Board'}).click()
    await configure(page,'1','rate_limit')
    await page.getByRole('link',{name:'Agents'}).click()
    await expect(page.getByRole('heading',{name:'Your turn'})).toBeVisible()
    await page.evaluate(()=>{
      const fetch = window.fetch
      window.fetch = async (...args)=>{
        const response = await fetch(...args)
        if (response.url.endsWith('/api/agent/juno/move'))
          window.failureBody = response.clone().text()
        return response
      }
    })
    await move(page,'g1f3')
    await expect.poll(()=>posts.length).toBe(15)
    await expect(page.getByRole('heading',{name:'Turn interrupted'})).toBeVisible()
    const body = await page.evaluate(()=>window.failureBody)
    expect(JSON.parse(body.trim().split('\n').at(-1))).toEqual({event:'error',category:'rate_limit'})
    expect(posts).toHaveLength(15)
    expect((await saved(page)).moves).toEqual(posts.at(-1))
    await configure(page,'1','','invalid')
    await offlineRoster(page)
    await configure(page,'1')
    await page.getByRole('button',{name:'Resume game with Juno'}).click()
    await page.getByRole('button',{name:'Clear saved activity'}).click()
    await expect(page.getByRole('button',{name:/Resume game/})).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('button',{name:'Start game'})).toBeVisible()
    await expect(page.getByRole('button',{name:/Resume game/})).toHaveCount(0)
    expect(posts).toHaveLength(15)
    await page.close()
    console.log('Private qualification passed at width '+width)
  }
} finally { await browser.close() }
