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
  const duration=state.visual.duration
  let paused=false,opening=false,alive=true,reading=false,ready=false,pending=false,failed=false,generation=0
  let content:Letter|undefined,checkpoint:Promise<boolean>|undefined
  const loadReady=()=>source.checkpoint().then(()=>true,()=>false)
  const sync=()=>{
    pause.textContent=paused?label('继续','Play'):label('暂停','Pause')
    close.textContent=label('返回','Return')
    skip.textContent=label('跳过','Skip')
    replay.textContent=label('重播','Replay')
    unwrap.textContent=failed?label('重试','Try again'):label('打开礼物','Open your gift')
    skip.hidden=ready&&!opening||reading||opening&&state.open>=8.5
    replay.hidden=!ready||pending
    pause.hidden=reading||ready&&!opening
    unwrap.hidden=!ready||opening&&!failed
    scrub.hidden=!opening||reading||quiet; scrub.ariaLabel=label('手动解带','Unwrap manually')
    shell.dataset.phase=reading?'reading':opening?'unwrapping':ready?'ready':'film'
  }
  function destroy(){
    alive=false;content=undefined;paper.replaceChildren();shell.close();shell.remove();exit()
  }
  function finish(){
    ready=true;state.film=duration;paused=false
    checkpoint=loadReady();sync()
  }
  async function reveal(){
    if(!ready||pending||reading)return
    const run=generation
    pending=opening=true;failed=paused=false;info.textContent=''
    if(quiet)state.open=8.5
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
  function tick(dt:number){
    if(!alive||paused)return
    if(!quiet)state.time+=dt
    if(!ready){
      state.film+=dt
      if(state.film>=duration)finish()
    }
    if(opening&&!reading&&(state.open<8.5||content||!info.textContent)){
      state.open=Math.min(8.5,state.open+dt)
      scrub.value=String(state.open)
      if(state.open>=8.5){
        if(content){
          typeset(paper,{visual:state.visual,letter:content},!quiet)
          paper.hidden=false;reading=true;info.textContent='';paper.focus()
        }else if(pending)info.textContent=label('正在取信…','Bringing your letter…')
        sync()
      }
    }
  }
  scrub.oninput=()=>{state.open=+scrub.value;paused=state.open<8.5;sync()}
  pause.onclick=()=>{paused=!paused;sync()}
  skip.onclick=()=>{if(opening){state.open=8.5;paused=false}else finish();sync()}
  close.onclick=destroy;shell.oncancel=e=>{e.preventDefault();destroy()}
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
    generation++;content=undefined;info.textContent='';paper.replaceChildren();paper.hidden=true
    ready=opening=reading=paused=failed=false;state.open=state.time=state.film=0
    if(quiet)finish()
    sync()
    void source.replay().catch(()=>info.textContent=label('重播次数暂未同步','Replay count not synced'))
  }
  document.body.append(shell);shell.showModal();sync()
  if(state.film>=duration)finish()
  return {state,tick,destroy,get paused(){return paused}}
}
