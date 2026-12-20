import {expect,test,type Page} from '@playwright/test'
import profiles from '../../docs/design/assets/agents/profiles.json' with {type:'json'}
import fixtures from '../../tests/fixtures/streams.json' with {type:'json'}

const projection=profiles.map(({id,name,about,intro,elo})=>({id,name,about,intro,elo}))
const chunks:Record<string,string>=fixtures.chunksHex
const response=(steps:string[])=>({contentType:'application/x-ndjson',body:Buffer.from(steps.map(s=>chunks[s]).join(''),'hex')})
async function move(page:Page,from:string,to:string) {
  await page.locator('[data-square="'+from+'"]').click()
  await page.locator('[data-square="'+to+'"]').click()
}
const saved=(page:Page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('chesscape:/:agents')!).snapshot.game)
test('background reply, orphaned reload, retry and availability recovery',async({page})=>{
  let online=true
  await page.route('**/api/agents',route=>online?route.fulfill({json:projection}):route.fulfill({status:404}))
  let release!:()=>void
  const posts:string[][]=[]
  await page.route('**/api/agent/*/move',async route=>{
    posts.push(route.request().postDataJSON().moves)
    if(posts.length<=2) await new Promise<void>(done=>{release=done})
    if(posts.length===1) await route.fulfill(response(['stockfish-started','stockfish-complete','result']))
    else await route.fulfill({contentType:'application/x-ndjson',body:'{"event":"result","move":"b8c6","about":"<b>Guarded.</b>"}\n'})
  })
  await page.goto('/#agents')
  await page.getByRole('button',{name:'Start game'}).click()
  await move(page,'e2','e4')
  await expect(page.getByRole('button',{name:'Reset game'})).toBeDisabled()
  await expect.poll(()=>posts.length).toBe(1)
  await page.evaluate(()=>location.hash='open')
  release()
  await expect.poll(async()=>(await saved(page)).moves).toEqual(['e2e4','e7e5'])
  await page.evaluate(()=>location.hash='agents')
  await expect(page.getByText('Touché.')).toBeVisible()
  await page.getByRole('switch',{name:'Agent commentary'}).click()
  await expect(page.getByText('Touché.')).toHaveCount(0)
  await expect(page.getByText('Stockfish',{exact:true})).toHaveCount(1)
  await expect(page.getByText('Running',{exact:true})).toHaveCount(0)
  await expect(page.getByText('Complete',{exact:true})).toBeVisible()
  await page.getByRole('switch',{name:'Tool activity'}).click()
  await page.getByRole('switch',{name:'Agent commentary'}).click()
  await expect(page.getByText('Touché.')).toBeVisible()
  await expect(page.getByText('Complete',{exact:true})).toHaveCount(0)
  await move(page,'g1','f3')
  await expect.poll(()=>posts.length).toBe(2)
  await page.reload()
  release()
  await expect(page.getByRole('heading',{name:'Turn interrupted'})).toBeVisible()
  await expect(page.getByText(/another charge/)).toBeVisible()
  online=false
  await page.evaluate(()=>window.dispatchEvent(new Event('online')))
  await expect(page.getByRole('heading',{name:'Play unavailable'})).toBeVisible()
  await expect(page.locator('.board')).toHaveCount(0)
  online=true
  await page.evaluate(()=>window.dispatchEvent(new Event('online')))
  await page.getByRole('button',{name:/Resume game/}).click()
  expect(posts.length).toBe(2)
  await page.getByRole('button',{name:'Retry'}).click()
  await expect(page.getByText('<b>Guarded.</b>')).toBeVisible()
  expect(posts).toEqual([['e2e4'],['e2e4','e7e5','g1f3'],['e2e4','e7e5','g1f3']])
})
test('terminal player move needs no request and reset creates a new game',async({page})=>{
  const posts:string[][]=[]
  await page.route('**/api/agents',route=>route.fulfill({json:projection}))
  await page.route('**/api/agent/*/move',route=>{
    posts.push(route.request().postDataJSON().moves)
    return route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify({event:'result',move:['e7e5','b8c6','g8f6'][posts.length-1],about:'Ready.'})+'\n'})
  })
  await page.goto('/#agents')
  await page.getByRole('button',{name:'Start game'}).click()
  const id=(await saved(page)).id
  for(const [from,to] of [['e2','e4'],['f1','c4'],['d1','h5'],['h5','f7']]) {
    await expect(page.getByRole('heading',{name:'Your turn'})).toBeVisible()
    await move(page,from,to)
  }
  await expect(page.getByRole('heading',{name:'Checkmate'})).toBeVisible()
  expect(posts.length).toBe(3)
  await page.getByRole('button',{name:'Reset game'}).click()
  expect((await saved(page)).id).not.toBe(id)
  expect((await saved(page)).moves).toEqual([])
})

test('invalid stream fixtures preserve the player position through explicit retries',async({page})=>{
  const cases=fixtures.scenarios.filter(s=>s.expected.state==='interrupted' && !s.steps.includes('INTERRUPT'))
  let posts=0
  await page.route('**/api/agents',route=>route.fulfill({json:projection}))
  await page.route('**/api/agent/*/move',route=>{
    expect(route.request().postDataJSON()).toEqual({moves:['e2e4']})
    const scenario=cases[posts++]
    return route.fulfill(response(scenario.steps.filter(step=>step!=='EOF')))
  })
  await page.goto('/#agents')
  await page.getByRole('button',{name:'Start game'}).click()
  await move(page,'e2','e4')
  for(const [index,scenario] of cases.entries()) {
    const retry=page.getByRole('button',{name:'Retry'})
    if(index) await retry.click()
    await expect(retry).toBeVisible()
    await expect.poll(()=>posts).toBe(index+1)
    const game=await saved(page)
    expect(game.moves,scenario.id).toEqual(scenario.expected.history)
    expect(game.observation).toBeNull()
    await expect(page.locator('[data-square=e4]')).toHaveAccessibleName('e4, white pawn')
    await expect(page.locator('[data-square=e7]')).toHaveAccessibleName('e7, black pawn')
  }
})

for (const failure of ['disconnect','502']) test(failure+' gates every action until rediscovery',async({page})=>{
  let hold=false,posts=0
  let release!:()=>void
  await page.route('**/api/agents',async route=>{
    if (hold) await new Promise<void>(done=>{release=done})
    await route.fulfill({json:projection})
  })
  await page.route('**/api/agent/*/move',route=>{posts++;hold=true;return failure==='502' ? route.fulfill({status:502,contentType:'text/html',body:'Bad Gateway'}) : route.abort('connectionreset')})
  await page.goto('/#agents')
  await page.getByRole('button',{name:'Start game'}).click()
  await move(page,'e2','e4')
  await expect(page.getByRole('heading',{name:'Play unavailable'})).toBeVisible()
  await expect(page.locator('.board, .panel button')).toHaveCount(0)
  await expect.poll(()=>typeof release).toBe('function')
  release()
  await page.getByRole('button',{name:/Resume game/}).click()
  await expect(page.getByText('Awaiting retry.')).toBeVisible()
  expect((await saved(page)).moves).toEqual(['e2e4'])
  expect(posts).toBe(1)
})

test('mobile game starts at board, wraps commentary and scrolls long history',async({page})=>{
  await page.setViewportSize({width:390,height:760})
  await page.route('**/api/agents',route=>route.fulfill({json:projection}))
  await page.goto('/#agents')
  await page.getByRole('button',{name:/Axiom .* Elo/}).click()
  await page.getByRole('button',{name:'Start game'}).click()
  await expect(page.locator('.board')).toBeInViewport({ratio:1})
  await page.evaluate(()=>{
    const key='chesscape:/:agents'
    const data=JSON.parse(localStorage.getItem(key)!)
    data.snapshot.game.moves=['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','d2d3','f8c5','b1c3','d7d6','c1g5','c8g4','h2h3','g4h5']
    data.snapshot.game.observation='A'.repeat(240)
    localStorage.setItem(key,JSON.stringify(data))
  })
  await page.reload()
  const history=page.getByRole('group',{name:'Move list'})
  await expect(history).toBeVisible()
  expect(await history.evaluate(el=>el.scrollTop>0 && Math.abs(el.scrollHeight-el.scrollTop-el.clientHeight)<=1)).toBe(true)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

for (const action of ['clear','replace','close','locks unavailable']) test('two tabs share one pending turn across '+action,async({page,context})=>{
  if (action==='locks unavailable') await context.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}))
  let posts=0
  let release!:()=>void
  await context.route('**/api/agents',route=>route.fulfill({json:projection}))
  await context.route('**/api/agent/*/move',async route=>{
    posts++
    if (posts===1) await new Promise<void>(done=>{release=done})
    await route.fulfill(response(['result']))
  })
  await page.goto('/#agents')
  await page.getByRole('button',{name:'Start game'}).click()
  await move(page,'e2','e4')
  await expect.poll(()=>posts).toBe(1)
  const original=await saved(page)
  const other=await context.newPage()
  await other.goto('/#agents')
  await expect(other.getByRole('heading',{name:'Pip is thinking'})).toBeVisible()
  await expect(other.getByRole('button',{name:'Retry'})).toHaveCount(0)
  expect(await saved(other)).toEqual(original)
  if (action==='close') {
    await page.close()
    await expect(other.getByRole('button',{name:'Retry'})).toBeVisible()
    expect(posts).toBe(1)
    await other.getByRole('button',{name:'Retry'}).click()
    await expect(other.getByText('Touché.')).toBeVisible()
    release()
    expect(posts).toBe(2)
    return
  }
  if (action==='clear' || action==='locks unavailable') await other.getByRole('button',{name:'Clear saved activity'}).click()
  else {
    await other.getByRole('button',{name:'Browse roster'}).click()
    await other.getByRole('button',{name:/Juno .* Elo/}).click()
    other.once('dialog',dialog=>dialog.accept())
    await other.getByRole('button',{name:'Start game'}).click()
  }
  release()
  if (action==='clear' || action==='locks unavailable') {
    await expect(page.getByRole('button',{name:'Start game'})).toBeVisible()
    expect(await page.evaluate(()=>localStorage.getItem('chesscape:/:agents'))).toBeNull()
  } else {
    await expect(page.getByText('Juno · 1550 Elo')).toBeVisible()
    expect((await saved(page)).moves).toEqual([])
    expect((await saved(page)).id).not.toBe(original.id)
  }
  expect(posts).toBe(1)
})

test('failed discovery hides play while an existing move request finishes',async({page})=>{
  let online=true,posts=0
  let release!:()=>void
  await page.route('**/api/agents',route=> online ? route.fulfill({json:projection}) : route.fulfill({status:502}))
  await page.route('**/api/agent/*/move',async route=>{
    posts++
    await new Promise<void>(done=>{release=done})
    await route.fulfill(response(['result']))
  })
  await page.goto('/#agents')
  await page.getByRole('button',{name:'Start game'}).click()
  await move(page,'e2','e4')
  await expect.poll(()=>posts).toBe(1)
  online=false
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('heading',{name:'Play unavailable'})).toBeVisible()
  expect((await saved(page)).attempt).toBeTruthy()
  release()
  await expect.poll(async()=>(await saved(page)).moves).toEqual(['e2e4','e7e5'])
  online=true
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await page.getByRole('button',{name:/Resume game/}).click()
  await expect(page.getByText('Touché.')).toBeVisible()
  expect(posts).toBe(1)
})
