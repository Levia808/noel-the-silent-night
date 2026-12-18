import {letter,manualCode,visual} from './schema'
import type {Letter,Visual} from './schema'

export interface GiftSource {
  visual:Visual
  ready:boolean
  checkpoint():Promise<void>
  reveal():Promise<Letter>
  replay():Promise<void>
}
type Key={id:string,requestId:string,token:string,created:number,active:boolean}
const origin=import.meta.env.DEV?'https://noel-atelier-staging.noel-the-silent-night.workers.dev':'https://noel-atelier.noel-the-silent-night.workers.dev'
const relay='https://noel-silent-night.pages.dev'
const useRelay=import.meta.env.PROD && location.origin==='https://merrychristmas.cc.cd'
let preferred=useRelay?relay:origin
export function warmConnection(){
  if(document.getElementById('recipientConnection') || !navigator.onLine)return
  const link=document.createElement('link')
  link.id='recipientConnection'
  link.rel='preconnect'
  link.crossOrigin='anonymous'
  link.href=preferred
  document.head.append(link)
}
function base64(bytes:Uint8Array){
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
async function records<T>(job:(s:IDBObjectStore)=>IDBRequest<T>){
  const database=await new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('noel.recipient',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('gifts',{keyPath:'id'})
    req.onerror=req.onblocked=()=>reject(Error('STORAGE'))
    req.onsuccess=()=>resolve(req.result)
  })
  try{
    return await new Promise<T>((resolve,reject)=>{
      const tx=database.transaction('gifts','readwrite')
      const request=job(tx.objectStore('gifts'))
      tx.oncomplete=()=>resolve(request.result)
      tx.onabort=()=>reject(Error('STORAGE'))
    })
  }finally{database.close()}
}
export const forget=()=>records(s=>s.clear())
export const saved=()=>records<Key[]>(s=>s.getAll())
async function reserve(code:string){
  const id=base64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))))
  const key:Key={id,token:base64(crypto.getRandomValues(new Uint8Array(32))),requestId:crypto.randomUUID(),created:Date.now(),active:false}
  // Serialize lookup and insert in the same IndexedDB transaction, including across tabs.
  const prior=await records<Key|undefined>(s=>{
    const get=s.get(id)
    get.onsuccess=()=>{if(!get.result)s.add(key)}
    return get
  })
  return prior??key
}
export async function claim(value:string|Key,signal:AbortSignal):Promise<GiftSource>{
  const code=typeof value==='string'?manualCode.parse(value):undefined
  const key=typeof value==='string'?await reserve(code!):value
  async function post(op:string,body:object={}){
    const payload=JSON.stringify({...body,requestId:key.requestId})
    const first=preferred
    const send=async(host:string,timeout:number)=>{
      const result=await fetch(host+'/api/v1/'+op,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
        headers:{Authorization:'Bearer '+key.token,'Content-Type':'application/json'},
        signal:AbortSignal.any([signal,AbortSignal.timeout(timeout)]),body:payload})
      if(result.status>=500 || (result.ok && !result.headers.get('Content-Type')?.startsWith('application/json')))throw Error('SERVICE')
      if(!result.ok)return {result,data:await result.json().catch(()=>null)}
      return {result,data:await result.json()}
    }
    // A lost response may follow a committed claim. Both paths share the original
    // credential, request ID and replay event ID. Never retry a business refusal.
    const {result,data}=await send(first,useRelay?8500:15000).catch(async error=>{
      if(!useRelay || signal.aborted || !navigator.onLine)throw error
      const alternate=first===relay?origin:relay
      const response=await send(alternate,12000)
      if(response.result.ok)preferred=alternate
      return response
    })
    if(!result.ok)throw Error(data?.error?.code??'SERVICE')
    return data
  }
  let data
  try {data=code?await post('redeem',{code}):await post('recipient/resume')}
  catch(error){
    // A timeout may be a committed redemption. Keep pending keys until a definitive refusal.
    if(code&&!key.active&&error instanceof Error&&error.message==='CODE_UNAVAILABLE'){
      await records(s=>s.delete(key.id))
    }
    throw error
  }
  if(!key.active)await records(s=>s.put({...key,active:true}))
  return {visual:visual.parse(data.visual),ready:data.checkpoint!=='claimed',
    async checkpoint(){await post('recipient/checkpoint')},
    async reveal(){return letter.parse((await post('recipient/reveal')).letter)},
    async replay(){await post('recipient/replay',{eventId:crypto.randomUUID()})}}
}
