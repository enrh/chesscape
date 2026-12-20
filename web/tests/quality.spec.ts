import {test,expect} from '@playwright/test'

test('classifies the Italian line and an unlisted move locally',async({page})=>{
  await page.goto('/#open')
  const square=(sq:string)=>page.locator('[data-square="'+sq+'"]')
  for(const uci of ['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','c2c3','g8f6']){
    await square(uci.slice(0,2)).click()
    await square(uci.slice(2)).click()
    await expect(square(uci.slice(2)).getByRole('img',{name:'Book'})).toBeVisible()
  }
  const toggle=page.getByRole('switch',{name:'Move evaluation'})
  await toggle.click()
  await expect(page.locator('.badge')).toHaveCount(0)
  await toggle.click()
  const badge=square('f6').getByRole('img',{name:'Book'})
  await expect(badge).toBeVisible()
  const bounds=await square('f6').boundingBox()
  const symbol=await badge.boundingBox()
  expect(symbol!.x).toBeGreaterThan(bounds!.x+bounds!.width/2)
  expect(symbol!.y+symbol!.height).toBeLessThan(bounds!.y+bounds!.height/2)
  const wasm=page.waitForResponse(r=>r.url().endsWith('/stockfish-19-lite-single.wasm') && r.ok())
  await square('d2').click()
  await square('d3').click()
  await wasm
  await expect(square('d3').getByRole('img',{name:/Excellent|Good|Inaccuracy|Mistake|Blunder/})).toBeVisible({timeout:30_000})
  await page.getByRole('switch',{name:'Move validation'}).click()
  await expect(page.locator('.badge')).toHaveCount(0)
})

for(const width of [320,390,801]) test('badge clears destination and piece at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:844})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/#open')
  await page.locator('[data-square=e2]').click()
  await page.locator('[data-square=e4]').click()
  const destination=page.locator('[data-square=e4]')
  await expect(destination.getByRole('img',{name:'Book'})).toBeVisible()
  const geometry=await destination.evaluate(async square=>{
    const box=square.getBoundingClientRect()
    const mark=getComputedStyle(square.querySelector('.dest')!,'::before')
    const badge=square.querySelector('.badge')!
    const rect=badge.getBoundingClientRect()
    const outline=parseFloat(getComputedStyle(badge).outlineWidth)
    const topGap=rect.top-box.top-outline-parseFloat(mark.top)-parseFloat(mark.borderTopWidth)
    const rightGap=box.right-rect.right-outline-parseFloat(mark.right)-parseFloat(mark.borderRightWidth)
    const piece=square.querySelector('img')!
    const pieceBox=piece.getBoundingClientRect()
    const overlaps:string[]=[]
    for(const side of ['white','black']) for(const type of ['pawn','knight','bishop','rook','queen','king']){
      const image=new Image()
      image.src='./assets/pieces/'+side+'-'+type+'.svg'
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=200
      const ctx=canvas.getContext('2d')!
      ctx.drawImage(image,0,0,200,200)
      const scale=200/pieceBox.width
      const left=Math.floor((rect.left-outline-pieceBox.left)*scale)
      const top=Math.floor((rect.top-outline-pieceBox.top)*scale)
      const pixels=ctx.getImageData(left,top,Math.ceil((rect.width+2*outline)*scale)+1,Math.ceil((rect.height+2*outline)*scale)+1).data
      if(pixels.some((alpha,i)=>i%4===3 && alpha>0)) overlaps.push(side+' '+type)
    }
    return {topGap,rightGap,overlaps}
  })
  expect(geometry.topGap).toBeGreaterThan(0)
  expect(geometry.rightGap).toBeGreaterThan(0)
  expect(geometry.overlaps).toEqual([])
})
