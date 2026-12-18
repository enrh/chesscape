import {expect,test} from '@playwright/test'

test('move grade follows destination through rotation and toggle',async({page})=>{
  await page.goto('/')
  const square=(key:string)=>page.locator('[data-square="'+key+'"]')
  await square('e2').click()
  await expect(square('e2')).toHaveAttribute('aria-pressed','true')
  await square('e4').click()
  const badge=square('e4').getByTitle('Book')
  await expect(badge).toHaveText('▤')
  await page.getByRole('button',{name:'Flip board'}).click()
  const box=await square('e4').boundingBox(), mark=await badge.boundingBox()
  expect(mark!.x).toBeGreaterThan(box!.x+box!.width/2)
  expect(mark!.y).toBeLessThan(box!.y+box!.height/4)
  await page.getByRole('button',{name:'Move evaluation'}).click()
  await expect(badge).toHaveCount(0)
})

test('bundled engine grades a non-book move',async({page})=>{
  await page.goto('/')
  await page.locator('[data-square=a2]').click()
  await page.locator('[data-square=a3]').click()
  await expect(page.locator('[data-square=a3] .move-grade')).toBeVisible({timeout:20000})
})
