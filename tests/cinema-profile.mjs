import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.env.OUT||'.work/v2/profile'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const log=[],errors=[]
try{
  const p=await browser.newPage({viewport:{width:3840,height:2160}})
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>localStorage.setItem('noel.quality','4'))
  await p.goto('http://127.0.0.1:5190/?review&timing&metrics')
  await p.waitForSelector('body[data-backend=webgpu]')
  const click=id=>p.click('#'+id)
  for(const [gift,t] of Object.entries({celestial:33,secret:25,wishGift:30,crystal:22,stardust:14})){
    await click('gifts');await click(gift)
    if(gift!=='stardust')await p.waitForFunction(()=>review.w.visit.show?.make!==undefined)
    await p.locator('#scrub').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},t)
    await p.waitForTimeout(1400)
    await click('hold')
    const frame=await p.evaluate(async()=>{
      const values=[],gpu=[],cpu=[]
      const canvas=document.querySelector('#stage canvas')
      const start=performance.now()
      let prev=start
      while(prev-start<3200){
        const now=await new Promise(r=>requestAnimationFrame(r))
        if(now>prev)values.push(now-prev)
        prev=now
        for(const [key,arr] of [['cpu',cpu],['gpu',gpu]]){
          const n=Number(document.querySelector('#stats').dataset[key])
          if(Number.isFinite(n))arr.push(n)
        }
      }
      const pct=(a,f)=>a.sort((x,y)=>x-y)[Math.floor(a.length*f)]
      const {renderer,visit}=review.w
      return {width:canvas.width,height:canvas.height,time:visit.show?.clock??visit.time,frames:values.length,
        fps:1000*values.length/(prev-start),p95:pct(values,.95),cpuMedian:pct(cpu,.5),gpuMedian:pct(gpu,.5),
        calls:renderer.info.render.drawCalls,triangles:renderer.info.render.triangles,memory:renderer.info.memory.total}
    })
    log.push({gift,...frame})
    console.log(gift,Math.round(frame.fps),frame.width,frame.height)
    await p.screenshot({path:out+'/'+gift+'.jpg',quality:90})
    await click('giftClose')
    await p.waitForSelector('#visit',{state:'hidden'})
  }
  assert.deepEqual(errors,[])
}finally{
  await writeFile(out+'/profile.json',JSON.stringify({chrome:browser.version(),log,errors},null,2))
  await browser.close()
}
