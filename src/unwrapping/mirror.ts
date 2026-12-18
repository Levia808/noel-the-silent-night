import * as T from 'three/webgpu'
import {screenUV,texture,vec2,normalWorld,uniform,sin,uv} from 'three/tsl'
import {production} from './cinema'
import {cells,type XY} from './geometry'
import {through} from './motion'
import {mesh,put,V,pi,ring,stars} from './craft'
import {random} from '../scene/common'
import {ease} from './stage'

// The reflected landscape belongs to the world, never to a particular letter or reel.
const landscapes=new WeakMap<T.Scene,ReturnType<typeof landscape>>()
function landscape(scene:T.Scene,level:number){
  const rand=random(5721)
  const other=new T.Scene(),lens=new T.PerspectiveCamera()
  other.environment=scene.environment;other.environmentIntensity=.42
  // Clones share read-only world resources. The lake and its reflection pass stay in world A.
  const tree=scene.getObjectByName('Bark')!.parent!
  const range=scene.getObjectByName('Copernicus Mont Blanc alpine ranges')!
  const twin=tree.clone(),mountains=range.clone()
  other.add(twin,mountains,new T.HemisphereLight(0xddedff,0x423578,2.4))
  const sun=put(other,new T.DirectionalLight(0xb7e6ff,2),-12,8,7)
  const sky=put(other,new T.Group())
  stars(sky,Array.from({length:level>1?1600:420},()=>new V(rand(-40,40),rand(0,37),rand(-38,-6))),[.85,1.32,2],.2)
  const star=stars(sky,[new V(0,13.1,0)],[5,3.8,1.6],3)
  const target=new T.RenderTarget(512,512,{type:level>1?T.HalfFloatType:T.UnsignedByteType})
  // Keep the original deterministic fracture sequence after sampling the sky.
  const layout=Array.from({length:75*1.6*4},()=>rand())
  return {other,lens,twin,mountains,star,target,layout,dispose(){
    landscapes.delete(scene)
    other.clear();sun.dispose();target.dispose()
    sky.children.forEach(o=>{if(o instanceof T.Sprite)o.material.dispose()})
    twin.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose()})
  }}
}

export const prepare=production('mirror',({root,scene,camera,renderer,level,film,carrier,foil,reel,retained})=>{
  if(film.id!=='the-other-side')throw Error('Mirror release')
  const p=film.params
  let view=landscapes.get(scene)
  if(!view){
    view=landscape(scene,level)
    landscapes.set(scene,view)
    retained.add(view)
  }
  const {other,lens,twin,mountains,star,target,layout}=view
  let sample=0
  const rand=(a:number,b:number)=>a+(b-a)*layout[sample++]
  other.background=new T.Color(p.sky==='polar'?0x294e6a:0x10143a)
  other.fog=new T.FogExp2(p.sky==='polar'?0x5886b6:0x414681,.009)
  const portal=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false})
  const wave=uniform(0),time=uniform(0),crossing=uniform(0)
  const reverse=vec2(screenUV.x,screenUV.y.oneMinus().add(sin(screenUV.x.mul(41).add(time)).mul(wave)))
  portal.colorNode=texture(target.texture,reverse).rgb
  portal.opacityNode=uv().y.smoothstep(0,.17).mul(uv().y.oneMinus().smoothstep(0,.12)).mul(crossing)
  const gate=mesh(root,new T.PlaneGeometry(1,1),portal)
  const silver=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  silver.colorNode=texture(target.texture,reverse.add(normalWorld.xy.mul(.14)).clamp(.001,.999)).rgb.mul(1.48).add(.021)
  const edge=new T.MeshBasicMaterial({color:0xb8e6ff})
  const count=Math.floor((level<2?32:75)*(.6+p.density))
  const seeds:XY[]=Array.from({length:count},()=>[rand(-1,1),rand(-1,1)])
  const shards=cells(seeds).map((poly,i)=>{
    const [x,y]=seeds[i]
    const path=new T.Shape(poly.map(([a,b])=>new T.Vector2((a-x)*9,(b-y)*6)))
    const geo=new T.ExtrudeGeometry(path,{depth:.045,bevelSize:.008,bevelThickness:.008,bevelSegments:1})
    const part=mesh(root,geo,silver)
    const rim=put(part,new T.LineSegments(new T.EdgesGeometry(geo,38),edge))
    const distance=Math.hypot(x,y)
    return {part,rim,x,y,delay:distance*(3.9-1.6*p.fracture),turn:rand(-1,1),z:rand(-3.3,2.2)}
  })
  for(const s of [-1,1])ring(carrier,foil,.61,.009,-.15).scale.x=s*1.58
  const shift=through(new T.Matrix4(),new T.Matrix4().makeRotationY(pi))
  const dim=new T.Vector2()
  return {pose(t,exit){
    const enter=ease(t,6,13),swap=ease(t,13,16),crack=ease(t,24,31),join=ease(t,37,44)
    const blend=enter*(1-join)*(1-exit)
    gate.visible=blend>0&&crack<1
    const immersion=ease(t,9.5,12.4)
    gate.position.set(0,-.116-immersion*.35+swap*3.1,10)
    gate.rotation.x=-pi/2*(1-ease(t,10,13))
    gate.scale.set(65,60-24*swap,1)
    crossing.value=blend*(1-crack)*(.72+.28*immersion)*(1-.55*swap)
    wave.value=.009*enter*(1-swap);time.value=t*2
    twin.position.x=-6.7*swap*(1-crack)*(camera.aspect<.8?.52:1)
    mountains.rotation.y=.27*enter
    star.glow.position.z=twin.position.z
    twin.rotation.y=t*.087
    star.glow.position.x=twin.position.x+Math.sin(t*.38)*.65+reel.guide
    for(const {part,rim,x,y,turn,z,delay} of shards){
      const start=ease(t,24+delay,27+delay),split=ease(t,30+delay*.35,36)*(1-join)
      const scale=start*(1-.926*join)*(1-exit)
      part.visible=scale>.001&&join<1
      part.scale.setScalar(scale*(1-.27*split))
      part.position.set(x*(9+split*2.7-join*8.33),6+y*6+split*turn*2.4-join*(4.35+y*5.56),9+z*split)
      part.rotation.set(turn*split*p.tilt,split*(.32+turn),split*turn*.55)
      rim.visible=split>.1
    }
    const roll=Math.sin(pi*ease(t,10,16))*p.tilt
    shift.makeRotationZ(roll).multiply(through(new T.Matrix4(),new T.Matrix4().makeRotationY(pi)))
  },render(){
    if(!gate.visible&&!shards.some(s=>s.part.visible))return false
    const scale=level<2?.36:.68
    renderer.getDrawingBufferSize(dim)
    target.setSize(Math.round(dim.x*scale),Math.round(dim.y*scale))
    lens.copy(camera)
    lens.applyMatrix4(shift)
    lens.position.y=Math.max(lens.position.y,1)
    if(reel.clock>12){
      const cross=ease(reel.clock,12,17)
      lens.position.z+=cross*9
      const upright=lens.quaternion.clone()
      lens.lookAt(0,6,0)
      lens.quaternion.slerp(upright,1-cross)
    }
    const old=renderer.getRenderTarget()
    try{renderer.setRenderTarget(target);renderer.render(other,lens)}
    finally{renderer.setRenderTarget(old)}
    return false
  }}
})
