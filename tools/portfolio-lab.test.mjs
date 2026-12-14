import { test } from 'node:test'
import assert from 'node:assert/strict'
import { landscape, synthesize, wav, sampleRate, initialPattern, Kitchen } from '../assets/portfolio/instruments.js'

test('landscape keeps a reproducible seed across edits', () => {
  const svg=landscape(2417,148,61,68)
  assert.equal(landscape(2417,148,61,68),svg)
  assert.notEqual(landscape(2418,148,61,68),svg)
  assert.equal(svg.match(/<polyline /g).length,68)
  assert.match(svg,/translate\(680 206\)/)
  assert.doesNotMatch(svg,/NaN|Infinity|<script/)
})

test('Sonar exports one bar as 16-bit mono PCM with the right length', () => {
  for (const bpm of [56,92,156]) {
    const samples=synthesize(initialPattern,bpm)
    assert.equal(samples.length,Math.round(sampleRate*240/bpm))
    assert.ok(samples.every(x=>Number.isFinite(x) && Math.abs(x)<=1))
    assert.ok(samples.some(x=>Math.abs(x)>.1))
    const file=Buffer.from(wav(samples))
    assert.equal(file.toString('ascii',0,4),'RIFF')
    assert.equal(file.toString('ascii',8,12),'WAVE')
    assert.equal(file.readUInt32LE(4),file.length-8)
    assert.equal(file.readUInt32LE(24),sampleRate)
    assert.equal(file.readUInt32LE(40),samples.length*2)
    assert.equal(file.length,44+2*samples.length)
  }
  assert.ok(synthesize([0,0,0,0,0],120).every(x=>x===0))
  assert.ok(synthesize([1<<15,0,0,0,0],120)[0]!==0,'Final note wraps into the next bar')
})

test('lost replies trigger duplicate tickets only without idempotency', () => {
  for (const protect of [true,false]) {
    const kitchen=new Kitchen()
    kitchen.send('042',protect,true)
    assert.equal(kitchen.acknowledged,false)
    for (let i=0;i<5;i++) {
      const result=kitchen.send('042',protect,false)
      assert.equal(result.duplicate,protect)
      assert.equal(result.ticket,protect?1:i+2)
    }
    assert.equal(kitchen.acknowledged,true)
    assert.equal(kitchen.send('043',protect,false).duplicate,false)
    assert.equal(kitchen.tickets,protect?2:7)
  }
})
