import {Matrix4,Quaternion,Vector3 as V} from 'three/webgpu'
export function through(entry:Matrix4,exit:Matrix4){
  return exit.clone().multiply(new Matrix4().makeRotationY(Math.PI)).multiply(entry.clone().invert())
}
// Sorted by construction. A vault can only close once both supporting piers exist.
export function bays(count:number){
  return Array.from({length:count},(_,i)=>{
    const start=10+i*1.12,crown=start+5.4
    return {start,crown,lock:crown+4.6,z:26-i*3.6}
  })
}
export function transport(prior:V,tangent:V,normal:V,turn:Quaternion){
  return normal.applyQuaternion(turn.setFromUnitVectors(prior,tangent)).normalize()
}
export function lane(index:number,count:number,phase:number,bend:number){
  const k=index%count,side=k%2?-1:1
  const depth=phase*43
  return {x:Math.sin(phase*6)*bend+side*(2.5+Math.floor(k/2)*1.13),z:4+depth}
}
