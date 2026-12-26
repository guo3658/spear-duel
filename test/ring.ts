import assert from 'node:assert/strict'
import {
  createRing,
  COUNT,
  idle,
  next,
  predict,
  robot,
  snapshot,
  tick,
  create,
  REPLAY,
  type Match,
} from '../src/game'
import { defendRing, inside, limit, siteAt, target, interval, radius } from '../src/ring'
import { closingFrame, clock, meter, result, ringHint } from '../src/ringUI'
import { arena, ground, heroes } from '../src/catalog'
import { weapons, type Weapon } from '../src/arsenal'
import { hasFinalShot } from '../src/replay'
const ids = ['qinghe', 'chuan']
const fresh = (id = ids[0], weapon: Weapon = 'spear') =>
  createRing(
    [id, ids[1]],
    [
      [weapon, 'saber'],
      ['saber', 'spear'],
    ]
  )
function step(s: Match, n = 1) {
  for (let i = 0; i < n; i++) tick(s, [idle(), idle()])
}
function fight() {
  const s = fresh()
  step(s, COUNT)
  return s
}
function place(s: Match, x: number, y: number) {
  for (const [i, p] of s.p.entries()) {
    p.x = i ? y : x
    p.y = ground(arena(s.map), p.x)
  }
}
assert.equal(limit, 1440)
assert.equal(target, 240)
assert.equal(interval, 360)
assert.equal(create('temple', ids).ring, undefined)
const x = siteAt(0).x
{
  const s = fight()
  assert.equal(s.phase, 'fight')
  assert.deepEqual(s.ring, { elapsed: 0, held: [0, 0] })
  assert.match(clock(s.ring!), /00:24/)
  assert.match(meter(target - 1, true), /3.9 秒/)
  place(s, x - radius, x + radius)
  assert(s.p.every((p) => inside(p, x)))
  for (const change of [{ air: true }, { roll: 1 }, { vault: 2 }, { x: x + radius + 0.001 }])
    assert(!inside({ ...s.p[0], ...change }, x))
  step(s, 20)
  assert.deepEqual(s.ring!.held, [0, 0])
  place(s, x, 3)
  step(s, 60)
  assert.deepEqual(s.ring!.held, [60, 0])
  assert.equal(s.p[0].spirit, 10)
  const before = structuredClone(s)
  predict(s, 0, { ...idle(), move: 1 }, 125)
  assert.deepEqual(s, before)
  place(s, x - 0.5, x + 0.5)
  step(s, 30)
  assert.deepEqual(s.ring!.held, [60, 0])
  tick(s, [{ ...idle(), jump: true }, idle()])
  assert.deepEqual(s.ring!.held, [60, 1])
}
for (const i of [0, 1]) {
  const s = fight()
  place(s, i ? -4 : x, i ? x : 3)
  step(s, target - 1)
  assert.equal(s.phase, 'fight')
  step(s)
  assert.equal(s.phase, 'over')
  assert.equal(s.ring!.reason, 'capture')
  assert.equal(s.winner, i)
  assert.equal(s.score[i], 1)
  assert(!hasFinalShot(s))
  const before = structuredClone(s)
  next(s)
  step(s, 100)
  assert.deepEqual(s, before)
  assert.deepEqual(fresh().ring, { elapsed: 0, held: [0, 0] })
}
{
  const s = fight()
  place(s, -9, 9.5)
  step(s, interval - 120)
  assert.match(ringHint(s, s.ring!), /2 秒后换阵 ← 左/)
  step(s, 119)
  place(s, x, 9.5)
  step(s)
  assert.deepEqual(s.ring!.held, [1, 0])
  step(s)
  assert.deepEqual(s.ring!.held, [1, 0])
  assert.equal(siteAt(s.ring!.elapsed).x, -6.4)
  place(s, -9, -6.4)
  step(s)
  assert.deepEqual(s.ring!.held, [1, 1])
  for (const n of [1, 361, 721, 1081]) {
    const site = siteAt(n)
    const m = arena(s.map)
    assert(Math.abs(ground(m, site.x - radius) - ground(m, site.x + radius)) < 1e-8)
  }
}
// Check all eight drawn edges, including the right plateau (8.55 - 7 > 1.55 in JS).
for (const start of [0, 360, 720, 1080]) {
  const center = siteAt(start + 1).x
  for (const side of [-1, 1]) {
    const s = fight()
    s.t += start
    s.ring!.elapsed = start
    const edge = center + side * radius
    const far = center < 0 ? 9 : -9
    place(s, edge + side * 0.001, far)
    step(s)
    assert.deepEqual(s.ring!.held, [0, 0])
    place(s, edge, far)
    step(s)
    assert.deepEqual(s.ring!.held, [1, 0], `boundary at ${edge}`)
    assert.match(ringHint(s, s.ring!), /我方独占/)
    tick(s, [{ ...idle(), jump: true }, idle()])
    assert.match(ringHint(s, s.ring!), /落地/)
    assert.deepEqual(s.ring!.held, [1, 0])
    place(s, far, edge - side * 0.001)
    step(s)
    assert.deepEqual(s.ring!.held, [1, 1])
  }
}
for (const [a, b, winner] of [
  [0, 0, -1],
  [1, 0, 0],
  [5, 6, 1],
  [239, 239, -1],
]) {
  const s = fight()
  place(s, -9, 9.5)
  s.ring!.held = [a, b]
  step(s, limit - 1)
  assert.equal(s.phase, 'fight')
  step(s)
  assert.equal(s.winner, winner)
  assert.equal(s.ring!.reason, 'timeout')
  assert.equal(s.phase, 'over')
  assert.equal(s.score.join(), winner === -1 ? '0,0' : winner ? '0,1' : '1,0')
  assert.equal(result(s.ring!, winner).title, winner === -1 ? '平分秋色' : winner ? '夺阵失利' : '夺阵成功')
}
for (const initial of [0, 239]) {
  const s = fight()
  s.ring!.elapsed = limit - 1
  s.ring!.held = [initial, initial]
  place(s, 7, 9.5)
  step(s)
  assert.equal(s.winner, 0)
  assert.equal(s.ring!.reason, initial ? 'capture' : 'timeout')
}
for (const double of [false, true]) {
  for (const a of [0, 1, 239]) {
    const s = fight()
    s.ring!.elapsed = limit - 1
    s.ring!.held = [a, 1]
    place(s, 7, 9.5)
    for (const [i, p] of s.p.entries()) {
      p.hp = 1
      if (!double && i === 0) continue
      const target = s.p[1 - i]
      s.shots.push({
        id: ++s.serial,
        i,
        x: target.x,
        y: target.y + 1.1,
        vx: p.d * 12,
        vy: 0,
        t: s.t,
        near: false,
        weapon: 'spear',
      })
    }
    step(s)
    assert.deepEqual(s.ring!.held, [a, 1])
    if (double) {
      assert.equal(s.ring!.reason, 'double')
      assert.equal(s.winner, a === 1 ? -1 : a > 1 ? 0 : 1)
      assert.equal(s.phase, 'over')
      assert(!hasFinalShot(s))
    } else {
      assert.equal(s.ring!.reason, 'knockout')
      assert.equal(s.phase, 'replay')
      assert.equal(s.winner, 1)
      const before = structuredClone(s.ring)
      if (a) step(s, REPLAY)
      else next(s)
      assert.equal(s.phase, 'over')
      assert.deepEqual(s.ring, before)
      assert(hasFinalShot(s))
    }
  }
}
{
  const s = fight()
  s.ring!.elapsed = 100
  const clear = snapshot(s)
  s.p[0].x = s.p[1].x
  s.t += 10
  const scene = closingFrame(s, [clear, s])
  assert.equal(scene.p[0].x, clear.p[0].x)
  assert.equal(scene.ring, s.ring)
  assert.equal(s.p[0].x, s.p[1].x)
  s.ring!.elapsed = 361
  assert.equal(closingFrame(s, [clear, s]), s)
}
console.log('夺阵计时、落地、争夺、换阵、末帧、双倒、击倒回放与重试通过')
let count = 0
for (const h of heroes)
  for (const w of weapons) {
    const s = fresh(h.id, w)
    const ai = defendRing(robot(() => 0.5, 8))
    for (let i = 0; i < limit + COUNT && s.phase !== 'over' && s.phase !== 'replay'; i++) {
      const before = structuredClone(s.ring)
      const c = ai(s)
      assert.deepEqual(s.ring, before)
      tick(s, [idle(), c])
    }
    assert.equal(s.winner, 1)
    assert.equal(s.ring!.reason, 'capture')
    count++
  }
console.log(count, '场无人操作，电脑均独占获胜')
for (const control of ['idle', 'stand', 'run', 'sweep', 'counter', 'guard', 'rush']) {
  let stats: Record<string, number> = {},
    won = 0,
    duration = 0,
    held = [0, 0],
    n = 30
  for (let i = 0; i < n; i++) {
    let seed = i + 45,
      rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
    const s = fight()
    const ai = defendRing(robot(rand, 8))
    while (s.phase === 'fight' && s.ring!.elapsed < limit) {
      const t = s.ring!.elapsed
      const c = idle(),
        x = siteAt(s.ring!.elapsed + 1).x,
        d = x - s.p[0].x,
        dist = Math.abs(s.p[1].x - s.p[0].x)
      if (control !== 'idle' && (control !== 'stand' || t < 29))
        c.move = Math.abs(d) > 0.22 ? Math.sign(d) : 0
      if (control === 'sweep' && dist < 2.1 && t % 20 === 0) c.art = 2
      if (control === 'counter' && dist < 2.1 && t % 20 === 0) c.art = t % 40 ? 2 : 4
      if (control === 'guard' && dist < 1.8) c.defend = true
      if (control === 'rush' && dist < 2.25 && t % 16 === 0) c.art = 3
      tick(s, [c, ai(s)])
    }
    assert(s.phase === 'replay' || s.phase === 'over')
    const k = s.ring!.reason!
    stats[k] = (stats[k] || 0) + 1
    won += Number(s.winner === 0)
    duration += s.ring!.elapsed
    held[0] += s.ring!.held[0]
    held[1] += s.ring!.held[1]
  }
  if (control === 'sweep') assert(won > 0 && stats.capture > 0)
  if (control === 'idle') assert.equal(won, 0)
  console.log(
    control,
    stats,
    won,
    (duration / n / 60).toFixed(1),
    held.map((h) => (h / n / 60).toFixed(2))
  )
}
