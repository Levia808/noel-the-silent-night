import * as T from 'three/webgpu'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { imageFile, sceneFile, decoded, plan } from '../loading/assets'
import { uniform } from 'three/tsl'

export const V = T.Vector3,
  TAU = Math.PI * 2
export function random(seed: number) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return a + ((b - a) * seed) / 4294967296
  }
}
export const polar = (a: number, r: number, y: number) => new V(Math.sin(a) * r, y, Math.cos(a) * r)
export async function heightField() {
  const img = new Image()
  await imageFile('elevations.png',url=>{img.src=url;return img.decode()})
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const {data} = ctx.getImageData(0,0,img.width,img.height)
  const at = (col:number,row:number) => {
    const i = (row*img.width+col)*4
    return ((data[i]<<8)+data[i+1])/2048-8
  }
  return (x:number,z:number) => {
    const u = T.MathUtils.clamp((x+64)*4-.5,0,img.width-1.001)
    const v = T.MathUtils.clamp((48-z)*4-.5,0,img.height-1.001)
    const c = Math.floor(u), r = Math.floor(v)
    const line = (row:number) => T.MathUtils.lerp(at(c,row),at(c+1,row),u-c)
    return T.MathUtils.lerp(line(r), line(r+1), v-r)
  }
}
export type Ground = Awaited<ReturnType<typeof heightField>>
export function signals() {
  return {
    clock: uniform(0),
    magic: uniform(0),
    gather: uniform(0),
    starY: uniform(13.08),
    starPower: uniform(1),
    dustPower: uniform(1),
    vessel: uniform(new V()),
    size: uniform(new V(1,1,1)),
    lit: uniform(1),
    giftOrigin: uniform(new V()),
    giftDust: uniform(0),
    giftTime: uniform(0),
    pulse: uniform(0),
    touch: uniform(new V(0, 6, 0)),
  }
}
export type Signals = ReturnType<typeof signals>
export async function textures() {
  const loader = new T.TextureLoader()
  const texture = (path:string)=>imageFile(path,url=>loader.loadAsync(url))
  const [fir, sky, stars, powder, bark, water, shore, env] = await Promise.all([
    texture(sceneFile('spruce.webp')),
    texture(sceneFile('night.webp')),
    texture(sceneFile('stars.webp')),
    texture(sceneFile('powder.webp')),
    texture(sceneFile('bark.webp')),
    texture('water.webp'),
    texture('shore.png'),
    decoded(plan.profile==='light'?'intro/moon128.hdr':'moon.hdr',async data=>{
      const source=new HDRLoader().parse(data)
      const env=new T.DataTexture(source.data,source.width,source.height,T.RGBAFormat,source.type)
      env.flipY=true
      env.minFilter=env.magFilter=T.LinearFilter
      env.colorSpace=T.LinearSRGBColorSpace
      env.needsUpdate=true
      return env
    }),
  ])
  for (const t of [fir, sky]) t.colorSpace = T.SRGBColorSpace
  for (const t of [powder, bark, water]) t.wrapS = t.wrapT = T.RepeatWrapping
  stars.wrapS = sky.wrapS = T.RepeatWrapping
  // The lunar disk is lit separately. Keep its direct radiance out of the diffuse probe.
  const pixels = env.image.data as Uint16Array
  const peak = T.DataUtils.toHalfFloat(6)
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.min(peak, pixels[i])
  env.mapping = T.EquirectangularReflectionMapping
  fir.anisotropy = 4
  water.repeat.set(1, 1)
  powder.repeat.set(56, 56)
  bark.repeat.set(3, 8)
  return { fir, sky, stars, env, powder, bark, water, shore }
}
export type Maps = Awaited<ReturnType<typeof textures>>

export class Batch {
  matrices: T.Matrix4[] = []
  colors: T.Color[] = []
  put(p: T.Vector3, w: number, h = w, d = w, q = new T.Quaternion(), color?: T.Color) {
    this.matrices.push(new T.Matrix4().compose(p, q, new V(w, h, d)))
    if (color) this.colors.push(color)
  }
  rod(start: T.Vector3, end: T.Vector3, r: number) {
    const n = end.clone().sub(start)
    this.put(
      start.clone().lerp(end, 0.5),
      r,
      n.length(),
      r,
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), n.normalize()),
    )
  }
  add(group: T.Object3D, geom: T.BufferGeometry, mat: T.Material) {
    const mesh = new T.InstancedMesh(geom, mat, this.matrices.length)
    this.matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    this.colors.forEach((c, i) => mesh.setColorAt(i, c))
    group.add(mesh)
    return mesh
  }
}

// Bend each fan about a central ridge, retaining a three-dimensional silhouette edge-on.
export class Sprays {
  xyz: number[] = []
  uv: number[] = []
  rgb: number[] = []
  indices: number[] = []
  add(o: T.Vector3, v: T.Vector3, side: T.Vector3, variant: number, color: T.Color) {
    const base = this.xyz.length / 3
    for (let i = 0; i < 3; i++) {
      const t = i * 0.5
      for (let j = -1; j <= 1; j++) {
        const p = o.clone().addScaledVector(v, t).addScaledVector(side, j)
        const edge = Math.abs(j)
        p.y += v.length() * (0.09 * t * t - 0.11 * edge)
        this.xyz.push(p.x, p.y, p.z)
        this.uv.push(
          ((variant % 2) + 0.5 + j * 0.489) * 0.5,
          (Math.floor(variant / 2) + 0.01 + 0.98 * t) * 0.5,
        )
        const c = color.clone().multiplyScalar(0.46 + t * 0.63 + edge * 0.15)
        this.rgb.push(c.r, c.g, c.b)
        if (i < 2 && j < 1) {
          const k = base + i * 3 + j + 1
          this.indices.push(k, k + 3, k + 1, k + 1, k + 3, k + 4)
        }
      }
    }
  }
  geometry() {
    const geo = new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.computeVertexNormals()
    return geo
  }
}
