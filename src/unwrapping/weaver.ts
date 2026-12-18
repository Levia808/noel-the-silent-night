import * as T from 'three/webgpu'
import {production,strip} from './cinema'
import {mesh,put,V,pi} from './craft'
import {transport} from './motion'
import {ease} from './stage'

export const prepare=production('weaver',({root,level,film,carrier,silk,reel,foil})=>{
  if(film.id!=='celestial-weaver')throw Error('Weaver release')
  const p=film.params,n=level<2?80:168,m=level<2?8:18
  const bands=Array.from({length:Math.min(p.layers,level<2?4:8)},(_,i)=>{
    const mat=silk.clone()
    mat.transparent=true;mat.depthWrite=false
    mat.vertexColors=true
    const geo=new T.PlaneGeometry(1,1,m,n)
    const pos=geo.attributes.position
    const color=new T.BufferAttribute(new Float32Array(pos.count*3),3)
    geo.setAttribute('color',color)
    const body=mesh(root,geo,mat)
    body.frustumCulled=false
    const seam=new T.MeshBasicMaterial({color:new T.Color(1.7,1.08,.44)})
    const lines=Array.from({length:level<2?3:6},(_,k)=>{
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array((n+1)*3),3))
      const line=put(root,new T.Line(geo,seam))
      line.frustumCulled=false
      return {line,col:k===0?0:k===1?m:Math.round((k-1)*m/5)}
    })
    const base=new T.Color(p.silk==='pearl'?0xf5dbc3:i%2?0x9e2949:0xe9a747)
    const aurora=new T.Color([0x21e6cc,0x927aff,0x50cfff][i%3])
    return {i,body,lines,base,aurora,centers:Array.from({length:n+1},()=>new V())}
  })
  const ties=[-1,1].map(side=>strip(carrier,[new V(.11*side,0,.14),new V(.35*side,-.28,.14),new V(.6*side,-.52,.11),new V(.65*side,-.88,0)],.05,silk))
  for(let i=0;i<2;i++)strip(carrier,[new V(-.82,.38-i*.75,.083),new V(0,.35-i*.7,.091),new V(.82,.38-i*.75,.083)],.012,foil)
  const tangent=new V(),prior=new V(),normal=new V(),binormal=new V(),right=new V(),q=new T.Quaternion(),pos=new V(),shade=new T.Color()
  return {pose(t,exit){
    const glow=ease(t,21,32)*(1-ease(t,37,43))*p.aurora
    const gather=ease(t,37,45)
    for(const tie of ties)tie.scale.y=1+.8*ease(reel.opening,0,1.4)
    for(const {i,body,base,aurora,lines,centers} of bands){
      const start=ease(t,1.5+i*.84,12+i),reach=ease(t,8+i*.48,24)
      const width=(.072+reach*(1.15+glow*1.35))*(1-.973*gather)
      const mat=body.material as T.MeshPhysicalMaterial
      mat.color.setScalar(1)
      mat.opacity=(1-.57*glow)*(1-exit)*(1-ease(t,44,47))
      mat.emissive.copy(aurora).multiplyScalar(glow*.47)
      body.visible=start>0&&mat.opacity>.005
      for(const {line} of lines)line.visible=body.visible
      if(!body.visible)continue
      for(let j=0;j<=n;j++){
        const s=j/n,a=(s-.5)*pi*2,phase=i*1.37+t*.43
        const drift=p.wind*Math.sin(a*2+phase)+reel.guide
        const spine=centers[j].set((s-.5)*54,6.6+i*1.65+Math.cos(a*1.4+phase)*2.8+drift,
          1.8+i*1.24+5.4*Math.sin(a*.94+phase*.6))
        spine.lerp(pos.set((i%2?1:-1)*s*5,1.8+s*.9+.58*Math.sin(s*5+phase),10+s*4.6),1-reach)
        spine.lerp(pos.set(0,1.85,10),1-start)
        spine.lerp(pos.set(1.64*(s-.5),1.26+i*.145,10.09+.05*Math.sin(s*5)),gather)
      }
      const attr=body.geometry.attributes
      for(let j=0;j<=n;j++){
        const s=j/n
        tangent.subVectors(centers[Math.min(n,j+1)],centers[Math.max(0,j-1)]).normalize()
        if(j===0)normal.set(0,0,1).cross(tangent).normalize()
        else transport(prior,tangent,normal,q)
        prior.copy(tangent)
        right.copy(normal).applyAxisAngle(tangent,Math.sin(s*7+t*.62+i)*.88*(1-gather))
        binormal.crossVectors(tangent,right)
        const pulse=.8+.2*Math.sin(s*50-t*3+i)
        for(let k=0;k<=m;k++){
          const u=k*2/m-1,index=j*(m+1)+k
          const pleat=.11*u*u+.083*Math.sin(10*u+7*s+t+i)+.022*Math.cos(21*u-6*s)
          pos.copy(centers[j]).addScaledVector(right,u*width).addScaledVector(binormal,pleat*width)
          attr.position.setXYZ(index,pos.x,pos.y,pos.z)
          shade.copy(base).lerp(aurora,glow).multiplyScalar(pulse*(1-.32*u*u))
          attr.color.setXYZ(index,shade.r,shade.g,shade.b)
          for(const {line,col} of lines)if(k===col)line.geometry.attributes.position.setXYZ(j,pos.x,pos.y,pos.z)
        }
      }
      attr.color.needsUpdate=attr.position.needsUpdate=true
      body.geometry.computeVertexNormals()
      for(const {line} of lines){
        line.geometry.attributes.position.needsUpdate=true
        line.material.color.copy(aurora).lerp(shade.setHex(0xffcd6c),1-glow).multiplyScalar(1.7)
      }
    }
  }}
})
