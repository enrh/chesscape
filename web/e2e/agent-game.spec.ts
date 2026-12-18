import {expect,test} from '@playwright/test'

test('Pip checks mate and a disconnected turn can resume after reload',async ({page})=>{
  await page.goto('./#agents')
  await page.getByRole('button',{name:'Play Pip'}).click()
  await page.route('**/api/v1/agent-move',route=>route.continue({
    headers:{...route.request().headers(),'x-test-stream':'disconnect'}
  }),{times:1})
  const square=(name:string)=>page.locator('[data-square="'+name+'"]')
  await square('f2').click()
  await square('f3').click()
  await expect(page.getByRole('button',{name:'Retry Pip’s turn'})).toBeVisible()
  await page.reload()
  await page.getByRole('button',{name:'Retry Pip’s turn'}).click()
  await expect(square('e5')).toHaveAttribute('aria-label','e5 Black Pawn')
  await square('g2').click()
  await square('g4').click()
  await expect(page.getByRole('status')).toContainText('Checkmate · Black wins')
  await page.getByRole('button',{name:'Reset game'}).click()
  await page.route('**/api/v1/agent-move',async route=>{
    await new Promise(resolve=>setTimeout(resolve,500))
    await route.fulfill({body:'{"type":"move","uci":"e7e5"}\n'}).catch(()=>{})
  })
  await square('e2').click()
  await square('e4').click()
  await page.getByRole('button',{name:'Reset game'}).click()
  await page.waitForTimeout(600)
  await expect(square('e7')).toHaveAttribute('aria-label','e7 Black Pawn')
  await page.getByRole('button',{name:'Clear local activity'}).click()
  await page.reload()
  await expect(page.getByRole('button',{name:'Play Pip'})).toBeVisible()
})

test('reload while a streamed response is pending resumes the committed turn',async ({page})=>{
  await page.goto('./#agents')
  await page.getByRole('button',{name:'Play Pip'}).click()
  await page.route('**/api/v1/agent-move',route=>route.continue({
    headers:{...route.request().headers(),'x-test-stream':'hold'}
  }),{times:1})
  const headers=page.waitForResponse(response=>response.url().endsWith('/agent-move'))
  await page.locator('[data-square="e2"]').click()
  await page.locator('[data-square="e4"]').click()
  expect((await headers).status()).toBe(200)
  await expect(page.getByRole('status')).toContainText('Pip is thinking')
  await page.reload()
  await expect(page.locator('[data-square="e4"]')).toHaveAttribute('aria-label','e4 White Pawn')
  await page.getByRole('button',{name:'Retry Pip’s turn'}).click()
  await expect(page.locator('[data-square="e5"]')).toHaveAttribute('aria-label','e5 Black Pawn')
})

test('activity streams while thinking and the move grade follows the committed reply',async({page})=>{
  await page.goto('./#agents')
  await page.getByRole('button',{name:'Play Pip'}).click()
  await page.route('**/api/v1/agent-move',route=>route.continue({
    headers:{...route.request().headers(),'x-test-stream':'activity'}
  }))
  const square=(name:string)=>page.locator('[data-square="'+name+'"]')
  await square('e2').click()
  await square('e4').click()
  const log=page.getByText('Move validation complete',{exact:true})
  await expect(log).toBeVisible()
  await expect(page.getByRole('status')).toContainText('thinking')
  await page.getByRole('button',{name:'Move evaluation'}).click()
  await expect(square('e4').getByTitle('Book')).toBeVisible()
  await page.getByRole('button',{name:'Show tool activity'}).click()
  await expect(log).toHaveCount(0)
  const badge=square('e5').getByTitle('Book')
  await expect(badge).toBeVisible()
  await page.getByRole('button',{name:'Flip board'}).click()
  const box=await square('e5').boundingBox(), mark=await badge.boundingBox()
  expect(mark!.x).toBeGreaterThan(box!.x+box!.width/2)
  expect(mark!.y).toBeLessThan(box!.y+box!.height/4)
  await page.getByRole('button',{name:'Move evaluation'}).click()
  await expect(badge).toHaveCount(0)
  await page.getByRole('button',{name:'Show tool activity'}).click()
  await expect(log).toBeVisible()
})

test('late activity, move and engine messages cannot change a reset game',async({page})=>{
  await page.addInitScript(()=>{
    const original=window.fetch
    window.fetch=(...args)=>String(args[0]).endsWith('/agent-move')
      ? Promise.resolve(new Response(new ReadableStream({start(controller){
          window.addEventListener('finish-old-turn',()=>{
            controller.enqueue(new TextEncoder().encode(
              '{"type":"activity","tool":"Move validation","phase":"complete"}\n{"type":"move","uci":"e7e5"}\n'))
            controller.close()
          })
        }})))
      : original(...args)
    Object.defineProperty(window,'Worker',{value:class {
      onmessage?: (event:{data:string})=>void
      postMessage(command:string) {
        if (command==='uci') window.addEventListener('finish-old-turn',()=>{
          this.onmessage?.({data:'info depth 10 score cp 20 pv a2a3'})
          this.onmessage?.({data:'bestmove a2a3'})
        })
      }
      terminate() {}
    }})
  })
  await page.goto('./#agents')
  await page.getByRole('button',{name:'Play Pip'}).click()
  await page.getByRole('button',{name:'Move evaluation'}).click()
  await page.locator('[data-square=a2]').click()
  await page.locator('[data-square=a3]').click()
  await expect(page.getByRole('status')).toContainText('thinking')
  await page.getByRole('button',{name:'Reset game'}).click()
  await page.evaluate(()=>window.dispatchEvent(new Event('finish-old-turn')))
  await expect(page.getByRole('status')).toHaveText('White to move')
  await expect(page.getByRole('list',{name:'Tool activity'})).toHaveCount(0)
  await expect(page.locator('.move-grade')).toHaveCount(0)
  await expect(page.locator('[data-square=e7]')).toHaveAttribute('aria-label','e7 Black Pawn')
})
import roster from '../../shared/agents.json' with {type:'json'}
test('every opponent plays a turn and resumes at its target rating',async ({page})=>{
  test.setTimeout(120000)
  await page.goto('./#agents')
  for (const agent of roster) {
    await page.getByRole('button',{name:agent.name+' · Elo '+agent.elo}).click()
    await page.getByRole('button',{name:'Play '+agent.name}).click()
    await page.locator('[data-square="e2"]').click()
    await page.locator('[data-square="e4"]').click()
    await expect(page.locator('[data-square="e5"]')).toHaveAttribute('aria-label','e5 Black Pawn')
    await page.reload()
    await expect(page.getByRole('heading',{name:agent.name+' · Elo '+agent.elo})).toBeVisible()
    await expect(page.locator('[data-square="e5"]')).toHaveAttribute('aria-label','e5 Black Pawn')
    await page.getByRole('button',{name:'Clear local activity'}).click()
  }
})

test('a delayed Pip turn cannot replace the new opponent in another tab',async({page,context})=>{
  await page.goto('./#agents')
  await page.getByRole('button',{name:'Play Pip'}).click()
  let finish!:()=>void
  const delayed=new Promise<void>(resolve=>{finish=resolve})
  await page.route('**/api/v1/agent-move',async route=>{
    await delayed
    await route.fulfill({body:'{"type":"move","uci":"e7e5"}\n'}).catch(()=>{})
  })
  await page.locator('[data-square=e2]').click()
  await page.locator('[data-square=e4]').click()
  await expect(page.getByRole('status')).toContainText('thinking')
  const other=await context.newPage()
  await other.goto('./#agents')
  await other.getByRole('button',{name:'Agent roster'}).click()
  await expect(other.getByRole('button',{name:'Resume Pip'})).toBeVisible()
  await other.getByRole('button',{name:/Axiom · Elo/}).click()
  await other.getByRole('button',{name:'Play Axiom'}).click()
  finish()
  await expect(page.getByRole('heading',{name:'Play Axiom'})).toBeVisible()
  await other.reload()
  await expect(other.getByRole('heading',{name:'Play Axiom'})).toBeVisible()
  await expect(other.getByRole('status')).toHaveText('White to move')
})

test('a fresh hosted installation reopens local modes offline',async({page,context})=>{
  await page.goto('./#vision')
  await expect(page.getByText('Ready offline')).toBeVisible()
  await page.getByRole('radio',{name:'Black',exact:true}).click()
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.status')).toContainText('Black orientation')
  await page.getByRole('link',{name:'Agents',exact:true}).click()
  await expect(page.getByRole('button',{name:'Play Pip'})).toBeVisible()
})

test('flipping in a second tab preserves the active reply and orientation',async({page,context})=>{
  await page.goto('./#agents')
  await page.getByRole('button',{name:'Play Pip'}).click()
  let release!:()=>void
  const delayed=new Promise<void>(resolve=>{release=resolve})
  let calls=0
  await context.route('**/api/v1/agent-move',async route=>{
    calls++
    await delayed
    await route.fulfill({body:'{"type":"move","uci":"e7e5"}\n'}).catch(()=>{})
  })
  await page.locator('[data-square=e2]').click()
  await page.locator('[data-square=e4]').click()
  await expect.poll(()=>calls).toBe(1)
  const other=await context.newPage()
  await other.goto('./#agents')
  await other.getByRole('button',{name:'Flip board'}).click()
  await expect(page.locator('.square').first()).toHaveAttribute('data-square','h1')
  await expect(page.getByRole('status')).toContainText('thinking')
  await other.getByRole('button',{name:'Retry Pip’s turn'}).click()
  release()
  for(const tab of [page,other]){
    await expect(tab.locator('[data-square=e5]')).toHaveAccessibleName('e5 Black Pawn')
    await expect(tab.locator('.square').first()).toHaveAttribute('data-square','h1')
  }
  expect(calls).toBe(1)
})
