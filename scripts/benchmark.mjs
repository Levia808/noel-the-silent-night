import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
const [tag, url, count = 3, device] = process.argv.slice(2)
const dir = 'artifacts/performance'
await mkdir(dir,{recursive:true})
const mobile = device === 'portrait'
const browser = await chromium.launch({channel:'chrome'})
const rows = []
try {
  for(let i=0;i<Number(count);i++) {
    const context = await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:768},hasTouch:mobile,isMobile:mobile,
      recordHar: i===0?{path:'.work/'+tag+'.har',content:'omit'}:undefined})
    const page = await context.newPage()
    await page.addInitScript(()=>{
      window.long = []
      new PerformanceObserver(l=>window.long.push(...l.getEntries().map(e=>Math.round(e.duration)))).observe({type:'longtask'})
      new MutationObserver(()=>{
        if(document.body?.dataset.backend && !performance.getEntriesByName('backend').length)performance.mark('backend')
      }).observe(document,{attributes:true,attributeFilter:['data-backend'],subtree:true})
    })
    const headers = {}
    page.on('response', r=>{
      const h = r.headers()
      if(new URL(r.url()).origin === new URL(url).origin)
        headers[new URL(r.url()).pathname]=[h['cf-cache-status']||h['x-cache']||'',h['content-encoding']||'',h['cache-control']||'']
    })
    for (const cache of ['cold','warm']) {
      try {
        await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
        await page.waitForFunction(()=>document.body.dataset.backend && !document.querySelector('#prologue:not([hidden])'),null,{timeout:90000})
        await page.waitForTimeout(350)
        const data = await page.evaluate(()=>{
          const p=performance, n=p.getEntriesByType('navigation')[0], c=document.querySelector('#stage canvas')
          const ms=e=>Math.round(e.startTime)
          const marks=Object.fromEntries(p.getEntriesByType('mark').map(e=>[e.name,ms(e)]))
          const ready=marks['scene-ready']||marks.backend
          const assets=p.getEntriesByType('resource').filter(e=>e.responseEnd<=ready && e.name.startsWith(location.origin+'/')).map(e=>[new URL(e.name).pathname,e.transferSize,e.decodedBodySize,ms(e),Math.round(e.duration)])
          return {backend:document.body.dataset.backend,res:[c.width,c.height],quality:c.dataset.quality,
            proto:n.nextHopProtocol,dns:Math.round(n.domainLookupEnd-n.domainLookupStart),tcp:Math.round(n.connectEnd-n.connectStart),tls:n.secureConnectionStart?Math.round(n.connectEnd-n.secureConnectionStart):null,ttfb:Math.round(n.responseStart),
            paint:p.getEntriesByName('first-contentful-paint').map(ms)[0],ready,interactive:marks['interactive-ready']||marks.backend,
            bytes:assets.reduce((s,e)=>s+e[1],n.transferSize),requests:assets.length+1,sw:!!navigator.serviceWorker.controller,marks,long:window.long,assets}
        })
        rows.push({cache,...data,headers:{...headers}})
        console.log(tag,cache,data.backend,data.ready,data.interactive,data.bytes,data.proto,data.sw)
        if(!i && cache==='cold') await page.screenshot({path:dir+'/'+tag+'.jpg',quality:93})
      } catch(e) {rows.push({cache,error:e.name}); console.log(tag,e.message.slice(0,150)); break}
    }
    await context.close()
    await writeFile(dir+'/'+tag+'.json',JSON.stringify({url,chrome:browser.version(),rows},null,2))
  }
} finally { await browser.close() }
