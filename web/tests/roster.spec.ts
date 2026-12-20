import { expect, test } from '@playwright/test'
import profiles from '../../docs/design/assets/agents/profiles.json' with { type: 'json' }

const projection = profiles.map(({id, intro, name, elo, about}) => ({id, intro, name, elo, about}))

for (const width of [1280, 390]) {
  test('browses all Agent artwork at width ' + width, async ({page}) => {
    await page.setViewportSize({width, height:900})
    const posts: string[] = []
    page.on('request', request => { if (request.method() === 'POST') posts.push(request.url()) })
    let online = false
    await page.route('**/api/agents', route => online ? route.fulfill({json:projection}) : route.fulfill({status:404}))
    const game = {id:'saved-juno', opponentId:'juno', moves:['e2e4'], attempt:null, interrupted:true, observation:null, actions:[]}
    await page.addInitScript(game => localStorage.setItem('chesscape:/:agents',
      JSON.stringify({version:1, snapshot:{selectedId:'pip', game}})), game)
    await page.goto('/#agents')
    await expect(page.getByRole('heading', {name:'Play unavailable'})).toBeVisible()
    await expect(page.locator('.board, .panel button')).toHaveCount(0)
    const cards = page.getByRole('group', {name:'Agent roster'})
    const panel = await page.locator('.panel').boundingBox()
    const grid = await cards.boundingBox()
    if (width < 800) expect(panel!.y + panel!.height).toBeLessThan(grid!.y)
    else expect(grid!.x + grid!.width).toBeLessThan(panel!.x)
    for (const profile of profiles) {
      const card = cards.getByRole('button', {name:profile.name + ' ' + profile.elo + ' Elo'})
      await card.click()
      await expect(card).toHaveAttribute('aria-current','true')
      await expect(page.locator('h2')).toHaveText(profile.name)
      await expect(page.getByText('Target Elo ' + profile.elo)).toBeVisible()
      await expect(page.getByText(profile.about)).toBeVisible()
      for (const [image, filename] of [
        [card.locator('img'), profile.artwork.portrait],
        [page.getByAltText(profile.name + ' in full costume'), profile.artwork.full_body],
      ] as const) {
        await expect(image).toHaveAttribute('src','./assets/agents/' + filename)
        await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
      }
    }
    online = true
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(page.getByRole('button',{name:'Start game'})).toBeVisible()
    await expect(page.getByRole('button',{name:'Resume game with Juno'})).toBeVisible()
    await expect(page.locator('.board')).toHaveCount(0)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('chesscape:/:agents')!).snapshot.game)).toEqual(game)
    if (width === 390) {
      const vesper = cards.getByRole('button', {name:/Vesper/})
      await vesper.focus()
      await vesper.press('Enter')
      const heading = page.getByRole('heading', {name:'Vesper'})
      await expect(heading).toBeFocused()
      await expect(heading).toBeInViewport()
      const start = page.getByRole('button', {name:'Start game'})
      await expect(start).toBeInViewport({ratio:1})
      await page.keyboard.press('Tab')
      await expect(start).toBeFocused()
    }
    await page.getByRole('button', {name:'Clear saved activity'}).click()
    await expect(page.getByRole('heading', {name:'Pip'})).toBeVisible()
    await expect(page.getByRole('button', {name:/Resume game/})).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('chesscape:/:agents'))).toBeNull()
    expect(posts).toEqual([])
  })
}
