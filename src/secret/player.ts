import {reel} from '../unwrapping/reel'
import {typeset} from './paper'
import type {Frame} from './ritual'
import type {GiftSource} from './transport'
import type {Letter} from './schema'
import './secret.css'

export function play(source:GiftSource,quiet:boolean,exit:()=>void,preview=false){
  const zh=source.visual.lang==='zh'
  const label=(cn:string,en:string)=>zh?cn:en
  const state:Frame={visual:source.visual,film:quiet||source.ready?source.visual.duration:0,open:0,time:0,turn:0,zoom:1}
  const shell=document.createElement('dialog')
  shell.id='privateFilm'
  shell.innerHTML='<div class="private-controls"><button id="freeze"></button><button id="jump"></button><button id="againPrivate"></button><button id="leavePrivate"></button></div><div class="private-center"><article hidden></article></div><div class="private-bottom"><output aria-live="polite"></output><button id="unwrapPrivate"></button><input type="range" step=".01" min="0" max="8.5" hidden></div>'
  const [pause,skip,replay,close,unwrap]=Array.from(shell.querySelectorAll('button'))
  const scrub=shell.querySelector('input')!,paper=shell.querySelector('article')!,info=shell.querySelector('output')!
  const show=state.show=reel(source.visual.experience)
  const film=show?.independent?show:undefined
  const duration=state.visual.duration
  const length=film?3.5:show?.duration??8.5
  const participate=()=>!!show?.failed||!quiet&&(film?!ready:opening&&!reading)
  const controls=show?.controls(shell,zh)
  shell.dataset.edition=source.visual.experience?.id??'classic'
  scrub.max=String(length)
  let leaving=false
  let paused=false,opening=false,alive=true,reading=false,ready=false,pending=false,failed=false,generation=0
  let content:Letter|undefined,checkpoint:Promise<boolean>|undefined
  const loadReady=()=>source.checkpoint().then(()=>true,()=>false)
  const sync=()=>{
    pause.textContent=paused?label('继续','Play'):label('暂停','Pause')
    close.textContent=label('返回','Return')
    skip.textContent=label('跳过','Skip')
    replay.textContent=label('重播','Replay')
    unwrap.textContent=failed?label('重试','Try again'):label('打开礼物','Open your gift')
    if(film&&!failed)unwrap.textContent=label('开启信笺','Open the letter')
    controls?.update(participate())
    skip.hidden=ready&&!opening||reading||opening&&state.open>=length
    replay.hidden=!ready||pending
    linger.hidden=!reading
    pause.hidden=reading||ready&&!opening
    unwrap.hidden=!ready||opening&&!failed||!!show&&!show.make
    scrub.hidden=!opening||reading||quiet||source.visual.experience?.params.allowInteractive===false
    scrub.ariaLabel=show?label('开盒进度','Opening progress'):label('手动解带','Unwrap manually')
    shell.dataset.phase=reading?'reading':opening?'unwrapping':ready?'ready':'film'
  }
  const linger=document.createElement('button')
  if(film){
    replay.after(linger)
    linger.textContent=label('留在此处','Stay here')
    linger.onclick=()=>{
      paper.hidden=!paper.hidden
      linger.textContent=paper.hidden?label('继续阅读','Read again'):label('留在此处','Stay here')
    }
  }
  function destroy(){
    if(!alive)return
    controls?.remove()
    alive=false;content=undefined;paper.replaceChildren();shell.close();shell.remove();exit()
  }
  function finish(){
    ready=true;state.film=duration;paused=false
    if(film)film.time=film.duration
    checkpoint=loadReady();sync()
  }
  async function reveal(){
    if(!ready||pending||reading||leaving||show&&!show.make)return
    const run=generation
    pending=opening=true;failed=paused=false;info.textContent=''
    if(quiet)seek(length)
    sync()
    try{
      if(!await checkpoint)await source.checkpoint()
      if(!alive||run!==generation)return
      const letter=await source.reveal()
      if(alive&&run===generation)content=letter
    }catch{
      if(alive&&run===generation){
        failed=true
        info.textContent=label('信笺暂时无法送达，请重试。','The letter could not be delivered. Please try again.')
      }
    }finally{if(run===generation){pending=false;sync()}}
  }
  function seek(t:number){
    if(film)film.opening=t
    else if(show){show.manual=false;show.time=t}
    state.open=t
  }
  function leave(){
    if(!show||quiet||(!opening&&!film)||leaving||!show.make)return destroy()
    generation++;leaving=true;content=undefined;paper.replaceChildren();paper.hidden=true
    shell.dataset.phase='returning';controls?.update(false)
  }
  function tick(dt:number){
    if(!alive)return
    if(show&&leaving){
      show.exit=Math.min(1,show.exit+dt/2.5)
      if(show.exit===1)destroy()
      return
    }
    if(show){
      controls?.update(participate())
      if(ready&&!opening)unwrap.hidden=!show.make
      if(!show.make&&(film||state.film>=duration*.48))return
    }
    if(paused)return
    if(!quiet)state.time+=dt
    if(!ready){
      if(film){
        film.advance(dt)
        state.film=duration*film.time/film.duration
        if(film.time>=film.duration)finish()
      }else if((state.film+=dt)>=duration)finish()
    }
    if(opening&&!reading&&(state.open<length||content||!info.textContent)){
      if(film)seek(Math.min(length,state.open+dt))
      else if(show){show.advance(dt);state.open=show.time}
      else state.open=Math.min(length,state.open+dt)
      scrub.value=String(state.open)
      if(state.open>=length){
        if(content){
          typeset(paper,{visual:state.visual,letter:content},!quiet)
          paper.hidden=false;reading=true;info.textContent='';paper.focus()
        }else if(pending)info.textContent=label('正在取信…','Bringing your letter…')
        sync()
      }
    }
  }
  scrub.oninput=()=>{seek(+scrub.value);paused=state.open<length;sync()}
  pause.onclick=()=>{paused=!paused;sync()}
  skip.onclick=()=>{if(opening){seek(length);paused=false}else finish();sync()}
  close.onclick=leave;shell.oncancel=e=>{e.preventDefault();leave()}
  unwrap.onclick=()=>void reveal()
  shell.onclick=e=>{
    if(!ready||opening||e.target!==shell||dragged)return
    if(state.hit?.(e.clientX,e.clientY))void reveal()
  }
  let dragged=false
  if(preview){
    shell.onpointerdown=()=>dragged=false
    shell.onpointermove=e=>{if(e.buttons===1&&ready){dragged=true;state.turn+=e.movementX*.015}}
    shell.onwheel=e=>{if(!reading)state.zoom=Math.max(.65,Math.min(1.6,state.zoom+e.deltaY*.001))}
    shell.ondblclick=()=>{state.turn=0;state.zoom=1}
  }
  replay.onclick=()=>{
    show?.reset()
    linger.textContent=label('留在此处','Stay here')
    generation++;content=undefined;info.textContent='';paper.replaceChildren();paper.hidden=true
    ready=opening=reading=paused=failed=false;state.open=state.time=state.film=0
    if(quiet)finish()
    sync()
    void source.replay().catch(()=>info.textContent=label('重播次数暂未同步','Replay count not synced'))
  }
  document.body.append(shell);shell.showModal();sync()
  if(state.film>=duration)finish()
  async function sample(part:string){
    if(!preview||part==='box'||part==='movie'||!alive)return
    if(show&&!show.make)return
    if(film&&part!=='reading'&&part!=='exit'){
      generation++;pending=failed=leaving=false;film.exit=0
      info.textContent=''
      const fraction=part.startsWith('at-')?Number(part.slice(3)):part==='first'?.07:part==='middle'?.55:1
      if(!Number.isFinite(fraction)||fraction<0||fraction>1)return
      film.time=fraction*film.duration;state.film=fraction*duration
      paper.hidden=true;content=undefined;reading=opening=false;state.open=film.opening=0
      ready=fraction===1;paused=true;sync();return
    }
    if(!ready)finish()
    opening=true
    await reveal()
    if(!alive)return
    if(part==='reading'){
      seek(length)
      tick(0)
    }else{
      seek(length*(part==='first'?.07:part==='middle'?.55:1))
      if(show)show.advance(0)
    }
    if(part==='exit')leave()
    else if(!reading){paused=true;sync()}
  }
  return {state,tick,destroy,sample,get paused(){return paused}}
}
