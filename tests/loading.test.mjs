import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {percent,retryDelay,profiles} from '../src/loading/plan.ts'

test('both entry profiles contain an interactive mountain, lake, tree and parcels within budget',()=>{
  for(const [name,paths] of Object.entries(profiles)){
    assert.equal(new Set(paths).size, paths.length)
    const total=paths.reduce((sum,k)=>sum+statSync('public/'+k).size,0)
    assert(total <= (name==='light'?3:8)*1e6)
    assert(paths.some(k=>k.endsWith('spruce.webp')))
    for(const file of ['shore.png','gifts.glb','water.webp','intro/folds.bin','elevations.png'])assert(paths.includes(file))
    const mountain=readFileSync('public/'+paths.find(k=>k.startsWith('intro/') && k.endsWith('glb')))
    assert.equal(mountain.readUInt32LE(8),mountain.length)
    const meta=JSON.parse(mountain.subarray(20,20+mountain.readUInt32LE(12)))
    assert(meta.extensionsRequired.includes('EXT_meshopt_compression') && meta.images.length===3)
  }
})
test('complete bytes and even submitted commands do not mean the frame is interactive',()=>{
  assert(percent(0,0,1,true,true,true)<100)
  assert(percent(50,99,1,true,true,true)<100)
  assert(percent(99,99,.9,true,true,true)<100)
  for(const gpu of [true,false])for(const submitted of [true,false])for(const ready of [true,false])
    assert.equal(percent(100,100,1,gpu,submitted,ready)===100,gpu&&submitted&&ready)
})
test('retry transient failures only, honour Retry-After and stop after three attempts',()=>{
  for(const status of [401,403,404,416,206])assert.equal(retryDelay(status,0,null),-1)
  assert.equal(retryDelay(429,0,'5'),5000)
  assert.equal(retryDelay(429,0,'120'),-1)
  for(const status of [0,408,429,500,503]) {
    assert(retryDelay(status,1,null)>retryDelay(status,0,null))
    assert.equal(retryDelay(status,2,null),-1)
  }
})
