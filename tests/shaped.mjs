import {chromium} from 'playwright'
import {preview} from 'vite'
import {writeFile} from 'node:fs/promises'
const b=await chromium.launch({channel:'chrome'})
const results=[]
try{
 for(const [key,outDir] of [['before','.work/before/dist'],['after','.work/gh-site']]){
  const s=await preview({build:{outDir},preview:{host:'127.0.0.1',port:5177,strictPort:true}})
  try{
   for(const mobile of [false,true]){
    for(let run=0;run<3;run++){
     const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:768},isMobile:mobile,hasTouch:mobile})
     const c=await p.context().newCDPSession(p)
     await c.send('Network.enable')
     await c.send('Network.emulateNetworkConditions',{offline:false,latency:85,downloadThroughput:1250000,uploadThroughput:400000})
     await p.addInitScript(()=>{
       const request=GPUAdapter.prototype.requestDevice
       GPUAdapter.prototype.requestDevice=async function(...a){
         const d=await request.apply(this,a)
         window.testQueue=d.queue
         return d
       }
       const observer=new MutationObserver(async()=>{
         if(!document.body?.dataset.backend)return
         observer.disconnect()
         const mark=k=>performance.getEntriesByName(k)[0]?.startTime
         const backend=performance.now()
         await window.testQueue.onSubmittedWorkDone()
         window.timeline={submitted:Math.round(mark('first-frame-submitted')??backend),
           ready:Math.round(mark('scene-ready')??performance.now()),controls:Math.round(mark('interactive-ready')??backend)}
       })
       observer.observe(document,{attributes:true,attributeFilter:['data-backend'],subtree:true})
     })
     for(const cache of ['cold','warm']){
       await p.goto('http://127.0.0.1:5177/',{waitUntil:'domcontentloaded'})
       await p.waitForFunction(()=>window.timeline)
       if(await p.evaluate(()=>!!performance.getEntriesByName('scene-ready').length)!==(key==='after'))throw Error('Unexpected app version')
       const result=await p.evaluate(()=>window.timeline)
       results.push({key,mobile,run,cache,...result})
       console.log(key,mobile,cache,result.ready)
     }
     await p.close()
     await writeFile('artifacts/performance/shaped.json',JSON.stringify(results,null,2))
    }
   }
  } finally{await s.close()}
 }
}finally{await b.close()}
