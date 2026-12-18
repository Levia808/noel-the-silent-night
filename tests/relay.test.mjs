import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {build} from 'esbuild'
import edge from '../edge/recipient.js'
import {random,uuid} from '../service/core.ts'
import {initial} from '../src/secret/schema.ts'

const site='https://merrychristmas.cc.cd'
const base='https://noel-silent-night.pages.dev'
const upstream='https://noel-atelier.noel-the-silent-night.workers.dev'
test('Pages accepts only the public site and fixed visitor verbs',async()=>{
  const options={method:'OPTIONS',headers:{Origin:site}}
  const req=(path,init=options)=>edge.fetch(new Request(base+'/api/v1/'+path,init),{})
  assert.equal((await req('recipient/reveal')).status,204)
  assert.equal((await req('auth/session')).status,404)
  assert.equal((await req('redeem?x=1')).status,404)
  assert.equal((await req('redeem',{method:'OPTIONS',headers:{Origin:base}})).status,403)
  assert.equal((await req('redeem',{method:'GET',headers:options.headers})).status,405)
})
test('a lost response uses the same request, a refusal never retries',async()=>{
  const js=await build({entryPoints:['src/secret/transport.ts'],format:'iife',bundle:true,write:false,globalName:'app',
    define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}})
  const calls=[]
  const app=runInNewContext(js.outputFiles[0].text+';app',{AbortSignal,location:{origin:site},navigator:{onLine:true},
    fetch:async(url,opts)=>{
      calls.push({url,opts})
      if(calls.length===1)throw new TypeError('offline path')
      if(calls.length===2)return Response.json({visual:initial().visual,checkpoint:'claimed'})
      return Response.json({error:{code:'ACCESS_ENDED'}},{status:403})
    }})
  const saved={token:random(),requestId:uuid()}
  const visitor=await app.claim({...saved,active:true},new AbortController().signal)
  assert.equal(calls.length,2)
  assert.equal(calls[0].url,base+'/api/v1/recipient/resume')
  assert.equal(calls[1].url,upstream+'/api/v1/recipient/resume')
  assert(calls[0].opts.body===calls[1].opts.body && calls[0].opts.headers.Authorization===calls[1].opts.headers.Authorization)
  await assert.rejects(visitor.reveal(),/ACCESS_ENDED/)
  assert.equal(calls.length,3)
})
