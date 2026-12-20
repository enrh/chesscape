import { readFile } from 'node:fs/promises'
import { validatePuzzles } from '../src/modes/puzzles/validate.ts'

const rows = JSON.parse(await readFile(new URL('../public/data/puzzles.json',import.meta.url),'utf8'))
console.log(validatePuzzles(rows))
