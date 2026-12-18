import {Vector3 as V} from 'three/webgpu'
export const pitch=.015
export const teeth=[32,20,16,28]
export function train(drive:number){
  const angles=[drive]
  for(let i=1;i<teeth.length;i++)angles.push((Math.PI-angles[i-1]*teeth[i-1])/teeth[i])
  return angles
}
// Four radial valley folds. Each half-sector keeps both edge lengths and a 45° corner.
export function crane(f:number,flap:number){
  const tips=[.58+flap,1.21,.58+flap,.54].map((e,i)=>{
    const a=e*f,az=Math.PI*.5*i
    return new V(Math.cos(az)*Math.cos(a),Math.sin(a),Math.sin(az)*Math.cos(a))
  })
  return tips.flatMap((v,i)=>{
    const w=tips[(i+1)%4],dot=Math.max(0,v.dot(w))
    const bisector=v.clone().add(w).normalize().multiplyScalar(1/Math.sqrt(1+dot))
    const valley=v.clone().cross(w).normalize().multiplyScalar(Math.sqrt(dot/(1+dot)))
    return [v.clone().multiplyScalar(Math.SQRT2),bisector.add(valley)]
  })
}
export type XY=[number,number]
export function cells(points:XY[]){
  return points.map(([x,y])=>{
    let poly:XY[]=[[-1,-1],[1,-1],[1,1],[-1,1]]
    for(const [a,b] of points){
      if(a===x&&b===y)continue
      const side=([u,v]:XY)=>(u-(x+a)/2)*(a-x)+(v-(y+b)/2)*(b-y)
      const next:XY[]=[]
      poly.forEach((p,i)=>{
        const q=poly[(i+1)%poly.length],s=side(p),t=side(q)
        if(s<=0)next.push(p)
        if((s<=0)!==(t<=0))next.push([p[0]+(q[0]-p[0])*s/(s-t),p[1]+(q[1]-p[1])*s/(s-t)])
      })
      poly=next
    }
    return poly
  })
}
