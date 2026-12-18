import {world} from '../src/world'
import {Story} from '../src/story'
import {play} from '../src/secret/player'
import {draft} from '../src/secret/schema'

const message=document.querySelector('p')!
let player:ReturnType<typeof play>|undefined
const quality=Number(new URLSearchParams(location.search).get('quality')??-1)
const scene=world(new Story(),Number.isInteger(quality)&&quality>=0&&quality<=4?quality:-1,false,()=>location.reload()).then(w=>{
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
  player=play({visual:{...d.visual,lang:'zh'},ready:e.data.preview!=='movie',
    checkpoint:async()=>undefined,replay:async()=>undefined,reveal:async()=>d.letter},
    false,()=>{player=undefined;message.hidden=false;message.textContent='预览结束'},true)
  const current=player
  function sample(){
    if(current!==player)return
    if(current.state.show&&!current.state.show.make&&!current.state.show.failed)requestAnimationFrame(sample)
    else void current.sample(e.data.preview)
  }
  sample()
}
