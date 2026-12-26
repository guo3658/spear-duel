import type { Fighter } from './game'
import { moves, smooth } from './arsenal'
import { clamp } from './catalog'

// Phase-locked weight transfer. Integrating velocity per render would
// give different stance heights when the movie is played backwards.
export function weightTransfer(p: Fighter, fall: number, close: number) {
  const free = p.air || p.vault || p.roll ? 0 : 1 - smooth(p.run)
  const pluck = (u: number, peak: number) => smooth(u / peak) * (1 - smooth((u - peak) / (1 - peak)))
  let x = 0,
    sink = 0
  if (p.weapon === 'saber') {
    const guard = p.action ? p.inherited * (1 - smooth(p.age / 6)) : p.blockPose
    const parry = pluck(1 - p.braceTicks / 15, 0.42)
    x -= guard * 0.037 + 0.066 * parry
    sink += guard * 0.042 + 0.054 * parry
    if (p.action) {
      const r = moves[p.strike],
        t = p.age,
        heavy = p.strike === 'cleave'
      const load = pluck(t / (r.wind + r.active * 0.53), 0.45)
      const thrust =
        smooth((t - r.wind * 0.41) / (r.wind * 0.59 + r.active * 0.69)) *
        (1 - smooth((t - r.wind - r.active * 0.72) / (r.end - r.wind - r.active * 0.72)))
      const settle = pluck((t - r.wind) / (r.end - r.wind), 0.52)
      const scale = (heavy ? 1.13 : 1) * (p.stoppedAt >= 0 ? 1 - 0.72 * smooth((t - p.stoppedAt) / 4) : 1)
      x += scale * (0.112 * thrust - 0.078 * load * (1 - 0.65 * p.inherited))
      sink += scale * (0.043 * load + 0.026 * thrust + 0.032 * settle)
    }
  } else if (p.action && (p.weapon === 'spear' || p.weapon === 'knife')) {
    // Press through the back foot before the fist extends. The front knee
    // absorbs the stop, with less travel for a short knife thrust.
    const r = moves[p.strike]
    const plant = smooth((p.age - 1) / (r.wind + r.active * 0.32))
    const settle = smooth((p.age - r.wind - r.active) / (r.end - r.wind - r.active))
    const weight = (p.weapon === 'spear' ? 1 : 0.58) * (1 - settle)
    x += weight * (0.053 * plant - 0.014 * pluck(p.age / r.wind, 0.42))
    sink += weight * (0.014 * smooth(p.age / r.wind) + 0.014 * plant)
  }
  if (p.hit) {
    const impact = pluck(1 - p.hit / 16, 0.48) * clamp(p.shock, 0, 1.3)
    x -= 0.079 * impact
    sink += impact * (p.wound === 'leg' ? 0.076 : 0.051)
  }
  if (p.guardBreak) {
    const stagger = pluck(1 - p.guardBreak / (p.posture ? 24 : 42), 0.32)
    x -= 0.085 * stagger
    sink += (p.posture ? 0.047 : 0.09) * stagger
  }
  const stance = free * (1 - smooth(fall / 0.29))
  const buckle = pluck(fall / 0.6, 0.42)
  return { x: (x * stance - 0.064 * buckle) * (1 - 0.36 * close), sink: sink * stance + 0.082 * buckle }
}
