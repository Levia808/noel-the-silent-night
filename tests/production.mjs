// Explicit opt-in only. Manual sign-in stays in an isolated Chrome window.
// No tracing, screenshots, stored sessions or output of gift material.
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { generate } from '../service/core.ts'

const site='https://merrychristmas.cc.cd/', origin='https://noel-atelier.noel-the-silent-night.workers.dev', relay='https://noel-silent-night.pages.dev'
if(process.argv[2]!=='--owner-check')throw Error('Owner-operated production test only')
const ready=await fetch(site,{redirect:'error'})
assert.ok(ready.ok)
const browser=await chromium.launch({channel:'chrome',headless:false})
const owner=await browser.newPage()
const name='验收样本 '+crypto.randomUUID().slice(0,12)
const example='窗外飘着轻雪，湖面倒映星光。'
let created=false,stage='owner sign-in',visitor,revealStatus='no response',requests=0
try{
  await owner.goto(origin+'/admin/')
  if(owner.url().endsWith('/admin/login'))await owner.getByRole('link',{name:'通过 GitHub 登录'}).click()
  console.log('Awaiting owner login in the separate Chrome window')
  await owner.getByRole('button',{name:'＋ 新建礼物'}).waitFor({timeout:900000})
  if(process.env.WAIT_RELEASE){
    assert.match(process.env.WAIT_RELEASE,/^[a-f0-9]{16}$/)
    stage='encrypted backup'
    const allow=async d=>{if(/^(此操作需通过 GitHub 重新验证|下载加密备份？|校验备份？)/.test(d.message()))await d.accept();else await d.dismiss()}
    owner.on('dialog',allow)
    const button=text=>owner.getByRole('button',{name:text,exact:true}).click()
    await button('安全与备份')
    const [download]=await Promise.all([owner.waitForEvent('download',{timeout:150000}),button('导出加密备份')])
    await mkdir('.work/private',{recursive:true})
    const path='.work/private/pre-cinema-'+Date.now()+'.noel'
    await download.saveAs(path)
    await button('安全与备份')
    await button('校验备份')
    const modal=owner.getByRole('dialog',{name:''}).filter({hasText:'校验备份'})
    await modal.locator('input[type=file]').setInputFiles(path)
    const [validation]=await Promise.all([owner.waitForResponse(r=>r.url()===origin+'/api/v1/admin/validate'),modal.getByRole('button',{name:'校验备份'}).click()])
    assert.ok(validation.ok())
    owner.off('dialog',allow)
    console.log('Encrypted backup validation passed. Waiting for the published build.')
    stage='release visibility'
    const until=Date.now()+900000
    for(;;){
      const response=await fetch(site+'manifest.json',{cache:'no-store',signal:AbortSignal.timeout(18000)})
      if(response.ok&&(await response.json()).build===process.env.WAIT_RELEASE)break
      if(Date.now()>until)throw Error('Release not visible')
      await new Promise(resolve=>setTimeout(resolve,15000))
    }
    await owner.goto(origin+'/admin/')
  }
  stage='create'
  await owner.getByRole('button',{name:'＋ 新建礼物'}).click()
  await owner.getByLabel('礼物名称').fill(name)
  await owner.locator('textarea').fill(example)
  await owner.getByRole('button',{name:'开盒动画',exact:true}).click()
  await owner.getByRole('button',{name:'冬日圣殿',exact:true}).click()
  await owner.getByRole('button',{name:'时间与兑换码'}).click()
  const code=generate()
  await owner.getByLabel('自定义码').fill(code)
  const cutoff=new Date(Date.now()+15*60000)
  const local=new Date(cutoff.getTime()-cutoff.getTimezoneOffset()*60000).toISOString().slice(0,16)
  await owner.getByLabel('首次领取截止').fill(local)
  await owner.getByLabel('领取后访问截止').fill(local)
  await owner.getByText('已保存草稿',{exact:true}).waitFor()
  created=true
  owner.on('dialog',async d=>{if(d.message().includes(name)||d.message().startsWith('此操作需通过 GitHub 重新验证'))await d.accept();else await d.dismiss()})
  stage='publish'
  await owner.getByRole('button',{name:'发布',exact:true}).click()
  const item=owner.locator('.row').filter({hasText:name})
  await item.getByText('••••• 查看码').waitFor()
  stage='visitor'
  visitor=await browser.newPage({viewport:{width:1280,height:720}})
  visitor.setDefaultTimeout(90000)
  const revealUrls=new Set([origin,relay].map(host=>host+'/api/v1/recipient/reveal'))
  visitor.on('request',r=>{if(r.method()==='POST'&&revealUrls.has(r.url()))requests++})
  visitor.on('response',r=>{if(r.request().method()==='POST'&&revealUrls.has(r.url()))revealStatus=String(r.status())})
  await visitor.goto(site+'#secret')
  await visitor.locator('#privateEntry input').fill(code)
  await visitor.locator('#privateEntry button[type=submit]').click()
  await visitor.waitForSelector('#privateFilm[data-edition=winter-cathedral][data-phase=ready]')
  assert.equal(requests,0)
  stage='reveal'
  await visitor.locator('#unwrapPrivate').click()
  await visitor.getByText(example,{exact:true}).waitFor()
  assert.equal(requests,1)
  stage='resume'
  await visitor.reload()
  await visitor.waitForSelector('body[data-backend]')
  await visitor.locator('#secretEntry').click()
  await visitor.locator('#privateEntry div button').first().click()
  await visitor.waitForSelector('#privateFilm[data-phase=ready]')
  assert.equal(requests,1)
  await visitor.locator('#unwrapPrivate').click()
  await visitor.locator('#jump').click()
  await visitor.getByText(example,{exact:true}).waitFor()
  assert.equal(requests,2)
  console.log('Production claim, delayed reveal and recovery passed')
  stage='reissue'
  await owner.bringToFront()
  await owner.goto(origin+'/admin/gifts')
  await item.getByRole('button',{name:'重发'}).click()
  const modal=owner.getByRole('dialog').filter({hasText:name})
  await modal.getByRole('button',{name:'确认执行'}).click({timeout:150000})
  await owner.getByText('已完成 · 立即撤销旧凭证和原码，签发新随机码').waitFor()
  await visitor.locator('#leavePrivate').click()
  await visitor.waitForSelector('#privateFilm',{state:'detached'})
  await visitor.locator('#secretEntry').click()
  await visitor.locator('#privateEntry div button').first().click()
  await visitor.locator('#privateEntry output').filter({hasText:/联系赠送者|unavailable/i}).waitFor()
  console.log('Old permission revoked after reissue')
}catch(error){
  console.error('Incomplete production check at',stage,error instanceof Error?error.name:'UnknownError')
  if(stage==='reveal'&&visitor){
    const phase=await visitor.locator('#privateFilm').getAttribute('data-phase').catch(()=>null)
    console.error('Reveal diagnostic',{status:revealStatus,phase,requests})
  }
  process.exitCode=1
}finally{
  if(created){
    try {
      await owner.goto(origin+'/admin/gifts')
      const item=owner.locator('.row').filter({hasText:name})
      await item.getByRole('button',{name:'归档',exact:true}).click()
      await item.getByText(/已归档/).waitFor()
      console.log('Archived isolated fixture')
      await owner.locator('#logout').click()
      await owner.waitForURL(origin+'/admin/login')
    }catch{console.error('Check the dedicated fixture in Atelier',name);process.exitCode=1}
  }
  await browser.close()
}
