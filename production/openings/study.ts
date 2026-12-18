import * as T from 'three/webgpu'
import {defaults} from '../../src/unwrapping/config'
import {reel} from '../../src/unwrapping/reel'
import {create as universe} from '../../src/unwrapping/universe'
import {create as clock} from '../../src/unwrapping/clock'
import {create as paper} from '../../src/unwrapping/paper'
import {create as frozen} from '../../src/unwrapping/frozen'

export function capture(id:'universe'|'celestial-clock'|'paper-messenger'|'frozen-memory'){
  const root=new T.Group(),camera=new T.PerspectiveCamera()
  camera.aspect=16/9
  const show=reel(defaults(id))!
  const act=({universe,'celestial-clock':clock,'paper-messenger':paper,'frozen-memory':frozen})[id]({
    scene:new T.Scene(),retained:new Set(),root,level:3,camera,renderer:{backend:{}} as T.WebGPURenderer,reel:show,
    shot(eye,aim,fov=36){camera.position.copy(eye);camera.lookAt(aim);camera.fov=fov}
  })
  const objects:T.Object3D[]=[]
  root.traverse(m=>objects.push(m))
  root.userData.carrier?.parent.traverse((m:T.Object3D)=>objects.push(m))
  objects.push(camera)
  const textures:Record<string,string>={}
  const data=objects.map((m,i)=>{
    const shape=m instanceof T.Mesh?m.geometry:undefined
    const mat=m instanceof T.Mesh?m.material:null
    if(mat?.map?.image instanceof HTMLCanvasElement)textures[mat.uuid]=mat.map.image.toDataURL()
    return {name:m.name||m.type+' '+i,parent:objects.indexOf(m.parent!),camera:m===camera,
      xyz:shape&&Array.from(shape.attributes.position.array),uv:shape&&Array.from(shape.attributes.uv.array),
      triangles:shape&&Array.from(shape.index?.array||Array.from({length:shape.attributes.position.count},(_,i)=>i)),
      color:mat?.color?.toArray(),material:mat?.uuid,roughness:mat?.roughness,metal:mat?.metalness,
      poses:[] as number[][],folds:[] as number[][]}
  })
  for(let f=0;f<=show.duration*4;f++){
    act.pose(f/4,0)
    objects.forEach((m,i)=>{
      const sample=[...m.position.toArray(),...m.quaternion.toArray(),...m.scale.toArray(),m.visible?1:0,camera.fov]
      const keys=data[i].poses
      if(m!==camera)sample.pop()
      if(keys.length<2||!sample.every((v,k)=>keys.at(-1)![k+1]===v&&keys.at(-2)![k+1]===v))keys.push([f*6+1,...sample])
      else keys.at(-1)![0]=f*6+1
      if(m instanceof T.Mesh&&m.name.startsWith('One sheet'))data[i].folds.push(Array.from(m.geometry.attributes.position.array))
    })
  }
  return {data,textures,end:show.duration*24+1}
}
