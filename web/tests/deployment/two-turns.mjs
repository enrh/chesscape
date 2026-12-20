import { chromium, expect } from '@playwright/test'
import { assertRuntime, base, compose, move, replay, saved, shot } from './helpers.mjs'

const mode = process.argv[2]
if (!['--scripted','--authorized-live-two-juno-replies'].includes(mode)) throw Error('Select a qualification mode explicitly')
const live = mode !== '--scripted'
assertRuntime(live ? 'production' : 'scripted')
if (live) compose('exec','-T','api','python','-c',
  "from chesscape.config import play_settings; from chesscape.turn import TIMEOUT,TOKENS; assert play_settings()==('openai','gpt-6-luna','low') and TIMEOUT==300 and TOKENS==16384")
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH})
try {
  const page = await browser.newPage({serviceWorkers:'block'})
  await page.addInitScript(()=>{
    const write = Storage.prototype.setItem
    window.progress = {}
    window.firstVisibleTool = {}
    new MutationObserver(()=>{
      const game = JSON.parse(localStorage.getItem('chesscape:/:agents'))?.snapshot.game
      if (!game?.attempt || !game.actions.length || window.firstVisibleTool[game.moves.length] !== undefined) return
      const row = [...document.querySelectorAll('.panel .row')].find(el=>
        /^(Legal moves|Stockfish)(Running|Complete)$/.test(el.textContent) && el.getBoundingClientRect().height>0)
      if (row) window.firstVisibleTool[game.moves.length] = performance.now()
    }).observe(document,{subtree:true,childList:true,characterData:true})
    Storage.prototype.setItem = function(key,value) {
      write.call(this,key,value)
      if (key !== 'chesscape:/:agents') return
      const game = JSON.parse(value).snapshot.game
      if (game?.attempt && game.actions.length) window.progress[game.moves.length] = game.actions
    }
  })
  const history = []
  let permitted = null
  let blocked = 0
  await page.route('**/*', async route=>{
    const req = route.request()
    if (req.method() !== 'POST') return route.continue()
    if (req.url() !== base+'api/agent/juno/move' || !permitted ||
        JSON.stringify(req.postDataJSON()) !== JSON.stringify({moves:permitted})) {
      blocked++
      return route.abort()
    }
    permitted = null
    return route.continue()
  })
  await page.goto(base+'#agents')
  await page.getByRole('button',{name:'Juno 1550 Elo'}).click()
  await page.getByRole('button',{name:'Start game'}).click()
  const id = (await saved(page)).id
  for (const turn of [1,2]) {
    const legal = replay(history).moves({verbose:true})
    const white = turn===1 ? 'e2e4' : (legal.find(m=>m.lan==='g1f3') ?? legal[0]).lan
    history.push(white)
    permitted = [...history]
    await move(page,white)
    await page.waitForFunction(length=>{
      const game = JSON.parse(localStorage.getItem('chesscape:/:agents')).snapshot.game
      return game.moves.length >= length && !game.attempt
    }, history.length,{timeout:305000})
    const game = await saved(page)
    expect(game.id).toBe(id)
    expect(game.interrupted).toBe(false)
    expect(game.moves.slice(0,-1)).toEqual(history)
    expect(await page.evaluate(n=>window.progress[n], history.length)).toEqual(game.actions)
    history.push(game.moves.at(-1))
    const board = replay(history)
    for (const tool of ['legal_moves','stockfish'])
      expect(game.actions.filter(a=>a.tool===tool).map(a=>a.status)).toEqual(['started','complete'])
    const observation = page.locator('.agent-commentary')
    await expect(observation).toHaveText(game.observation)
    expect(game.observation.trim().length).toBeGreaterThan(0)
    await expect(observation.locator('*')).toHaveCount(0)
    await expect(page.getByRole('group',{name:'Move list'}).locator('span:not(.index)')).toHaveText(board.history())
    expect(permitted).toBeNull()
    expect(blocked).toBe(0)
    const timing = await page.evaluate(({length,turn})=>{
      const requests = performance.getEntriesByName(location.origin+'/api/agent/juno/move','resource')
      const firstVisible = window.firstVisibleTool[length] ?? null
      const responseEnd = requests[turn-1]?.responseEnd || null
      return {firstVisible,responseEnd,beforeResponseEnd:firstVisible!==null && responseEnd!==null && firstVisible<responseEnd}
    }, {length:history.length-1,turn})
    await shot(page,(live?"live":"scripted")+"-juno-turn-"+turn)
    console.log(JSON.stringify({mode:live?'live':'scripted',turn,moves:[...history],fen:board.fen(),tools:game.actions,observation:game.observation,timing}))
    if (!timing.beforeResponseEnd) process.exitCode = 1
  }
} finally { await browser.close() }
