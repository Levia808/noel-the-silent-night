import * as T from 'three/webgpu'
import {instancedBufferAttribute,uv,vec3} from 'three/tsl'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export const V=T.Vector3,pi=Math.PI,tau=2*pi
export const metal=(color:number|string=0xeaba71,roughness=.24)=>new T.MeshStandardMaterial({color,metalness:.79,roughness})
export function put<O extends T.Object3D>(parent:T.Object3D,obj:O,x=0,y=0,z=0){
  parent.add(obj);obj.position.set(x,y,z);return obj
}
export function mesh(parent:T.Object3D,geo:T.BufferGeometry,mat:T.Material,x=0,y=0,z=0){
  return put(parent,new T.Mesh(geo,mat),x,y,z)
}
export function box(parent:T.Object3D,mat:T.Material,w:number,h:number,d:number,x=0,y=0,z=0,r=.025){
  return mesh(parent,new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z)
}
export function ring(parent:T.Object3D,m:T.Material,r:number,w:number,z=0){
  return mesh(parent,new T.TorusGeometry(r,w,8,96),m,0,0,z)
}
export function sphere(parent:T.Object3D,m:T.Material,r:number,x=0,y=0,z=0){
  return mesh(parent,new T.SphereGeometry(r,36,24),m,x,y,z)
}
export function light(parent:T.Object3D,color:number,power:number,x:number,y:number,z:number){
  return put(parent,new T.PointLight(color,power,9,2),x,y,z)
}
export function studio(root:T.Object3D){
  light(root,0xffe6bc,12,-2.4,3.8,2.4)
  light(root,0xa0c9ff,16,2,2.6,-2)
}
export function stars(parent:T.Object3D,points:T.Vector3[],color:number[],size:number){
  const pos=new T.InstancedBufferAttribute(new Float32Array(points.length*3),3)
  points.forEach((v,i)=>v.toArray(pos.array,i*3))
  const m=new T.SpriteNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  m.positionNode=instancedBufferAttribute<'vec3'>(pos,'vec3')
  m.colorNode=vec3(color[0],color[1],color[2])
  const fall=uv().sub(.5).length().mul(2).oneMinus().max(0)
  m.opacityNode=fall.pow(4).add(fall.pow(13).mul(2))
  m.scaleNode=vec3(size)
  const glow=put(parent,new T.Sprite(m))
  glow.count=points.length;glow.frustumCulled=false
  return {glow,pos}
}
export function paint(width:number,height:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
  draw(canvas.getContext('2d')!)
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}
export function marks(parent:T.Object3D,m:T.Material,r:number,n:number,z:number){
  const ticks=put(parent,new T.InstancedMesh(new T.BoxGeometry(.008,.04,.008),m,n))
  const cursor=new T.Object3D()
  for(let i=0;i<n;i++){
    const a=tau*i/n
    cursor.rotation.z=a
    cursor.position.set(-r*Math.sin(a),r*Math.cos(a),z)
    cursor.scale.y=i%5?1:2.4
    cursor.updateMatrix()
    ticks.setMatrixAt(i,cursor.matrix)
  }
  return ticks
}
