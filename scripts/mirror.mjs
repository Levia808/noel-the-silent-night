import { copyFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { dirname } from 'node:path'
const src=process.argv[2]
assert(src,'Specify the extracted GitHub Pages artifact')
const {assets,build,legacy={}}=JSON.parse(readFileSync(src+'/manifest.json'))
const root='.work/edge-'+build
const dest=root+'/site'
assert(!existsSync(dest),'Use the existing verified output or a fresh release')
mkdirSync(root,{recursive:true})
copyFileSync('edge/wrangler.json',root+'/wrangler.json')
const copy=(from,path)=>{
  mkdirSync(dirname(dest+'/'+path),{recursive:true})
  copyFileSync(from,dest+'/'+path)
}
for(const {url,sha} of Object.values(assets)){
  assert(/^[a-z0-9_./-]+$/i.test(url) && !url.includes('..') && !url.startsWith('/'))
  assert.equal(createHash('sha256').update(readFileSync(src+'/'+url)).digest('hex'),sha)
  copy(src+'/'+url,url)
}
for(const [path,sha] of Object.entries(legacy)){
  assert(/^assets\/[\w-]+\.js$/.test(path)&&!assets[path])
  assert.equal(createHash('sha256').update(readFileSync(src+'/'+path)).digest('hex'),sha)
  copy(src+'/'+path,path)
}
for(const p of ['sw.js','_headers','manifest.json'])copy(src+'/'+p,p)
copy('edge/recipient.js','_worker.js')
copy('edge/_routes.json','_routes.json')
console.log('Verified static build',build)
