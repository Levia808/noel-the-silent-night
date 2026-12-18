import * as T from 'three/webgpu'
import { instancedBufferAttribute, uniform, uv, vec3, sin, cos } from 'three/tsl'
import { V, random, type Signals } from '../scene/common'
import type { gifts } from '../scene/gifts'
import { Visit } from '../visit'
import { smooth } from '../story'
import type { Visual } from './schema'

type Presents=Awaited<ReturnType<typeof gifts>>
export type Frame={show?:import('../unwrapping/reel').Reel,visual:Visual,film:number,open:number,time:number,turn:number,zoom:number,hit?:(x:number,y:number)=>boolean}
const ramp=(t:number,a:number,b:number)=>smooth((t-a)/(b-a))

function flight(geometry:T.BufferGeometry[],matrix:T.Matrix4,i:number,level:number){
  const group=new T.Group(),start=new V(),q=new T.Quaternion(),size=new V()
  matrix.decompose(start,q,size)
  const count=180+level*105,xyz=new Float32Array(3*count),rand=random(901+i)
  for(let j=0;j<count;j++){
    const pos=geometry[j%geometry.length].attributes.position
    new V().fromBufferAttribute(pos,Math.floor(rand(0,pos.count))).toArray(xyz,3*j)
  }
  const points=instancedBufferAttribute<'vec3'>(new T.InstancedBufferAttribute(xyz,3),'vec3')
  const melt=uniform(0),phase=points.x.mul(20).add(points.y.mul(15)).add(melt.mul(4))
  const mat=new T.SpriteNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  mat.positionNode=points.add(vec3(sin(phase),points.z.mul(2),cos(phase)).mul(melt))
  mat.colorNode=vec3(4,1.9,.42)
  mat.opacityNode=uv().sub(.5).length().smoothstep(.06,.5).oneMinus().mul(melt.smoothstep(0,.26))
  mat.scaleNode=melt.mul(.067).add(.024)
  const cloud=new T.Sprite(mat);cloud.count=count;cloud.frustumCulled=false;group.add(cloud)
  const ribbon=new T.Mesh(new T.PlaneGeometry(1,1,2,20),new T.MeshStandardMaterial({
    color:i%2?0xc78330:0xffdda0,roughness:.31,metalness:.48,side:T.DoubleSide
  }))
  group.add(ribbon)
  const pose=new T.Matrix4(),rotation=new T.Quaternion(),position=new V(),scale=new V()
  function update(t:number,v:Visual,core:number){
    const lift=6.6+i%4*1.06+i*.04
    const rise=ramp(t,lift,lift+3.1),spin=ramp(t,lift+.7,17+i%3)
    const dissolve=13+i*.221,loss=ramp(t,dissolve,dissolve+1.7)
    const collapse=ramp(t,dissolve+.65,20.9)
    const angle=i*2.4+spin*(4.9+i%3)*v.vortex+collapse*3.2
    const radius=(4.5+i%4*.82)*(1-collapse)
    position.set(Math.sin(angle)*radius,core-(1-collapse)*(1.3+i%5*1.42),Math.cos(angle)*radius)
    position.lerp(new V(start.x,start.y+rise*(1.6+i%3*.45),start.z),1-spin)
    rotation.setFromEuler(new T.Euler(.48*rise*Math.sin(i+t),rise*(i*.5+t*.44),.38*rise*Math.sin(t*.8+i*2))).multiply(q)
    group.position.copy(position);group.quaternion.copy(rotation);group.scale.copy(size).multiplyScalar(1-collapse)
    group.visible=rise>0&&collapse<1
    melt.value=loss
    cloud.visible=loss>0
    ribbon.visible=rise>0&&loss<1
    if(ribbon.visible){
      const p=ribbon.geometry.attributes.position
      for(let j=0;j<p.count;j++){
        const f=Math.floor(j/3)/20,a=t*3+f*5+i
        p.setXYZ(j,.48+f*.42*Math.sin(a)+(j%3-1)*.048*(1-loss),.85-f*1.9*rise,.16+f*.64*Math.cos(a*.75))
      }
      p.needsUpdate=true;ribbon.geometry.computeVertexNormals()
    }
    return pose.compose(position,rotation,scale.copy(size).multiplyScalar(Math.max(.0001,1-loss)))
  }
  return {group,update}
}

export function ritual(scene:T.Scene,camera:T.PerspectiveCamera,p:Presents,s:Signals,level:number,powder:T.Texture){
  const layer=new T.Group();scene.add(layer)
  const movers=[...p.entries.flatMap(g=>g.places.map((m,index)=>({m,meshes:g.meshes,place:(pose:T.Matrix4)=>{
    for(const batch of g.batches){batch.setMatrixAt(index,pose);batch.instanceMatrix.needsUpdate=true;batch.frustumCulled=false}
  }}))),...p.bases.map(({meshes,matrix:m})=>({m,meshes,place:(pose:T.Matrix4)=>{
    for(const mesh of meshes)pose.decompose(mesh.position,mesh.quaternion,mesh.scale)
  }}))].map((o,i)=>{
    const f=flight(o.meshes.map(x=>x.geometry),o.m,i,level)
    layer.add(f.group)
    return {...o,...f}
  })
  const hero=p.entries[0],visit=new Visit(),idle=new Visit()
  visit.begin('stardust',false)
  const skin=new T.ClippingGroup()
  const edge=new T.Plane(new V(0,-1,0))
  skin.clippingPlanes=[edge];skin.clipShadows=true
  scene.add(skin);skin.add(hero.model)
  const ray=new T.Raycaster()
  function hit(x:number,y:number){
    ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),camera)
    return ray.intersectObject(hero.model,true).length>0
  }
  const sheet=new T.Mesh(new T.BoxGeometry(1.23,1.5,.009,32,38,1),new T.MeshStandardMaterial({
    roughness:.83,bumpMap:powder,bumpScale:.0006,side:T.DoubleSide
  }))
  const stock=sheet.geometry.attributes.position.clone()
  layer.add(sheet)
  const foil=document.createElement('canvas');foil.width=512;foil.height=184
  const stamp=new T.CanvasTexture(foil)
  const mark=new T.Mesh(new T.PlaneGeometry(.45,.163),new T.MeshStandardMaterial({
    color:0xffdf9a,map:stamp,metalness:.65,roughness:.28,transparent:true
  }))
  mark.position.set(.28,.39,hero.depth*.5+.006);hero.model.add(mark)
  const glow=new T.PointLight(0xffc57d,0,6)
  layer.add(glow)
  const colors=new Map<T.MeshStandardMaterial,T.Color>()
  hero.model.traverse(x=>{
    if(x instanceof T.Mesh&&x.material.name.includes('paper'))colors.set(x.material,x.material.color.clone())
  })
  colors.set(hero.fabric,hero.fabric.color.clone())
  const original=camera.clone()
  let last='',active=false
  function reset(){
    if(!active)return
    skin.enabled=false
    active=false;layer.visible=mark.visible=false
    for(const m of movers)m.place(m.m)
    for(const g of p.entries)for(const batch of g.batches){batch.visible=true;batch.frustumCulled=true}
    for(const pad of p.pads)pad.visible=true
    for(const item of p.bases)for(const mesh of item.meshes)mesh.visible=true
    for(const [m,color] of colors)m.color.copy(color)
    hero.places[0].decompose(hero.model.position,hero.model.quaternion,hero.model.scale)
    p.update(idle,s,1)
    s.starY.value=13.08;s.dustPower.value=s.starPower.value=1;s.gather.value=0
    camera.copy(original)
  }
  function render(state:Frame,aspect:number){
    if(!active){active=true;original.copy(camera);layer.visible=true}
    state.hit=hit
    const {visual:v,film,time,turn,zoom}=state
    const open=state.show?0:state.open
    const t=Math.min(28,film*28/v.duration)
    const settle=ramp(t,20.8,27.8),form=ramp(t,19.8,23.4),fall=ramp(t,23,27.9)
    const approach=ramp(t,18.4,24.6),reading=ramp(open,5.3,7.8)
    const core=13.08+2.45*ramp(t,3.2,11)-6.35*ramp(t,14.4,21.5)
    const bob=Math.sin(time*1.3)*.044*fall
    const center=s.vessel.value.set(0,core-1-6.38*fall+bob,3.9*fall)
    s.size.value.set(v.box==='wide'?1.26:1,v.box==='jewel'?.68:1,v.box==='square'?1:.88)
    s.clock.value=time*.53
    s.magic.value=ramp(t,2.8,12.8)
    s.starY.value=core;s.starPower.value=(1+7*ramp(t,4,14))*(1-ramp(t,18.8,21.3))
    s.gather.value=ramp(t,14.2,21.8)
    s.dustPower.value=v.particles*.76*(1-ramp(t,20,23.3))*(1-.86*ramp(t,17,21))
    s.lit.value=1
    s.pulse.value=v.sky*(.17+.29*Math.sin(t*1.7)**2)*ramp(t,4,9)*(1-ramp(t,18,22))
    visit.time=2+Math.min(6.4,open)
    visit.elapsed=open
    skin.enabled=form<1
    edge.constant=center.y+form*1.68*s.size.value.y
    if(t>18.9){
      hero.model.position.copy(center)
      hero.model.rotation.set(0,-.24*settle+turn*fall+Math.sin(time*.62)*.08*fall,0)
      hero.model.scale.copy(s.size.value)
      p.update(visit,s,aspect)
      s.giftDust.value=(.06+.38*visit.reveal)*(1-reading)*v.glow
      hero.model.visible=form>0
      for(const [m] of colors)m.color.set(m===hero.fabric?v.ribbon:v.paper)
    }else {
      p.update(idle,s,aspect)
      for(const [m,color] of colors)m.color.copy(color)
    }
    for(const pad of p.pads)pad.visible=t<7.5
    for(const g of p.entries)for(const batch of g.batches)batch.visible=t<19
    for(const item of p.bases)for(const mesh of item.meshes)mesh.visible=t<19
    for(const m of movers){
      if(t<21)m.place(m.update(t,v,core))
      else m.group.visible=false
    }
    glow.color.set(v.light);glow.intensity=(4.4+.42*Math.sin(time*2))*v.glow*approach
    glow.position.copy(center).add(new V(1.2,1.8,1.55))
    if(last!==v.ornament){
      last=v.ornament
      const c=foil.getContext('2d')!;c.clearRect(0,0,512,184)
      c.fillStyle='#fff';c.font=last==='noel'?'100px Georgia':'140px serif';c.textAlign='center'
      c.fillText(last==='noel'?'NOËL':last==='snow'?'❄':'✧',256,139);stamp.needsUpdate=true
    }
    mark.visible=last!=='plain'&&form>.8
    const port=aspect<.86,spread=Math.max(1,.65/aspect)
    const close=ramp(t,19.6,26.5)
    const angle=Math.sin(t*.36)*v.pace
    const target=new V(0,6.6+2.45*ramp(t,6,16),0).lerp(center.clone().add(new V(0,.64+.23*ramp(open,2.8,4.3)+reading*.82,0)),approach)
    const distance=(27.5+3*Math.cos(t*.39)+5*ramp(t,6,13))*(port?spread:1)
    const offset=new V(angle*4.3, 1.65-target.y+.46*Math.cos(t*.5),distance)
    const heroDistance=(4.36+reading*.46+.46*ramp(open,2.6,4.5))*Math.max(1,.74/aspect,aspect/1.85)*zoom
    offset.lerp(new V(.29,.27+reading*.08,1).multiplyScalar(heroDistance),close)
    camera.position.copy(target).add(offset);camera.lookAt(target)
    camera.aspect=aspect;camera.clearViewOffset();camera.near=.035
    camera.fov=(port?51:44)*(1-close)+(port?39:33)*close
    camera.updateProjectionMatrix()
    const rise=ramp(open,5.06,6.85),unfold=ramp(open,5.88,8.1)
    sheet.visible=rise>0
    if(sheet.visible){
      sheet.material.color.set(v.theme==='midnight'?0x152e4c:v.theme==='scroll'?0xe5cd98:0xfff5e2)
      sheet.position.copy(center).add(new V(0,.58+rise*1.16,.1+rise*.22))
      sheet.quaternion.copy(camera.quaternion);sheet.rotateX(-.96*(1-rise))
      sheet.scale.setScalar(.25+.75*rise)
      const pos=sheet.geometry.attributes.position
      const k=(1-unfold)*(v.theme==='scroll'?5.2:3.8)+.035
      for(let i=0;i<pos.count;i++){
        const x=stock.getX(i),y=stock.getY(i),z=stock.getZ(i)
        pos.setXYZ(i,x,Math.sin(y*k)/k,z+(1-Math.cos(y*k))/k+.014*Math.sin(x*6+time)*rise)
      }
      pos.needsUpdate=true;sheet.geometry.computeVertexNormals()
    }
    return {depth:close>.92,focus:offset.length()-.28*close,aperture:.48}
  }
  return {render,reset,dispose(){stamp.dispose()}}
}
