import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try {
  const p=await browser.newPage()
  p.setDefaultTimeout(20000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto('http://127.0.0.1:5190/?review')
  await p.waitForFunction(()=>window.review?.w?.presents)
  await p.click('#gifts')
  await p.click('#crystal')
  await p.evaluate(()=>{
    const v=review.w.visit
    Object.assign(v,{time:4,elapsed:4,paused:true})
    for(const value of ['2','3']){
      const q=document.querySelector('#visitQuality')
      q.value=value
      q.dispatchEvent(new Event('change'))
    }
  })
  await p.waitForFunction(()=>review.w?.level===2)
  assert.equal(await p.locator('#stage canvas').count(),1)
  const gpu=await p.evaluate(()=>review.w.gpu)
  if(gpu){
    // Exercise the application callback without resetting the physical GPU.
    await p.evaluate(()=>review.w.renderer.onDeviceLost({reason:'test'}))
    await p.waitForSelector('body[data-backend=webgl]')
    assert.deepEqual(await p.evaluate(()=>[review.w.visit.gift,review.w.visit.time,review.w.visit.paused]),['crystal',4,true])
  }
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    document.dispatchEvent(new Event('visibilitychange'))
    review.w.visit.paused=false
  })
  await p.waitForTimeout(450)
  assert.equal(await p.evaluate(()=>review.w.visit.time),4)
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
  await p.waitForFunction(()=>review.w.visit.time>4.1)
  await p.click('#giftClose')
  await p.waitForSelector('#visit',{state:'hidden'})
  assert.deepEqual(errors,[])
  console.log({rapidSwitch:true,gpuLossCallback:gpu,visibilityHandler:true})
} finally{await browser.close()}
