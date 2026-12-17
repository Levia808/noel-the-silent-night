import {z} from 'zod'
import {draft,letter,visual,manualCode} from '../src/secret/schema.ts'
import {type Env,Fault,check,sql,audit,mac,seal,unseal,uuid} from './core.ts'
import {confirmAction,type Session} from './auth.ts'

const tables=['gifts','versions','codes','claims','replays','templates','audit'] as const
const archive=z.strictObject({version:z.literal(1),created:z.int(),rows:z.array(z.array(z.record(z.string(),z.unknown()))).length(tables.length)})
// Recovery is additive. Never import a live session, code or recipient grant.
export async function backup(e:Env,s:Session,op:string,data:unknown) {
  await confirmAction(e,s,op)
  const outer={...e,DATA_ENCRYPTION_KEYRING:JSON.stringify([e.BACKUP_KEY])}
  if(op==='backup'){
    const snapshot=await e.DB.batch(tables.map(table=>sql(e,'SELECT * FROM '+table)))
    const file=await seal(outer,'backup',{version:1,created:Date.now(),rows:snapshot.map(x=>x.results)})
    check(file.length<4000000,'TOO_LARGE',413)
    await audit(e,op).run()
    return {file}
  }
  const {file}=z.strictObject({file:z.string().max(4000000)}).parse(data)
  const changes:D1PreparedStatement[]=[]
  let result
  try {
    const {created,rows}=archive.parse(await unseal(outer,'backup',file))
    const [gifts,versions,codes,claims,replays,templates]=rows
    const belongs=(list:typeof gifts,id:unknown,gift:unknown)=>list.some(x=>x.id===id&&x.gift===gift)
    const ids=new Set(gifts.map(g=>g.id))
    check(ids.size===gifts.length)
    for(const g of gifts){
      check(!g.published || belongs(versions,g.published,g.id))
      const d=draft.parse(await unseal(e,'draft:'+g.id,String(g.draft)))
      const id=uuid()
      changes.push(sql(e,'INSERT INTO gifts(id,draft,updated) VALUES(?,?,?)',id,await seal(e,'draft:'+id,d),Date.now()))
    }
    for(const v of versions){
      check(ids.has(v.gift))
      visual.parse(JSON.parse(String(v.visual)))
      letter.parse(await unseal(e,'letter:'+v.id,String(v.letter)))
    }
    check(new Set(codes.map(c=>c.digest)).size===codes.length)
    for(const c of codes){
      const raw=manualCode.parse(await unseal(e,'code:'+c.id,String(c.sealed)))
      check(ids.has(c.gift) && await mac(e.CODE_HMAC_KEY,'code',raw)===c.digest)
    }
    for(const c of claims) check(belongs(versions,c.version,c.gift)&&belongs(codes,c.code,c.gift))
    for(const r of replays) check(claims.some(c=>c.id===r.claim))
    for(const t of templates){
      const value=await unseal(e,'template:'+t.id,String(t.sealed))
      const id=uuid()
      changes.push(sql(e,'INSERT INTO templates VALUES(?,?,?)',id,await seal(e,'template:'+id,value),Date.now()))
    }
    result={created,gifts:gifts.length,templates:templates.length,versions:versions.length,claims:claims.length}
  } catch { throw new Fault('BACKUP_INVALID',400) }
  check(changes.length<=45,'TOO_LARGE',413)
  await e.DB.batch([...(op==='restore'?changes:[]),audit(e,op)])
  return result
}
