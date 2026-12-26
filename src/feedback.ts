import { clamp } from './catalog'
import { equipment, smooth } from './arsenal'
import type { Cue } from './game'

export const intensities = ['轻柔', '标准', '强烈']
export function intensity(value: string | undefined) {
  return value === '0' ? 0 : value === '2' ? 2 : 1
}

// Durations below are simulation ticks. None of these values enter the match.
const profiles = {
  fracture: { force: 1.42, hold: 5, angle: -0.25, tint: '#ff8046' },
  release: { force: 0.55, hold: 0, angle: 0, tint: '#87efff' },
  parry: { force: 1.04, hold: 0, angle: -0.87, tint: '#98eeff' },
  clash: { force: 0.91, hold: 0, angle: -0.65, tint: '#ffcf77' },
  guard: { force: 0.33, hold: 0, angle: -0.5, tint: '#ffe3a3' },
  launch: { force: 0.79, hold: 2, angle: -1.24, tint: '#8bffd7' },
  chase: { force: 1.07, hold: 3, angle: 0.74, tint: '#ffd580' },
  heavy: { force: 1.22, hold: 4, angle: 1.01, tint: '#ffac51' },
  critical: { force: 0.94, hold: 3, angle: -0.18, tint: '#ffcb72' },
  strike: { force: 0.47, hold: 0, angle: -0.12, tint: '' },
  graze: { force: 0.22, hold: 0, angle: -0.08, tint: '' },
  evade: { force: 0.46, hold: 0, angle: -0.32, tint: '#96eaff' },
  quiet: { force: 0, hold: 0, angle: 0, tint: '' },
}
export function feedback(e: Cue) {
  if (e.release) return profiles.release
  if (e.broken || e.k === 'break') return profiles.fracture
  if (e.k === 'evade') return profiles.evade
  if (e.k === 'block')
    return e.defense === 'parry' ? profiles.parry : e.defense ? profiles.clash : profiles.guard
  if (e.k === 'prop') return profiles.guard
  if (!e.loss) return profiles.quiet
  if (e.launch) return profiles.launch
  if (e.move === 'cleave' || e.reaction === 'fall') return profiles.heavy
  if (e.aerial && e.move) return profiles.chase
  if (e.loss >= 22) return profiles.critical
  return e.loss < 10 ? profiles.graze : profiles.strike
}

// Sample the newest contact from the event tape. A volley is one camera
// impulse, even if several arrows arrive together. Seeking never accumulates it.
export function cameraBeat(events: Cue[], t: number, setting: number) {
  let event: Cue | undefined
  let force = 0,
    recoil = 0
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]
    const age = t - e.t
    if (age < 0) continue
    if (age >= 48) break
    if (!recoil && e.k === 'throw' && age < 15) recoil = -(e.direction ?? 1) * 0.075 * 0.81 ** age
    if (event && e.t !== event.t) continue
    const profile = feedback(e)
    if (profile.force > force) {
      force = profile.force
      event = e
    }
  }
  const gain = [0, 1, 1.32][setting]
  const age = event ? t - event.t : 48
  const impulse = gain * force * smooth(age / 2) * (1 - smooth((age - 2) / 13))
  const weight = event?.gear ? (equipment[event.gear]?.impact?.shake ?? 1) : 1
  const shake = event?.k === 'evade' ? 0 : clamp(gain * force * weight, 0, 1.85) * (1 - smooth(age / 11)) ** 2
  const direction = event?.direction ?? 1
  const x = gain * recoil + direction * (impulse * 0.083 + shake * 0.047 * Math.cos(age * 1.92))
  const y =
    shake * 0.041 * Math.sin(age * 2.1) +
    impulse * (event?.launch ? 0.084 : event?.move === 'cleave' ? -0.04 : 0)
  return { event, x, y, zoom: 1 + 0.04 * impulse }
}
