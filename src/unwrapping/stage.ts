import * as T from 'three/webgpu'
import {keepsake} from '../scene/keepsakes'
import type {Reel} from './reel'
import type {Frame} from '../secret/ritual'
import type {Visit} from '../visit'
import type {particles} from '../scene/particles'

export type Studio={
  root:T.Group,level:number,renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,
  reel:Reel,shot:(eye:T.Vector3,aim:T.Vector3,fov?:number)=>void
}
export type Factory=(s:Studio)=>{pose:(t:number,exit:number)=>void,render?:()=>boolean,dispose?:()=>void}
export function ease(t:number,a:number,b:number){
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return u*u*(3-2*u)
}
export function release(root:T.Object3D){
  const materials=new Set<T.Material>(),geos=new Set<T.BufferGeometry>()
  root.traverse(o=>{
    if(o instanceof T.Mesh||o instanceof T.Sprite||o instanceof T.Points||o instanceof T.Line){
      if(!(o instanceof T.Sprite))geos.add(o.geometry)
      for(const m of [o.material].flat())materials.add(m)
    }
    if(o instanceof T.InstancedMesh||o instanceof T.Light)o.dispose()
  })
  for(const g of geos)g.dispose()
  for(const m of materials){
    for(const map of Object.values(m))if(map instanceof T.Texture&&!map.isRenderTargetTexture)map.dispose()
    m.dispose()
  }
  root.removeFromParent()
}
const V=T.Vector3
export function stage(scene:T.Scene,camera:T.PerspectiveCamera,renderer:T.WebGPURenderer,level:number,fx:ReturnType<typeof particles>){
  let current:Reel|undefined,act:ReturnType<Factory>|undefined,selected:T.Object3D|undefined
  const root=new T.ClippingGroup(),cut=new T.Plane(new V(0,-1,0))
  root.clippingPlanes=[cut]
  const eye=new V(),aim=new V(),start=new V(),q=new T.Quaternion(),ray=new T.Raycaster()
  let relic:T.Group|undefined
  let lens=36
  function shot(position:T.Vector3,target:T.Vector3,fov=36){
    eye.copy(position);aim.copy(target);lens=fov
  }
  function stop(){
    if(!current)return
    if(selected)selected.visible=true
    act?.dispose?.()
    release(root);root.clear();delete root.userData.carrier
    fx.target()
    current=act=selected=relic=undefined
  }
  function draw(visit:Visit,secret:Frame|undefined,model?:T.Object3D){
    const show=secret?secret.show:visit.greeting?undefined:visit.show
    if(current!==show)stop()
    if(!show?.make||!model)return
    const u=secret?secret.film/secret.visual.duration*28:28
    if(!act){
      current=show;selected=model
      root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.setScalar(1)
      scene.add(root)
      act=show.make({root,level,renderer,camera,reel:show,shot})
      act.pose(0,0)
      if(secret){root.visible=true;fx.target(root)}
      else if(visit.gift){
        relic=keepsake(visit.gift)
        const carrier=root.userData.carrier as T.Group|undefined
        ;(carrier??root).add(relic)
        relic.position.set(0,carrier?-.18:1,carrier?.35:1)
      }
    }
    root.visible=u>19.8
    if(!root.visible)return
    model.visible=false
    const t=show.clock,x=show.exit,enter=ease(t,0,2.4),out=ease(x,.55,1),blend=enter*(1-out)
    root.position.copy(model.position)
    root.quaternion.copy(model.quaternion)
    root.scale.copy(model.scale)
    root.enabled=u<23.4
    cut.constant=model.position.y+ease(u,19.8,23.4)*1.95*model.scale.y
    if(secret){
      secret.hit=(a,b)=>{
        ray.setFromCamera(new T.Vector2(a/innerWidth*2-1,1-b/innerHeight*2),camera)
        return ray.intersectObject(root,true).length>0
      }
    }
    root.position.lerp(new V(0,2.05,6.6),blend)
    root.quaternion.slerp(new T.Quaternion(),blend)
    root.scale.lerp(new V(1,1,1),blend)
    act.pose(t,x)
    if(relic){
      const formation=ease(t,22,24)*(1-ease(x,0,.24))
      relic.visible=formation>0
      relic.scale.setScalar(Math.max(.001,formation*(1+visit.pulse*.33)))
      relic.rotation.y=visit.spin+visit.elapsed*.32
    }
    if(blend){
      const f=camera.fov
      start.copy(camera.position);q.copy(camera.quaternion)
      camera.position.copy(eye).add(root.position)
      camera.lookAt(aim.add(root.position))
      camera.position.lerp(start,1-blend);camera.quaternion.slerp(q,1-blend)
      camera.fov=f+(lens-f)*blend
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
    }
    return {direct:!!act.render?.(),focus:camera.position.distanceTo(aim)}
  }
  return {draw,stop}
}
