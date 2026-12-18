import * as T from 'three/webgpu'
import { decoded } from '../loading/assets'
import { clamp } from '../story'
import type { DetailCache } from './detail'

const looks = [
  [0.55, 0.38, 0.42],
  [0.37, 0.68, 0.23],
  [0.28, 0.82, 0.16],
]

export function fabric(normal: T.Texture | null, rough: T.Texture | null, ivory: boolean, look = 1) {
  const [roughness, anisotropy, sheen] = looks[look]
  return new T.MeshPhysicalMaterial({
    name: ivory ? 'Ivory silk' : 'Champagne silk',
    color: ivory ? 0xf9eacf : 0xc29154,
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0,
    clearcoat: 0,
    anisotropy,
    sheen,
    sheenColor: new T.Color(ivory ? 0xfff9f2 : 0xffe6bc),
    sheenRoughness: 0.54,
    roughness: rough ? roughness * 1.12 : roughness,
    envMapIntensity: 2.6,
    specularIntensity: 0.94,
    normalMap: normal,
    normalScale: new T.Vector2(0.29, 0.29),
    roughnessMap: rough,
  })
}

export async function ribbonCache(compact=false) {
  const bytes=await decoded(compact?'intro/folds.bin':'detail/ribbon.bin', async data=>{
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  })
  const header = new Uint16Array(bytes.buffer, bytes.byteOffset, 11)
  const [fps, frames, cols, count, ...rows] = header
  const stride = rows.reduce((sum, n) => sum + n, 0) * cols * 3
  const data = new Int16Array(
    bytes.buffer,
    bytes.byteOffset + header.byteLength,
    (bytes.length - header.byteLength) / 2,
  )
  if (
    fps !== (compact?4:32) ||
    frames !== (compact?17:129) ||
    cols !== 9 ||
    count !== 7 ||
    stride !== 19629 ||
    data.length !== stride * frames
  ) {
    throw Error('Unexpected silk cache dimensions')
  }
  for (let i = stride; i < data.length; i++) data[i] += data[i - stride]
  function create(step: number, material: T.MeshPhysicalMaterial) {
    const geometry = new T.BufferGeometry()
    const uv: number[] = [],
      indices: number[] = [],
      colors: number[] = [],
      offsets: number[] = []
    let start = 0
    const width = (cols - 1) / step + 1
    for (const [part, n] of rows.entries()) {
      for (let r = 0; r < n; r += step)
        for (let c = 0; c < cols; c += step) {
          const index = offsets.length
          offsets.push(start + (r * cols + c) * 3)
          uv.push((r / (n - 1)) * (part === 2 ? 1 : 4), (c / (cols - 1)) * 0.39)
          const hem = c === 0 || c === cols - 1 ? 0.7 : 1
          colors.push(hem, hem, hem)
          if (r && c)
            indices.push(index - width - 1, index - 1, index, index - width - 1, index, index - width)
        }
      start += n * cols * 3
    }
    const position = new T.BufferAttribute(new Float32Array(offsets.length * 3), 3)
    const tangent = new T.BufferAttribute(new Float32Array(offsets.length * 4), 4)
    const warp = new T.Vector3(), normal = new T.Vector3(), prev = new T.Vector3()
    geometry.setAttribute('position', position)
    geometry.setAttribute('tangent', tangent)
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    const mesh = new T.Mesh(geometry, material)
    mesh.name = step === 1 ? 'Silk · release' : 'Silk · tied'
    mesh.castShadow = mesh.receiveShadow = true
    // Conservative bounds include all folds and the tips at full extension.
    geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.63, 0), 1.85)
    let last = -1
    function pose(progress: number) {
      const t = clamp(progress) * (frames - 1)
      if (t === last) return
      last = t
      const a = Math.floor(t) * stride,
        b = Math.ceil(t) * stride,
        f = t % 1
      for (let i = 0; i < offsets.length; i++) {
        const j = a + offsets[i],
          k = b + offsets[i]
        for (let c = 0; c < 3; c++)
          position.array[i * 3 + c] = (data[j + c] + (data[k + c] - data[j + c]) * f) / 20000
      }
      position.needsUpdate = true
      geometry.computeVertexNormals()
      // U follows the warp on every patch. Use adjacent rows, keeping seams separate.
      for (let i = 0; i < offsets.length; i++) {
        const row = uv[2 * i]
        const left = i >= width && uv[2 * (i - width)] < row ? i - width : i
        const right = i + width < offsets.length && uv[2 * (i + width)] > row ? i + width : i
        warp.fromBufferAttribute(position, right).sub(prev.fromBufferAttribute(position, left))
        normal.fromBufferAttribute(geometry.attributes.normal, i)
        warp.addScaledVector(normal, -normal.dot(warp)).normalize()
        tangent.setXYZW(i, warp.x, warp.y, warp.z, 1)
      }
      tangent.needsUpdate = true
    }
    pose(0)
    return { mesh, pose }
  }
  return create
}

export async function silk(detail: DetailCache) {
  let create = await ribbonCache(true)
  const materials = [false, true].map((ivory) => fabric(null, null, ivory))
  const tied = create(2, materials[0]).mesh
  const release = create(1, materials[0])
  let lastPose=0
  const sample=release.pose
  release.pose=p=>{lastPose=p;sample(p)}
  async function enhance(){
    const [full,normal,rough]=await Promise.all([ribbonCache(),detail.map('silk'),detail.map('threads')])
    for(const m of materials){
      m.normalMap=normal
      m.roughnessMap=rough
      m.roughness=looks[1][0]*1.12
      m.needsUpdate=true
    }
    // Keep the same mesh and UVs. Commit the full animation only between openings.
    create=full
    const fine=full(1,materials[0]), coarse=release.pose
    function swap(){
      release.mesh.geometry.dispose()
      release.mesh.geometry=fine.mesh.geometry
      release.pose=fine.pose
    }
    if(lastPose===0)swap()
    else release.pose=p=>{if(p===0)swap();else coarse(p)}
  }
  return { materials, tied, release, enhance, make:(material:T.MeshPhysicalMaterial)=>create(1,material) }
}
