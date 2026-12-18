import {useEffect,useState} from 'react'
import type {Chess,Square} from 'chess.js'
import {evaluateMove,type Grade} from './evaluation'

export function useMoveGrade(game:Chess,enabled:boolean) {
  const [result,setResult]=useState<{game:Chess,square:Square,grade:Grade}>()
  useEffect(()=>{
    setResult(undefined)
    if (!enabled) return
    const history=game.history({verbose:true})
    const last=history.at(-1)
    if (!last) return
    return evaluateMove(history[0].before,last.lan,grade=>setResult({game,square:last.to,grade}),
      history.slice(0,-1).map(move=>move.lan))
  },[game,enabled])
  return enabled && result?.game===game ? result : undefined
}
