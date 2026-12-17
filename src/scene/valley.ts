import { decoded, plan, direct, highDetail } from '../loading/assets'
import * as T from 'three/webgpu'
import { reflector, mix, cameraPosition, equirectUV, vec2, positionWorld, positionLocal, vec3, sin, texture, uv } from 'three/tsl'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Batch, Sprays, TAU, V, polar, random, type Ground, type Maps, type Signals } from './common'

function woods(scene: T.Scene, maps: Maps, s: Signals, level: number, ground: Ground) {
  const rand = random(456)
  const trunks = new Batch(),
    stones = new Batch(),
    shoots = new Batch()
  const leaf = new T.MeshLambertNodeMaterial({
    map: maps.fir,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.42,
  })
  leaf.positionNode = positionLocal.add(
    vec3(sin(positionLocal.z.mul(0.71).add(s.clock.mul(0.69))).mul(0.025), 0, 0),
  )
  const treeForms = Array.from({ length: 5 }, (_, i) => {
    const sprays = new Sprays()
    for (let k = 0; k < 23; k++) {
      const y = 1 + k * 0.39
      const extent = (1 - y / 10.8) ** 0.76 * (1.55 + i * 0.19)
      for (let j = 0; j < 8; j++) {
        const a = k * 2.39 + j * 0.785 + rand(-0.24, 0.24)
        const len = extent * rand(0.66, 1.26)
        const tint = rand(0.55, 1.25)
        const o = polar(a, 0.02, y + rand(-0.24, 0.24))
        const dir = polar(a, len, rand(-0.7, 0.1) * len + 0.3)
        const side = polar(a + Math.PI / 2, len * 0.46, rand(-0.3, 0.3))
        sprays.add(
          o,
          dir,
          side,
          rand() > 0.42 ? 3 : 2,
          new T.Color(1.15, 1.35, 1.6).multiplyScalar(tint),
        )
        const bough = dir.clone().multiplyScalar(0.82)
        bough.y += 0.19
        sprays.add(o, bough, side.clone().multiplyScalar(0.72), 3, new T.Color(0.95, 1.18, 1.4))
        sprays.add(
          o,
          dir,
          new V(0.04, len * 0.28, 0.14),
          rand() > 0.35 ? 0 : 3,
          new T.Color(0.27, 0.44, 0.55),
        )
      }
    }
    return { geom: sprays.geometry(), sectors: Array.from({ length: 8 }, () => new Batch()) }
  })
  const place = (x: number, z: number, scale: number, y: number) => {
    const pos = new V(x, y - 0.48, z)
    const form = treeForms[Math.floor(rand(0, 5))]
    const sector = Math.floor(((Math.atan2(x, z) / TAU + 1) % 1) * 8)
    form.sectors[sector].put(
      pos,
      scale,
      scale * rand(0.87, 1.28),
      scale,
      new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), rand(0, TAU)),
    )
    trunks.rod(pos, pos.clone().add(new V(0, 9 * scale, 0)), 0.15 * scale)
  }
  for (let i = 0; i < 14 + Math.min(level, 2) * 2; i++) {
    const x = (rand() < .5 ? -1 : 1) * rand(24,53)
    const z = rand(-88,-35)
    const y = ground(x,z)
    if (y < 3.2) place(x,z,rand(.20,.34),y)
  }
  for (const { geom, sectors } of treeForms)
    for (const batch of sectors) if (batch.matrices.length) batch.add(scene, geom, leaf)
  for (let i = 0; i < 74; i++) {
    const p = polar(rand(0, TAU), rand(5, 12.5), 0)
    if (p.z > 0 || Math.abs(p.x) < 6) continue
    p.y = ground(p.x,p.z)
    if (p.y < -.02) continue
    const r = rand(0.11, 0.55)
    stones.put(p, r, r * rand(0.14, 0.68), r * 0.84)
    if (i % 4 === 0)
      for (let k = 0; k < 12; k++)
        shoots.rod(
          p,
          p.clone().add(polar(rand(0, TAU), rand(0.12, 0.35), rand(0.28, 0.95))),
          rand(0.007, 0.015),
        )
  }
  const wood = new T.MeshLambertMaterial({ color: 0x352f31 })
  trunks.add(scene, new T.CylinderGeometry(0.13, 1, 1, 6), wood)
  shoots.add(scene, new T.CylinderGeometry(0.05, 1, 1, 4), wood)
  stones.add(
    scene,
    new T.DodecahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ color: 0xb5c9e6, roughness: 0.84 }),
  )
}

async function mountains(level: number, path:string) {
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const { scene: ranges } = await decoded(path,data=>loader.parseAsync(data,''))

  ranges.traverse((object) => {
    if (object instanceof T.Mesh) {
      object.castShadow = false
      object.receiveShadow = level >= 2
      if (import.meta.env.DEV) {
        const mode = new URLSearchParams(location.search).get('terrain')
        if (mode === 'wire') object.material.wireframe = true
        if (mode === 'height' || mode === 'shore') {
          const debug = new T.MeshBasicNodeMaterial()
          debug.colorNode = mode === 'height'
            ? vec3(positionWorld.y.add(0.14).mul(0.09).add(0.15))
            : vec3(positionWorld.y.add(0.14).abs().smoothstep(0, 0.2).oneMinus(), 0.2, 0)
          object.material = debug
        }
      }
    }
  })

  ranges.updateMatrixWorld(true)
  return ranges
}

function lake(scene: T.Scene, maps: Maps, s: Signals, level: number, moon: T.Vector3) {
  const mat = new T.MeshBasicNodeMaterial({ fog: false })
  const water = new T.Mesh(new T.PlaneGeometry(100, 100), mat)
  water.name = 'Winter lake'
  water.rotation.x = -Math.PI / 2
  water.position.set(0, -0.14, 39)
  const mirror = reflector({ resolutionScale: [0.25, 0.36, 0.5, 0.65, 0.78][level], bounces: false })
  water.add(mirror.target)
  mat.addEventListener('dispose', () => mirror.dispose())

  const shore = texture(maps.shore, vec2(uv().x, uv().y.oneMinus()))
  const sdf = shore.r.mul(12).sub(2)
  const depth = shore.g.mul(6.68)
  const at = positionWorld.xz
  const frost = texture(maps.powder, at.mul(0.065)).r
  const ice = sdf.sub(frost.mul(2.6)).smoothstep(-0.9, 0.54).oneMinus()
  const wave = texture(maps.water, at.mul(vec2(0.18, 0.7)).add(s.clock.mul(0.022))).xy
    .add(texture(maps.water, at.mul(0.081).sub(s.clock.mul(0.013))).xy).sub(1)
    .mul(ice.oneMinus()).mul(sdf.smoothstep(0, 3))
  const normal = vec3(wave.x, 1, wave.y).normalize()
  const eye = cameraPosition.sub(positionWorld).normalize()
  const fresnel = eye.dot(normal).clamp().oneMinus().pow(5).mul(0.98).add(0.02)
  const glint = eye.dot(vec3(moon).negate().reflect(normal)).max(0).pow(180)
  mirror.uvNode = mirror.uvNode!.add(wave.mul(vec2(0.08, 0.24)))
  const bottom = mix(vec3(0.004, 0.013, 0.032), vec3(0.046, 0.107, 0.155), depth.mul(-2.2).exp())
  const surface = mix(bottom, mirror.rgb.add(glint.mul(0.6)), fresnel)
  mat.colorNode = mix(surface, vec3(0.17, 0.29, 0.42).mul(frost.add(0.38)), ice.mul(0.68))
  if (import.meta.env.DEV && ['height', 'wire', 'shore'].includes(new URLSearchParams(location.search).get('terrain') ?? '')) {
    mat.dispose()
    water.geometry.dispose()
  } else scene.add(water)
}

export async function valley(scene: T.Scene, maps: Maps, s: Signals, level: number, ground: Ground) {
  const clear = import.meta.env.DEV && new URLSearchParams(location.search).has('terrain')
  if (!clear) scene.fog = new T.FogExp2(0x344f70, 0.0056)
  scene.environment = maps.env
  scene.environmentIntensity = 0.26
  // Brightest pixel in Rogland Moonlit Night, in equirectangular coordinates.
  const moonDir = polar(Math.PI / 2 - TAU * (614 / 1024 - 0.5), 1, Math.tan(Math.PI * (0.5 - 170 / 512))).normalize()
  const skyMat = new T.MeshBasicNodeMaterial({ side: T.BackSide, fog: false, depthWrite: false })
  skyMat.positionNode = positionLocal.add(cameraPosition)
  const dir = positionWorld.sub(cameraPosition).normalize()
  const coord = equirectUV(dir)
  const distance = dir.distance(vec3(moonDir))
  const halo = distance.mul(-11).exp().mul(0.35).add(distance.smoothstep(0.006, 0.009).oneMinus().mul(8))
  const haze = dir.y.max(0).mul(-6.5).exp()
  const cloudUV = vec2(coord.x.mul(4).add(s.clock.mul(0.0016)), coord.y.mul(7))
  const wisps = texture(maps.powder, cloudUV).r.smoothstep(0.31, 0.85)
  const highSky = dir.y.smoothstep(0.035, 0.3)
  const stars = texture(maps.stars, coord).rgb.pow(1.46).mul(1.35).mul(wisps.mul(-0.74).add(1))
  const base = texture(maps.env, coord).rgb.mul(vec3(0.005, 0.012, 0.031))
  skyMat.colorNode = vec3(0.002, 0.004, 0.014)
    .add(vec3(0.107, 0.19, 0.35).mul(haze))
    .add(base.add(stars).mul(highSky))
    .add(vec3(0.55, 0.76, 1).mul(halo))
    .add(vec3(0.014, 0.022, 0.038).mul(wisps).mul(haze.add(0.21)))
    .add(vec3(0.031, 0.016, 0.006).mul(s.pulse.add(s.magic)).mul(haze))
  const sky = new T.Mesh(new T.SphereGeometry(102, 64, 32), skyMat)
  sky.renderOrder = -100
  scene.add(sky)
  const hemi = new T.HemisphereLight(0x99bfff, 0x334363, 0.74)
  const moon = new T.DirectionalLight(0xbcdcff, 1.53)
  moon.position.copy(moonDir).multiplyScalar(18)
  moon.castShadow = level >= 2
  Object.assign(moon.shadow.camera, { left: -10, right: 10, bottom: -10, top: 10, near: 0.1, far: 36 })
  moon.shadow.mapSize.setScalar(level >= 3 ? 2048 : 1024)
  moon.shadow.normalBias = 0.035
  const light = new T.PointLight(0xffbb60, 64, 12, 2)
  light.position.set(0, 2.1, 1)
  const rim = new T.PointLight(0xffcd85, 46, 9)
  rim.position.set(0, 7, -0.3)
  const spill = new T.PointLight(0xffcb88, 8, 6)
  spill.position.set(-1.6, 2.6, 4.7)
  scene.add(moon, hemi, light, rim, spill)
  if (level > 0 && !clear) {
    const fog = new T.SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    })
    const veil = uv().sub(0.5).length().mul(2).oneMinus().clamp().pow(2)
    const drifting = texture(
      maps.sky,
      uv()
        .mul(0.21)
        .add(vec3(s.clock.mul(0.003).sin(), 0.11, 0).xy),
    ).r
    fog.colorNode = vec3(0.29, 0.57, 1)
    fog.opacityNode = veil.mul(drifting.mul(0.35).add(0.043))
    for (let i = 0; i < 16; i++) {
      const patch = new T.Sprite(fog)
      patch.position.copy(polar((i * TAU) / 16, 13, 2.1 + Math.sin(i)))
      patch.scale.set(23, 5 + Math.cos(i) * 2, 1)
      scene.add(patch)
    }
  }
  const terrain=new T.Group()
  terrain.name='Copernicus Mont Blanc alpine ranges'
  scene.add(terrain)
  const full='alpine-ranges-'+(level<2?'low':'high')+'.glb'
  const ranges=await mountains(level,direct?full:plan.profile==='light'?'intro/pass.glb':'intro/alps.glb')
  terrain.add(ranges)
  let started=direct
  function release(root:T.Group){
    root.removeFromParent()
    root.traverse(o=>{
      if(o instanceof T.Mesh){
        o.geometry.dispose()
        for(const t of Object.values(o.material))if(t instanceof T.Texture)t.dispose()
        o.material.dispose()
      }
    })
  }
  woods(scene, maps, s, level, ground)
  lake(scene, maps, s, level, moonDir)
  return (near:number,upgrade:boolean) => {
    if(upgrade && highDetail() && !started){
      started=true
      void mountains(level,full).then(model=>{
        if(!terrain.parent)return release(model)
        terrain.add(model)
        release(ranges)
      }).catch(()=>console.warn('Base Alps retained'))
    }
    light.intensity = (1 - s.magic.value * 0.8) * s.lit.value * (114-73*near) + 32 * s.pulse.value
    spill.intensity = 4 + light.intensity * 0.063 + near*2
    rim.intensity = light.intensity * 0.78
  }
}
