export const cuts = [0, 15, 32, 51, 70, 79]
export const duration = cuts.at(-1)!
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
export const smooth = (n: number) => {
  const x = clamp(n)
  return x * x * (3 - 2 * x)
}
export function chapter(t: number) {
  return t < cuts[1] ? 0 : t < cuts[2] ? 1 : t < cuts[3] ? 2 : t < cuts[4] ? 3 : 4
}
export class Story {
  t = 0
  clock = 0
  paused = false
  auto = true
  quiet = false
  pulse = 0
  magic = 0
  scatter = false
  get act() {
    return chapter(this.t)
  }
  get light() {
    return this.auto ? 0.51 + 0.49 * smooth((this.t - 12) / 15) : 1
  }
  seek(seconds: number) {
    this.auto = true
    this.scatter = false
    this.t = clamp(seconds, 0, duration)
    this.magic = this.filmMagic
  }
  private get filmMagic() {
    return smooth((this.t - 60) / 3.6) * (1 - smooth((this.t - 64) / 4.5))
  }
  burst() {
    if (!this.quiet) this.pulse = 1
  }
  dissolve(on: boolean) {
    this.auto = false
    this.scatter = on
    this.paused = false
  }
  tick(dt: number) {
    if (this.paused) return
    this.clock += dt * (this.quiet ? 0.16 : 1)
    if (this.auto && !this.quiet) this.t = Math.min(duration, this.t + dt)
    this.pulse = Math.max(0, this.pulse - dt * 0.59)
    const target = this.auto && !this.quiet ? this.filmMagic : Number(this.scatter)
    const step = dt * (this.quiet ? 0.18 : 0.38)
    const old = this.magic
    this.magic = clamp(old + clamp(target - old, -step, step))
    if (old > 0.012 && this.magic <= 0.012) this.burst()
  }
}

export class Adaptive {
  sum = 0
  n = 0
  fast = 0
  scale = 1
  sample(dt: number) {
    this.sum += dt
    this.n++
    if (this.sum < 2 || this.n < 24) return
    const ms = (this.sum * 1000) / this.n
    this.n = this.sum = 0
    this.fast = ms < 18 ? this.fast + 1 : 0
    if (ms > 33) this.scale = Math.max(0.56, this.scale - 0.12)
    if (this.fast >= 3) {
      this.scale = Math.min(1, this.scale + 0.08)
      this.fast = 0
    }
  }
}
