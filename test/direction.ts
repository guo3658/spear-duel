import assert from 'node:assert/strict'
import { record, studioFrame } from '../editor/lab'
import { equipment, moves, weapons } from '../src/arsenal'
import { standard, verify, install } from '../src/content'
import { neutral, route, sampleMotion, phase, lensAt, defaultFX } from '../src/choreography'
import { pose } from '../src/game'

const b = structuredClone(standard)
install(b)
for (const w of weapons) {
  const paths = new Set<string>()
  for (const h of b.heroes) {
    const tape = record(equipment[w], h.id, 'xing', 1, false, 1, '连招')
    const chain = tape[150].events.filter((v) => v.k === 'swing' && v.i === 0).map((v) => v.variant)
    const path = route(h.id, w, 1)
    assert.deepEqual(chain, [0, ...path], h.id + ' ' + w + ' ' + chain)
    paths.add(path.join())
  }
  assert.equal(paths.size, 10)
  console.log(w, paths.size, '条四段连招')
}
const tape = (kind: string, gap = 1.08) => record(equipment.saber, 'qinghe', 'lorn', gap, false, 1, kind)
const counter = tape('格挡反击')
const block = counter[150].events.find((e) => e.k === 'block')!
const hit = counter[150].events.find((e) => e.loss && e.i === 0)!
assert(block && hit)
const response = counter.find((f) => f.p[0].action)!
assert.equal(response.t - block.t, 15)
assert(response.p[0].inherited > 0.5)
assert(counter[block.t + 7].p[0].queued)
assert.equal(phase(response.p[0], moves.slash.end)?.[0], 'riposte')
const follow = tape('连招').find((f) => f.p[0].comboIndex === 1)!.p[0]
assert.equal(phase(follow, moves.slash.end)?.[0], 'form1')
const fall = tape('受击倒地')
assert(studioFrame(fall, 130).fall > 0.99)
const mid = studioFrame(fall, 70.25)
assert(mid.fall > 0 && mid.fall < 1)
assert.deepEqual(mid, studioFrame(fall, 70.25))
const before = tape('连招')[9].p[0]
const base = pose(before).arms[0][2]
const at = Math.round(phase(before, moves.slash.end)![1])
const k = { ...neutral(at), lift: 0.11, hand: -0.04 }
const form = b.skills['qinghe/saber']
form.motion = { slash: [k] }
form.combo = [3, 4, 5]
equipment.saber.lens = [{ at: 7, zoom: 1.25, pan: 0, lift: 0.1 }]
equipment.saber.impact = { ...defaultFX }
assert.equal(lensAt(equipment.saber.lens, 7)?.zoom, 1.25)
assert.equal(lensAt(equipment.saber.lens, 48), undefined)
assert.equal(sampleMotion([k], 0).hand, 0)
assert.equal(sampleMotion([k], 100).lift, 0)
assert(Math.abs(pose(before).arms[0][2][1] - base[1]) > 0.1)
assert.deepEqual(
  tape('连招')[150]
    .events.filter((e) => e.k === 'swing')
    .map((e) => e.variant),
  [0, 3, 4, 5]
)
assert.deepEqual(verify(JSON.parse(JSON.stringify(b))).skills['qinghe/saber'], form)
for (const fail of [
  (x: typeof b) => (x.skills['qinghe/saber'].motion!.slash![0].hand = 2),
  (x: typeof b) => (x.skills['qinghe/saber'].combo = [1, 2, 0]),
  (x: typeof b) => (x.arms[3].lens = [{ at: 48, zoom: 1, pan: 0, lift: 0 }]),
  (x: typeof b) => (x.arms[3].impact = { ...defaultFX, color: 'red' }),
]) {
  const v = structuredClone(b)
  fail(v)
  assert.throws(() => verify(v))
}
console.log({ block: block.t, counter: response.t, hit: hit.t, fall: mid.fall, at })
