import { chromium } from 'playwright'
import { preview } from 'vite'
const port = 5188
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
console.log(browser.version())
try {
  for (const sample of process.argv.slice(2)) {
    const [mode, q, width, height, duration = 3300, gift] = sample.split(',')
    const page = await browser.newPage({ viewport: { width: +width, height: +height } })
    page.on('pageerror', (err) => console.error(err.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 200))
    })
    await page.addInitScript((q) => {
      localStorage.setItem('noel.quality', q)
      if (!window.GPUAdapter) return
      const request = GPUAdapter.prototype.requestDevice
      GPUAdapter.prototype.requestDevice = async function (options) {
        const device = await request.call(this, options)
        window.drain = () => device.queue.onSubmittedWorkDone()
        return device
      }
    }, q)
    await page.goto('http://127.0.0.1:' + port + '/?metrics&' + mode)
    await page.waitForSelector('#stats[data-render]', { state: 'attached', timeout: 15000 })
    if (gift==='photo') await page.click('#photo')
    else if (gift==='static') await page.click('#free')
    else if (gift==='silk') {
      await page.evaluate(()=>{
        const slider=document.querySelector('#seek')
        slider.value='38'
        slider.dispatchEvent(new Event('input'))
      })
    } else if (gift) {
      await page.click('#gifts')
      await page.click('#' + gift)
    }
    const data = await page.evaluate(async duration => {
      const next = () => new Promise(requestAnimationFrame)
      const round = (n) => +n.toFixed(2)
      const ready = performance.now()
      while (performance.now() - ready < 1100) await next()
      await window.drain?.()
      const deltas = [], cpu = [], gpu=[]
      let then = await next()
      const start = then,
        startFrame = Number(document.querySelector('#stats').dataset.frame)
      while (then - start < duration) {
        const now = await next()
        deltas.push(now - then)
        cpu.push(Number(document.querySelector('#stats').dataset.cpu))
        const timing=Number(document.querySelector('#stats').dataset.gpu)
        if(timing)gpu.push(timing)
        then = now
      }
      const submitted = performance.now()
      await window.drain?.()
      const drain = window.drain ? round(performance.now() - submitted) : null
      deltas.sort((a, b) => a - b)
      const pct = (p) => round(deltas[Math.floor(p * deltas.length)])
      const frames = Number(document.querySelector('#stats').dataset.frame) - startFrame
      return {
        backend: document.body.dataset.backend,
        drain,
        frames,
        samples: deltas.length,
        ready: round(ready),
        fps: round((1000 * deltas.length) / (then - start)),
        gpuRenderMs:gpu.length?round(gpu.reduce((a,b)=>a+b,0)/gpu.length):null,
        filmTime:document.querySelector('#seek').value,
        cpuRenderMs: round(cpu.reduce((a,b)=>a+b,0)/cpu.length),
        mean: round((then - start) / deltas.length),
        p95: pct(0.95),
        p99: pct(0.99),
        long: deltas.filter((t) => t > 50).length,
        render: JSON.parse(document.querySelector('#stats').dataset.render),
        heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
      }
    },Number(duration))
    console.log(JSON.stringify({ sample, ...data }))
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
