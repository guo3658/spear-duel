import assert from 'node:assert/strict'
import { maps, heroes, version, ground, arena } from '../src/catalog'
import { create, idle, tick, release, robot, Match, Shot, next, floorTime, CHARGE } from '../src/game'
import { hasFinalShot } from '../src/replay'
import { Room } from '../src/room'
const ids = ['qinghe', 'kane'],
  m = maps[0],
  duel = () => create(m.id, ids)
const empty = () => [idle(), idle()]
function start(s: Match) {
  while (s.phase === 'count') tick(s, empty())
}
function testInput() {
  const a = duel()
  start(a)
  const c = idle()
  c.down = true
  for (let j = 0; j < 16; j++) tick(a, [c, idle()])
  c.jump = true
  tick(a, [c, idle()])
  assert(a.p[0].air && a.p[0].charge === 17)
  c.down = false
  c.jump = false
  for (let k = 0; k < 5; k++) tick(a, [c, idle()])
  assert.equal(a.shots.length, 1)
  const b = duel()
  start(b)
  c.down = true
  tick(b, [c, idle()])
  c.roll = true
  tick(b, [c, idle()])
  c.roll = false
  for (let j = 0; j < 40; j++) tick(b, [c, idle()])
  tick(b, empty())
  assert.equal(b.shots.length, 0)
  assert(isFinite(floorTime(m, -5, 1, 5, 1)))
  assert(!isFinite(floorTime(m, -5, 2, 5, 2)))
  const trials = [0, 21].map((angle) => {
    const s = duel()
    start(s)
    for (let j = 0; j < 38; j++) tick(s, [{ ...idle(), down: true, angle }, idle()])
    tick(s, [{ ...idle(), angle }, idle()])
    for (let j = 0; j < 60; j++) tick(s, empty())
    return s.scars[0]?.x ?? s.shots[0]?.x ?? Number.NaN
  })
  assert(trials[0] < 0 && trials[1] > 1)
  console.log('石桥平投 / 高抛', trials)
}
function plant(s: Match, i: number, distance: number) {
  const p = s.p[1 - i],
    d = -p.d
  s.shots.push({
    i,
    id: i + 500,
    x: p.x + p.d * 0.045 - d * distance,
    y: p.y + 1.8,
    vx: d * 18,
    vy: 0,
    t: s.t,
    near: false,
  })
}
function strike(s: Match, w: number) {
  start(s)
  for (const p of s.p) p.hp = Math.min(p.hp, 28)
  for (let i = 0; i < 2; i++) plant(s, i, w === -1 || w === i ? 0.4 : 2.2)
  tick(s, empty())
  assert.equal(s.winner, w)
  assert.equal(s.phase, 'replay')
}
testInput()
for (const w of [0, 1, -1])
  for (const flip of [false, true]) {
    const s = duel()
    if (flip) {
      strike(s, 1)
      next(s)
    }
    strike(s, w)
    console.log('先后手', s.round, w, s.score, s.last?.u)
  }
for (const scores of [
  [0, 0, 0],
  [0, 1, 0, 0],
  [0, 1, 1, 0, 0],
]) {
  const s = duel()
  const distinct = new Set<string>()
  for (const n of scores) {
    distinct.add(s.map)
    strike(s, n)
    assert(!hasFinalShot(s))
    next(s)
  }
  assert(hasFinalShot(s))
  const frozen = JSON.stringify(s)
  const { u, t, t0 } = replayClock(s, [])
  assert.equal(reaction(u), 1)
  assert.equal(replayFrame(s, [], u, t, t0).p[1].hp, 0)
  assert.equal(JSON.stringify(s), frozen)
  assert.equal(distinct.size, scores.length)
  assert.equal(s.phase, 'over')
  assert.deepEqual(s.score, [3, scores.length - 3])
}
for (const map of maps)
  for (const h of heroes) {
    const s = create(map.id, [h.id, h.id])
    start(s)
    for (const p of s.p) assert.equal(p.y, ground(map, p.x))
  }
console.log('角色 × 地图', heroes.length * maps.length)
function setup() {
  const r = new Room('TEST', m.id, 0)
  assert.equal(r.join('a', 1), 0)
  assert.equal(r.join('b', 2), 1)
  assert.equal(r.join('c', 3), -1)
  assert(!r.ready(0, ids[0], 'obsolete'))
  assert(r.ready(0, ids[0], version))
  assert(r.ready(1, ids[0], version))
  assert(!r.ready(0, ids[1], version))
  const s = r.state!
  for (const n of [0, 1, 0, 1]) {
    strike(s, n)
    assert(!hasFinalShot(s))
    next(s)
  }
  assert.deepEqual(s.score, [2, 2])
  const current = s.map
  for (let j = 0; j < 2; j++) {
    strike(s, -1)
    const previous = s.scars.length
    next(s)
    assert(previous >= 2 && s.scars.length === previous)
    assert(s.sd === j + 1 && s.round === 5 && s.map === current)
    assert.deepEqual(
      s.p.map((p) => p.hp),
      [25, 25]
    )
  }
  start(s)
  return r
}
for (const scenario of ['resume', 'timeout', 'twice']) {
  const r = setup(),
    s = r.state!
  plant(s, 0, 0.4)
  r.control(0, 11, s.round, s.sd, { ...idle(), down: true })
  r.control(0, 10, s.round, s.sd, idle())
  assert(r.slots[0].input.down)
  const frozen = JSON.stringify(s)
  r.disconnect(1, 1200)
  r.step(9188)
  assert.equal(frozen, JSON.stringify(s))
  if (scenario === 'timeout') {
    r.step(11200)
    assert(s.forfeit && s.winner === 0 && !hasFinalShot(s))
    assert.deepEqual(s.score, [2, 2])
  } else {
    r.join('b', 9200)
    assert.equal(r.resume, 120)
    for (let j = 0; j < 120; j++) r.step(9201 + 17 * j)
    assert.equal(frozen, JSON.stringify(s))
    if (scenario === 'twice') {
      r.disconnect(1, 11300)
      assert(s.forfeit && s.winner === 0 && !hasFinalShot(s))
    } else {
      r.step(11300)
      assert.deepEqual(s.score, [3, 2])
      r.disconnect(0, 11320)
      for (let j = 0; j <= REPLAY; j++) r.step(11321 + j * 17)
      assert.equal(s.phase, 'over')
      assert.equal(s.winner, 0)
      assert(!s.forfeit)
    }
  }
  console.log('决胜局重复同时击杀', scenario, s.score, '弃权', s.forfeit)
}
for (const lag of [0, 0.0001, 0.003, 0.1]) {
  const s = duel()
  start(s)
  for (const p of s.p) p.hp = 28
  plant(s, 0, 0.33)
  plant(s, 1, 0.33 + 18 * lag)
  tick(s, empty())
  assert.equal(s.winner, lag === 0 ? -1 : 0)
}
for (const [at, part, life] of [
  [1.8, 'head', 72],
  [1.42, 'body', 83],
  [1.14, 'arm', 90],
  [0.42, 'leg', 90],
] as const) {
  const s = duel()
  start(s)
  plant(s, 0, 0.94)
  s.shots[0].y = at
  for (let i = 0; i < 7; i++) tick(s, empty())
  const e = s.events.find((e) => e.k !== 'near')
  console.log(at, e?.k, s.p[1].hp)
  assert.equal(e?.k, part)
  assert.equal(s.p[1].hp, life)
}
const trialH = { ...heroes[0], id: 'trial' },
  trialM = { ...maps[0], id: 'exercise' }
heroes.push(trialH)
maps.push(trialM)
const r = new Room('EXPAND', trialM.id, 0)
r.join('u', 1)
r.join('v', 2)
r.ready(0, trialH.id, version)
r.ready(1, 'lan', version)
const game = r.state!
assert(game.map === trialM.id && game.p[0].id === trialH.id)
strike(game, 0)
assert.equal(game.last?.k, 'head')
next(game)
assert.equal(game.map, maps[0].id)
assert.equal(game.p[0].id, 'trial')
maps.pop()
heroes.pop()
console.log('扩展注册并移除', heroes.length, maps.length)
let seed = 32112
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const trials = maps.map((map) => {
  const s = create(map.id, ids),
    bot = robot(rng)
  start(s)
  const t0 = s.t
  for (let j = 0; j < 60 * 125 && s.phase === 'fight'; j++) tick(s, [idle(), bot(s)])
  return [map.id, s.phase, Math.round(s.t / 60), +((s.t - t0) / 60).toFixed(2)]
})
console.log('对静止目标的人机回合耗时（含倒计时取整秒、纯战斗秒）', trials)
assert(trials.every((t) => t[1] === 'replay'))

import { contact, launch, replayClock, replayFrame, reaction } from '../src/replay'
import { Frame, snapshot, pose, REPLAY } from '../src/game'
// Replay the real lethal throw from either direction. The tape and score must never change.
for (const striker of [0, 1]) {
  const s = duel(),
    frames: Frame[] = []
  start(s)
  for (const hp of [72, 54, 41, 28, 15, 2]) {
    for (let i = 0; i < 115; i++) {
      const cmd = empty()
      cmd[striker] = { ...idle(), angle: 11, down: i < 58 }
      tick(s, cmd)
    }
    assert.equal(s.p[1 - striker].hp, hp)
  }
  for (let i = 0; i < 125 && s.phase === 'fight'; i++) {
    const cmd = empty()
    cmd[striker] = { ...idle(), angle: 11, down: i < 58 }
    tick(s, cmd)
    frames.push(snapshot(s))
  }
  assert.equal(s.phase, 'replay')
  const hit = s.last!,
    fired = s.events.find((e) => e.id === hit.shot)!
  assert.equal(striker, hit.i)
  assert.equal(hit.k, 'head')
  const old = JSON.stringify({ s, frames })
  let last = 0,
    flight = 0
  for (let step = 0; step <= REPLAY * 2; step++) {
    const snapshot = { ...s, wait: REPLAY - step / 2 }
    const { t, u, t0 } = replayClock(snapshot, frames)
    assert(t >= last && t <= s.t)
    last = t
    const f = replayFrame(s, frames, u, t, t0)
    const shot = f.shots.find((b) => b.id === hit.shot)
    assert.equal(!!shot, u >= launch)
    if (shot) {
      const dx = (shot.x - fired.x) * s.p[striker].d
      assert(dx >= flight - 0.00001)
      flight = dx
      if (u >= contact) {
        assert(Math.abs(shot.x - hit.x) < 0.00001)
        assert(Math.abs(shot.y - hit.y) < 0.00001)
      }
    }
    if (u < contact) assert.equal(reaction(u), 0)
  }
  const airborne = structuredClone(s)
  const p = airborne.p[striker]
  p.air = true
  p.y += 1
  const landing = replayFrame(airborne, [], 1, s.t, fired.t).p[striker]
  assert.equal(landing.air, false)
  assert.equal(landing.y, ground(arena(s.map), p.x))
  assert(p.air && p.y > landing.y)
  const hand = replayFrame(s, frames, launch - 0.00001, fired.t - 0.00001, fired.t).p[striker]
  const pt = pose(hand).arms[0][2],
    angle = (hand.angle * Math.PI) / 180
  const shaft = replayFrame(s, frames, launch, fired.t, fired.t).shots.find((b) => b.id === hit.shot)!
  assert(Math.abs(hand.x + hand.d * (pt[0] + 0.92 * Math.cos(angle)) - shaft.x) < 0.0001)
  assert(Math.abs(hand.y + pt[1] + 0.92 * Math.sin(angle) - shaft.y) < 0.003)
  assert.equal(JSON.stringify({ s, frames }), old)
  console.log('慢放校验', striker, REPLAY * 2 + 1, '次采样，手掌与矛杆衔接、单调飞行、落点、录像和比分不变')
}

import { obstacle } from '../src/obstacle'
for (const map of maps) {
  const s = create(map.id, ids)
  start(s)
  const base = ground(map, 0),
    obj = obstacle(map, 0)
  let num = 0
  const fire = (x: number, y: number, vx: number, vy: number) => {
    s.shots.push({ i: 0, id: 1000 + num++, x, y, vx, vy, t: s.t, near: false })
  }
  fire(-obj.width / 2 - 0.04, base + obj.height * 0.93, 14, 0)
  fire(-obj.width / 2 - 0.1, base + obj.height * 0.93, 14, 0)
  tick(s, empty())
  assert.equal(s.dents, 1)
  assert.equal(s.shots.length, 1)
  assert.equal(s.scars[0].k, 'prop')
  s.shots = []
  fire(0, base + obj.height * 0.48, 0, -18)
  tick(s, empty())
  assert.equal(s.dents, 2)
  fire(0, base + 0.11, 0, -18)
  tick(s, empty())
  assert.equal(s.scars[2].k, 'earth')
  for (let j = 0; j < 55; j++) {
    fire(-3.8, ground(map, -3.8) + 0.05, 0, -14)
    tick(s, empty())
  }
  for (let j = 0; j < 320; j++) tick(s, empty())
  assert.equal(s.scars.length, 58)
  assert.equal(s.events.length, 40)
  assert.equal(s.scars[0].k, 'prop')
  strike(s, 0)
  assert.equal(s.scars.length, 59)
  next(s)
  assert.equal(s.scars.length, 0)
  assert.equal(s.dents, 0)
}
console.log(
  '5 maps: partial cover, simultaneous shots, destruction, 58 persistent contacts, replay and reset'
)
