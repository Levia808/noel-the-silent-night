import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
const output = process.argv[2] || 'showcases'
const short = process.argv.includes('--short')
await mkdir(output,{recursive:true})
const browser = await chromium.launch({channel:'chrome'})
const size = {width:1280,height:720}
const p=await browser.newPage({viewport:size,recordVideo:{dir:'.work/video',size}})
p.setDefaultTimeout(28000)
p.on('pageerror',console.error)
const click=id=>p.click('#'+id)
const wait=t=>p.waitForTimeout(t)
async function close(){
  await click('giftClose')
  await p.waitForSelector('#visit',{state:'hidden'})
  await wait(550)
}
const video=p.video()
try{
  await p.goto(process.env.NOEL_URL || 'http://127.0.0.1:5190/')
  await p.waitForSelector('body[data-backend]')
  await wait(2400)
  await click('gifts')
  await click('stardust')
  await p.waitForSelector('#giftAction')
  await click('giftAction')
  await wait(950)
  await close()
  if(!short){
    await click('gifts')
    await click('crystal')
    await p.waitForSelector('#giftAction')
    await p.mouse.move(440,317)
    await p.mouse.down()
    await p.mouse.move(800,317,{steps:75})
    await p.mouse.up()
    await wait(500)
    await close()
    await click('gifts')
    await click('letterGift')
    await p.waitForSelector('#reading')
    await wait(1600)
    await click('giftClose')
    await p.waitForSelector('#giftAction')
    await close()
    await click('card')
    await p.waitForSelector('#reading')
    await wait(1100)
    await close()
  }
  await wait(1000)
} finally { await p.close();await browser.close() }
const convert=(name,opts)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',videoPath,...opts,'-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',output+'/'+name+'.mp4'])
const videoPath=await video.path()
convert('Unwrap',[])
if(!short)convert('Silk-quarter-speed',['-vf','trim=start=2.5:end=15,setpts=4*(PTS-STARTPTS)'])
