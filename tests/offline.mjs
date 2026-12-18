import {chromium} from 'playwright'
import {preview} from 'vite'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const release=JSON.parse(await readFile('dist/manifest.json'))
const server=await preview({build:{outDir:'.work/publish-'+release.build},preview:{host:'127.0.0.1',port:5175,strictPort:true}})
const browser=await chromium.launch({channel:'chrome'})
const base='http://127.0.0.1:5175/'
try{
 const ctx=await browser.newContext()
 const p=await ctx.newPage()
 const counts={}
 let missing=true
 await p.route('**/media/**',r=>{
   const name=new URL(r.request().url()).pathname.split('/').at(-1)
   const n=counts[name]=(counts[name]||0)+1
   if(name==='stars.webp' && n===1)return r.fulfill({status:429,headers:{'retry-after':'1'}})
   if(name==='water.webp' && missing){
     return new Promise(resolve=>setTimeout(resolve,1600)).then(()=>r.fulfill({status:404}))
   }
   return r.continue()
 })
 await p.goto(base)
 await p.waitForSelector('#pRetry')
 assert.equal(counts['stars.webp'],2)
 assert.equal(counts['water.webp'],1)
 missing=false
 await p.click('#pRetry')
 await p.waitForSelector('body[data-backend]')
 assert.equal(counts['water.webp'],2)
 assert.equal(counts['moon.hdr'],1)
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 const other=await p.context().newPage()
 await other.goto(base+'#secret')
 await other.waitForSelector('#privateEntry')
 await other.close()
 // Control the document before requesting the optional film chunk.
 await p.reload()
 await p.waitForSelector('body[data-backend]')
 const play=async()=>{
   await p.click('#gifts');await p.click('#wishGift');await p.click('#giftSkip')
   await p.waitForSelector('#giftAction')
   await p.click('#giftClose')
   await p.waitForSelector('#visit',{state:'hidden'})
 }
 await play()
 await p.context().setOffline(true)
 await p.reload()
 await p.waitForSelector('body[data-backend]')
 await play()
 await p.click('#settings')
 await p.click('#clearMedia')
 await p.waitForFunction(()=>document.querySelector('#clearMedia').textContent.includes('0.00'))
 assert.equal(await p.evaluate(async()=> (await (await caches.open('noel-public-media-v1')).keys()).length),0)
 await p.context().setOffline(false)
 await p.close()
 const limited=await browser.newPage()
 await limited.addInitScript(()=>{navigator.storage.estimate=async()=>({quota:50000,usage:20000})})
 await limited.goto(base+'?data=low')
 await limited.waitForSelector('body[data-backend]')
 assert.equal(await limited.evaluate(async()=>(await caches.keys()).includes('noel-public-media-v1')),false)
 console.log('429, 404, file reuse, second tab, offline, storage quota passed')
}finally{await browser.close();await server.close()}
