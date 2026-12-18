import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const {GL,OUT='.work/openings',SITE='http://127.0.0.1:5190/',STRESS,RAW}=process.env
await mkdir(OUT,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
  const p=await browser.newPage(GL?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1280,height:768}})
  p.setDefaultTimeout(45000)
  const chunks=[]
  p.on('request',r=>{if(/\/(mirror|weaver|cathedral|lanterns)(-|\.ts)/.test(r.url())&&!r.url().includes('secret/'))chunks.push(new URL(r.url()).pathname)})
  p.on('framenavigated',()=>console.log('navigation'))
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,320))})
  p.on('console',m=>{if(['error','warning'].includes(m.type())&&errors.length<8&&/error|invalid|fail/i.test(m.text())){console.warn(m.text().slice(0,300));if(m.type()==='error')errors.push('console')}})
  await p.addInitScript(gl=>localStorage.setItem('noel.quality',gl?'0':'4'),!!GL)
  await p.goto(SITE+'?review'+(GL?'&gl':'')+(RAW?'&raw':''))
  await p.waitForSelector('body[data-backend]')
  console.log('backend',await p.getAttribute('body','data-backend'),await p.getAttribute('#stage canvas','data-quality'),chunks)
  assert.deepEqual(chunks,[])
  const click=id=>p.click('#'+id)
  const log=[]
  for(let n=0;n<Number(STRESS||1);n++){
    for(const [gift,samples] of Object.entries({celestial:[2,9,13,20,29,34,41,46],secret:[2,9,16,26,34,42,50],wishGift:[2,8,16,23,32,41,48],crystal:[2,7,13,21,28,36,44]})){
      const begin=Date.now()
      await click('gifts');await click(gift)
      await p.waitForFunction(()=>document.querySelector('.opening-actions button:not(:disabled)'))
      await p.waitForFunction(()=>document.querySelector('.opening-actions button')?.textContent?.match(/Participate|亲手开启/),null,{timeout:12500})
      if(await p.isVisible('#hold'))await click('hold')
      console.log(gift,Date.now()-begin,chunks)
      for(const t of STRESS?[12,samples.at(-1)]:samples){
        if(t===samples.at(-1))await click('giftSkip')
        else await p.locator('#scrub').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},t)
        await p.waitForTimeout(STRESS?85:360)
        if(!STRESS)await p.screenshot({path:OUT+'/'+gift+t+'.jpg',quality:90})
      }
      if(!STRESS){
        await click('giftReplay')
        await p.locator('.opening-actions button').first().click()
        await p.locator('.opening-actions button').nth(1).press('Enter')
        await p.locator('.opening-actions button').first().click()
        await click('giftSkip');await p.waitForSelector('#giftAction')
      }
      await p.waitForSelector('#giftAction')
      if(!STRESS&&gift==='celestial'){
        await click('openLetter')
        await p.waitForSelector('#reading')
        await click('giftClose')
        await p.waitForSelector('#openLetter')
      }
      await click('giftClose')
      if(STRESS)await p.evaluate(()=>window.review.w.visit.reset())
      await p.waitForSelector('#visit',{state:'hidden'})
      await p.waitForTimeout(100)
      log.push(await p.evaluate(()=>window.review?.w.renderer.info.memory))
    }
  }
  await click('gifts');await click('stardust');await click('giftSkip')
  await p.waitForFunction(()=>document.querySelector('#giftAction')?.getClientRects().length)
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('noel.gifts')||'{"openedGiftIds":[]}').openedGiftIds.includes('stardust'))
  if(!STRESS){
    await click('openLetter');await p.waitForSelector('#giftSkip');await click('giftSkip')
    await p.waitForSelector('#reading');await click('giftClose');await p.waitForSelector('#openLetter')
  }
  await click('giftClose');await p.waitForSelector('#visit',{state:'hidden'});await click('gifts')
  assert.equal(await p.locator('#library option').count(),6)
  await writeFile(OUT+'/audit.json',JSON.stringify({log,errors,chunks}))
  console.log(log.at(-1),errors.slice(0,3))
  assert.equal(errors.length,0)
  if(Number(STRESS)>=5){
    // Compare the same post-exit point, giving streamed HQ maps two full rounds.
    const settled=log.filter((_,i)=>i%4===3).slice(-3)
    for(const key of ['geometries','attributes','textures','renderTargets']){
      assert.ok(settled.every(x=>Number.isFinite(x[key])&&x[key]===settled[0][key]),key+' did not stabilize')
    }
  }
}finally{await browser.close()}
