import { actor, clamp, mix } from './catalog'
import type { Match } from './game'
import type { Weapon } from './arsenal'
import { smooth } from './replay'

export function distantFinish(s: Match) {
  return Math.abs(s.p[0].x - s.p[1].x) > 3.15
}
export const endingSeconds = 6.6
export const voiceCue = 2.38

// Hand targets in metres relative to the free shoulder. A second target
// gives each performer a distinct follow-through instead of reversing a clip.
const performances = [
  {
    name: '拱手回礼',
    peak: [0.41, -0.04, -0.079],
    end: [0.27, -0.22, -0.15],
    pace: 1,
    nod: -0.21,
    smile: 0.57,
    shift: 0.062,
    grip: 0.34,
  },
  {
    name: '振臂收拳',
    peak: [0.18, 0.52, 0.14],
    end: [0.26, -0.08, 0.095],
    pace: 1.16,
    nod: 0.16,
    smile: 0.88,
    shift: 0.095,
    grip: 1,
  },
  {
    name: '抚心致意',
    peak: [0.235, -0.13, -0.135],
    end: [0.23, -0.16, -0.12],
    pace: 0.91,
    nod: -0.29,
    smile: 0.32,
    shift: 0.045,
    grip: 0.46,
  },
  {
    name: '两次挥手',
    peak: [0.3, 0.297, 0.31],
    end: [0.29, 0.23, 0.19],
    pace: 1.13,
    nod: 0.091,
    smile: 0.84,
    shift: 0.093,
    grip: 0,
  },
  {
    name: '招手问候',
    peak: [0.47, 0.12, 0.25],
    end: [0.44, -0.16, 0.055],
    pace: 1.04,
    nod: -0.102,
    smile: 0.56,
    shift: 0.085,
    grip: 0.08,
  },
  {
    name: '抱拳点头',
    peak: [0.36, -0.072, -0.087],
    end: [0.25, -0.138, -0.12],
    pace: 0.95,
    nod: -0.244,
    smile: 0.42,
    shift: 0.074,
    grip: 1,
  },
  {
    name: '举拳再振',
    peak: [0.218, 0.48, 0.21],
    end: [0.245, 0.31, 0.21],
    pace: 1.09,
    nod: 0.187,
    smile: 0.89,
    shift: 0.11,
    grip: 1,
  },
  {
    name: '握拳叩胸',
    peak: [0.27, -0.14, -0.089],
    end: [0.245, -0.12, -0.087],
    pace: 0.94,
    nod: -0.132,
    smile: 0.29,
    shift: 0.06,
    grip: 1,
  },
  {
    name: '挥腕亮掌',
    peak: [0.455, 0.17, 0.11],
    end: [0.34, -0.044, 0.18],
    pace: 1.14,
    nod: 0.07,
    smile: 0.73,
    shift: 0.078,
    grip: 0.14,
  },
  {
    name: '展臂欢呼',
    peak: [0.17, 0.18, 0.48],
    end: [0.32, 0.02, 0.31],
    pace: 0.99,
    nod: 0.153,
    smile: 0.81,
    shift: 0.092,
    grip: 0.25,
  },
]
export function gestureFor(s: Match) {
  const who = actor(s.p[s.winner].id)
  return actor(who.baseId || who.id).style
}
export type Celebration = ReturnType<typeof celebration>
export function celebration(
  style: number,
  seconds: number,
  distant = false,
  weapon: Weapon = 'spear',
  side = 1
) {
  const p = performances[style] ?? performances[0]
  const phase = clamp(seconds / endingSeconds)
  const t = (seconds - (distant ? 0.83 : 0)) * p.pace
  const step = (a: number, b: number, time = t) => smooth((time - a) / (b - a))
  const beat = (a: number, b: number, c: number, d: number) => step(a, b) * (1 - step(c, d))
  const collect = beat(0.02, 0.46, 0.5, 1.05)
  const reach = beat(0.35, 1.57, 3.18, 4.95)
  const accent = beat(1.7, 2.31, 3.6, 4.7)
  const respond = beat(2.18, 2.67, 2.82, 3.44)
  const settle = step(3.75, 5.55)
  const start = step(0, 0.8)
  const camera = step(0.52, 4.1, seconds)
  const breath = Math.sin(4.7 * t) * start * (1 - settle)
  const sweep = Math.sin((t - 1.29) * 6.9) * reach
  // The bow leaves the camera-side hand free. Wave beside the cheek,
  // keeping the inward pass clear of the eyes during the portrait.
  const bowWave = style === 3 && weapon === 'bow'
  const target = (i: number, rest: number) => mix(rest, mix(p.peak[i], p.end[i], accent), reach)
  const x =
    target(0, 0.14) +
    0.167 * Math.sin(Math.PI * reach) -
    0.044 * collect +
    (bowWave ? -0.155 * reach : 0) +
    (style === 7 ? 0.099 * respond : 0)
  const y =
    target(1, -0.565) -
    0.03 * collect +
    (style === 6
      ? -0.173 * accent + 0.25 * respond
      : style === 8
        ? 0.081 * sweep
        : style === 4
          ? 0.065 * respond
          : 0)
  let z = target(2, 0.123) + 0.067 * collect
  if (style === 3) z += bowWave ? 0.132 * reach + 0.097 * sweep : 0.161 * sweep
  if (style === 8) z += 0.085 * sweep
  if (style === 9) z += 0.069 * respond
  const raise = beat(0.39, 1.68, 2.7, 4.35)
  const lift = weapon === 'spear' ? 0.088 * raise + 0.047 * respond : 0
  const near = side < 0
  const rack = step(0.03, 1.04)
  // Turn the leading shoulder toward the lens. The weapon clears it
  // before rising, while the support foot takes the performer's weight.
  const bias = ((style % 3) - 1) * 0.033
  const arm =
    weapon === 'saber'
      ? [
          0.37 - 0.223 * raise - (near ? 0.15 * camera : 0),
          0.19 + 0.16 * raise,
          -0.486,
          0.63 + 0.76 * raise - 0.22 * respond + (near ? 0.65 * camera * (1 - raise) : 0),
        ]
      : weapon === 'knife'
        ? [0.267 + 0.093 * raise, 0.22 + 0.23 * raise, -0.443, 1.21 + 0.48 * raise + 0.18 * sweep]
        : [0.38 - 0.176 * raise, 0.282 + 0.095 * raise, 0.516, -0.32 + 0.44 * raise]
  const smile = clamp(0.33 + p.smile * 0.89) * step(0.4, 1.52) * (1 - 0.16 * settle)
  const blink = Math.max(beat(0.44, 0.513, 0.55, 0.73), beat(3.73, 3.81, 3.85, 4.03))
  return {
    x,
    y,
    z,
    phase,
    style,
    reach,
    arm,
    rack,
    lift,
    breath,
    smile,
    blink,
    camera,
    spearX: camera * (near ? -0.267 : 0.029) + bias * raise,
    spearTilt: camera * (near ? 0.135 : 0),
    nod: p.nod * beat(0.82, 1.73, 1.95, 2.86) - 0.063 * respond + 0.026 * breath,
    tilt: bias * reach * 3 + 0.023 * breath,
    fist: p.grip * beat(0.16, 0.82, 3.47, 4.74),
    turn: (-side * 0.46 - 0.21) * camera + (p.nod - 0.07) * reach,
    look: (-side * 0.57 - 0.33) * camera + 0.09 * collect,
    shift: p.shift * (-0.55 * collect + raise - 0.43 * accent + 0.34 * respond - 0.17 * settle),
    sink: 0.034 * collect + 0.017 * accent - 0.008 * raise - 0.005 * breath,
    lean: 0.04 * collect - p.nod * 0.23 * reach + 0.027 * respond + 0.01 * breath,
    relax: smooth(seconds / 1.31),
    start,
  }
}
