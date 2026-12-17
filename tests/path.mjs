// Sample the actual Director and terrain field in a development assembly.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:5190/?review')
  await page.waitForFunction(() => window.review?.w?.presents)
  const report = await page.evaluate(() => {
    const { w, story } = review
    const d = w.camera,
      c = d.camera
    const summary = {}
    const errors = []
    const fps = 30
    const duration = Number(document.querySelector('#seek').max)
    const widths = [16 / 9, 390 / 844, 844 / 390, 1, 21 / 9]
    for (const aspect of widths) {
      let last, position, orientation
      for (let i = 0; i <= duration * fps; i++) {
        story.seek(i / fps)
        const { focus } = d.frame(aspect, 1 / fps, true)
        c.updateMatrixWorld()
        const id = d.currentShot
        const point = c.position
        const height = point.y - Math.max(-0.14, d.ground(point.x, point.z))
        const record = (summary[id] ??= {
          mm: c.getFocalLength(),
          floor: Infinity,
          maxSpeed: 0,
          maxAngle: 0,
          minFocus: Infinity,
          samples: 0,
        })
        record.samples++
        record.floor = Math.min(record.floor, height)
        record.minFocus = Math.min(record.minFocus, focus)
        const speed = last === id ? position.distanceTo(point) * fps : 0
        const angle = last === id ? (orientation.angleTo(c.quaternion) * 180) / Math.PI : 0
        record.maxAngle = Math.max(record.maxAngle, angle)
        record.maxSpeed = Math.max(record.maxSpeed, speed)
        const tree = Math.hypot(point.x, point.z) - Math.max(0.42, 4.6 - point.y * 0.32)
        const parcel = w.presents.entries.some((g) => {
          const p = point.clone().applyMatrix4(g.places[0].clone().invert())
          return (
            Math.abs(p.x) < g.width * 0.5 + 0.13 &&
            Math.abs(p.z) < g.depth * 0.5 + 0.13 &&
            p.y < g.height + 0.57
          )
        })
        const target = d.target.clone().project(c)
        if (
          !(
            height > 0.14 &&
            focus > c.near + 0.1 &&
            tree > 0.18 &&
            !parcel &&
            angle < 3 &&
            speed < 15 &&
            Math.abs(target.x) < 1 &&
            Math.abs(target.y) < 1 &&
            target.z < 1 &&
            point.z < 48
          )
        )
          errors.push({ aspect, id, t: i / fps, height, focus, tree, parcel, angle, speed, z: point.z })
        last = id
        position = point.clone()
        orientation = c.quaternion.clone()
      }
    }
    return { summary, errors: errors.length, first: errors[0] }
  })
  await writeFile(process.argv[2] || '.work/path.json', JSON.stringify(report, null, 2))
  console.table(report.summary)
  assert.equal(report.errors, 0, JSON.stringify(report.first))
} finally {
  await browser.close()
}
