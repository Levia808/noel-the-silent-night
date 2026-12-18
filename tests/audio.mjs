import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const blocked = process.env.AUTOPLAY === 'blocked'
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--autoplay-policy=' + (blocked ? 'document-user-activation-required' : 'no-user-gesture-required')],
})
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(process.env.NOEL_URL ? 60000 : 16000)
  if (!process.env.NOEL_URL)
    await page.route(
      '**/christmas-list.mp3',
      async (route) => {
        await page.waitForTimeout(2100)
        await route.continue()
      },
      { times: 1 },
    )
  const requests = []
  const errors = []
  page.on('request', (r) => {
    if (r.url().endsWith('christmas-list.mp3')) requests.push(r.url())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const source = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (element) {
      window.song = element
      const node = source.call(this, element)
      const connect = node.connect.bind(node)
      node.connect = function (gain) {
        window.fadeGain = gain.gain
        return connect(gain)
      }
      return node
    }
  })
  await page.goto(process.env.NOEL_URL || 'http://127.0.0.1:5190/')
  await page.waitForSelector('body[data-backend]')
  if (blocked) {
    await page.waitForSelector('#sound[aria-pressed=false]')
    assert.equal(requests.length, 0)
    await page.keyboard.press('Shift')
  }
  const click = (id) => page.click('#' + id)
  const seek = (t) =>
    page.evaluate((t) => {
      const slider = document.querySelector('#seek')
      slider.value = t
      slider.dispatchEvent(new Event('input'))
    }, t)
  const state = () =>
    page.evaluate(() => ({ time: song.currentTime, gain: fadeGain.value, paused: song.paused }))
  await page.waitForFunction(() => window.song?.currentTime > 0.2)
  await page.waitForSelector('#sound[aria-pressed=true]')
  assert.ok(requests.length > 0)
  const intro = await state()
  if (blocked) assert.ok(intro.gain > 0 && intro.gain < 0.8)
  else assert.ok(!intro.paused)
  await page.waitForFunction(() => song.currentTime > 2 && fadeGain.value > 0.99)
  const before = await state()
  await seek(78.7)
  await page.waitForSelector('#lettering')
  await page.waitForTimeout(950)
  const after = await state()
  assert.ok(
    !after.paused && after.time > before.time + 0.85 && after.time < before.time + 6 && after.gain > 0.99,
  )
  await click('pause')
  await page.waitForTimeout(270)
  const fading = await state()
  assert.ok(fading.gain > 0 && fading.gain < 1)
  await page.waitForFunction(() => song.paused)
  const paused = await state()
  assert.ok(paused.gain < 0.02)
  await click('pause')
  await page.waitForFunction(() => !song.paused && song.currentTime > 4 && fadeGain.value > 0.96)
  await click('sound')
  await page.waitForTimeout(160)
  await click('sound')
  await page.waitForTimeout(800)
  assert.equal((await state()).paused, false)
  await click('gifts')
  await click('musicGift')
  await click('giftSkip')
  await click('giftAction')
  await page.waitForFunction(() => song.paused)
  await click('giftAction')
  await page.waitForFunction(() => !song.paused)
  await page.evaluate(() => {
    song.currentTime = song.duration - 0.65
  })
  await page.waitForFunction(() => song.currentTime < 2 && !song.paused)
  await click('giftClose')
  await page.waitForSelector('#visit', { state: 'hidden' })
  await click('sound')
  await page.waitForFunction(() => song.paused)
  await click('settings')
  await page.waitForTimeout(300)
  assert.equal((await state()).paused, true)
  assert.equal(await page.getAttribute('#sound','aria-pressed'), 'false')
  assert.deepEqual(errors, [])
  console.log(browser.version(), JSON.stringify({ intro, before, after, fading, paused, loop: true }))
} finally {
  await browser.close()
}
