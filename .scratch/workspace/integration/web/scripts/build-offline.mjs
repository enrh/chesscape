import {join,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {readdir,readFile,writeFile} from 'node:fs/promises'

const dist=new URL('../dist/',import.meta.url)
const files=await readdir(dist,{recursive:true,withFileTypes:true})
const assets=[]
for(const file of files.filter(file=>file.isFile())){
  const path=join(file.parentPath,file.name)
  const url=relative(fileURLToPath(dist),path)
  // The downloadable engine source archive is not a runtime asset.
  if(url==='sw.js' || url.endsWith('.tar.gz')) continue
  const digest=createHash('sha256').update(await readFile(path)).digest('base64')
  assets.push({url,integrity:'sha256-'+digest})
}
assets.sort((a,b)=>a.url.localeCompare(b.url))
const manifest=JSON.stringify(assets)
const version=createHash('sha256').update(manifest).digest('hex')
const worker=await readFile(new URL('./worker.js',import.meta.url),'utf8')
await writeFile(new URL('sw.js',dist),'const version='+JSON.stringify(version)+'\nconst assets='+manifest+'\n'+worker)
