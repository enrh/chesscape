import { start, type ModeRegistration } from '../src/app/start'
import { noEvaluation } from '../src/app/contracts'
import { register } from '../src/app/mode'
import { sample } from './sample'
import type { Mode } from '../src/app/storage'

const install = (mode: Mode): ModeRegistration => (storage, evaluate) =>
  register(mode, sample, storage, evaluate)
start({open: install('open'), vision: install('vision'), puzzles: install('puzzles'), agents: install('agents')}, noEvaluation)
