import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {decoded,imageFile,plan} from '../loading/assets'
import {box,light,mesh,metal,paint,pi,put,ring,V} from './craft'
import {ease,type Factory,type Studio} from './stage'
import {shotAt,tracks} from './shots'
import type {Film} from './config'

export function wire(parent:T.Object3D,points:T.Vector3[],radius:number,m:T.Material){
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(12,points.length*3),radius,6),m)
}
export function strip(parent:T.Object3D,path:T.Vector3[],width:number,m:T.Material){
  const curve=new T.CatmullRomCurve3(path),segments=56
  const geo=new T.PlaneGeometry(1,1,6,segments),pos=geo.attributes.position
  const frames=curve.computeFrenetFrames(segments,false)
  for(let i=0;i<=segments;i++){
    const at=i/segments,center=curve.getPointAt(at)
    for(let j=0;j<=6;j++){
      const u=j/3-1
      const p=center.clone().addScaledVector(frames.normals[i],u*width)
        .addScaledVector(frames.binormals[i],width*(.12*u*u+.035*Math.sin(u*8+at*9)))
      pos.setXYZ(7*i+j,p.x,p.y,p.z)
    }
  }
  geo.computeVertexNormals()
  return mesh(parent,geo,m)
}
type Design=Studio&{film:Film,parcel:T.Group,carrier:T.Group,foil:T.MeshStandardMaterial,paper:T.MeshStandardMaterial,
  silk:T.MeshPhysicalMaterial,seal:T.Group}
type Setup=(s:Design)=>ReturnType<Factory>
const palettes={mirror:0x183961,weaver:0x75273e,cathedral:0x426488,lantern:0x8e3023}
export function production(name:keyof typeof palettes,setup:Setup){
  return async ():Promise<Factory>=>{
    const budget=plan.rate?plan.rate*1.6:Infinity
    const low=plan.save||innerWidth<600||budget<560000||document.querySelector('#stage canvas')?.getAttribute('data-quality')==='0'
    const load=(tier:string)=>decoded('cinema/'+name+'-'+tier+'.glb',async data=>(await new GLTFLoader().parseAsync(data,'')).scene,0)
    const [badge,grain]=await Promise.all([
      low?load('lite'):load('fine').catch(()=>load('lite')),
      imageFile(low?'intro/powder.webp':'detail/grain.webp',url=>new T.TextureLoader().loadAsync(url),0)
        .catch(()=>imageFile('powder.webp',url=>new T.TextureLoader().loadAsync(url),0))
    ])
    return studio=>{
      const {root,reel,camera}=studio,film=reel.config
      if(film.schemaVersion!==2)throw Error('Incorrect cinematic release')
      const dir=film.params
      const foil=metal(0xffcf78,.28)
      foil.emissive.setHex(0x592900)
      grain.wrapS=grain.wrapT=T.RepeatWrapping
      grain.repeat.set(2,2)
      const damask=paint(low?512:1536,low?512:1536,c=>{
        const w=c.canvas.width
        c.fillStyle='#eeeeee';c.fillRect(0,0,w,w)
        c.scale(w/512,w/512)
        c.strokeStyle='#928778';c.lineWidth=1.5
        for(let x=0;x<=512;x+=64)for(let y=0;y<=512;y+=64){
          c.beginPath()
          for(let j=0;j<=96;j++){
            const a=j*pi/48,r=21+9*Math.cos(a*8)
            c.lineTo(x+r*Math.cos(a),y+r*Math.sin(a))
          }
          c.stroke()
          c.beginPath();c.arc(x,y,5,0,2*pi);c.stroke()
        }
      })
      const paper=new T.MeshStandardMaterial({color:palettes[name],roughness:.49,map:damask,bumpMap:grain,bumpScale:.003})
      const silk=new T.MeshPhysicalMaterial({color:0xf5c17a,metalness:.25,roughness:.35,sheen:1,sheenColor:0xffe6bd,
        side:T.DoubleSide,bumpMap:grain,bumpScale:.0009,anisotropy:.66})
      const parcel=put(root,new T.Group(),0,1.27,10)
      const carrier=put(root,new T.Group(),0,1.65,name==='lantern'?26:10)
      root.userData.carrier=carrier
      function medallion(parent:T.Group,z:number,r:number){
        const seal=put(parent,new T.Group(),0,0,z)
        mesh(seal,new T.CylinderGeometry(r*1.07,r*1.06,.042,64),paper).rotation.x=pi/2
        ring(seal,foil,r*1.055,.009,.021)
        const stamp=put(seal,badge.clone(),0,0,.033)
        stamp.scale.setScalar(r)
        stamp.traverse(o=>{if(o instanceof T.Mesh)o.material=foil})
        return seal
      }
      const bow=name==='lantern'?undefined:studio.ribbon?.(silk.clone())
      if(bow){
        bow.mesh.material.vertexColors=true
        bow.mesh.scale.set(1.055,.964,1.015)
        put(parcel,bow.mesh,0,-.475,0)
      }
      if(name!=='lantern'){
        box(parcel,paper,1.48,.86,1.16,0,-.045,0,.045)
        box(parcel,paper,1.535,.18,1.21,0,.405)
        for(const y of [-.434,.302,.467])box(parcel,foil,y<.4?1.484:1.539,.013,y<.4?1.165:1.216,0,y,0,.006)
        for(const side of [-1,1]){
          wire(parcel,[new V(.71*side,.29,.585),new V(.38*side,-.04,.586),new V(.71*side,-.42,.585)],.005,foil)
          for(const y of [-.365,.218])ring(parcel,foil,.043,.005,.584).position.set(.544*side,y,.584)
        }
        medallion(parcel,.591,.135).position.set(-.286,-.05,.591)
      }
      const cover=put(carrier,new T.Group())
      const flap=put(cover,new T.Group(),0,.48,.083)
      if(name!=='lantern'){
        box(cover,paper,1.65,.99,.14,0,0,0,.033)
        const triangle=new T.Shape()
        triangle.moveTo(-.81,0);triangle.lineTo(0,-.59);triangle.lineTo(.81,0);triangle.closePath()
        mesh(flap,new T.ExtrudeGeometry(triangle,{depth:.014,bevelSize:.006,bevelThickness:.004,bevelSegments:2}),paper)
        const stitches=put(cover,new T.InstancedMesh(new T.BoxGeometry(.016,.004,.006),foil,104))
        for(let j=0;j<104;j++)stitches.setMatrixAt(j,new T.Matrix4().makeTranslation((j%52-25.5)*.029,j<52?.418:-.418,.077))
        for(const side of [-1,1]){
          wire(flap,[new V(0,-.59,.024),new V(.41*side,-.29,.024),new V(.81*side,0,.024)],.009,foil)
          box(cover,foil,1.59,.009,.009,0,.455*side,.074)
          box(cover,foil,.009,.91,.009,.79*side,0,.074)
          for(let j=0;j<3;j++)ring(cover,foil,.03+j*.021,.004,.079).position.x=.676*side
        }
      }
      const seal=medallion(cover,name==='lantern'?.54:.119,.178)
      const leaf=box(carrier,new T.MeshStandardMaterial({color:0xffefd4,roughness:.86,bumpMap:grain,bumpScale:.001}),1.23,1.52,.012,0,0,.24,.006)
      const key=light(root,0xffddb5,11,-1.7,3.8,12.4)
      const rim=light(root,0x98caff,12,2,2.9,8.6)
      const act=setup({...studio,film,parcel,carrier,foil,paper,silk,seal})
      const end=reel.sourceLength
      return {...act,pose(t,exit){
        const lift=ease(reel.opening,.52,3.25),close=ease(t,end-7,end-1)
        const size=close*(1-ease(exit,0,.47))
        carrier.visible=size>0
        carrier.scale.setScalar(Math.max(.001,size))
        carrier.rotation.y=.08*Math.sin(t*.86)*(1-lift)+reel.guide*.075
        carrier.position.y=1.65-.63*lift
        cover.position.y=-.28*lift
        flap.rotation.x=2.86*ease(reel.opening,.2,1.8)
        seal.scale.setScalar(1-.96*ease(reel.opening,0,1.1))
        leaf.visible=lift>0
        leaf.scale.set(.73+lift*.27,.15+.85*lift,1)
        leaf.position.set(0,.69*lift,(name==='lantern'?.68:.17)+.18*lift)
        leaf.rotation.x=.1*Math.sin(lift*pi)
        parcel.scale.setScalar(Math.max(.001,1-ease(t,5,11)))
        parcel.visible=t<11
        if(bow&&parcel.visible)bow.pose(Math.min(1,Math.max(0,(t-1.25)/4)))
        key.position.z=carrier.position.z+2.35;rim.position.z=carrier.position.z-1.6
        act.pose(t,exit)
        if(reel.opening>2.65){
          const settle=ease(reel.opening,2.65,3.5)
          carrier.position.y-=1.4*settle
          carrier.scale.multiplyScalar(1-.48*settle)
        }
        const {eye,focus,fov}=shotAt(film.id,t)
        const target=new V(...focus),pos=new V(...eye)
        const port=Math.max(0,1-camera.aspect)
        const k=tracks[film.id].filter(x=>x[1])[dir.emphasis]
        const accent=dir.accent*Math.max(0,1-Math.abs(t-k[0]-2)/3)
        pos.x+=reel.guide*.63*(1-close)+accent*pos.distanceTo(target)
        pos.x*=1-port*.7
        if(name==='mirror')pos.y-=1.17*Math.sin(pi*ease(t,10,16))
        // Move off the tree axis in product shots to keep the highlights off the seal.
        const intimate=1-ease(pos.distanceTo(target),4.6,7)
        if(name==='lantern')target.y+=.21*(1-ease(t,3,7))
        pos.x+=intimate*(close*1.1+(1-close)*.36)*(1-port)
        if(name!=='weaver')pos.z+=(.48+port*.85)*(1-ease(t,3,5))
        if(name==='weaver')pos.z+=port*1.35*(1-ease(t,2,6))
        const retreat=ease(exit,.12,1)
        pos.lerp(new V(0,3.8,34),retreat)
        target.lerp(new V(0,6.8,0),retreat)
        studio.shot(pos,target,Math.min(83,(fov/dir.lens+port*(fov<39?45:33))*(1-retreat)+46*retreat))
      }}
    }
  }
}
