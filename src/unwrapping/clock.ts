import * as T from 'three/webgpu'
import {box,light,marks,mesh,metal,paint,pi,put,ring,sphere,studio,tau,V} from './craft'
import {pitch,teeth,train} from './geometry'
import {ease,type Factory} from './stage'

function wheel(n:number){
  const shape=new T.Shape(),r=pitch*n
  for(let i=0;i<n;i++)for(const [f,h] of [[-.5,-1.2],[-.32,-1.2],[-.16,1],[.16,1],[.32,-1.2]]){
    const a=(i+f)*tau/n,l=r+2*pitch*h
    if(i===0&&f===-.5)shape.moveTo(l*Math.cos(a),l*Math.sin(a))
    else shape.lineTo(l*Math.cos(a),l*Math.sin(a))
  }
  shape.closePath()
  for(let i=0;i<6;i++){
    const hole=new T.Path(),a=i*pi/3
    hole.absarc(0,0,r*.69,a+.1,a+.94,false)
    hole.absarc(0,0,r*.28,a+.84,a+.2,true)
    hole.closePath();shape.holes.push(hole)
  }
  return new T.ExtrudeGeometry(shape,{depth:.04,bevelSegments:2,bevelSize:.003,bevelThickness:.004,curveSegments:6})
}
export const create:Factory=({root,reel,camera,shot})=>{
  const c=reel.config
  if(c.id!=='celestial-clock')throw Error('Clock edition')
  const p=c.params,gold=metal(p.metalTheme==='brass'?0xf2bc68:0xc2d6e5),rim=metal(0xffe6ad,.29)
  const enamel=new T.MeshPhysicalMaterial({color:0x102744,roughness:.28,metalness:.27,clearcoat:1})
  const base=put(root,new T.Group(),0,.72)
  studio(root)
  const glow=light(root,0xffbb60,1,0,1.2,1.6)
  const panels=Array.from({length:4},(_,i)=>{
    const panel=put(base,new T.Group())
    box(panel,enamel,1.41,1.4,.13)
    for(const y of [-.61,.61])box(panel,gold,1.4,.025,.146,0,y)
    for(const x of [-.59,.59])sphere(panel,rim,.033,x,0,.065)
    ring(panel,gold,.16,.012,.07)
    marks(panel,gold,.12,24,.07).scale.setScalar(.85)
    panel.rotation.x=i*pi/2
    return panel
  })
  const hinges=[-1,1].map(side=>box(base,gold,.08,1.44,1.44,side*.73))
  const dial=put(base,new T.Group())
  const face=paint(1024,1024,ctx=>{
    ctx.fillStyle='#06132b';ctx.fillRect(0,0,1024,1024)
    ctx.translate(512,512);ctx.textAlign='center';ctx.fillStyle='#efd5a1';ctx.font='38px Georgia'
    for(const n of ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']){
      ctx.fillText(n,0,-432);ctx.rotate(pi/6)
    }
    ctx.lineWidth=.85;ctx.strokeStyle='#bba278'
    for(let i=0;i<180;i++){ctx.beginPath();ctx.ellipse(0,0,408,259,i*.035,0,tau);ctx.stroke()}
  })
  mesh(dial,new T.CircleGeometry(1.19,128),new T.MeshStandardMaterial({map:face,metalness:.35,roughness:.36}),0,0,-.17)
  marks(dial,rim,1.14,120,-.15)
  for(const r of [.88,.95,1.19])ring(dial,gold,r,.016,-.14)
  const gears=teeth.map((n,i)=>{
    const g=put(dial,new T.Group(),[-1.02,-.24,.3,.96][i],0,-.09)
    mesh(g,wheel(n),i%2?rim:gold)
    ring(g,rim,n*pitch*.76,.008,.045)
    sphere(g,enamel,.059,0,0,.037)
    return g
  })
  const orbits=Array.from({length:3},(_,i)=>{
    const group=put(base,new T.Group()),radius=1.34+.16*i
    ring(group,i===1?rim:gold,radius,.024)
    marks(group,gold,radius-.05,96,.005)
    const planet=sphere(group,[gold,enamel,rim][i],.091+.031*i,radius)
    ring(planet,rim,.17,.009).rotation.x=.94
    return group
  })
  const iris=put(dial,new T.Group(),0,0,.135)
  ring(iris,rim,.87,.035,.15)
  const blades=Array.from({length:12},(_,i)=>{
    const a=tau*i/12,g=put(iris,new T.Group(),Math.cos(a)*.84,Math.sin(a)*.84,i*.009)
    const sh=new T.Shape()
    sh.moveTo(0,0);sh.quadraticCurveTo(-.47,.38,-.88,.04);sh.quadraticCurveTo(-.51,-.47,.08,-.41);sh.lineTo(0,0)
    mesh(g,new T.ExtrudeGeometry(sh,{depth:.004,bevelSize:.003,bevelThickness:.003,bevelSegments:1}),i%2?gold:rim)
    sphere(g,enamel,.035)
    return g
  })
  return {pose(time,exit){
    const t=time*(1-ease(exit,.04,.94))
    const port=camera.aspect<.82,k=ease(t,3,7),spread=ease(t,6,11),stop=ease(t,17,20),open=ease(t,20,23.8)
    const drive=tau*(2+p.drivePace*3)*ease(t,10,20)
    panels.forEach((m,i)=>{
      const a=i*pi/2+(p.mechanismPreset==='spiral'?k*pi*.5:0),r=.7+k*(.96+p.deploymentAmplitude*.36)
      m.position.set(0,-Math.sin(a)*r,Math.cos(a)*r*(1-k)-k*.52)
      m.position.x=Math.cos(a)*r*k
      m.rotation.set(i*pi*.5*(1-k),0,a*k+pi*.5*k)
    })
    hinges.forEach((h,i)=>{h.position.x=(i?1:-1)*(.73+k*1.14);h.rotation.z=k*.6;h.scale.z=1-.91*k})
    dial.scale.setScalar(.49+spread*.51)
    dial.position.z=-.03+spread*.38
    const ratios=train(drive)
    gears.forEach((g,i)=>g.rotation.z=ratios[i])
    orbits.forEach((o,i)=>{
      const unfold=ease(t,6+i,10+i)
      o.scale.setScalar(.35+unfold*.65)
      o.rotation.set((i-1)*unfold*1.08*(1-stop),Math.sin(i+drive*.31)*unfold*(1-stop),
        (i-1)*tau/3+drive*(i%2?-.4:.62)*(1-stop)+reel.guide*(1-stop))
    })
    iris.position.y=-.83*(1-ease(t,15.2,18))
    iris.visible=t>15
    iris.scale.setScalar(Math.max(.001,ease(t,15,18)))
    blades.forEach((m,i)=>m.rotation.z=i*pi/6+open*1.24)
    glow.intensity=.6+p.highlightStrength*(2+5*open)
    const track=ease(t,3.8,9),macro=ease(t,10,13)*(1-ease(t,15,18))
    shot(new V((.9+Math.sin(t*.45)*1.1)*(1-stop),1.32+Math.sin(t*.55)*.76*(1-stop),
      (3.3+3.1*track-macro*3.1)*(port?1.52:1)),new V(-macro*.32,.72+open*.06,.24),port?43:36)
  }}
}
