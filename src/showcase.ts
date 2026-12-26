import { create, COUNT, idle, Input, Match } from './game'
import { ground, maps } from './catalog'
import type { Kit } from './arsenal'

// Local practice only. No clock edits, scripted hits or forced contacts.
export const exhibitions = {
  duel: { title: '刀锋交错', kit: ['saber', 'bow'], distance: 4.6, hp: 100 },
  bow: { title: '满弓追影', kit: ['bow', 'saber'], distance: 6, hp: 22 },
  quick: { title: '终结特写', kit: ['saber', 'knife'], distance: 2.96, hp: 1 },
} as const
export type Exhibition = keyof typeof exhibitions

// A sparring partner with visible preparations and recovery gaps. Pick a
// response from the last observed stance, never from the player's input.
export function sparring(random = Math.random) {
  let pause = 15,
    defend = 0,
    draw = 0,
    exchanges = 0
  return (s: Match) => {
    const c = idle()
    const [other, p] = s.p
    if (s.phase !== 'fight' || p.action || p.roll || p.guardBreak) return c
    // Give the learner a short follow-up after landing a hit. An already
    // committed swing still runs under the normal interruption rules.
    if (p.hit && !p.guard) {
      draw = 0
      pause = Math.max(pause, 6)
      c.cancel = !!p.charge
      return c
    }
    const gap = Math.abs(other.x - p.x)
    if (p.counter && gap < 1.88) {
      defend = 0
      c.tap = true
      return c
    }
    if (defend > 0) {
      defend--
      c.defend = true
    } else if (draw > 0) {
      c.down = --draw > 0
      if (gap > 1.35) c.move = p.d
    } else if (pause > 0) {
      pause--
      if (gap > 2.2) c.move = p.d
    } else if (gap > 1.46) {
      c.move = p.d
      if (gap > 3 && other.charge > 20 && !p.parryCd && random() < 0.08) defend = 24
    } else {
      pause = 14 + Math.floor(random() * 14)
      exchanges++
      if (exchanges > 2 && !other.guard && p.posture > 34 && random() < 0.35) {
        defend = 12 + Math.floor(random() * 12)
      } else if (exchanges % 4 === 0 && !p.skillCd && !other.guard) {
        c.skill = true
      } else if (exchanges > 2 && !other.guard && exchanges % 2 === 1) {
        c.art = [4, 1, 6][Math.floor(random() * 3)]
      } else {
        draw = other.guard || exchanges % 3 === 2 ? 28 : 8
        c.down = true
      }
    }
    return c
  }
}
export function practiceMatch(mode: Exhibition, ids: string[]) {
  const m = maps[1]
  const { kit, distance, hp } = exhibitions[mode]
  const s = create(
    m.id,
    ids,
    [[...kit] as Kit, mode === 'duel' ? ['saber', 'bow'] : ['knife', 'spear']],
    1,
    true
  )
  s.dents = 2
  for (const [i, p] of s.p.entries()) {
    p.x = (i - 0.5) * distance
    p.y = ground(m, p.x)
  }
  s.p[1].hp = hp
  return s
}
export function practiceInput(mode: Exhibition, s: Match): [Input, Input] {
  const a = idle(),
    b = idle()
  if (s.phase !== 'fight') return [a, b]
  const t = s.t - COUNT
  const [hero, other] = s.p
  const distance = Math.abs(hero.x - other.x)
  if (mode === 'bow') {
    // Draw to the cheek, hold the sight line, loose at the end of the breath.
    a.angle = 5.8
    a.down = t % 108 < 55
  } else if (mode === 'duel') {
    // Two parries, a counterattack and an overhead cut. If an actor gets
    // pushed beyond reach, close the gap before starting another attack.
    if (t < 30) {
      a.move = 1
      b.move = -1
    } else if (t < 90) {
      a.down = t < 43
      b.alt = true
    } else if (t < 147) {
      b.down = t < 105
      a.alt = true
    } else {
      const beat = (t - 147) % 75
      const heavy = hero.strokes % 3 === 2
      a.down = beat < (heavy ? 29 : 13)
      if (distance > 1.32 && !hero.action) a.move = hero.d
      b.down = t >= 218 && t < 228
      b.alt = t >= 438 && t < 498
    }
  } else {
    a.move = distance > 1.34 ? 1 : 0
    a.down = distance <= 1.34 && t % 60 < 43
  }
  return [a, b]
}
