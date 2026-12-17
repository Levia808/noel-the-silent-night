import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = process.argv[2] || 'showcases/details'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
try {
  await p.goto('http://127.0.0.1:5190/?review&raw')
  await p.waitForFunction(() => window.review?.w?.presents)
  await p.click('#hide')
  const result = await p.evaluate(async () => {
    const { w, story } = review
    story.seek(23)
    story.clock = 16
    story.paused = true
    w.controls.glow = false
    await w.loadLetter()
    w.visit.begin('stardust', false)
    w.visit.paused = true
    w.render(0)
    const tree = w.presents.entries[0].model.parent.getObjectByName('Bark').parent
    for (let i = 0; i < 90 && !tree.getObjectByName('Balsam · macro'); i++)
      await new Promise((resolve) => setTimeout(resolve, 50))
    if (!tree.getObjectByName('Balsam · macro')) throw Error('Macro asset took too long')
    const root = w.presents.entries[0].model.parent
    const entries = [],
      seen = new Set()
    root.traverse((o) => {
      const g = o.geometry
      if (!g || seen.has(g.uuid)) return
      seen.add(g.uuid)
      const m = o.material
      const { uv, position, normal, tangent } = g.attributes
      let invalid = 0
      if (uv)
        for (let i = 0; i < (g.index?.count ?? position.count); i += 3) {
          const a = g.index?.getX(i) ?? i,
            b = g.index?.getX(i + 1) ?? i + 1,
            c = g.index?.getX(i + 2) ?? i + 2
          if (
            Math.abs(
              (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) -
                (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a)),
            ) < 1e-12
          )
            invalid++
        }
      entries.push({
        name: o.name || o.parent?.name,
        type: g.type,
        vertices: position.count,
        triangles: (g.index?.count ?? position.count) / 3,
        instances: o.isInstancedMesh ? o.count : 1,
        normal: !!normal,
        tangent: !!tangent,
        uv: !!uv,
        degenerateUV: invalid,
        material: m.name || m.type,
        roughness: m.roughness,
        metalness: m.metalness,
        anisotropy: m.anisotropy,
        textures: ['map', 'bumpMap', 'normalMap', 'roughnessMap'].flatMap((k) =>
          m[k]
            ? [
                {
                  slot: k,
                  size: [m[k].image.width, m[k].image.height],
                  mips: m[k].generateMipmaps,
                  filter: m[k].anisotropy,
                },
              ]
            : [],
        ),
      })
    })
    w.visit.reset()
    return { macro: w.camera.macro.toArray(), entries }
  })
  for(const material of ['Balsam 1','Fresh powder','Blown glass','Midnight linen','Ivory stock','Champagne silk']){
    const meshes=result.entries.filter(m=>m.material===material)
    assert.ok(meshes.length>0 && meshes.every(m=>m.uv && m.normal),'Missing UVs or normals on '+material)
  }
  console.log(result.macro, result.entries.length)
  await writeFile(dir + '/meshes.json', JSON.stringify(result))
  const [x, y, z] = result.macro
  const views = {
    scene: [[0, 0.55, 32], [0, 0.8, 0], 49],
    trunk: [[0.35, 0.96, 2.2], [0, 0.74, 0], 26],
    twig: [[x + 0.19, y + 0.45, z + 1.25], [x, y + 0.26, z], 18],
    glass: [[x + 0.25, y + 0.11, z + 1.38], [x, y, z], 19],
    strand: [[1.4, 2.65, 5.5], [1.32, 2.28, 3.3], 25],
    crown: [[0.44, 13.2, 3.55], [0, 13.08, 0], 32],
    stack: [[0, 1.52, 10], [0, 0.52, 3.4], 32],
    paper: [[0.29, 0.35, 5.6], [0.14, 0.36, 4.2], 17],
    satin: [[0.38, 1.33, 5.37], [0, 0.78, 3.87], 16],
    bank: [[0.6, 1.03, 8.7], [0.4, 0, 5.35], 24],
  }
  for (const [name, view] of Object.entries(views)) {
    await p.evaluate(([position, target, fov]) => {
      const { w } = review
      w.camera.frame = (aspect) => {
        const c = w.camera.camera
        c.aspect = aspect
        c.clearViewOffset()
        c.fov = fov
        c.position.fromArray(position)
        c.lookAt(...target)
        c.updateProjectionMatrix()
        return { depth: false, focus: 1 }
      }
    }, view)
    await p.evaluate((name) => review.story.seek(name === 'twig' || name === 'glass' ? 23 : 17), name)
    await p.waitForTimeout(330)
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 94 })
  }
  await p.evaluate(() => {
    const { w, story } = review
    document.querySelector("#reveal").click()
    delete w.camera.frame
    story.seek(4)
    w.visit.read(false)
    w.visit.paused = true
  })
  for (const [name, time] of Object.entries({ seal: 1.4, flap: 2.88, stock: 4.42, book: 6.5 })) {
    await p.evaluate((t) => {
      review.w.visit.letter = t
    }, time)
    await p.waitForTimeout(320)
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 94 })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
