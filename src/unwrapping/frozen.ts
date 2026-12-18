import * as T from 'three/webgpu'
import {random} from '../scene/common'
import {cells,type XY} from './geometry'
import {box,light,mesh,metal,pi,put,ring,stars,studio,V} from './craft'
import {ease,type Factory} from './stage'

export const create:Factory=({root,camera,renderer,shot,reel,level})=>{
  const c=reel.config
  if(c.id!=='frozen-memory')throw Error('Ice edition')
  const p=c.params,rand=random(932),glacier=p.crystalPreset==='glacier'
  const high=level>=2&&'isWebGPUBackend' in renderer.backend
  const glass=new T.MeshPhysicalMaterial({
    color:glacier?0x9de2ff:0xede4ff,roughness:.16,metalness:.04,clearcoat:.71,
    ior:1.31,transmission:high?.32+.47*p.refractionStrength:0,thickness:.25,
    attenuationDistance:1.5,attenuationColor:0x76cffb,transparent:!high,opacity:high?1:.8-.27*p.refractionStrength
  })
  studio(root)
  const frame=put(root,new T.Group(),0,.72),core=light(root,0xffac55,0,0,.72,.47)
  const frost=metal(0xbdedff,.25)
  const radiance=new T.MeshBasicMaterial({color:new T.Color(3,1.43,.34)})
  const center=put(frame,new T.Group())
  for(const s of [-1,1]){
    box(frame,glass,.064,1.23,.12,s*.51);box(frame,glass,1.05,.08,.12,0,s*.61)
    box(frame,frost,.009,1.23,.02,s*.48,0,.07)
  }
  for(const r of [.22,.39])ring(center,radiance,r,.007)
  const bubbles:T.Vector3[]=[],flakes:T.Vector3[]=[]
  const shards=Array.from({length:6},(_,face)=>{
    const surface=put(root,new T.Group(),0,.72)
    if(face<4)surface.rotation.y=face*pi/2
    else surface.rotation.x=face===4?-pi/2:pi/2
    const seeds:XY[]=Array.from({length:(level<2?7:13)+(glacier?2:0)},()=>[rand(-1,1),rand(-1,1)])
    return cells(seeds).map((poly,i)=>{
      const [x,y]=seeds[i],offset=rand(-.018,.018)
      const contour=poly.map(([a,b])=>new T.Vector2((a-x)*.654,(b-y)*.654))
      const piece=put(surface,new T.Group(),x*.66,y*.66,.552)
      const geo=new T.ExtrudeGeometry(new T.Shape(contour),{depth:.115+offset,bevelSegments:2,bevelThickness:.017,bevelSize:.005})
      const shard=mesh(piece,geo,glass)
      const edges=contour.concat(contour[0]).map(v=>new V(v.x,v.y,.136+offset))
      const crack=put(piece,new T.Line(new T.BufferGeometry().setFromPoints(edges),new T.LineBasicMaterial({color:0xb8edff})))
      const branches=new T.Group();piece.add(branches)
      const origin=edges[0]
      const tip=new V(origin.x*.15,origin.y*.27,.138+offset)
      const middle=origin.clone().lerp(tip,.45);middle.x+=.04
      put(branches,new T.Line(new T.BufferGeometry().setFromPoints([origin,middle,tip]),crack.material))
      const k=new V(x,y,0).length(),start=7.6+k*2.7+rand(0,1.1)
      const path=new V(1.48*x,1.21*y+rand(-.3,.51),.52+rand(0,.64))
      const lift=rand(.64,1.57),turn=rand(-1.6,1.6)
      const local=surface.quaternion
      for(let j=0;j<7;j++){
        const point=new V(x*.66+rand(-.05,.05),y*.66+rand(-.05,.05),rand(.58,.65))
        bubbles.push(point.applyQuaternion(local).add(surface.position))
        flakes.push(new V(rand(-.55,.55),rand(-.7,.58),rand(-.56,.52)))
      }
      return {piece,shard,crack,branches,start,path,lift,turn,origin:piece.position.clone(),cold:rand(3.2,6.6)}
    })
  }).flat()
  const specks=stars(root,bubbles,[.42,.94,1.2],.062)
  const snow=stars(root,flakes,[1.34,1.74,2.1],.13)
  return {pose(time,exit){
    const t=time*(1-ease(exit,.05,.97)),port=camera.aspect<.82
    const warmth=ease(t,6,12),spread=ease(t,12,17),open=ease(t,16,21),melt=ease(t,20.5,25)
    glass.roughness=.08+.27*p.crystalCoverage*(1-warmth)+melt*.13
    core.intensity=(1+6*p.warmLight)*warmth*(1-open*.87)
    frame.scale.setScalar(1+open*.83);frame.position.y=.72+.3*open
    center.scale.setScalar(1-open);center.rotation.z=warmth*1.6
    specks.glow.visible=spread<.1
    snow.glow.visible=melt>0&&melt<1
    shards.forEach(({piece,crack,branches,start,path,lift,turn,origin,cold},i)=>{
      const edge=ease(t,cold,cold+1.6),heat=ease(t,start,start+1.38)
      const pull=ease(t,start+4.4,start+7.5),loss=ease(t,20+lift,23.3+lift)
      piece.position.copy(origin).addScaledVector(path,pull)
      piece.rotation.set(turn*pull*.57,turn*pull,.29*Math.sin(t+turn)*pull)
      piece.position.y+=pull*.16*Math.sin(t+turn)
      piece.scale.setScalar(1-loss);piece.visible=loss<1
      crack.geometry.setDrawRange(0,Math.ceil(edge*crack.geometry.attributes.position.count))
      crack.material.color.setHex(0x9bcdfb).lerp(radiance.color,heat)
      branches.visible=heat>0;branches.scale.setScalar(heat)
      if(snow.glow.visible){
        point.copy(piece.position).applyQuaternion(piece.parent!.quaternion).add(piece.parent!.position)
        for(let j=0;j<7;j++){
          const idx=i*7+j,flake=flakes[idx]
          snow.pos.setXYZ(idx,point.x+flake.x*loss*3,point.y+flake.y*loss+(p.meltStyle==='snow'?-2:2)*loss,point.z+flake.z*loss)
        }
      }
    })
    snow.pos.needsUpdate=true
    const macro=ease(t,2,5)*(1-ease(t,8,12))
    shot(new V((1-open)*(.95+1.13*Math.sin(t*.56)),1.02+(1-open)*(.76+.4*Math.cos(t*.8)),
      (3.44-1.42*macro+spread*3.1-open*1.8)*(port?1.54:1)),new V(0,.72+.3*open,.49*macro),port?42:36)
  }}
}
const point=new V()
