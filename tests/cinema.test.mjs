import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Quaternion,Vector3 as V} from 'three/webgpu'
import {shotAt,tracks} from '../src/unwrapping/shots.ts'
import {bays,lane,through,transport} from '../src/unwrapping/motion.ts'
import {films,defaults,experience} from '../src/unwrapping/config.ts'

test('all director tracks are seekable at 24fps and frame the final carrier',()=>{
  assert.deepEqual(Object.keys(tracks),films.slice(1))
  for(const [id,keys] of Object.entries(tracks)){
    const end=keys.at(-1)[0],names=new Set()
    for(const [t,name] of keys){
      if(name)names.add(name)
      const frame=shotAt(id,t)
      assert.ok(frame.fov>=20&&frame.fov<=68)
      assert.ok(new V(...frame.eye).distanceTo(new V(...frame.focus))>1.8)
    }
    assert.ok(names.size>=6)
    const snapshots=[]
    for(let i=0;i<end*24;i++){
      const frame=shotAt(id,i/24)
      assert.ok([...frame.eye,...frame.focus,frame.fov].every(Number.isFinite))
      snapshots.push(frame)
    }
    for(let i=end*24-1;i>=0;i--)assert.deepEqual(shotAt(id,i/24),snapshots[i])
    assert.deepEqual(shotAt(id,end).focus,[0,1.65,id==='thousand-lights'?26:10])
    const c=defaults(id)
    assert.equal(c.params.cut,'director')
    for(const params of [{mix:2},{emphasis:6},{lens:0},{accent:-.5},{cut:'untrusted'}])
      assert.ok(!experience.safeParse({...c,params:{...c.params,...params}}).success)
  }
})
test('portal inverse preserves handedness for translated tilted frames',()=>{
  const a=new Matrix4().makeRotationY(.52).setPosition(0,3,-4)
  const b=new Matrix4().makeRotationX(-.2).setPosition(6,.4,8)
  const v=new V(2,.12,21)
  assert.ok(Math.abs(through(a,b).determinant()-1)<1e-8)
  assert.ok(v.clone().applyMatrix4(through(a,b)).applyMatrix4(through(b,a)).distanceTo(v)<1e-8)
})
test('silk frames remain perpendicular through a changing curve',()=>{
  const normal=new V(0,1,0),prior=new V(1,0,0),q=new Quaternion()
  for(let i=0;i<2400;i++){
    const tangent=new V(1,Math.sin(i*.01),Math.sin(i*.023)).normalize()
    transport(prior,tangent,normal,q)
    assert.ok(Math.abs(tangent.dot(normal))<1e-8)
    assert.ok(Math.abs(normal.length()-1)<1e-8)
    prior.copy(tangent)
  }
})
test('piers precede vaults, aisle stays clear and neighboring light lanes are separate',()=>{
  for(const {z,start,crown,lock} of bays(6)){
    assert.ok(start<crown&&crown<lock&&lock<28)
    for(let t=28;t<=44;t+=.1){
      const {eye:[x,,depth]}=shotAt('winter-cathedral',t)
      if(Math.abs(depth-z)<1)assert.ok(Math.abs(x)<3)
    }
  }
  for(const count of [14,32])for(let t=0;t<1;t+=.01){
    const row=Array.from({length:count},(_,i)=>lane(i,count,t,2).x).sort((a,b)=>a-b)
    for(let i=1;i<count;i++)assert.ok(row[i]-row[i-1]>1)
  }
})
