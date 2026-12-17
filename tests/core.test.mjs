import { Visit, openingTime, letterTime } from '../src/visit.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, encode, decode } from '../src/card.ts'
import { Story, Adaptive, duration, chapter } from '../src/story.ts'
import { keys, translate } from '../src/i18n.ts'

test('UTF-8 card round trip and strict schema', () => {
  const card = { ...blank('zh'), to: '松 🎄', message: '雪夜\n<script>alert(1)</script>' }
  assert.deepEqual(decode(encode(card)), card)
  for (const payload of [
    { ...card, v: 2 },
    { ...card, lang: 'fr' },
    { ...card, message: 'x'.repeat(161) },
    { ...card, extra: 1 },
    { ...card, to: '\u202e' },
  ]) {
    assert.throws(() => encode(payload))
    assert.throws(() => decode('#wish=' + Buffer.from(JSON.stringify(payload)).toString('base64url')))
  }
  for (const hash of ['', '#wish=!', '#wish=_w', '#wish=' + 'a'.repeat(1501)])
    assert.throws(() => decode(hash))
})
test('chapter boundaries, skip, pause, replay and quiet', () => {
  const s = new Story()
  for (const [i, t] of [0, 15, 32, 51, 70].entries()) assert.equal(chapter(t), i)
  s.seek(100)
  assert.equal(s.t, duration)
  s.seek(-1)
  s.tick(0.1)
  s.paused = true
  s.tick(1)
  assert.equal(s.t, 0.1)
  s.paused = false
  s.quiet = true
  s.burst()
  s.tick(1)
  assert.equal(s.pulse, 0)
  assert.equal(s.t, 0.1)
})
test('dissolve reverses mid-flight without a jump, climax returns to the fir', () => {
  const s = new Story()
  s.dissolve(true)
  s.tick(1)
  const before = s.magic
  s.dissolve(false)
  s.tick(0.02)
  assert.ok(before > s.magic && before - s.magic < 0.01)
  s.dissolve(true)
  s.tick(5)
  assert.equal(s.magic, 1)
  s.dissolve(false)
  s.tick(5)
  assert.equal(s.magic, 0)
  s.seek(60)
  for (let i = 0; i < 40; i++) s.tick(0.1)
  assert.ok(s.magic > 0.99)
  for (let i = 0; i < 60; i++) s.tick(0.1)
  assert.equal(s.magic, 0)
})
test('resolution waits for sustained headroom', () => {
  const a = new Adaptive()
  for (let k = 0; k < 50; k++) a.sample(0.041)
  const low = a.scale
  assert.ok(low < 1)
  for (let k = 0; k < 300; k++) a.sample(0.01)
  assert.equal(a.scale, low)
  for (let k = 0; k < 400; k++) a.sample(0.01)
  assert.ok(a.scale > low)
})
test('English and Chinese controls', () => {
  for (const k of keys) for (const lang of ['en', 'zh']) assert.ok(translate(lang, k).trim())
})

test('gift locks, pause, nested letter, cancellation and quiet replay', () => {
  const v = new Visit()
  v.begin('letter',false)
  v.tick(1.3)
  v.begin('secret',false)
  assert.equal(v.gift,'letter')
  v.paused=true
  v.tick(1)
  assert.equal(v.time,1.3)
  v.paused=false
  v.tick(openingTime)
  assert.equal(v.time,openingTime)
  v.read(false)
  v.tick(7)
  assert.equal(v.letter,letterTime)
  v.exit(false)
  v.tick(1)
  assert.equal(v.greeting,false)
  assert.ok(v.ready)
  v.replay(false)
  v.tick(.4)
  v.exit(false)
  v.tick(.5)
  assert.ok(!v.active)
  v.begin('crystal',true)
  assert.equal(v.reveal,1)
  v.exit(true)
  v.read(true)
  assert.ok(v.ready && v.greeting)
  v.exit(true)
  assert.ok(!v.active)
})

test('satin clears the rim before lift and replays on a single timeline', () => {
  const visit=new Visit()
  visit.begin('stardust',false)
  const phases=new Set()
  for(let frame=0;frame<=510;frame++){
    visit.tick(1/60)
    phases.add(visit.phase)
    if(visit.cloth<1)assert.equal(visit.lift,0)
    if(visit.lift<.98)assert.equal(visit.reveal,0)
  }
  assert.deepEqual([...phases],['focusing','material','knot','sliding','falling','settling','lid','content','interacting'])
  visit.replay(false)
  assert.deepEqual([visit.cloth,visit.lift,visit.reveal],[0,0,0])
  visit.tick(4)
  visit.exit(false)
  visit.tick(.26)
  assert.equal(visit.lift,0)
  visit.tick(2)
  assert.equal(visit.phase,'idle')
})
