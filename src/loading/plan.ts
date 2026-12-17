export const common = ['water.webp','elevations.png','shore.png','gifts.glb','detail/bough-lite.glb','intro/folds.bin']
export const detail = ['spruce','stars','night','powder','bark'].map(name => name+'.webp')
export const profiles = {
  normal:[...common,'intro/alps.glb','moon.hdr',...detail],
  light:[...common,'intro/pass.glb','intro/moon128.hdr',...detail.map(file=>'intro/'+file)],
}
export type Profile = keyof typeof profiles
export function percent(loaded:number,total:number,decoded:number,gpu:boolean,submitted:boolean,ready:boolean) {
  if(ready && submitted && gpu && decoded===1 && total>0 && loaded===total) return 100
  return Math.min(99,Math.floor(8+47*(total?loaded/total:0)+15*decoded+(gpu?20:0)+(submitted?8:0)))
}
export function retryDelay(status:number,attempt:number,after:string|null) {
  if(attempt>=2 || (status!==0 && status!==429 && status!==408 && status<500))return -1
  if(after) {
    const ms=Number.isFinite(+after)?Number(after)*1000:Date.parse(after)-Date.now()
    if(ms>30000)return -1
    if(ms>=0)return ms
  }
  return (350+Math.random()*220)*2**attempt
}
