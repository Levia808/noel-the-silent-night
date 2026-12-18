import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'})
try{
  await mkdir('.work/rigs',{recursive:true})
  const page=await browser.newPage()
  await page.route('**/study',r=>r.fulfill({contentType:'text/html',body:'<title>Studio</title>'}))
  await page.goto('http://127.0.0.1:5190/study')
  for(const id of ['universe','celestial-clock','paper-messenger','frozen-memory']){
    const sample=await page.evaluate(async key=>JSON.stringify((await import('/production/openings/study.ts')).capture(key)),id)
    await writeFile('.work/rigs/'+id+'.json',sample)
    console.log(id,sample.length)
  }
}finally{await browser.close()}
