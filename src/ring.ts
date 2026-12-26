import type { Fighter, Input, Match } from './game'
import { grounded, grounds } from './grounds'

export const ringName = '神殿夺阵'
export const target = 4 * 60
export const interval = grounds.sky.duration
// Each circle lies entirely on one flat section of the temple floor.
const sites = [-0.75, -6.4, -0.75, 7]
export const limit = sites.length * interval
export const radius = grounds.sky.radius
export type Ring = {
  elapsed: number
  held: [number, number]
  reason?: 'capture' | 'timeout' | 'knockout' | 'double'
}

// The first fight tick is number 1. Tick 360 still belongs to the first circle.
export function siteAt(elapsed: number) {
  const index = Math.floor(Math.max(0, elapsed - 1) / interval)
  return { x: sites[index], next: sites[index + 1], left: (index + 1) * interval - elapsed }
}
// Use the endpoints drawn by drawField. Subtracting the centre again
// can round a point on the boundary to just outside the radius.
export function withinRing(position: number, center: number) {
  return position >= center - radius && position <= center + radius
}
export function inside(p: Fighter, x: number) {
  return p.hp > 0 && grounded(p) && withinRing(p.x, x)
}
export function occupation(p: Fighter[], x: number) {
  const a = inside(p[0], x),
    b = inside(p[1], x)
  return a ? (b ? 'both' : 0) : b ? 1 : 'empty'
}

// Resolve only after both moves and all simultaneous hits. A lethal tick
// does not award occupation. A double knockout uses the prior totals.
export function scoreRing(r: Ring, p: Fighter[]) {
  const { x } = siteAt(++r.elapsed)
  if (!p[0].hp || !p[1].hp) {
    const survivor = p.findIndex((v) => v.hp > 0)
    if (survivor >= 0) {
      r.reason = 'knockout'
      return survivor
    }
    r.reason = 'double'
  } else {
    const owner = occupation(p, x)
    if (typeof owner === 'number') {
      r.held[owner]++
      if (r.held[owner] % 6 === 0) p[owner].spirit = Math.min(100, p[owner].spirit + 1)
      if (r.held[owner] === target) {
        r.reason = 'capture'
        return owner
      }
    }
    if (r.elapsed < limit) return
    r.reason = 'timeout'
  }
  const [a, b] = r.held
  return a === b ? -1 : a > b ? 0 : 1
}

// Retain the regular bot's attacks and reactions, but give it a post to
// defend. Move through a blocking opponent using the player's roll input.
export function defendRing(fight: (s: Match) => Input, level = 8) {
  return (s: Match): Input => {
    const c = fight(s)
    if (!s.ring || s.phase !== 'fight') return c
    const site = siteAt(s.ring.elapsed + 1)
    const [other, bot] = s.p
    // Do not leave a sole hold early or concede a possible winning
    // capture before the circle moves.
    const transfer =
      level >= 12 &&
      site.next !== undefined &&
      site.left < 28 &&
      s.ring.held[0] + site.left + 1 < target &&
      occupation(s.p, site.x) !== 1
    const x = transfer ? site.next! : site.x
    const dx = x - bot.x,
      gap = other.x - bot.x
    const move = Math.sign(dx)
    if (level >= 12 && (c.roll || c.jump) && !bot.roll && !bot.vault && Math.abs(dx) < radius) {
      c.roll = c.jump = false
    }
    if (s.ring.elapsed < (level < 7 ? 55 : 36)) return { ...c, move: 0 }
    if (bot.roll || bot.action || bot.wind) return c
    // Recognise the last visible swing. A different attack breaks the read.
    const repeated =
      other.art === 2 &&
      other.weapon === 'spear' &&
      other.action &&
      s.events
        .filter(
          (e) => e.i === 0 && e.id < other.action && (e.k === 'swing' || e.k === 'throw') && s.t - e.t <= 105
        )
        .at(-1)?.tech === other.tech
    const expectSweep = level >= 7 && repeated && (level >= 12 || s.hits[0] >= 2)
    if (
      (expectSweep || (level >= 7 && s.hits[0] >= (level >= 12 ? 3 : 4))) &&
      (!bot.opening || expectSweep) &&
      (!bot.charge || level >= 12) &&
      bot.posture > 30 &&
      other.action &&
      other.age >= (expectSweep ? 5 : level >= 12 ? 6 : 7) &&
      !other.connected &&
      Math.abs(gap) < 2.35 &&
      grounded(bot)
    )
      return {
        move: Math.abs(dx) > 0.6 ? move : 0,
        angle: c.angle,
        defend: true,
        roll: false,
        jump: false,
        cancel: false,
        down: false,
      }
    if (
      level >= 12 &&
      repeated &&
      other.action &&
      other.age >= 2 &&
      other.age < 5 &&
      !other.connected &&
      Math.abs(gap) < 2.1 &&
      !bot.charge &&
      !bot.opening &&
      !bot.guardBreak &&
      grounded(bot)
    )
      return { ...c, move, roll: false, jump: false, skill: false, down: false, art: 0 }
    if (Math.abs(dx) > radius - 0.22) {
      if (gap * move > 0 && Math.abs(gap) < 1.05 && !bot.rd && grounded(bot) && !bot.charge)
        return { ...c, move, roll: true, defend: false, jump: false, down: false, art: 0 }
      return { ...c, move }
    }
    if (Math.abs(gap) > 1.85 && !inside(other, x)) c.move = Math.abs(dx) > 0.35 ? move : 0
    else if ((bot.x - x) * c.move > 0 && Math.abs(dx) > 0.95) c.move = 0
    return c
  }
}
