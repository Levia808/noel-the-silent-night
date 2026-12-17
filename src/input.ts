import { el } from './ui'
import type { GiftId } from './scene/gifts'
import type { World } from './world'

export function navigation(w: World, explore: () => void, toggle: () => void, open: (id: GiftId) => void) {
  const area = el('stage')
  const fingers = new Map<number, PointerEvent>()
  let moved = false,
    origin = [0, 0], started = 0
  const distance = () => {
    const [p, q] = Array.from(fingers.values())
    return Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY)
  }
  area.onpointerdown = (e) => {
    area.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, e)
    origin = [e.clientX, e.clientY]
    started = e.timeStamp
    moved = fingers.size > 1
  }
  area.onpointermove = (e) => {
    const f = fingers.get(e.pointerId)
    if (!f) return
    if (!moved && Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) < 5) return
    moved = true
    const before = fingers.size === 2 ? distance() : 0
    fingers.set(e.pointerId, e)
    if (w.visit.active) {
      if (w.visit.ready) w.visit.spin += (e.clientX-f.clientX) * .017
      return
    }
    explore()
    if (before) w.camera.move(0, 0, before / Math.max(1, distance()))
    else w.camera.move(e.clientX - f.clientX, e.clientY - f.clientY)
  }
  area.onpointerup = (e) => {
    if (!fingers.delete(e.pointerId) || w.visit.active) return
    if (!moved && e.timeStamp - started < 650 && Math.hypot(e.clientX-origin[0], e.clientY-origin[1]) < 6) {
      if (el('hud').hidden) toggle()
      else {
        const id = w.touch(e.clientX, e.clientY, !!el('panel').hidden)
        if (id) open(id)
      }
    }
  }
  area.onpointercancel = (e) => fingers.delete(e.pointerId)
  area.onwheel = (e) => {
    e.preventDefault()
    if (w.visit.active) return
    explore()
    w.camera.move(0, 0, Math.exp(Math.max(-0.25, Math.min(0.25, e.deltaY * 0.001))))
  }
  return () => {
    area.onpointerdown = area.onpointermove = area.onpointerup = area.onpointercancel = null
    area.onwheel = null
  }
}
