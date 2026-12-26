import { create, idle, robot, tick, G } from '../src/game'
import { maps, heroes } from '../src/catalog'
import { halfWidth, type Weapon } from '../src/arsenal'
import { tactics, strategy, tacticalKit, type Tactic } from '../src/tactics'
import assert from 'node:assert/strict'

function bout(id: string, dir = 1, weapon: Weapon = 'spear') {
  const s = create('track', ['qinghe', id], [[weapon, 'saber'], [...strategy(id).kit]], 1, true)
  s.phase = 'fight'
  s.dents = 2
  for (const [i, p] of s.p.entries()) {
    p.d = i ? -dir : dir
    p.x = -2.15 * p.d
    p.y = 0
  }
  return s
}
function practice(id: string, dir: number, defend = false, level = 12, seed = 0.5) {
  const s = bout(id, dir)
  const seen: Tactic[] = []
  const ai = robot(
    () => seed,
    level,
    false,
    (name) => seen.push(name)
  )
  const positions: number[] = []
  for (let n = 0; n < 115 && s.phase === 'fight'; n++) {
    const player = { ...idle(), defend }
    const before = JSON.stringify(s)
    const cmd = ai(s)
    assert.equal(JSON.stringify(s), before, 'AI must only return inputs')
    assert(!cmd.art || (cmd.art >= 1 && cmd.art <= 6))
    tick(s, [player, cmd])
    positions.push(dir * s.p[1].x)
  }
  return { s, seen, positions }
}
assert.equal(new Set(heroes.map((h) => strategy(h.id))).size, 4)
for (const dir of [-1, 1]) {
  const bait = practice('chuan', dir)
  assert.deepEqual(bait.seen.slice(0, 2), ['佯退', '回身抢攻'])
  assert(bait.positions.some((x, n) => x - bait.positions[n - 12] > 0.7))
  assert(bait.s.hits[1] > 0)
  // A single slash advances the old throwing cycle to its retreat step.
  // After separation, a sword user must close again instead of pacing at 4 m.
  const stalled = bout('chuan', dir)
  const swordsman = robot(() => 0.99, 12)
  for (let n = 0; n < 150 && !stalled.hits[1]; n++) tick(stalled, [idle(), swordsman(stalled)])
  assert.equal(stalled.attacks[1], 1)
  assert.equal(stalled.hits[1], 1)
  stalled.p[0].x = -dir * 2.95
  stalled.p[0].push = 0
  stalled.p[1].x = dir * 1.05
  stalled.p[1].spirit = 100
  for (let n = 0; n < 210 && stalled.attacks[1] === 1; n++) tick(stalled, [idle(), swordsman(stalled)])
  assert(stalled.attacks[1] > 1, 'saber stalled outside range')
  assert(practice('ilay', dir).seen.includes('架刀试探'))
  assert(practice('yue', dir).seen.includes('退步快射'))
  const rush = practice('xing', dir)
  assert(rush.seen.includes('空中追击'))
  assert(rush.s.events.some((e) => e.aerial && e.i === 1 && e.loss))
  const guarded = practice('xing', dir, true)
  assert(!guarded.seen.includes('空中追击'))
  assert(guarded.s.events.some((e) => e.k === 'block'))
  assert(guarded.s.p[0].hp > rush.s.p[0].hp)
  assert(practice('ilay', dir, true).seen.includes('重斩破防'))
  assert.deepEqual(practice('chuan', dir, false, 6).seen, [])
  for (const [w, expected] of [
    ['bow', '逼近弓手'],
    ['spear', '截住长矛'],
    ['knife', '防备飞刀'],
    ['saber', '避开刀锋'],
  ] as const) {
    const s = bout('ilay', dir, w)
    s.p[0].charge = w === 'knife' ? 15 : 24
    if (w === 'saber') s.p[0].x = dir * 0.65
    const events: Tactic[] = []
    const cmd = robot(
      () => 0.5,
      12,
      false,
      (v) => events.push(v)
    )(s)
    assert.equal(events[0], expected)
    assert.equal(cmd.move, w === 'saber' ? dir : w === 'knife' ? 0 : -dir)
    assert(w === 'saber' ? cmd.roll : cmd.defend)
    s.dents = 0
    s.p[0].x = -dir * 2.15
    robot(
      () => 0.5,
      12,
      false,
      (v) => events.push(v)
    )(s)
    assert.deepEqual(events, [expected], 'no tactics through intact cover')
  }
}
// Replay the same visible state after one or two jumps/rolls. Re-reading
// one cue must not count twice, and stale habits expire after five seconds.
for (const k of ['jump', 'roll'] as const) {
  const s = bout('yue')
  const seen: Tactic[] = []
  const bot = tactics(
    12,
    () => 0.5,
    G,
    (name) => seen.push(name)
  )
  s.p[1].x = 1
  s.p[0].air = k === 'jump'
  s.p[0].vy = -5
  s.p[0].roll = k === 'roll' ? 14 : 0
  const cue = { t: 0, id: 1, k, i: 0, x: 0, y: 0 }
  s.events.push(cue)
  const read = () => bot.run(s, 1, 9, true, true)
  read()
  read()
  const expected = k === 'jump' ? '截击落点' : '等待翻滚'
  assert(!seen.includes(expected))
  s.t = 102
  s.events.push({ ...cue, id: 2, t: s.t })
  read()
  assert.equal(seen.at(-1), expected)
  bot.stop()
  s.t = 430
  s.events.push({ ...cue, id: 3, t: s.t })
  read()
  assert.equal(seen.filter((v) => v === expected).length, 1)
}
{
  const s = bout('chuan')
  const ai = robot(() => 0.5, 12)
  s.p[1].x = -0.8
  assert.equal(ai(s).move, 1)
  s.p[0].x = 1
  s.p[1].x = 2.15
  s.round++
  assert.deepEqual(ai(s), robot(() => 0.5, 12)(s))
  s.phase = 'replay'
  assert.deepEqual(ai(s), idle())
}
console.log('Four tactical styles, mirrored weapon responses, counters, memory expiry and round reset passed')
{
  const styles = new Set<Tactic>()
  let count = 0
  for (const map of maps)
    for (const hero of heroes) {
      const s = create(map.id, ['qinghe', hero.id], [['spear', 'saber'], tacticalKit(hero.id)], 1, true)
      s.phase = 'fight'
      let seed = 32112 + count
      const ai = robot(
        () => (seed = (seed * 16807) % 2147483647) / 2147483647,
        8,
        false,
        (k) => styles.add(k)
      )
      for (let j = 0; j < 7500 && s.phase === 'fight'; j++) tick(s, [idle(), ai(s)])
      assert.equal(s.phase, 'replay', `${map.id} ${hero.id} stalled at ${s.p.map((p) => p.x)}`)
      count++
    }
  console.log(
    count,
    'standard AI matches completed across ten heroes and five arenas:',
    [...styles].join('、')
  )
}
// Same seeds and preprogrammed behaviour at all three difficulty levels.
for (const level of [1, 10, 20]) {
  const groups = ['站定投矛', '连续前跳', '佯攻绕后'].map((style) => ({
    style,
    victories: 0,
    misses: 0,
    firstMove: 0,
  }))
  let wins = 0,
    elapsed = 0,
    attacks = 0,
    hit = 0,
    invalid = 0,
    overlap = 0,
    ended = 0
  for (let n = 0; n < 90; n++) {
    const group = groups[Math.floor(n / 30)]
    let seed = 100 + (n % 30)
    let first = 0
    const rng = () => (seed = (16807 * seed) % 2147483647) / 2147483647
    const ai = robot(rng, level, level === 20)
    const s = create(
      'track',
      ['qinghe', 'lan'],
      [
        ['spear', 'bow'],
        ['bow', 'saber'],
      ],
      1,
      true
    )
    s.phase = 'fight'
    for (let j = 0; j < 3600 && s.phase === 'fight'; j++) {
      const player = idle(),
        cycle = j % 135
      if (n < 30) {
        player.down = cycle < 58
        player.angle = 10
      } else if (n < 60) {
        player.jump = cycle === 0
        player.move = cycle < 55 ? s.p[0].d : 0
        player.alt = cycle === 91
      } else {
        player.down = cycle < 35
        player.move = s.p[0].d
        player.roll = cycle === 35
        player.alt = cycle === 85
      }
      const prev = s.p.map((p) => [p.x, p.y, p.air, p.vault, p.roll])
      tick(s, [player, ai(s)])
      const [a, b] = s.p
      if (!first && b.charge) first = s.t
      if (s.p.some((p) => Math.abs(p.x) > halfWidth(maps[1]) + 0.00001 || !Number.isFinite(p.x + p.y + p.hp)))
        invalid++
      if (!a.air && !b.air && !a.vault && !b.vault && !a.roll && !b.roll && Math.abs(a.x - b.x) < 0.879) {
        overlap++
        if (overlap < 3)
          console.log(
            JSON.stringify({
              n,
              j,
              prev,
              now: [a, b].map((p) => [p.x, p.y, p.air, p.d, p.vault, p.roll]),
              dents: s.dents,
            })
          )
      }
    }
    group.victories += Number(s.winner === 1)
    group.misses += s.attacks[1] - s.hits[1]
    group.firstMove += first
    wins += Number(s.winner === 1)
    ended += Number(String(s.phase) === 'replay')
    elapsed += s.t
    attacks += s.attacks[1]
    hit += s.hits[1]
  }
  console.log({
    level,
    wins,
    ended,
    attacks,
    hit,
    invalid,
    overlap,
    accuracy: Math.round((100 * hit) / attacks),
    avgSeconds: Math.round(elapsed / 90 / 60),
    groups: groups.map((g) => ({ ...g, firstMove: Math.round(g.firstMove / 30) })),
  })
  assert(!invalid && !overlap && ended === 90 && groups.every((g) => g.firstMove > 0))
}
