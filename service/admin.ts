import {z} from 'zod'
import {defaults,films} from '../src/unwrapping/config.ts'
import {draft,date,manualCode,letter,visual} from '../src/secret/schema.ts'
import {confirmAction,type Session} from './auth.ts'
import {type Env, sql, audit, check, seal, unseal, uuid, mac, generate, Fault} from './core.ts'

const revision=z.int().positive()
const mutation=z.strictObject({id:z.uuid(),revision})
const template=z.strictObject({name:z.string().trim().min(1).max(60),kind:z.enum(['gift','paper','film','opening','all']),draft})
const decodeDraft=async(e:Env,row:{id:string,draft:string})=>draft.parse(await unseal(e,'draft:'+row.id,row.draft))

// NULL violates revision NOT NULL and rolls the entire D1 batch back on a stale edit.
function guard(e:Env,id:string,version:number) {
  return sql(e,'UPDATE gifts SET revision=CASE WHEN revision=? THEN revision+1 END,updated=? WHERE id=?',version,Date.now(),id)
}
async function commit(e:Env,batch:D1PreparedStatement[]) {
  try { await e.DB.batch(batch) }
  catch(err) {
    if(String(err).includes('codes.digest')) throw new Fault('CODE_USED',409)
    if(String(err).includes('gifts.revision')) throw new Fault('CONFLICT',409)
    throw err
  }
}
export async function admin(e:Env,s:Session,op:string,data:unknown) {
  const now=Date.now()
  if(op==='list') {
    const {offset}=z.strictObject({offset:z.int().nonnegative()}).parse(data)
    const rows=await sql(e,`SELECT g.*,c.id code,c.starts,c.expires,r.claimed,r.ready,r.revealed,r.seen,r.access,r.version,
      (SELECT COUNT(*) FROM replays WHERE claim=r.id) replays FROM gifts g
      LEFT JOIN codes c ON c.gift=g.id AND c.retired IS NULL
      LEFT JOIN claims r ON r.gift=g.id AND r.revoked IS NULL ORDER BY updated DESC,g.id LIMIT 30 OFFSET ?`,offset)
      .all<{id:string,draft:string}>()
    return Promise.all(rows.results.map(async row=>{
      const {name,tags}=await decodeDraft(e,row)
      return {...row,draft:undefined,name,tags}
    }))
  }
  if(op==='audit') return (await sql(e,'SELECT * FROM audit ORDER BY id DESC LIMIT 100').all()).results
  if(op==='history') {
    const {id}=z.strictObject({id:z.uuid()}).parse(data)
    const records=await sql(e,'SELECT id,created,visual,letter FROM versions WHERE gift=? ORDER BY created DESC LIMIT 25',id)
      .all<{id:string,created:number,visual:string,letter:string}>()
    return Promise.all(records.results.map(async r=>({id:r.id,created:r.created,visual:visual.parse(JSON.parse(r.visual)),
      letter:letter.parse(await unseal(e,'letter:'+r.id,r.letter))})))
  }
  if(op==='records') return (await sql(e,`SELECT id,gift,claimed,revealed,revoked,seen,access,
    (SELECT COUNT(*) FROM replays WHERE claim=claims.id) replays FROM claims ORDER BY claimed DESC LIMIT 100`).all()).results
  if(op==='templates'){
    const rows=await sql(e,'SELECT * FROM templates ORDER BY updated DESC LIMIT 50').all<{id:string,sealed:string}>()
    return Promise.all(rows.results.map(async r=>({id:r.id,...template.parse(await unseal(e,'template:'+r.id,r.sealed))})))
  }
  if(op==='template'){
    const {id=uuid(),...value}=template.extend({id:z.uuid().optional()}).parse(data)
    const l=value.draft.letter
    check(!l.body&&!l.title&&!l.to&&!l.date&&!l.from,'INVALID',400)
    await e.DB.batch([sql(e,'INSERT OR REPLACE INTO templates VALUES(?,?,?)',id,await seal(e,'template:'+id,value),now),audit(e,op,id)])
    return {id}
  }
  if(op==='remove-template') {
    const {id}=z.strictObject({id:z.uuid()}).parse(data)
    await e.DB.batch([sql(e,'DELETE FROM templates WHERE id=?',id),audit(e,op,id)])
    return {ok:true}
  }
  if(op==='create'){
    const value=draft.parse(data),id=uuid()
    await e.DB.batch([sql(e,'INSERT INTO gifts(id,draft,updated) VALUES(?,?,?)',id,await seal(e,'draft:'+id,value),now),audit(e,op,id)])
    return {id,revision:1}
  }
  if(op==='film-preview'||op==='film-apply'){
    const {items,target}=z.strictObject({items:z.array(mutation).min(1).max(10),target:z.enum([...films,'rollback'])}).parse(data)
    check(new Set(items.map(i=>i.id)).size===items.length,'INVALID',400)
    // Migrate only the published visual. The encrypted draft and existing claims stay pinned.
    const batch:D1PreparedStatement[]=[],summary=[]
    for(const {id,revision} of items){
      const row=await sql(e,`SELECT v.id,v.visual,v.letter,r.id AS claim FROM gifts g
        JOIN versions v ON v.id=g.published LEFT JOIN claims r ON r.gift=g.id AND r.revoked IS NULL
        WHERE g.id=? AND g.revision=? AND g.status='published'`,id,revision)
        .first<{id:string,visual:string,letter:string,claim:string|null}>()
      check(row,'CONFLICT',409)
      const current=visual.parse(JSON.parse(row.visual))
      let next:string
      let movie
      if(target==='rollback'){
        const old=await sql(e,`SELECT v.id,v.visual FROM audit a JOIN versions v ON v.id=json_extract(a.target,'$.from')
          WHERE a.action='film-publish' AND v.gift=? AND json_extract(a.target,'$.to')=? ORDER BY a.id DESC LIMIT 1`,id,row.id)
          .first<{id:string,visual:string}>()
        check(old,'NO_ROLLBACK',409)
        next=old.id;movie=visual.parse(JSON.parse(old.visual)).experience
      }else{
        next=uuid();movie=defaults(target)
      }
      summary.push({id,revision,from:current.experience?.id??'classic',to:movie?.id??'classic',
        asset:movie?.assetRelease??'noel-opening-1',published:row.id,claimed:!!row.claim})
      if(op==='film-preview')continue
      batch.push(sql(e,`UPDATE gifts SET revision=CASE WHEN revision=? AND published=? AND
        (SELECT id FROM claims WHERE gift=? AND revoked IS NULL) IS ? THEN revision+1 END,updated=? WHERE id=?`,
        revision,row.id,id,row.claim,now,id))
      if(target!=='rollback'){
        const content=letter.parse(await unseal(e,'letter:'+row.id,row.letter))
        batch.push(sql(e,'INSERT INTO versions VALUES(?,?,?,?,?)',next,id,JSON.stringify({...current,experience:movie}),
          await seal(e,'letter:'+next,content),now))
      }
      batch.push(sql(e,'UPDATE gifts SET published=? WHERE id=?',next,id),
        audit(e,target==='rollback'?'film-rollback':'film-publish',JSON.stringify({from:row.id,to:next})))
    }
    const purpose='films:'+await mac(e.CODE_HMAC_KEY,'film-review',JSON.stringify({summary,target}))
    if(op==='film-preview')return {summary,purpose}
    await confirmAction(e,s,purpose)
    await commit(e,batch)
    return {count:summary.length}
  }
  if(op==='bulk-disable'){
    const items=z.array(mutation).min(1).max(30).parse(data)
    await commit(e,items.flatMap(x=>[guard(e,x.id,x.revision),sql(e,"UPDATE gifts SET status='disabled' WHERE id=? AND status='published'",x.id),audit(e,op,x.id)]))
    return {ok:true}
  }
  const {id}=z.object({id:z.uuid()}).parse(data)
  const row=await sql(e,'SELECT * FROM gifts WHERE id=?',id).first<{id:string,draft:string,published:string|null,revision:number,status:string}>()
  check(row,'MISSING',404)
  if(op==='read') return {...row,draft:await decodeDraft(e,row)}
  if(op==='code'){
    const item=await sql(e,'SELECT id,sealed FROM codes WHERE gift=? AND retired IS NULL',id).first<{id:string,sealed:string}>()
    check(item,'MISSING',404)
    await audit(e,op,id).run()
    return {code:await unseal(e,'code:'+item.id,item.sealed)}
  }
  const rev=revision.parse(z.object({revision}).parse(data).revision)
  check(row.revision===rev,'CONFLICT',409)
  const changes=[guard(e,id,rev)]
  if(op==='save') {
    const edit=mutation.extend({draft}).parse(data)
    changes.push(sql(e,'UPDATE gifts SET draft=? WHERE id=?',await seal(e,'draft:'+id,edit.draft),id))
  } else if(op==='publish'||op==='reissue'){
    const {code}=mutation.extend({code:manualCode.optional()}).parse(data)
    const value=await decodeDraft(e,row)
    const {starts,expires,access}=value
    const first=!row.published
    check(value.letter.body.trim() && (!expires||expires>now) && (!access||access>now),'INCOMPLETE',400)
    if(op==='reissue'){
      check(!first)
      await confirmAction(e,s,'reissue:'+id)
      changes.push(sql(e,'UPDATE claims SET revoked=? WHERE gift=? AND revoked IS NULL',now,id),
        sql(e,'UPDATE codes SET retired=? WHERE gift=? AND retired IS NULL',now,id))
    } else {
      const vid=uuid()
      changes.push(sql(e,'INSERT INTO versions VALUES(?,?,?,?,?)',vid,id,JSON.stringify(value.visual),await seal(e,'letter:'+vid,value.letter),now),
        sql(e,"UPDATE gifts SET published=?,status='published' WHERE id=?",vid,id))
    }
    if(first || op==='reissue'){
      const raw=code??generate(),cid=uuid()
      changes.push(sql(e,'INSERT INTO codes VALUES(?,?,?,?,?,?,?,NULL)',cid,id,await mac(e.CODE_HMAC_KEY,'code',raw),await seal(e,'code:'+cid,raw),starts??now,expires,access))
    } else {
      check(!code,'USE_REISSUE',409)
      changes.push(sql(e,'UPDATE codes SET starts=?,expires=?,access=? WHERE gift=? AND retired IS NULL',starts??now,expires,access,id))
    }
  } else if(op==='apply'||op==='revoke'||op==='access'){
    const {until}=mutation.extend({until:date.optional()}).parse(data)
    check(row.published)
    await confirmAction(e,s,op+':'+id)
    if(op==='access') check(until!==undefined)
    const field=op==='apply'?'version':op==='access'?'access':'revoked'
    changes.push(sql(e,`UPDATE claims SET ${field}=? WHERE gift=? AND revoked IS NULL`,op==='apply'?row.published:op==='access'?until:now,id))
  } else {
    mutation.parse(data)
    const next=op==='archive'?'archived':op==='disable'?'disabled':op==='enable'?'published':null
    check(next && (row.published || op==='archive'),'INVALID',400)
    changes.push(sql(e,'UPDATE gifts SET status=? WHERE id=?',next,id))
  }
  await commit(e,[...changes,audit(e,op,id)])
  return {id,revision:rev+1}
}
