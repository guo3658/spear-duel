// Paired opening loadouts. Run this same file against each release.
import assert from 'node:assert/strict'
import { heroes, maps, version } from '../src/catalog'
import { weapons, type Weapon } from '../src/arsenal'
import { create, createRing, idle, robot, tick, type Match } from '../src/game'
import { defendRing, interval, siteAt } from '../src/ring'
const rng = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
const rows = new Map<string, ReturnType<typeof row>>()
function row() {
  return {
    games: 0,
    wins: 0,
    defeats: 0,
    unfinished: 0,
    frames: 0,
    short: 0,
    hits: 0,
    attempts: 0,
    peak: 0,
    chains: 0,
    chainDamage: 0,
    parries: 0,
    evades: 0,
    blocks: 0,
    breaks: 0,
    opportunities: 0,

    held: 0,
    capture: 0,
    ko: 0,
    time: 0,
  }
}
function record(s: Match, side: number, buckets: string[], a: ReturnType<typeof row>) {
  const p = s.p[side]
  assert(Number.isFinite(p.x + p.y + p.hp + p.spirit + p.posture))
  a.games = 1
  a.wins = +(s.winner === side)
  a.defeats = +(s.winner === 1 - side)
  a.unfinished = +(s.phase === 'fight')
  a.frames = s.t
  a.short = +(s.t < 600 && s.phase !== 'fight')
  a.attempts = s.attacks[side]
  a.hits = s.hits[side]
  a.held = s.ring?.held[side] ?? 0
  a.capture = +(s.ring?.reason === 'capture')
  a.ko = +(s.ring?.reason === 'knockout')
  a.time = +(s.ring?.reason === 'timeout')
  for (const key of buckets) {
    const r = rows.get(key) ?? row()
    for (const k of Object.keys(a) as (keyof typeof a)[])
      r[k] = k === 'peak' ? Math.max(r[k], a[k]) : r[k] + a[k]
    rows.set(key, r)
  }
}
function audit(s: Match, stats: ReturnType<typeof row>[]) {
  for (let j = s.events.length - 1; j >= 0 && s.events[j].t === s.t; j--) {
    const e = s.events[j],
      r = stats[e.i]
    if (e.defense === 'parry') r.parries++
    if (e.k === 'evade') r.evades++
    if (e.k === 'block' && !e.defense) r.blocks++
    if (e.broken) r.breaks++
    if (e.loss && e.strikes && e.strikes >= 2) {
      if (e.strikes === 2) {
        r.chains++
        r.chainDamage += e.total!
      } else r.chainDamage += e.loss
      r.peak = Math.max(r.peak, e.total!)
    }
  }
  for (let i = 0; i < 2; i++) {
    if (s.p[i].opening > 0) {
      stats[i].opportunities++
    }
  }
}
// Each map, hero and starting weapon has equal representation on both sides.
// Both agents keep their weapon throughout so results are attributable.
for (const sample of [0, 1, 2])
  for (const level of [4, 8, 16])
    for (const [m, map] of maps.entries())
      for (let h = 0; h < 10; h++)
        for (let w = 0; w < 4; w++) {
          const seed = 30001 + 50000 * sample + 100 * m + 4 * h + w
          const ids = [h, (h + 1 + ((2 * m + 3 * sample) % 9)) % 10]
          const load = [w, (w + 1 + ((m + sample) % 3)) % 4]
          for (const flip of [0, 1]) {
            const order = [flip, 1 - flip]
            const bots = order.map((i) => robot(rng(seed + 10000 * i), level))
            const s = create(
              map.id,
              order.map((i) => heroes[ids[i]].id),
              order.map((i) => [weapons[load[i]], weapons[load[i]]]),
              1,
              true
            )
            s.phase = 'fight'
            const stats = [row(), row()]
            while (s.phase === 'fight' && s.t < 3600) {
              tick(s, [bots[0](s, 0), bots[1](s, 1)])
              audit(s, stats)
            }
            assert(!s.ring)
            for (const i of [0, 1]) {
              const a = order[i],
                b = 1 - a
              record(
                s,
                i,
                [
                  'all',
                  'hero/' + heroes[ids[a]].id,
                  'weapon/' + weapons[load[a]],
                  'map/' + map.id,
                  'level/' + level,
                  'side/' + i,
                  'pair/' + weapons[load[a]] + '/' + weapons[load[b]],
                  'leftRight/' + map.id + '/' + i,
                  'split/' + sample,
                  'mapLevel/' + map.id + '/' + level,
                ],
                stats[i]
              )
            }
          }
        }
const plans = ['守阵', '横扫', '提前转场', '踏步抢攻', '变招', '架防'] as const
for (const level of [4, 8, 16])
  for (const plan of plans)
    for (let n = 0; n < 60; n++) {
      const main: Weapon = 'spear'
      const s = createRing(
        ['qinghe', 'chuan'],
        [
          [main, 'saber'],
          ['saber', 'spear'],
        ]
      )
      s.phase = 'fight'
      const ai = defendRing(robot(rng(n + 45), level), level)
      const stats = [row(), row()]
      while (s.phase === 'fight' && s.t < 4 * interval) {
        const t = s.t,
          site = siteAt(t + 1)
        const x = plan === '提前转场' && site.left < 55 && site.next !== undefined ? site.next : site.x
        const dist = Math.abs(s.p[1].x - s.p[0].x),
          d = x - s.p[0].x
        const c = idle()
        c.move = Math.abs(d) > 0.22 ? Math.sign(d) : 0
        if (dist < 2.1 && t % 20 === 0) {
          if (plan === '横扫' || plan === '提前转场') c.art = 2
          if (plan === '变招') c.art = t % 40 ? 2 : 4
        }
        if (plan === '踏步抢攻' && dist < 2.25 && t % 16 === 0) c.art = 3
        if (plan === '架防' && dist < 1.8) c.defend = true
        tick(s, [c, ai(s)])
        audit(s, stats)
      }
      assert(s.ring!.reason && s.t <= 1440)
      record(s, 0, ['ring/' + level + '/' + plan, 'plan/' + plan], stats[0])
      record(s, 1, ['bot/' + level + '/' + plan, 'defense/' + plan], stats[1])
    }
assert.equal(rows.get('all')!.games, 7200)
for (const key of ['hero', 'weapon', 'map', 'level']) {
  const groups = [...rows].filter(([k]) => k.startsWith(key + '/'))
  assert.equal(
    groups.reduce((n, [, r]) => n + r.games, 0),
    7200
  )
  assert.equal(new Set(groups.map(([, r]) => r.games)).size, 1)
}
if (version === '3.0.0') {
  const total = rows.get('all')!
  assert(total.peak <= 42 && total.peak > 0)
  assert(total.chainDamage / total.chains < 20)
  assert(total.frames / total.games > 16 * 60)
  assert(total.unfinished === 0)
  for (const name of weapons) {
    const r = rows.get('weapon/' + name)!
    assert(r.wins / r.games > 0.38 && r.wins / r.games < 0.62, name)
  }
  for (const level of [4, 8, 16]) {
    assert(rows.get('ring/' + level + '/变招')!.wins > rows.get('ring/' + level + '/横扫')!.wins)
  }
}
console.log(JSON.stringify({ version, rows: Object.fromEntries(rows) }, null, 2))
