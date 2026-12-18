import {chromium} from 'playwright'
import {Miniflare,convertV4MiniflareOptions,Response as MFResponse} from 'miniflare'
import {build} from 'esbuild'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {random,generate} from '../service/core.ts'

const out=process.argv[2]||'.work/private'
await mkdir(out,{recursive:true})
const origin='https://noel-atelier-staging.noel-the-silent-night.workers.dev',site='http://127.0.0.1:5190'
const bindings={WORKER_ORIGIN:origin,PUBLIC_ORIGIN:site,OWNER_GITHUB_ID:'1',GITHUB_CLIENT_ID:'fixture',GITHUB_CLIENT_SECRET:random(),
  CODE_HMAC_KEY:random(),CREDENTIAL_HMAC_KEYRING:JSON.stringify([random()]),DATA_ENCRYPTION_KEYRING:JSON.stringify([random()]),BACKUP_KEY:random()}
const js=await build({entryPoints:['service/index.ts'],bundle:true,write:false,format:'esm'})
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:js.outputFiles[0].text,compatibilityDate:'2026-10-01',d1Databases:['DB'],bindings,
  ratelimits:{LIMIT:{namespace_id:'1',simple:{limit:200,period:60}},CLAIM_LIMIT:{namespace_id:'2',simple:{limit:200,period:60}}},
  serviceBindings:{ASSETS:async req=>{
    const path=new URL(req.url).pathname
    const type={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',webp:'image/webp'}[path.split('.').at(-1)]||'application/octet-stream'
    try{return new MFResponse(await readFile('atelier/dist'+path),{headers:{'Content-Type':type}})}catch{return new MFResponse(null,{status:404})}
  }},
  outboundService:async request=>MFResponse.json(request.url.includes('access_token')?{access_token:random()}:{id:1})}))
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[]
try {
  const db=await mf.getD1Database('DB')
  await db.exec((await readFile('service/migrations/0001_atelier.sql','utf8')).replaceAll('\n',' ').replaceAll(';',';\n').trim())
  const start=await mf.dispatchFetch(origin+'/api/v1/auth/github',{redirect:'manual'})
  const state=new URL(start.headers.get('location')).searchParams.get('state')
  const login=await mf.dispatchFetch(origin+'/api/v1/auth/github/callback?code=fixture&state='+state,{redirect:'manual',headers:{cookie:start.headers.get('set-cookie').split(';')[0]}})
  const [name,value]=login.headers.get('set-cookie').split(';')[0].split('=')
  let reveals=0,loss=false
  async function pageFor(options={}){
    const page=await browser.newPage(options)
    page.setDefaultTimeout(22000)
    page.on('pageerror',e=>{errors.push(e.message.slice(0,140));console.log('page error',e.message.slice(0,160))})
    page.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,140))})
    await page.route(origin+'/**',async route=>{
      const req=route.request(),method=req.method(),headers=await req.allHeaders()
      const reveal=req.url().endsWith('/reveal')&&method==='POST'
      if(reveal)reveals++
      if(loss&&reveal){loss=false;return route.abort()}
      const res=await mf.dispatchFetch(req.url(),{method,headers,body:req.postDataBuffer()??undefined,redirect:'manual'})
      const body=Buffer.from(await res.arrayBuffer())
      if(req.url().includes('/api/v1/recipient/')&&!reveal)assert.ok(!body.includes('北极星'))
      if(req.url().includes('auth/github/callback')&&res.status===303){
        const [key,value]=res.headers.get('set-cookie').split(';')[0].split('=')
        await page.context().addCookies([{name:key,value,url:origin,httpOnly:true,secure:true}])
        return route.fulfill({status:200,contentType:'text/html',body:'<meta http-equiv="refresh" content="0;url=/admin/">'})
      }
      await route.fulfill({status:res.status,body,headers:Object.fromEntries(res.headers)})
    })
    return page
  }
  const page=await pageFor({viewport:{width:1440,height:920}})
  await page.context().addCookies([{name,value,url:origin,httpOnly:true,secure:true}])
  await page.goto(origin+'/admin/')
  const button=name=>page.getByRole('button',{name,exact:true}).first().click()
  await button('＋  新建礼物')
  const code=generate()
  await page.locator('textarea').fill('愿每一束光，都能找到回家的路。\n\n抬头看，北极星还在原来的地方。')
  await page.getByLabel('标题').fill('冬夜来信')
  await page.getByLabel('署名').fill('Noël')
  await page.screenshot({path:out+'/editor.png'})
  const edition=process.env.EDITION
  const independent=['镜湖彼岸','冬日圣殿','织光者','千灯之旅'].includes(edition)
  if(edition){
    await button('开盒动画');await button(edition)
    await page.frameLocator('iframe').locator('#unwrapPrivate').waitFor()
    await page.waitForTimeout(500);await page.screenshot({path:out+'/director.png'})
    if(independent){
      await button('下一帧')
      await page.frameLocator('iframe').locator('#privateFilm[data-phase=film]').waitFor()
      await button('构图与性能')
    }
    await button('阅读')
    await page.frameLocator('iframe').locator('#privateFilm[data-phase=reading]').waitFor()
    assert.equal((await db.prepare('SELECT count(*) n FROM claims').first()).n,0)
    await button('信笺')
  }
  await button('时间与兑换码')
  await page.getByLabel('自定义码',{exact:false}).fill(code)
  page.on('dialog',d=>d.accept())
  await button('发布')
  await page.getByText('••••• 查看码').waitFor()
  await page.screenshot({path:out+'/library.png'})
  if(process.env.PREVIEW){
    await button('编辑');await button('三维礼盒')
    await page.frameLocator('iframe').locator('#unwrapPrivate').waitFor()
    await page.waitForTimeout(2500);await page.screenshot({path:out+'/studio-box.png'})
    assert.equal((await db.prepare('SELECT count(*) n FROM claims').first()).n,0)
  }
  const mobile=!!process.env.MOBILE,fast=!!process.env.FAST
  const size=mobile?{width:390,height:844}:process.env.UHD?{width:3840,height:2160}:{width:1280,height:720}
  const p=await pageFor({viewport:size,hasTouch:mobile,recordVideo:process.env.VIDEO?{dir:out,size}:undefined})
  const shot=async name=>p.screenshot({path:out+'/'+name+'.png',timeout:8000})
  const click=id=>p.locator('#'+id).click()
  if(process.env.UHD)await p.addInitScript(()=>localStorage.setItem('noel.quality','4'))
  if(process.env.VIDEO)await p.addInitScript(()=>{
    document.addEventListener('DOMContentLoaded',()=>{
      const style=document.createElement('style');style.textContent='#privateEntry input{visibility:hidden!important}';document.head.append(style)
    })
  })
  await p.goto(site+'/?review'+(mobile?'&gl':'')+'#secret='+code)
  await p.waitForSelector('#privateEntry')
  assert.equal(new URL(p.url()).hash,'')
  assert.equal((await db.prepare('SELECT count(*) n FROM claims').first()).n,0)
  await p.locator('#privateEntry button[type=submit]').click()
  await p.waitForSelector('#privateFilm')
  const begin=Date.now()
  console.log('start',await p.evaluate(()=>performance.now()/1000))
  await p.evaluate(()=>{
    const times=window.privateFrames=[]
    function sample(t){
      times.push(t)
      if(document.querySelector('#privateFilm')?.dataset.phase==='film')requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  console.log('backend',await p.getAttribute('body','data-backend'))
  if(independent){
    await p.waitForSelector('.opening-actions button:enabled')
    if(!fast&&!process.env.VIDEO){
      await p.locator('.opening-actions button').first().click()
      for(let i=0;i<4;i++)await p.locator('.opening-actions button').nth(1).press('Enter')
      await p.locator('.opening-actions button').first().click()
    }
  }
  if(fast)await click('jump')
  else for(const t of independent?[2,6,10,14,18,22,26,30,34,38,41,43]:[1,5,8,11,14,17,19,21,23,25]){
    await p.waitForTimeout(Math.max(20,begin+t*1000-Date.now()));if(!process.env.UHD)await shot('frame-'+t)
  }
  await p.waitForSelector('#privateFilm[data-phase=ready]',{timeout:40000})
  console.log('ready seconds',(Date.now()-begin)/1000)
  console.log(await p.evaluate(()=>{
    const a=window.privateFrames
    const durations=a.slice(1).map((x,i)=>x-a[i]).sort((x,y)=>x-y)
    const c=document.querySelector('#stage canvas')
    return {frames:a.length,width:c.width,height:c.height,average:(a.length-1)*1000/(a.at(-1)-a[0]),p95:durations[Math.floor(durations.length*.95)],over50:durations.filter(x=>x>50).length}
  }))
  await p.waitForTimeout(450);await shot('ready')
  assert.equal(reveals,0)
  if(fast){
    await p.reload();await p.waitForSelector('body[data-backend]')
    await click('secretEntry')
    await p.locator('#privateEntry div button').first().click()
    await p.waitForSelector('#privateFilm[data-phase=ready]')
    loss=true
    await click('unwrapPrivate')
    await p.waitForSelector('#unwrapPrivate')
  }
  if(!fast&&!edition)await p.mouse.click(size.width/2,size.height/2)
  else await click('unwrapPrivate')
  if(fast)await click('jump')
  else{
    const start=Date.now()
    if(!independent&&edition&&edition!=='原初奇迹'){
      await p.locator('.opening-actions button').first().click()
      for(let i=0;i<6;i++)await p.locator('.opening-actions button').last().click()
    }
    for(const t of independent?[.5,1.5,2.5,3.5]:edition&&edition!=='原初奇迹'?[1,3,5,7,9,11,13,15,17,19,21,23]:[1,2.5,4.5,5.5,6,7.5]){
      await p.waitForTimeout(Math.max(30,start+t*1000-Date.now()));await shot('opening-'+t)
    }
  }
  await p.waitForSelector('#privateFilm[data-phase=reading]',{timeout:38000})
  await p.waitForTimeout(process.env.VIDEO?3200:1700)
  assert.match(await p.locator('#privateFilm article').innerText(),/北极星/)
  await shot('reading')
  if(independent&&process.env.VIDEO)await p.waitForTimeout(1300)
  if(independent){
    await p.getByRole('button',{name:'留在此处'}).click()
    assert.equal(await p.isVisible('#privateFilm article'),false)
    await p.getByRole('button',{name:'继续阅读'}).click()
    assert.equal(await p.isVisible('#privateFilm article'),true)
  }
  assert.equal(reveals,fast?2:1)
  if(fast||!edition){
    const before=reveals
    await click('againPrivate')
    if(await p.isVisible('#jump'))await click('jump')
    await p.waitForTimeout(120)
    assert.equal(reveals,before)
  }
  await click('leavePrivate')
  await p.waitForSelector('#privateFilm',{state:'detached'})
  await p.waitForTimeout(850);await shot('return')
  assert.equal(await p.locator('#privateFilm').count(),0)
  await page.goto(origin+'/admin/gifts')
  await page.route('https://github.com/login/oauth/authorize?**',route=>{
    const state=new URL(route.request().url()).searchParams.get('state')
    assert.match(state,/^[a-zA-Z0-9_-]{43}$/)
    return route.fulfill({status:200,contentType:'text/html',body:'<meta http-equiv="refresh" content="0;url='+origin+'/api/v1/auth/github/callback?code=fixture&amp;state='+state+'">'})
  })
  await button('重发')
  await page.getByRole('button',{name:'确认执行'}).click()
  await page.getByText(/已完成 · 立即撤销/).waitFor()
  assert.equal((await db.prepare('SELECT count(revoked) n FROM claims').first()).n,1)
  await page.close()
  const video=p.video()
  await p.close()
  if(video)console.log('movie',await video.path())
  assert.deepEqual(errors,[])
  console.log('Secret gift browser flow passed')
} finally {await browser.close();await mf.dispose()}
