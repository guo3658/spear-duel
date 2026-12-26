import assert from 'node:assert/strict'
import { create, createRing, idle, tick, next, predict, snapshot, type Match } from '../src/game'
import { report, shield } from '../src/roundReport'
import { chainLimit, protectionFrames, difficulties } from '../src/tempo'
import { Room } from '../src/room'
import { version } from '../src/catalog'
import { earn } from '../src/spirit'
const ids = ['qinghe', 'chuan']
function fresh(ring = false) {
  const s = ring
    ? createRing(ids, [
        ['spear', 'bow'],
        ['spear', 'saber'],
      ])
    : create('bridge', ids)
  s.phase = 'fight'
  return s
}
function step(s: Match, n = 1) {
  for (let j = 0; j < n; j++) tick(s, [idle(), idle()])
}
// Reuse the same swept head contact on either spawn side, with no AI.
function fire(s: Match, i = 0, series?: number) {
  const p = s.p[1 - i]
  s.shots.push({
    id: ++s.serial,
    i,
    x: p.x + p.d * 0.445,
    y: p.y + 1.8,
    vx: -p.d * 18,
    vy: 0,
    t: s.t,
    near: false,
    series,
    weapon: 'spear',
  })
}
assert.deepEqual(
  difficulties.map((d) => d.level),
  [4, 8, 16]
)
for (const i of [0, 1]) {
  const s = fresh()
  const p = s.p[1 - i]
  for (const life of [72, 54, 41]) {
    fire(s, i)
    step(s)
    assert.equal(p.hp, life)
  }
  assert.equal(s.stats[1 - i].saved, 25)
  assert.equal(s.stats[i].damage, 59)
  assert.match(shield(p, false), /55%.*2.5s/)
  const before = structuredClone(s)
  predict(s, 1 - i, { ...idle(), swap: true }, 150)
  assert.deepEqual(s, before)
  tick(s, [
    { ...idle(), swap: true },
    { ...idle(), swap: true },
  ])
  assert.equal(p.pressure, 2)
  assert.equal(snapshot(s).p[1 - i].pressureTime, 150)
  step(s, 150)
  assert.equal(p.pressure, 0)
  assert.equal(shield(p, false), '')
  fire(s, i)
  step(s)
  assert.equal(p.hp, 13)
  fire(s, 1 - i)
  step(s)
  assert.equal(p.pressure, 0)
  assert.equal(s.p[i].pressure, 1)
  assert.match(report(s, i), /累计伤害<\/th><td>87<\/td><td>28/)
  assert.match(report(s, 1 - i), /累计伤害<\/th><td>28<\/td><td>87/)
  step(s, 22)
  fire(s, i)
  step(s)
  assert.equal(s.phase, 'replay')
  assert.equal(s.stats[i].damage, 100)
  const totals = structuredClone(s.stats),
    duration = s.fightTicks
  step(s, 2)
  next(s)
  assert.deepEqual(s.stats, totals)
  assert.equal(s.fightTicks, duration)
  assert(s.p.every((p) => p.pressure === 0 && !p.pressureTime))
  assert.equal(fresh().stats[0].damage, 0)
}
for (const ring of [false, true]) {
  for (const extra of [0, 1]) {
    const s = fresh(ring)
    fire(s)
    step(s)
    step(s, protectionFrames(ring) - 1 + extra)
    fire(s)
    step(s)
    assert.equal(s.p[1].hp, ring ? (extra ? 86 : 88) : extra ? 44 : 54)
  }
}
{
  const s = fresh()
  fire(s, 0, 93)
  step(s)
  fire(s, 0, 93)
  step(s)
  assert.equal(s.stats[0].peak, chainLimit)
  assert.equal(s.p[1].hp, 58)
  assert.equal(s.p[1].escape, 24)
  assert(s.events.at(-1)?.release)
  fire(s, 0, 93)
  step(s)
  assert.equal(s.p[1].hp, 58)
}
{
  const s = fresh()
  for (let i = 0; i < 2; i++) {
    fire(s, 0)
    fire(s, 1)
    step(s)
    assert.equal(s.p[0].hp, s.p[1].hp)
  }
  assert.equal(s.p[0].hp, 54)
}
{
  const s = fresh()
  s.p[1].pressure = 2
  s.p[1].pressureTime = 140
  fire(s)
  tick(s, [idle(), { ...idle(), defend: true }])
  assert.equal(s.stats[1].parries, 1)
  assert.equal(s.p[1].pressure, 0)
  assert.equal(s.p[1].hp, 100)
  s.p[1].id = 'duo'
  const p = s.p[1]
  p.spirit = 0
  earn(p, { i: 1, id: 8, x: 0, y: 0, t: 2, k: 'head', impact: 28, loss: 7 })
  assert.equal(p.spirit, 40)
}
{
  const room = new Room('duel', 'bridge', 0)
  for (const [i, id] of ids.entries()) {
    room.join(id, 0)
    assert(room.ready(i, id, version))
  }
  const s = room.state!
  s.phase = 'fight'
  fire(s)
  room.step(10)
  room.disconnect(0, 20)
  const packet = JSON.stringify(room.packet(20).s)
  room.step(5010)
  room.join(ids[0], 5020)
  for (let i = 0; i < 120; i++) room.step(5020 + i * 16)
  assert.equal(JSON.stringify(room.packet(7000).s), packet)
  fire(s)
  room.step(7040)
  assert.equal(s.p[1].hp, 54)
  assert.equal(s.stats[1].saved, 10)
}
console.log('护体边界、连招上限、受击交换、战意、反击、战报视角、预测、回放、重开与重连通过')
