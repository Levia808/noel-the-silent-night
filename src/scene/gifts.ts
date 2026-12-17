import { decoded } from '../loading/assets'
import { silk } from './silk'
import type { DetailCache } from './detail'
import { keepsake } from './keepsakes'
import * as T from 'three/webgpu'
import { uv } from 'three/tsl'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { smooth } from '../story'
import type { Visit } from '../visit'
import { V, type Signals, type Ground, type Maps } from './common'

// x, z, scale and yaw. The seven operable lids are clear of the second tier.
export const placement = {
  stardust: [0, 3.86, 0.67, -0.14],
  letter: [-1.17, 3.65, 0.58, 0.19],
  crystal: [1.01, 3.41, 0.59, -0.23],
  music: [-2.08, 3.14, 0.57, 0.12],
  celestial: [1.91, 3.01, 0.64, -0.06],
  wish: [2.77, 2.26, 0.51, 0.26],
  secret: [-2.75, 2.58, 0.53, -0.15],
}
export type GiftId = keyof typeof placement
export const giftIds = Object.keys(placement) as GiftId[]
const decor: [GiftId, number, number, number, number, GiftId?][] = [
  ['celestial', -0.68, 2.48, 0.69, -0.22],
  ['music', 0.27, 2.57, 0.55, 0.21],
  ['wish', -1.87, 2.01, 0.6, 0.12, 'secret'],
  ['letter', 1.37, 2.02, 0.65, -0.16, 'celestial'],
  ['crystal', -2.72, 1.61, 0.62, 0.25],
  ['stardust', 2.47, 1.28, 0.53, -0.14],
  ['stardust', -3.27, 0.86, 0.52, -0.18],
  ['letter', -3.27, 1.94, 0.41, 0.23],
  ['music', 3.28, 1.07, 0.63, -0.22],
  ['secret', -0.28, 3.14, 0.4, 0.18],
]

function part(root: T.Object3D, name: string) {
  const node = root.children.find((child) => child.name.startsWith(name))
  if (!node) throw Error('Missing gift node ' + name)
  return node
}

// Bake gltfpack's per-mesh quantization transforms before combining closed boxes.
function closedModel(model: T.Object3D, paper: T.Texture, flat = false) {
  const groups = new Map<T.Material, T.BufferGeometry[]>()
  model.updateMatrixWorld(true)
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (flat && /Bow|Foil_seal/.test(o.parent!.name)) return
    const mat = o.material as T.MeshStandardMaterial
    if (mat.name.includes('paper')) {
      mat.bumpMap = paper
      mat.bumpScale = 0.00055
    }
    const geo = new T.BufferGeometry()
    const src = o.geometry as T.BufferGeometry
    if (!src.hasAttribute('uv') && mat.bumpMap) {
      const points = src.attributes.position
      const tex = new T.BufferAttribute(new Float32Array(points.count * 2), 2)
      const point = new V()
      for (let i = 0; i < points.count; i++) {
        point.fromBufferAttribute(points, i).applyMatrix4(o.matrixWorld)
        tex.setXY(i, point.x + point.z, point.y + point.z * 0.6)
      }
      src.setAttribute('uv', tex)
    }
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['uv', 2],
    ] as const) {
      const attr = src.getAttribute(name)
      const data = new Float32Array(src.attributes.position.count * size)
      if (attr)
        for (let i = 0; i < attr.count; i++) {
          data[i * size] = attr.getX(i)
          data[i * size + 1] = attr.getY(i)
          if (size === 3) data[i * size + 2] = attr.getZ(i)
        }
      geo.setAttribute(name, new T.BufferAttribute(data, size))
    }
    geo.setIndex(src.index)
    geo.applyMatrix4(o.matrixWorld)
    if (!groups.has(mat)) groups.set(mat, [])
    groups.get(mat)!.push(geo)
    o.castShadow = o.receiveShadow = true
  })
  return Array.from(groups, ([mat, pieces]) => new T.Mesh(mergeGeometries(pieces), mat))
}

export async function gifts(scene: T.Scene, maps: Maps, sample: Ground, detail: DetailCache) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [{ scene: assets }, cloth] = await Promise.all([decoded('gifts.glb',data=>loader.parseAsync(data,'')), silk(detail)])
  const paper = maps.powder.clone()
  paper.repeat.set(2, 2)
  const contact = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: 0x080c19 })
  contact.opacityNode = uv().sub(0.5).abs().length().smoothstep(0.24, 0.5).oneMinus().mul(0.75)
  const shadow = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const floor = scene.getObjectByName('Copernicus Mont Blanc alpine ranges')!

  const pads:T.Mesh[]=[]
  const bases:{meshes:T.Mesh[],matrix:T.Matrix4}[]=[]
  const obstacles: T.Mesh[] = []
  const entries = giftIds.map((id) => {
    const model = part(assets, 'GiftRoot_' + id)
    if (decor.some(([variant, , , , , top]) => variant === id && top)) {
      const copy = model.clone()
      copy.name = 'Flat_' + id
      assets.add(copy)
    }
    const [width, depth, height] = model.userData.dimensions as number[]
    const lid = part(model, 'LidPivot')
    const ribbon = part(model, 'RibbonRoot')
    const scale = new V(
      (width + 0.1) / 1.48,
      (height + (height > 0.6 ? 0.2 : 0.16)) / 1.02,
      (depth + 0.1) / 1.22,
    )
    const fabric = cloth.materials[Number(id === 'crystal' || id === 'wish')]
    ribbon.removeFromParent()
    const meshes = closedModel(model, paper)
    const tied = new T.Mesh(cloth.tied.geometry.clone().scale(scale.x, scale.y, scale.z), fabric)
    meshes.push(tied)
    const anchor = part(model, 'ContentsAnchor')
    const places: T.Matrix4[] = []
    const batches: T.InstancedMesh[] = []
    const [x, z, size, yaw] = placement[id]
    const proxy = part(model, 'InteractionProxy')
    const bounds = proxy.userData.bounds as number[]
    const layout = (px: number, pz: number, scale: number, rotation: number, base?: number) => {
      const ground = base ?? sample(px, pz)
      if (!Number.isFinite(ground)) throw Error('Gift outside terrain')
      const pos = new V(px, ground - 0.009, pz)
      const q = new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), rotation)
      places.push(new T.Matrix4().compose(pos, q, new V(scale, scale, scale)))
      if (places.length > 1) {
        const obstacle = new T.Mesh(new T.BoxGeometry(width, height + 0.16, depth))
        obstacle.geometry.translate(0, (height + 0.16) / 2, 0)
        obstacle.matrixWorld.copy(places.at(-1)!)
        obstacles.push(obstacle)
      }
      const pad = new T.Mesh(shadow, contact)
      pad.position.copy(pos)
      pad.position.y += 0.023
      pad.scale.set(width * 2.15 * scale, 1, depth * 2.15 * scale)
      pad.quaternion.copy(q)
      pads.push(pad)
      scene.add(pad)
      return ground
    }
    layout(x, z, size, yaw)
    places[0].decompose(model.position, model.quaternion, model.scale)
    model.visible = false
    scene.add(model)
    const hit = new T.Mesh(new T.BoxGeometry(width + 0.06, bounds[2] - 0.23, depth + 0.06))
    hit.position.y = (bounds[2] - 0.23) / 2
    hit.updateMatrix()
    hit.matrixWorld.multiplyMatrices(places[0], hit.matrix)
    hit.name = id
    return {
      id,
      model,
      meshes,
      batches,
      layout,
      places,
      lid,
      scale,
      fabric,
      anchor,
      width,
      depth,
      height,
      size,
      hit,
    }
  })
  const find = (id: GiftId) => entries.find((g) => g.id === id)!
  for (const [id, x, z, scale, angle, top] of decor) {
    const g = find(id)
    const ground = g.layout(x, z, scale, angle)
    if (top) {
      const transform = g.places.pop()!
      const source = part(assets, 'Flat_' + id)
      const meshes=closedModel(source, paper, true)
      bases.push({meshes,matrix:transform})
      for (const mesh of meshes) {
        mesh.applyMatrix4(transform)
        mesh.castShadow = mesh.receiveShadow = true
        scene.add(mesh)
      }
      find(top).layout(x, z, 0.36, angle + 0.12, ground + (g.height + 0.16 + 0.04) * scale)
    }
  }
  for (const g of entries) {
    for (const mesh of g.meshes) {
      const batch = new T.InstancedMesh(mesh.geometry, mesh.material, g.places.length)
      g.places.forEach((m, i) => batch.setMatrixAt(i, m))
      batch.castShadow = batch.receiveShadow = true
      scene.add(batch)
      g.batches.push(batch)
    }
  }
  const finish = () => Promise.all([detail.map('paper'), detail.map('grain')])
    .then(([source, rough]) => {
      // The gift faces occupy a quarter of the cube UV atlas. Preserve the envelope's UV scale.
      const normal = source.clone()
      normal.repeat.set(3, 3)
      rough.repeat.set(3, 3)
      for (const { model } of entries)
        model.traverse((o) => {
          if (!(o instanceof T.Mesh) || !o.material.name.includes('paper')) return
          o.material.normalMap = normal
          o.material.normalScale.set(0.29, 0.29)
          o.material.roughnessMap = rough
          o.material.roughness = 0.79
          o.material.bumpScale = 0.00014
          o.material.needsUpdate = true
        })
    })
    .catch((error) => console.warn('Using uncoated stock', error))
  const contents = new Map<GiftId, T.Group>()
  const glow = new T.PointLight(0xffbf68, 0, 1.65)
  scene.add(glow)
  const proxies = [...entries.map((g) => g.hit), ...obstacles]
  const hidden = new T.Matrix4().makeScale(0, 0, 0)
  let current: (typeof entries)[number] | undefined
  function select(g: typeof current, visible: boolean) {
    if (!g) return
    g.model.visible = visible
    if (visible) {
      const strip = cloth.release.mesh
      strip.material = g.fabric
      strip.scale.copy(g.scale)
      g.model.add(strip)
    }
    for (const batch of g.batches) {
      batch.setMatrixAt(0, visible ? hidden : g.places[0])
      batch.instanceMatrix.needsUpdate = true
    }
  }
  function pick(ray: T.Raycaster) {
    const first = ray.intersectObjects(proxies, false)[0]
    if (!first?.object.name || ray.ray.direction.z >= 0) return
    ray.far = first.distance - 0.01
    if (ray.intersectObject(floor, true).length) return
    return first.object.name as GiftId
  }
  function update(v: Visit, s: Signals, aspect: number) {
    const g = v.gift ? find(v.gift) : undefined
    if (g !== current) {
      select(current, false)
      select(g, true)
      current = g
    }
    glow.intensity = s.giftDust.value = 0
    if (!g) return
    const { lid, model, size, height, depth, width } = g
    const open = v.lift
    cloth.release.pose(v.cloth)
    const hinged = g.id === 'secret' || g.id === 'music'
    lid.position.y = height + (hinged ? 0 : 0.23 * Math.sin(Math.PI * open))
    lid.position.z = -depth / 2 - (hinged ? 0 : open * depth * 0.18)
    lid.rotation.x = -open * (hinged ? 1.75 : 2.08)
    model.updateMatrixWorld(true)
    g.anchor.getWorldPosition(s.giftOrigin.value)
    s.giftTime.value = v.elapsed
    s.giftDust.value = v.reveal * ((g.id === 'stardust' ? 1 : 0.13) + v.pulse)
    if (g.id !== 'stardust' && g.id !== 'letter') {
      let object = contents.get(g.id)
      if (!object) {
        object = keepsake(g.id)
        contents.set(g.id, object)
        g.anchor.add(object)
      }
      object.scale.setScalar(Math.max(0.001, v.reveal))
      object.position.y = -0.3 + 0.72 * v.reveal + Math.sin(v.elapsed * 2) * 0.028
      object.rotation.y = v.spin + (g.id === 'crystal' || g.id === 'secret' ? v.elapsed * 0.38 : 0.16)
      if (g.id === 'music' && v.playing) object.rotation.y = v.elapsed * 1.6
      if (g.id === 'celestial') object.rotation.z = v.elapsed * 0.43
    }
    glow.position.copy(s.giftOrigin.value)
    glow.position.y += 0.18
    glow.intensity = (open * 0.37 + v.pulse) * size
    const wide = smooth((v.time - 1.92) / 2.13)
    const pan = smooth((v.time - 1.08) / 1.32)
    const target = model.position
      .clone()
      .add(new V(0, (height + 0.29 - wide * (0.136 + 0.39 * height) + open * 0.275) * size, 0))
    const distance =
      (3.45 + wide * (1.2 + height * 1.32)) *
      size *
      Math.max(1, aspect / 1.77, (1.12 - 0.5 * wide) / aspect)
    const position = target
      .clone()
      .add(
        new V(0.16 + 0.22 * pan, 0.5 - 0.15 * wide, 1)
          .applyQuaternion(model.quaternion)
          .multiplyScalar(distance),
      )
    const focus = target.clone()
    focus.y += size * (0.19 * wide + v.reveal * 0.08)
    return { target, position, focus, blend: v.focus, mm: 86 - wide * (width > 1.6 ? 42 : 38) }
  }
  return {
    entries, pads, bases, cloth,
    enhance:()=>Promise.all([finish(),cloth.enhance()]),
    letter: find('letter').anchor,
    pick,
    update,
    dispose() {
      for (const o of obstacles) {
        o.geometry.dispose()
        for (const mat of [o.material].flat()) mat.dispose()
      }
      paper.dispose()
      cloth.tied.geometry.dispose()
      cloth.release.mesh.geometry.dispose()
      for (const g of entries) {
        g.hit.geometry.dispose()
        for (const mat of [g.hit.material].flat()) mat.dispose()
      }
    },
  }
}
