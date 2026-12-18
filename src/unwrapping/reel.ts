import type {Edition,Experience,Id} from './config'
import type {GiftId} from '../scene/gifts'
import type {Factory} from './stage'
import {tracks} from './shots'
import {plan} from '../loading/assets'

export const assignments:Record<GiftId,Id>={
  stardust:'classic',letter:'classic',music:'classic',celestial:'the-other-side',secret:'winter-cathedral',wish:'celestial-weaver',crystal:'thousand-lights'
}
const editions={
  'the-other-side':()=>import('./mirror'),
  'celestial-weaver':()=>import('./weaver'),
  'winter-cathedral':()=>import('./cathedral'),
  'thousand-lights':()=>import('./lanterns'),
  universe:()=>import('./universe'),
  'celestial-clock':()=>import('./clock'),
  'paper-messenger':()=>import('./paper'),
  'frozen-memory':()=>import('./frozen')
}
// Only keep the last speculative decode. Selection consumes it, including on an immediate click.
let forecast:{id:Edition['id'],task:Promise<Factory>}|undefined
async function prepare(id:Edition['id']){
  const module=await editions[id]()
  return 'prepare' in module?module.prepare():module.create
}
export function hint(id:Id){
  const network=(navigator as Navigator & {connection?:{saveData:boolean,effectiveType?:string}}).connection
  if(id==='classic'||forecast?.id===id||network?.saveData||/2g/.test(network?.effectiveType??'')||plan.save)return
  const task=prepare(id)
  forecast={id,task}
  void task.catch(()=>{
    if(forecast?.task===task)forecast=undefined
    console.warn('Film prefetch unavailable. Will retry on selection.')
  })
}
const actions={
  'the-other-side':[18,'引导镜光','Steer the reflection'],
  'celestial-weaver':[6,'抽出金丝','Pull the thread'],
  'winter-cathedral':[36,'点亮拱廊','Light the arches'],
  'thousand-lights':[13,'引领灯火','Guide a light'],
  universe:[16,'连星 · 拖动观星','Link stars · Drag to orbit'],
  'celestial-clock':[17,'转动星环','Align rings'],
  'paper-messenger':[3,'折翼 · 拖动引航','Fold wings · Drag to guide'],
  'frozen-memory':[7,'长按或轻触暖冰','Hold or tap to warm']
} as const
export function reel(e?:Experience){
  return e&&e.id!=='classic'?new Reel(e):undefined
}
export class Reel {
  config:Edition
  duration:number
  make?:Factory
  failed=false
  manual=false
  progress=0
  guide=0
  holding=false
  exit=0
  time=0
  opening=0
  private attempt=0
  get independent(){return this.config.schemaVersion===2}
  get sourceLength(){return tracks[this.config.id]?.at(-1)?.[0]??(this.config.id==='frozen-memory'?25:24)}
  get short(){return this.duration!==this.sourceLength&&this.independent}
  cut(short:boolean){
    const fraction=this.time/this.duration
    this.duration=short?24:this.sourceLength
    this.time=this.duration*fraction
  }
  constructor(config:Edition){
    this.config=config
    this.duration=config.schemaVersion===2?(config.params.cut==='short'?24:this.sourceLength):config.params.durationSec
    this.load()
  }
  load(){
    this.failed=false
    const n=++this.attempt
    performance.mark(this.config.id+'-requested')
    const task=forecast?.id===this.config.id?forecast.task:prepare(this.config.id)
    forecast=undefined
    task.then(make=>{if(n===this.attempt){this.make=make;performance.mark(this.config.id+'-decoded')}},
      ()=>{if(n===this.attempt)this.failed=true})
  }
  get clock(){return this.time/this.duration*this.sourceLength}
  get gate(){return actions[this.config.id][0]}
  get active(){return !!this.make && this.time<this.duration && !this.exit}
  reset(){
    this.time=this.progress=this.guide=this.exit=this.opening=0
    this.holding=this.manual=false
  }
  advance(dt:number){
    if(!this.active)return
    if(this.manual&&this.holding&&(this.independent||this.config.id==='frozen-memory'))this.progress=Math.min(1,this.progress+dt*.54)
    const span=this.config.id==='universe'?4:this.config.id==='frozen-memory'?5:3
    const limit=this.manual&&this.progress<1?(this.gate+span*this.progress)*this.duration/this.sourceLength:this.duration
    this.time=Math.max(this.time,Math.min(limit,this.time+dt))
  }
  controls(host:HTMLElement,zh:boolean){
    const box=document.createElement('div')
    box.className='opening-actions'
    const button=()=>{const el=document.createElement('button');el.type='button';box.append(el);return el}
    const mode=button(),act=button(),cut=this.independent?button():null
    if(cut)cut.onclick=()=>this.cut(!this.short)
    const label=(a:string,b:string)=>zh?a:b
    mode.onclick=()=>{
      if(this.failed)this.load()
      else {this.manual=!this.manual;this.guide=0;this.holding=false}
    }
    const step=()=>this.progress=Math.min(1,this.progress+(this.config.id==='universe'?1/6+.00001:.25))
    act.onclick=step
    let x=0
    act.onpointerdown=e=>{act.setPointerCapture(e.pointerId);x=e.clientX;this.holding=true}
    act.onpointermove=e=>{
      if(!this.holding)return
      const dx=e.clientX-x;x=e.clientX
      this.guide=Math.max(-1,Math.min(1,this.guide+dx/110))
      if(this.independent||this.config.id==='celestial-clock')this.progress=Math.min(1,this.progress+Math.abs(dx)/240)
    }
    act.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();this.guide=Math.max(-1,Math.min(1,this.guide+(e.key==='ArrowLeft'?-.2:.2)))
        if(this.config.id==='celestial-clock')step()
      }
    }
    const stop=()=>this.holding=false
    act.onlostpointercapture=act.onpointercancel=act.onblur=stop
    window.addEventListener('blur',stop)
    host.append(box)
    return {
      update:(visible:boolean)=>{
        box.hidden=!visible || !!this.exit || this.time>=this.duration || (!!this.make&&!this.config.params.allowInteractive)
        if(box.hidden)return
        if(cut){
          cut.hidden=this.manual||!this.make
          const text=this.short?label('导演版','Director’s cut'):label('精简版','Short cut')
          if(cut.textContent!==text)cut.textContent=text
        }
        const caption=this.failed?label('加载失败 · 重试','Retry loading'):!this.make?label('正在准备…','Preparing…'):this.manual?label('自动完成','Auto finish'):label('亲手开启','Participate')
        if(mode.textContent!==caption)mode.textContent=caption
        mode.disabled=!this.failed&&!this.make
        act.hidden=!this.manual
        const prompt=actions[this.config.id][zh?1:2]+'  '+Math.round(this.progress*100)+'%'
        if(act.textContent!==prompt)act.textContent=prompt
      },
      remove:()=>{window.removeEventListener('blur',stop);box.remove()}
    }
  }
}
