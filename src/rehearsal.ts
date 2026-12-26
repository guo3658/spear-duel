import { special } from './techniques'
import { arms, moves, smooth } from './arsenal'
import { clamp } from './catalog'
import type { Fighter } from './game'

export const demonstration = { saber: '格挡反斩', bow: '引弓放箭', knife: '飞刀快掷', spear: '蓄力投矛' }

// Mutates a fresh preview fighter only. Times are in 60 Hz ticks.
// A single clock drives the pose, released projectile and camera framing.
export function rehearse(p: Fighter, t: number, unique = false) {
  const kind = p.weapon,
    weapon = arms[kind]
  const form = special(p.id, kind)
  if (unique) {
    p.tech = form.name
    p.arc = form.arc
    p.variant = form.variant
    p.tempo = form.tempo
    p.power = form.power
  }
  const end = kind === 'saber' ? 136 : kind === 'knife' ? 94 : 135
  const blend = smooth(t / 22) * smooth((end - t) / 21)
  let flight = -1
  if (t >= 0 && t < end) {
    if (unique && kind === 'spear' && !form.projectile) {
      p.strike = 'jab'
      p.action = t >= 37 && t < 37 + moves.jab.end * 1.6 ? 1 : 0
      p.age = p.action ? (t - 37) / 1.6 : 0
    } else if (kind === 'saber') {
      if (t > 9 && t < 48) {
        p.guardTime = Math.min(27, t - 9)
        p.guard = t < 36
        p.blockPose = clamp((t - 9) / 12) * clamp((48 - t) / 12)
        if (t >= 20 && t < 35) p.braceTicks = 35 - t
      } else if (t >= 48 && t < 48 + moves.cleave.end * 1.4) {
        p.strike = unique && form.variant !== 2 ? 'slash' : 'cleave'
        p.strokes = 1
        p.action = 1
        p.age = (((t - 48) / 1.4) * moves[p.strike].end) / moves.cleave.end
      }
    } else {
      const loose = kind === 'knife' ? 42 : 76
      const wind = kind === 'knife' ? 2 : 5
      const u = t - loose
      p.angle = 11 - (kind === 'bow' ? 7 : 3) * blend
      if (u < 0) {
        p.charge = weapon.charge * clamp((t - 10) / (loose - 10 - wind - (kind === 'knife' ? 3 : 10)))
        if (u >= -wind) {
          p.heldDraw = p.charge
          p.wind = -u
        }
      } else if (u < weapon.cd) {
        p.lastDraw = weapon.charge
        p.cd = weapon.cd - u
        flight = u
      }
    }
  }
  return { blend, flight, progress: clamp(t / end) }
}
