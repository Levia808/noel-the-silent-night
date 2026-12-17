// Run against the local Vite development server. Camera controls are stripped from production.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = process.argv[2] || 'showcases/review'
await mkdir(dir,{recursive:true})
const browser = await chromium.launch({channel:'chrome'})
const log = {}
const errors = []
const desktop = {width:1440,height:810}
const mobile = {width:390,height:844}
const p = await browser.newPage({viewport:desktop,hasTouch:true})
p.on('pageerror', e => errors.push(e.message))
p.on('console', m => { if (m.type()==='error') errors.push(m.text().slice(0,200)) })
p.setDefaultTimeout(18000)
const wait = ms => p.waitForTimeout(ms)
const click = id => p.click('#'+id)
async function open(query='') {
  await p.goto('http://127.0.0.1:5190/?review&'+query)
  await p.waitForFunction(()=>window.review?.w?.presents)
  await p.evaluate(()=>{review.story.paused = true})
  await wait(870)
}
async function shot(name, delay=260) {
  await wait(delay)
  log[name]=await p.evaluate(()=>{
    const {w,story}=review
    const cam=w.camera.camera
    return {backend:document.body.dataset.backend,quality:w.level,resolution:[w.canvas.width,w.canvas.height],
      shot:w.camera.currentShot,mm:cam.getFocalLength(),time:story.t,clock:story.clock,position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),
      fov:cam.fov,offset:w.camera.offset,grade:w.controls.grade,gift:w.visit.gift,opening:w.visit.time,letter:w.visit.letter}
  })
  await p.screenshot({path:dir+'/'+name+'.jpg',quality:92})
}
async function frame(time, view, grade=0) {
  await p.evaluate(({time,view,grade})=>{
    const {w,story}=review
    w.visit.reset()
    w.controls.grade=grade
    story.seek(time)
    story.clock=time
    story.paused=true
    if(view){
      story.auto=false
      const [angle,distance,height,aim,fov]=view
      Object.assign(w.camera,{angle,distance,height,aim,fov})
    }
    w.render(0,false,innerWidth)
  },{time,view,grade})
}
async function gift(id,time) {
  await click('gifts')
  await click(id)
  await pose(time)
}
async function pose(time,letter=-1) {
  await p.evaluate(async ({time,letter})=>{
    const {w}=review
    Object.assign(w.visit,{paused:true,time,elapsed:time,letter})
    if (letter>=0 || w.visit.gift==='letter') await w.loadLetter()
  },{time,letter})
}
async function back() {
  await p.evaluate(()=>review.w.visit.reset())
  await p.waitForSelector('#visit',{state:'hidden'})
}
try {
  await open()
  await frame(1)
  await shot('opening',1350)
  await frame(6.7)
  await shot('poster',1450)
  await click('hide')
  await frame(73)
  await shot('wide',1000)
  await frame(8.25)
  await shot('reflection')
  await frame(63.65)
  await shot('climax')
  await frame(58)
  await shot('crown')
  for(const [name,t] of Object.entries({reveal:14.6,spire:17.3,balsam:23.2,glass:28.6,parcel:35,
    silk:40,unwrap:43,untying:44.3,fall:46.1,openingLid:48.95,dust:50.7,ascent:53.5,returned:69.6})){
    await frame(t)
    await shot(name,400)
  }
  for(const [name,view] of Object.entries({
      lake:[.1,13,.4,.32,35],bank:[1.2,15,2,.8,45],ridge:[-.49,22,4.7,6,36],
      explore:[.55,21,5,6.1,51],moon:[-2.2,16,6.1,12,65],
      overhead:[.18,13,22,.5,62],stack:[0,11,1.56,.5,32],low:[-.18,9,.54,.42,38],
      contact:[0,6,.29,.12,37],shore:[.21,9,1.49,-.19,42],
  })) {
    await frame(10,view)
    await shot(name)
  }
  for(const [i,name] of ['natural','luxury','blue'].entries()){
    await frame(11,[.04,9,1.48,.61,33],i)
    await shot(name)
  }
  await frame(73)
  await p.keyboard.press('h')
  await click('photo')
  await shot('photo')
  await click('close')
  await gift('stardust',1.45)
  await shot('selected')
  for(const pct of [0,25,50,75,100]){
    await pose(2+pct/25)
    await shot('cloth-'+pct)
  }
  await pose(2.9)
  await shot('ribbon')
  await pose(4.6)
  await shot('half')
  await pose(6.58)
  await shot('open')
  await pose(8.4)
  await shot('stardust')
  await back()
  await click('hide')
  await frame(10,[0,5.55,.76,.42,18])
  await shot('paper')
  await frame(10,[0,5.65,1.21,.69,15])
  await shot('bow')
  await frame(10,[0,13,.56,.11,19])
  await shot('gift-reflection')
  await p.keyboard.press('h')
  for(const id of ['crystal','musicGift','wishGift','secret','celestial','letterGift']) {
    await gift(id,8.4)
    await shot(id)
    if(id!=='letterGift') await back()
  }
  await click('giftAction')
  await pose(8.4,.57)
  await shot('letter-transition')
  await back()
  await frame(1)
  await click('card')
  for(const [name,t] of Object.entries({sealed:1.28,wax:1.82,flap:2.76,extract:4,fold:5.7,reading:6.5})){
    await pose(0,t)
    await shot(name)
  }
  await click('giftAction')
  await shot('editing')
  await click('close')
  await p.setViewportSize(mobile)
  await shot('phone-reading',540)
  await back()
  await frame(1)
  await shot('phone',1350)
  for(const t of [1,9,17,23,28,35,40,45,49,54,58,64,74]) {
    await frame(t)
    await shot('mobile-'+t)
  }
  await gift('crystal',8.4)
  await shot('phone-gift')
  await p.setViewportSize({width:844,height:390})
  await shot('landscape')
  await p.setViewportSize(desktop)
  await open('gl')
  assert.equal(await p.getAttribute('body','data-backend'),'webgl')
  await frame(6.7)
  await shot('webgl',1350)
  await gift('musicGift',8.4)
  await shot('webgl-gift')
  await open('terrain=clear')
  await click('hide')
  await frame(72)
  await shot('no-fog')
  await p.evaluate(()=>{review.w.controls.glow=false})
  await frame(73)
  await shot('no-bloom')
  await writeFile(dir+'/cameras.json',JSON.stringify(log,null,2))
  assert.deepEqual(errors,[])
  console.log(Object.keys(log).length,'review frames')
} finally { await browser.close() }
