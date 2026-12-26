import { takes } from './combat.generated'
import { moves, smooth } from './arsenal'
import { clamp, mix } from './catalog'
import type { Fighter } from './game'

// Nonzero tangents carry the blade through the contact window. The
// symmetric middle segment preserves the exact strike frame.
export function swingClock(age: number, move: (typeof moves)[keyof typeof moves]) {
  const { wind, active, end } = move
  const u = clamp(age / wind),
    v = clamp((age - wind) / active)
  const r = clamp((age - wind - active) / (end - wind - active))
  return {
    ready: smooth(u) - 0.72 * u * u * (1 - u),
    strike: 0.72 * v + 0.28 * smooth(v),
    back: smooth(r) + 0.72 * r * (1 - r) ** 2,
  }
}

// Time-warp to game events, including fractional movie frames. Sampling
// depends on the current tick alone, so scrubbing never warms up a filter.
function sample(rows: number[][], tick: number, weight: number) {
  const u = clamp(tick, 0, rows.length - 1),
    index = Math.floor(u)
  const a = rows[index],
    b = rows[Math.min(index + 1, rows.length - 1)]
  // A monotone Hermite curve preserves all mocap knots and their
  // turning points without introducing overshoot in slow motion.
  const before = rows[Math.max(0, index - 1)],
    after = rows[Math.min(rows.length - 1, index + 2)]
  const tangent = (a: number, b: number) => (a * b > 0 ? (2 * a * b) / (a + b) : 0)
  const t = u - index
  const frame = a.map((v, i) => {
    const delta = b[i] - v,
      enter = tangent(v - before[i], delta),
      exit = tangent(delta, after[i] - b[i])
    return v + t * (enter + t * (3 * delta - 2 * enter - exit + t * (enter + exit - 2 * delta)))
  })
  for (let i = 3; i < 48; i += 3) {
    const n = Math.hypot(frame[i], frame[i + 1], frame[i + 2]) || 1
    for (let j = 0; j < 3; j++) frame[i + j] /= n
  }
  return { frame, weight, spin: 0, height: 0 }
}
// The extra chopping take contributes only body mass and lean. Sword
// bearings, wrists and the supporting arm come from the sword performer.
function diagonal(t: number, weight: number) {
  const swing = sample(takes.diagonal, t, weight)
  const transfer = sample(takes.dropWeight, 27 + (t - 44) * 0.61, 1)
  const blend = 0.37 * smooth((t - 23) / 17) * (1 - smooth((t - 52) / 22))
  swing.frame[1] = mix(swing.frame[1], transfer.frame[1], blend)
  for (let i = 3; i < 6; i++) swing.frame[i] = mix(swing.frame[i], transfer.frame[i], blend)
  const length = Math.hypot(...swing.frame.slice(3, 6)) || 1
  for (let i = 3; i < 6; i++) swing.frame[i] /= length
  return swing
}
export type SlashPreview = { heavy: number[][]; light: number[][] }
export function previewData(input: unknown): SlashPreview {
  const data = input as SlashPreview
  for (const track of [data?.heavy, data?.light]) {
    if (
      !Array.isArray(track) ||
      track.length !== 91 ||
      !track.every(
        (row) =>
          Array.isArray(row) && row.length === 48 && row.every((x) => Number.isFinite(x) && Math.abs(x) < 40)
      )
    )
      throw Error('本机挥斩动捕数据不完整')
  }
  return data
}
// The slash takes bring both hands together on a long grip. Our saber
// is one-handed. Borrow the free arm from the matched single-handed cut,
// including its elbow guide, throughout preparation and recovery.
function oneHanded(take: ReturnType<typeof sample>, p: Fighter): ReturnType<typeof sample> {
  const solo = combatPose(p)
  if (solo) {
    // The elbow pole must stay below the shoulder as the empty hand
    // folds across the ribs, even when the captured wrist was overhead.
    const guide = [-0.19, -0.93, 0.32, 0.91, 0.35, -0.19, 0.94, 0.31, -0.14]
    for (let i = 39; i < 48; i += 3) {
      for (let j = 0; j < 3; j++) take.frame[i + j] = mix(guide[i + j - 39], solo.frame[i + j], 0.23)
      const d = Math.hypot(...take.frame.slice(i, i + 3)) || 1
      for (let j = 0; j < 3; j++) take.frame[i + j] /= d
    }
  }
  return take
}
export function combatPose(p: Fighter, preview?: SlashPreview) {
  const current = sampleAction(p, preview)
  if (!current || !p.action || !p.inherited || p.weapon !== 'saber') return current
  const w = p.inherited * (1 - smooth(p.age / Math.max(3, moves[p.strike].wind * 0.75)))
  if (w <= 0) return current
  const guard = sample(takes.block, 24, 1)
  for (let i = 1; i < 48; i++) current.frame[i] = mix(current.frame[i], guard.frame[i], w)
  current.weight = mix(current.weight, 1, w)
  return current
}
function sampleAction(p: Fighter, preview?: SlashPreview) {
  if (p.roll) {
    const t = 1 - clamp(p.roll / 32)
    const a = sample(takes.dive, 96 * t, smooth(t * 6) * smooth((1 - t) * 5))
    // Keep the original acceleration during inversion and shoulder contact,
    // remove the running lean on the first and last steps.
    a.spin =
      a.frame[0] -
      takes.dive[0][0] * (1 - smooth(t / 0.33)) -
      (takes.dive[96][0] - Math.PI * 2) * smooth((t - 0.53) / 0.47)
    a.spin = Math.min(a.spin, 2 * Math.PI)
    const vertical = Math.max(0, -Math.cos(a.spin))
    a.height = Math.max(0.24 + 0.72 * vertical, Math.min(0.94, a.frame[1] * 0.051))
    if (p.rollDir !== p.d) for (let j = 3; j < 48; j += 3) a.frame[j] *= -1
    return a
  }
  if (p.vault) return
  if (p.weapon === 'saber') {
    const repeat = p.variant === 1 || p.variant === 4 || (!p.variant && p.strokes % 2 === 0 && p.strokes > 0)
    if (p.action) {
      const over = p.strike === 'cleave',
        m = moves[p.strike]
      const { ready, strike, back } = swingClock(p.age, m)
      if (preview && !p.tech && !p.variant) {
        // Align the captured speed maximum with the live contact window.
        // Transfer the charged pose into the selected cut over its wind-up.
        const from = 3 + 19 * smooth(p.windup)
        const tick = mix(from, 41, ready) + 14 * strike + 35 * back
        const take = sample(
          over ? preview.heavy : preview.light,
          tick,
          mix(smooth((p.windup * 34) / 24), 1, smooth(p.age / 5)) * (1 - back)
        )
        if (!over && ready < 1) {
          const prepare = sample(preview.heavy, from, 1)
          for (let i = 1; i < 48; i++) take.frame[i] = mix(prepare.frame[i], take.frame[i], ready)
        }
        return oneHanded(take, p)
      }
      if (p.variant === 2 || (!p.variant && over && p.strokes > 0 && p.strokes % 3 === 0)) {
        const t = mix(1 + 15 * smooth(p.windup), 33, ready) + 22 * strike + 29 * back
        return diagonal(t, mix(smooth((p.windup * 34) / 24), 1, smooth(p.age / 5)) * (1 - back))
      }
      if (p.variant === 3 || (!p.variant && !over && p.strokes > 0 && p.strokes % 3 === 0)) {
        // Peak wrist speed at source frame 220, halfway through contact.
        return sample(takes.rising, 14 * ready + 12 * strike + 19 * back, smooth(p.age / 5) * (1 - back))
      }
      if (p.variant === 5 || (!p.variant && !over && p.strokes > 0 && p.strokes % 4 === 0))
        return sample(takes.lowReturn, 16 * ready + 12 * strike + 21 * back, smooth(p.age / 5) * (1 - back))
      if (repeat) {
        // Reverse-grip cuts load the elbow later and recover earlier.
        if (p.variant === 4)
          return sample(
            takes.acrossReturn,
            9 * ready + 19 * strike + 20 * back,
            smooth(p.age / 4) * (1 - back)
          )
        const at = over
          ? mix(2 + 11 * smooth(p.windup), 29, ready) + 15 * strike + 11 * back
          : 13 * ready + 13 * strike + 22 * back
        return sample(
          over ? takes.overheadReturn : takes.acrossReturn,
          at,
          mix(smooth((p.windup * 34) / 24), 1, smooth(p.age / 5)) * (1 - back)
        )
      }
      const tick = over
        ? mix(88 + 18 * smooth(p.windup), 136, ready) + 53 * strike + 55 * back
        : 211 + 47 * ready + 40 * strike + 42 * back
      return sample(
        over ? takes.overhead : takes.across,
        (tick - (over ? 70 : 211)) / 3,
        mix(smooth((p.windup * 34) / 24), 1, smooth(p.age / 5)) * (1 - back)
      )
    }
    if (p.blockPose > 0 || p.guard) {
      const raise = smooth(p.blockPose || 1)
      const guard = sample(takes.block, 5 + 19 * raise + 7 * smooth((p.guardTime - 10) / 20), smooth(raise))
      const relax = smooth((p.guardTime - 12) / 24)
      if (relax) {
        const cover = sample(takes.cover, Math.min(52, p.guardTime - 12), 1)
        for (let i = 3; i < 48; i++) guard.frame[i] = mix(guard.frame[i], cover.frame[i], 0.32 * relax)
      }
      // Absorb a blocked swing with the raised wrist and shoulder. Blend
      // back to the held pose before the last tick so a release is continuous.
      if (p.braceTicks) {
        const time = clamp(1 - p.braceTicks / 15)
        const outward = sample(takes.parry, 8 + 46 * time, 1)
        const w = 0.54 * smooth(time / 0.31) * (1 - smooth((time - 0.49) / 0.51))
        for (let i = 3; i < 30; i++)
          if (i < 12 || i >= 21) guard.frame[i] = mix(guard.frame[i], outward.frame[i], w)
      }
      return guard
    }
    if (preview && p.charge)
      return oneHanded(sample(preview.heavy, 3 + 19 * smooth(p.charge / 34), smooth(p.charge / 24)), p)
    if (p.charge && (p.strokes + 1) % 3 === 0)
      return diagonal(1 + 15 * smooth(p.charge / 34), smooth(p.charge / 24))
    if (p.charge)
      return p.strokes % 2
        ? sample(takes.overheadReturn, 2 + 11 * smooth(p.charge / 34), smooth(p.charge / 24))
        : sample(takes.overhead, 6 + 6 * smooth(p.charge / 34), smooth(p.charge / 24))
  }
  // The shove starts from the bow arm and keeps its hand on the grip.
  if (p.weapon === 'bow' && p.action && p.strike === 'shove') {
    const m = moves.shove
    const forward = smooth(p.age / (m.wind + m.active * 0.5))
    const recovery = smooth((p.age - m.wind - m.active * 0.5) / (m.end - m.wind - m.active * 0.5))
    return sample(takes.leftCover, 22 * forward + 28 * recovery, 0.45 * forward * (1 - recovery))
  }
  if (p.weapon === 'knife' && !p.action && (p.charge || p.wind || p.cd)) {
    // Only borrow the forehand follow-through and shoulder rotation. Let
    // the game's own aim and release constraints place the thrown knife.
    const windup = smooth(p.charge / 21)
    const follow = p.cd ? 1 - p.cd / 20 : 0
    const tick = p.cd ? 22 + 24 * follow : p.wind ? 16 + 6 * (1 - p.wind / 2) : 16 * windup
    const strength = p.cd ? 1 - smooth((follow - 0.14) / 0.86) : p.wind ? 1 : smooth(p.charge / 10)
    return sample(takes.flick, tick, 0.36 * strength)
  }
  if (p.weapon === 'bow' && !p.action && (p.charge || p.cd)) {
    const elapsed = 32 - p.cd
    const power = clamp((p.cd ? p.lastDraw : p.charge) / 44)
    const draw = 288 + 150 * (0.68 * power + 0.32 * smooth(power))
    const tick = p.cd ? mix(draw + 17, 558, elapsed / 32) : draw + 17 * (p.wind ? 1 - p.wind / 5 : 0)
    return sample(
      takes.archery,
      (tick - 288) / 3,
      smooth(power * 5) * (p.cd ? 1 - smooth((elapsed - 5) / 27) : 1)
    )
  }
}

// A blocked edge pauses at the contact frame, then travels back through the
// approach. Preserve the original attack duration and collision clock.
export function performed(p: Fighter) {
  if (!p.action || p.stoppedAt < 0 || p.age <= p.stoppedAt) return p
  const a = p.stoppedAt
  const elapsed = p.age - a
  const length = Math.max(1, moves[p.strike].end - a)
  const stop = Math.min(1.2, length * 0.2)
  const fraction = smooth((elapsed - stop) / (length - stop))
  return { ...p, age: a * (1 - fraction), windup: p.windup * (1 - fraction) }
}
export const braceImpulse = (p: Fighter) => {
  const t = 15 - p.braceTicks
  return p.braceTicks && p.weapon === 'saber'
    ? Math.sin(0.365 * t) * Math.exp(-0.144 * t) * smooth(p.braceTicks / 5)
    : 0
}
