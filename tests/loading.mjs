import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
const out=process.env.OUT||'artifacts/performance'
await mkdir(out,{recursive:true})
const release=JSON.parse(await readFile('dist/manifest.json'))
const server=await preview({base:'/noel/',build:{outDir:'.work/publish-'+release.build},preview:{host:'127.0.0.1',port:5176,strictPort:true}})
const base='http://127.0.0.1:5176/noel/'
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
const ready='body[data-backend]'
const shot=(p,name)=>p.screenshot({path:out+'/'+name+'.jpg',quality:93})
async function open(size,record=false){
 const page=await browser.newPage({viewport:size,recordVideo:record?{dir:'.work',size}:undefined})
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  window.steps=[]
  new MutationObserver(()=>{
   const v=document.querySelector('#track')?.getAttribute('aria-valuenow')
   if(v!=null && window.steps.at(-1)!==+v) {
    window.steps.push(+v)
    if(+v===100 && (!document.querySelector('#stage canvas')||!performance.getEntriesByName('scene-ready').length))throw Error('Early ready')
   }
  }).observe(document,{subtree:true,attributeFilter:['aria-valuenow']})
 })
 return page
}
try{
 const p=await open({width:1280,height:768},true)
 const session=await p.context().newCDPSession(p)
 await session.send('Network.enable')
 await session.send('Network.emulateNetworkConditions',{offline:false,latency:85,downloadThroughput:1000000,uploadThroughput:500000})
 await p.goto(base,{waitUntil:'domcontentloaded'})
 await p.click('#pAuto')
 for(const progress of [20,40,55,90]){
  await p.waitForFunction(v=>window.steps.at(-1)>=v,progress)
  await shot(p,'stage-'+progress)
  if(progress===40)await p.click('#pDetail')
  if(progress===55)await p.click('#pDetail')
 }
 await p.waitForSelector('#pEnter')
 await shot(p,'ready')
 const steps=await p.evaluate(()=>window.steps)
 console.log('progress',steps.join(','))
 assert(steps.length>8 && steps.at(-1)===100 && steps.every((v,i)=>!i || v>=steps[i-1]))
 await p.click('#pEnter')
 await p.waitForSelector(ready)
 await p.waitForTimeout(1200)
 await shot(p,'entered')
 const video=p.video()
 await p.close()
 await video.saveAs('.work/prologue.webm')
 const m=await open({width:390,height:844})
 const paths=[]
 m.on('request',r=>paths.push(new URL(r.url()).pathname))
 await m.route('**/gifts.glb',async r=>{
  await new Promise(resolve=>setTimeout(resolve,800))
  await r.continue()
 })
 await m.goto(base+'?gl')
 await m.click('#pAuto')
 await m.click('#pLang')
 await m.click('#pSave')
 await m.waitForSelector('#pEnter')
 await shot(m,'mobile-ready')
 await m.click('#pEnter')
 await m.waitForSelector(ready)
 assert.equal(await m.getAttribute('body','data-backend'),'webgl')
 await m.waitForTimeout(1600)
 await shot(m,'mobile-light')
 assert(!paths.some(k=>/alpine-ranges|pine-normal|ribbon.bin/.test(k)))
 await m.close()
 const a=await open({width:896,height:414})
 await a.route('**/moon.hdr',r=>r.fulfill({status:200,contentType:'application/octet-stream',body:'bad'}))
 await a.goto(base)
 await a.waitForSelector('#pRetry')
 await shot(a,'retry')
 await a.unroute('**/moon.hdr')
 await a.click('#pRetry')
 await a.waitForSelector(ready)
 await a.evaluate(async()=>navigator.serviceWorker.ready.then(()=>true))
 await a.reload()
 await a.waitForSelector(ready)
 assert(await a.evaluate(()=>!!navigator.serviceWorker.controller))
 const openings=async()=>a.evaluate(async()=>{
   const entries=await Promise.all((await caches.keys()).filter(k=>k.startsWith('noel-shell-')).map(async key=>(await (await caches.open(key)).keys()).map(r=>r.url)))
   return entries.flat().filter(u=>/\/(clock|paper|universe|frozen|mirror|weaver|cathedral|lanterns)-/.test(u))
 })
 assert.deepEqual(await openings(),[])
 await a.click('#gifts');await a.click('#celestial')
 await a.waitForSelector('.opening-actions button:enabled')
 await a.waitForFunction(()=>document.querySelector('.opening-actions button')?.textContent?.match(/Participate|亲手开启/))
 const cached=await openings()
 assert.equal(cached.length,1)
 assert.match(cached[0],/\/mirror-/)
 await a.context().setOffline(true)
 await a.reload()
 await a.waitForSelector(ready)
 await a.click('#gifts')
 await a.click('#celestial')
 await a.waitForSelector('.opening-actions button:enabled')
 await a.click('#giftSkip')
 await a.waitForSelector('#giftAction')
 await a.click('#giftClose')
 await a.waitForSelector('#visit',{state:'hidden'})
 await a.click('#gifts')
 await a.click('#stardust')
 await a.waitForSelector('#visit')
 await a.goto(base+'?test#secret')
 await a.waitForSelector('#privateEntry')
 assert(await a.evaluate(async()=>{
   for(const key of await caches.keys()){
     for(const r of await (await caches.open(key)).keys()){
      if(new URL(r.url).origin!==location.origin || r.url.includes('?') || /api|admin|oauth|secret/i.test(r.url))return false
     }
   }
   return true
 }))
 await a.context().setOffline(false)
 await a.close()
 assert.deepEqual(errors,[])
 console.log('manual, touch, integrity, recovery, offline gifts, cache isolation passed')
}finally{await browser.close();await server.close()}
