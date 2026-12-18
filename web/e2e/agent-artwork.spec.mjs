import {readFile, readdir} from 'node:fs/promises'
import {expect, test} from '@playwright/test'

test('publishes the approved PNG for every Agent portrait and full-body icon', async ({request}) => {
  const artwork = new URL('../../docs/design/assets/agents/', import.meta.url)
  const files = (await readdir(artwork)).filter(name => name.endsWith('.png'))
  expect(files).toHaveLength(24)
  for (const filename of files) {
    const response = await request.get('./agents/' + filename)
    expect(response.ok(), filename).toBe(true)
    expect((await response.body()).equals(await readFile(new URL(filename, artwork))), filename).toBe(true)
  }
})
