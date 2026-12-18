const scope=self.registration.scope
const prefix='chesscape:'+scope+':'
const release=prefix+version
const urls=new Set(assets.map(asset=>new URL(asset.url,scope).href))

const shell=new URL('index.html',scope)
const marker='<meta name="chesscape-agent-play" content="enabled">'

function htmlResponse(html){
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}})
}

async function download(asset){
  const url=new URL(asset.url,scope)
  if(url.href!==shell.href){
    const response=await fetch(url,{integrity:asset.integrity,cache:'reload'})
    if(!response.ok) throw Error('Asset unavailable')
    return response
  }
  const response=await fetch(shell,{cache:'reload'})
  if(!response.ok) throw Error('Shell unavailable')
  const html=await response.text()
  const canonical=html.replace(marker,'')
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical))
  if('sha256-'+btoa(String.fromCharCode(...new Uint8Array(digest)))!==asset.integrity)
    throw Error('Shell integrity mismatch')
  return htmlResponse(html)
}

async function cacheAsset(cache,asset){
  const response=await download(asset)
  await cache.put(new URL(asset.url,scope),response.clone())
  return response
}

async function completeCache(){
  const cache=await caches.open(release)
  const entries=new Set((await cache.keys()).map(request=>request.url))
  const missing=assets.filter(asset=>!entries.has(new URL(asset.url,scope).href))
  await Promise.all(missing.map(asset=>cacheAsset(cache,asset)))
}

self.addEventListener('install',event=>{
  event.waitUntil(completeCache())
})

self.addEventListener('message',event=>{
  if(event.data==='verify-cache' && event.ports[0]){
    event.waitUntil(completeCache().then(()=>event.ports[0].postMessage(true),
      ()=>event.ports[0].postMessage(false)))
  }
})

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(prefix) && key!==release) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET') return
  const url=new URL(request.url)
  url.hash=''
  if(request.mode==='navigate' && url.origin===shell.origin &&
    (url.pathname===new URL(scope).pathname || url.pathname===shell.pathname)){
    event.respondWith((async()=>{
      const cache=await caches.open(release)
      const installed=await cache.match(shell.href)
      if(!installed) return cacheAsset(cache,assets.find(asset=>asset.url==='index.html'))
      // The hosted server injects its deployment setting into the HTML at request time.
      try{
        const response=await fetch(request,{cache:'no-store',signal:AbortSignal.timeout(3500)})
        if(response.ok && response.headers.get('content-type')?.includes('text/html')){
          const hosted=(await response.text()).includes(marker)
          const html=await installed.clone().text()
          if(hosted!==html.includes(marker)){
            const updated=htmlResponse(hosted?html.replace('<head>','<head>'+marker):html.replace(marker,''))
            await cache.put(shell.href,updated.clone())
            return updated
          }
        }
      }catch{ /* The installed release serves offline navigations. */ }
      return installed
    })())
    return
  }
  if(urls.has(url.href)){
    event.respondWith((async()=>{
      const cache=await caches.open(release)
      return await cache.match(url.href) ?? cacheAsset(cache,assets.find(asset=>new URL(asset.url,scope).href===url.href))
    })())
  }
})
