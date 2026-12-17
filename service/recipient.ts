import { z } from 'zod'
import {letter,visual,manualCode} from '../src/secret/schema.ts'
import {check,hashes,mac,marks,sql,unseal,uuid,type Env} from './core.ts'

const request = z.strictObject({requestId:z.uuid()})
const redeem = request.extend({code:manualCode})
const replay = request.extend({eventId:z.uuid()})

export async function recipient(e:Env, path:string, auth:string, data:unknown) {
  const token=/^Bearer ([a-zA-Z0-9_-]{43})$/.exec(auth)?.[1]
  check(token,'CREDENTIAL',401)
  const keys=await hashes(e,'recipient',token)
  const now=Date.now()
  const {requestId}= (path==='redeem'?redeem:path==='recipient/replay'?replay:request).parse(data)
  let digest:string|undefined
  if(path==='redeem'){
    digest=await mac(e.CODE_HMAC_KEY,'code',redeem.parse(data).code)
    await sql(e,`INSERT INTO claims(id,gift,code,version,request,credential,claimed,access,seen)
      SELECT ?,g.id,c.id,g.published,?,?,?,c.access,? FROM codes c
      JOIN gifts g ON g.id=c.gift WHERE c.digest=? AND c.retired IS NULL
      AND g.status='published' AND c.starts<=? AND (c.expires IS NULL OR c.expires>?)
      AND (c.access IS NULL OR c.access>?) ON CONFLICT DO NOTHING`,
      uuid(),requestId,keys.at(-1),now,now,digest,now,now,now).run()
  }
  const claim=await sql(e,`SELECT r.id,r.version,r.ready,r.revealed,r.seen,r.claimed,v.visual
    FROM claims r JOIN codes c ON c.id=r.code JOIN versions v ON v.id=r.version
    WHERE r.request=? AND r.credential IN (${marks(keys)}) AND r.revoked IS NULL
    AND (r.access IS NULL OR r.access>?) AND (? IS NULL OR c.digest=?)`,
    requestId,...keys,now,digest??null,digest??null).first<{
      id:string,version:string,ready:number|null,revealed:number|null,seen:number,claimed:number,visual:string
    }>()
  check(claim,path==='redeem'?'CODE_UNAVAILABLE':'ACCESS_ENDED',403)
  if(path==='recipient/reveal'){
    check(claim.ready,'NOT_READY',409)
    const encrypted=await sql(e,'SELECT letter FROM versions WHERE id=?',claim.version).first<string>('letter')
    const content=letter.parse(await unseal(e,'letter:'+claim.version,encrypted!))
    const at=Date.now()
    const result=await sql(e,`UPDATE claims SET revealed=COALESCE(revealed,?),seen=?
      WHERE id=? AND version=? AND revoked IS NULL AND (access IS NULL OR access>?) RETURNING revealed`,
      at,at,claim.id,claim.version,at).first()
    check(result,'ACCESS_ENDED')
    return {letter:content}
  }
  if(path==='recipient/checkpoint'){
    await sql(e,'UPDATE claims SET ready=COALESCE(ready,?) WHERE id=? AND revoked IS NULL',now,claim.id).run()
    claim.ready??=now
  }
  if(path==='recipient/replay'){
    await sql(e,'INSERT OR IGNORE INTO replays VALUES(?,?)',claim.id,replay.parse(data).eventId).run()
  }
  if(now-claim.seen>300000) await sql(e,'UPDATE claims SET seen=? WHERE id=? AND seen<?',now,claim.id,now-300000).run()
  return {visual:visual.parse(JSON.parse(claim.visual)),claimed:claim.claimed,
    checkpoint:claim.revealed?'revealed':claim.ready?'gift_ready':'claimed'}
}
