import * as T from 'three/webgpu'
import {uniform,uv,positionLocal,instanceIndex,sin,vec3,float} from 'three/tsl'
import {production,wire} from './cinema'
import {box,light,mesh,put,V,pi,ring} from './craft'
import {ease} from './stage'
import {lane} from './motion'
import {random} from '../scene/common'

export const prepare=production('lantern',({root,level,film,carrier,foil,paper,seal,reel})=>{
  if(film.id!=='thousand-lights')throw Error('Lantern release')
  const p=film.params,rand=random(1225)
  const lamp=put(carrier,new T.Group())
  const membrane=paper.clone()
  membrane.emissiveMap=paper.map
  const timber=foil.clone()
  timber.color.setHex(0x622b12);timber.emissive.setHex(0x38120a)
  const sides=Array.from({length:4},(_,j)=>{
    const panel=put(lamp,new T.Group())
    panel.rotation.y=j*pi/2
    const hinge=put(panel,new T.Group(),0,-.5,.51)
    box(hinge,membrane,1,.99,.019,0,.5,0,.008)
    for(const x of [-.47,.47])box(hinge,timber,.054,1.02,.054,x,.5,0)
    for(const y of [.062,.936])box(hinge,foil,.95,.021,.022,0,y,.009)
    for(let i=0;i<5;i++)box(hinge,foil,.006,.855,.012,(i-2)*.15,.5,.008)
    for(const sign of [-1,1]){
      for(const y of [.12,.88]){
        const corner=ring(hinge,timber,.075,.009,.018)
        corner.position.set(.366*sign,y,.018)
        corner.scale.y=.74
      }
      box(hinge,timber,.014,.84,.014,.406*sign,.5,.015)
    }
    ring(hinge,foil,.246,.01,.018).position.y=.5
    return hinge
  })
  const lid=put(lamp,new T.Group())
  for(const [w,y,m] of [[1.14,0,timber],[1.08,.056,foil],[.88,.113,timber]] as const)box(lid,m,w,.067,w,0,y,0)
  box(lamp,timber,1.12,.09,1.12,0,-.52,0)
  wire(lid,[new V(-.3,.14,0),new V(-.25,.44,0),new V(0,.56,0),new V(.25,.44,0),new V(.3,.14,0)],.017,foil)
  mesh(lamp,new T.SphereGeometry(.22,24,16),new T.MeshBasicMaterial({color:new T.Color(3,1,.18)}))
  const source=light(root,0xff9638,0,0,1.2,10)
  const time=uniform(0),reveal=uniform(0),end=uniform(0)
  const lanes=level<2?14:30,rows=Math.round((level<2?18:53)*(.38+p.density*.5))
  const shapes=[new T.CylinderGeometry(.33,.31,.76,8),new T.SphereGeometry(.4,12,8),new T.CylinderGeometry(.26,.32,.82,6)]
  const stamp=new T.Object3D(),color=new T.Color()
  const fleets=shapes.map((geo,k)=>{
    const mat=new T.MeshBasicNodeMaterial()
    const phase=float(instanceIndex).mul(1.727).add(time)
    const height=sin(phase.mul(.86)).mul(.14*p.sway)
    const flight=vec3(sin(phase).mul(.19*p.sway),height.add(end.mul(8)),time.mul(.13))
    mat.positionNode=positionLocal.mul(reveal).add(flight)
    const light=uv().y.sub(.5).abs().smoothstep(.27,.49).mul(-.92).add(1)
      .mul(sin(uv().x.mul(50.265)).mul(.12).add(.88))
    mat.colorNode=vec3(1,.4+p.amber*.23,.13).mul(light).mul(sin(phase).mul(.25).add(2.42))
    const count=Math.floor(lanes*rows/3)
    const fleet=put(root,new T.InstancedMesh(geo,mat,count))
    fleet.frustumCulled=false
    for(let i=0;i<count;i++){
      const index=i*3+k,fraction=(Math.floor(index/lanes)+rand(.12,.75))/rows
      const {x,z}=lane(index,lanes,fraction,p.route==='bay'?2:1.04)
      const flying=rand()>.51
      stamp.position.set(x+Math.sign(x)*1.45,flying?rand(1.62,13.4):rand(.32,.54),z)
      stamp.rotation.set(rand(-.12,.12),rand(-pi,pi),rand(-.16,.16))
      stamp.scale.setScalar(rand(.29,.64))
      stamp.updateMatrix()
      fleet.setMatrixAt(i,stamp.matrix)
      fleet.setColorAt(i,color.setRGB(rand(.8,1.6),rand(.44,1),rand(.38,.93)))
    }
    return fleet
  })
  return {pose(t,exit){
    const glow=ease(t,1,6),unfold=ease(reel.opening,.08,2)
    const travel=ease(t,5,21),settle=ease(t,28,44)
    carrier.visible=true;carrier.scale.setScalar((1-.24*travel+.16*settle)*(1-.99*ease(exit,.3,.96)))
    carrier.position.set(1.6*Math.sin(travel*pi)+reel.guide*.55*(1-settle),
      1.24+.44*glow+.23*Math.sin(travel*2*pi)+.08*Math.sin(t)*p.sway-.61*unfold,10+12*travel+4*settle)
    carrier.rotation.y=.72*Math.sin(travel*pi)+.1*Math.sin(t*.62)*(1-settle)
    carrier.rotation.z=.062*Math.sin(t*1.17)*p.sway*(1-settle)
    sides.forEach((hinge,i)=>{
      hinge.scale.y=.74+.26*glow
      hinge.rotation.x=.17*Math.sin(pi*glow)+(i===0?1.62:.42)*unfold
    })
    lid.position.y=.274+.25*glow+.29*Math.sin(pi*glow)+unfold*.36
    lid.position.z=-.49*unfold;lid.rotation.x=-1.14*unfold
    seal.position.y=-.12*(1-glow)-.48*unfold
    membrane.emissive.setRGB(1,.33+p.amber*.16,.096).multiplyScalar((.7+.05*Math.sin(t*3))*glow)
    source.position.copy(carrier.position);source.intensity=5*glow
    time.value=t;end.value=exit
    reveal.value=ease(t,6,16)*(1-ease(exit,.36,1))
    for(const fleet of fleets)fleet.visible=reveal.value>0
  }}
})
