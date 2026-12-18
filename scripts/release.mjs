import { readFileSync,writeFileSync,readdirSync,mkdirSync,copyFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { dirname,extname } from 'node:path'
import assert from 'node:assert/strict'
import { profiles } from '../src/loading/plan.ts'

const sha = data => createHash('sha256').update(data).digest('hex')
const assets={},shell=[]
const types={html:'text/html',js:'text/javascript application/javascript',css:'text/css',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2 application/font-woff2 application/octet-stream',woff:'font/woff application/font-woff application/octet-stream',jpg:'image/jpeg',glb:'model/gltf-binary application/octet-stream',hdr:'application/octet-stream image/vnd.radiance',png:'image/png',bin:'application/octet-stream',mp3:'audio/mpeg',txt:'text/plain',pdf:'application/pdf'}
const bundle=JSON.parse(readFileSync('dist/.vite/manifest.json'))
const chunks=Object.values(bundle)
const openings=new Set(chunks.filter(c=>c.src?.startsWith('src/unwrapping/')||['craft','geometry','cinema','motion'].includes(c.name)).map(c=>c.file))
const paths=new Set(['index.html',...chunks.flatMap(c=>[c.file,...(c.css??[]),...(c.assets??[])]),
  ...readdirSync('public',{recursive:true,withFileTypes:true}).filter(d=>d.isFile())
    .map(d=>(d.parentPath+'/'+d.name).replaceAll('\\','/').slice(7))])
for(const path of [...paths].sort()){
  const f='dist/'+path,bytes=readFileSync(f),hash=sha(bytes),size=bytes.length,ext=extname(path).slice(1)
  assert(types[ext] && size<=24*1024*1024 && !/admin|atelier|service\/|backup|\.env|private/i.test(path),path)
  if(/^(html|css|js)$/.test(ext))assert(!/-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{35}|GITHUB_CLIENT_SECRET|DATA_ENCRYPTION_KEYRING/.test(bytes.toString()),path)
  const media=/\.(glb|bin|png|webp|hdr)$/.test(path) && !['reflection.webp','horizon.webp'].includes(path)
  const url=media?'media/'+hash.slice(0,16)+'/'+path:path
  if(media){
    mkdirSync(dirname('dist/'+url),{recursive:true})
    copyFileSync(f,'dist/'+url)
  } else if (/^(index.html|horizon.webp|star.svg|assets\/.+\.(js|css|woff2))$/.test(path)){
    shell.push({path,lazy:openings.has(path),integrity:Buffer.from(hash,'hex').toString('base64'),mime:types[ext].split(' ')})
  }
  assets[path]={url,sha:hash,size,type:types[ext].split(' ')[0]}
}
const cinema={}
for(const [id,module] of Object.entries({'the-other-side':'mirror','celestial-weaver':'weaver','winter-cathedral':'cathedral','thousand-lights':'lanterns'})){
  const entry=bundle['src/unwrapping/'+module+'.ts']
  const badge='cinema/'+(module==='lanterns'?'lantern':module)
  const tiers={lite:[badge+'-lite.glb','intro/powder.webp'],fine:[badge+'-fine.glb','detail/grain.webp']}
  const dependencies=(entry.imports??[]).map(k=>bundle[k].file)
  for(const key of [entry.file,...dependencies,...Object.values(tiers).flat()])assert(assets[key],key)
  cinema[id]={release:'noel-cinema-2',entry:entry.file,dependencies,tiers,readyBy:0,critical:true,license:'MIT + CC0'}
}
const build=sha(JSON.stringify({assets,cinema})).slice(0,16)
for(const [tier,paths] of Object.entries(profiles)){
  const size=paths.reduce((n,k)=>n+assets[k].size,0)
  assert.equal(new Set(paths).size,paths.length)
  assert(size<=(tier==='light'?3000000:8000000))
  console.log(tier,size)
}
// An open V1 tab may request an old dynamic import after the V2 cutover.
const legacyDir='production/cinema/v1/'
const legacy=JSON.parse(readFileSync(legacyDir+'99a31a483b0e75f7.json'))
for(const [path,digest] of Object.entries(legacy)){
  assert(/^assets\/[\w-]+\.js$/.test(path)&&!assets[path])
  const data=gunzipSync(readFileSync(legacyDir+path.slice(7)+'.gz'))
  assert.equal(sha(data),digest)
  writeFileSync('dist/'+path,data)
}
writeFileSync('dist/manifest.json',JSON.stringify({build,profiles,assets,cinema,legacy}))
writeFileSync('dist/sw.js',readFileSync('scripts/shell-worker.js','utf8').replace('BUILD_ID',build).replace('SHELL_ENTRIES',JSON.stringify(shell)))
writeFileSync('dist/_headers',`/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/manifest.json
  Cache-Control: no-cache
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/media/*
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *
  Timing-Allow-Origin: https://merrychristmas.cc.cd
`)
const out='.work/publish-'+build
for(const path of [...Object.values(assets).map(a=>a.url),...Object.keys(legacy),'manifest.json','sw.js','_headers']){
  mkdirSync(dirname(out+'/'+path),{recursive:true})
  copyFileSync('dist/'+path,out+'/'+path)
}
assert(shell.some(a=>a.path==='index.html') && shell.some(a=>a.path.endsWith('.js')))
for(const {url,sha:expected} of Object.values(assets))assert.equal(sha(readFileSync(out+'/'+url)),expected)
console.log(build,Object.values(assets).reduce((n,k)=>n+k.size,0),'public bytes')
