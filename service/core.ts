import { z } from 'zod'

export interface Env {
  DB: D1Database
  ASSETS: Fetcher
  LIMIT: RateLimit
  CLAIM_LIMIT: RateLimit
  PUBLIC_ORIGIN: string
  WORKER_ORIGIN: string
  OWNER_GITHUB_ID: string
  GITHUB_CLIENT_ID: string
  GITHUB_CLIENT_SECRET: string
  CODE_HMAC_KEY: string
  CREDENTIAL_HMAC_KEYRING: string
  DATA_ENCRYPTION_KEYRING: string
  BACKUP_KEY: string
}
export class Fault extends Error {
  status: number
  constructor(code:string, status = 400) { super(code); this.status = status }
}
export function check(condition:unknown, code='DENIED', status=403): asserts condition {
  if (!condition) throw new Fault(code,status)
}
export const uuid = () => crypto.randomUUID()
export const bytes = (n=32) => crypto.getRandomValues(new Uint8Array(n))
export function enc(data: ArrayBuffer | Uint8Array) {
  const view=data instanceof Uint8Array?data:new Uint8Array(data)
  let raw=''
  for(let i=0;i<view.length;i+=8192)raw+=String.fromCharCode(...view.subarray(i,i+8192))
  return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export const random = () => enc(bytes())
export const utf = (text:string) => new TextEncoder().encode(text)
export function decode(s:string) {
  const data = Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')), c=>c.charCodeAt(0))
  if (enc(data)!==s) throw new Error('encoding')
  return data
}
export function generate() {
  const digits = Array.from(bytes(30),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b & 31]).join('')
  return digits.match(/.{5}/g)!.join('-')
}
// A stable, independent lookup key preserves global code uniqueness across data rotations.
export async function mac(key:string,purpose:string,value:string) {
  const raw = decode(key)
  if (raw.length!==32) throw new Error('key size')
  const k = await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return enc(await crypto.subtle.sign('HMAC',k,utf(purpose+'\0'+value)))
}
export const rings = (json:string) => z.array(z.string().regex(/^[\w-]{43}$/)).min(1).max(8).parse(JSON.parse(json))
export async function hashes(e:Env,purpose:string,value:string) {
  return Promise.all(rings(e.CREDENTIAL_HMAC_KEYRING).map(key=>mac(key,purpose,value)))
}
async function aes(raw:string) {
  const key=decode(raw)
  if (key.length!==32) throw new Error('key size')
  return crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt','decrypt'])
}
export async function seal(e:Env,field:string,value:unknown) {
  const keys=rings(e.DATA_ENCRYPTION_KEYRING), iv=bytes(12), kid=keys.length-1
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf('1:'+field)},await aes(keys[kid]),utf(JSON.stringify(value)))
  return JSON.stringify({v:1,kid,iv:enc(iv),ct:enc(data)})
}
export async function unseal(e:Env,field:string,value:string) {
  const {v,kid,iv,ct}=JSON.parse(value)
  if(v!==1 || !Number.isInteger(kid) || decode(iv).length!==12) throw new Error('envelope')
  const key=await aes(rings(e.DATA_ENCRYPTION_KEYRING)[kid])
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(iv),additionalData:utf('1:'+field)},key,decode(ct))
  return JSON.parse(new TextDecoder().decode(plain)) as unknown
}
export function sql(e:Env,query:string,...args:unknown[]) {
  return e.DB.prepare(query).bind(...args)
}
export const audit=(e:Env,action:string,target:string|null=null) =>
  sql(e,'INSERT INTO audit(action,target,at) VALUES(?,?,?)',action,target,Date.now())
export const marks=(values:unknown[])=>values.map(()=>'?').join(',')
