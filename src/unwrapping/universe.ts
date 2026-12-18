import * as T from 'three/webgpu'
import {normalWorld,positionWorld,cameraPosition,vec3,screenUV,texture} from 'three/tsl'
import {random} from '../scene/common'
import {box,light,marks,mesh,metal,paint,pi,put,ring,sphere,stars,studio,tau,V} from './craft'
import {ease,release,type Factory} from './stage'

export const create:Factory=({root,camera,renderer,shot,reel,level})=>{
  const c=reel.config
  if(c.id!=='universe')throw Error('Sky edition')
  const p=c.params,rand=random(429),gold=metal(),ink=new T.MeshPhysicalMaterial({color:0x0b1c42,clearcoat:1,roughness:.27})
  studio(root)
  box(root,ink,1.54,1.04,1.54,0,.53)
  for(const y of [.08,1.04,1.08])box(root,gold,1.57,.026,1.57,0,y)
  const lid=put(root,new T.Group(),0,1.12,-.79)
  box(lid,ink,1.61,.17,1.61,0,.084,.79)
  const seal=put(lid,new T.Group(),0,.174,.79);seal.rotation.x=-pi/2
  for(const r of [.22,.48,.54])ring(seal,gold,r,.012)
  marks(seal,gold,.42,72,.006)
  sphere(seal,gold,.12)
  const bands=[-1,1].map(side=>box(root,gold,.12,1.23,1.63,.32*side,.66))
  const orbitalGold=new T.MeshBasicMaterial({color:0xc59b5d})
  const leak=light(root,0x6799ff,1,0,1.42,.54)
  const sky=new T.Scene(),lens=new T.PerspectiveCamera(),target=new T.RenderTarget(512,512,{type:level>1?T.HalfFloatType:T.UnsignedByteType})
  sky.background=new T.Color(0x02071b)
  const windowMat=new T.MeshBasicNodeMaterial()
  windowMat.colorNode=texture(target.texture,screenUV).rgb
  const gate=mesh(root,new T.PlaneGeometry(1.48,1.48),windowMat,0,1.099)
  gate.rotation.x=-pi/2
  const dust=put(sky,new T.Group(),0,0,-23)
  const count=1400+level*1100
  for(let i=0;i<3;i++){
    const points=Array.from({length:Math.round(count*p.nebulaDensity)+300},()=>{
      const r=rand(1,29),a=r*.21+rand(0,pi*.35)+pi*Math.floor(rand(0,2))
      return new V(Math.cos(a)*r+rand(-2,2),Math.sin(a)*r+rand(-1,1),rand(-3,4))
    })
    stars(dust,points,[[1.6,1.3,1],[.21,.57,1.2],[.002,.005,.021]][i],[.092,.138,3.8][i])
  }
  stars(sky,Array.from({length:count},()=>new V(rand(-24,24),rand(-18,18),rand(-35,0))),[2,1.45,.79],.085)
  const key=put(sky,new T.DirectionalLight(0xffe6c6,3.8),3,5,-2)
  key.target=put(sky,new T.Object3D(),0,0,-10)
  put(sky,new T.HemisphereLight(0x799eea,0x28213c,.78))
  gold.emissive.setHex(0x653d1a)
  const worlds=[[-3,1,-6,1.35],[3,-.74,-11,1.72],[-5,-2,-18,2.38],[2.5,2,-19,.72]].map(([x,y,z,r],i)=>{
    const map=paint(1024,512,ctx=>{
      for(let j=0;j<512;j++){
        ctx.fillStyle='hsl('+(i%2?34:207)+' 42% '+(45+9*Math.sin(j/17)+7*Math.cos(j*.46)+rand(-7,7))+'%)'
        ctx.fillRect(0,j,1024,1)
      }
      for(let j=0;j<16000;j++){
        const a=rand(0,1024),b=rand(0,512)
        ctx.fillStyle=j%2?'#f8f6dd18':'#10103915'
        ctx.fillRect(a,b+7*Math.sin(a/60),rand(1,43),rand(.4,3))
      }
    })
    const surface=new T.MeshBasicNodeMaterial({map})
    const sunlight=normalWorld.dot(vec3(.81,.52,.24)).smoothstep(-.21,.86)
    const limb=normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().oneMinus().pow(3)
    surface.colorNode=texture(map).rgb.mul(sunlight.mul(1.7).add(.11))
      .add(vec3(.23,.48,.89).mul(limb).mul(sunlight.add(.1)))
    const planet=sphere(sky,surface,r,x,y,z)
    planet.rotation.z=.38+i*.26
    if(i===1||i===2){
      const orbit=put(sky,new T.Group(),x,y,z);orbit.rotation.set(1.33,.4,i)
      for(let j=0;j<3+p.orbitComplexity*9;j++)ring(orbit,orbitalGold,r*(1.22+j*.039),rand(.004,.023))
    }
    return planet
  })
  const chart=put(sky,new T.Group(),0,0,-18)
  root.userData.carrier=chart
  const letters=p.constellationPreset==='crown'?[[-1,.32],[-.65,-.35],[-.37,.1],[0,.68],[.34,.04],[.65,-.35],[1,.32]]:
    [[-1,-.38],[-.64,.13],[0,.25],[-.47,.69],[0,.25],[.52,.07],[1,.54]]
  const gleam=new T.MeshBasicMaterial({color:new T.Color(3,2,.81).multiplyScalar(.45+p.constellationBrightness)})
  const links=letters.map(([x,y],i)=>{
    const a=letters[Math.max(0,i-1)],d=Math.hypot(x-a[0],y-a[1])
    const joint=put(chart,new T.Group(),a[0],a[1])
    joint.rotation.z=Math.atan2(y-a[1],x-a[0])
    const line=box(joint,gleam,d||.001,.005,.005,d/2)
    const star=sphere(chart,gleam,.025,x,y)
    return {joint,star,line}
  })
  const dial=put(chart,new T.Group())
  for(const r of [1.1,1.145,1.23])ring(dial,gleam,r,.003)
  marks(dial,gleam,1.19,96,0)
  const rot=new T.Quaternion().setFromAxisAngle(new V(1,0,0),pi/2)
  let t=0
  return {pose(time,exit){
    t=time*(1-ease(exit,.04,.96))
    lid.rotation.x=-1.98*ease(t,2.5,5.9)
    leak.intensity=2*ease(t,0,3)*(1-ease(t,5,7))
    bands.forEach((m,i)=>{
      const slide=ease(t,.8,2.8)
      m.position.x=(i?1:-1)*(.32+.45*slide)
      m.scale.y=1-.96*slide;m.position.y=.66-.6*slide
    })
    const enter=ease(t,2.5,8.5),levelOff=ease(t,3,7.2),port=camera.aspect<.82
    const dive=ease(t,7.2,16),align=ease(t,16,20)
    const drift=(p.cameraPreset==='orbit'?1.42:.58)*Math.sin(dive*tau)
    const offset=(drift+reel.guide*1.6)*(1-align)
    const range=port?1.63:1
    shot(new V((1-levelOff)*1.25+offset,1.099+range*(2.45*(1-enter))+.08-14.08*dive,.034+(1-levelOff)*2.65+.5*Math.sin(dive*pi)),
      new V(offset,.78-22*dive,0),38+14*enter)
    dust.rotation.set(.78,.05,.38+t*.017)
    worlds.forEach((w,i)=>w.rotation.y=t*(.06+i*.016))
    chart.scale.setScalar(port?.82:1.24)
    chart.position.y=ease(t,20,24)*(port?.54:.22)
    dial.scale.setScalar(ease(t,19,22))
    dial.rotation.z=.4*(1-ease(t,20,24))
    links.forEach(({joint,star,line},i)=>{
      const k=ease(t,15.8+i*.55,16.33+i*.55)
      joint.scale.x=k;line.visible=i>0&&k>0
      star.scale.setScalar(k)
    })
  },render(){
    if(t<2.35)return false
    lens.copy(camera);lens.far=100
    lens.position.sub(root.position).sub(new V(0,1.099,0)).applyQuaternion(rot)
    lens.quaternion.premultiply(rot)
    lens.updateProjectionMatrix()
    if(t>=7.7){renderer.render(sky,lens);return true}
    const size=renderer.getDrawingBufferSize(new T.Vector2())
    const s=Math.min(1,(640+level*340)/Math.max(size.x,size.y))
    target.setSize(Math.round(size.x*s),Math.round(size.y*s))
    const prev=renderer.getRenderTarget()
    try{renderer.setRenderTarget(target);renderer.render(sky,lens)}
    finally{renderer.setRenderTarget(prev)}
    return false
  },dispose(){target.dispose();release(sky)}}
}
