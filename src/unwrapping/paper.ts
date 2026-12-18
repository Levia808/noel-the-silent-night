import * as T from 'three/webgpu'
import {random} from '../scene/common'
import {crane} from './geometry'
import {box,mesh,metal,paint,pi,put,stars,studio,V} from './craft'
import {ease,type Factory} from './stage'

export const create:Factory=({root,camera,shot,reel,level})=>{
  const c=reel.config
  if(c.id!=='paper-messenger')throw Error('Paper edition')
  const p=c.params,rand=random(800),base=put(root,new T.Group())
  studio(root)
  box(base,metal(0x224569,.46),1.16,.63,1.9,0,.33)
  const gold=metal()
  for(const z of [-.84,.84])box(base,gold,1.18,.67,.05,0,.34,z)
  const paper=paint(1024,1024,ctx=>{
    ctx.fillStyle=p.paperTheme==='ivory'?'#ffefd2':'#ebb7a4';ctx.fillRect(0,0,1024,1024)
    for(let i=0;i<47000;i++){
      ctx.fillStyle=i%2?'#72402018':'#ffffff53'
      ctx.fillRect(rand(0,1024),rand(0,1024),rand(1,12),.86)
    }
    ctx.lineWidth=3;ctx.strokeStyle='#b17b33'
    for(const a of [12,26,58])ctx.strokeRect(a,a,1024-2*a,1024-2*a)
    ctx.translate(512,512)
    for(let i=0;i<8;i++){
      ctx.rotate(pi/4)
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(710,0);ctx.stroke()
      ctx.beginPath();ctx.ellipse(190,0,178,42,0,0,pi*2);ctx.stroke()
      ctx.beginPath();ctx.arc(420,0,8,0,pi*2);ctx.fillStyle='#be873a';ctx.fill()
    }
  })
  const geometry=new T.BufferGeometry(),n=20,uvs:number[]=[],triangles:number[]=[]
  const points=new T.Float32BufferAttribute(new Float32Array(24*(n+1)*(n+2)/2),3)
  const flat=crane(0,0),indices:number[][]=[]
  for(let k=0;k<8;k++){
    const start=indices.length
    for(let j=0;j<=n;j++)for(let i=0;i<=j;i++){
      const index=start+j*(j+1)/2+i
      const a=i/n,b=(j-i)/n,v=flat[k].clone().multiplyScalar(a).addScaledVector(flat[(k+1)%8],b)
      indices.push([k,a,b])
      uvs.push(.5+(v.x+v.z)/Math.SQRT2*.5,.5+(v.z-v.x)/Math.SQRT2*.5)
      if(j<n){
        triangles.push(index,index+j+2,index+j+1)
        if(i<j)triangles.push(index,index+1,index+j+2)
      }
    }
  }
  geometry.setAttribute('position',points);geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(triangles)
  const bird=mesh(root,geometry,new T.MeshStandardMaterial({map:paper,bumpMap:paper,bumpScale:.0018,roughness:.72,side:T.DoubleSide}))
  bird.name='One sheet · eight sectors';bird.frustumCulled=false
  const path=new T.CatmullRomCurve3([new V(0,1.46,0),new V(-3,2.4,1),new V(-5,-.88,5),
    new V(0,-1.03,8),new V(5,1.3,4),new V(4,p.routePreset==='tree'?4:2,-2.7),new V(0,1.46,0)])
  const trail=stars(root,Array.from({length:400+level*240},()=>new V()),[1.32,.68,.21],.079)
  const noise=Array.from({length:trail.pos.count},()=>new V(rand(-.43,.43),rand(-.32,.32),rand(-.36,.36)))
  const samples=path.getSpacedPoints(480)
  const point=new V()
  return {pose(time,exit){
    const t=time*(1-ease(exit,.12,1)),port=camera.aspect<.82
    const peel=ease(t,0,2.76),read=ease(t,20,24)
    const fold=ease(t,3,p.foldPreset==='swift'?6:7)*(1-read)
    const flight=ease(t,9,19.5),air=Math.sin(pi*flight)
    const flap=(.11+p.wingMotion*.31)*Math.sin((t-7)*4.6)*ease(t,7,9)*(1-ease(t,18,20))
    const outline=crane(fold,flap),theta=(1-peel)*pi/2
    const hinge=outline[2].clone().lerp(outline[1],.3)
    const axis=new V(1,0,0)
    indices.forEach(([k,a,b],i)=>{
      point.copy(outline[k]).multiplyScalar(a).addScaledVector(outline[(k+1)%8],b)
      if((k===1&&b>=.7)||(k===2&&a>=.7))
        point.sub(hinge).applyAxisAngle(axis,1.56*ease(t,5.8,7)*(1-read)).add(hinge)
      const u=(point.x+point.z)/Math.SQRT2,edge=Math.max(0,Math.abs(u)-.6)
      const shift=Math.sign(u)*edge*(Math.cos(theta)-1)/Math.SQRT2
      point.x+=shift;point.z+=shift;point.y-=edge*Math.sin(theta)
      points.setXYZ(i,point.x,point.y,point.z)
    })
    points.needsUpdate=true;geometry.computeVertexNormals()
    const pos=path.getPointAt(flight),forward=path.getTangentAt(flight)
    pos.y+=.61*air*p.flightAmplitude+.12*peel*Math.sin(t*2)*(1-read)
    pos.x+=reel.guide*air
    bird.position.copy(pos);bird.position.y-=.769*(1-peel)+read*.38
    bird.rotation.order='YXZ'
    const yaw=Math.atan2(forward.x,forward.z)
    const heading=yaw+(flight>.46&&yaw<0?pi*2:0)
    bird.rotation.set(-Math.asin(forward.y)*air+read*pi/2,
      pi/4*(1-peel)+.94*peel+ease(t,8,10)*(1-ease(t,17.4,19.5))*(heading-.94)-read*(.94-pi/4),
      air*(.2+.22*p.flexibility)*Math.sin(flight*4*pi))
    base.position.y=-ease(t,3,7)*3.2
    trail.glow.visible=air>.001
    if(trail.glow.visible){
      noise.forEach((v,i)=>{
        const k=i/noise.length
        point.copy(samples[Math.floor(Math.max(0,flight-k*.14)*480)]).addScaledVector(v,k)
        point.y+=.61*air*p.flightAmplitude
        trail.pos.setXYZ(i,point.x+reel.guide*air,point.y,point.z)
      })
      trail.pos.needsUpdate=true
    }
    const distance=(port?6.55:4.08)*(1+.22*air)
    const eye=new V(Math.sin(t*.43)*1.57*(1-read),(.52+1.32*Math.sin(pi*peel))*(1-read)-1.12*air,distance)
    eye.lerp(new V(-forward.x*distance,.64,-forward.z*distance),.46*air)
    eye.y=Math.max(-pos.y-1.6,eye.y)
    shot(eye.add(pos),bird.position.clone().add(new V(0,.42*fold,0)),(port?42:36)+air*12)
  }}
}
