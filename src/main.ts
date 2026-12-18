import './style.css'
import { prologue } from './loading/prologue'
import { cacheSize, plan, publicMirror } from './loading/assets'
import { forget } from './secret/transport'
import { unwrapStart } from './shots'
import { Story, duration, cuts } from './story'
import { blank, decode, encode, greeting, type Language } from './card'
import { translate, type Key } from './i18n'
import { el, input, mount, localize, icon } from './ui'
import { Sound } from './audio'
import { lettering, picture, record } from './capture'
import { navigation } from './input'
import { letterTime, foley } from './visit'
import type { GiftId } from './scene/gifts'
import type { World } from './world'

import {entry,readSecret} from './secret/entry'
import {play} from './secret/player'

let prefill=readSecret()
let privateFilm:ReturnType<typeof play>|undefined
mount()
const story = new Story(),
  sound = new Sound(() => notify('musicError'))
const params = new URLSearchParams(location.search)
let w: World | undefined,
  unbind = () => {},
  panel = '',
  card = blank(),
  lang: Language = 'en',
  quality = -1
let toast = 0,
  stopRecording: (() => void) | undefined
const text = (k: Key) => translate(lang, k)
function notify(key: Key) {
  el('toast').hidden = false
  el('toast').textContent = text(key)
  clearTimeout(toast)
  toast = window.setTimeout(() => (el('toast').hidden = true), 3500)
}
function handle(error: unknown) {
  console.error(error)
  notify('failed')
}
function read() {
  try {
    const hash = location.hash || localStorage.getItem('noel.wish')
    card = hash ? decode(hash) : blank(lang)
    if (location.hash) lang = card.lang
  } catch {
    card = blank(lang)
    notify('invalid')
  }
  for (const field of ['to', 'from', 'message', 'language', 'paper'] as const)
    input(field).value =
      field === 'language'
        ? card.lang
        : field === 'paper'
          ? String(Number(card.style === 'silver'))
          : card[field]
  input('message').placeholder = greeting(blank(card.lang))
}
try {
  if (localStorage.getItem('noel.lang') === 'zh') lang = 'zh'
  const q = Number(localStorage.getItem('noel.quality') ?? -1)
  if (Number.isInteger(q) && q >= 0 && q < 5) quality = q
} catch {
  notify('failed')
}
read()
localize(lang)
story.quiet = matchMedia('(prefers-reduced-motion: reduce)').matches
if (location.hash) story.seek(duration)
input('visitQuality').value = input('quality').value = String(quality + 1)
input('quiet').checked = story.quiet
input('glow').checked = true
const sheet = document.createElement('canvas')
sheet.id = 'lettering'
sheet.hidden = true
el('hud').prepend(sheet)
let lastSheet = ''
function refreshCard() {
  const show = panel === 'card' || (!w?.visit.active && !panel && story.auto && story.t === duration)
  sheet.hidden = !show
  if (!show) {
    lastSheet = ''
    return
  }
  const key = JSON.stringify([card, innerWidth, innerHeight, panel])
  if (lastSheet === key) return
  sheet.width = innerWidth * 2
  sheet.height = innerHeight * 2
  sheet.ariaLabel = [card.to, greeting(card), card.from].join(' ')
  sheet.role = 'img'
  lettering(sheet, card, panel === 'card')
  lastSheet = key
}
function photoState(world:World) {
  const { angle, distance, height, aim, fov, focus, depth, aperture } = world.camera
  const camera = { angle, distance, height, aim, fov, focus, depth, aperture }
  const controls = { ...world.controls }
  const timeline = { ...story }
  return (view: World) => {
    Object.assign(view.camera, camera)
    Object.assign(view.controls, controls)
    Object.assign(story, timeline)
    input('depth').checked = depth
    input('grade').value = String(controls.grade)
    input('exposure').value = String(controls.exposure)
    input('aperture').value = String(aperture)
  }
}
let restorePhoto: ReturnType<typeof photoState> | undefined
function panelView(name = '') {
  if (panel === 'photo' && name !== 'photo' && w) {
    stopRecording?.()
    restorePhoto?.(w)
    restorePhoto = undefined
    w.controls.ratio = 0
    input('format').value = '0'
  }
  if (name === 'photo' && panel !== name && w) restorePhoto = photoState(w)
  panel = name
  document.body.classList.toggle('editing', name === 'card' && !!w?.visit.greeting)
  el('panel').hidden = !name
  for (const [a, b] of Object.entries({ photo: 'camera', card: 'letter', settings: 'prefs', gifts: 'collection' })) {
    el(b).hidden = a !== name
    el(a).classList.toggle('active', name === a)
  }
  if (name === 'gifts') {
    const library=el('library') as HTMLSelectElement
    const found=discovered
    library.replaceChildren(new Option(lang==='zh'?'随礼物播放 · 已发现 '+found.size+'/5':'Gift default · Discovered '+found.size+'/5',''),
      ...[...found].map(id=>new Option(titles[id][lang==='zh'?0:1],id)))
    for (const id of Object.keys(giftTitles) as GiftId[]) el(giftTitles[id]).classList.toggle('opened',opened.has(id))
  }
  if (name) {
    el('heading').textContent = text(name as Key)
    el('panel').scrollTop = 0
    el('close').focus({ preventScroll: true })
  }
  if (name === 'photo' && w) {
    w.camera.explore()
    input('focus').value = String(w.camera.focus)
    input('fov').value = String(w.camera.fov)
  }
  if (name === 'card' && w?.visit.greeting) w.visit.editing = true
  refreshCard()
}
function explore() {
  if (panel === 'card') panelView()
  w?.camera.explore()
}
function toggle() {
  const hidden = (el('hud').hidden = !el('hud').hidden)
  el('wash').hidden = hidden
  el('reveal').hidden = !hidden
}
function movie(seconds: number) {
  panelView()
  story.quiet = input('quiet').checked = false
  story.seek(seconds)
  story.paused = false
}
function finale() {
  movie(cuts[3])
}
function magic() {
  explore()
  story.dissolve(!story.scatter)
}
function pause() {
  story.paused = !story.paused
}
function click(id: string, fn: () => void | Promise<void>) {
  el(id).onclick = () => Promise.resolve().then(fn).catch(handle)
}
const giftTitles = {
  stardust:'stardust', crystal:'crystal', letter:'letterGift', celestial:'celestial',
  music:'musicGift', wish:'wishGift', secret:'secret',
} as const
const opened = new Set<GiftId>()
const discovered = new Set<Id>()
try {
  const progress = JSON.parse(localStorage.getItem('noel.gifts') ?? 'null')
  if ([1,2].includes(progress?.version) && Array.isArray(progress.openedGiftIds)) {
    if(progress.version===2&&Array.isArray(progress.films))for(const id of films)if(progress.films.includes(id))discovered.add(id)
    for (const id of progress.openedGiftIds) if (Object.hasOwn(giftTitles,id)) opened.add(id)
  }
} catch { notify('invalid') }
const giftActions = {
  stardust:'giftAction', crystal:'turn', letter:'openLetter', celestial:'lightUp',
  music:'play', wish:'useWish', secret:'turn',
} as const
import {defaults,titles,films,type Id} from './unwrapping/config'
import {assignments,hint,reel,type Reel} from './unwrapping/reel'
let live:Reel|undefined,actions:ReturnType<Reel['controls']>|undefined
function selection(id:GiftId){
  return (el('library') as HTMLSelectElement).value as Id || assignments[id]
}
function openGift(id: GiftId) {
  if (!w?.presents || w.visit.active) return
  panelView()
  const film=selection(id)
  w.visit.original=film==='classic'&&(id==='stardust'||!!(el('library') as HTMLSelectElement).value)
  w.visit.show=reel(defaults(film))
  w.visit.begin(id, story.quiet)
  if (id === 'letter') {
    const current = w
    void w.loadLetter().catch(error => {
      if (w === current && current.visit.gift === 'letter') {
        current.visit.reset()
        handle(error)
        panelView('card')
      }
    })
  }
  refreshVisit()
  el('giftClose').focus()
}
async function readLetter() {
  const current = w
  if (!current) return panelView('card')
  panelView()
  current.visit.read(story.quiet)
  current.visit.paused = true
  refreshVisit()
  el('giftClose').focus()
  try {
    await current.loadLetter()
    if (current === w && current.visit.greeting) current.visit.paused = false
  } catch (error) {
    if (current !== w || !current.visit.greeting) return
    current.visit.reset()
    handle(error)
    panelView('card')
  }
}
function refreshVisit() {
  const v = w?.visit
  const showing = !!v?.active && !v.editing
  if (el('visit').hidden === showing) {
    el('visit').hidden = !showing
    document.body.classList.toggle('visiting', showing)
    if (!showing && !panel) el('gifts').focus()
  }
  el('gifts').hidden = !w?.presents
  el('secretEntry').hidden = !w?.presents || publicMirror
  if (w && !w.presents && panel === 'gifts') panelView()
  if (sound.temporary && (!showing || !v?.playing)) {
    sound.temporary = sound.enabled = false
  }
  if(live!==v?.show){
    actions?.remove();live=v?.show;actions=live?.controls(el('visit'),lang==='zh')
  }
  actions?.update(!!showing&&!v?.ready&&!v?.greeting)
  if (!v || !showing) return
  const edition=v.show?.config.id??'classic'
  if (v.ready && v.gift && !v.greeting && (!opened.has(v.gift)||!discovered.has(edition))) {
    discovered.add(edition)
    opened.add(v.gift)
    try { localStorage.setItem('noel.gifts', JSON.stringify({version:2,openedGiftIds:[...opened],films:[...discovered]})) }
    catch { notify('failed') }
  }
  const title = live&&!v.greeting?titles[live.config.id][lang==='zh'?0:1]:text(v.greeting || !v.gift ? 'card' : giftTitles[v.gift])
  if (el('giftName').textContent !== title) el('giftName').textContent = title
  el('verse').hidden = v.gift !== 'wish' || !v.ready || v.greeting
  el('volume').hidden = v.gift !== 'music' || !v.ready
  const label = text(v.greeting || !v.gift ? 'edit' : v.playing ? 'pause' : giftActions[v.gift])
  const span = el('giftAction').querySelector('span')!
  if (span.textContent !== label) {
    span.textContent = el('giftAction').ariaLabel = el('giftAction').title = label
  }
  el('giftSkip').hidden = el('hold').hidden = el('scrub').hidden = v.ready || v.closing
  const hold = el('hold')
  const state = v.paused ? 'play' : 'pause'
  if (hold.dataset.state !== state) {
    hold.dataset.state = state
    hold.ariaLabel = hold.title = text(state)
    hold.innerHTML = icon(state)
  }
  input('scrub').max = String(v.greeting ? letterTime : v.length)
  input('scrub').value = String(v.greeting ? v.letter : v.show?.time??v.time)
  el('openLetter').hidden = !v.ready || v.greeting || v.unsealing || !(v.original||v.show?.independent)
  el('giftReplay').hidden = el('giftAction').hidden = !v.ready || v.unsealing
  if(v.unsealing)el('giftSkip').hidden=v.closing
  if(!el('openLetter').hidden&&v.gift==='letter')el('giftAction').hidden=true
  el('reading').hidden = !v.greeting || !v.ready
  if (!el('reading').hidden) {
    for (const [id,value] of Object.entries({ dear:card.to || text('wish'), prose:greeting(card), signature:card.from || '✦' })) {
      if (el(id).textContent !== value) el(id).textContent = value
    }
    el('reading').lang = card.lang
  }
}
function leave() {
  if (w?.visit.editing) panelView()
  w?.visit.exit(story.quiet)
  refreshVisit()
  if (w?.visit.active) el('giftClose').focus()
}
for (const id of Object.keys(giftTitles) as GiftId[]) {
  click(giftTitles[id], () => openGift(id))
  el(giftTitles[id]).onpointerenter=el(giftTitles[id]).onfocus=()=>hint(selection(id))
}
click('giftClose', leave)
click('giftReplay', () => w?.visit.replay(story.quiet))
click('hold', () => { if (w) w.visit.paused = !w.visit.paused })
input('scrub').oninput = () => {
  if (!w) return
  const v = w.visit
  v.paused = true
  if (v.greeting) v.letter = input('scrub').valueAsNumber
  else if(v.show){v.show.manual=false;v.show.time=input('scrub').valueAsNumber}
  else v.elapsed = v.time = input('scrub').valueAsNumber
}
click('giftSkip', () => {
  const v = w?.visit
  if (!v || v.closing) return
  if(v.unsealing)return readLetter()
  if (v.greeting) v.letter = letterTime
  else if(v.show)v.show.time=v.show.duration
  else v.elapsed = v.time = v.length
  v.paused = false
})
click('openLetter', () => {
  const v=w?.visit
  if(!v?.ready||v.greeting||v.unsealing)return
  if(story.quiet)return readLetter()
  v.unsealing=true
  v.spin=0
  v.paused=false
})
click('giftAction', async () => {
  const v = w?.visit
  if (!v?.ready) return
  if (v.greeting) {
    panelView('card')
    refreshVisit()
  } else if (v.gift === 'music') {
    if (!sound.enabled) {
      await sound.toggle()
      sound.temporary = true
    }
    if (v.ready) v.playing = !v.playing
  } else if (v.gift === 'wish' || v.gift === 'letter') {
    if (v.gift === 'wish') {
      input('message').value = text('words')
      input('language').value = lang
      el('letter').dispatchEvent(new Event('input'))
    }
    await readLetter()
  } else if (v.gift === 'secret' || v.gift === 'crystal') v.spin += Math.PI/3
  else v.pulse = 1
})
click('film', () => movie(story.t === duration ? 0 : story.t))
click('free', () => {
  panelView()
  explore()
})
click('pause', pause)
click('skip', () => movie(story.auto && story.t < duration ? duration : 0))
input('seek').oninput = () => {
  story.seek(input('seek').valueAsNumber)
  story.quiet = input('quiet').checked = false
}
click('star', magic)
click('miracle', finale)
click('hide', toggle)
click('reveal', toggle)
click('close', () => {
  if (w?.visit.editing) return leave()
  const old = panel
  panelView()
  el(old).focus()
})
click('card', readLetter)
for (const id of ['photo', 'settings', 'gifts']) click(id, () => panelView(panel === id ? '' : id))
click('lang', () => {
  lang = lang === 'en' ? 'zh' : 'en'
  localize(lang)
  if (!card.message && !card.to && !card.from) {
    card.lang = lang
    input('language').value = lang
    input('message').placeholder = greeting(card)
  }
  if (panel) el('heading').textContent = text(panel as Key)
  try { localStorage.setItem('noel.lang', lang) } catch { notify('failed') }
  refreshCard()
})
click('full', async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
})
el('full').hidden = !document.fullscreenEnabled
click('sound', async () => {
  await sound.toggle()
  el('sound').classList.toggle('active', sound.enabled)
})
el('letter').oninput = () => {
  card = {
    v: 1,
    lang: input('language').value as Language,
    style: input('paper').value === '1' ? 'silver' : 'gold',
    to: input('to').value,
    message: input('message').value,
    from: input('from').value,
  }
  input('message').placeholder = greeting(blank(card.lang))
  el('share').hidden = true
  refreshCard()
}
click('copy', async () => {
  const link = location.origin + location.pathname + encode(card)
  try {
    await navigator.clipboard.writeText(link)
    notify('shared')
  } catch {
    input('share').value = link
    el('share').hidden = false
    input('share').select()
  }
})
click('save', () => {
  localStorage.setItem('noel.wish', encode(card))
  notify('saved')
})
click('clear', () => {
  opened.clear();discovered.clear()
  for (const k of ['wish', 'lang', 'quality', 'gifts']) localStorage.removeItem('noel.' + k)
  history.replaceState(null, '', location.pathname)
  input('share').value = ''
  el('share').hidden = true
  read()
  notify('cleared')
})
function enterPrivate(){
  if(publicMirror){location.assign('https://merrychristmas.cc.cd/#secret');return}
  if(!w?.presents||w.visit.active||stopRecording){notify('failed');return}
  if(openingScreen.active||privateFilm||document.querySelector('#privateEntry'))return
  panelView()
  entry(lang==='zh',prefill??'',(source,controller)=>{
    if(!w?.presents||w.visit.active||stopRecording)throw Error('UNAVAILABLE')
    document.body.classList.add('private')
    privateFilm=play(source,story.quiet,()=>{
      controller.abort()
      privateFilm=undefined
      document.body.classList.remove('private')
      el('secretEntry').focus()
    })
  })
  prefill=undefined
}
click('secretEntry',enterPrivate)
window.onhashchange = () => {
  prefill=readSecret()
  if(privateFilm)return
  if(prefill!==undefined){enterPrivate();return}
  read()
  localize(lang)
  void readLetter()
}
click('png', () => picture(w, card))
click('capture', () => picture(w))
click('record', () => {
  if (stopRecording) {
    stopRecording()
    return
  }
  if (!w || !window.MediaRecorder || !w.canvas.captureStream) {
    notify('noVideo')
    return
  }
  try {
    stopRecording = record(w, sound.enabled ? sound.stream?.stream : undefined, (success) => {
      if (!success) notify('failed')
      stopRecording = undefined
      el('record').textContent = text('record')
      input('format').disabled = false
    })
    el('record').textContent = text('stop')
    input('format').disabled = true
  } catch {
    notify('noVideo')
  }
})
click('reset', () => {
  if (!w) return
  Object.assign(w.camera, {
    angle: 0,
    height: 4,
    distance: 23,
    aim: 6.4,
    fov: 43,
    depth: false,
    aperture: 1.6,
    focus: 15,
  })
  Object.assign(w.controls, { exposure: 1, grade: 0 })
  for (const k of ['fov', 'focus', 'aperture', 'exposure']) input(k).value = input(k).defaultValue
  input('grade').value = '0'
  input('depth').checked = false
})
el('camera').oninput = () => {
  if (!w) return
  for (const k of ['distance', 'fov', 'focus', 'aperture'] as const) w.camera[k] = Number(input(k).value)
  w.camera.depth = input('depth').checked
  w.controls.ratio = Number(input('format').value)
  w.controls.grade = Number(input('grade').value)
  w.controls.exposure = Number(input('exposure').value)
}
input('quiet').onchange = () => {
  story.quiet = input('quiet').checked
  if (story.quiet) {
    story.pulse = 0
    story.scatter = false
    story.seek(0)
  }
}
input('glow').onchange = () => {
  if (w) w.controls.glow = input('glow').checked
}
input('visitQuality').onchange = () => { void changeQuality(Number(input('visitQuality').value) - 1) }
input('quality').onchange = () => {
  void changeQuality(Number(input('quality').value) - 1)
}
const tilt = (e: DeviceOrientationEvent) => {
  if (w) w.camera.tilt = (e.gamma ?? 0) * 0.001
}
input('gyro').onchange = async () => {
  try {
    if (input('gyro').checked) {
      if (!window.DeviceOrientationEvent || !navigator.maxTouchPoints) throw Error('gyro')
      const device = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>
      }
      if (device.requestPermission && (await device.requestPermission()) !== 'granted')
        throw Error('gyro')
      addEventListener('deviceorientation', tilt)
    } else {
      removeEventListener('deviceorientation', tilt)
      if (w) w.camera.tilt = 0
    }
  } catch {
    input('gyro').checked = false
    notify('failed')
  }
}
// Cancel browser zoom without stopping input from reaching the 3D scene.
window.addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.metaKey) e.preventDefault()
}, { passive: false })
for (const type of ['gesturestart', 'gesturechange']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
}
window.onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && ['+', '=', '-', '0'].includes(e.key)) {
    e.preventDefault()
    return
  }
  if(openingScreen.active||privateFilm||document.querySelector('#privateEntry'))return
  if (w?.visit.active) {
    if (e.key === 'Escape') leave()
    return
  }
  if (e.key === 'Escape') {
    if (el('hud').hidden) toggle()
    else panelView()
    return
  }
  if (
    (e.target instanceof HTMLElement && e.target.matches('input,textarea,select')) ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey
  )
    return
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    pause()
  }
  if (e.repeat && !e.key.startsWith('Arrow')) return
  const key = e.key.toLowerCase()
  if (key === 'h') toggle()
  if (key === 's') magic()
  if (key === 'm') finale()
  if (w && (key.startsWith('arrow') || ['+', '=', '-'].includes(key))) {
    e.preventDefault()
    explore()
    w.camera.move(
      key === 'arrowleft' ? 25 : key === 'arrowright' ? -25 : 0,
      key === 'arrowup' ? 25 : key === 'arrowdown' ? -25 : 0,
      key === '-' ? 1.08 : key === '+' || key === '=' ? 0.92 : 1,
    )
  }
}

let lastUI = ''
function refresh() {
  refreshCard()
  const auto = story.auto
  const opening = !w?.visit.active && auto && story.t < cuts[1]-.55 && !panel && !story.quiet
  document.body.classList.toggle('opening', opening)
  document.body.classList.toggle('title', opening && !story.quiet && story.t < 3.75)
  const time = Math.floor(story.t/60)+':' + String(Math.floor(story.t%60)).padStart(2, '0')
  if (el('timecode').textContent !== time) el('timecode').textContent = time
  input('seek').value = String(story.t)
  el('seek').style.setProperty('--t', (story.t / duration) * 100 + '%')
  if (panel === 'photo' && w) input('distance').value = String(w.camera.distance)
  const skip = story.auto && story.t < duration && !story.quiet
  const key = [lang, auto, story.act, story.scatter, story.paused, skip, sound.enabled, sound.waiting].join()
  if (key === lastUI) return
  lastUI = key
  el('film').classList.toggle('active', auto)
  el('free').classList.toggle('active', !auto)
  el('roman').textContent = auto ? ['I', 'II', 'III', 'IV', 'V'][story.act] : '✦'
  el('act').textContent = auto ? text(('a' + story.act) as Key) : text('free')
  const labels = {
    pause: story.paused ? 'play' : 'pause',
    skip: skip ? 'skip' : 'again',
    star: story.scatter ? 'restore' : 'star',
  } as const
  for (const [id, k] of Object.entries(labels)) {
    const node = el(id)
    node.title = node.ariaLabel = text(k)
    if (id === 'pause') node.innerHTML = icon(story.paused ? 'play' : 'pause')
    else {
      node.querySelector('span')!.textContent = text(k)
      if (id === 'skip') node.querySelector('svg')!.outerHTML = icon(skip ? 'skip' : 'again')
    }
  }
  const audible = sound.enabled && !sound.waiting
  el('sound').ariaPressed = String(audible)
  el('sound').classList.toggle('active', audible)
  el('sound').querySelector('span')!.textContent = sound.waiting
    ? text('unlockSound')
    : text('sound') + ' ' + text(sound.enabled ? 'on' : 'off').toLowerCase()
}
let previous = 0,
  frames = 0,
  windowStart = 0,
  lastDraw = 0,
  raf = 0,
  attempt = 0,
  warned = false
function loading(done = false) {
  if(done && !el('load').textContent)return
  el('load').style.opacity = done ? '0' : '1'
  el('load').innerHTML = 'NOËL<small>' + text('loading') + '</small>'
}
function animate(now: number) {
  if (!w) return
  raf = requestAnimationFrame(animate)
  if (params.has('metrics')) {
    if (w.gpu && params.has('timing')) {
      void w.renderer.resolveTimestampsAsync().then(ms=>{
        if(ms && Number.isFinite(ms)) el('stats').dataset.gpu=String(ms)
      })
    }
    const data = w.renderer.info
    el('stats').dataset.render = JSON.stringify([
      data.render.drawCalls,
      data.render.triangles,
      w.count,
      w.level,
      w.canvas.width,
      w.canvas.height,
      data.memory.textures,
      data.memory.texturesSize,
      w.presents?.entries.length ?? 0,
      w.visit.gift ? 1 : 0,
    ])
    el('stats').dataset.frame = String(data.frame)
  }
  const dt = previous ? Math.min(0.1, (now - previous) / 1000) : 0
  previous = now
  if (document.hidden) return
  if(privateFilm){
    const player=privateFilm, state=player.state, before=state.open
    player.tick(dt)
    if(player!==privateFilm)return
    const volume=state.visual.music==='quiet'||player.paused?0:+input('music').value*(state.open>5?.5:.72)
    sound.update(story,volume,+input('wind').value*.45,undefined,0,state.show)
    if(!state.show&&!story.quiet&&state.open-before<.2) for(const [at,cue,pan] of foley)if(before<at-2&&state.open>=at-2)sound.cue(cue,pan)
    try{w.render(dt,false,0,state)}catch(error){console.error(error);player.destroy();void recover()}
    return
  }
  if (story.paused && !w.visit.active && !panel && now - lastDraw < 55 && !stopRecording) return
  lastDraw = now
  const priorLetter = w.visit.letter
  const demo=story.auto && !story.quiet && !w.visit.active
  const previousVisit = demo?story.t-unwrapStart+1.45:w.visit.time-(w.visit.original?24:0)
  if (w.visit.active) w.visit.tick(dt)
  else if (panel !== 'photo') story.tick(dt)
  else if (!story.paused) story.clock += dt
  if(w.visit.unsealing&&!w.visit.closing&&(w.visit.show?w.visit.show.opening>=3.5:w.visit.time>=w.visit.length+8.5))void readLetter()
  if (w.visit.gift === 'letter' && !w.visit.show && !w.visit.original && previousVisit < w.visit.length && w.visit.ready && !w.visit.greeting) void readLetter()
  if (priorLetter < 1.45 && w.visit.letter >= 1.45) sound.cue(.75)
  if (priorLetter < 3.2 && w.visit.letter >= 3.2) sound.cue(1.7)
  refreshVisit()
  sound.update(story, +input('music').value, +input('wind').value, w.visit, +input('volume').value)
  const time=demo?story.t-unwrapStart+1.45:w.visit.time-(w.visit.original?24:0)
  if (!story.quiet && time > previousVisit && time-previousVisit < .2) {
    for (const [at,cue,pan] of foley) if (previousVisit < at && time >= at) sound.cue(cue,pan)
  }
  refresh()
  try {
    const startRender = params.has('metrics') ? performance.now() : 0
    w.render(dt, panel === 'card')
    if (startRender) el('stats').dataset.cpu = String(performance.now()-startRender)
  } catch (e) {
    console.error(e)
    void recover()
    return
  }
  if (!windowStart) windowStart = now
  if (!story.paused && quality < 0 && !stopRecording && dt > 0) w.adaptive.sample(dt)
  frames++
  if (now - windowStart > 1500) {
    const fps = Math.round((frames * 1000) / (now - windowStart))
    el('stats').textContent = [
      w.gpu ? 'WebGPU' : 'WebGL 2',
      w.canvas.width + ' × ' + w.canvas.height,
      fps + ' fps',
    ].join(' · ')
    if (quality >= 0 && !warned && !story.paused && !w.visit.paused && w.level>0 && fps < 19) {
      notify('slow')
      warned = true
    }
    windowStart = now
    frames = 0
  }
}
function cleanup() {
  cancelAnimationFrame(raf)
  unbind()
  unbind = () => {}
  stopRecording?.()
  const old = w
  w = undefined
  if (old) {
    old.renderer.onDeviceLost = () => {}
    old.dispose()
  }
}
async function recover() {
  if (!w) return
  const prior = w
  cleanup()
  if (prior.gpu) await start(true, prior)
  else fallback()
}
function fallback() {
  panelView()
  refreshVisit()
  loading(true)
  document.body.classList.add('still')
  el('failure').hidden = false
  el('stage').style.backgroundImage = 'url("./still.jpg")'
  story.seek(duration)
  refreshCard()
}
async function start(gl: boolean, prior?: World) {
  if(!openingScreen.active)loading()
  const current = ++attempt
  try {
    const { world } = await import('./world')
    w = await world(story, quality, gl, () => {
      if (current === attempt) void recover()
    }, prior?.camera)
    if (prior) {
      Object.assign(w.controls, prior.controls)
      if (prior.visit.greeting || prior.visit.gift === 'letter') await w.loadLetter()
      if (w.presents || !prior.visit.gift) Object.assign(w.visit, prior.visit)
    }
    el('stage').append(w.canvas)
    w.canvas.role = 'img'
    w.canvas.ariaLabel = text('scene')
    unbind = navigation(w, explore, toggle, openGift)
    if(openingScreen.active)await openingScreen.gpu()
    w.render(0)
    sound.start(story)
    if(openingScreen.active)await openingScreen.enter(w)
    if(plan.profile==='light' && !plan.save){
      plan.profile='normal'
      void w.refine()
    }
    if(prefill!==undefined)enterPrivate()
    if (location.hash && !panel && !w.visit.active) void readLetter()
    document.body.classList.remove('still')
    el('stage').style.backgroundImage = ''
    el('failure').hidden = true
    document.body.dataset.backend = w.gpu ? 'webgpu' : 'webgl'
    loading(true)
    performance.mark('interactive-ready')
    previous = windowStart = 0
    raf = requestAnimationFrame(animate)
  } catch (error) {
    console.error(error)
    cleanup()
    if (!gl) await start(true)
    else {
      if(openingScreen.active)openingScreen.close()
      fallback()
    }
  }
}

async function changeQuality(level: number) {
  const previousWorld = w
  if (!previousWorld) {
    quality = level
    try {
      localStorage.setItem('noel.quality', String(level))
      await start(params.has('gl'))
    } catch (error) {
      handle(error)
    }
    return
  }
  const current = ++attempt
  let nextWorld: World | undefined
  loading()
  try {
    const { world } = await import('./world')
    nextWorld = await world(story, level, !previousWorld.gpu, () => {
      if (current === attempt && w === nextWorld) void recover()
    }, previousWorld.camera)
    if (current !== attempt || w !== previousWorld) {
      nextWorld.dispose()
      return
    }
    Object.assign(nextWorld.controls, previousWorld.controls)
    if (previousWorld.visit.greeting || previousWorld.visit.gift === 'letter') await nextWorld.loadLetter()
    if (current !== attempt || w !== previousWorld) {
      nextWorld.dispose()
      return
    }
    if (previousWorld.visit.gift && !nextWorld.presents) throw Error('Missing active gift')
    Object.assign(nextWorld.visit,previousWorld.visit)
    nextWorld.render(0, panel === 'card')
    try { localStorage.setItem('noel.quality', String(level)) }
    catch { notify('failed') }
    stopRecording?.()
    stopRecording = undefined
    cancelAnimationFrame(raf)
    unbind()
    previousWorld.renderer.onDeviceLost = () => {}
    w = nextWorld
    el('stage').append(w.canvas)
    unbind = navigation(w, explore, toggle, openGift)
    previousWorld.dispose()
    quality = level
    document.body.dataset.backend = w.gpu ? 'webgpu' : 'webgl'
    input('visitQuality').value = input('quality').value = String(level + 1)
    loading(true)
    performance.mark('interactive-ready')
    previous = windowStart = 0
    raf = requestAnimationFrame(animate)
  } catch (error) {
    console.error(error)
    if (nextWorld) {
      nextWorld.renderer.onDeviceLost = () => {}
      nextWorld.dispose()
    }
    if (current === attempt) {
      input('visitQuality').value = input('quality').value = String(quality + 1)
      loading(true)
      notify('failed')
    }
  }
}

click('retry', async () => {
  quality = 0
  await start(true)
})
document.onvisibilitychange = () => {
  if (document.hidden) {
    stopRecording?.()
    sound.update(story, 0, 0)
  }
  previous = windowStart = 0
}
window.onpagehide = (e) => {
  privateFilm?.destroy()
  if (!e.persisted) {
    cleanup()
    sound.dispose()
  }
}
void document.fonts.ready.then(() => {
  lastSheet = ''
  refreshCard()
})
if (import.meta.env.DEV && params.has('review')) {
  Object.defineProperty(window, 'review', { get: () => ({ w, story }) })
}
const openingScreen=prologue(story,sound,prefill!==undefined,()=>start(params.has('gl')))
function storageOptions(){
  const zh=lang==='zh'
  el('clearMedia').textContent=zh?'清除公开资源缓存':'Clear public media'
  el('forgetAccess').textContent=zh?'清除本机私人访问凭证':'Forget private gifts on this device'
  el('enableHD').hidden=!plan.save
  el('enableHD').textContent=zh?'加载高清细节':'Load HD details'
  void cacheSize().then(n=>{el('clearMedia').textContent+=' · '+(n/1e6).toFixed(2)+' MB'}).catch(()=>{el('clearMedia').hidden=true})
}
el('settings').addEventListener('click',storageOptions)
el('lang').addEventListener('click',()=>{if(panel==='settings')storageOptions()})
click('clearMedia',async()=>{await cacheSize(true);storageOptions()})
click('enableHD',()=>{
  plan.save=false
  plan.profile='normal'
  try{localStorage.removeItem('noel.save')}catch{notify('failed')}
  storageOptions()
  void changeQuality(quality)
})
click('forgetAccess',async()=>{
  if(!confirm(lang==='zh'?'这台设备将无法再打开已领取的私人礼物，兑换码不会恢复。确认清除？':'This device will lose access to claimed gifts. Codes cannot be reused. Continue?'))return
  await forget()
  notify('cleared')
})
if(import.meta.env.PROD && 'serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data?.type==='noel-release' && navigator.serviceWorker.controller){
      el('releaseNotice').textContent=lang==='zh'?'新版将在下次打开时生效。':'Update ready on your next visit.'
    }
  })
  void navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>console.warn('Offline shell unavailable'))
}
