import * as T from 'three/webgpu'
import { sin, vec3, positionLocal, positionWorld, cos } from 'three/tsl'
import { Batch, Sprays, TAU, V, polar, random, type Maps, type Signals } from './common'

export function fir(scene: T.Scene, maps: Maps, s: Signals, level: number) {
  const rand = random(1225),
    tree = new T.Group()
  scene.add(tree)
  const { clock, magic, lit } = s
  const p = positionWorld
  const threshold = p.y.add(sin(p.x.mul(4)).mul(0.44)).add(cos(p.z.mul(7)).mul(0.42))
  const wind = sin(clock.mul(0.85).add(positionLocal.y.mul(1.7))).mul(0.029)
  function sway<M extends T.NodeMaterial>(mat: M, weight = 1) {
    mat.maskNode = threshold.greaterThan(magic.mul(15).sub(1.25))
    mat.positionNode = positionLocal.add(vec3(wind.mul(weight), 0, wind.mul(0.47 * weight)))
    return mat
  }
  const bark = sway(
    new T.MeshStandardNodeMaterial({ color: 0x523424, bumpMap: maps.bark, bumpScale: 0.21 }),
    0.24,
  )
  const wood = new Batch(),
    wire = new Batch(),
    hooks = new Batch(),
    caps = new Batch()
  const balls = Array.from({ length: 6 }, () => new Batch()),
    bells = new Batch(),
    stars = new Batch()
  const bulbs = new Batch(),
    sprays = new Sprays(),
    snow = new Batch(),
    foliage = new Batch()
  const detail = random(1984)
  const samples: T.Vector3[] = [],
    lights: T.Vector3[] = []
  const trunk = new T.Mesh(new T.CylinderGeometry(0.036, 0.4, 12.6, level<2?36:76, level<2?56:164), bark.clone())
  trunk.name='Bark'
  trunk.position.y = 6
  tree.add(trunk)
  let macro = new V(0, 4, 3),
    best = Infinity
  function hang(anchor: T.Vector3) {
    const type = Math.floor(rand(0, 10))
    const r = rand(0.07, 0.18) * (1 - anchor.y * 0.031)
    const center = anchor.clone().add(new V(0, -r * 1.72, 0))
    const neck = center.clone().add(new V(0, r, 0))
    hooks.rod(anchor, neck, 0.005)
    caps.put(neck, r * 0.25, r * 0.24, r * 0.25)
    if (type < 7) {
      balls[type % 6].put(center, r, r * (type === 5 ? 1.6 : 1), r)
      if (type % 6 < 2) {
        const dist = center.distanceTo(new V(0.45, 4.35, 3.55)) - r
        if (dist < best) {
          best = dist
          macro = center
        }
      }
    } else if (type === 7) bells.put(center, r, r, r)
    else if (type === 8)
      stars.put(
        center,
        r,
        r,
        r,
        new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), Math.atan2(center.x, center.z)),
      )
    else {
      for (let j = 0; j < 3; j++)
        balls[4].put(
          center,
          r * 0.12,
          r * 1.25,
          r * 0.12,
          new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), (j * Math.PI) / 3),
        )
    }
  }
  for (let tier = 0; tier < 32; tier++) {
    const y = 1.28 + tier * 0.348 + 0.95 * Math.max(0, 1 - tier / 10)
    const radius = 4.1 * (1 - y / 12.78) ** 0.86
    const count = Math.floor(8 + radius * 2.35)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + tier * 2.399 + rand(-0.14, 0.14)
      const length = radius * rand(0.79, 1.08)
      const start = y + rand(-0.21, 0.21)
      const drop = rand(0.13, 0.25) * length
      const point = (t: number) =>
        polar(
          a + 0.052 * Math.sin(5 * t + a),
          t * length,
          start - drop * Math.sin(2.28 * t) + 0.21 * t * t,
        )
      let last = point(0)
      for (let j = 1; j <= 6; j++) {
        const next = point(j / 6)
        wood.rod(last, next, 0.009 + 0.019 * length * (1 - j / 7))
        last = next
      }
      const n = 7 + Math.floor(length * 4)
      const shade = rand(0.68, 1.3)
      const iced = rand() > 0.42
      for (let j = 1; j <= n; j++) {
        const t = j / n
        const base = point(t)
        const side = j % 2 ? 1 : -1
        const az = a + side * rand(0.48, 1.37) * (1 - 0.54 * t)
        const len = (0.39 + 0.29 * length) * (1 - t * 0.54) * rand(0.72, 1.28)
        const v = polar(az, len, rand(-0.48, 0.16) * len + 0.11)
        const end = base.clone().add(v)
        wood.rod(base, end, 0.012)
        const color = new T.Color(0.72, 0.93, 0.91).multiplyScalar((0.25 + t * 0.88) * shade)
        if (rand() < 0.28) color.add(new T.Color(0.82, 0.22, 0.025))
        const snowy = iced && rand() > 0.53
        sprays.add(base, v, polar(az + Math.PI / 2, len * 0.46, rand(-0.22, 0.22)), snowy ? 2 : 0, color)
        sprays.add(base, v, new V(0.04, len * 0.37, 0.03), 1, color)
        const turn = new T.Quaternion().setFromUnitVectors(new V(0, 0, 1), v.clone().normalize())
        if (snowy)
          for (let k = 0; k < 5; k++) {
            const mound = base
              .clone()
              .lerp(end, 0.18 + 0.12 * k)
              .add(new V(detail(-0.034, 0.034), detail(0.018, 0.049), 0))
            const w = detail(0.032, 0.077)
            snow.put(mound, w, w * 0.66, len * detail(0.07, 0.18), turn)
          }
        if (t > 0.38) foliage.put(base, len, len, v.length(), turn, color)
        samples.push(end, base)
        if (j > n * 0.65 && j % 3 === 0) {
          const lamp = base.clone().lerp(end, 0.86)
          lamps(lamp, rand(0.014, 0.034))
          wire.rod(base, lamp, 0.005)
        }
        if (j === n - 1 && rand() > 0.28) hang(end)
      }
      hang(last)
      lamps(last, 0.028)
    }
  }
  function lamps(pos: T.Vector3, r: number) {
    lights.push(pos)
    bulbs.put(
      pos,
      r,
      r * 1.16,
      r,
      undefined,
      new T.Color(1, rand(0.42, 0.79), rand(0.12, 0.34)).multiplyScalar(rand(2, 7)),
    )
  }
  const ribbon = new Batch()
  let prev: T.Vector3 | undefined
  for (let j = 0; j <= 840; j++) {
    const t = j / 840,
      a = t * TAU * 8.6
    const y = 1.99 + t * 9.87 + 0.18 * Math.sin(a * 6.4)
    const v = polar(a, 4.19 * (1 - y / 12.86) ** 0.86, y)
    if (prev) ribbon.rod(prev, v, 0.011)
    if (j % 2 === 0) lamps(v, 0.024)
    prev = v
  }
  const metal = sway(
    new T.MeshPhysicalNodeMaterial({
      color: 0xffbd63,
      metalness: 0.93,
      roughness: 0.2,
      clearcoat: 0.65,
    }),
  )
  const silver = sway(
    new T.MeshStandardNodeMaterial({
      color: 0xecf5ff,
      metalness: 0.84,
      roughness: 0.32,
      bumpMap: maps.powder,
      bumpScale: 0.005,
    }),
  )
  const crystal = sway(
    new T.MeshPhysicalNodeMaterial({
      color: 0xc2e4ff,
      metalness: 0.22,
      roughness: 0.06,
      ior: 1.55,
      transmission: level >= 3 ? 0.78 : 0,
      thickness: 0.15,
      clearcoat: 1,
      transparent: level < 3,
      opacity: level < 3 ? 0.69 : 1,
    }),
  )
  for (const mat of [metal, silver, crystal]) mat.envMapIntensity = 4.6
  const leaf = sway(
    new T.MeshLambertNodeMaterial({
      map: maps.fir,
      vertexColors: true,
      side: T.DoubleSide,
      alphaTest: 0.39,
    }),
  )
  const needles = new T.Mesh(sprays.geometry(), leaf)
  needles.castShadow = true
  needles.receiveShadow = true
  needles.name='Distant sprays'
  tree.add(needles)
  const cylinder = new T.CylinderGeometry(1, 1, 1, 5)
  wood.add(tree, new T.CylinderGeometry(0.38, 1, 1, 5), bark)
  wire.add(tree, cylinder, sway(new T.MeshStandardNodeMaterial({ color: 0x231e14 })))
  hooks.add(tree, cylinder, metal)
  caps.add(tree, new T.CylinderGeometry(0.84, 1, 1, 20), metal)
  ribbon.add(tree, new T.BoxGeometry(1, 1, 3.2), metal)
  const snowGeo = new T.IcosahedronGeometry(1, 1)
  const points = snowGeo.attributes.position
  for (let i = 0; i < points.count; i++) {
    const p = new V().fromBufferAttribute(points, i)
    p.multiplyScalar(0.94 + 0.14 * Math.sin(p.x * 11 + p.z * 8 + p.y * 6))
    points.setXYZ(i, p.x, p.y, p.z)
  }
  snowGeo.computeVertexNormals()
  snow.add(
    tree,
    snowGeo,
    sway(new T.MeshStandardNodeMaterial({ color: 0xbbccdf, bumpMap: maps.powder, bumpScale: 0.035 })),
  )
  const needles3D = foliage.add(
    tree,
    twig(level),
    sway(new T.MeshLambertNodeMaterial({ color: 0x507257, side: T.DoubleSide, vertexColors: true })),
  )
  needles3D.name = 'Close needles'
  const sphere = new T.SphereGeometry(1, level<2?24:40, level<2?16:28)
  balls.forEach((batch, i) => {
    const mat = [metal, metal, silver, crystal, crystal, metal][i]
    const geo = i >= 4 ? new T.OctahedronGeometry(1, 1) : sphere
    batch.add(tree, geo, mat).castShadow = true
  })
  const profile = [
    [1, -0.8],
    [0.96, -0.66],
    [0.82, -0.63],
    [0.68, -0.34],
    [0.61, 0.39],
    [0.5, 0.61],
    [0.22, 0.84],
    [0, 0.86],
  ]
  bells.add(
    tree,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      level<2 ? 20 : 48,
    ),
    metal,
  )
  const glow = sway(new T.MeshBasicNodeMaterial({ vertexColors: false }))
  glow.colorNode = vec3(1, 0.83, 0.62).mul(lit)
  stars.add(
    tree,
    starGeometry(),
    sway(
      new T.MeshStandardNodeMaterial({
        color: 0xffc15e,
        emissive: 0xff9b32,
        emissiveIntensity: 1.4,
        metalness: 0.78,
      }),
    ),
  )
  bulbs.add(tree, new T.IcosahedronGeometry(1, 1), glow)
  return { samples, lights, macro, tree }
}

function twig(level: number) {
  const rand = random(442)
  const positions = [],
    colors = []
  const count = [24, 56, 108, 196, 280][level]
  for (let j = 0; j < count; j++) {
    const angle = j * 2.399
    const base = rand(0.07, 1)
    const p = polar(angle, 0.01, 0)
    const shade = rand(0.5, 1.34)
    const v = new V(p.x, p.z, 0).multiplyScalar(rand(5, 13))
    positions.push(
      -p.z * 0.37,
      p.x * 0.37,
      base,
      p.z * 0.37,
      -p.x * 0.37,
      base,
      v.x,
      v.y,
      base + rand(0.045, 0.15),
    )
    colors.push(
      shade * 0.5,
      shade * 0.5,
      shade * 0.5,
      shade,
      shade,
      shade,
      shade * 1.6,
      shade * 1.6,
      shade * 1.6,
    )
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

export function starGeometry() {
  const v = []
  for (let i = 0; i < 16; i++) {
    const xy = (k: number) => [
      Math.sin((k * TAU) / 16) * (k % 2 ? 0.18 : k % 4 ? 0.6 : 1),
      Math.cos((k * TAU) / 16) * (k % 2 ? 0.18 : k % 4 ? 0.6 : 1),
      0,
    ]
    v.push(0, 0, 0.24, ...xy(i + 1), ...xy(i), 0, 0, -0.24, ...xy(i), ...xy(i + 1))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.computeVertexNormals()
  return geo
}
