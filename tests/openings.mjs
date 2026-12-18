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
  p.on('request',r=>{if(/\/(universe|clock|frozen|paper)(-|\.ts)/.test(r.url())&&!r.url().includes('secret/'))chunks.push(new URL(r.url()).pathname)})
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
    for(const [gift,samples] of Object.entries({celestial:[3,6,8,13,19,24],secret:[3,7,12,16,20,24],wishGift:[1,6,9,13,17,24],crystal:[3,7,11,15,19,25]})){
      const begin=Date.now()
      await click('gifts');await click(gift)
      await p.waitForFunction(()=>document.querySelector('.opening-actions button:enabled'))
      if(await p.isVisible('#hold'))await click('hold')
      console.log(gift,Date.now()-begin,chunks)
      for(const t of STRESS?[12,24]:samples){
        if(t===samples.at(-1))await click('giftSkip')
        else await p.locator('#scrub').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},t)
        await p.waitForTimeout(STRESS?85:360)
        if(!STRESS)await p.screenshot({path:OUT+'/'+gift+t+'.jpg',quality:90})
      }
      if(!STRESS){
        await click('giftReplay')
        await p.locator('.opening-actions button').first().click()
        await p.locator('.opening-actions button').last().press('Enter')
        await p.locator('.opening-actions button').first().click()
        await click('giftSkip');await p.waitForSelector('#giftAction')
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
  await click('giftClose');await p.waitForSelector('#visit',{state:'hidden'});await click('gifts')
  if(!STRESS)assert.equal(await p.locator('#library option').count(),6)
  await writeFile(OUT+'/audit.json',JSON.stringify({log,errors,chunks}))
  console.log(log.at(-1),errors.slice(0,3))
  assert.equal(errors.length,0)
}finally{await browser.close()}
