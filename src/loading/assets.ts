import { profiles, retryDelay, type Profile } from './plan'
type Asset = { size:number; sha:string }
declare const __NOEL_ASSETS__:Record<string,Asset>
const files = typeof __NOEL_ASSETS__ === 'undefined' ? null : __NOEL_ASSETS__
const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string;downlink?:number}}).connection
const slow = connection?.saveData || /2g/.test(connection?.effectiveType??'') || (connection?.downlink??10)<1.1
const memory=new Map<string,ArrayBuffer>()
const pending=new Map<string,Promise<ArrayBuffer>>()
const cacheName='noel-public-media-v1'
const local = import.meta.env.PROD && files && 'caches' in window
export const publicMirror = location.hostname.endsWith('.pages.dev') || location.hostname.endsWith('.github.io')
const mirror='https://noel-silent-night.pages.dev'
export const plan = {
  profile:(slow?'light':'normal') as Profile,
  save:!!slow, rate:0, retries:0, cached:0, loaded:0, total:0, current:'', failed:'', withoutGifts:false,
  decoded:new Set<string>(), core:new Set<string>(), downloading:false,
}
export const direct = !files
export const highDetail = () => !plan.save
const size = (path:string) => files![path].size
export const sceneFile = (path:string) => plan.profile==='light' && files?'intro/'+path:path
let slots = slow?2:5, active=0
type Job={priority:number; run:()=>void}
const jobs:Job[]=[]
function pump(){
  while(jobs.length && active<slots) {
    const job=jobs[0]
    if(job.priority>1 && active>=slots-1)break
    jobs.shift()
    active++
    job.run()
  }
}
const media = new Map<string,number>()
function report(path:string,bytes:number){
  if(!plan.downloading || !plan.core.has(path))return
  plan.loaded+=bytes-(media.get(path)??0)
  media.set(path,bytes)
  plan.current=path
}
async function verify(buffer:ArrayBuffer,meta:Asset) {
  if(buffer.byteLength!==meta.size) return false
  const digest=await crypto.subtle.digest('SHA-256',buffer)
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')===meta.sha
}
const mime:Record<string,RegExp>={webp:/^image\/webp$/,png:/^image\/png$/,glb:/^(model\/gltf-binary|application\/octet-stream)$/,hdr:/^(image\/(vnd.radiance|x-hdr|hdr)|application\/octet-stream)$/,bin:/^application\/octet-stream$/}
class BadAsset extends Error {}
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
let opening:Promise<Cache|null>|undefined
function publicStore() {
  return opening??=(async()=>{
    try {
      const estimate=await navigator.storage?.estimate()
      if(estimate?.quota && estimate.quota-(estimate.usage??0)<plan.total)return null
      return await caches.open(cacheName)
    }catch{return null}
  })()
}
async function download(path:string,signal:AbortSignal) {
  signal.throwIfAborted()
  if(!files) {
    const r=await fetch('./'+path,{signal})
    if(!r.ok)throw Error('Missing preview asset')
    return r.arrayBuffer()
  }
  const meta=files[path]
  if(!meta)throw new BadAsset(path)
  const name=import.meta.env.PROD?'media/'+meta.sha.slice(0,16)+'/'+path:path
  const url=new URL(name,document.baseURI).href
  const store=local?await publicStore():null
  const hit=await store?.match(url).catch(()=>undefined)
  if(hit) {
    const b=await hit.arrayBuffer().catch(()=>null)
    if(b && await verify(b,meta)){plan.cached+=meta.size;report(path,meta.size);return b}
    await store?.delete(url).catch(()=>false)
  }
  const fallback=location.hostname==='merrychristmas.cc.cd' && import.meta.env.PROD
  for(let i=0;;i++){
    signal.throwIfAborted()
    const ctrl=new AbortController()
    let timer=0, status=0, after:string|null=null
    const reset=()=>{clearTimeout(timer);timer=window.setTimeout(()=>ctrl.abort(),18000)}
    reset()
    try{
      const target=i===2 && fallback?mirror+'/'+name:url
      const start=performance.now()
      const r=await fetch(target,{credentials:'omit',redirect:'error',signal:AbortSignal.any([signal,ctrl.signal])})
      if(r.status!==200 || !r.body){
        status=r.status
        after=r.headers.get('retry-after')
        throw Error('HTTP '+status)
      }
      const type=r.headers.get('content-type')?.split(';')[0]??''
      if(!(path.endsWith('.hdr') && !type) && !mime[path.split('.').pop()!]?.test(type)) throw new BadAsset(path+' MIME '+type)
      const source=r.body.getReader(), bytes=new Uint8Array(meta.size)
      let received=0
      while(true) {
        const {done,value}=await source.read()
        if(done) break
        reset()
        if(received+value.length>meta.size)throw new BadAsset(path)
        bytes.set(value,received)
        received+=value.length
        report(path,received)
      }
      clearTimeout(timer)
      if(!await verify(bytes.buffer,meta))throw new BadAsset(path)
      const elapsed=performance.now()-start
      if(elapsed>100 && received>65000 && (performance.getEntriesByName(target).at(-1) as PerformanceResourceTiming)?.transferSize>0){
        const sample=received*1000/elapsed
        plan.rate=plan.rate?plan.rate*.7+sample*.3:sample
        slots=plan.rate<90000?2:plan.rate<350000?3:5
      }
      if(store && !/private|no-store/i.test(r.headers.get('cache-control')??'')) {
        void store.put(url,new Response(bytes,{headers:{'content-type':type,'content-length':String(received)}})).catch(()=>console.warn('Public cache unavailable'))
      }
      return bytes.buffer
    }catch(error) {
      ctrl.abort()
      const delay=retryDelay(status,i,after)
      if(signal.aborted || delay<0 || error instanceof BadAsset || !navigator.onLine) throw error
      plan.retries++
      await pause(delay)
    }finally{clearTimeout(timer)}
  }
}
export function bytes(path:string,priority=1,signal=new AbortController().signal) {
  const hit=memory.get(path)
  if(hit)return Promise.resolve(hit)
  const prior=pending.get(path)
  if(prior)return prior
  const job=new Promise<ArrayBuffer>((resolve,reject)=>{
    jobs.push({priority,run(){
      download(path,signal).then(data=>{
        if(plan.core.has(path))memory.set(path,data)
        resolve(data)
      },reject).finally(()=>{active--;pump()})
    }})
    jobs.sort((a,b)=>a.priority-b.priority)
    pump()
  }).finally(()=>pending.delete(path))
  pending.set(path,job)
  return job
}
export function forgetBuffers(){
  memory.clear()
}
export async function prepare(profile:Profile,signal:AbortSignal,secret:boolean) {
  plan.profile=profile
  plan.withoutGifts=false
  const list=[...profiles[profile]].sort((a,b)=>size(b)-size(a))
  if(secret)list.unshift(...list.splice(list.indexOf('gifts.glb'),1))
  plan.core=new Set(list)
  plan.downloading=true
  plan.decoded.clear()
  media.clear()
  plan.total=list.reduce((s,n)=>s+size(n),0)
  plan.current=plan.failed=''
  plan.loaded=plan.cached=plan.retries=0
  for(const key of memory.keys()) if(!plan.core.has(key))memory.delete(key)
  await Promise.all(list.map(async path=>{
    try { await bytes(path,0,signal);report(path,size(path)) }
    catch(e){
      if(!secret && !signal.aborted && path==='gifts.glb'){
        plan.withoutGifts=true
        plan.core.delete(path)
        plan.total-=size(path)
        plan.loaded-=media.get(path)??0
        console.warn('Continuing without unavailable parcels')
        return
      }
      if(!signal.aborted)plan.failed=path
      throw e
    }
  }))
  if(plan.withoutGifts) {
    plan.core.delete('intro/folds.bin')
    plan.loaded-=size('intro/folds.bin')
    plan.total-=size('intro/folds.bin')
  }
  plan.downloading=false
  performance.mark('critical-download-ready')
}
export async function settle(){await Promise.allSettled([...pending.values()])}
export async function decoded<T>(path:string,fn:(data:ArrayBuffer)=>Promise<T>,priority=1){
  const data=await bytes(path,priority)
  // Meshopt may transfer the underlying buffer to a decode worker.
  const value=await fn(data.slice(0))
  if(plan.core.has(path))plan.decoded.add(path)
  return value
}
export function imageFile<T>(path:string,load:(url:string)=>Promise<T>,priority=1) {
  return decoded(path,async data=>{
    const url=URL.createObjectURL(new Blob([data],{type:path.endsWith('.png')?'image/png':'image/webp'}))
    try{return await load(url)}finally{URL.revokeObjectURL(url)}
  },priority)
}
export async function cacheSize(clear=false) {
  if(!local)return 0
  if(clear){await caches.delete(cacheName);opening=undefined;memory.clear();return 0}
  const store=await caches.open(cacheName)
  const keys=await store.keys()
  const valid=new Set(Object.entries(files!).map(([path,m])=>new URL('media/'+m.sha.slice(0,16)+'/'+path,document.baseURI).href))
  let total=0
  for(const key of keys){
    if(!valid.has(key.url)){await store.delete(key);continue}
    total+=Number((await store.match(key))?.headers.get('content-length')??0)
  }
  return total
}
