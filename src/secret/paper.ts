import type { Draft } from './schema'
import './paper.css'

function luminance(color:string){
  return [.2126,.7152,.0722].reduce((total,weight,i)=>{
    const x=parseInt(color.slice(i*2+1,i*2+3),16)/255
    return total+weight*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  },0)
}
export function typeset(node:HTMLElement,{letter:l,visual:v}:Pick<Draft,'letter'|'visual'>,animate=true){
  node.replaceChildren()
  node.className='noel-paper '+v.theme
  node.lang=v.lang
  node.tabIndex=0
  const a=luminance(l.stock),b=luminance(l.ink)
  const color=(Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5?l.ink:a>.18?'#05070a':'#ffffff'
  Object.assign(node.style,{backgroundColor:l.stock,color,fontSize:l.size+'px',lineHeight:String(l.leading),
    textAlign:l.align,fontFamily:l.font==='serif'?'Georgia, "Songti SC", SimSun, serif':'Manrope, sans-serif',letterSpacing:l.space+'px'})
  node.style.setProperty('--grain',String(l.grain*.045))
  node.dataset.reveal=animate?l.reveal:'instant'
  node.dataset.foil=String(l.foil)
  let count=0
  function line(tag:string,value:string) {
    const p=document.createElement(tag)
    p.textContent=value
    p.style.animationDelay=Math.min(2.5,.17*count++)+'s'
    node.append(p)
    return p
  }
  if(l.title) line('h2',l.title)
  if(l.to) line('p',l.to)
  for(const value of l.body.split(/\r?\n/)){
    if(l.format==='plain'){line('div',value||'\u00a0');continue}
    const el=line(/^#{1,3} /.test(value)?'h3':value.startsWith('> ')?'blockquote':'div','')
    const content=value.replace(/^(?:#{1,3}|>) /,'').replace(/^[-*] /,'• ')||'\u00a0'
    for(const token of content.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)){
      if(/^\*\*[^*]+\*\*$/.test(token)||/^\*[^*]+\*$/.test(token)){
        const strong=token.startsWith('**')
        const element=document.createElement(strong?'strong':'em')
        element.textContent=token.slice(strong?2:1,strong?-2:-1)
        el.append(element)
      } else el.append(token)
    }
  }
  if(l.from) line('address',l.from).style.fontStyle=l.italic?'italic':'normal'
  if(l.date) line('time',l.date)
  if(l.seal!=='none') line('b',l.seal==='star'?'✧':'❄').className='wax'
  node.scrollTop=0
}
