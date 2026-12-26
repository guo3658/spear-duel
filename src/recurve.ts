import { Mesh, Vector3, VertexData } from '@babylonjs/core'
import { clamp, mix } from './catalog'

export function bowPoint(t: number) {
  return -0.215 * t * t + 0.095 * t ** 9
}

// The neutral stave has 16 sections per limb. Rotate each by an amount
// that increases along the limb. Segment lengths and riser remain fixed.
const sections = 16,
  step = 0.81 / sections
const rest = Array.from({ length: sections + 1 }, (_, i) => bowPoint(i / sections))
function arc(bend: number) {
  const x = [0],
    y = [0],
    angle = [0]
  for (let i = 1; i <= sections; i++) {
    const t = clamp((i - 3) / 13)
    const a = bend * t * (2 - t),
      dx = rest[i] - rest[i - 1]
    x.push(x[i - 1] + Math.cos(a) * dx - Math.sin(a) * step)
    y.push(y[i - 1] + Math.sin(a) * dx + Math.cos(a) * step)
    angle.push(a)
  }
  return { x, y, angle }
}
const reference = 2 * Math.hypot(0.27 + bowPoint(1), 0.81)
const poses = Array.from({ length: 129 }, (_, i) => arc((i - 12) / 182))
export function stringLength(x: number, y: number, dx: number, dy: number, dz: number) {
  return Math.hypot(x - dx, y - dy, dz) + Math.hypot(x - dx, y + dy, dz)
}
export function recurve(bow: Mesh) {
  const src = Float32Array.from(bow.getVerticesData('position')!),
    dst = src.slice()
  const normal = new Float32Array(src.length)
  bow.setVerticesData('position', dst, true)
  bow.setVerticesData('normal', bow.getVerticesData('normal')!, true)
  const indices = bow.getIndices()!
  let last = -1
  return (delta: Vector3, angle: number, vibration: number) => {
    const dx = Math.cos(angle) * delta.x + Math.sin(angle) * delta.y
    const dy = -Math.sin(angle) * delta.x + Math.cos(angle) * delta.y
    // Bracket an inextensible string with the measured draw hand. No
    // history buffer is needed when the movie seeks to a sub-tick.
    let l = 12,
      r = poses.length - 1
    const span = (i: number) => stringLength(poses[i].x[16], poses[i].y[16], dx, dy, delta.z)
    while (l + 1 < r) {
      const i = (l + r) >> 1
      if (span(i) > reference) l = i
      else r = i
    }
    const row = clamp(
      l + clamp((span(l) - reference) / Math.max(1e-6, span(l) - span(r))) + vibration,
      0,
      poses.length - 1.000001
    )
    const lo = Math.floor(row),
      a = poses[lo],
      b = poses[lo + 1]
    const blend = (key: 'x' | 'y' | 'angle', i: number) => mix(a[key][i], b[key][i], row - lo)
    if (last !== row) {
      const px = a.x.map((_, i) => blend('x', i)),
        py = a.y.map((_, i) => blend('y', i))
      for (let k = 0; k < src.length; k += 3) {
        const v = clamp(Math.abs(src[k + 1]) / step, 0, 15.999999),
          i = Math.floor(v),
          f = v - i
        const s = Math.sign(src[k + 1])
        const offset = src[k] - mix(rest[i], rest[i + 1], f)
        const alpha = mix(blend('angle', i), blend('angle', i + 1), f)
        dst[k] = mix(px[i], px[i + 1], f) + Math.cos(alpha) * offset
        dst[k + 1] = s * (mix(py[i], py[i + 1], f) + Math.sin(alpha) * offset)
      }
      VertexData.ComputeNormals(dst, indices, normal)
      bow.updateVerticesData('position', dst, true)
      bow.updateVerticesData('normal', normal)
      last = row
    }
    return {
      x: blend('x', 16),
      y: blend('y', 16),
      arc: { x: a.x.map((_, i) => blend('x', i)), y: a.y.map((_, i) => blend('y', i)) },
    }
  }
}
