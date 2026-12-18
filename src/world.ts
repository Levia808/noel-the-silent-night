import { highDetail, direct, plan } from './loading/assets'
import { initial } from './secret/schema'
import { stage } from './unwrapping/stage'
import { ritual, type Frame } from './secret/ritual'
import { bough, detailCache } from './scene/detail'
import { envelope } from './scene/envelope'
import { Visit, openingTime } from './visit'
import { shotAt, upcoming, unwrapStart } from './shots'
import { gifts } from './scene/gifts'
import * as T from 'three/webgpu'
import { device, cinema } from './renderer'
import { heightField, signals, textures } from './scene/common'
import { valley } from './scene/valley'
import { fir } from './scene/fir'
import { particles } from './scene/particles'
import { Director } from './camera'
import { Adaptive, type Story } from './story'

export async function world(
  story: Story,
  quality: number,
  gl: boolean,
  lost: () => void,
  cameraView?: Director,
) {
  const renderer = await device(gl)
  performance.mark('renderer-ready')
  const gpu = 'isWebGPUBackend' in renderer.backend
  const context = renderer.getContext() as WebGL2RenderingContext
  const limit = gpu
    ? (renderer.backend as unknown as { device: { limits: { maxTextureDimension2D: number } } }).device
        .limits.maxTextureDimension2D
    : Math.min(
        context.getParameter(context.MAX_TEXTURE_SIZE),
        context.getParameter(context.MAX_RENDERBUFFER_SIZE),
      )
  renderer.onDeviceLost = lost
  const canvas = renderer.domElement
  const level = quality < 0 ? (innerWidth < 720 ? 1 : gpu ? 3 : 2) : quality
  canvas.dataset.quality = String(level)
  renderer.shadowMap.enabled = level >= 2
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    s = signals(),
    [maps, ground] = await Promise.all([textures(), heightField()])
  const detailMaps = detailCache(renderer, level)
  const environment = await valley(scene, maps, s, level, ground)
  const { tree, lights, macro, samples } = fir(scene, maps, s, level)
  macro.z += .91
  const [branch,presents] = await Promise.all([
    bough(renderer,scene,tree,macro,level,maps.powder), plan.withoutGifts ? null : gifts(scene, maps, ground, detailMaps)
  ]).catch(error=>{renderer.dispose();throw error})
  performance.mark('critical-decode-ready')
  const trunk = tree.getObjectByName('Bark') as T.Mesh<T.CylinderGeometry,T.MeshStandardNodeMaterial>
  const loadBark = async () => {
    const [color,normal,height] = await Promise.all([detailMaps.map('pine',true),detailMaps.map('pine-normal'),detailMaps.map('pine-height')])
    for(const t of [color,normal,height]) t.repeat.set(2,7)
    const m=trunk.material
    m.map=color
    m.normalMap=normal
    m.bumpMap=null
    m.color.setHex(0x986955)
    m.displacementMap=height
    m.displacementScale=.038
    m.displacementBias=-.02
    m.needsUpdate=true
  }
  let barkStarted=false, giftStarted=false
  const camera = cameraView ?? new Director(story, macro, ground)
  camera.setMacro(macro)
  if(presents) camera.setGift(presents.entries[0].model.position)
  const demonstration=new Visit()
  demonstration.begin('stardust',false)
  const close = tree.getObjectByName('Close needles')!
  const sprays=tree.getObjectByName('Distant sprays')!
  const fx = particles(scene, s, level, gpu, samples, [(sprays as T.Mesh).geometry,...(presents?.entries[0].meshes.map(m=>m.geometry)??[])], lights)
  const opening=stage(scene,camera.camera,renderer,level,fx,presents?.cloth.make)
  const post = cinema(renderer, scene, camera.camera)
  const visit = new Visit()
  const original:Frame={visual:initial().visual,film:0,open:0,time:0,turn:0,zoom:1}
  let stationery: Awaited<ReturnType<typeof envelope>> | undefined
  let pending: ReturnType<typeof envelope> | undefined
  let disposed = false
  async function loadLetter() {
    if (stationery) return
    pending ??= envelope(scene, maps, detailMaps)
    try {
      stationery = await pending
      if (disposed) {
        stationery.dispose()
        releaseScene()
      }
    } finally { pending = undefined }
  }
  const adaptive = new Adaptive()
  let previousAspect = 0
  const controls = { ratio: 0, exposure: 1, grade: 0, glow: true }
  let privateScene:ReturnType<typeof ritual>|undefined
  function render(dt: number, card = false, exportSize = 0, secret?:Frame) {
    if(!secret&&visit.original&&!visit.greeting){
      secret=original
      original.film=Math.min(26,visit.time)
      original.open=Math.max(0,visit.time-26)
      original.time=visit.elapsed
      original.turn=visit.spin
    }
    const aspect = controls.ratio || innerWidth / innerHeight
    const maxLength = Math.min(limit, [1200, 1640, 2180, 2920, 4096][level])
    const cssWidth = Math.min(innerWidth, innerHeight * aspect)
    const ratio =
      Math.min(
        devicePixelRatio * (level >= 2 ? 1.22 : 1),
        maxLength / Math.max(cssWidth, cssWidth / aspect),
      ) * adaptive.scale
    const w = exportSize
      ? Math.min(limit, exportSize) * Math.min(1, aspect)
      : cssWidth * ratio
    const width = Math.round(w / 2) * 2,
      height = Math.round(w / aspect / 2) * 2
    if (width !== canvas.width || height !== canvas.height) {
      renderer.setSize(width, height, false)
    }
    if (canvas.style.width !== cssWidth + 'px' || previousAspect !== aspect) {
      canvas.style.width = cssWidth + 'px'
      canvas.style.height = cssWidth / aspect + 'px'
    }
    if(highDetail() && !document.hidden) {
      const lead=plan.rate?Math.min(14,3000000/plan.rate):6
      if(!barkStarted && (direct || story.t>=21-lead || !story.auto || visit.active)){
        barkStarted=true
        void loadBark().catch(()=>console.warn('Base bark retained'))
      }
      if(presents && !giftStarted && (direct || secret || visit.active || !story.auto || story.t>=32-lead)){
        giftStarted=true
        void presents.enhance().then(()=>performance.mark('shot-hero-ready')).catch(()=>console.warn('Base silk retained'))
      }
    }
    const director=secret?secret.show:visit.greeting?undefined:visit.show
    const independent=director?.config.schemaVersion===2?director.config:undefined
    const ritualFrame=independent?undefined:secret
    if(ritualFrame&&presents)privateScene??=ritual(scene,camera.camera,presents,s,level,maps.powder)
    if(!ritualFrame)privateScene?.reset()
    const film=!secret && story.auto && !story.quiet && !visit.active && !card
    const shot=shotAt(story.t)
    const unwrap=film && (shot.id==='unwrap'||shot.id==='satin'||upcoming(story.t,'gift'))
    demonstration.elapsed= Math.max(0,story.t-unwrapStart+1.45)
    demonstration.time=Math.min(openingTime,demonstration.elapsed)
    if(!(secret?secret.show:!visit.greeting&&visit.show))opening.stop()
    const detail = ritualFrame?undefined:presents?.update(unwrap?demonstration:visit, s, aspect)
    const missing=film && ((!presents && shot.anchor==='gift') || (!branch && shot.anchor==='branch'))
    const view = ritualFrame&&privateScene?privateScene.render(ritualFrame,aspect):camera.frame(aspect, dt, previousAspect !== aspect || !!exportSize, card || missing, card || unwrap ? undefined : detail, visit.greeting)
    const shotView=opening.draw(visit,secret,secret?presents?.entries[0].model:presents?.entries.find(g=>g.id===visit.gift)?.model)
    if(shotView?.direct)return
    if(shotView){
      s.giftDust.value=0
      view.depth=!!independent&&level>1&&shotView.focus<5.5
      if(independent){
        view.focus=shotView.focus
        view.aperture=independent.params.aperture
      }
    }
    stationery?.update(visit, camera.camera, presents?.letter)
    if (branch) branch.update(camera.camera,height,story.auto && upcoming(story.t,'branch'),film && shot.anchor==='branch',(secret?s.magic.value:story.magic)>.21)
    sprays.visible=!(film && shot.anchor==='branch' && branch)
    previousAspect = aspect
    close.visible = camera.camera.position.length() < 15 || level === 4
    if(!secret){
    s.clock.value = story.clock + (story.quiet ? 0 : visit.elapsed)
    s.magic.value = story.magic * (1-visit.focus)
    s.lit.value = Math.max(story.light,visit.focus*.8)
    s.pulse.value = story.pulse + visit.pulse
    }
    if(independent&&director){
      s.clock.value=director.clock+director.opening
      s.magic.value=s.gather.value=0
      s.lit.value=1;s.pulse.value=.06
    }
    tree.visible = s.magic.value < 1
    renderer.toneMappingExposure = controls.exposure*(independent?.params.exposure??1)
    post.tint.value.fromArray(
      [
        [1, 1, 1],
        [1.16, 1, 0.88],
        [0.82, 1.01, 1.22],
      ][controls.grade],
    )
    post.focus.value = view.focus
    post.aperture.value = view.aperture??camera.aperture
    environment(Math.min(1,Math.max(0,(10-camera.camera.position.length())/3)),story.t>1 || !story.auto || !!secret)
    fx.update(renderer, camera.camera)
    post.render(view.depth && !visit.greeting, controls.glow && level > 0)
  }
  function touch(x: number, y: number, interactive: boolean) {
    const rect = canvas.getBoundingClientRect()
    const ndc = new T.Vector2(
      ((x - rect.left) / rect.width) * 2 - 1,
      1 - ((y - rect.top) / rect.height) * 2,
    )
    const ray = new T.Raycaster()
    ray.setFromCamera(ndc, camera.camera)
    const gift = interactive && presents?.pick(ray)
    if (gift) return gift
    const target = new T.Vector3()
    ray.ray.at(Math.max(1, camera.camera.position.length() - 2.5), target)
    s.touch.value.copy(target)
    story.burst()
  }
  function releaseScene() {
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
        obj.geometry.dispose()
        for (const m of [obj.material].flat()) {
          if (m instanceof T.MeshStandardMaterial) {
            m.map?.dispose()
            m.normalMap?.dispose()
            m.roughnessMap?.dispose()
          }
          m.dispose()
        }
        if (obj instanceof T.InstancedMesh) obj.dispose()
      }
      if (obj instanceof T.Light) obj.dispose()
    })
    scene.clear()
  }
  function dispose() {
    disposed = true
    if(branch) branch.dispose()
    opening.dispose()
    privateScene?.dispose()
    detailMaps.dispose()
    releaseScene()
    stationery?.dispose()
    Object.values(maps).forEach((t) => t.dispose())
    presents?.dispose()
    fx.dispose()
    post.dispose()
    renderer.dispose()
    canvas.remove()
  }
  return {
    visit,
    loadLetter,
    presents,
    canvas,
    renderer,
    render,
    touch,
    camera,
    level,
    adaptive,
    controls,
    gpu,
    dispose,
    count: fx.count,
    async refine(){
      try{
        const full=await textures()
        for(const [key,map] of Object.entries(full)){
          if(!disposed && !['water','shore'].includes(key)){
            const old=maps[key as keyof typeof maps]
            old.dispose()
            old.image=map.image
            old.needsUpdate=true
          }
          map.dispose()
        }
      }catch{console.warn('Keeping the lightweight sky and forest')}
    },
  }
}
export type World = Awaited<ReturnType<typeof world>>
