// Extract the original index.html and src of 564074b to .work/before first.
import { createServer } from 'vite'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
const server=await createServer({configFile:false,root:resolve('.work/before'),publicDir:resolve('public'),server:{host:'127.0.0.1',port:5173,strictPort:true,fs:{allow:[process.cwd()]}}})
await server.listen()
const b=await chromium.launch({channel:'chrome'})
try{
 for(const tag of ['before','after']){
  const p=await b.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>console.log(e.message.slice(0,100)))
  await p.addInitScript(()=>localStorage.setItem('noel.quality','4'))
  await p.goto('http://127.0.0.1:'+(tag==='before'?5173:5190)+'/?review&raw')
  await p.waitForSelector('body[data-backend]')
  await p.click('#hide')
  await p.evaluate(()=>{review.story.paused=true;review.w.controls.glow=false})
  for(const t of [3,23,39,44.5]){
   await p.evaluate(t=>{review.story.seek(t);review.story.clock=16},t)
   if(t===39 && tag==='after')await p.waitForFunction(()=>performance.getEntriesByName('shot-hero-ready').length)
   await p.waitForTimeout(1350)
   await p.screenshot({path:'artifacts/performance/'+tag+'-'+t+'.jpg',quality:95})
   console.log(tag,t)
  }
  await p.close()
 }
}finally{await b.close();await server.close()}
