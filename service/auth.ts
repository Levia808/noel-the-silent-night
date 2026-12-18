import {z} from 'zod'
import {type Env, check, sql, hashes, audit, enc, utf, random, seal, unseal, mac, marks} from './core.ts'

const admin='__Host-noel_admin', flow='__Host-noel_flow'
const cookie=(name:string,value:string,age:number)=>name+'='+value+'; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax; Path=/'
function read(r:Request,name:string) {
  return r.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)
}
const redirect=(e:Env)=>e.WORKER_ORIGIN+'/api/v1/auth/github/callback'
export type Session={digest:string, purpose:string|null,until:number|null,seen:number}
export async function session(e:Env,r:Request) {
  const raw=read(r,admin)
  if(!raw || raw.length!==43) return null
  const keys=await hashes(e,'admin',raw)
  const now=Date.now()
  const s=await sql(e,`SELECT digest,purpose,until,seen FROM sessions WHERE digest IN (${marks(keys)})
    AND owner=? AND expires>? AND seen>?`,...keys,e.OWNER_GITHUB_ID,now,now-1800000).first<Session>()
  if(s && now-s.seen>60000) await sql(e,'UPDATE sessions SET seen=? WHERE digest=?',now,s.digest).run()
  return s
}
export async function csrf(e:Env,s:Session) {
  return mac(e.CODE_HMAC_KEY,'csrf',s.digest)
}
export async function confirmAction(e:Env,s:Session,intent:string) {
  const confirmed=await sql(e,'UPDATE sessions SET purpose=NULL,until=NULL WHERE digest=? AND purpose=? AND until>? RETURNING owner',
    s.digest,intent,Date.now()).first()
  check(confirmed,'REAUTH',403)
}
export async function start(e:Env,s?:Session,data?:unknown) {
  check(e.GITHUB_CLIENT_ID && e.GITHUB_CLIENT_SECRET,'AUTH_UNCONFIGURED',503)
  const purpose=s?z.strictObject({purpose:z.string().regex(/^(backup|restore|validate|films:[\w-]{43}|(reissue|revoke|access|apply):[a-f0-9-]{36})$/)}).parse(data).purpose:null
  const state=random(),browser=random(),verifier=random()
  const key=await mac(e.CODE_HMAC_KEY,'state',state)
  const now=Date.now()
  await e.DB.batch([sql(e,'DELETE FROM flows WHERE expires<=?',now),sql(e,'DELETE FROM sessions WHERE expires<=? OR seen<?',now,now-1800000),
    sql(e,'INSERT INTO flows VALUES(?,?,?,?,?,?)',key,await mac(e.CODE_HMAC_KEY,'browser',browser),
      await seal(e,'flow:'+key,verifier),now+600000,s?.digest??null,purpose)])
  const params=new URLSearchParams({state,client_id:e.GITHUB_CLIENT_ID,redirect_uri:redirect(e),
    code_challenge_method:'S256',code_challenge:enc(await crypto.subtle.digest('SHA-256',utf(verifier)))})
  const location='https://github.com/login/oauth/authorize?'+params
  const headers={'Set-Cookie':cookie(flow,browser,600)}
  return s?Response.json({location},{headers}):new Response(null,{status:302,headers:{...headers,location}})
}
export async function callback(e:Env,r:Request) {
  const q=new URL(r.url).searchParams, browser=read(r,flow), state=q.get('state'), code=q.get('code')
  check(browser && state && code && code.length<256,'OAUTH')
  const key=await mac(e.CODE_HMAC_KEY,'state',state)
  const row=await sql(e,'DELETE FROM flows WHERE state=? AND browser=? AND expires>? RETURNING *',
    key,await mac(e.CODE_HMAC_KEY,'browser',browser),Date.now()).first<{verifier:string,session:string|null,purpose:string|null}>()
  check(row,'OAUTH')
  const old=await session(e,r)
  check(!row.session || row.session===old?.digest,'OAUTH')
  const verifier=z.string().parse(await unseal(e,'flow:'+key,row.verifier))
  const headers={Accept:'application/json','User-Agent':'Noel-Atelier'}
  const exchange=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers,
    signal:AbortSignal.timeout(10000),redirect:'manual',
    body:new URLSearchParams({client_id:e.GITHUB_CLIENT_ID,client_secret:e.GITHUB_CLIENT_SECRET,
      code,code_verifier:verifier,redirect_uri:redirect(e)})})
  check(exchange.ok,'OAUTH')
  const {access_token}=z.object({access_token:z.string().min(1)}).parse(await exchange.json())
  const user=await fetch('https://api.github.com/user',{headers:{...headers,Authorization:'Bearer '+access_token},signal:AbortSignal.timeout(10000),redirect:'manual'})
  check(user.ok,'OAUTH')
  const {id}=z.object({id:z.int().positive()}).parse(await user.json())
  check(String(id)===e.OWNER_GITHUB_ID,'NOT_OWNER')
  const token=random(),now=Date.now(),digest=(await hashes(e,'admin',token)).at(-1)!
  const changes=[sql(e,'INSERT INTO sessions VALUES(?,?,?,?,?,?)',digest,e.OWNER_GITHUB_ID,now+28800000,now,row.purpose,row.purpose?now+300000:null),audit(e,row.purpose?'reauth':'login')]
  if(old) changes.unshift(sql(e,'DELETE FROM sessions WHERE digest=?',old.digest))
  await e.DB.batch(changes)
  const out=new Headers({location:'/admin/','Set-Cookie':cookie(admin,token,28800)})
  out.append('Set-Cookie',cookie(flow,'',0))
  return new Response(null,{status:303,headers:out})
}
export async function logout(e:Env,s:Session) {
  await e.DB.batch([sql(e,'DELETE FROM sessions WHERE digest=?',s.digest),audit(e,'logout')])
  return Response.json({ok:true},{headers:{'Set-Cookie':cookie(admin,'',0)}})
}
