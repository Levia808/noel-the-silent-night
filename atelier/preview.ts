import {world} from '../src/world'
import {Story} from '../src/story'
import {play} from '../src/secret/player'
import {draft} from '../src/secret/schema'

const message=document.querySelector('p')!
let player:ReturnType<typeof play>|undefined
const quality=Number(new URLSearchParams(location.search).get('quality')??-1)
const hud=document.createElement('output')
hud.hidden=true
hud.style.cssText='position:fixed;inset:6%;border:1px dashed #ffeec277;pointer-events:none;color:#fff;text-shadow:0 1px 3px #000'
const scene=world(new Story(),Number.isInteger(quality)&&quality>=0&&quality<=4?quality:-1,location.search.includes('backend=gl'),()=>location.reload()).then(w=>{
  if(!w.presents)throw Error('asset')
  document.body.prepend(w.canvas);message.hidden=true
  let last=0,lastHud=0
  function frame(now:number){
    const dt=last?Math.min(.1,(now-last)/1000):0;last=now
    if(player){
      player.tick(dt)
      const start=performance.now()
      w.render(dt,false,0,player.state)
      if(!hud.hidden&&now-lastHud>300){
        lastHud=now
        const info=w.renderer.info
        hud.textContent=(w.gpu?'WebGPU':'WebGL 2')+' · '+w.canvas.width+'×'+w.canvas.height+' · CPU '+(performance.now()-start).toFixed(1)+' ms · '+info.render.drawCalls+' 次绘制 · '+Math.round(info.memory.total/1048576)+' MiB'
      }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  window.onpagehide=()=>w.dispose()
}).catch(()=>{message.hidden=false;message.textContent='预览加载失败，请重新打开'})
window.onmessage=async e=>{
  if(e.origin!==location.origin||e.source!==parent)return
  if(e.data?.diagnostic){hud.hidden=!hud.hidden;return}
  if(typeof e.data?.seek==='string'&&/^at-(0(\.\d+)?|1)$/.test(e.data.seek)){
    await player?.sample(e.data.seek);return
  }
  const result=draft.safeParse(e.data?.draft)
  if(!result.success)return
  await scene
  const d=result.data
  player?.destroy()
  player=play({visual:{...d.visual,lang:'zh'},ready:e.data.preview!=='movie',
    checkpoint:async()=>undefined,replay:async()=>undefined,reveal:async()=>d.letter},
    false,()=>{player=undefined;message.hidden=false;message.textContent='预览结束'},true)
  document.getElementById('privateFilm')?.append(hud)
  const current=player
  function sample(){
    if(current!==player)return
    if(current.state.show&&!current.state.show.make&&!current.state.show.failed)requestAnimationFrame(sample)
    else void current.sample(e.data.preview)
  }
  sample()
}
