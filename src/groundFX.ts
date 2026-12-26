import { Arena, clamp, ground, Point } from './catalog'
import { Field, grounds, pulseGap, warning } from './grounds'

// Draw from the same simulation clock as the fighters, including replay scrubbing.
export function drawField(
  c: CanvasRenderingContext2D,
  m: Arena,
  zone: Field,
  time: number,
  size: number,
  project: (x: number, y: number) => Point,
  detail: number,
  intensity: number,
  marker?: string
) {
  const age = time - zone.t,
    theme = m.theme
  const { radius: r, color, duration } = grounds[theme]
  if (age < 0 || (!marker && age >= duration)) return
  const electric = theme === 'city',
    wave = theme === 'dock',
    gold = theme === 'sky',
    wind = theme === 'sun'
  const strike = warning + (electric ? clamp(Math.floor((age - warning) / pulseGap), 0, 2) * pulseGap : 0)
  const pulse = age - strike
  const flash = pulse >= 0 && !gold && !wind && !wave ? clamp(1 - pulse / 19) : 0
  const at = (dx: number, rise = 0) => {
    const x = zone.x + dx
    return project(x, ground(m, x) + rise + 0.025)
  }
  const line = (points: Point[], width: number, ink: string) => {
    c.beginPath()
    c.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i])
    c.strokeStyle = ink
    c.lineWidth = Math.max(1, size * width)
    c.stroke()
  }
  c.save()
  c.globalAlpha = marker ? 1 : clamp((duration - age) / 16) * clamp((age + 3) / 12)
  const floor = Array.from({ length: 49 }, (_, i) => at(r * (i / 24 - 1)))
  line(floor, 0.115, color + '44')
  line(floor, 0.025, color)
  for (const side of [-1, 1]) {
    const end = r * side
    line([at(end - side * 0.12, 0.11), at(end), at(end, 0.26)], 0.027, color)
    if (wind || wave) {
      if (wave && side !== zone.direction) continue
      for (let n = 0; n < 6; n++) {
        const x = side * r * ((((n + age / 24) % 6) / 6) * (wave ? 2 : 1) - (wave ? 1 : 0))
        line([at(x - side * 0.1, 0.12), at(x, 0.045), at(x - side * 0.1, -0.03)], 0.024, color)
      }
    } else if (!gold && age < warning + (electric ? 2 * pulseGap : 0)) {
      const progress = age < warning ? age / warning : ((age - warning) % pulseGap) / pulseGap
      const x = end * (1 - progress)
      line([at(x, 0.02), at(x, 0.22)], 0.039, '#fffadf')
    }
  }
  if (gold) {
    const [x, y] = at(0)
    if (marker) {
      const halo = c.createLinearGradient(x, y - size * 0.7, x, y)
      halo.addColorStop(0, marker + '00')
      halo.addColorStop(1, marker + '66')
      c.fillStyle = halo
      c.fillRect(x - r * size, y - size * 0.7, r * size * 2, size * 0.7)
      for (const dx of [-r, r]) {
        line([at(dx), at(dx, 0.6)], 0.032, '#ffefb3')
        line(
          [at(dx, 0.57), at(dx - 0.075, 0.68), at(dx, 0.79), at(dx + 0.075, 0.68), at(dx, 0.57)],
          0.03,
          '#ffdd83'
        )
      }
    }
    for (const scale of [1, 0.88, 0.48]) {
      c.beginPath()
      c.ellipse(x, y, r * size * scale, size * 0.18 * scale, 0, 0, 2 * Math.PI)
      c.strokeStyle = color
      c.lineWidth = Math.max(1, size * 0.014)
      c.stroke()
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + age / 96
      const dx = Math.cos(a) * r,
        dy = Math.sin(a) * 0.18
      line([at(dx * 0.68, dy * 0.68), at(dx * 0.86, dy * 0.86)], 0.022, '#fff7d5')
    }
  }
  if (wave && age >= warning) {
    for (let j = 0; j < 3; j++) {
      const crest = floor.map((_, i) =>
        at(r * (i / 24 - 1), 0.045 + j * 0.055 + 0.052 * Math.sin(i * 0.74 - age * 0.18 * zone.direction + j))
      )
      line(crest, 0.09, '#488aff40')
      line(crest, 0.018, '#d6fbffb0')
    }
  }
  if (electric) {
    const height = 0.09 + flash * (intensity ? 0.75 : 0.24)
    const arc = floor.map((_, i) =>
      at(r * (i / 24 - 1), height * (0.52 + 0.48 * Math.sin(i * 174.13 + Math.floor(age / 3) * 31)))
    )
    line(arc, 0.059, color + '77')
    line(arc, 0.014, '#ffffffcc')
  }
  if (theme === 'ink' && flash) {
    for (const side of [-1, 1]) {
      const front = side * r * Math.sqrt(1 - flash)
      for (let n = 0; n < 3; n++) {
        const edge = front * (1 - n * 0.19)
        line(
          [at(edge - side * 0.39, 0.03), at(edge, 0.12), at(edge + side * 0.12, 0.24 + n * 0.08)],
          0.036,
          '#ffefd2'
        )
      }
      if (detail > 0 && intensity)
        for (let n = 0; n < 17; n++) {
          const x = (side * r * (n + 0.5)) / 17
          const y = 4 * flash * (1 - flash) * (0.17 + 0.49 * Math.sin(n * 8.77) ** 2)
          line([at(x, y), at(x + side * 0.052, y + 0.04)], 0.068, '#554438')
          line([at(x, y + 0.03), at(x + side * 0.052, y + 0.07)], 0.015, color)
        }
    }
  }
  if (detail > 0 && intensity) {
    c.globalCompositeOperation = 'lighter'
    for (let n = 0; n < (detail > 1 ? 36 : 14); n++) {
      const u = (age / 50 + n * 0.381) % 1
      const x = r * Math.sin(n * 13.45),
        y = u * (gold ? 0.82 : flash ? 1.12 : 0.22)
      const d = wind ? Math.sign(x) : wave ? zone.direction : 0
      line([at(x, y), at(x + d * 0.23, y + (d ? 0 : 0.07))], 0.016, color + '99')
    }
  }
  c.restore()
}
