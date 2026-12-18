import {expect, test} from '@playwright/test'

const names = ['Pip','Patch','Kite','Mica','Rivet','Juno','Flint','Nyx','Sable','Cipher','Vesper','Axiom']
const ratings = [800,950,1100,1250,1400,1550,1700,1850,2000,2150,2300,2400]

test('browse every Agent and restore or clear the selection independently', async ({page}) => {
  const apiRequests:string[] = []
  await page.route('**/api/**', route => {
    apiRequests.push(route.request().url())
    return route.abort()
  })
  await page.goto('./')
  await page.getByRole('button',{name:'Flip board'}).click()
  await page.getByRole('link',{name:'Agents',exact:true}).click({timeout:2000})
  await expect(page.getByRole('heading',{name:'Agent roster',exact:true})).toBeVisible()
  await expect(page.getByText('Public demo · Browse all 12 Agents')).toBeVisible()
  await expect(page.getByAltText('Pip avatar')).toHaveCSS('height','52px')
  await expect(page.getByAltText('Pip full-body icon')).toHaveCSS('height','128px')
  await expect(page.getByText('Play on a configured self-hosted instance.')).toBeVisible()
  for (const [index,name] of names.entries()) {
    const card = page.getByRole('button',{name:name+' · Elo '+ratings[index],exact:true})
    await card.click()
    await expect(card).toHaveAttribute('aria-pressed','true')
    if(test.info().project.name==='mobile') await expect(page.getByRole('heading',{name:name+' · Elo '+ratings[index]})).toBeInViewport()
    for (const type of ['avatar','full-body icon']) {
      const image = page.getByAltText(name+' '+type)
      await expect(image).toBeVisible()
      await expect(image).toHaveAttribute('src',new RegExp(name.toLowerCase()+'-'+(type==='avatar'?'avatar':'full')+'[.-]'))
      await expect.poll(()=>image.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    }
  }
  await page.reload()
  await expect(page.getByRole('heading',{name:'Axiom · Elo 2400'})).toBeVisible()
  await page.getByRole('button',{name:'Clear local activity'}).click()
  await page.reload()
  await expect(page.getByRole('heading',{name:'Pip · Elo 800'})).toBeVisible()
  await expect(page.locator('.board')).toHaveCount(0)
  await page.getByRole('link',{name:'Open Board',exact:true}).click()
  await expect(page.locator('.square').first()).toHaveAttribute('aria-label',/h1/)
  expect(apiRequests).toEqual([])
})
