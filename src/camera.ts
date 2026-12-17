import { sampleShot } from './shots'
import * as T from 'three/webgpu'
import { type Ground, polar, V } from './scene/common'
import { clamp, smooth, duration, type Story } from './story'

export type FocusShot = {
  position: T.Vector3
  target: T.Vector3
  blend: number
  mm: number
  focus: T.Vector3
}
export class Director {
  camera = new T.PerspectiveCamera(43, 1, 0.065, 320)
  angle = 0
  distance = 20
  height = 4
  aim = 6.4
  fov = 43
  tilt = 0
  focus = 12
  aperture = 1.6
  depth = false
  offset = 0
  private ready = false
  private gift = new V()
  private target = new V()
  currentShot = ''
  constructor(
    private story: Story,
    private macro: T.Vector3,
    private ground: Ground,
  ) {
    this.camera.filmGauge = 36
  }
  setGift(center: T.Vector3) {
    this.gift.copy(center)
  }
  setMacro(macro: T.Vector3) {
    this.macro.copy(macro)
  }
  explore() {
    if (!this.story.auto) return
    this.story.auto = false
    const { x, y, z } = this.camera.position
    this.angle = Math.atan2(x, z)
    this.distance = clamp(Math.hypot(x, z), 5.3, 25)
    this.height = y
    this.aim = this.target.y
    this.fov = this.camera.fov
    this.focus = this.camera.position.distanceTo(this.target)
  }
  move(dx: number, dy: number, zoom = 1) {
    this.explore()
    this.angle -= dx * 0.005
    this.height = clamp(this.height + dy * 0.018, 1.3, 16)
    this.aim = clamp(this.aim + dy * 0.011, 1, 13)
    this.distance = clamp(this.distance * zoom, 5.3, 27)
  }
  frame(aspect: number, dt: number, instant = false, card = false, detail?: FocusShot, reading = false) {
    const { auto, t, quiet } = this.story,
      camera = this.camera
    const fovAt = (mm: number) => (2 * Math.atan(18 / (Math.max(1, aspect) * mm)) * 180) / Math.PI
    let pos = polar(this.angle, this.distance, this.height)
    pos.y = Math.max(pos.y, this.ground(pos.x, pos.z) + 1.35)
    let target = new V(0, this.aim, 0)
    let fov = this.fov,
      offset = 0,
      depth = this.depth,
      focus = this.focus,
      aperture = this.aperture
    this.currentShot = 'free'
    if (auto || card) {
      const time = card || quiet ? duration : t
      const frame = sampleShot(time, aspect, this.macro, this.gift)
      const { shot } = frame
      this.currentShot = shot.id
      pos = frame.position
      target = frame.target
      fov = fovAt(shot.mm)
      focus = pos.distanceTo(frame.focus)
      depth = !!shot.aperture
      aperture = shot.aperture ?? this.aperture
      if (aspect >= 1.12) {
        if (shot.id === 'valley' || shot.id === 'mirror') offset = 0.105 * smooth((time - 3) / 4)
        if (shot.id === 'wish') offset = 0.205 * smooth((time - duration + 4) / 4)
      }
      instant = true
    }
    if (detail) {
      const amount = detail.blend
      // Stay outside the fir on a return from the far shore.
      const orbit = Math.atan2(pos.x, pos.z)
      if (Math.abs(orbit) > 1.03) {
        const radius = Math.max(6.4, Math.hypot(pos.x, pos.z))
        const travel = smooth(amount / 0.66)
        pos = polar(orbit * (1 - travel), radius, pos.y)
        pos.lerp(detail.position, smooth((amount - 0.66) / 0.34))
      } else pos.lerp(detail.position, amount)
      target.lerp(detail.target, amount)
      pos.y += Math.sin(Math.PI * amount) * Math.max(0, detail.position.z - pos.z) * 0.88
      const focal = fovAt(detail.mm)
      fov += (focal - fov) * amount
      focus += (pos.distanceTo(detail.focus) - focus) * amount
      aperture = 1.28
      offset *= 1 - amount
      depth = amount > 0.98 && !quiet
      instant = true
    }
    if (reading && !card) offset = 0
    const k = !this.ready || instant ? 1 : 1 - Math.exp(-dt * 5.4)
    this.ready = true
    camera.near = depth ? 0.019 : 0.06
    this.target.lerp(target, k)
    camera.position.lerp(pos, k)
    camera.lookAt(this.target)
    camera.rotateY(this.tilt * (1 - (detail?.blend ?? 0)))
    camera.fov += (fov - camera.fov) * k
    this.offset += (offset - this.offset) * k
    camera.aspect = aspect
    camera.setViewOffset(aspect, 1, -(reading && !card ? 0 : this.offset) * aspect, 0, aspect, 1)
    camera.updateProjectionMatrix()
    return { depth, focus, aperture }
  }
}
