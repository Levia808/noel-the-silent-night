import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three/webgpu'
import {defaults,experience,titles} from '../src/unwrapping/config.ts'
import {cells,crane,teeth,train} from '../src/unwrapping/geometry.ts'

test('each release is strict, bounded and has no content fields',()=>{
  for(const id of Object.keys(titles)){
    const config=defaults(id)
    assert.deepEqual(experience.parse(config),config)
    for(const bad of [{assetRelease:'external'},{implementationVersion:2},{params:{...config.params,body:'unsafe'}},
      {params:{...config.params,durationSec:31}},{params:{...config.params,musicId:'https://example.org'}}])
      assert.equal(experience.safeParse({...config,...bad}).success,false)
  }
})
test('portal rotation preserves rays and handedness',()=>{
  const q=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI/2)
  const eye=new Vector3(.26,.9,.72),target=new Vector3(-.2,0,0)
  const ray=target.clone().sub(eye).applyQuaternion(q)
  assert.ok(ray.distanceTo(target.applyQuaternion(q).sub(eye.applyQuaternion(q)))<1e-10)
  assert.ok(new Vector3(0,-1,0).applyQuaternion(q).distanceTo(new Vector3(0,0,-1))<1e-10)
})
test('all external gear pairs stay phased in opposite directions',()=>{
  for(let n=0;n<500;n++){
    const angles=train(n*.13)
    for(let i=1;i<angles.length;i++){
      assert.ok(Math.abs(angles[i]*teeth[i]+angles[i-1]*teeth[i-1]-Math.PI)<1e-10)
    }
  }
})
test('paper radial creases conserve perimeter and area through the entire fold and wing stroke',()=>{
  for(let i=0;i<=200;i++){
    const points=crane(i/200,.42*Math.sin(i/4))
    let area=0
    points.forEach((v,k)=>{
      const next=points[(k+1)%8]
      assert.ok(Math.abs(v.distanceTo(next)-1)<1e-7)
      area+=v.clone().cross(next).length()/2
    })
    assert.ok(Math.abs(area-4)<1e-7)
  }
})
test('crystal cells fill each side of the case and share internal edges',()=>{
  const faces=cells([[-.72,.23],[-.6,.68],[.81,.69],[.37,-.47],[-.3,-.56],[.01,.23]])
  const edges=new Map()
  let area=0
  for(const f of faces)f.forEach(([x,y],i)=>{
    const [u,v]=f[(i+1)%f.length]
    area+=(x*v-y*u)/2
    if((x===u&&Math.abs(x)===1)||(y===v&&Math.abs(y)===1))return
    const key=[x+u,y+v].map(k=>k.toFixed(7)).join()
    edges.set(key,1+(edges.get(key)??0))
  })
  assert.ok(Math.abs(area-4)<1e-8)
  for(const count of edges.values())assert.equal(count,2)
})
