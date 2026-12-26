import { Color3, TransformNode, VertexData } from '@babylonjs/core'
import { clamp, mix, Hero } from './catalog'
import { smooth, Weapon } from './arsenal'
import { pigment, Surface } from './sculpt'
import { refine } from './refine'
import data from './geometry.generated'

const unpack = (s: string) => new Int16Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer)
const raw = unpack(data.hand.coords)
const joints = data.hand.joints
const base = Array.from({ length: raw.length / 3 }, (_, i) =>
  [raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]].map((x) => x * 0.0001)
)
const { out, fg } = refine(base, unpack(data.handFaces))
// Register each fingertip against the three phalanges from the source rig.
// Bend around the handle in palm coordinates. The four fingers have different
// effective arc lengths, and the thumb opposes them on a separate path.
function register([x, y, z]: number[]) {
  let low = Infinity,
    finger = 0,
    distance = 0,
    depth = 0,
    drift = 0
  for (let f = 0; f < 5; f++) {
    const chain = joints[f]
    let s = 0
    for (let k = 0; k < 3; k++) {
      const [X, Y, Z] = chain[k],
        next = chain[k + 1]
      const a = next[0] - X,
        b = next[1] - Y,
        c = next[2] - Z,
        L = Math.hypot(a, b, c)
      const u = clamp(((x - X) * a + (y - Y) * b + (z - Z) * c) / (L * L))
      const dx = x - X - a * u,
        dy = y - Y - b * u,
        dz = z - Z - c * u
      const d = dx * dx + dy * dy + dz * dz
      if (d < low) {
        low = d
        finger = f
        distance = s + u * L
        depth = (b * dz - c * dy) / Math.hypot(b, c)
        drift = X + a * u - chain[0][0]
      }
      s += L
    }
  }
  const influence = smooth((distance + 0.002) / 0.026) * smooth((0.031 - Math.sqrt(low)) / 0.014)
  const opposition =
    finger === 0 ? smooth((distance + 0.003) / 0.035) * smooth((0.036 - Math.sqrt(low)) / 0.018) : 0
  const origin = finger === 0 ? 0 : joints[finger][0][1]
  return { finger, x, y, z, opposition, drift, origin, depth, influence, distance }
}
const weights = out.map(register)
// Diffuse just the thumb blend across its web. Adjacent vertices on
// opposite sides of the palm must not follow disjoint bone transforms.
const adjacent = weights.map(() => new Set<number>())
for (let i = 0; i < fg.length; i += 3)
  for (let j = 0; j < 3; j++) {
    const a = fg[i + j],
      b = fg[i + ((j + 1) % 3)]
    adjacent[a].add(b)
    adjacent[b].add(a)
  }
for (let pass = 0; pass < 7; pass++) {
  const smooth = weights.map(({ opposition: v }, i) => {
    let sum = 0
    for (const n of adjacent[i]) sum += weights[n].opposition
    return mix(v, sum / (adjacent[i].size || 1), 0.75)
  })
  weights.forEach((w, i) => (w.opposition = smooth[i]))
}
type Hold = Weapon | 'loose' | 'draw'
const radii = { saber: 0.0245, knife: 0.0245, spear: 0.0252, bow: 0.0356, draw: 0.011, loose: 0.024 }
const cached = new Map<Hold, Float32Array[]>()
const count = 12
// Precompute shared key shapes once. Each hand independently samples five
// channels. Normals follow the final curved surfaces, including nail beds.
function shapes(k: Hold) {
  if (cached.has(k)) return cached.get(k)!
  const r = radii[k]
  const blade = k === 'knife' || k === 'saber'
  const rows = Array.from({ length: count + 1 }, (_, j) => {
    const posed = new Float32Array(out.length * 3),
      o = j / count,
      fold = 1 - o
    for (let i = 0; i < out.length; i++) {
      const { x, y, z, finger: f, influence: w, drift, distance: d, origin, depth, opposition } = weights[i]
      const s = mix(y, origin + d, w)
      const t = mix(z - 0.455 * Math.max(0, y), depth, w)
      const off = clamp(t, -0.02, 0.019)
      const R = r + 0.011
      const start = 0.45 + (origin / R) * 0.52
      const progress = Math.max(0, s - origin)
      const bend = progress / R
      const a = start * fold
      const b = bend * fold
      // Capsule around the grip. Preserve the length of each centreline as
      // the distal joint opens, avoiding the straight chord through a hilt.
      const arc = fold > 0.0001 ? R / fold : 0
      let Y = R * Math.sin(a) + (fold > 0.0001 ? arc * (Math.sin(a + b) - Math.sin(a)) : progress)
      let Z = R * Math.cos(a) + (fold > 0.0001 ? arc * (Math.cos(a + b) - Math.cos(a)) : 0)
      Y += Math.min(0, s - origin) + origin * o
      Y -= off * Math.sin(a + b)
      Z -= off * Math.cos(a + b)
      let X = 0.006 + x - 0.75 * w * drift * fold
      if (opposition) {
        const v = clamp(d / 0.082)
        const angle = -0.76 - v * 1.86
        const wide = R + 0.008 - clamp(depth, -0.01, 0.01)
        X = mix(X, mix(0.046 - 0.032 * v + 0.36 * (x - 0.048), x + 0.004, o), opposition)
        Y = mix(Y, mix(wide * Math.sin(angle), y + 0.005, o), opposition)
        Z = mix(Z, mix(wide * Math.cos(angle), 0.026 - z, o), opposition)
      }
      // Keep the pommel side of the index knuckle behind the crossguard.
      if (blade) X = Math.min(0.072, X)
      if (k === 'bow') X = clamp(X, -0.087, 0.084)
      const l = Math.hypot(Y, Z)
      const radius = blade && X > 0.038 ? 0.036 : k === 'bow' ? r + 0.007 * smooth((X - 0.006) / 0.022) : r
      if (l < radius + 0.004) {
        const push = (radius + 0.004 - l) ** 2 / 0.016
        const scale = (l + (l < radius - 0.004 ? radius - l : push)) / Math.max(0.0001, l)
        Y *= scale
        Z *= scale
      }
      if (k === 'draw') {
        // The bowstring rests at the fingertip crease. Keep the arrow
        // channel free between index and middle finger.
        X += 0.008 * (f === 1 ? 1 : f === 2 ? -1 : 0) * w
        const lead = clamp((s - 0.038) / 0.046)
        const hook = (1.95 - 0.87 * o) * lead
        Y = -0.04 + Math.min(0, s - 0.038) + (0.031 - off) * Math.sin(hook)
        Z = (0.031 - off) * Math.cos(hook)
        Y = Math.min(Y, -0.005 + 0.34 * Math.abs(X))
        Y = mix(Y, -0.062 + 0.46 * d, opposition)
        Z = mix(Z, 0.025 - 0.5 * z, opposition)
      }
      posed.set([X, Y, Z], i * 3)
    }
    return posed
  })
  cached.set(k, rows)
  return rows
}
export function grip(root: TransformNode, h: Hero, sign: number) {
  const skin = h.theme === 'sun'
  const c = Color3.FromHexString(
    skin ? pigment(h.skin, 0.86) : h.theme === 'ink' ? '#563227' : h.theme === 'sky' ? '#654836' : '#273143'
  )
  const surface = new Surface()
  const mirror = sign > 0 ? -1 : 1
  const rest = shapes('loose')[0]
  weights.forEach(({ x, y, distance, finger, influence, depth }, i) => {
    const ridge = Math.max(0, Math.cos(distance * 245)) ** 8
    const tone =
      0.86 +
      0.18 * clamp(1 - Math.abs(y) * 15) +
      0.085 * influence * ridge +
      0.027 * Math.sin(x * 870 + y * 54)
    const nail = skin
      ? smooth((distance / [0.078, 0.072, 0.084, 0.079, 0.055][finger] - 0.72) / 0.22) *
        smooth((-depth - 0.001) / 0.005) *
        influence
      : 0
    const piping = skin ? 0 : 0.35 * smooth((0.0012 - Math.abs(y + 0.026)) / 0.0007)
    surface.positions.push(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2] * mirror)
    surface.colors.push(
      c.r * tone + 0.092 * nail + piping,
      c.g * tone + 0.052 * nail + piping * 0.65,
      c.b * tone + 0.058 * nail + piping * 0.28,
      1
    )
    surface.uvs.push(0.3 + x * 2, 0.27 + y * 2)
  })
  for (let j = 0; j < fg.length; j += 3)
    surface.indices.push(fg[j], fg[j + (mirror === 1 ? 1 : 2)], fg[j + (mirror === 1 ? 2 : 1)])
  const mesh = surface.finish(root, 'hand', '', skin ? 0.058 : 0.121)
  const posed = Float32Array.from(surface.positions),
    normals = new Float32Array(posed.length)
  mesh.setVerticesData('position', posed, true)
  mesh.setVerticesData('normal', mesh.getVerticesData('normal')!, true)
  let last: Hold = 'loose',
    key = -1
  return (kind: Hold, opening: number, tension: number, release: number) => {
    const progress = clamp(opening),
      pull = clamp(tension)
    const levels = [0.1, 0, 0.055, 0.12, 0.21].map((delay, f) => {
      const open = release ? smooth((progress - delay) / (1 - delay)) : progress
      const rest =
        kind === 'loose'
          ? [0.45, 0.51, 0.43, 0.33, 0.27][f]
          : kind === 'draw'
            ? [0.39, 0.16, 0.05, 0.11, 0.32][f]
            : [0.03, 0.041, 0.008, 0.009, 0.025][f]
      // Ring and little fingers close before the opposing thumb.
      const grip = kind === 'saber' || kind === 'bow'
      const slack = grip ? [0.065, 0.11, 0.047, 0.028, 0.035][f] : rest
      const delayIn = grip ? [0.19, 0.24, 0.12, 0.05, 0][f] : 0
      const force = grip ? smooth((pull - delayIn) / (1 - delayIn)) : pull
      return Math.round(clamp(open + (1 - open) * slack * (1 - 0.81 * force)) * 96)
    })
    const code = levels.reduce((n, x) => n * 100 + x, 0)
    if (last === kind && code === key) return levels
    last = kind
    key = code
    const rows = shapes(kind)
    const fade = levels.map((l) => {
      const k = l / 8,
        a = Math.min(count - 1, Math.floor(k))
      return { a: rows[a], b: rows[a + 1], u: k - a }
    })
    for (let i = 0; i < weights.length; i++) {
      const v = weights[i],
        { a, b, u } = fade[v.finger],
        j = i * 3
      posed[j] = mix(a[j], b[j], u)
      posed[j + 1] = mix(a[j + 1], b[j + 1], u)
      posed[j + 2] = mirror * mix(a[j + 2], b[j + 2], u)
    }
    VertexData.ComputeNormals(posed, surface.indices, normals)
    mesh.updateVerticesData('position', posed, true)
    mesh.updateVerticesData('normal', normals)
    return levels
  }
}
