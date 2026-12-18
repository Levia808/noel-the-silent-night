import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tracks} from '../../src/unwrapping/shots.ts'
await mkdir('.work/boards',{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
const page=await b.newPage()
await page.route('**/board',r=>r.fulfill({contentType:'text/html',body:'<title>Projection</title>'}))
await page.goto('http://127.0.0.1:5190/board')
for(const [id,keys] of Object.entries(tracks)){
 const frames=await page.evaluate(async ({id,end})=>{
  const T=await import('/node_modules/three/build/three.module.js'),{shotAt}=await import('/src/unwrapping/shots.ts')
  const s=new T.Scene(),c=new T.PerspectiveCamera(45,16/9,.05,110),r=new T.WebGLRenderer()
  r.setSize(480,270);r.setClearColor(0x282e37)
  function block(x,y,z,w,h,d){
    const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshNormalMaterial({flatShading:true}))
    o.position.set(x,y,z);s.add(o);return o
  }
  block(0,0,10,100,.05,100)
  for(let i=0;i<5;i++)block(0,2+i*2.35,0,7-i*1.25,2.5,7-i*1.25)
  const hero=block(0,1.35,10,1.5,1,1),extras=Array.from({length:80},()=>block(0,0,0,1,1,1))
  const frames=[]
  for(let t=0;t<=end;t+=.5){
    const {eye,focus,fov}=shotAt(id,t);c.position.set(...eye);c.lookAt(...focus);c.fov=fov;c.updateProjectionMatrix()
    const f=Math.min(1,Math.max(0,(t-5)/16))
    hero.position.z=id[1]==='h'&&id.includes('lights')?10+16*f:10
    extras.forEach((v,i)=>{
      const x=i%2?1:-1,a=i*2.4
      if(id.includes('lights'))v.position.set(x*(3+i%12),.4+i%7,4+i%33)
      else if(id.includes('winter'))v.position.set(x*(5-i%8*.6),1+i%8*1.7,9+4*Math.floor(i/16))
      else if(id.includes('weaver'))v.position.set(i*.6-24,10+Math.sin(a*.12+t*.3)*5,6+Math.sin(a*.09)*6)
      else v.position.set(Math.sin(a)*9,5+Math.cos(a)*6,6+i%9)
      v.scale.set(f,id.includes('lights')?f:f*2,id.includes('winter')?f:.2*f)
    })
    r.render(s,c);frames.push(r.domElement.toDataURL('image/jpeg',.72).split(',')[1])
  }
  r.dispose();return frames
 },{id,end:keys.at(-1)[0]})
 for(const [i,frame] of frames.entries())await writeFile('.work/boards/'+i+'.jpg',Buffer.from(frame,'base64'))
 execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','2','-i','.work/boards/%d.jpg','-frames:v',String(frames.length),'-pix_fmt','yuv420p','docs/cinema-v2/'+id+'-blocking.mp4'])
}
}finally{await b.close()}
