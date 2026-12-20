import {test,expect} from '@playwright/test'

test('plays the setup, replies, and restores the visible puzzle',async({page})=>{
  await page.goto('/#puzzles')
  await expect(page.getByText('Tactical puzzle')).toBeVisible()
  await page.evaluate(()=>{
    localStorage.setItem('chesscape:/:puzzles',JSON.stringify({version:1,snapshot:{
      difficulty:500,id:'CyQ6i',accepted:[],flipped:false,coordinates:true,evaluation:false
    }}))
  })
  await page.reload()
  const square=(name:string)=>page.locator('[data-square="'+name+'"]')
  const move=async(from:string,to:string)=>{await square(from).click();await square(to).click()}
  await expect(page.getByRole('group',{name:'Chessboard, Black at bottom'})).toBeVisible()
  await expect(square('d5')).toHaveAccessibleName('d5, white queen')
  await move('a3','c1')
  await expect(square('d1')).toHaveAccessibleName('d1, white rook')
  await page.reload()
  await expect(square('d1')).toHaveAccessibleName('d1, white rook')
  await move('c1','d1')
  await expect(square('e1')).toHaveAccessibleName('e1, white knight')
  await expect(page.getByText('Playing reply…')).toHaveCount(0)
  await move('d1','e1')
  await expect(page.getByRole('heading',{name:'Checkmate'})).toBeVisible()
  await page.getByRole('button',{name:'Next puzzle'}).click()
  await expect(page.getByText('#CyQ6i')).toHaveCount(0)
})
