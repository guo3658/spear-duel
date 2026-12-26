import { equipment } from './arsenal'
import { clamp, Arena, mix, Hero } from './catalog'
import { Cue, dmg } from './game'
import { contact, cut, smooth } from './replay'
import { feedback } from './feedback'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
const noise = (x: number) => Math.abs(Math.sin(x * 34.212 + 11.713) * 6249.19) % 1
export function halo(c: Ctx, x: number, y: number, r: number, color: string, alpha = 1) {
  if (!alpha || r < 1) return
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.23, color + '88')
  g.addColorStop(1, color + '00')
  c.save()
  c.globalAlpha *= alpha
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.restore()
}
function line(c: Ctx, x: number, y: number, u: number, v: number, color: string, w: number) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.stroke()
}
export function glint(c: Ctx, x: number, y: number, r: number, t: number, tone: string) {
  c.save()
  c.translate(x, y)
  c.rotate(t)
  halo(c, 0, 0, r * 1.07, tone, 0.82)
  for (let i = 0; i < 4; i++) {
    const a = i % 2 ? r * 0.5 : r
    c.rotate(Math.PI * 0.5)
    c.beginPath()
    c.moveTo(0, -a)
    c.lineTo(1.76, 0)
    c.lineTo(-1.76, 0)
    c.fillStyle = '#fff7dc'
    c.fill()
  }
  c.restore()
}
// Directional flash, pressure wave and broken guard fragments all start
// at the resolved contact point. Sample by age so that a seek needs no history.
function burst(
  c: Ctx,
  e: Cue,
  d: number,
  r: number,
  life: number,
  tone: string,
  level: number,
  sparks: number
) {
  const { force, angle } = feedback(e)
  if (!force || life > 0.65 || e.k === 'evade' || e.k === 'prop') return
  const fractured = e.broken || e.k === 'break'
  const steel = e.k === 'block'
  const t = clamp(life / (fractured ? 0.65 : 0.47))
  if (t >= 1) return
  const reach = r * (0.3 + 0.65 * force)
  const front = 1 - (1 - t) ** 3
  const fade = (1 - t) ** 2
  c.save()
  c.scale(d, 1)
  c.rotate(angle)
  if (force >= 0.75 || e.release) {
    c.save()
    c.scale(e.release ? 0.5 : steel ? 0.83 : 0.56, 1)
    for (let j = 0; j < (fractured ? 7 : 3); j++) {
      const a = (fractured ? j * 0.9 : j * 2.1) + 0.34 * t
      c.globalAlpha = fade * (e.release || fractured ? 0.96 : 0.66)
      c.lineWidth = clamp(r * 0.031, 2, 6) * (1 - t) * (j % 2 ? 0.45 : 1)
      c.strokeStyle = j % 2 ? '#fffcea' : tone
      c.beginPath()
      c.arc(0, 0, reach * (0.1 + front * (0.55 + 0.13 * (j % 3))), a, a + (fractured ? 0.52 : 1.83))
      c.stroke()
    }
    c.restore()
  }
  if (!e.release) {
    c.globalAlpha = fade
    const length = reach * (0.36 + 0.68 * front)
    const g = c.createLinearGradient(-length, 0, length, 0)
    g.addColorStop(0, tone + '00')
    g.addColorStop(0.43, tone)
    g.addColorStop(0.51, '#fffee6')
    g.addColorStop(1, tone + '00')
    c.fillStyle = g
    for (let i = 0; i < (e.defense ? 2 : 1); i++) {
      c.beginPath()
      c.moveTo(-length, 0)
      c.lineTo(0, -reach * 0.033 * fade)
      c.lineTo(length, 0)
      c.lineTo(0, reach * 0.033 * fade)
      c.fill()
      c.rotate(1.53)
    }
  }
  if (fractured || steel || e.launch || e.aerial || e.move === 'cleave') {
    const count = Math.round((3 + level * 2 + (fractured ? 5 : 0)) * sparks)
    for (let j = 0; j < count; j++) {
      const seed = e.id * 31 + j
      const a = fractured ? TAU * noise(seed) : (noise(seed) - 0.5) * 1.3 + (steel && j % 2 ? Math.PI : 0)
      const len = reach * (0.3 + noise(seed + 15) * 0.75)
      const x = len * Math.cos(a) * front,
        y = len * Math.sin(a) * front
      c.save()
      c.translate(x, y)
      c.rotate(a + (fractured ? t * 6 : 0))
      c.globalAlpha = 1 - t
      c.fillStyle = j % 3 ? tone : '#fffce2'
      const h = clamp(reach * 0.022, 1.5, 6) * (fractured ? 1 : 0.4)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(-h * 1.8, -h)
      c.lineTo(-h * (fractured ? 4 : 13), 0)
      c.lineTo(-h * 2, h * 0.47)
      c.fill()
      c.restore()
    }
  }
  c.restore()
}
export function collision(
  c: Ctx,
  e: Cue,
  hitX: number,
  hitY: number,
  fraction: number,
  r: number,
  m: Arena,
  victim: Hero,
  d: number,
  level: number,
  movie: boolean,
  setting = 1
) {
  const body = e.k in dmg,
    ground = e.k === 'earth' || e.k === 'prop',
    hard = body || ground || e.k === 'block'
  const metal = e.k === 'block' || (body ? ['sky', 'city'].includes(victim.theme) : m.material === 'metal')
  const ink = m.theme === 'ink',
    neon = m.theme === 'city',
    fx = e.gear ? equipment[e.gear]?.impact : undefined,
    profile = feedback(e),
    flare =
      e.broken || e.k === 'break' || e.defense === 'parry' || e.release
        ? profile.tint
        : fx?.color || profile.tint || (neon ? '#64edff' : metal ? '#ffca71' : '#ffab51')
  const life = clamp(fraction)
  if (r <= 0 || !Number.isFinite(r + life)) return
  if (body) r *= 0.65 + profile.force * 0.42
  r *= [0.68, 1, 1.16][setting]
  if (movie && body) r *= e.k === 'head' ? 0.62 : 0.81
  c.save()
  c.translate(hitX, hitY)
  if (setting && !movie) burst(c, e, d, r, life, flare, level, fx?.sparks ?? 1)
  if (e.k === 'evade' || e.defense || e.broken || e.k === 'break') {
    const slip = e.k === 'evade'
    const tone = slip ? '#a1edff' : e.k === 'break' ? '#ff7647' : flare
    c.save()
    c.scale(d, 1)
    c.rotate(slip ? -0.32 : -0.66)
    c.scale(slip ? 1.8 : 1, slip ? 0.34 : 0.82)
    c.strokeStyle = tone
    for (let j = 0; j <= level; j++) {
      const a = j * 2.4 + life
      c.globalAlpha = 0.86 * (1 - life) ** 3
      c.beginPath()
      c.arc(0, 0, r * (0.12 + 0.085 * j + Math.sqrt(life) * 0.72), a, a + (slip ? 2.7 : 1.6))
      c.lineWidth = (j ? 1 : 3) * (1 - life)
      c.stroke()
    }
    c.restore()
    if (!hard) {
      c.restore()
      return
    }
  }
  if (e.k === 'throw') {
    c.scale(d, 1)
    const bow = e.weapon === 'bow'
    for (let i = 0; i < 3 + level * 2; i++) {
      const x = r * (life * 0.82 + noise(i) * 0.42)
      const y = (noise(i + 33) - 0.5) * r * (0.14 + life * 0.49)
      c.globalAlpha = (1 - life) ** 3 * 0.9
      line(c, -x, y, -x + 0.21 * r, y * 0.73, bow ? '#fff3c9' : '#daf9ff', 1.1)
    }
    halo(c, 0, 0, r * 0.32, bow ? '#ffdfa8' : '#b5eaff', (1 - life) ** 4)
    c.restore()
    return
  }
  if ((ground || !hard) && level > 1) {
    const wet = m.material === 'metal'
    c.save()
    c.scale(1, 0.3)
    if (wet) {
      c.strokeStyle = '#b8e9ff'
      c.globalAlpha = 0.51 * (1 - life) ** 2
      c.lineWidth = 1.5
      c.beginPath()
      c.arc(0, 0, r * (0.16 + 0.73 * Math.sqrt(life)), 0, TAU)
      c.stroke()
    } else {
      for (let i = 0; i < level * 2; i++) {
        const n = noise(e.id * 13 + i)
        const x = r * ((n - 0.5) * 1.3 - (ground ? 0 : 0.42 * d)) * Math.sqrt(life)
        const y = -r * life * (0.14 + 0.5 * noise(i + 71))
        halo(c, x, y, r * (0.16 + life * 0.57), ink ? '#cdc6b5' : '#dfa977', 0.44 * (1 - life) ** 2)
      }
    }
    c.restore()
  }
  if (hard) {
    c.save()
    if (life < 0.27) {
      c.globalAlpha = (1 - life / 0.27) ** 2 * (movie && body ? 0.45 : 1)
      c.rotate(ground ? 0 : d * (e.move === 'cleave' ? 1.01 : e.k === 'block' ? -0.64 : -0.14))
      c.scale(1, 0.059)
      halo(c, 0, 0, r * (0.68 + life * 2), flare, 0.83)
    }
    c.restore()
    halo(c, 0, 0, r * 0.57, flare, (1 - life) ** 7)
    halo(c, 0, 0, r * 0.19, '#fff9e9', (1 - life) ** 9)
  }
  // Each particle has its own initial direction, drag, gravity and time to live.
  const count = Math.round(
    (hard ? (metal ? 14 : 9) : 4) *
      (level + 1) *
      (fx?.sparks ?? 1) *
      [0.38, 1, 1.2][setting] *
      (body && profile.force < 0.4 ? 0.6 : 1)
  )
  for (let i = 0; i < count; i++) {
    const k = i + e.id * 11,
      N = noise(k),
      angle =
        ground || !hard
          ? noise(k + 97) * TAU
          : (noise(k + 97) - 0.5) * (metal ? 2.5 : 1.39) +
            (e.variant === 5 && !e.broken ? 0.46 : profile.angle) +
            (i % (metal ? 3 : 6) === 0 ? Math.PI : 0)
    const time = life / (0.43 + 0.57 * noise(k + 14))
    if (time >= 1) continue
    const u = 1 - (1 - time) ** 2.3,
      reach = (0.16 + 0.93 * N) * r
    const X = reach * Math.cos(angle) * d,
      Y = reach * (body || e.k === 'block' ? Math.sin(angle) * 0.8 : -Math.abs(Math.sin(angle)))
    const x = X * u,
      y = Y * u + r * time * time * (hard ? 0.68 : 0.28)
    const shard = ground && !metal && i % 3 !== 0
    c.globalAlpha = clamp((1 - time) * 1.58)
    if (hard && !shard) {
      const trail = Math.min(0.017 + u * 0.78, Math.max(0.012, (1 - time) ** 3 * 0.31))
      const glow = metal || i % 3 !== 0
      if (glow && level >= 2 && i % 2 === 0) halo(c, x, y, 3 + N * 4, flare, 0.48)
      line(
        c,
        x - X * trail,
        y - (Y + r * time * 0.5) * trail,
        x,
        y,
        glow ? '#fff5bb' : ink ? '#33252a' : flare,
        (movie ? (body ? 1.1 : 2.28) : 1.25) * (0.69 + N)
      )
    } else {
      c.save()
      c.translate(x, y)
      c.rotate(time * 8 + angle)
      c.fillStyle = metal ? '#c4f7ff' : shard ? (ink ? '#554e46' : '#704d3c') : '#e1c6a0'
      const R = (movie ? 2 : 1) * (1.23 + N * 3)
      c.globalAlpha *= hard ? 0.89 : 0.46
      c.beginPath()
      if (!shard) c.ellipse(0, 0, R * 0.52, R, angle, 0, TAU)
      else {
        c.moveTo(-R, 0)
        c.lineTo(R * 0.26, -R * 0.67)
        c.lineTo(R, 1)
        c.lineTo(0, R * 0.53)
      }
      c.fill()
      c.restore()
    }
  }
  if (ground && neon && life < 0.51) {
    for (const side of [-1, 1]) {
      c.beginPath()
      c.moveTo(0, 0)
      for (let k = 1; k <= 12; k++)
        c.lineTo(side * k * r * 0.081, (noise(k + Math.floor(life * 18)) - 0.5) * r * 0.096)
      c.strokeStyle = '#69faff'
      c.lineWidth = 1.21
      c.stroke()
    }
  }
  c.restore()
}
export function lens(c: Ctx, w: number, h: number, u: number, hurt: number, now: number, level: number) {
  c.save()
  const movie = u >= 0
  if (movie || hurt > 0) {
    const g = c.createRadialGradient(w / 2, h * 0.48, h * 0.15, w * 0.5, h * 0.48, Math.hypot(w, h) * 0.508)
    g.addColorStop(0, '#08071200')
    g.addColorStop(0.49, '#08071205')
    g.addColorStop(1, movie ? '#080914db' : 'rgba(180,38,18,' + 0.61 * hurt + ')')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
  if (movie) {
    const speed = smooth((u - 0.315) / 0.118) * (1 - smooth((u - 0.554) / 0.13))
    if (speed > 0 && level > 1)
      for (let i = 0; i < level * 12; i++) {
        const phase = (noise(i) + now * 0.00151) % 1,
          a = i * 2.399
        const x = Math.cos(a) * w,
          y = Math.sin(a) * h
        const k = 0.29 + 0.384 * phase
        c.globalAlpha = Math.sin(phase * Math.PI) * 0.246 * speed
        line(
          c,
          w * 0.5 + x * k,
          h * 0.48 + y * k,
          w * 0.5 + x * (k + 0.13),
          h * 0.48 + y * (k + 0.13),
          '#fff4de',
          0.48 + noise(i + 53) * 1.21
        )
      }
    c.globalAlpha = 0.083 * (1 - smooth(Math.abs(u - contact) / 0.018))
    c.fillStyle = '#fff0b5'
    c.fillRect(0, 0, w, h)
    c.globalAlpha = Math.max(
      1 - smooth((u - 0.05) / 0.038),
      smooth((u - 0.963) / 0.04),
      0.48 * (1 - smooth(Math.abs(u - cut) / 0.009))
    )
    c.fillStyle = '#070710'
    c.fillRect(0, 0, w, h)
  }
  c.restore()
}
