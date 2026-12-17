import { decoded, imageFile, highDetail } from '../loading/assets'
import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { V } from './common'

export function detailCache(renderer: T.WebGPURenderer, level: number) {
  const loader = new T.TextureLoader()
  const pending = new Map<string, Promise<T.Texture>>()
  let disposed = false
  function map(name: string, color = false) {
    let entry = pending.get(name)
    if (!entry) {
      entry = imageFile('detail/' + name + '.webp',url=>loader.loadAsync(url),2).then((texture) => {
        texture.wrapS = texture.wrapT = T.RepeatWrapping
        texture.anisotropy = Math.min(level < 2 ? 4 : 8, renderer.getMaxAnisotropy())
        if (color) texture.colorSpace = T.SRGBColorSpace
        if (disposed) texture.dispose()
        else renderer.initTexture(texture)
        return texture
      })
      pending.set(name, entry)
      void entry.catch(()=>pending.delete(name))
    }
    return entry
  }
  return {
    map,
    dispose() {
      disposed = true
      for (const texture of pending.values())
        void texture.then(
          (t) => t.dispose(),
          () => undefined,
        )
      pending.clear()
    },
  }
}
export type DetailCache = ReturnType<typeof detailCache>

export async function bough(
  renderer: T.WebGPURenderer,
  scene: T.Scene,
  tree: T.Group,
  anchor: T.Vector3,
  level: number,
  powder: T.Texture,
) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  async function load(lite: boolean) {
    const { scene: model } = await decoded('detail/bough' + (lite ? '-lite' : '') + '.glb',data=>loader.parseAsync(data,''))
    model.name = lite ? 'Balsam · distant' : 'Balsam · macro'
    model.position.copy(anchor)
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      o.castShadow = o.receiveShadow = true
      const mat = o.material as T.MeshPhysicalMaterial
      if (mat.name === 'Blown glass') {
        mat.ior = 1.48
        mat.thickness = 0.06
        mat.transmission = level < 2 ? 0.36 : 0.75
        mat.envMapIntensity = 1.8
        mat.clearcoat = 0.67
      }
      if (mat.name === 'Fresh powder' || mat.name.startsWith('Balsam') || mat.name === 'Blown glass') {
        mat.bumpMap = powder
        mat.bumpScale =
          mat.name === 'Fresh powder' ? 0.00076 : mat.name === 'Blown glass' ? 0.000012 : 0.00009
      }
      if (mat.name === 'Fairy light') mat.emissive.setRGB(6.5, 2.1, 0.38)
      if (mat.name === 'Gilt') mat.side = T.DoubleSide
    })
    return model
  }
  const proxy = await load(true)
  tree.add(proxy)
  let hero: T.Group | undefined,
    warming = false,
    closed = false
  const forward = new V(),
    offset = new V()
  let active = false
  const release = (model: T.Group) => {
    model.removeFromParent()
    model.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }
  async function prepare(camera: T.PerspectiveCamera) {
    warming = true
    try {
      const model = await load(false)
      if (closed) return release(model)
      try {
        await renderer.compileAsync(model, camera, scene)
      } catch (error) {
        release(model)
        throw error
      }
      if (closed) return release(model)
      hero = model
      tree.add(model)
    } catch (error) {
      console.warn('Using compact fir branch', error)
    }
  }
  return {
    update(
      camera: T.PerspectiveCamera,
      height: number,
      preload: boolean,
      macro: boolean,
      dissolved: boolean,
    ) {
      const z = offset.subVectors(anchor, camera.position).dot(camera.getWorldDirection(forward))
      const pixels = z > 0 ? (height * 0.17) / (2 * z * Math.tan((camera.fov * Math.PI) / 360)) : 0
      if (highDetail() && level > 0 && !warming && (pixels > 21 || preload)) void prepare(camera)
      active = macro || pixels > (active ? 35 : 52)
      proxy.visible = !dissolved && !(active && hero)
      if (hero) hero.visible = !dissolved && active
      if (hero && !active && !preload && pixels < 12) {
        release(hero)
        hero = undefined
        warming = false
      }
    },
    dispose() {
      closed = true
    },
  }
}
