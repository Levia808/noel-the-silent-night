// One small, deterministic constellation. No scene dependencies or wall-clock progress.
export function stars(canvas:HTMLCanvasElement,still:boolean){
  const ctx=canvas.getContext('2d')
  const sparse=still || navigator.hardwareConcurrency<5
  let seed=1225
  const rnd=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296
  const points=Array.from({length:sparse?135:580},(_,i)=>{
    const t=Math.sqrt(rnd()), ring=i%4===0
    const x=ring?Math.sin(34*t)*.93:rnd()*2-1
    return {x:x*t*.32,y:t*(.92+.08*x*x),phase:rnd()*6.28,r:.5+rnd()**3*1.65,
      rank:rnd()*100,activated:-1,dx:rnd()-.5}
  })
  let previous=-1
  return (value:number,now:number)=>{
    if(!ctx)return
    const w=innerWidth,h=innerHeight,d=Math.min(sparse?1:1.6,devicePixelRatio)
    if(canvas.width!==Math.floor(w*d)||canvas.height!==Math.floor(h*d)){
      canvas.width=w*d;canvas.height=h*d;previous=-1
    }
    if((still||sparse)&&previous===value)return
    previous=value
    ctx.setTransform(d,0,0,d,0,0)
    ctx.clearRect(0,0,w,h)
    const top=h*(h<560?.275:w<h?.36:.377), height=Math.min(.72*h-top,w*.95)
    ctx.translate(w/2,top)
    ctx.globalCompositeOperation='lighter'
    const halo=(y:number,r:number,c:string)=>{
      const g=ctx.createRadialGradient(0,y,0,0,y,r)
      g.addColorStop(0,c);g.addColorStop(1,'rgba(255,158,48,0)')
      ctx.fillStyle=g
      ctx.fillRect(-r,y-r,r*2,r*2)
    }
    ctx.globalAlpha=.28+value*.007
    halo(height*.66,height*.43,'rgba(255,163,49,.16)')
    for(const p of points){
      if(value<p.rank){p.activated=-1;continue}
      if(p.activated<0)p.activated=now
      const age=still||sparse||value===100?0:Math.max(0,1-(now-p.activated)/540)**2
      const x=(p.x+age*p.dx)*height,y=(p.y-age*.14)*height
      const r=p.r*Math.min(1.4,height/240+.22)
      ctx.globalAlpha=.73+.26*Math.sin(p.phase+now*.002)
      ctx.fillStyle=p.r>1.3?'#ffdda0':'#e18b39'
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
      ctx.globalAlpha=.1
      ctx.beginPath();ctx.arc(x,y,2.7*r,0,Math.PI*2);ctx.fill()
      if(y>.65*height){
        ctx.globalAlpha=.18
        ctx.fillRect(x-3*r+Math.sin(y*54)*6,2*height-y,6*r,.8)
      }
    }
    ctx.globalAlpha=.55+value*.0045
    halo(0,42,'#ee922e99')
    halo(0,16,'#ffdf86')
    ctx.fillStyle='#fff2c4'
    ctx.beginPath()
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,r=i%2?2.2:13+value*.054
      ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r*1.38)
    }
    ctx.fill()
  }
}
