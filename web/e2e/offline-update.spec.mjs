import {test,expect} from '@playwright/test'
import {createServer} from 'node:http'
import {cp,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,extname} from 'node:path'
import {execFileSync} from 'node:child_process'

test('interrupt a release, reopen offline, then activate the complete update',async({page,context})=>{
  const temp=await mkdtemp(join(tmpdir(),'chesscape-update-'))
  let root='dist'
  let interrupt=false
  const server=createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname
    if(!path.startsWith('/demo/') || (interrupt && path.endsWith('.wasm'))){
      res.writeHead(503).end()
      return
    }
    const file=join(root,path.slice(6)||'index.html')
    try{
      const content=await readFile(file)
      const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.png':'image/png'}
      res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(content)
    }catch{res.writeHead(404).end()}
  })
  try{
    await cp('dist',join(temp,'dist'),{recursive:true})
    await cp('scripts',join(temp,'scripts'),{recursive:true})
    const index=join(temp,'dist/index.html')
    await writeFile(index,(await readFile(index,'utf8')).replace('<title>Chesscape','<title>New Chesscape'))
    execFileSync(process.execPath,[join(temp,'scripts/build-offline.mjs')])
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    const url='http://127.0.0.1:'+server.address().port+'/demo/'
    await page.goto(url)
    await expect(page.getByText('Ready offline')).toBeVisible()
    root=join(temp,'dist')
    interrupt=true
    const install=()=>page.evaluate(async()=>{
      const registration=await navigator.serviceWorker.ready
      const finished=new Promise(resolve=>registration.addEventListener('updatefound',()=>{
        const worker=registration.installing
        worker.addEventListener('statechange',()=>{
          if(['installed','redundant'].includes(worker.state)) resolve(worker.state)
        })
      },{once:true}))
      await registration.update()
      return finished
    })
    expect(await install()).toEqual('redundant')
    await context.setOffline(true)
    await page.reload()
    await expect(page).toHaveTitle('Chesscape')
    await expect(page.getByRole('button',{name:'Flip board'})).toBeVisible()
    await context.setOffline(false)
    interrupt=false
    expect(await install()).toEqual('installed')
    await page.goto('about:blank')
    await context.setOffline(true)
    await page.goto(url)
    await expect(page).toHaveTitle('New Chesscape')
    await page.reload()
    await expect(page).toHaveTitle('New Chesscape')
    await expect(page.getByText('Ready offline')).toBeVisible()
  }finally{
    server.closeAllConnections()
    server.close()
    await rm(temp,{recursive:true,force:true})
  }
})

test('switch a cached public origin to hosted Agent play and reload',async({page,context})=>{
  let hosted=false
  const server=deploymentServer(()=>hosted)
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    await page.goto('http://127.0.0.1:'+server.address().port+'/#agents')
    await expect(page.getByText('Ready offline')).toBeVisible()
    hosted=true
    for(let count=0;count<2;count++){
      await page.reload()
      await expect(page.locator('meta[name="chesscape-agent-play"]')).toHaveAttribute('content','enabled')
      await expect(page.getByText('Ready offline')).toBeVisible()
    }
    await context.setOffline(true)
    await page.goto(page.url().split('#')[0]+'#vision')
    await page.reload()
    await expect(page.getByRole('heading',{name:/vision/i}).first()).toBeVisible()
    await expect(page.locator('meta[name=chesscape-agent-play]')).toHaveCount(1)
    hosted=false
    await context.setOffline(false)
    await page.reload()
    await expect(page.locator('meta[name=chesscape-agent-play]')).toHaveCount(0)
  }finally{
    server.closeAllConnections()
    server.close()
  }
})

function deploymentServer(hosted, parent=false){
  return createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost')
    if(parent && url.pathname==='/parent.js'){
      res.writeHead(200,{'Content-Type':'text/javascript'}).end("self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))")
      return
    }
    if(parent && url.pathname==='/demo/sw.js'){
      res.writeHead(503).end()
      return
    }
    const path=url.pathname.replace(/^\/demo\//,'/')
    const file=join('dist',path==='/'?'index.html':path)
    try{
      let content=await readFile(file)
      if(hosted() && extname(file)==='.html'){
        content=content.toString().replace('<head>','<head><meta name="chesscape-agent-play" content="enabled">')
      }
      const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.png':'image/png'}
      res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(content)
    }catch{res.writeHead(404).end()}
  })
}

test('a parent worker cannot signal that a failed demo installation is ready',async({page})=>{
  const server=deploymentServer(()=>false,true)
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    await page.goto('http://127.0.0.1:'+server.address().port+'/demo/')
    await page.evaluate(()=>navigator.serviceWorker.register('/parent.js').then(()=>navigator.serviceWorker.ready))
    await page.reload()
    await expect.poll(()=>page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL)).toMatch(/parent\.js$/)
    await expect(page.getByRole('button',{name:'Flip board'})).toBeVisible()
    await expect(page.getByText('Ready offline')).toHaveCount(0)
  }finally{
    server.closeAllConnections()
    server.close()
  }
})
