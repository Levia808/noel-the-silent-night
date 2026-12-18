import test from 'node:test'
import relay from '../edge/recipient.js'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Response as MFResponse,Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {build} from 'esbuild'
import {generate,mac,seal,unseal,random,uuid} from '../service/core.ts'
import {defaults,titles} from '../src/unwrapping/config.ts'
import {initial,manualCode} from '../src/secret/schema.ts'

test('fresh keys, normalized codes, authenticated encryption and rotation', async()=>{
  const set=new Set(Array.from({length:200},generate))
  assert.equal(set.size,200)
  for(const code of set) assert.equal(manualCode.parse(code.toLowerCase()),code)
  const k=random(),e={DATA_ENCRYPTION_KEYRING:JSON.stringify([k])}
  const a=await seal(e,'a','winter'),b=await seal(e,'a','winter')
  assert.notEqual(a,b)
  const long='雪'.repeat(70000)
  assert.equal(await unseal(e,'bulk',await seal(e,'bulk',long)),long)
  await assert.rejects(unseal(e,'b',a))
  await assert.rejects(unseal({DATA_ENCRYPTION_KEYRING:JSON.stringify([random()])},'a',a))
  e.DATA_ENCRYPTION_KEYRING=JSON.stringify([k,random()])
  assert.equal(await unseal(e,'a',a),'winter')
})
test('D1 publication, single winner, retries, delayed content, versions and revocation',async t=>{
  const origin='https://atelier.test',site='https://public.test'
  const bindings={WORKER_ORIGIN:origin,PUBLIC_ORIGIN:site,OWNER_GITHUB_ID:'1',GITHUB_CLIENT_ID:'fixture',GITHUB_CLIENT_SECRET:random(),
    CODE_HMAC_KEY:random(),CREDENTIAL_HMAC_KEYRING:JSON.stringify([random()]),DATA_ENCRYPTION_KEYRING:JSON.stringify([random()]),BACKUP_KEY:random()}
  let identity=2
  const js=await build({entryPoints:['service/index.ts'],bundle:true,write:false,format:'esm'})
  const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:js.outputFiles[0].text,compatibilityDate:'2026-10-01',d1Databases:['DB'],bindings,
    ratelimits:{LIMIT:{namespace_id:'1',simple:{limit:200,period:60}},CLAIM_LIMIT:{namespace_id:'2',simple:{limit:200,period:60}}},
    outboundService:async request=>MFResponse.json(request.url.includes('access_token')?{access_token:random()}:{id:identity})}))
  t.after(()=>mf.dispose())
  const db=await mf.getD1Database('DB')
  await db.exec((await readFile('service/migrations/0001_atelier.sql','utf8')).replaceAll('\n',' ').replaceAll(';',';\n').trim())
  const call=(path,init={})=>mf.dispatchFetch(origin+'/api/v1/'+path,{redirect:'manual',...init})
  assert.equal((await call('auth/session')).status,401)
  const refused=await call('auth/github')
  const nonce=new URL(refused.headers.get('location')).searchParams.get('state')
  const denied=await call('auth/github/callback?code=fixture&state='+nonce,{headers:{cookie:refused.headers.get('set-cookie').split(';')[0]}})
  assert.match(denied.headers.get('location'),/error/)
  assert.ok(!denied.headers.has('set-cookie'))
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM sessions').first('n'),0)
  identity=1
  const start=await call('auth/github')
  const state=new URL(start.headers.get('location')).searchParams.get('state')
  const cb=()=>call('auth/github/callback?code=fixture&state='+state,{headers:{cookie:start.headers.get('set-cookie').split(';')[0]}})
  const logged=await cb()
  assert.equal(logged.headers.get('location'),'/admin/')
  assert.match((await cb()).headers.get('location'),/error/)
  const cookie=logged.headers.get('set-cookie').split(';')[0]
  const {csrf}=await (await call('auth/session',{headers:{cookie}})).json()
  const post=(path,headers,body)=>call(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)}).then(r=>r.json())
  const admin=(op,data={})=>post('admin/'+op,{cookie,origin,'X-Noel-CSRF':csrf},data)
  assert.equal((await post('admin/list',{cookie,origin},{})).error.code,'DENIED')
  const d=initial()
  d.letter.body='fictional first line'
  const gift=await admin('create',d)
  assert.equal(gift.revision,1)
  const key=generate()
  const credentials=Array.from({length:30},()=>({token:random(),requestId:uuid()}))
  const visit=({token,requestId},op='redeem',body=op==='redeem'?{code:key}:{})=>post(op==='redeem'?op:'recipient/'+op,
    {origin:site,Authorization:'Bearer '+token},{requestId,...body})
  assert.equal((await visit(credentials[0])).error.code,'CODE_UNAVAILABLE')
  const upcoming=await admin('create',{...d,starts:Date.now()+86400000})
  const reserved=generate()
  await admin('publish',{...upcoming,code:reserved})
  assert.equal((await visit(credentials[0],'redeem',{code:reserved})).error.code,'CODE_UNAVAILABLE')
  await db.prepare('UPDATE codes SET starts=0,expires=? WHERE gift=?').bind(Date.now()-1,upcoming.id).run()
  assert.equal((await visit(credentials[0],'redeem',{code:reserved})).error.code,'CODE_UNAVAILABLE')
  const active=await admin('publish',{...gift,code:key})
  assert.equal(active.revision,2)
  assert.equal((await admin('save',{...gift,draft:d})).error.code,'CONFLICT')
  // Both transports terminate in the same isolated Miniflare DB, never a public endpoint.
  const viaPages=async({token,requestId},op='redeem')=>{
    const r=new Request('https://noel-silent-night.pages.dev/api/v1/'+op,{
      method:'POST',headers:{Origin:'https://merrychristmas.cc.cd','Content-Type':'application/json',
      Authorization:'Bearer '+token},body:JSON.stringify(op==='redeem'?{requestId,code:key}:{requestId})})
    const reply=await relay.fetch(r,{RECIPIENT:{fetch:async request=>{
      assert.equal(new URL(request.url).origin,'https://noel-atelier.noel-the-silent-night.workers.dev')
      const headers=Object.fromEntries(request.headers)
      headers.origin=site
      const upstream=await call(op,{method:'POST',headers,body:await request.text()})
      return new Response(await upstream.text(),{status:upstream.status,headers:upstream.headers})
    }}})
    assert.equal(reply.headers.get('Cache-Control'),'private, no-store')
    return reply.json()
  }
  const results=await Promise.all(credentials.map((x,i)=>i%2?viaPages(x):visit(x)))
  assert.equal(results.filter(x=>x.visual).length,1)
  const idx=results.findIndex(x=>x.visual),winner=credentials[idx]
  assert.deepEqual(await visit(winner),results[idx])
  assert.deepEqual(await viaPages(winner),results[idx])
  assert.equal((await viaPages(winner,'recipient/reveal')).error.code,'NOT_READY')
  assert.ok((await visit({...winner,token:random()})).error)
  assert.ok(!(await visit(winner,'resume')).letter)
  assert.equal((await visit(winner,'reveal')).error.code,'NOT_READY')
  await visit(winner,'checkpoint')
  d.visual.experience=defaults('universe')
  d.letter.body='fictional update'
  const saved=await admin('save',{...active,draft:d})
  const published=await admin('publish',saved)
  assert.equal((await visit(winner,'resume')).visual.experience,undefined)
  assert.equal((await visit(winner,'reveal')).letter.body,'fictional first line')
  assert.equal((await viaPages(winner,'recipient/reveal')).letter.body,'fictional first line')
  const eventId=uuid()
  for(let i=0;i<2;i++)await visit(winner,'replay',{eventId})
  assert.equal((await admin('records'))[0].replays,1)
  assert.equal((await admin('reissue',published)).error.code,'REAUTH')
  async function reauth(purpose) {
    const digest=await mac(JSON.parse(bindings.CREDENTIAL_HMAC_KEYRING)[0],'admin',cookie.split('=')[1])
    await db.prepare('UPDATE sessions SET purpose=?,until=? WHERE digest=?').bind(purpose,Date.now()+60000,digest).run()
  }
  await reauth('apply:'+gift.id)
  const updated=await admin('apply',published)
  assert.deepEqual((await visit(winner,'resume')).visual.experience,d.visual.experience)
  assert.equal((await visit(winner,'reveal')).letter.body,d.letter.body)
  const transfer={items:[{id:gift.id,revision:updated.revision}],target:'the-other-side'}
  const plan=await admin('film-preview',transfer)
  assert.equal(plan.summary[0].from,'universe')
  assert.equal(plan.summary[0].claimed,true)
  assert.equal((await admin('film-apply',transfer)).error.code,'REAUTH')
  await reauth(plan.purpose)
  assert.equal((await admin('film-apply',{...transfer,target:'thousand-lights'})).error.code,'REAUTH')
  assert.equal((await admin('film-apply',transfer)).count,1)
  assert.equal((await admin('film-apply',transfer)).error.code,'CONFLICT')
  assert.equal((await visit(winner,'resume')).visual.experience.id,'universe')
  assert.equal((await admin('history',{id:gift.id}))[0].visual.experience.id,'the-other-side')
  const undo={items:[{id:gift.id,revision:++updated.revision}],target:'rollback'}
  await reauth((await admin('film-preview',undo)).purpose)
  assert.equal((await admin('film-apply',undo)).count,1)
  updated.revision++
  assert.equal((await visit(winner,'reveal')).letter.body,d.letter.body)
  await reauth('reissue:'+gift.id)
  assert.equal((await admin('reissue',{...updated,code:key})).error.code,'CODE_USED')
  assert.ok((await visit(winner,'resume')).visual)
  await reauth('reissue:'+gift.id)
  assert.ok((await admin('reissue',updated)).id)
  assert.equal((await visit(winner,'resume')).error.code,'ACCESS_ENDED')
  assert.equal((await viaPages(winner,'recipient/resume')).error.code,'ACCESS_ENDED')
  await reauth('backup')
  const archive=await admin('backup')
  assert.ok(archive.file && !archive.file.includes(d.letter.body))
  await reauth('validate')
  assert.equal((await admin('validate',archive)).claims,1)
  await reauth('restore')
  assert.equal((await admin('restore',archive)).gifts,2)
  assert.equal((await visit(winner,'reveal')).error.code,'ACCESS_ENDED')
  for(const id of Object.keys(titles)){
    const fixture=initial()
    fixture.visual.experience=defaults(id)
    assert.ok(!(await admin('template',{name:id,kind:'opening',draft:fixture})).error)
    fixture.letter.body='synthetic-'+id
    assert.ok((await admin('template',{name:id,kind:'opening',draft:fixture})).error)
    const ref=await admin('create',fixture),code=generate()
    await admin('publish',{...ref,code})
    const user={token:random(),requestId:uuid()}
    const offer=await visit(user,'redeem',{code})
    assert.deepEqual(offer.visual.experience,fixture.visual.experience)
    assert.ok(!JSON.stringify(offer).includes(fixture.letter.body))
    assert.equal((await visit(user,'reveal')).error.code,'NOT_READY')
    await visit(user,'checkpoint')
    assert.equal((await visit(user,'reveal')).letter.body,fixture.letter.body)
  }
})
