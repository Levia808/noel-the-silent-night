import type {Edition,Experience,Id} from './config'
import type {GiftId} from '../scene/gifts'
import type {Factory} from './stage'

export const assignments:Record<GiftId,Id>={
  stardust:'classic',letter:'classic',music:'classic',celestial:'universe',secret:'celestial-clock',wish:'paper-messenger',crystal:'frozen-memory'
}
const editions={
  universe:()=>import('./universe'),
  'celestial-clock':()=>import('./clock'),
  'paper-messenger':()=>import('./paper'),
  'frozen-memory':()=>import('./frozen')
}
export function hint(id:Id){
  if(id!=='classic' && !(navigator as Navigator & {connection?:{saveData:boolean}}).connection?.saveData)
    void editions[id]().catch(()=>console.warn('Opening will load on demand'))
}
const actions={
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
  private attempt=0
  constructor(config:Edition){
    this.config=config
    this.duration=config.params.durationSec
    this.load()
  }
  load(){
    this.failed=false
    const n=++this.attempt
    editions[this.config.id]().then(m=>{if(n===this.attempt)this.make=m.create},
      ()=>{if(n===this.attempt)this.failed=true})
  }
  get clock(){return this.time/this.duration*(this.config.id==='frozen-memory'?25:24)}
  get gate(){return actions[this.config.id][0]}
  get active(){return !!this.make && this.time<this.duration && !this.exit}
  reset(){
    this.time=this.progress=this.guide=this.exit=0
    this.holding=this.manual=false
  }
  advance(dt:number){
    if(!this.active)return
    if(this.manual&&this.holding&&this.config.id==='frozen-memory')this.progress=Math.min(1,this.progress+dt*.54)
    const span=this.config.id==='universe'?4:this.config.id==='frozen-memory'?5:3
    const limit=this.manual&&this.progress<1?(this.gate+span*this.progress)*this.duration/(this.config.id==='frozen-memory'?25:24):this.duration
    this.time=Math.max(this.time,Math.min(limit,this.time+dt))
  }
  controls(host:HTMLElement,zh:boolean){
    const box=document.createElement('div')
    box.className='opening-actions'
    const button=()=>{const el=document.createElement('button');el.type='button';box.append(el);return el}
    const mode=button(),act=button()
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
      if(this.config.id==='celestial-clock')this.progress=Math.min(1,this.progress+Math.abs(dx)/240)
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
