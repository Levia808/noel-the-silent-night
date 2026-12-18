import './atelier.css'
import {tracks} from '../src/unwrapping/shots'
import {defaults,titles,films,type Id} from '../src/unwrapping/config'
import { draft, initial, manualCode, type Draft } from '../src/secret/schema'
import { typeset } from '../src/secret/paper'

type Ref={id:string,revision:number}
type Row=Ref & {name:string,tags:string,status:string,code:string|null,published:string|null,starts:number,expires:number,claimed:number,revealed:number,updated:number}
type Entry=Ref & {draft:Draft,published:string|null}
type Template={id:string,name:string,kind:string,draft:Draft}
type Login={owner:string,csrf:string,site:string,purpose:string|null}
const root=document.querySelector('main')!,nav=document.querySelector('nav')!,message=document.querySelector('output')!
let user:Login, timer=0, mode='', leave:(()=>Promise<void>)|undefined
const date=(n:number)=>n?new Date(n).toLocaleString('zh-CN'):'—'
const statuses:Record<string,string>={draft:'草稿',published:'已发布',disabled:'已停用',archived:'已归档'}
const kinds:Record<string,string>={all:'完整礼物',gift:'礼盒',film:'汇聚序章',opening:'开盒动画',paper:'信纸'}
function notify(text:string){
  clearTimeout(timer);message.textContent=text
  timer=window.setTimeout(()=>message.textContent='',5300)
}
function trouble(err:unknown){
  notify(err instanceof Error && err.name==='Error'?err.message:'暂时无法完成，请检查网络或重新登录')
}
async function api<T>(op:string,body?:unknown):Promise<T>{
  const session=op==='auth/session'
  const res=await fetch('/api/v1/'+(op.startsWith('auth/')?'':'admin/')+op,{method:session?'GET':'POST',
    headers:session?{}:{'Content-Type':'application/json','X-Noel-CSRF':user.csrf},cache:'no-store',
    body:session?undefined:JSON.stringify(body??{}),redirect:'error'})
  if(res.status===401) location.assign('/admin/login')
  const result=await res.json()
  if(!res.ok){
    const errors:Record<string,string>={BACKUP_INVALID:'备份无法验证，请核对文件和密钥。',TOO_LARGE:'备份超过在线处理限制，请使用离线恢复流程。',NO_ROLLBACK:'选择的礼物没有可回滚的电影迁移。',CONFLICT:'其他窗口已修改此礼物。请先复制未保存内容，再刷新。',INVALID:'请检查必填内容、兑换码和时间范围',CODE_USED:'此码已签发过，请换一个',INCOMPLETE:'请填写正文并检查期限',REAUTH:'需要重新验证，请再次操作',WAIT:'请求较多，请稍后再试'}
    throw Error(errors[result.error?.code]??'操作未完成，请检查权限及数据')
  }
  return result
}
function add<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K,text='',cls=''){
  const x=document.createElement(tag);x.className=cls;x.textContent=text;parent.append(x);return x
}
function button(parent:HTMLElement,text:string,fn:()=>unknown,cls=''){
  const el=add(parent,'button',text,cls)
  el.onclick=async()=>{el.disabled=true;try{await fn()}catch(err){trouble(err)}finally{el.disabled=false}}
  return el
}
function select(parent:HTMLElement,values:Record<string,string>,value=''){
  const el=add(parent,'select')
  for(const [v,name] of Object.entries(values)) el.add(new Option(name,v,false,v===value))
  return el
}
function dialog(title:string){
  const d=add(document.body,'dialog')
  const bar=add(d,'div','','top');add(bar,'h2',title);button(bar,'关闭',()=>d.close())
  d.onclose=()=>d.remove();d.showModal();return d
}
async function sensitive(op:string,data?:Ref & {until?:number|null}){
  const purpose=data?op+':'+data.id:op
  if(user.purpose!==purpose){
    if(!confirm('此操作需通过 GitHub 重新验证。返回工作室后，请再次确认操作。'))return
    const {location:url}=await api<{location:string}>('auth/reauth/start',{purpose})
    sessionStorage.setItem('noel.intent',JSON.stringify({op,data}))
    location.assign(url);return
  }
  const labels:Record<string,string>={revoke:'撤销领取者的访问权',access:'修改领取后的访问期限',reissue:'立即撤销旧凭证和原码，签发新随机码',apply:'让领取者改读最新发布的版本',backup:'下载加密备份',restore:'追加恢复草稿和模板',validate:'校验备份'}
  if(data){
    const item=await api<Entry>('read',{id:data.id})
    const modal=dialog('确认操作')
    add(modal,'h3',item.draft.name)
    add(modal,'p',labels[op]+(op==='access'?' · '+(data.until?date(data.until):'长期有效'):''))
    button(modal,'确认执行',async()=>{
      try{
        await api(op,data)
        user.purpose=null;notify('已完成 · '+labels[op]);await go('library')
      }finally{modal.close()}
    },'primary')
  } else if(op==='backup'){
    if(!confirm(labels[op]+'？请妥善保管文件和独立密钥。'))return
    const {file}=await api<{file:string}>(op)
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([file]));a.download='NOEL-'+Date.now()+'.noel';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);user.purpose=null
  } else {
    const d=dialog(labels[op])
    add(d,'p','只追加新的草稿与模板。不会激活旧码或恢复旧访问权。请在恢复前备份并校验。')
    const picker=add(d,'input');picker.type='file';picker.accept='.noel'
    button(d,labels[op],async()=>{
      const file=picker.files?.[0];if(!file||file.size>4000000) throw Error('请选择不超过 4 MB 的加密备份')
      if(!confirm(labels[op]+'？'))return
      const result=await api<{gifts:number,templates:number,created:number}>(op,{file:await file.text()})
      user.purpose=null;d.close();notify(date(result.created)+' · '+result.gifts+' 份礼物，'+result.templates+' 个模板')
    })
  }
}
async function codes(item:Row){
  const d=dialog('兑换码 · '+item.name)
  add(d,'p','持码人可以抢先领取。带码链接请只交给收件人。')
  const value=add(d,'pre','••••• – ••••• – •••••')
  const url=user.site+'/#secret'
  const copy=async(text:string)=>{await navigator.clipboard.writeText(text);notify('已复制')}
  const bar=add(d,'div','','bar')
  button(bar,'复制空白入口',()=>copy(url))
  button(bar,'查看兑换码',async()=>{
    const {code}=await api<{code:string}>('code',{id:item.id})
    value.textContent=code;bar.replaceChildren()
    button(bar,'复制兑换码',()=>copy(code));button(bar,'复制带码链接',()=>copy(url+'='+code))
    button(bar,'收起',()=>d.close())
  })
}
type FilmBatch={items:Ref[],target:string}
async function migrate(data:FilmBatch){
  const {summary,purpose}=await api<{summary:{from:Id,to:Id,asset:string,claimed:boolean}[],purpose:string}>('film-preview',data)
  const modal=dialog('电影迁移预览')
  const count=summary.filter(x=>x.claimed).length
  add(modal,'p','待领取 '+(summary.length-count)+' 份，已领取 '+count+' 份。仅变更发布版本，保留正文、草稿、兑换码及已有访问权。更新已领取者须另行逐份验证。')
  summary.forEach(x=>add(modal,'div',titles[x.from][0]+'　→　'+titles[x.to][0]+' · '+x.asset+(x.claimed?' · 已锁定':''),'row'))
  const verified=user.purpose===purpose
  button(modal,verified?'确认变更发布版本':'通过 GitHub 验证',async()=>{
    if(!verified){
      const {location:url}=await api<{location:string}>('auth/reauth/start',{purpose})
      sessionStorage.setItem('noel.intent',JSON.stringify({op:'film-apply',data}))
      location.assign(url)
      return
    }
    const result=await api<{count:number}>('film-apply',data)
    modal.close();user.purpose=null;notify('已更新 '+result.count+' 份礼物的电影');await go('library')
  },'primary')
}
async function library(home:boolean){
  const rows:Row[]=[]
  for(;;){
    const page=await api<Row[]>('list',{offset:rows.length})
    rows.push(...page);if(page.length<30)break
  }
  const top=add(root,'div','','top')
  add(top,'h1',home?'冬夜工作台':'礼物库')
  button(top,'＋  新建礼物',()=>go('create'),'primary')
  const state=(x:Row)=>x.status!=='published'?statuses[x.status]:x.revealed?'已揭示':x.claimed?'已领取':x.expires&&x.expires<=Date.now()?'已过期':x.starts>Date.now()?'预约中':'待兑换'
  const filters=['草稿','预约中','待兑换','已领取','已揭示','已过期','已停用','已归档']
  if(home){
    const stats=add(root,'div','','stats')
    for(const f of filters.slice(0,6)) add(add(stats,'div',f),'strong',String(rows.filter(x=>state(x)===f).length).padStart(2,'0'))
    add(root,'h2','最近编辑')
  }
  const bar=add(root,'div','','bar');bar.hidden=home
  if(home)bar.style.display='none'
  const find=add(bar,'input');find.placeholder='搜索名称或标签'
  const filter=select(bar,{'':'全部状态',...Object.fromEntries(filters.map(x=>[x,x]))})
  const sort=select(bar,{new:'最新编辑',old:'最早编辑'})
  const selected=new Set<Row>()
  const target=select(bar,{...Object.fromEntries(films.map(id=>[id,titles[id][0]])),rollback:'撤回上次电影迁移'})
  target.ariaLabel='迁移目标'
  button(bar,'预览电影迁移',()=>{
    if(!selected.size||selected.size>10)return notify('请选择 1 至 10 份已发布礼物')
    return migrate({items:Array.from(selected,({id,revision})=>({id,revision})),target:target.value})
  })
  button(bar,'批量停用',async()=>{
    if(!selected.size || !confirm('停用已选的 '+selected.size+' 份礼物？'))return
    await api('bulk-disable',Array.from(selected,({id,revision})=>({id,revision})));await go('library')
  })
  const list=add(root,'section')
  function show(page=0){
    selected.clear();list.replaceChildren()
    const filtered=rows.filter(x=>(!filter.value||state(x)===filter.value)&&(x.name+' '+x.tags).toLowerCase().includes(find.value.toLowerCase()))
    if(sort.value==='old')filtered.reverse()
    if(!filtered.length)add(list,'p',rows.length?'没有匹配的礼物':'第一封信，留给谁？','empty')
    for(const x of filtered.slice(page*15,home?5:page*15+15)){
      const row=add(list,'div','','row'),ref={id:x.id,revision:x.revision}
      if(!home){const tick=add(row,'input');tick.type='checkbox';tick.ariaLabel=x.name;tick.disabled=x.status!=='published';tick.onchange=()=>tick.checked?selected.add(x):selected.delete(x)}
      const info=add(row,'div');add(info,'strong',x.name);add(info,'small',state(x)+'　'+date(x.updated)+'　'+x.tags)
      if(x.code)button(row,'••••• 查看码',()=>codes(x))
      button(row,'编辑',()=>go(x.id))
      if(!home){
        button(row,'复制',async()=>{const source=await api<Entry>('read',{id:x.id});source.draft.name=source.draft.name.slice(0,90)+' 副本';await create(source.draft)})
        for(const [op,label] of [['disable','停用'],['enable','启用'],['archive','归档']]){
          if(op==='disable'&&x.status!=='published'||op==='enable'&&(!x.published||x.status==='published')||op==='archive'&&x.status==='archived')continue
          button(row,label,async()=>{if(confirm(label+'「'+x.name+'」？已有访问权需单独撤销。')){await api(op,ref);await go('library')}})
        }
        if(x.code)button(row,'重发',()=>sensitive('reissue',ref))
        if(x.claimed){
          button(row,'撤销访问',()=>sensitive('revoke',ref))
          button(row,'更新已领取版本',()=>sensitive('apply',ref))
          button(row,'访问期限',()=>{
            const d=dialog('调整访问期限');const until=add(d,'input');until.type='datetime-local'
            button(d,'确认，留空为长期',()=>{d.close();return sensitive('access',{...ref,until:until.value?new Date(until.value).getTime():null})})
          })
        }
      }
    }
    if(!home&&page)button(list,'上一页',()=>show(page-1))
    if(!home&&filtered.length>(page+1)*15)button(list,'下一页',()=>show(page+1))
  }
  find.oninput=filter.onchange=sort.onchange=()=>show();show()
}
async function create(d:Draft){
  const {id}=await api<Ref>('create',d);await go(id)
}
async function other(){
  if(mode==='templates'){
    add(root,'h1','模板库')
    const templates=await api<Template[]>('templates')
    if(!templates.length)add(root,'p','在编辑工作台中保存第一款模板','empty')
    for(const t of templates){
      const row=add(root,'div','','row');add(row,'div',kinds[t.kind]+'　'+t.name)
      button(row,'用此模板新建',()=>create(t.draft))
      button(row,'复制',async()=>{await api('template',{...t,id:undefined,name:t.name.slice(0,53)+' 副本'});await go(mode)})
      button(row,'删除',async()=>{if(confirm('删除模板？')){await api('remove-template',{id:t.id});await go(mode)}})
    }
  } else if(mode==='records'){
    add(root,'h1','兑换记录');add(root,'p','揭示时间表示服务器授权返回正文，不代表已读。最近 100 条。')
    const rows=await api<{gift:string,claimed:number,revealed:number,seen:number,replays:number,revoked:number,access:number}[]>('records')
    for(const x of rows){
      const row=add(root,'div','','row')
      button(row,x.gift.slice(0,8),()=>go(x.gift))
      add(row,'div',`领取 ${date(x.claimed)}  揭示 ${date(x.revealed)}  最近访问 ${date(x.seen)}  重播 ${x.replays} 次`)
      add(row,'small',x.revoked?'已撤销':x.access?'有效至 '+date(x.access):'长期访问')
    }
    if(!rows.length)add(root,'p','等待第一份礼物被领取','empty')
  } else {
    add(root,'h1','安全与备份')
    add(root,'p','唯一管理员 · GitHub '+user.owner+'　会话最长 8 小时，闲置 30 分钟后失效。')
    const bar=add(root,'div','','bar')
    for(const [op,title] of [['backup','导出加密备份'],['validate','校验备份'],['restore','恢复为新草稿']])button(bar,title,()=>sensitive(op))
    add(root,'p','恢复只追加草稿与模板，原有数据和撤销记录保持不变。单次最多 45 项。')
    add(root,'h2','操作审计')
    const actions:Record<string,string>={login:'登录',logout:'退出','login-denied':'拒绝登录',reauth:'重新认证',create:'新建',save:'保存草稿',publish:'发布',code:'查看原码',apply:'应用版本',access:'访问期限',reissue:'重发',revoke:'撤销',disable:'停用',enable:'启用',archive:'归档',template:'保存模板','remove-template':'移除模板','bulk-disable':'批量停用','film-publish':'电影迁移','film-rollback':'电影回滚',backup:'导出',restore:'恢复',validate:'校验','action-failed':'操作失败'}
    for(const x of await api<{action:string,at:number,target:string}[]>('audit'))add(root,'div',date(x.at)+'　'+(actions[x.action]??'操作')+'　'+(x.action.startsWith('film-')?'':x.target??''),'row')
  }
}
async function editor(entry?:Entry){
  const d=entry?.draft??initial(),v=d.visual,l=d.letter
  const top=add(root,'div','','top')
  add(top,'h1',entry?'编辑礼物':'新建礼物')
  const bar=add(top,'div','','bar')
  const status=add(bar,'small','尚未更改')
  const grid=add(root,'div','','editor'),left=add(grid,'section'),right=add(grid,'aside','','preview')
  const tabs=add(left,'div','','bar'),fields=add(left,'div','','fields')
  const view=add(right,'div','','bar'),stage=add(right,'div'),paper=add(stage,'article')
  let frame:HTMLIFrameElement|undefined,preview='',tab='信笺',dirty=false,timeout=0,serial=0,manual=''
  let pending:Promise<void>|undefined
  const backend=select(view,{auto:'自动渲染',gl:'WebGL 2'})
  backend.onchange=()=>show(preview||'box')
  const timeline=add(right,'div','','timeline')
  const quality=select(view,{'-1':'自动画质','0':'低','1':'中','2':'高','3':'超高','4':'电影级'},'-1')
  quality.onchange=()=>show(preview||'box')
  function paint(){
    if(!frame) typeset(paper,d,false)
    else frame.contentWindow?.postMessage({draft:d,preview},location.origin)
  }
  function show(name:string){
    preview=name;stage.replaceChildren();frame=undefined
    if(!name){stage.append(paper);paint()}
    else{
      frame=add(stage,'iframe');frame.title='三维预览';frame.src='/preview.html?quality='+quality.value+'&backend='+backend.value
      frame.classList.toggle('phone',stage.classList.contains('phone'))
      frame.onload=paint
    }
  }
  button(view,'信纸',()=>show(''));button(view,'三维礼盒',()=>show('box'));button(view,'完整电影',()=>show('movie'))
  for(const [part,title] of Object.entries({first:'首镜',middle:'中段',reading:'阅读',exit:'退场'}))
    button(view,title,()=>show(part))
  button(view,'切换横竖屏',()=>{const mobile=stage.classList.toggle('phone');frame?.classList.toggle('phone',mobile)})
  async function save(){
    clearTimeout(timeout)
    if(pending)await pending
    if(!dirty&&entry)return
    const validation=draft.safeParse(d)
    if(!validation.success) throw Error('请检查字段 '+validation.error.issues[0].path.join(' · '))
    const stamp=serial
    status.textContent='保存中…'
    pending=(async()=>{
      const ref=await api<Ref>(entry?'save':'create',entry?{id:entry.id,revision:entry.revision,draft:d}:d)
      entry={...ref,draft:d,published:entry?.published??null}
      history.replaceState(null,'','/admin/gifts/'+ref.id)
      dirty=serial!==stamp
      status.textContent=dirty?'未保存':'已保存草稿'
    })()
    try{await pending}catch(err){status.textContent='未保存';throw err}finally{pending=undefined}
  }
  function changed(){
    dirty=true;serial++;status.textContent='未保存';paint()
    clearTimeout(timeout);timeout=window.setTimeout(()=>save().catch(trouble),1200)
  }
  window.onbeforeunload=e=>{if(dirty)e.preventDefault()}
  leave=async()=>{await saveIfNeeded();clearTimeout(timeout);window.onbeforeunload=null;frame?.remove()}
  async function saveIfNeeded(){if(dirty||pending) await save()}
  button(bar,'保存草稿',save)
  button(bar,'发布',async()=>{
    if(!l.body.trim())throw Error('请填写信笺正文')
    if(manual&&!manualCode.safeParse(manual).success)throw Error('请使用 12–64 位不易猜测的字母、数字和连字符')
    await save()
    if(!entry||dirty)return
    if(!confirm('发布「'+d.name+'」？\n生效 '+(d.starts?date(d.starts):'立即')+'\n到期 '+(d.expires?date(d.expires):'不限')+'\n已领取者将保留其原版本。'))return
    await api('publish',{id:entry.id,revision:entry.revision,code:manual||undefined})
    notify('已发布，在礼物库中查看并复制兑换码');await go('library')
  },'primary')
  function field<T extends object,K extends keyof T>(obj:T,key:K,title:string,options?:Record<string,string>|string|number[],after?:()=>void){
    const label=add(fields,'label',title),value=obj[key]
    const el=typeof options==='object'&&!Array.isArray(options)?select(label,options,String(value)):options==='area'?add(label,'textarea'):add(label,'input')
    if(el instanceof HTMLInputElement){
      if(Array.isArray(options)){
        el.type='number';el.min=String(options[0]);el.max=String(options[1]);el.step=String(options[2]??1)
      }else if(typeof options==='string')el.type=options
    }
    if(el instanceof HTMLTextAreaElement){label.className='full';el.maxLength=8000}
    if(options==='datetime-local'&&typeof value==='number')el.value=new Date(value-new Date(value).getTimezoneOffset()*60000).toISOString().slice(0,16)
    else if(!(el instanceof HTMLSelectElement))el.value=String(value??'')
    el.oninput=()=>{
      obj[key]=(options==='datetime-local'?(el.value?new Date(el.value).getTime():null):typeof value==='number'?Number(el.value):typeof value==='boolean'?el.value==='true':el.value) as T[K]
      after?.();changed()
    }
    return el
  }
  async function templates(){
    const modal=dialog('模板库')
    const name=add(modal,'input');name.placeholder='模板名称'
    const kind=select(modal,kinds)
    const extract=(k:string)=>{
      const x=initial()
      if(k==='all')return {...d,letter:{...l,to:'',title:'',body:'',from:'',date:''},name:x.name,tags:'',starts:null,expires:null,access:null}
      if(k==='opening')x.visual.experience=v.experience??defaults('classic')
      if(k==='gift'){const {box,paper,ribbon,ornament,glow,light}=v;Object.assign(x.visual,{box,paper,ribbon,ornament,glow,light})}
      if(k==='paper'){x.visual.theme=v.theme;x.letter={...l,to:'',body:'',title:'',from:'',date:''}}
      if(k==='film'){const {preset,duration,particles,vortex,sky,pace,music}=v;Object.assign(x.visual,{preset,duration,particles,vortex,sky,pace,music})}
      return x
    }
    button(modal,'保存为模板',async()=>{
      if(!name.value.trim())throw Error('请输入模板名称')
      await api('template',{name:name.value,kind:kind.value,draft:extract(kind.value)});modal.close();notify('模板已保存')
    })
    for(const t of await api<Template[]>('templates')){
      const row=add(modal,'div','','row');add(row,'div',kinds[t.kind]+' · '+t.name)
      button(row,'应用',()=>{
        const x=t.draft
        if(t.kind==='all'){
          const {title,body,to,from,date}=l
          Object.assign(v,x.visual,{experience:x.visual.experience});Object.assign(l,x.letter,{title,body,to,from,date})
        }
        if(t.kind==='opening')v.experience=x.visual.experience
        if(t.kind==='paper'){v.theme=x.visual.theme;const {title,body,to,from,date}=l;Object.assign(l,x.letter,{title,body,to,from,date})}
        const props=t.kind==='film'?['duration','vortex','pace','preset','sky','music','particles']:t.kind==='gift'?['box','paper','ribbon','light','glow','ornament']:[]
        for(const key of props)Object.assign(v,{[key]:Reflect.get(x.visual,key)})
        modal.close();draw();changed()
      })
      button(row,'覆盖',async()=>{if(confirm('更新模板？')){await api('template',{...t,draft:extract(t.kind)});modal.close()}})
    }
  }
  async function versions(){
    if(!entry)return notify('发布后可以查看历史')
    const modal=dialog('已发布版本')
    const rows=await api<(Pick<Draft,'letter'|'visual'>&{created:number})[]>('history',{id:entry.id})
    for(const item of rows){
      const row=add(modal,'details');add(row,'summary',date(item.created)+' · '+(JSON.stringify(l)===JSON.stringify(item.letter)?'信笺相同':'信笺有更改')+' · '+(JSON.stringify(v)===JSON.stringify(item.visual)?'画面相同':'画面有更改'))
      typeset(add(row,'article'),item,false)
      button(row,'载入草稿',()=>{Object.assign(v,item.visual,{experience:item.visual.experience});Object.assign(l,item.letter);modal.close();draw();changed()})
    }
  }
  const flags={true:'开启',false:'关闭'}
  function draw(){
    tabs.replaceChildren();fields.replaceChildren();timeline.replaceChildren()
    const cinema=v.experience?.schemaVersion===2
    grid.classList.toggle('cinema',tab==='开盒动画'&&cinema)
    if(cinema&&tab==='汇聚序章')tab='开盒动画'
    for(const name of ['信笺','时间与兑换码','排版','礼盒',...(cinema?[]:['汇聚序章']),'开盒动画'])button(tabs,name,()=>{tab=name;draw();if(name==='礼盒'||name==='开盒动画')show('box');if(['信笺','排版'].includes(name))show('')},name===tab?'active':'')
    if(tab==='信笺'){
      field(d,'name','礼物名称');field(d,'tags','标签');field(l,'to','称呼');field(l,'title','标题')
      field(l,'body','正文 · 最多 8,000 字','area');field(l,'from','署名');field(l,'date','落款日期')
      field(v,'lang','语言',{zh:'中文',en:'英文'});field(l,'format','格式',{plain:'纯文本',markdown:'简式 Markdown'})
      add(fields,'small','支持标题、引用、列表、**粗体** 和 *斜体*。换行将保留。','full')
    }else if(tab==='时间与兑换码'){
      field(d,'starts','生效时间','datetime-local');field(d,'expires','首次领取截止','datetime-local');field(d,'access','领取后访问截止','datetime-local')
      if(!entry?.published){
        const label=add(fields,'label','自定义码 · 留空随机');const input=add(label,'input');input.autocomplete='off';input.value=manual;input.oninput=()=>manual=input.value.trim()
      }
      add(fields,'p','使用本地时间。留空即刻生效或长期有效。自定义码仅首次发布时提交，草稿不保存兑换码。重新发布不更换原码。','full')
    }else if(tab==='排版'){
      field(v,'theme','信纸',{ivory:'象牙棉纸',midnight:'午夜蓝',scroll:'古典卷轴',whisper:'薄雾'},()=>{
        l.stock={ivory:'#f5eddb',midnight:'#102442',scroll:'#e8cfa4',whisper:'#e5edf2'}[v.theme];l.ink=v.theme==='midnight'?'#f5dfb6':'#34291e';draw()
      })
      field(l,'reveal','显现',{paragraph:'逐段淡入',instant:'直接呈现',ink:'墨迹显现'})
      field(l,'font','字体',{serif:'衬线','sans-serif':'无衬线'});field(l,'align','对齐',{left:'靠左',center:'居中',right:'靠右'})
      field(l,'size','字号',[15,26]);field(l,'space','字距',[0,3,.1]);field(l,'leading','行距',[1.35,2.3,.05])
      field(l,'seal','印章',{star:'星芒',snow:'雪花',none:'无'});field(l,'stock','纸色','color');field(l,'ink','墨色','color')
      field(l,'foil','烫金边',flags);field(l,'italic','斜体署名',flags);field(l,'grain','纸纹',[0,1.5,.1])
    }else if(tab==='礼盒'){
      field(v,'box','盒型',{square:'方盒',wide:'长盒',jewel:'珠宝盒'});field(v,'ornament','烫金',{star:'星芒',snow:'雪花',noel:'字标',plain:'无'})
      const colors=add(fields,'div','','bar full')
      for(const [name,tint] of Object.entries({午夜:'#163456',象牙:'#ede3cc',酒红:'#7e2334',松青:'#154936',银灰:'#95a8bb'}))button(colors,name,()=>{v.paper=tint;draw();changed()})
      field(v,'paper','包装','color');field(v,'ribbon','绸缎','color');field(v,'light','光色','color');field(v,'glow','光强',[0,1.5,.05])
    }else if(tab==='开盒动画'){
      const active=v.experience??defaults('classic')
      const row=add(fields,'div','','full bar')
      for(const id of films)button(row,titles[id][0],()=>{
        const drafts=(d.variations??[]).filter(x=>x.id!==active.id)
        drafts.push(active);d.variations=drafts
        v.experience=drafts.find(x=>x.id===id)??defaults(id)
        draw();changed()
      },id===active.id?'active':'')
      add(fields,'h2',titles[active.id][0]+'　·　'+titles[active.id][1],'full')
      const interactive=field(active.params,'allowInteractive','允许手动参与',flags,()=>v.experience=active)
      interactive.setAttribute('aria-label','允许手动参与')
      if(active.id==='classic'){
        field(v,'ribbon','绸缎','color');field(v,'glow','局部星尘',[0,1.5,.05]);field(l,'grain','纸纤维',[0,1.5,.05])
        add(fields,'p','经典开盒沿用原有解带时长。可配合三种盒型。','full')
      }else if(active.schemaVersion===2){
        const p=active.params,range=[0,1,.05]
        field(p,'cut','剪辑',{director:'导演版',short:'精简版 · 24 秒'},draw)
        field(p,'musicId','电影配乐',{score:'开启',silent:'关闭'})
        field(p,'mix','主题音量',range)
        if(active.id==='the-other-side'){
          field(active.params,'sky','镜界',{indigo:'靛青',polar:'极地'})
          field(active.params,'density','镜片密度',range);field(active.params,'tilt','倾角',range);field(active.params,'fracture','裂纹速度',range)
        }else if(active.id==='celestial-weaver'){
          field(active.params,'silk','绸缎',{ruby:'胭脂',pearl:'珍珠'})
          field(active.params,'layers','织物层数',[3,8]);field(active.params,'wind','风场',range);field(active.params,'aurora','极光',range)
        }else if(active.id==='winter-cathedral'){
          field(active.params,'ice','冰层',{glacial:'冰川蓝',moon:'月白'})
          field(active.params,'spire','尖塔高度',range);field(active.params,'warmth','暖光',range);field(active.params,'reverse','从远处点亮',flags)
        }else{
          field(active.params,'route','灯路',{bay:'湖湾',river:'河谷'})
          field(active.params,'density','灯海密度',range);field(active.params,'amber','琥珀色温',range);field(active.params,'sway','摇曳',range)
        }
        const keys=tracks[active.id],seconds=keys.at(-1)![0],duration=p.cut==='short'?24:seconds
        const cuts=keys.filter(k=>k[1])
        const pro=add(fields,'details','','full')
        add(pro,'summary','专业导演 · 摄影与局部轨道')
        const optics=add(pro,'div','','fields')
        field(p,'lens','焦距倍率',[.9,1.1,.01]);field(p,'aperture','近景虚化',range)
        field(p,'exposure','曝光倍率',[.78,1.2,.01]);field(p,'emphasis','调整镜头',Object.fromEntries(cuts.slice(0,6).map((k,i)=>[i,k[1]])))
        field(p,'accent','横向机位偏移',[-.08,.08,.005])
        for(const label of Array.from(fields.children).slice(-5))optics.append(label)
        const board=add(timeline,'div','','bar')
        const ruler=add(timeline,'input');ruler.type='range';ruler.min='0';ruler.max=String(duration);ruler.step='any';ruler.value='0';ruler.ariaLabel='电影时间轴'
        const bar=add(timeline,'div','','bar'),meter=add(bar,'small')
        const seek=(at:number)=>{
          ruler.value=String(Math.min(duration,Math.max(0,at)))
          preview='at-'+Number(ruler.value)/duration
          meter.textContent=Number(ruler.value).toFixed(3)+' / '+duration+' 秒'
          if(!frame)show(preview)
          else frame.contentWindow?.postMessage({seek:preview},location.origin)
        }
        for(const [at,label] of cuts)button(board,label,()=>seek(at*duration/seconds))
        ruler.oninput=()=>seek(+ruler.value)
        for(const [name,frames] of [['上一帧',-1],['下一帧',1]] as const)button(bar,name,()=>seek(+ruler.value+frames/24))
        button(bar,'构图与性能',()=>frame?.contentWindow?.postMessage({diagnostic:true},location.origin))
        add(fields,'small','电影独立起映，最终触碰才取信。预览使用当前草稿，不会兑换。','full')
      }else{
        add(fields,'small','历史电影 · 仅供原礼物兼容。选择新版后可另存新版本。','full')
        field(active.params,'durationSec','开盒时长（秒）',[20,30])
        field(active.params,'musicId','原创配乐',{score:'开启',silent:'关闭'})
        const range=[0,1,.05]
        if(active.id==='universe'){
          const p=active.params
          field(p,'cameraPreset','摄影',{orbit:'行星绕行',drift:'平缓漂移'})
          field(p,'constellationPreset','星座',{crown:'北冕',swan:'天鹅'})
          field(p,'nebulaDensity','星云密度',range);field(p,'orbitComplexity','轨道层次',range)
          field(p,'constellationBrightness','星图亮度',range)
        }else if(active.id==='celestial-clock'){
          const p=active.params
          field(p,'metalTheme','珐琅包边',{brass:'暖黄铜',silver:'铂银'})
          field(p,'mechanismPreset','机关展开',{spiral:'螺旋',radial:'径向'})
          field(p,'deploymentAmplitude','开合幅度',range);field(p,'drivePace','主轮转速',range)
          field(p,'highlightStrength','表盘光泽',range)
        }else if(active.id==='paper-messenger'){
          const p=active.params
          field(p,'paperTheme','金线棉纸',{ivory:'象牙白',rose:'玫瑰色'})
          field(p,'foldPreset','折叠节奏',{soft:'舒缓',swift:'轻捷'})
          field(p,'routePreset','航线',{tree:'掠树',lake:'环湖'})
          field(p,'flightAmplitude','飞行高度',range);field(p,'wingMotion','翼振',range);field(p,'flexibility','转弯倾角',range)
        }else{
          const p=active.params
          field(p,'crystalPreset','冰晶',{glacier:'冰川蓝',quartz:'紫水晶'})
          field(p,'crystalCoverage','结霜',range);field(p,'refractionStrength','透射',range)
          field(p,'warmLight','内层暖光',range);field(p,'meltStyle','消融',{snow:'落雪',mist:'上升冰雾'})
        }
        add(fields,'p','专属礼盒建议使用方盒比例。序章结束后须再次点击，才会进入开盒分镜。最终文字在「信笺」与「排版」中编辑。','full')
      }
    }else{
      field(v,'preset','导演预设',{miracle:'奇迹',whisper:'低语',reverie:'幻梦'},()=>{
        const [duration,particles,vortex,sky,pace]={miracle:[26,1,1,1,1],whisper:[30,.6,.55,.5,.7],reverie:[24,1.35,1.3,1.2,1.2]}[v.preset]
        Object.assign(v,{duration,particles,vortex,sky,pace});draw()
      })
      field(v,'duration','时长（秒）',[20,30]);field(v,'particles','星尘',[.4,1.5,.05]);field(v,'vortex','旋流',[.4,1.5,.05])
      field(v,'sky','天穹辉光',[0,1.5,.05]);field(v,'pace','运镜节奏',[.6,1.5,.05]);field(v,'music','配乐',{inherit:'跟随访客',quiet:'静音'})
      add(fields,'p','静止　→　幻化　→　升空　→　汇聚　→　成形　→　降落','full')
    }
  }
  draw();paint()
  const actions=add(left,'div','','bar')
  button(actions,'模板库',templates);button(actions,'版本历史',versions)
}
async function go(next:string){
  await leave?.();leave=undefined
  mode=next;root.replaceChildren()
  const pages:Record<string,string>={home:'总览',library:'礼物库',create:'新建',templates:'模板库',records:'兑换记录',security:'安全与备份'}
  nav.replaceChildren()
  for(const [key,name] of Object.entries(pages))button(nav,name,()=>go(key),key===next?'active':'')
  const slug=next==='home'?'':next==='library'?'gifts':pages[next]?next:'gifts/'+next
  history.replaceState(null,'','/admin/'+slug)
  add(root,'div','NOËL　 /　 私人创作室','eyebrow')
  if(next==='home'||next==='library')await library(next==='home')
  else if(next==='create')await editor()
  else if(pages[next])await other()
  else await editor(await api<Entry>('read',{id:next}))
}
async function mount(){
  user=await api<Login>('auth/session')
  document.getElementById('logout')!.onclick=async()=>{
    try{await leave?.();await api('auth/logout');location.replace('/admin/login')}catch(err){trouble(err)}
  }
  const path=location.pathname.split('/').filter(Boolean)
  const intent=sessionStorage.getItem('noel.intent');sessionStorage.removeItem('noel.intent')
  await go(path[2]??(path[1]==='gifts'?'library':path[1]??'home'))
  if(intent&&user.purpose){
    const {op,data}=JSON.parse(intent);if(op==='film-apply')await migrate(data);else await sensitive(op,data)
  }
}
void mount().catch(trouble)
