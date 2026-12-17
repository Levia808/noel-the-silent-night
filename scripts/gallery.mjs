import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { preview } from 'vite'
const port = 5186
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
await mkdir('showcases', { recursive: true })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
const wait = (ms) => page.waitForTimeout(ms)
const click = (id) => page.click('#' + id)
const size = (width, height) => page.setViewportSize({ width, height })
const snap = async (name, delay = 750) => {
  await wait(delay)
  await page.screenshot({ path: 'showcases/' + name + '.jpg', quality: 94 })
}
const download = async (name) => {
  const pending = page.waitForEvent('download')
  await click('png')
  await (await pending).saveAs(path.resolve('showcases/' + name + '.png'))
}
const seek = async (t) => {
  await page.evaluate((t) => {
    const bar = document.querySelector('#seek')
    bar.value = t
    bar.dispatchEvent(new Event('input'))
  }, t)
}
const open = async (query) => {
  await page.goto('http://127.0.0.1:' + port + '/' + query)
  await page.waitForSelector('body[data-backend]')
  await wait(850)
}
try {
  await page.addInitScript(() => localStorage.setItem('noel.quality', '4'))
  await open('')
  await seek(6.4)
  await snap('noel')
  await click('pause')
  await click('hide')
  await snap('forest')
  await seek(17)
  await snap('low-angle')
  await seek(23)
  await snap('needles')
  await seek(28)
  await snap('bells')
  await seek(58)
  await snap('star')
  await seek(60)
  await page.keyboard.press('h')
  await click('pause')
  await click('hide')
  await snap('scatter', 4560)
  await snap('gather', 3350)
  await snap('miracle', 2280)
  await page.keyboard.press('h')
  await click('free')
  await page.mouse.move(900, 480)
  await page.mouse.down()
  await page.mouse.move(775, 530, { steps: 10 })
  await page.mouse.up()
  await snap('explore')
  await click('photo')
  await snap('studio')
  await click('reset')
  await click('hide')
  await snap('portrait-of-a-fir', 1500)
  await page.keyboard.press('h')
  await click('card')
  await click('giftSkip')
  await wait(500)
  await snap('wish')
  await click('giftClose')
  await page.waitForSelector('#visit',{state:'hidden'})
  await click('card')
  await click('giftSkip')
  await click('giftAction')
  await page.fill('#to', 'Dear Rowan,')
  await page.fill(
    '#message',
    'I saved you a little snow and the brightest star I could find. See you by the fire.',
  )
  await page.fill('#from', 'Winter')
  await download('card')
  await size(1080, 1920)
  await page.selectOption('#language', 'zh')
  await page.fill('#to', '致远方的你')
  await page.fill('#message', '愿今夜的雪落在窗外，星光落在你手心。')
  await page.fill('#from', '冬夜来信')
  await wait(500)
  await download('vertical')
  await size(390, 844)
  await click('close')
  await click('giftClose')
  await page.waitForSelector('#visit',{state:'hidden'})
  await click('skip')
  await snap('phone', 1550)
  await size(1024, 768)
  await snap('tablet')
  await size(1600, 900)
  await open('?gl')
  await snap('webgl')
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
