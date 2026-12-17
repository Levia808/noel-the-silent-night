import {claim,saved,warmConnection,type GiftSource} from './transport'
import {manualCode} from './schema'

export function readSecret(){
  const match=/^#secret(?:=(.*))?$/.exec(location.hash)
  if(!match)return
  history.replaceState(history.state,'',location.pathname+location.search)
  return (match[1]?.length??0)>64?'':match[1]??''
}
export function entry(zh:boolean,prefill:string,begin:(source:GiftSource,abort:AbortController)=>void){
  warmConnection()
  const text=(a:string,b:string)=>zh?a:b
  const modal=document.createElement('dialog');modal.id='privateEntry'
  modal.innerHTML='<small>✧　NOËL　✧</small><h2></h2><form><input maxlength="64" required autocomplete="off" spellcheck="false"><button type="submit"></button></form><output aria-live="polite"></output><div></div><button type="button"></button>'
  const input=modal.querySelector('input')!,form=modal.querySelector('form')!,status=modal.querySelector('output')!
  const close=modal.querySelector<HTMLButtonElement>('button[type=button]')!
  const list=modal.querySelector('div')!,abort=new AbortController()
  modal.querySelector('h2')!.textContent=text('私人礼物','The Secret Gift')
  input.placeholder=input.ariaLabel=text('请输入兑换码','Enter your gift code');input.value=prefill
  form.querySelector('button')!.textContent=text('领取礼物','Receive your gift')
  close.textContent=text('返回','Return')
  close.onclick=()=>modal.close()
  let complete=false,busy=false
  modal.onclose=()=>{if(!complete)abort.abort();modal.remove()}
  const submit=async(value:Parameters<typeof claim>[0])=>{
    if(busy)return
    if(typeof value==='string'&&!manualCode.safeParse(value).success){
      status.textContent=text('请核对兑换码。','Check your gift code.');return
    }
    busy=true;form.inert=list.inert=true
    status.textContent=text('正在准备…','Preparing…')
    try{
      const source=await claim(value,abort.signal)
      if(!modal.open)return
      begin(source,abort);complete=true;modal.close()
    }catch(error){
      const code=error instanceof Error?error.message:''
      status.textContent=code==='CODE_UNAVAILABLE'||code==='ACCESS_ENDED'?text('礼物暂不可用，请联系赠送者。','Gift unavailable. Contact the sender.'):
        code==='WAIT'?text('请稍后再试。','Please wait a minute.'):code==='STORAGE'||error instanceof DOMException&&error.name==='SecurityError'?text('请开启浏览器存储。','Enable browser storage.'):
        text('请检查网络或浏览器存储后重试。','Check your connection and storage, then retry.')
    }finally{busy=false;form.inert=list.inert=false}
  }
  form.onsubmit=e=>{e.preventDefault();void submit(input.value)}
  document.body.append(modal);modal.showModal()
  void saved().then(items=>{
    for(const key of items.sort((a,b)=>b.created-a.created)){
      const button=document.createElement('button')
      button.textContent=(key.active?text('继续','Resume'):text('恢复领取','Recover'))+' · '+new Date(key.created).toLocaleString(zh?'zh-CN':'en')
      button.onclick=()=>void submit(key);list.append(button)
    }
  }).catch(()=>status.textContent=text('浏览器存储不可用。','Browser storage unavailable.'))
}
