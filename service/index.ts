import { z } from 'zod'
import {type Env,Fault,check,uuid,mac,audit} from './core.ts'
import {start,callback,csrf,logout,session} from './auth.ts'
import {admin} from './admin.ts'
import {backup} from './backup.ts'
import {recipient} from './recipient.ts'

const recipients=['redeem','recipient/resume','recipient/checkpoint','recipient/reveal','recipient/replay']
const login='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>NOËL · 私人工作室</title><style>body{background:#07142a;color:#f3deb2;text-align:center;margin:34vh auto;font:16px serif}h1{font:48px Georgia;letter-spacing:.14em}a{color:inherit;border:1px solid;padding:1em 2em;text-decoration:none;display:inline-block;margin:22px}</style><h1>NOËL</h1>私 人 工 作 室<br><a href="/api/v1/auth/github">通过 GitHub 登录</a>'
async function input(r:Request,max=65536) {
  check(r.headers.get('Content-Type')?.split(';')[0]==='application/json','JSON_REQUIRED',415)
  check(Number(r.headers.get('Content-Length'))<=max,'TOO_LARGE',413)
  const reader=r.body?.getReader()
  check(reader,'INVALID',400)
  const decoder=new TextDecoder()
  let body='',size=0
  while(true) {
    const {done,value}=await reader.read()
    if(done) break
    size+=value.length
    check(size<=max,'TOO_LARGE',413)
    body+=decoder.decode(value,{stream:true})
  }
  try {return JSON.parse(body+decoder.decode()) as unknown} catch { throw new Fault('INVALID') }
}
async function route(e:Env,r:Request,path:string) {
  const url=new URL(r.url)
  check(url.origin===e.WORKER_ORIGIN && /^\d+$/.test(e.OWNER_GITHUB_ID))
  const get=r.method==='GET', origin=r.headers.get('Origin')
  if(path==='health'&&get) return Response.json({ok:true,v:1})
  if(url.pathname==='/admin/login'&&get) return new Response(login+(url.searchParams.has('error')?'<p>登录未完成或账号无权访问</p>':''),{headers:{'Content-Type':'text/html;charset=UTF-8'}})
  const isPublic=recipients.includes(path)
  if(isPublic){
    check(origin===e.PUBLIC_ORIGIN)
    if(r.method==='OPTIONS') return new Response(null,{status:204})
  }
  if(path){
    const source=await mac(e.CODE_HMAC_KEY,'limit:'+Math.floor(Date.now()/3600000),r.headers.get('CF-Connecting-IP')??'local')
    const limiter=path==='redeem'?e.CLAIM_LIMIT:e.LIMIT
    check((await limiter.limit({key:source})).success,'WAIT',429)
  }
  if(isPublic) {
    check(r.method==='POST','METHOD',405)
    return Response.json(await recipient(e,path,r.headers.get('Authorization')??'',await input(r)))
  }
  if(path==='auth/github'&&get) return start(e)
  if(path==='auth/github/callback'&&get){
    try {return await callback(e,r)} catch {
      await audit(e,'login-denied').run()
      return Response.redirect(e.WORKER_ORIGIN+'/admin/login?error',303)
    }
  }
  const s=await session(e,r)
  if(!path&&get&&!url.pathname.startsWith('/api/')){
    if(!s) return Response.redirect(e.WORKER_ORIGIN+'/admin/login',302)
    const asset=url.pathname.startsWith('/admin/')?'/index.html':url.pathname
    return e.ASSETS.fetch(new URL(asset,e.WORKER_ORIGIN))
  }
  check(s,'LOGIN',401)
  if(path==='auth/session'&&get) return Response.json({csrf:await csrf(e,s),owner:e.OWNER_GITHUB_ID,site:e.PUBLIC_ORIGIN,purpose:s.purpose})
  check(r.method==='POST' && origin===e.WORKER_ORIGIN && r.headers.get('X-Noel-CSRF')===await csrf(e,s))
  const data=await input(r,['admin/validate','admin/restore'].includes(path)?4100000:65536)
  if(path==='auth/logout') return logout(e,s)
  if(path==='auth/reauth/start') return start(e,s,data)
  check(path.startsWith('admin/'),'MISSING',404)
  const op=path.slice(6)
  try {
    return Response.json(['backup','validate','restore'].includes(op)?await backup(e,s,op,data):await admin(e,s,op,data))
  } catch(err) {
    await audit(e,'action-failed').run()
    throw err
  }
}
export default {
  async fetch(r:Request,e:Env) {
    const path=new URL(r.url).pathname.match(/^\/api\/v1\/(.*)$/)?.[1]??''
    let res:Response
    try {res=await route(e,r,path)}
    catch(err) {
      const fault=err instanceof Fault?err:err instanceof z.ZodError?new Fault('INVALID'):new Fault('SERVICE',503)
      res=Response.json({error:{code:fault.message,message:'Request unavailable',requestId:uuid()}},{status:fault.status})
    }
    const headers=new Headers(res.headers)
    headers.set('Cache-Control','private, no-store')
    headers.set('Referrer-Policy','no-referrer')
    headers.set('X-Content-Type-Options','nosniff')
    headers.set('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' blob: data:; worker-src 'self' blob:; connect-src 'self' blob: data:; frame-ancestors 'self'; base-uri 'self'; object-src 'none'")
    headers.set('Vary','Origin')
    if(recipients.includes(path) && r.headers.get('Origin')===e.PUBLIC_ORIGIN){
      headers.set('Access-Control-Allow-Origin',e.PUBLIC_ORIGIN)
      headers.set('Access-Control-Allow-Headers','Authorization,Content-Type')
      headers.set('Access-Control-Allow-Methods','POST')
    }
    return new Response(res.body,{status:res.status,headers})
  }
}

