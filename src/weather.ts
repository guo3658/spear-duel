import { Arena, Point, ground } from './catalog'
import { halo } from './impact'
type Context = CanvasRenderingContext2D
const tau = Math.PI * 2
function glow(c: Context, x: number, y: number, size: number, hue: string, energy: number) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  halo(c, x, y, size, hue, energy * 0.46)
  halo(c, x, y, size * 0.312, hue, energy * 0.58)
  c.translate(x, y)
  c.scale(1, 0.085)
  halo(c, 0, 0, size * 0.893, hue, energy * 0.53)
  c.restore()
}
function mist(c: Context, w: number, h: number, t: number, sz: number, cloud: boolean) {
  c.save()
  for (let j = 0; j < 9; j++) {
    const x = w * (((j * 0.327 + t * 0.000027 * (1 + (j % 3))) % 1) * 1.86 - 0.43)
    const y = h * (0.872 + Math.sin(j * 0.74 + t * 0.00037) * 0.102)
    c.save()
    c.translate(x, y)
    c.scale(1, 0.132 + 0.124 * Math.sin(j) ** 2)
    halo(c, 0, 0, sz * (3.7 + 0.39 * Math.cos(j)), cloud ? '#ffe5c5' : '#c5d7e0', 0.17)
    c.restore()
  }
  c.restore()
}
export function weather(
  c: Context,
  m: Arena,
  w: number,
  h: number,
  sz: number,
  now: number,
  level: number,
  xy: (x: number, y: number) => Point,
  movie: boolean,
  faces: Point[] = []
) {
  const ink = m.theme === 'ink',
    rain = m.material === 'metal',
    gold = m.theme === 'sky',
    sun = m.theme === 'sun'
  c.save()
  if (!movie && level >= 2) {
    if (ink || gold) mist(c, w, h, now, sz, gold)
    for (const dir of [-1, 1]) {
      const X = dir * 7.22
      if (ink) {
        for (let j = 0; j < 3; j++) {
          const u = dir * (3.92 + j * 1.16),
            [x, y] = xy(u, ground(m, u) - 1.043)
          glow(c, x, y, 0.568 * sz, '#ff7229', 0.84 + 0.11 * Math.sin(j + now * 0.005))
        }
      } else if (sun) {
        const [x, y] = xy(X, 2.44)
        glow(c, x, y, sz * 1.23, '#ffe0b1', 0.87 + Math.sin(now * 0.006) * 0.07)
      } else if (rain) {
        const [x, y] = xy(X, ground(m, X) + 2.51)
        glow(c, x, y, sz * 0.492, '#ff6053', Math.max(0, Math.cos(now * 0.004)) ** 3)
      }
    }
    if (rain || gold)
      for (let j = -7; j <= 7; j++) {
        const X = (gold ? 0.945 : 1.203) * j,
          [x, y] = xy(X, ground(m, X))
        const flicker = 0.52 + 0.21 * Math.sin(j * 3 + now * 0.0021)
        glow(c, x, y + (gold ? 0.689 : 0.817) * sz, 0.546 * sz, gold ? '#ffce79' : m.edge, flicker)
        if (rain) {
          c.save()
          c.translate(x, y)
          c.rotate(-Math.atan2(ground(m, X + 0.125) - ground(m, X - 0.125), 0.25))
          c.scale(1, 0.093)
          halo(c, 0, 0, sz * 0.631, j % 2 ? m.edge : '#a8dfff', flicker * 0.43)
          c.restore()
        }
      }
  }
  for (let i = 0; i < (rain ? 51 : ink ? 10 : 19) * level; i++) {
    const t = i * 1.796 + now * (0.00132 + 0.00057 * (i % 5)),
      sway = ink ? 17 * Math.cos(t * 0.43) : 0
    const z = 0.427 + (i % 9) * 0.107
    const x = ((i * 137.49 + now * (rain ? -0.063 : 0.029) * z + w * 2000) % (w + 60)) + sway - 30
    const y = ((i * i * 51 + now * (rain ? 0.697 : ink ? 0.031 : 0.016) * z) % (h + 42)) - 21
    c.save()
    c.translate(x, y)
    // Feather out foreground petals and rain across close-up eyes.
    let opacity = movie ? 0.38 : 0.72
    for (const [cx, cy] of faces) {
      const r = Math.hypot((x - cx) / (0.23 * h), (y - cy) / (0.31 * h))
      if (r < 1.4) opacity *= Math.max(0, (r - 0.68) / 0.72)
    }
    c.globalAlpha = opacity * z
    if (ink) {
      c.rotate(0.68 * Math.cos(t * 0.51))
      c.scale(z * (0.86 + 0.61 * Math.sin(t)), z)
      c.fillStyle = i % 3 ? '#993122' : '#ce562c'
      c.beginPath()
      c.moveTo(0, -5)
      c.lineTo(1, -1.5)
      c.lineTo(3.9, -2)
      c.lineTo(2, 0.5)
      c.lineTo(4, 2)
      c.lineTo(0.2, 2.6)
      c.lineTo(-4, 2)
      c.lineTo(-2, 0.5)
      c.lineTo(-3.5, -2.3)
      c.lineTo(-1, -1.5)
      c.closePath()
      c.fill()
      c.fillRect(-0.28, 2, 0.57, 2.4)
    } else if (rain) {
      c.strokeStyle = '#caf0ff88'
      c.lineWidth = 0.69 * z
      c.beginPath()
      c.moveTo(1 * z, -11 * z)
      c.lineTo(-z, 10 * z)
      c.stroke()
    } else {
      if (gold && i % 3 === 0) halo(c, 0, 0, z * 6, '#ffe799', 0.8)
      c.rotate(t)
      c.fillStyle = i % 4 ? '#ffedc0' : '#fff'
      c.fillRect(-0.74 * z, -2 * z, 1.5 * z, 3.6 * z)
    }
    c.restore()
  }
  c.restore()
}
