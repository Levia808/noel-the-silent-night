import { smooth } from './story'
import type { Visit } from './visit'
import type { Story } from './story'

import type {Reel} from './unwrapping/reel'
const scores={
  'the-other-side':{base:110,notes:[0,12,19,7,14,7,19,12],beat:1.55,decay:3.6,marks:[4.8,10,13,16,24,27,29,30.5,31,34,38,43]},
  'celestial-weaver':{base:196,notes:[0,4,7,11,14,16,14,7],beat:.66,decay:2,marks:[1,3,5,8,11,18,26,29,33,37,43]},
  'winter-cathedral':{base:130.81,notes:[0,7,12,15,19,15,7,5],beat:2,decay:4,marks:[1,5,11,15,19,23,28,36,38,40,42,44]},
  'thousand-lights':{base:246.94,notes:[0,2,7,9,12,14,7,2],beat:1.14,decay:1.8,marks:[.5,3,5,11,15,19,22,25,28,36,41]},
  universe:{base:146.83,notes:[0,7,14,19,23,14,12,19],beat:1.55,decay:3.4,marks:[.2,3,6,9,13,16,16.55,17.1,17.65,18.2,18.75,19.3,21]},
  'celestial-clock':{base:246.94,notes:[0,12,7,14,3,12,7,19],beat:.5,decay:.64,marks:[3,4,7,9,12,13,14,15,16,17,20,22,23.5]},
  'paper-messenger':{base:220,notes:[3,7,10,14,15,10,7,5],beat:.86,decay:1.24,marks:[.3,1.8,3,4.2,5.4,6.6,8,10,13,16,18,20,22]},
  'frozen-memory':{base:174.61,notes:[19,15,12,7,0,4,7,12],beat:1.75,decay:2.7,marks:[.2,4,7.9,9,10.2,12,13.3,14,16,17,19,21,24]}
}
export class Sound {
  ctx?: AudioContext
  stream?: MediaStreamAudioDestinationNode
  private music?: GainNode
  private wind?: GainNode
  private master?: GainNode
  private box?: GainNode
  private chime = -1
  private track?: HTMLAudioElement
  private fade?: GainNode
  private running = false
  private stopTimer = 0
  private failed = false
  private blocked = false
  private started = false
  private wantsMusic = false
  private level = 0
  private gestures = new AbortController()
  private last = 0
  private pulse = 0
  enabled = false
  temporary = false
  constructor(private unavailable: () => void) {}
  private init() {
    if (!this.ctx) {
      const ctx = new AudioContext()
      this.ctx = ctx
      this.stream = ctx.createMediaStreamDestination()
      this.master = ctx.createGain()
      this.master.gain.value = 0
      this.master.connect(ctx.destination)
      this.master.connect(this.stream)
      this.music = ctx.createGain()
      this.music.gain.value = 0
      this.music.connect(this.master)
      this.fade = ctx.createGain()
      this.fade.gain.value = 0
      this.fade.connect(this.music)
      const track = new Audio()
      track.preload = 'none'
      track.src = './christmas-list.mp3'
      track.loop = true
      this.track = track
      ctx.createMediaElementSource(track).connect(this.fade)
      this.box = ctx.createGain()
      this.box.gain.value = 0
      this.box.connect(this.master)
      this.wind = ctx.createGain()
      this.wind.connect(this.master)
      const noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const breeze = ctx.createBufferSource()
      breeze.buffer = noise
      breeze.loop = true
      const low = ctx.createBiquadFilter()
      low.frequency.value = 350
      low.Q.value = 0.4
      breeze.connect(low).connect(this.wind)
      breeze.start()
    }
  }
  get waiting() {
    return this.enabled && (this.blocked || this.ctx?.state === 'suspended')
  }
  start(story: Story) {
    if (story.quiet || this.started) return
    this.started = true
    try {
      this.init()
    } catch {
      this.unavailable()
      return
    }
    this.enabled = true
    this.update(story, 0.14, 0.12)
    const activate = (event: Event) => {
      if (!event.isTrusted || !this.waiting || document.hidden) return
      if (event.target instanceof Element && event.target.closest('#sound, #pSound')) return
      this.unlock()
    }
    for (const type of ['pointerdown', 'pointerup', 'keydown', 'click']) {
      window.addEventListener(type, activate, { capture: true, signal: this.gestures.signal })
    }
  }
  private unlock() {
    // Safari can require both calls within the original user gesture.
    this.blocked = false
    void this.ctx!.resume().catch(() => { this.blocked = true })
    if (this.wantsMusic && !document.hidden) this.soundtrack(true, this.level)
  }
  async toggle() {
    this.init()
    this.enabled = !this.enabled || this.waiting
    if (this.enabled) this.unlock()
    if (this.enabled && this.failed) {
      this.failed = false
      this.track!.load()
    }
  }
  // The song owns its transport. Chapter seeks and the final card never reset it.
  private soundtrack(active: boolean, level: number) {
    const track = this.track!
    const time = this.ctx!.currentTime
    const gain = this.fade!.gain
    if (active !== this.running) {
      this.running = active
      clearTimeout(this.stopTimer)
      const initial = gain.value
      gain.cancelScheduledValues(time)
      gain.setValueAtTime(initial, time)
      if (active) {
        // Network buffering can exceed the entire fade. Wait for the media clock.
        void track
          .play()
          .then(() => {
            if (!this.running) return
            const started = this.ctx!.currentTime
            gain.setValueAtTime(initial, started)
            gain.linearRampToValueAtTime(1, started + 1.8)
          })
          .catch((error) => {
            if (!this.running) return
            if (error.name === 'NotAllowedError') {
              this.blocked = true
              this.running = false
              return
            }
            this.failed = true
            this.running = false
            console.warn('Soundtrack unavailable', error)
            this.unavailable()
          })
      } else {
        gain.linearRampToValueAtTime(0, time + 0.65)
        this.stopTimer = window.setTimeout(() => track.pause(), 680)
      }
    }
    // Account for the recording's quiet tail. Keep the vocal intact on each loop.
    if (active) {
      const tail = Number.isFinite(track.duration)
        ? smooth((track.duration - 3.65 - track.currentTime) / 4)
        : 1
      const intro = smooth(track.currentTime / 1.7)
      this.music!.gain.setTargetAtTime(level * Math.min(intro, tail), time, 0.08)
    }
  }
  dispose() {
    this.gestures.abort()
    this.running = false
    clearTimeout(this.stopTimer)
    this.track?.pause()
    void this.ctx?.close()
  }
  private tone(hz: number, duration: number, level: number, pan: number, delay = 0, bus = this.music!) {
    const ctx = this.ctx!,
      start = ctx.currentTime + delay
    const gain = ctx.createGain(),
      panner = ctx.createStereoPanner()
    panner.pan.value = pan
    gain.connect(panner).connect(bus)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(level, start + (hz < 220 ? 0.85 : 0.024))
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    const osc = ctx.createOscillator()
    osc.frequency.value = hz
    osc.connect(gain)
    osc.start(start)
    osc.stop(start + duration)
  }
  cue(phase: number, pan = 0) {
    if (!this.enabled || !this.ctx) return
    if (phase > 2) {
      this.tone(1056, 0.34, 0.031, pan - 0.13)
      this.tone(1584, 0.46, 0.017, pan + 0.15, 0.08)
      return
    }
    const ctx = this.ctx
    const sample = ctx.createBuffer(1, ctx.sampleRate * 0.32, ctx.sampleRate)
    const data = sample.getChannelData(0)
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() - 0.5) * Math.sin((i / data.length) * Math.PI) * 0.11
    const source = ctx.createBufferSource()
    source.buffer = sample
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = phase < 1 ? 3600 - phase * 620 : 1620 - phase * 540
    const position = ctx.createStereoPanner()
    position.pan.value = pan
    filter.Q.value = 0.8
    source.connect(filter).connect(position).connect(this.master!)
    source.start()
  }
  private score?:{show:Reel,bus:GainNode,t:number}
  private conduct(show:Reel|undefined,volume:number){
    const ctx=this.ctx!,now=ctx.currentTime,prior=this.score,t=show?.clock??0
    const active=show?.active&&show.config.params.musicId==='score'&&t>0&&volume>0
    if(prior&&(!active||prior.show!==show||t<prior.t||t-prior.t>.26)){
      prior.bus.gain.setTargetAtTime(0,now,.04)
      window.setTimeout(()=>prior.bus.disconnect(),250)
      this.score=undefined
    }
    if(!active)return
    if(!this.score){
      const bus=ctx.createGain();bus.gain.value=0;bus.connect(this.master!)
      this.score={show,bus,t:t<.25?-.01:t}
    }
    const s=this.score,m=scores[show.config.id]
    const film=show.config.schemaVersion===2
    const mix=show.config.schemaVersion===2?show.config.params.mix:1
    const breath=film?1-.85*smooth((t-show.sourceLength+6)/4):1
    s.bus.gain.setTargetAtTime(volume*mix*breath,now,.08)
    const beat=Math.floor(t/m.beat)
    if(beat!==Math.floor(s.t/m.beat)){
      const freq=m.base*2**(m.notes[beat%8]/12)
      this.tone(freq,m.decay,.09,Math.sin(beat)*.35,0,s.bus)
      this.tone(freq*1.501,m.decay,.028,-.22,0,s.bus)
    }
    m.marks.forEach((at,i)=>{
      if(s.t<at&&at<=t){
        const note=m.base*2**(m.notes[i%8]/12)
        this.tone(note*2,.38,.045,.36*Math.cos(i),0,s.bus)
        if(show.config.id==='winter-cathedral')this.tone(note/2,4.6,.12,0,0,s.bus)
        if(show.config.id==='the-other-side')this.tone(at<24?66:1174,1.35,at<24?.12:.032,Math.cos(i)*.6,0,s.bus)
        if(show.config.id==='thousand-lights')this.tone(note*3.01,2,.022,Math.cos(i)*.68,.17,s.bus)
        if(show.config.id==='celestial-weaver'&&i<5&&mix>0)this.cue(.65+i*.23,Math.sin(i)*.4)
        if(show.config.id==='celestial-clock')this.tone(1380,.073,.028,-.2,0,s.bus)
        if(show.config.id==='paper-messenger')this.cue(.65+i%4*.25,Math.sin(i)*.27)
      }
    })
    s.t=t
  }
  update(story: Story, volume: number, ambient: number, visit?: Visit, boxVolume = 0,
    show:Reel|undefined=visit?.greeting?undefined:visit?.show) {
    const ctx = this.ctx
    if (!ctx) return
    const time = ctx.currentTime
    const playing = visit?.playing && visit.ready
    this.box!.gain.setTargetAtTime(playing ? boxVolume : 0, time, 0.12)
    const audible = this.enabled && !document.hidden && (visit?.active ? !visit.paused : !story.paused)
    this.level = volume
    this.wantsMusic = audible && !story.quiet && !playing && !this.temporary && !this.failed
    if (ctx.state !== 'running') return
    this.conduct(show,audible&&!story.quiet?volume:0)
    this.soundtrack(this.wantsMusic && !this.blocked, this.score?volume*.24:volume)
    this.master!.gain.setTargetAtTime(audible ? 0.74 : 0, time, audible ? 0.14 : 0.22)
    if (!audible) return
    if (playing) {
      const beat = Math.floor(visit.elapsed / 0.4)
      if (beat !== this.chime) {
        const semitone = [0, 4, 7, 12, 11, 7, 2, 4, 9, 7, 4, 0, -3, 2, 7, 4][beat % 16]
        const hz = 587.33 * 2 ** (semitone / 12)
        this.tone(hz, 1.5, 0.105, 0, 0, this.box)
        this.tone(hz * 2.007, 0.52, 0.026, 0.13, 0, this.box)
        this.chime = beat
      }
    }
    this.wind!.gain.setTargetAtTime(ambient * (0.26 + 0.1 * Math.sin(story.clock * 0.53)), time, 0.3)
    if (story.quiet) return
    if (story.pulse > this.pulse && time - this.last > 0.75) {
      this.last = time
      ;[1, 1.5, 2, 3, 4].forEach((ratio, i) => this.tone(440 * ratio, 3, 0.022, -0.5 + i * 0.25, i * 0.13))
    }
    this.pulse = story.pulse
  }
}
