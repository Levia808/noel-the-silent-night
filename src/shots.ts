import { CatmullRomCurve3, Vector3 } from 'three/webgpu'
import { clamp, duration, smooth } from './story'

type Point = [number, number, number]
type Track = ReturnType<typeof track>
function track(...points: Point[]) {
  const curve = new CatmullRomCurve3(
    points.map((p) => new Vector3(...p)),
    false,
    'centripetal',
  )
  curve.updateArcLengths()
  return (u: number) => curve.getPointAt(u)
}
type Shot = {
  id: string
  start: number
  mm: number
  position: Track
  target: Track
  anchor?: 'branch' | 'gift'
  focus?: Track
  aperture?: number
  portrait?: number
  preload?: number
}

// Positions, aim and focus are independent. Offsets are in metres, relative to each asset.
const shots: Shot[] = [
  {
    id: 'valley',
    start: 0,
    mm: 24,
    portrait: 0.64,
    position: track([-4, 0.87, 41], [-2, 0.84, 38], [0.9, 1.05, 35]),
    target: track([0, 8.75, 0], [0, 6.85, 0], [0, 4.35, 0]),
  },
  {
    id: 'mirror',
    start: 8,
    mm: 35,
    portrait: 0.93,
    position: track([-1, 0.32, 35], [0, 0.58, 33], [1.3, 1.55, 32]),
    target: track([0, -6.8, 0], [0, -3.6, 0], [0, 5.75, 0]),
  },
  {
    id: 'spire',
    start: 15,
    mm: 28,
    portrait: 0.86,
    position: track([-4, 1.23, 21], [-2, 0.91, 19], [0.6, 1.16, 17.8]),
    target: track([0, 5.85, 0], [0, 6.96, 0], [0, 7.86, 0]),
  },
  {
    id: 'balsam',
    start: 21,
    mm: 102,
    anchor: 'branch',
    preload: 5,
    aperture: 1.55,
    position: track([-0.55, 0.674, 1.41], [-0.23, 0.622, 1.44], [0.07, 0.608, 1.41]),
    target: track([-0.17, 0.362, 0.075], [-0.075, 0.364, 0.08], [0.04, 0.365, 0.07]),
    focus: track([-0.12, 0.36, 0.15], [0.068, 0.39, 0.09]),
  },
  {
    id: 'glass',
    start: 26,
    mm: 85,
    portrait: 1.18,
    anchor: 'branch',
    preload: 3,
    aperture: 1.75,
    position: track([-0.37, 0.145, 2.04], [0.085, 0.106, 2.07], [0.48, 0.081, 1.96]),
    target: track([0.038, 0.052, 0], [-0.014, 0.016, 0]),
    focus: track([0.025, 0.217, 0.015], [0, 0.042, 0.163], [0.054, -0.02, 0.148]),
  },
  {
    id: 'parcel',
    start: 32,
    mm: 38,
    anchor: 'gift',
    portrait: 0.96,
    position: track([-1.85, 2.4, 8.42], [-0.91, 1.98, 7.65], [-0.36, 1.57, 6.6]),
    target: track([0, 1.41, -0.53], [0, 0.77, -0.32], [0, 0.48, -0.21]),
  },
  {
    id: 'satin',
    start: 38,
    mm: 92,
    anchor: 'gift',
    preload: 4,
    aperture: 1.46,
    portrait: 1.72,
    position: track([-0.15, 1.66, 2.13], [0.15, 1.63, 2.1], [0.56, 1.55, 2]),
    target: track([-0.033, 0.763, 0], [0.025, 0.756, 0.04]),
    focus: track([-0.19, 0.826, 0.01], [0.018, 0.77, 0.1]),
  },
  {
    id: 'unwrap',
    start: 43,
    mm: 50,
    anchor: 'gift',
    preload: 2,
    aperture: 1.28,
    portrait: 1.04,
    position: track([1.1, 1.91, 3.88], [1.08, 1.84, 3.89], [0.96, 1.68, 4.18]),
    target: track([0, 0.451, 0], [0, 0.452, 0], [0, 0.692, 0]),
    focus: track([0, 0.74, 0.08], [0, 0.67, 0.34], [0, 0.99, 0.035]),
  },
  {
    id: 'ascent',
    start: 51,
    mm: 35,
    position: track([1.98, 1.52, 10.26], [3.32, 3.8, 11], [4.32, 6.66, 11.86]),
    target: track([0, 2.47, 1.32], [0, 5.97, 0.55], [0, 10.26, 0]),
  },
  {
    id: 'crown',
    start: 56,
    mm: 68,
    portrait: 1.12,
    position: track([0.9, 12.21, 9.21], [2.67, 12.93, 8.45], [4.53, 13.71, 7.73]),
    target: track([0, 13.01, 0], [0, 13.08, 0]),
  },
  {
    id: 'stardust',
    start: 61,
    mm: 26,
    portrait: 0.87,
    position: track([3.62, 3.56, 23], [0.5, 2.37, 27], [-3.1, 1.23, 31]),
    target: track([0, 6.18, 0], [0, 5.18, 0], [0, 3.04, 0]),
  },
  {
    id: 'wish',
    start: 70,
    mm: 24,
    portrait: 0.68,
    position: track([-3.1, 1.23, 31], [-1, 0.75, 35], [1.03, 0.54, 39.6]),
    target: track([0, 3.04, 0], [0, 1.68, 0], [0, 0.58, 0]),
  },
]
export const unwrapStart = shots.find((s) => s.id === 'unwrap')!.start
export function shotAt(t: number) {
  let index = shots.length - 1
  while (index > 0 && t < shots[index].start) index--
  return shots[Math.max(0, index)]
}
export function upcoming(t: number, anchor: Shot['anchor']) {
  return shots.some((s) => s.anchor === anchor && t >= s.start - (s.preload ?? 0) && t <= s.start)
}
export function sampleShot(t: number, aspect: number, branch: Vector3, gift: Vector3) {
  const shot = shotAt(t)
  const end = shots[shots.indexOf(shot) + 1]?.start ?? duration
  const x = clamp((t - shot.start) / (end - shot.start))
  const u = x * x * x * (10 + x * (6 * x - 15))
  const origin = shot.anchor === 'branch' ? branch : shot.anchor === 'gift' ? gift : new Vector3()
  const position = shot.position(u).add(origin)
  const target = shot.target(u).add(origin)
  const focus = shot.focus?.(smooth((x - 0.19) / 0.67)).add(origin) ?? target
  const portrait = 1 - smooth((aspect - 0.6) / 0.72)
  const framing = 1 + portrait * ((shot.portrait ?? 1) - 1)
  // The sampled near-shore height field ends at z = 48 m.
  const scale = Math.min(framing * Math.max(1, aspect / (16 / 9)), 47 / position.z)
  const height = position.y
  position.sub(target).multiplyScalar(scale).add(target)
  if (!shot.anchor) position.y = height
  if (shot.id === 'valley') target.y += portrait * 1.35
  if (shot.id === 'unwrap') target.y += 0.13 * portrait
  return { shot, position, target, focus }
}
