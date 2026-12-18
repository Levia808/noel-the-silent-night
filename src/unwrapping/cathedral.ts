import * as T from 'three/webgpu'
import {production,wire} from './cinema'
import {light,mesh,put,V,ring,tau} from './craft'
import {bays} from './motion'
import {ease} from './stage'
import {random} from '../scene/common'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const prepare=production('cathedral',({root,level,film,carrier,foil,reel})=>{
  if(film.id!=='winter-cathedral')throw Error('Cathedral release')
  const p=film.params,rand=random(1701)
  const ice=new T.MeshPhysicalMaterial({color:p.ice==='glacial'?0x71b8ed:0xc2cbff,roughness:.22,
    metalness:.24,clearcoat:1,ior:1.31,emissive:0x102749})
  const glass=ice.clone()
  glass.transmission=level>1?.54:0
  glass.thickness=.62;glass.attenuationDistance=1.6;glass.attenuationColor.setHex(0x87ceff)
  const frost=ice.clone();frost.color.setHex(0xd3eeff);frost.roughness=.46
  const path=put(root,new T.Group())
  for(let i=0;i<11;i++){
    const x=(i-5)*.24
    wire(path,[new V(x,0,10),new V(x+rand(-.4,.4),0,15),new V(x+.3,0,21),new V(x*4.8,0,26)],.021,foil)
  }
  path.position.y=-.065
  const tower=14+3*p.spire
  const rows=bays(6).map(({start,crown,lock,z},i)=>{
    const base=put(root,new T.Group(),0,-.11,z)
    const ribs=put(root,new T.Group(),0,7,z)
    const warm=foil.clone()
    const filigree=put(root,new T.Group(),0,7,z)
    const clusters:T.BufferGeometry[]=[]
    for(const side of [-1,1]){
      const x=5*side
      for(const [w,h,y] of [[.98,.5,.25],[.8,.33,.66],[.61,6.12,3.8],[.91,.54,6.85]]){
        mesh(base,new T.CylinderGeometry(w*.86,w,h,8),ice,x,y)
      }
      for(let j=0;j<8;j++){
        const a=tau*j/8
        clusters.push(new T.CylinderGeometry(.086,.155,6.7,5).translate(x+Math.sin(a)*.56,3.5,Math.cos(a)*.56))
      }
      for(let j=0;j<(level<2?9:28);j++){
        const h=rand(1,4.7),d=rand(.095,.43)
        clusters.push(new T.ConeGeometry(d,h,6).rotateZ(rand(-.24,.24)).translate(x+rand(-.84,.84),h/2,rand(-.65,.65)))
      }
      for(const d of [0,.5,1.1]){
        const arch=[new V(x,0,0),new V(x*.91,2.38-d,.06),new V(x*.59,4.51-d,.08),new V(0,6.65-d,0)]
        wire(ribs,arch,d===0?.37:.16,d===0?ice:frost)
        wire(filigree,arch.map(v=>v.clone().add(new V(0,-.12,.21))),.052,warm)
      }
      if(i<5){
        wire(ribs,[new V(x,0,0),new V(x*.67,3.86,-1),new V(0,6.54,-1.8)],.2,ice)
        wire(ribs,[new V(x,0,0),new V(x,2,-1.8),new V(x,0,-3.6)],.28,frost)
      }
      const top=tower-7-(i%3)*1.7
      mesh(ribs,new T.ConeGeometry(.91,top,7),ice,x,top/2,0)
      mesh(ribs,new T.ConeGeometry(.33,top+1.23,6),frost,x,(top+1.23)/2,0)
      mesh(filigree,new T.CylinderGeometry(.048,.048,6.94,8),warm,x,-3.5,.65)
      mesh(filigree,new T.OctahedronGeometry(.38),warm,x,.24,.84)
    }
    mesh(base,mergeGeometries(clusters),frost)
    for(const g of clusters)g.dispose()
    return {start,crown,lock,base,ribs,filigree,warm}
  })
  const rose=put(root,new T.Group(),0,8.52,8.5)
  for(const r of [1,2.44,2.62])ring(rose,foil,r,.055)
  for(let j=0;j<12;j++){
    const petal=put(rose,new T.Group())
    petal.rotation.z=tau*j/12
    const gem=mesh(petal,new T.OctahedronGeometry(.46),glass,0,1.6)
    gem.scale.y=1.8
    const rim=ring(petal,foil,.495,.035)
    rim.scale.y=1.8;rim.position.y=1.57
  }
  const lamp=light(root,0xffac50,0,0,6,9.3)
  lamp.distance=23
  for(const side of [-1,1]){
    mesh(carrier,new T.OctahedronGeometry(.15),glass,side*.94,0,0).scale.y=4.8
    wire(carrier,[new V(.93*side,0,0),new V(.8*side,.52,0),new V(0,.82,0)],.017,foil)
  }
  return {pose(t,exit){
    const u=t*(1-ease(exit,.12,1))
    path.scale.z=.001+ease(u,4,11);path.position.z=10*(1-path.scale.z)
    path.visible=u>4
    rows.forEach(({start,crown,lock,base,ribs,filigree,warm},i)=>{
      const rise=ease(u,start,crown),vault=ease(u,crown,lock)
      base.visible=rise>0;base.scale.y=Math.max(.001,rise)
      ribs.visible=filigree.visible=vault>0
      filigree.scale.y=ribs.scale.y=Math.max(.001,vault)
      const at=35+(p.reverse?5-i:i)*1.16
      const on=ease(u,at,at+1.8)
      warm.emissive.setRGB(1,.49,.11).multiplyScalar(.08+on*p.warmth*(3.4+reel.guide*.55))
    })
    rose.scale.setScalar(Math.max(.001,ease(u,23,28)))
    rose.rotation.z=.19*ease(u,36,43)
    lamp.intensity=p.warmth*112*ease(u,39,44)
  }}
})
