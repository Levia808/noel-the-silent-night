import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
const port = 5189
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
page.on('pageerror', (e) => console.error(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 200))
})
try {
  await mkdir('.work', { recursive: true })
  await page.addInitScript(() => {
    localStorage.setItem('noel.quality', '3')
    const destination = AudioContext.prototype.createMediaStreamDestination
    AudioContext.prototype.createMediaStreamDestination = function () {
      const dest = destination.call(this)
      window.filmAudio = dest.stream
      return dest
    }
  })
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.waitForSelector('body[data-backend]')
  await page.click('#pause')
  await page.click('#sound')
  await page.evaluate(() => {
    const slider = document.querySelector('#seek')
    slider.value = 0
    slider.dispatchEvent(new Event('input'))
  })
  await page.waitForTimeout(600)
  const file = page.waitForEvent('download', { timeout: 245000 })
  await page.evaluate(() => {
    const canvas = document.querySelector('#stage canvas')
    const stream = canvas.captureStream(30)
    stream.addTrack(window.filmAudio.getAudioTracks()[0])
    const rec = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp9,opus',
      videoBitsPerSecond: 11000000,
    })
    const parts = []
    rec.ondataavailable = (e) => parts.push(e.data)
    rec.onstop = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob(parts, { type: 'video/webm' }))
      a.download = 'film.webm'
      a.click()
    }
    const started=performance.now()
    rec.start(500)
    document.querySelector('#pause').click()
    const timer = setInterval(() => {
      if (performance.now()-started>=201000) {
        clearInterval(timer)
        rec.stop()
      }
    }, 100)
  })
  await (await file).saveAs('.work/film.webm')
} finally {
  await browser.close()
  await server.close()
}
