// Run only on the synthetic test output. Exclude entry, admin pages and the claim UI.
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,mkdirSync,copyFileSync} from 'node:fs'
const dest='showcases/cinema-v2'
mkdirSync(dest,{recursive:true})
const encode=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args])
const films=[
  ['mirror','celestial',2,22,34,34],
  ['weaver','wishGift',2,18,34,32],
  ['cathedral','secret',2,26,38,26],
  ['lantern','crystal',2,14,26,21]
]
for(const [i,[name,gift,a,b,c,phone]] of films.entries()){
  const dir=(process.argv[2]||'.work/v2/take-')+(i+1)
  const log=readFileSync(dir+'.log','utf8')
  if(!log.includes('Secret gift browser flow passed'))throw Error('Missing complete synthetic capture')
  const sources=readdirSync(dir).filter(x=>x.endsWith('.webm'))
  if(sources.length!==1)throw Error('Ambiguous source')
  const start=Number(log.match(/start ([0-9.]+)/)[1])
  encode('-ss',String(start),'-i',dir+'/'+sources[0],'-an','-vf','fps=24,scale=960:540','-c:v','libx264','-preset','veryfast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',dest+'/'+name+'.mp4')
  for(const key of ['frame-'+a,'frame-'+b,'frame-'+c,'ready','reading']){
    encode('-i',dir+'/'+key+'.png','-q:v','3',dest+'/'+name+'-'+key+'.jpg')
  }
  copyFileSync((process.argv[3]||'.work/v2/portrait-final')+'/'+gift+phone+'.jpg',dest+'/'+name+'-portrait.jpg')
}
encode('-ss','19','-t','4','-i',dest+'/cathedral.mp4','-vf','fps=9,scale=400:-2:flags=lanczos',dest+'/nave.gif')
