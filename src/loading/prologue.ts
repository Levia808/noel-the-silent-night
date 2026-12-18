import { el } from '../ui'
import { plan,prepare,settle,forgetBuffers } from './assets'
import { percent, type Profile } from './plan'
import { stars } from './stars'
import type { World } from '../world'
import type { Sound } from '../audio'
import type { Story } from '../story'

const stageLabels=[
  ['Establishing the night','夜幕正在降临'],
  ['Assembling a winter world','冬夜世界正在成形'],
  ['Giving shape to little wonders','微小奇迹逐渐成形'],
  ['Illuminating the silent night','点亮寂静之夜'],
  ['Preparing the first frame','准备第一帧冬夜'],
  ['Ready to enter','冬夜已准备就绪'],
  ['Reconnecting to the night','正在重新连接冬夜'],
  ['A quiet moment offline','此刻暂未连接网络'],
  ['Unable to load this scene','未能载入场景'],
]
const button=(id:string)=>el<HTMLButtonElement>(id)
const mb=(n:number)=>(n/1e6).toFixed(2)+' MB'
export const paint=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))

export function prologue(story:Story,sound:Sound,secret:boolean,launch:()=>Promise<void>){
  const root=el('prologue'), bar=el('track'), info=el('pInfo')
  const lights=el<HTMLCanvasElement>('pLights'),draw=stars(lights,story.quiet)
  const text=(en:string,zh:string)=>document.documentElement.lang==='en'?en:zh
  let stage=0,shown=0,previous=0,raf=0,automatic=true,disposed=false,failed=false
  let controller=new AbortController(),resume=()=>{}
  const manual=()=>!automatic && stage===5
  el('pEmergency').hidden=true
  el('hud').inert=el('stage').inert=true
  for(const item of root.querySelectorAll<HTMLElement>('.pChoices,.pTools')) item.hidden=false
  function soundLabel(){
    const label=sound.waiting?text('Tap for sound','点击播放声音'):
      sound.enabled?text('Sound on','声音已开启'):text('Sound off','开启声音')
    if(button('pSound').textContent!==label)button('pSound').textContent=label
  }
  function labels(){
    button('pLang').textContent=text('中文','EN')
    soundLabel()
    button('pAuto').textContent=automatic?text('Auto enter','自动进入'):text('Manual entry','手动进入')
    button('pAuto').setAttribute('aria-pressed',String(automatic))
    button('pQuick').textContent=plan.profile==='normal'?text('Quick entry','快速进入'):text('Full quality','等待高清')
    button('pSave').textContent=text('Save data','低流量')
    button('pSave').setAttribute('aria-pressed',String(plan.save))
    button('pDetail').textContent=text('Details','详情')+(info.hidden?' ＋':' −')
    button('pEnter').textContent=text('Enter the Night','进入冬夜')
    button('pRetry').textContent=text('Retry','重试')
    button('pRetry').hidden=!failed
    button('pAuto').hidden=manual()
    button('pEnter').hidden=!manual()
    button('pQuick').hidden=button('pSave').hidden=stage>=2 && !failed
    el('pChoice').textContent=failed?plan.failed:plan.save?text('Light scene · HD off','轻量场景 · 高清已关闭'):
      plan.profile==='light'?text('Light scene · HD follows','轻量场景 · 稍后补全高清'):''
  }
  function update(now:number){
    const fraction=plan.decoded.size/(plan.core.size||1)
    const target=percent(plan.loaded,plan.total,fraction,stage>=4,stage>=4,stage===5)
    shown=stage===5||stage===4?target:Math.min(target,shown+Math.ceil((target-shown)*.34))
    const paint=performance.getEntriesByName('first-contentful-paint')[0]
    if(paint && !performance.getEntriesByName('shell-visible').length)performance.mark('shell-visible',{startTime:paint.startTime})
    const index=failed?(navigator.onLine?8:7):stage===1&&plan.retries&& !plan.loaded?6:stage
    const line=text(...stageLabels[index] as [string,string])
    if(el('pStage').textContent!==line)el('pStage').textContent=line
    const value=shown+'%'
    if(el('pNum').textContent!==value){
      el('pNum').textContent=value
      bar.setAttribute('aria-valuenow',String(shown))
      bar.querySelector('i')!.style.width=value
    }
    if(!info.hidden) {
      const rate=plan.rate && stage===1 && !failed?plan.rate:0
      info.textContent=mb(plan.loaded)+' / '+mb(plan.total)+'  ·  '+(rate?mb(rate)+'/s  ·  ≈ '+Math.ceil((plan.total-plan.loaded)/rate)+' s':'—')+
        '\n'+text('Cached ','已缓存 ')+mb(plan.cached)+'  ·  '+text('Retries ','重试 ')+plan.retries+
        '\n'+(stage===1?plan.current:line)
    }
    sound.update(story,.14,.12)
    soundLabel()
    draw(shown,now)
  }
  function tick(now:number){
    if(disposed)return
    if(!document.hidden && now-previous>(story.quiet?120:42)){update(now);previous=now}
    raf=requestAnimationFrame(tick)
  }
  function change(next:number){
    stage=next
    labels()
    update(performance.now())
  }
  async function begin(profile:Profile){
    controller.abort()
    controller=new AbortController()
    const {signal}=controller
    failed=false
    await settle()
    if(signal.aborted)return
    shown=0
    try{
      const resources=prepare(profile,signal,secret)
      change(1)
      await Promise.all([resources,import('../world')])
      if(signal.aborted)return
      change(2)
      await paint()
      if(!signal.aborted)await launch()
    }catch(error){
      if(signal.aborted)return
      controller.abort()
      failed=true
      plan.downloading=false
      console.warn('Scene unavailable',plan.failed,(error as Error).name)
      change(1)
    }
  }
  button('pLang').onclick=()=>{el('lang').click();change(stage)}
  button('pSound').onclick=async()=>{
    try{await sound.toggle();sound.update(story,.14,.12);el('sound').classList.toggle('active',sound.enabled)}
    catch{button('pSound').disabled=true}
    labels()
  }
  button('pDetail').onclick=()=>{
    info.hidden=!info.hidden
    button('pDetail').setAttribute('aria-expanded',String(!info.hidden))
    labels()
  }
  button('pAuto').onclick=()=>{automatic=!automatic;labels()}
  button('pEnter').onclick=()=>resume()
  button('pQuick').onclick=()=>{
    if(plan.profile==='light'){
      plan.save=false
      try{localStorage.removeItem('noel.save')}catch{ /* transient preference only */ }
    }
    void begin(plan.profile==='normal'?'light':'normal')
  }
  button('pSave').onclick=()=>{
    plan.save=!plan.save
    try{localStorage.setItem('noel.save',plan.save?'1':'0')}catch{ /* transient preference only */ }
    if(plan.save && plan.profile==='normal')void begin('light')
    else labels()
  }
  function retry(){if(failed)void begin(plan.profile)}
  button('pRetry').onclick=retry
  window.addEventListener('online',retry)
  function close(){
    disposed=true
    forgetBuffers()
    for(const button of root.querySelectorAll('button'))button.onclick=null
    cancelAnimationFrame(raf)
    window.removeEventListener('online',retry)
    root.remove()
    lights.width=lights.height=0
    el('hud').inert=el('stage').inert=false
  }
  sound.start(story)
  performance.mark('bootstrap-ready')
  tick(performance.now())
  const option=new URLSearchParams(location.search).get('data')
  try{if(localStorage.getItem('noel.save')==='1')plan.save=true}catch{ /* transient preference only */ }
  if(option==='low')plan.save=true
  void begin(plan.save||option==='fast'?'light':plan.profile)
  return {
    get active(){return !disposed},
    close,
    async gpu(){change(3);await paint()},
    async enter(w:World){
      performance.mark('first-frame-submitted')
      change(4)
      if(w.gpu){
        const backend=w.renderer.backend as unknown as {device:GPUDevice}
        await backend.device.queue.onSubmittedWorkDone()
      }
      await paint()
      if(!w.canvas.width || !w.canvas.isConnected || plan.decoded.size!==plan.core.size)throw Error('Incomplete frame')
      performance.mark('scene-ready')
      change(5)
      if(!automatic)await new Promise<void>(resolve=>{resume=resolve;button('pEnter').focus()})
      const duration=story.quiet?0:plan.cached===plan.total?90:480
      if(duration){
        const project=(y:number)=>w.camera.camera.position.clone().set(0,y,0).project(w.camera.camera)
        const top=project(13.08),foot=project(0)
        const start=innerHeight<560?.275:innerHeight>innerWidth?.36:.377
        const k=(top.y-foot.y)/2/(.72-start)
        if(k>.4 && k<1.6 && !location.hash){
          lights.style.transformOrigin='50% '+start*100+'%'
          lights.animate([{transform:'none'},{transform:'translate('+top.x*50+'%, '+((1-top.y)/2-start)*100+'%) scale('+k+')'}],{duration,fill:'forwards'})
        }
        await root.animate([{opacity:1},{opacity:0}],{duration,fill:'forwards'}).finished
      }
      close()
      performance.mark('transition-finished')
    }
  }
}
