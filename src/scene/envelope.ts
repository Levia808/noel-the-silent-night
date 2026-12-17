import { decoded, highDetail } from '../loading/assets'
import type { DetailCache } from './detail'
import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { smooth } from '../story'
import type { Visit } from '../visit'
import { V, type Maps } from './common'

export async function envelope(scene: T.Scene, maps: Maps, detail: DetailCache) {
  const {scene: root} = await decoded('envelope.glb',data=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data,''))
  const get = (name:string) => {
    const obj = root.getObjectByName(name)
    if (!obj) throw Error('Missing stationery node ' + name)
    return obj
  }
  const flap = get('FlapPivot'), sleeve = get('Sleeve'), seal = get('WaxSealRoot')
  const book = get('CardRoot'), fold = get('FoldPivot')
  const normal=highDetail()?await detail.map('paper').catch(error=>console.warn('Using base paper',error)):null
  const paper = maps.powder.clone()
  paper.repeat.set(2,2)
  root.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    o.castShadow = o.receiveShadow = true
    if (o.geometry.hasAttribute('uv') && o.material.metalness < .01) {
      if (normal) {
        o.material.normalMap=normal
        o.material.normalScale.set(.26,.26)
      }
      o.material.bumpMap = paper
      o.material.bumpScale = .00028
    }
  })
  const fill = new T.PointLight(0xffe6bd,0,1.1)
  scene.add(root, fill)
  root.visible = false
  function update(v:Visit, camera:T.PerspectiveCamera, origin?:T.Object3D) {
    const t = v.letter
    const inside = v.gift === 'letter' && !!origin
    root.visible = !v.editing && (v.greeting || (inside && v.reveal>0))
    fill.intensity = 0
    if (!root.visible) return
    const arrive = smooth(t/1.12)
    const release = smooth((t-1.42)/.73)
    const lift = smooth((t-2.08)/1.07)
    const extract = smooth((t-3.13)/1.51)
    const unfold = smooth((t-4.85)/1.55)
    const portrait = camera.aspect < 1.1
    const range = .79
    const span = 2*range*Math.tan(camera.fov*Math.PI/360)
    const framed = Math.min(.47,.415*camera.aspect)
    const page = portrait ? Math.min(.53,.495*camera.aspect) : Math.min(.47,.242*camera.aspect)
    // Leave headroom for the open triangular flap and the card leaving its sleeve.
    const retreat=smooth((t-2.02)/.85)*(1-smooth((t-4.48)/.84))
    const scale = span*T.MathUtils.lerp(framed,page,unfold) *
      (1 - .39*Math.sin(unfold*Math.PI) - .31*retreat)
    camera.updateMatrixWorld()
    const toWorld = (x:number,y:number,z:number) => new V(x,y,z).applyMatrix4(camera.matrixWorld)
    root.position.copy(toWorld(0,0,-range))
    root.quaternion.copy(camera.quaternion)
    if (inside) {
      const start = origin.localToWorld(new V(0,-.3+.72*v.reveal,0))
      root.position.lerp(start,1-arrive)
      root.quaternion.slerp(origin.getWorldQuaternion(new T.Quaternion()),1-arrive)
      root.scale.setScalar(T.MathUtils.lerp(.32*v.reveal,scale,arrive))
    } else {
      root.position.addScaledVector(new V(0,-span*.94,0).applyQuaternion(camera.quaternion),1-arrive)
      root.rotateZ(-.22*(1-arrive))
      root.scale.setScalar(scale)
    }
    fill.position.copy(toWorld(-.06,.16,-.29))
    fill.intensity = arrive * .84
    flap.rotation.x = -3.1*lift
    flap.position.z = .061 - .10*lift
    seal.position.set(.13*release,-.058-.28*release,.09+.32*release)
    seal.rotation.y = release*1.14
    seal.scale.setScalar(Math.max(.001,1-release**3))
    sleeve.position.y = -extract*.84 - smooth((t-4.05)/1.16)*2.12
    sleeve.visible = t < 5.2
    book.position.set(portrait ? 0 : .89*unfold,extract*.68*(1-smooth((t-4.31)/.95)),0)
    fold.rotation.set(0, Math.PI*(1-unfold)-.07*Math.sin(Math.PI*unfold*3)*unfold, 0)
    fold.visible = !portrait || unfold<.5
  }
  return { update, dispose: () => paper.dispose() }
}
