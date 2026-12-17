import {world} from '../src/world'
import {Story} from '../src/story'
import {play} from '../src/secret/player'
import {draft} from '../src/secret/schema'

const message=document.querySelector('p')!
let player:ReturnType<typeof play>|undefined
const scene=world(new Story(),innerWidth<500?1:2,false,()=>location.reload()).then(w=>{
  if(!w.presents)throw Error('asset')
  document.body.prepend(w.canvas);message.hidden=true
  let last=0
  function frame(now:number){
    const dt=last?Math.min(.1,(now-last)/1000):0;last=now
    if(player){
      player.tick(dt)
      w.render(dt,false,0,player.state)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  window.onpagehide=()=>w.dispose()
}).catch(()=>{message.hidden=false;message.textContent='预览加载失败，请重新打开'})
window.onmessage=async e=>{
  if(e.origin!==location.origin||e.source!==parent)return
  const result=draft.safeParse(e.data?.draft)
  if(!result.success)return
  await scene
  const d=result.data
  player?.destroy()
  player=play({visual:{...d.visual,lang:'zh'},ready:e.data.preview==='box',
    checkpoint:async()=>undefined,replay:async()=>undefined,reveal:async()=>d.letter},
    false,()=>{player=undefined;message.hidden=false;message.textContent='预览结束'},true)
}
