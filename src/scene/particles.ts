import * as T from 'three/webgpu'
import {
  Fn,
  sin,
  cos,
  vec3,
  float,
  mix,
  instancedBufferAttribute,
  instanceIndex,
  storage,
  uv,
  smoothstep,
  cameraPosition,
  vec2,
} from 'three/tsl'
import { Batch, V, random, type Signals } from './common'
import { starGeometry } from './fir'

export function particles(
  scene: T.Scene,
  s: Signals,
  level: number,
  computeGPU: boolean,
  samples: T.Vector3[],
  surfaces:T.BufferGeometry[],
  lights: T.Vector3[],
) {
  const rand = random(914)
  const { clock: t, magic: m, lit, pulse } = s
  const dustCount = [8500, 16000, 31000, 60000, 96000][level]
  const snowCount = [3200, 6200, 12500, 19000, 29000][level]
  const radius = uv().sub(0.5).length().mul(2).clamp()
  const disk = float(1).sub(radius.smoothstep(0.22, 1))
  const halo = float(1).sub(radius).pow(3.2)
  function sprites(
    count: number,
    pos: T.Node<'vec3'>,
    scale: T.Node,
    color: T.Node<'vec3'>,
    opacity: T.Node<'float'>,
  ) {
    const material = new T.SpriteNodeMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    material.positionNode = pos
    material.scaleNode = scale
    material.colorNode = color
    material.opacityNode = opacity
    const cloud = new T.Sprite(material)
    cloud.count = count
    cloud.frustumCulled = false
    scene.add(cloud)
    return cloud
  }
  function positions(count: number, get: (i: number) => T.Vector3) {
    const data = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) get(i).toArray(data, i * 3)
    return instancedBufferAttribute<'vec3'>(new T.InstancedBufferAttribute(data, 3), 'vec3')
  }
  const seed = positions(snowCount, () => new V(rand(-24, 24), rand(0, 22), rand(-18, 30)))
  const factor = sin(seed.z.mul(32.65)).mul(0.5).add(0.5)
  const time = t.mul(factor.mul(0.6).add(0.33))
  const y = seed.y.sub(time).mod(22)
  const flake = vec3(
    seed.x.add(time.mul(0.23).add(seed.z).sin().mul(2)).add(sin(time.mul(1.7).add(seed.x)).mul(0.31)),
    y,
    seed.z.add(sin(y.mul(0.56).add(seed.x)).mul(0.42)),
  )
  const dist = cameraPosition.sub(flake).length()
  const blur = float(1).sub(dist.smoothstep(0, 3))
  const intensity = float(1)
    .sub(dist.smoothstep(10, 33))
    .mul(dist.smoothstep(0.1, 2.4))
    .mul(factor.mul(0.55).add(0.12))
  const snow = sprites(
    snowCount,
    flake,
    vec2(
      factor.mul(0.037).add(0.012).add(blur.mul(0.081)),
      factor.mul(0.051).add(0.026).add(blur.mul(0.081)),
    ),
    mix(vec3(1.6, 0.96, 0.43), vec3(0.69, 0.84, 1), flake.xz.length().smoothstep(2, 7)),
    disk.mul(intensity).mul(cameraPosition.length().smoothstep(6,12).mul(.9).add(.1)),
  )
  snow.material.rotationNode = seed.x.add(time)
  const bulb = positions(lights.length, (i) => lights[i])
  const glowPower = sin(bulb.x.mul(41).add(t.mul(1.23)))
    .mul(0.17)
    .add(0.84)
  const visible = smoothstep(m.mul(15).sub(1.28), m.mul(15).sub(0.79), bulb.y)
  sprites(
    lights.length,
    bulb,
    glowPower.mul(0.49),
    vec3(1.9, 0.64, 0.12).mul(lit).mul(visible),
    halo.mul(glowPower).mul(0.54),
  )

  // Uniform barycentric coordinates on actual fir fans and the closed gift meshes.
  const pointOn=(geo:T.BufferGeometry)=>{
    const idx=geo.index, pos=geo.attributes.position
    const a=3*Math.floor(rand(0,(idx?.count??pos.count)/3))
    const vertex=(i:number)=>new V().fromBufferAttribute(pos,idx?idx.getX(a+i):a+i)
    return vertex(0).lerp(vertex(1).lerp(vertex(2),rand()),Math.sqrt(rand()))
  }
  const targetData=new Float32Array(dustCount*3)
  const targetAttribute=new T.InstancedBufferAttribute(targetData,3)
  const destination=instancedBufferAttribute<'vec3'>(targetAttribute,'vec3')
  const original=targetData.slice()
  for(let i=0;i<dustCount&&surfaces.length>=3;i++){
    const part=i%10<4?surfaces.length-1:1+i%(surfaces.length-2)
    pointOn(surfaces[part]).toArray(original,i*3)
  }
  targetData.set(original)
  // An analytic vector field. Both backends evaluate the same path from each original twig.
  const source = new Float32Array(dustCount * 4)
  for (let i = 0; i < dustCount; i++) {
    const a = 2 * Math.floor(rand(0, samples.length * 0.5))
    const p = i%5 && surfaces.length ? pointOn(surfaces[0]) : samples[a].clone().lerp(samples[a + 1], rand())
    source.set(
      [p.x + rand(-0.14, 0.14), p.y + rand(-0.13, 0.13), p.z + rand(-0.14, 0.14), rand(0, 64)],
      4 * i,
    )
  }
  function field(seed: T.Node<'vec4'>) {
    const v = seed.xyz
    const k = seed.w
    const released = m.mul(15).sub(v.y).smoothstep(0.15, 2.7)
    const phase = t.mul(0.33).add(k)
    const stream = v.y.mul(1.27).add(t.mul(0.53)).add(v.x.mul(0.44))
    const spin = released.mul(k.mul(0.009).add(stream))
    const stretch = released.mul(sin(stream.mul(2)).mul(0.38).add(1.12)).add(1)
    const x = v.x.mul(cos(spin)).sub(v.z.mul(sin(spin)))
    const z = v.x.mul(sin(spin)).add(v.z.mul(cos(spin)))
    const motion = vec3(
      sin(phase).mul(0.64).add(cos(stream).mul(1.66)),
      sin(phase.mul(0.66)).mul(0.58).add(sin(stream).mul(0.73)).add(0.98),
      cos(phase).mul(0.75).add(sin(stream).mul(1.66)),
    )
    const offset = v.sub(s.touch)
    const impulse = offset.mul(pulse.mul(1.6).div(offset.dot(offset).add(0.22)))
    return vec3(x.mul(stretch), v.y, z.mul(stretch)).add(motion.mul(released)).add(impulse)
  }
  let compute: T.ComputeNode | undefined
  const attr = instancedBufferAttribute<'vec4'>(new T.InstancedBufferAttribute(source, 4), 'vec4')
  let dustPosition = field(attr)
  if (computeGPU) {
    const origin = storage(new T.StorageInstancedBufferAttribute(source, 4), 'vec4', dustCount)
    const target = storage(new T.StorageInstancedBufferAttribute(dustCount, 3), 'vec3', dustCount)
    compute = Fn(() => {
      target.element(instanceIndex).assign(field(origin.element(instanceIndex)))
    })().compute(dustCount)
    dustPosition = target.toAttribute()
  }
  const twinkle = sin(attr.w.add(t.mul(1.61)))
    .mul(0.48)
    .add(0.53)
  const fade = m.mul(15).sub(attr.y).smoothstep(-0.8, 1).max(pulse.mul(0.56))
  // Lower paper faces arrive before the elevated bow. Vary arrival within each surface.
  const build = s.gather.sub(destination.y.mul(.125)).sub(sin(attr.w).mul(.025)).smoothstep(.026,.76)
  const winding = attr.w.add(s.gather.mul(7.4))
  const radiusAt = build.mul(build.oneMinus()).mul(5)
  const convergence=mix(dustPosition,s.vessel.add(destination.mul(s.size)),build)
    .add(vec3(sin(winding),sin(attr.w.mul(3)).mul(.42),cos(winding)).mul(radiusAt))
  const dust = sprites(
    dustCount,
    convergence,
    twinkle.pow(3).mul(0.043).add(0.016),
    vec3(3.8, 1.54, 0.32).mul(twinkle),
    disk.mul(fade).mul(s.dustPower),
  )
  const flowCount = 1200 + level * 550
  const tail = positions(flowCount, () => new V(rand(), rand(), rand()))
  const path = tail.x.add(t.mul(0.038)).fract()
  const angle = path.mul(18.86).add(t.mul(0.31)).add(tail.z.mul(0.37))
  const width = float(1).sub(path).mul(4.7).add(tail.y.mul(0.57))
  const spiral = vec3(
    sin(angle).mul(width),
    path.mul(12.55).add(0.55).add(tail.y.mul(0.53)),
    cos(angle).mul(width),
  )
  const strength = sin(path.mul(38).sub(t.mul(3)))
    .add(1)
    .mul(0.46)
    .add(0.12)
  sprites(
    flowCount,
    spiral,
    tail.z.mul(0.047).add(0.012),
    vec3(4, 1.79, 0.4).mul(strength),
    disk.mul(lit).mul(tail.y).mul(pulse.add(0.64)).mul(s.gather.oneMinus()),
  )

  const sparks = level < 2 ? 190 : 470
  const point = positions(sparks, () => new V(rand(), rand(), rand()))
  const rise = point.x.add(s.giftTime.mul(point.y.mul(0.21).add(0.17))).fract()
  const orbitAngle = rise.mul(6).add(point.z.mul(6.283))
  const spread = point.y.mul(0.4).add(0.07).mul(rise.mul(2).add(0.35))
  const local = vec3(cos(orbitAngle).mul(spread), rise.mul(1.48), sin(orbitAngle).mul(spread))
  const plume = sprites(sparks, s.giftOrigin.add(local), point.z.mul(0.014).add(0.004),
    vec3(5, 2.45, 0.62), disk.mul(s.giftDust).mul(rise.oneMinus()))
  const crown = new T.Group()
  crown.position.y = 13.08
  scene.add(crown)
  const crystal = new T.MeshPhysicalMaterial({
    color: 0xffe6a3,
    emissive: 0xffaf39,
    emissiveIntensity: 2,
    metalness: 0.73,
    roughness: 0.19,
  })
  const star = new T.Mesh(starGeometry(), crystal)
  star.scale.set(0.82, 1.04, 0.69)
  crown.add(star)
  const frame = new T.MeshStandardMaterial({ color:0xffd294, roughness:0.21, metalness:0.84, emissive:0x613008 })
  const facet = new T.MeshPhysicalMaterial({color:0xffedbb, roughness:.095, thickness:.16, ior:1.55,
    transmission:level>1?.66:0, metalness:.16, clearcoat:1})
  const rays = new Batch()
  const bevel = new Batch()
  for(let i=0;i<16;i++){
    const tip = (k:number) => {
      const r = k%2 ? .14 : k%4 ? .51 : .78
      return new V(Math.sin(k*Math.PI/8)*r,Math.cos(k*Math.PI/8)*r,.062)
    }
    bevel.rod(tip(i),tip(i+1),.012)
    const p = tip(i)
    rays.put(p,.021,.036,.022)
  }
  bevel.add(crown,new T.CylinderGeometry(1,1,1,10),frame)
  rays.add(crown,new T.OctahedronGeometry(1,1),facet)
  const jewel = new T.Mesh(new T.IcosahedronGeometry(.245,1),facet)
  crown.add(jewel)
  const ring = new T.TorusGeometry(0.61, 0.008, 10, 112)
  for (let i = 0; i < 3; i++) {
    const orbit = new T.Mesh(ring, frame)
    orbit.rotation.set(0.55 * i, 0.72 * i, 0)
    crown.add(orbit)
  }
  const core = new T.Mesh(
    new T.IcosahedronGeometry(0.126, 2),
    new T.MeshBasicMaterial({ color: new T.Color(9, 7, 3) }),
  )
  crown.add(core)
  const starlight = lit.mul(s.starPower).mul(cameraPosition.sub(vec3(0,s.starY,0)).length().smoothstep(4,18).mul(.88).add(.12)).mul(float(1).sub(m.mul(0.9))).mul(pulse.add(1))
  sprites(1, vec3(0, s.starY, 0), float(5), vec3(1.17, 0.54, 0.11).mul(starlight), halo)
  for (const size of [vec2(4.8, 0.11), vec2(0.1, 5.1)])
    sprites(1, vec3(0, s.starY, 0), size, vec3(4, 2, 0.56).mul(starlight), halo)
  const grain = positions(470, () => new V(rand(0, 6.28), rand(0.4, 1.5), rand(-0.66, 0.66)))
  const theta = grain.x.add(t.mul(0.49))
  sprites(
    470,
    vec3(cos(theta).mul(grain.y), theta.sin().mul(grain.z).add(s.starY), sin(theta).mul(grain.y)),
    grain.y.mul(0.036),
    vec3(4, 2, 0.56).mul(starlight),
    disk,
  )
  return {
    target(root?:T.Object3D){
      const meshes:T.Mesh[]=[]
      root?.updateMatrixWorld(true)
      root?.traverseVisible(o=>{if(o instanceof T.Mesh&&!(o instanceof T.InstancedMesh)&&o.geometry.attributes.position?.count>=3)meshes.push(o)})
      if(!meshes.length)targetData.set(original)
      else for(let i=0;i<dustCount;i++){
        const m=meshes[i%meshes.length]
        pointOn(m.geometry).applyMatrix4(m.matrixWorld).toArray(targetData,i*3)
      }
      targetAttribute.needsUpdate=true
    },
    count: snowCount + dustCount + flowCount + lights.length + 471,
    update(r: T.WebGPURenderer, camera: T.Camera) {
      plume.visible = s.giftDust.value > 0
      crown.position.y=s.starY.value
      crown.rotation.y =
        Math.atan2(camera.position.x, camera.position.z) + 0.38 * Math.sin(t.value * 0.52)
      crown.rotation.z = Math.sin(t.value * 0.34) * 0.14
      crown.scale.setScalar((0.36 + 0.64 * lit.value * (1 - 0.82 * m.value))*Math.min(2.15,s.starPower.value))
      crystal.emissiveIntensity = lit.value * (2 + 3 * pulse.value)
      dust.visible = s.dustPower.value>0 && (m.value > 0.002 || pulse.value > 0.01)
      if (dust.visible && compute) r.compute(compute)
    },
    dispose() {
      compute?.dispose()
    },
  }
}
