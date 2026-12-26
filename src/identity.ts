import { volume } from './volume.generated'
import { width as W, height as H, relief } from './relief.generated'
import { clamp, mix } from './catalog'

const depth = new Int16Array(Uint8Array.from(atob(volume), (c) => c.charCodeAt(0)).buffer)
const scan = new Int16Array(Uint8Array.from(atob(relief), (c) => c.charCodeAt(0)).buffer)
// Per-face landmarks on the albedo tiles. A single shared facial projection
// would put eyelids across the brows and flatten different mouth widths.
export const identity = [
  // centre, eye height, pupillary span, nose tip, lips, orbital tilt, jaw, chin, brow depth, nose, eye scale, cheek
  [0.508, 0.228, 0.24, 0.589, 0.797, 0.092, -0.036, 0.004, 0.002, 0.001, 0.947, 0.002],
  [0.509, 0.237, 0.244, 0.541, 0.758, 0.015, 0.063, -0.003, -0.002, -0.004, 1.04, 0.007],
  [0.507, 0.207, 0.248, 0.585, 0.776, 0.015, -0.025, 0.002, 0.0001, -0.001, 1.055, 0.004],
  [0.508, 0.242, 0.251, 0.571, 0.806, 0.126, -0.089, 0.002, -0.004, -0.003, 1.088, 0.002],
  [0.507, 0.223, 0.245, 0.568, 0.783, 0.063, 0.012, 0.003, 0.001, -0.001, 0.972, 0.003],
]
const bell = (d: number, r: number) => Math.exp(-((d / r) ** 2))
export function shape(v: number[], id: number) {
  const [x, y, z] = v,
    a = Math.abs(z)
  const [, , , , , slope, jaw, chin, brow, nose, size, cheek] = identity[id]
  const front = clamp((x - 0.039) / 0.061)
  const orbit = bell(y - 0.012, 0.034) * bell(a - 0.047, 0.033) * front
  const mandible = clamp((-y - 0.041) / 0.078) * clamp((x + 0.054) / 0.101)
  const temple = bell(y + 0.02, 0.039) * bell(a - 0.065, 0.037) * front
  const bridge = bell(y + 0.031, 0.042) * bell(z, 0.02) * front
  v[0] +=
    front *
    (brow * bell(y - 0.045, 0.02) * bell(a - 0.044, 0.041) +
      nose * bridge +
      cheek * temple +
      chin * bell(z, 0.034) * bell(y + 0.139, 0.024))
  v[1] +=
    orbit * ((y - 0.012) * (size - 1) + (a - 0.048) * slope) + bridge * [0, 0.006, -0.004, 0.003, -0.002][id]
  v[2] +=
    z *
    (jaw * mandible +
      orbit * (size - 1) * 0.49 +
      bridge * [-0.035, 0.09, -0.043, -0.085, 0.123][id] +
      temple * [0.008, 0.034, 0.006, 0.012, 0.018][id])
  // A small asymmetric lip corner and a slightly different resting brow.
  v[1] +=
    front *
    (bell(y + 0.09, 0.019) * bell(a - 0.032, 0.018) * [0.0006, 0.003, -0.001, 0.002, -0.0019][id] +
      Math.sign(z) * bell(y - 0.038, 0.015) * 0.0012)
}
// Sample a real scan in a common jaw/eyes/nose coordinate frame. Preserve
// the animated topology and the character's own feature proportions.
export function register(z: number, y: number, eye: number, nose: number, lip: number) {
  const sy =
    y > 0.012
      ? 1.63 + (y - 0.012) * 10.4
      : y > nose
        ? mix(1.097, 1.63, (y - nose) / (0.012 - nose))
        : y > lip
          ? mix(0.404, 1.097, (y - lip) / (nose - lip))
          : 0.404 + (y - lip) * 12.76
  const sx = (z / eye) * 0.565
  const half = 1.245 - 0.402 * clamp((1.15 - sy) / 1.78)
  const X = clamp(0.5 + sx / (2 * half), 0.0001, 0.9999) * (W - 1),
    Y = clamp((sy + 0.63) / 3.69, 0.0001, 0.9999) * (H - 1)
  const j = Math.floor(X),
    k = Math.floor(Y)
  const read = (i: number) => {
    const a = (k * W + j) * 3 + i,
      b = a + W * 3
    return mix(mix(scan[a], scan[a + 3], X - j), mix(scan[b], scan[b + 3], X - j), Y - k)
  }
  const fade = clamp((1 - Math.abs(sx) / half) * 5) * clamp((sy + 0.63) * 5)
  const m = k * W + j
  const face = mix(mix(depth[m], depth[m + 1], X - j), mix(depth[m + W], depth[m + W + 1], X - j), Y - k)
  return [read(0) * 0.00001 * fade, read(1) / 30000, read(2) / 30000, face * 0.00001, fade]
}
