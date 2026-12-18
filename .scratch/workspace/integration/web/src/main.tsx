/// <reference types="vite/client" />
import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {OpenBoard} from './OpenBoard'
import {Vision} from './Vision'
import {Puzzles} from './Puzzles'
import {Agents} from './Agents'
import './styles.css'

function App() {
  const [mode,setMode] = useState(location.hash)
  useEffect(()=>{
    const change = ()=>setMode(location.hash)
    window.addEventListener('hashchange',change)
    return ()=>window.removeEventListener('hashchange',change)
  },[])
  const [offlineReady,setOfflineReady]=useState(false)
  useEffect(()=>{
    if(!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const workers=navigator.serviceWorker
    const script=new URL('./sw.js',document.baseURI).href
    let port:MessagePort|undefined
    let retry:number|undefined
    let delay=2500
    const check=()=>{
      window.clearTimeout(retry)
      port?.close()
      const worker=workers.controller
      if(worker?.scriptURL!==script){setOfflineReady(false);return}
      const channel=new MessageChannel()
      port=channel.port1
      port.onmessage=event=>{
        setOfflineReady(event.data===true)
        if(event.data===true) delay=2500
        else {
          retry=window.setTimeout(check,delay)
          delay=Math.min(delay*2,60000)
        }
        channel.port1.close()
      }
      worker.postMessage('verify-cache',[channel.port2])
    }
    check()
    workers.addEventListener('controllerchange',check)
    window.addEventListener('online',check)
    window.addEventListener('offline',check)
    window.addEventListener('focus',check)
    workers.register('./sw.js').then(check).catch(()=>{})
    return ()=>{
      window.clearTimeout(retry)
      port?.close()
      workers.removeEventListener('controllerchange',check)
      window.removeEventListener('online',check)
      window.removeEventListener('offline',check)
      window.removeEventListener('focus',check)
    }
  },[])
  const pages = [
    {hash:'#open-board', label:'Open Board', component:OpenBoard},
    {hash:'#vision', label:'Vision', component:Vision},
    {hash:'#puzzles', label:'Puzzles', component:Puzzles},
    {hash:'#agents', label:'Agents', component:Agents},
  ]
  const current = pages.find(page=>page.hash===mode) ?? pages[0]
  const Screen = current.component
  return <div className="frame"><header><span>◩</span> Chesscape {offlineReady && <small>Ready offline</small>}</header><nav aria-label="Modes">
    {pages.map(page=><a key={page.hash} href={page.hash} aria-current={page===current?'page':undefined}>{page.label}</a>)}
  </nav><Screen/></div>
}
createRoot(document.getElementById('root')!).render(<App/>)
