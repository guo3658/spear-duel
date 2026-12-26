import { example, record } from '../editor/lab'
import assert from 'node:assert/strict'
import { standard, verify, inBook } from '../src/content'
import { special, response } from '../src/techniques'
import { sampleCamera, weapons, moves, Weapon, equipment } from '../src/arsenal'
import { create, idle, tick, Input, Match, pose, snapshot } from '../src/game'
import { arena, heroes, ground } from '../src/catalog'
import { rehearse } from '../src/rehearsal'
import { interpolate } from '../src/replay'
import { readProgress, levels, settle } from '../src/campaign'
import { Room } from '../src/room'
import { version } from '../src/catalog'

function fresh(w: Weapon = 'saber', id = 'qinghe', map = 'track') {
  const s = create(
    map,
    [id, 'lorn'],
    [
      [w, 'bow'],
      ['saber', 'knife'],
    ]
  )
  s.phase = 'fight'
  s.dents = 2
  for (const [i, p] of s.p.entries()) {
    p.x = i ? 0.62 : -0.62
    p.y = ground(arena(map), p.x)
  }
  return s
}
function step(s: Match, a: Partial<Input> = {}, b: Partial<Input> = {}, n = 1) {
  for (let i = 0; i < n; i++)
    tick(s, [
      { ...idle(), ...a },
      { ...idle(), ...b },
    ])
}
verify(standard)
const demo = example(standard)
inBook(demo, () => {
  const run = (id: string) => record(equipment[id], 'pupil', 'lorn', 1.8, false, 1, '蓄力')[48]
  assert.equal(run('training').p[1].hp, 78)
  assert.equal(run('saber').p[1].hp, 74)
  assert.equal(record(equipment.training, 'pupil', 'lorn', 1.28, true, 1, '轻击')[48].p[1].hp, 100)
})
console.log('工坊训练样例，双人实战时间线 22 / 26，格挡通过')
const keys = [
  { at: 30, yaw: 0.5, scale: 1.5 },
  { at: 90, yaw: -0.5, scale: 0.75 },
]
assert.equal(sampleCamera(keys, 60)?.yaw, 0)
assert.equal(sampleCamera(keys, 150)?.scale, 1)
assert.equal(sampleCamera(keys, 90)?.scale, 0.75)
const invalidKeys = structuredClone(standard)
invalidKeys.arms[0].keys = keys.slice().reverse()
assert.throws(() => verify(invalidKeys))
let previews = 0,
  samples = 0
const names = new Set<string>()
for (const h of heroes)
  for (const w of weapons) {
    const f = special(h.id, w)
    names.add(f.name)
    const s = fresh(w, h.id)
    step(s, { skill: true, angle: 0 })
    for (let j = 0; j < 64; j++) {
      const a = snapshot(s)
      step(s)
      for (const time of [0, 0.25, 0.5, 0.75]) {
        const p = interpolate(a, s, time).p[0],
          joints = pose(p, arena(s.map))
        assert(joints.arms.flat(2).every(Number.isFinite))
        assert(Math.min(...joints.lifts) < 0.00001)
        samples++
      }
    }
    assert.equal(s.attacks[0], 1, h.id + '/' + w)
    assert(s.events.some((e) => e.tech === f.name && e.k === (f.projectile ? 'throw' : 'swing')))
    assert(s.hits[0] <= 1)
    for (const d of [-1, 1])
      for (const u of [false, true])
        for (let t = 0; t <= 140; t += 2) {
          const p = { ...fresh(w, h.id).p[0], d }
          rehearse(p, t, u)
          assert(pose(p).arms.flat(2).every(Number.isFinite))
          previews++
        }
  }
assert.equal(names.size, 40)
console.log({ unique: names.size, samples, previews })
for (const cancel of ['none', 'swap', 'roll', 'cancel', 'heavy']) {
  const s = fresh(),
    p = s.p[0]
  p.braceTicks = 15
  p.counter = 24
  p.blockPose = 1
  p.guard = true
  step(s, { skill: cancel !== 'heavy', down: cancel === 'heavy' })
  assert.equal(p.action, 0)
  for (let i = 0; i < 13; i++) {
    step(s, { [cancel]: i === 0, down: cancel === 'heavy' })
    assert.equal(p.charge, 0)
  }
  step(s, { down: cancel === 'heavy' })
  if (cancel === 'none') {
    assert.equal(p.tech, '撤步回斩')
    assert(p.action)
  } else if (cancel === 'heavy') {
    assert.equal(p.charge, 1)
    step(s, { down: true }, {}, 22)
    step(s)
    assert.equal(p.strike, 'cleave')
  } else assert.equal(s.attacks[0], 0)
}
for (const when of [14, 15, 16])
  for (const hold of [0, 22, 23]) {
    const s = fresh(),
      p = s.p[0]
    p.braceTicks = 15
    p.counter = 24
    p.blockPose = 1
    p.guard = true
    const trace = []
    for (let t = 1; t <= 41; t++) {
      const c = hold
        ? { down: t >= when && t < Math.max(15, when) + hold }
        : { skill: t === when, tap: t === when }
      step(s, c)
      if ([14, 15, 16, 37, 38, 39].includes(t)) trace.push([t, p.queued, p.braceTicks, p.charge, p.action])
      if (t < 15) assert.equal(p.charge + p.action, 0)
    }
    assert.equal(s.attacks[0], 1)
    const hit = s.events.find((e) => e.k === 'swing')!
    if (hold) assert.equal(hit.move, hold === 22 ? 'slash' : 'cleave')
    else assert.equal(hit.tech, '撤步回斩')
    console.log({ when, hold, trace })
  }
for (const mode of ['brace', 'buffer', 'charge', 'contact', 'movie']) {
  const room = new Room('test', 'track', 100)
  room.join('a', 100)
  room.join('b', 100)
  for (const i of [0, 1]) room.ready(i, 'qinghe', version, ['saber', 'bow'])
  const s = (room.state = fresh()),
    p = s.p[0]
  if (mode === 'brace' || mode === 'buffer') {
    p.braceTicks = 15
    p.counter = 24
    step(s, { skill: mode === 'buffer' })
    assert.equal(p.queued, mode === 'buffer' ? 2 : 0)
  } else if (mode === 'charge') step(s, { down: true }, {}, 2)
  else {
    if (mode === 'movie') s.p[1].hp = 1
    step(s, { tap: true })
    while (s.t < 30 && !s.hits[0]) step(s)
    assert.equal(s.hits[0], 1)
    if (mode === 'movie') assert.equal(s.phase, 'replay')
  }
  room.disconnect(0, 300)
  assert.equal(p.queued, 0)
  const frozen = structuredClone(s)
  room.step(9200)
  assert.deepEqual(frozen, s)
  assert.equal(room.join('a', 9500), 0)
  for (let n = 0; n < 139; n++) room.step(9500 + n * 16)
  assert.equal(s.attacks[0], mode === 'movie' || mode === 'contact' ? 1 : 0)
  console.log('房间内重连', mode, s.phase, s.attacks, s.hits)
}
const seq = fresh()
step(seq, { tap: true })
step(seq, {}, {}, 30)
step(seq, { tap: true })
step(seq, {}, {}, 7)
assert.equal(seq.p[0].variant, 1)
assert.equal(seq.attacks[0], 2)
const action = { ...seq.p[0], action: 1, age: 3 }
assert(response(action, moves.slash, 'arm', 26, 0.72).stop)
assert(!response({ ...action, age: 11 }, moves.slash, 'body', 1, 0.72).stop)
let residual = 0
for (const momentum of [0, 0.4, 0.7, 1]) {
  const s = fresh()
  step(s, { tap: true })
  s.p[0].momentum = momentum
  step(s, {}, {}, 25)
  const damage = 100 - s.p[1].hp
  assert(damage >= residual)
  if (momentum === 0) assert.equal(damage, 0)
  if (momentum > 0 && momentum < 1) assert(damage > 0 && damage < 25)
  residual = damage
  console.log({ momentum, damage })
}
function heavy(w: Weapon, expected: number) {
  const s = fresh(w)
  for (const [j, p] of s.p.entries()) {
    p.x = j ? 4.9 : 3.1
    p.y = ground(arena(s.map), p.x)
  }
  step(s, { down: true }, {}, 23)
  step(s, {}, {}, 29)
  const e = s.events.at(-1)!
  console.log({ gear: w, hit: e })
  assert.equal(e.k, 'body')
  assert.equal(e.loss, expected)
}
heavy('saber', 26)
const b = structuredClone(standard)
b.arms.push({ ...b.arms[3], id: 'practice' as Weapon, name: '训练刀', body: 22 })
const m = structuredClone(b.maps[1])
m.id = 'custom'
m.covers = [
  { id: 'west', x: -2, width: 0.4, height: 0.7 },
  { id: 'east', x: 2, width: 0.4, height: 0.7 },
]
b.maps.push(m)
b.levels.push({ ...b.levels[0], id: 'practice', map: m.id, requires: 'duel-1', boss: true })
const alternate = structuredClone(b.heroes[0])
alternate.id = 'newhero'
alternate.baseId = 'qinghe'
b.heroes.push(alternate)
for (const w of weapons) b.skills['newhero/' + w] = special('qinghe', w)
verify(b)
inBook(b, () => {
  const p = readProgress(JSON.stringify({ v: 1, done: ['duel-1'] }))
  const n = settle(p, levels.at(-1)!, 0, true, 1, 1)
  assert(readProgress(JSON.stringify(n)).done.includes('practice'))
  const s = fresh('saber', 'newhero', m.id)
  s.dents = 0
  for (const [i, x] of [-2, 2, -2, 2].entries()) {
    s.shots.push({ x: x - 0.3, y: ground(m, x) + 0.15, vx: 25, vy: 0, t: 0, id: 100 + i, near: false, i: 0 })
    step(s)
    assert.equal(s.scars.at(-1)?.coverId, x < 0 ? 'west' : 'east')
  }
  assert.equal(s.dents, 8)
  assert.deepEqual(
    s.fields?.map((f) => [f.cover, f.x]),
    [
      [0, -2],
      [1, 2],
    ]
  )
  s.p[0].x = 0
  s.p[1].x = 4
  step(s, { move: 1 })
  assert(Math.abs(s.p[0].x - (3.85 * 1.45) / 60) < 1e-6)
  assert.equal(equipment.practice.body, 22)
  heavy('practice' as Weapon, 22)
  const room = new Room('demo', m.id, 1000, 'custom')
  room.join('1', 1000)
  room.join('2', 1000)
  for (const i of [0, 1]) assert(room.ready(i, 'newhero', version, ['practice' as Weapon, 'bow']))
  assert.equal(room.state!.p[0].weapon, 'saber')
  assert.equal(room.state!.p[0].gear, 'practice')
})
heavy('saber', 26)
assert.equal(equipment.practice, undefined)
assert.equal(levels.length, 20)
for (const bad of ['repeat', 'ref', 'range', 'spawn', 'window']) {
  const x = structuredClone(b)
  if (bad === 'repeat') x.heroes.push(x.heroes[0])
  if (bad === 'ref') x.levels[0].opponent = 'missing'
  if (bad === 'range') x.arms[0].power = Infinity
  if (bad === 'spawn') x.maps[0].spawns = [0, 0]
  if (bad === 'window') x.moves.cleave.end = 2
  assert.throws(() => verify(x))
}
console.log('输入缓冲、取消、动态反应、双掩体、存档、配置隔离、错误校验通过')
