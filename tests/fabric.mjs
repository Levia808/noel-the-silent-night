import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = process.argv[2] || 'showcases/fabric'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
try {
  await p.goto('http://127.0.0.1:5190/?review&raw')
  await p.waitForFunction(() => window.review?.w?.presents)
  await p.click('#hide')
  await p.evaluate(async () => {
    const { w, story } = review
    story.paused = true
    const { fabric } = await import('/src/scene/silk.ts')
    const g = w.presents.entries[0]
    const scene = g.model.parent
    w.visit.begin(g.id, false)
    Object.assign(w.visit, { paused: true, time: 2 })
    w.render(0)
    const strip = g.model.getObjectByName('Silk · release')
    const mat = strip.material
    const options = [0, 1, 2].map((i) => fabric(mat.normalMap, mat.roughnessMap, false, i))
    const key = scene.children.find((o) => o.isDirectionalLight).clone()
    key.castShadow = false
    key.visible = true
    const fill = scene.children.find((o) => o.isHemisphereLight).clone()
    fill.visible = true
    for (const o of [...scene.children]) if (o !== g.model) scene.remove(o)
    scene.add(key, key.target, fill)
    key.target.position.copy(g.model.position)
    scene.background = mat.color.clone().setHex(0x1d2535)
    scene.environmentIntensity = 1.1
    scene.fog = null
    let wide = false
    w.camera.frame = (aspect) => {
      const c = w.camera.camera
      c.aspect = aspect
      c.clearViewOffset()
      c.fov = wide ? 36 : 14
      c.position.copy(g.model.position)
      c.position.x += 0.55
      c.position.y += 1.46
      c.position.z += wide ? 2.36 : 1.91
      const t = g.model.position.clone()
      t.y += wide ? 0.47 : 0.77
      c.lookAt(t)
      c.updateProjectionMatrix()
      return { depth: false, focus: 1 }
    }
    window.fabricShot = (light, look, time) => {
      key.color.setHex([0x9abaff, 0xffbb60, 0xffebce][light])
      key.position.set(-3 + light * 2, 4, 1)
      key.intensity = [3, 3, 2.1][light]
      fill.intensity = [0.46, 0.53, 1.34][light]
      strip.material = options[look]
      wide = time > 2.5
      w.visit.time = time
    }
  })
  async function shot(light, look, time, name) {
    await p.evaluate((args) => fabricShot(...args), [light, look, time])
    await p.waitForTimeout(200)
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 94 })
  }
  for (const light of [0, 1, 2])
    for (const look of [0, 1, 2]) await shot(light, look, 2, 'light' + light + '-' + look)
  for (const t of [2, 2.5, 3, 3.35, 3.65, 3.9, 4, 4.2, 4.4, 4.55, 4.7, 5, 5.25, 5.5, 6, 6.32, 6.78, 7.2])
    await shot(2, 1, t, 'release-' + Math.round(t * 100))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
