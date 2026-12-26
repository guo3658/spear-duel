import { moves, smooth, swing } from './arsenal'
import { clamp, type Point } from './catalog'
import { type Cue, type Fighter, type Frame, dmg } from './game'
import { glint, halo } from './impact'
import { feedback } from './feedback'
import { schoolOf, ultimate } from './spirit'

type Ink = CanvasRenderingContext2D

// Hold just the striking arm and the first recoil pose. Movement, inputs,
// projectile spawning and the match clock continue on the authoritative frame.
export function impactPose(frame: Frame, events: Cue[], setting = 1) {
  if (!setting) return frame
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]
    const elapsed = frame.t - e.t
    if (elapsed >= 10) break
    if (elapsed < 0 || !(e.k in dmg)) continue
    const ticks = feedback(e).hold
    const hold = ticks && Math.min(5, ticks + setting - 1)
    if (!hold) return frame
    const delay = Math.min(hold, elapsed) * (1 - smooth((elapsed - hold) / (10 - hold)))
    if (!delay) return frame
    const p = frame.p.map((f, j) => {
      if (j === e.i && e.move && f.action === e.shot && f.action && f.stoppedAt < 0 && !f.recovery)
        return { ...f, age: Math.max(0, f.age - delay / f.tempo) }
      if (j !== e.i && f.contactTick === e.t && f.hit > 0) return { ...f, hit: Math.min(16, f.hit + delay) }
      return f
    })
    return { ...frame, p }
  }
  return frame
}

// Projected coordinates, shared by the rotating preview, side view and replay.
// The outer edge is anchored at the tip after IK and weapon separation.
export function edgeLight(c: Ink, p: Fighter, tip: Point, grip: Point, level: number, setting = 1) {
  const dx = tip[0] - grip[0],
    dy = tip[1] - grip[1]
  const r = Math.hypot(dx, dy)
  if (r < 3 || !Number.isFinite(r)) return
  const { wind, active } = moves[p.strike]
  const u = (p.age - wind + 3) / (active + 3)
  const strength =
    (p.guard ? 0.56 : p.action ? smooth(u * 4) * (1 - smooth((u - 0.68) * 2.1)) : 0) * (setting ? 1 : 0.54)
  if (!strength) return
  c.save()
  c.translate(...grip)
  c.rotate(Math.atan2(dy, dx))
  c.globalAlpha = strength
  const gold = p.strike === 'cleave' || p.art === 8
  const tone =
    p.art === ultimate
      ? schoolOf(p.id).color
      : p.guard
        ? '#67ddff'
        : p.art && p.variant === 3
          ? '#8cffd4'
          : gold
            ? '#ffbd60'
            : p.weapon === 'saber'
              ? '#ffe3a4'
              : p.weapon === 'knife'
                ? '#c1caff'
                : '#a4eaff'
  if ((p.weapon === 'saber' || (p.art && p.variant >= 2)) && !p.guard) {
    // Re-sample this move's angle. No frame history survives a seek or a cut.
    const tilt = swing(p).tilt
    const sweep = clamp(
      (swing({ ...p, age: Math.max(0, p.age - (4 + 3 * setting)) }).tilt - tilt) * -p.actionDir,
      -2.25,
      2.25
    )
    const count = level === 1 ? 12 : 32
    if (p.weapon === 'saber' && setting && Math.abs(sweep) > 0.32) {
      // The broad back and clipped tip distinguish a saber from a thrust.
      // Fade the steel before the edge, leaving the real blade readable.
      const echoes = level > 1 ? setting + 1 : 1
      for (let i = echoes; i > 0; i--) {
        const u = i / (echoes + 1)
        c.save()
        c.rotate(sweep * u)
        c.scale(r * (1 - 0.22 * u * u), r)
        c.globalAlpha = strength * (0.32 - 0.25 * u)
        c.fillStyle = tone
        c.beginPath()
        c.moveTo(0.18, 0)
        c.quadraticCurveTo(0.66, -0.09, 1, 0)
        c.lineTo(0.92, 0.09)
        c.quadraticCurveTo(0.72, 0.032, 0.18, 0.024)
        c.fill()
        c.restore()
      }
    }
    const light = c.createRadialGradient(0, 0, 0.59 * r, 0, 0, r)
    light.addColorStop(0, '#ffe6b600')
    light.addColorStop(0.68, tone + '54')
    light.addColorStop(0.96, tone + 'c0')
    light.addColorStop(1, '#fffde2ef')
    c.fillStyle = light
    // A continuous tapered ribbon avoids a comb of anti-aliased segment edges.
    for (const width of [0.39, 0.012]) {
      c.beginPath()
      for (let i = 0; i <= 2 * count; i++) {
        const t = 1 - Math.abs(i / count - 1),
          a = t * sweep
        const radius = r * (1 - 0.22 * t * t - (i > count ? width * (1 - t) : 0))
        c.lineTo(Math.cos(a) * radius, Math.sin(a) * radius)
      }
      c.closePath()
      if (width < 0.02) c.fillStyle = '#fffff1c0'
      c.fill()
    }
    // Short, offset streaks along the same swept edge. Never extend past
    // the current tip or carry a previous weapon into a new action.
    if (setting && Math.abs(sweep) > 0.16) {
      for (let j = 0; j < level + setting; j++) {
        const width = 1 - 0.058 * j
        c.strokeStyle = j ? tone : '#fffce6'
        c.lineWidth = j ? 1.1 : clamp(r * 0.016, 1.4, 4)
        c.globalAlpha = strength * (0.86 - j * 0.14)
        c.beginPath()
        for (let i = 0; i <= count; i++) {
          const t = 0.04 * j + (i / count) * (1 - j * 0.13)
          const angle = t * sweep
          const reach = r * (width - 0.22 * t * t)
          c.lineTo(reach * Math.cos(angle), reach * Math.sin(angle))
        }
        c.stroke()
      }
    }
  }
  if (setting && !p.guard && p.weapon !== 'saber' && p.variant !== 3) {
    const streak = c.createLinearGradient(-0.42 * r, 0, r, 0)
    streak.addColorStop(0, tone + '00')
    streak.addColorStop(0.65, tone + '66')
    streak.addColorStop(1, '#fffbea')
    c.strokeStyle = streak
    for (const side of [-1, 1]) {
      c.globalAlpha = strength * 0.78
      c.lineWidth = clamp(r * 0.015, 1, 3)
      c.beginPath()
      c.moveTo(-0.42 * r, side * 0.14 * r)
      c.quadraticCurveTo(0.68 * r, side * 0.09 * r, r, 0)
      c.stroke()
    }
  }
  c.globalAlpha = strength
  const g = c.createLinearGradient(0.19 * r, 0, r, 0)
  g.addColorStop(0, tone + '00')
  g.addColorStop(0.79, tone + 'ba')
  g.addColorStop(1, '#ffffff')
  c.strokeStyle = g
  c.lineWidth = clamp(r * 0.013, 1.3, 4)
  for (const side of [-1, 1]) {
    c.beginPath()
    c.moveTo(0.19 * r, 0)
    c.quadraticCurveTo(0.72 * r, side * r * (p.weapon === 'spear' ? 0.109 : 0.033), r, 0)
    c.stroke()
  }
  glint(c, r, 0, clamp(r * 0.13, 6, 32), -0.28, tone)
  c.restore()
}

export function wake(
  c: Ink,
  kind: Fighter['weapon'],
  age: number,
  at: (seconds: number) => Point,
  level: number,
  setting = 1,
  color?: string
) {
  const knife = kind === 'knife',
    arrow = kind === 'bow'
  const duration = Math.min(age / 60, (knife ? 0.077 : arrow ? 0.123 : 0.16) * (0.68 + setting * 0.32))
  if (!(duration > 0)) return
  const [x, y] = at(0),
    [tx, ty] = at(-duration)
  const len = Math.hypot(tx - x, ty - y)
  if (!Number.isFinite(len) || len < 1) return
  const angle = Math.atan2(y - ty, x - tx)
  const pulse = knife ? Math.cos(age * 0.76) ** 6 : 0
  const tone = color ?? (arrow ? '#ffdf98' : knife ? '#b6d0ff' : '#a7edff')
  const width = clamp(len * 0.033, 1.4, 8)
  const g = c.createLinearGradient(tx, ty, x, y)
  g.addColorStop(0, tone + '00')
  g.addColorStop(0.7, tone + '83')
  g.addColorStop(1, '#fffff2e8')
  c.save()
  c.strokeStyle = g
  const samples = level === 1 ? 4 : 10
  const points = Array.from({ length: samples + 1 }, (_, j) => at(-duration * (1 - j / samples)))
  for (const lane of level === 1 || !setting ? [0] : [0, 1, -1]) {
    c.lineWidth = lane ? 1 : width * (arrow ? 0.55 : 0.85)
    c.globalAlpha = lane ? 0.68 : knife ? 0.94 : 0.59
    c.beginPath()
    for (const [i, [px, py]] of points.entries()) {
      const u = i / samples
      const offset =
        lane *
        width *
        (1 - u) *
        (knife ? 3.5 * Math.sin(age * 0.76 + u * 6) : arrow ? 2.4 * Math.cos(age * 0.37 + u * 5) : 4.3)
      c.lineTo(px - Math.sin(angle) * offset, py + Math.cos(angle) * offset)
    }
    c.stroke()
  }
  c.globalAlpha = 1
  if (arrow) halo(c, x, y, width * 2.8, tone, 0.62)
  else
    glint(
      c,
      x,
      y,
      clamp(width * (knife ? 2 + 4 * pulse : 3.8), 5, 27),
      angle + (knife ? age * 0.76 : 0),
      tone
    )
  c.restore()
}

// Two tapering strokes spread from the feet. Use the event origin and
// simulation time, so the tell survives a dropped frame or late packet.
export function flourish(
  c: Ink,
  x: number,
  y: number,
  sz: number,
  age: number,
  d: number,
  color: string,
  setting: number
) {
  const u = age / 26
  if (u < 0 || u >= 1) return
  c.save()
  c.translate(x, y)
  c.scale(d * sz, sz)
  c.globalAlpha = (setting ? 0.86 : 0.39) * (1 - smooth(u))
  c.strokeStyle = color
  c.fillStyle = color
  const radius = 0.35 + 1.24 * (1 - (1 - u) ** 3)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.lineWidth = 0.024
    c.beginPath()
    c.ellipse(0, 0, radius, 0.225 * radius, 0, -1.1, 1.5)
    c.stroke()
    c.beginPath()
    c.moveTo(-0.12, 0.04)
    c.quadraticCurveTo(0.8 * radius, 0.2 * radius, radius, -0.48 * radius)
    c.quadraticCurveTo(0.76 * radius, 0.06 * radius, -0.12, 0.04)
    c.fill()
    if (setting)
      for (let j = 1; j <= 3 + setting; j++) {
        const a = radius * (0.32 + j * 0.127),
          b = -u * (0.4 + ((j * 7) % 5) * 0.41)
        c.beginPath()
        c.moveTo(a, b)
        c.lineTo(a + 0.05, b - 0.14)
        c.lineTo(a + 0.036, b - 0.03)
        c.fill()
      }
    c.restore()
  }
  c.restore()
}
