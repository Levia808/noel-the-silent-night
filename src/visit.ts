import { clamp, smooth } from './story.ts'
import type { GiftId } from './scene/gifts'

export const openingTime = 8.4
export const releaseStart = 2
export const releaseDuration = 4
export const liftStart = releaseStart + releaseDuration
export const foley = [
  [2.08, 0.7, -0.18],
  [2.67, 0.88, 0.12],
  [3.58, 1.14, -0.24],
  [4.32, 0.93, 0.33],
  [5.16, 1.3, 0],
  [6.06, 1.78, -0.08],
  [7.17, 2.4, 0.09],
]
const phases = [
  [1.12, 'focusing'],
  [releaseStart, 'material'],
  [3.4, 'knot'],
  [4.4, 'sliding'],
  [5.1, 'falling'],
  [liftStart, 'settling'],
  [7, 'lid'],
  [openingTime, 'content'],
] as const
export const letterTime = 6.5

// The film is suspended while a visit is active. Only this timeline advances.
export class Visit {
  original=false
  unsealing=false
  get length(){return this.original?26:this.show?.duration??openingTime}
  show?:import('./unwrapping/reel').Reel
  gift: GiftId | null = null
  time = 0
  elapsed = 0
  paused = false
  closing = false
  playing = false
  spin = 0
  pulse = 0
  letter = -1
  editing = false
  get greeting() {
    return this.letter >= 0
  }
  get active() {
    return this.greeting || this.gift !== null
  }
  get phase() {
    if (this.closing) return 'closing'
    if (!this.active) return 'idle'
    return phases.find(([end]) => this.time < end)?.[1] ?? 'interacting'
  }
  get focus() {
    return smooth(this.time / 1.12)
  }
  get cloth() {
    return clamp((this.time - releaseStart) / releaseDuration)
  }
  get lift() {
    return this.cloth === 1 ? smooth((this.time - liftStart) / 1.04) : 0
  }
  get reveal() {
    return smooth((this.time - 7) / 1.1)
  }
  get ready() {
    if(!this.greeting&&this.show)return !!this.show.make&&this.show.time>=this.show.duration&&!this.closing
    return (this.greeting ? this.letter >= letterTime : this.time >= this.length) && !this.closing
  }
  begin(id: GiftId, quiet: boolean) {
    if (this.active) return
    this.gift = id
    this.replay(quiet)
  }
  read(quiet: boolean) {
    this.unsealing=false
    this.letter = quiet ? letterTime : 0
    this.editing = this.paused = this.closing = false
  }
  replay(quiet: boolean) {
    if (this.greeting) return this.read(quiet)
    this.playing = this.paused = this.closing = false
    this.unsealing=false
    this.show?.reset()
    if(this.show&&quiet)this.show.time=this.show.duration
    this.time = quiet ? this.length : 0
    this.elapsed = this.time
    this.spin = this.pulse = 0
  }
  exit(quiet: boolean) {
    if (this.editing) this.editing = false
    else if (!quiet && !this.closing) this.closing = true
    else if (this.greeting && this.gift) {
      this.letter = -1
      if(this.show)this.show.opening=0
      if(this.original)this.time=this.length
      this.closing = this.paused = false
    } else this.reset()
  }
  reset() {
    this.show=undefined;this.original=false
    this.gift = null
    this.letter = -1
    this.editing = false
    this.replay(false)
  }
  tick(dt: number) {
    if (!this.active) return
    if(this.unsealing&&!this.closing){
      if(this.show)this.show.opening=Math.min(3.5,this.show.opening+dt)
      else this.time=Math.min(this.length+8.5,this.time+dt)
      return
    }
    if(this.show&&!this.greeting){
      if(this.closing){
        this.show.exit=Math.min(1,this.show.exit+dt/2.5)
        this.time=Math.max(0,1.12*(1-this.show.exit))
        if(this.show.exit===1||!this.show.make)this.reset()
      }else if(!this.paused){
        this.show.advance(dt)
        this.elapsed+=dt
        this.time=Math.min(1.12,this.show.time)
        this.pulse=Math.max(0,this.pulse-dt*.55)
      }
      return
    }
    if (this.closing) {
      if (this.greeting) {
        this.letter = Math.max(0, this.letter - dt * 8)
        if (!this.letter) this.exit(true)
      } else {
        this.time = Math.max(0, this.time - dt * (this.time > 1.12 ? 9 : 1.7))
        if (!this.time) this.reset()
      }
    } else if (!this.paused) {
      this.elapsed += dt
      if (this.greeting) this.letter = clamp(this.letter + dt, 0, letterTime)
      else this.time = clamp(this.time + dt, 0, this.length)
      this.pulse = Math.max(0, this.pulse - dt * 0.55)
    }
  }
}
