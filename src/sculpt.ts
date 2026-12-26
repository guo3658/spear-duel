import {
  Scene,
  Mesh,
  TransformNode,
  Texture,
  StandardMaterial,
  Color3,
  VertexData,
  Vector3,
} from '@babylonjs/core'
import { clamp, mix, Hero } from './catalog'
import { groomLight, wovenLight } from './finish'

export type XYZ = [number, number, number]
type SurfacePoint = [number, number, number, number, number, number?]
const tau = Math.PI * 2
const V = (p: XYZ) => new Vector3(...p)
export function pigment(hex: string, amount: number) {
  const a = Color3.FromHexString(hex).scale(amount)
  return new Color3(clamp(a.r), clamp(a.g), clamp(a.b)).toHexString()
}
// Each group is one vertex buffer. Surface callbacks return positions, texture coordinates and local occlusion.
export class Surface {
  positions: number[] = []
  indices: number[] = []
  uvs: number[] = []
  colors: number[] = []
  grid(cols: number, rows: number, col: string, fn: (u: number, v: number) => SurfacePoint) {
    const c = Color3.FromHexString(col)
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, u, v, k = 1] = fn(i / cols, j / rows),
          a = this.positions.length / 3,
          b = a - cols - 1
        this.positions.push(x, y, z)
        this.uvs.push(u, 1 - v)
        this.colors.push(c.r * k, c.g * k, c.b * k, 1)
        if (i && j) this.indices.push(b - 1, b, a - 1, a - 1, b, a)
      }
  }
  // A tapered strand with a transported frame avoids twisting at vertical tangents.
  lock(
    color: string,
    points: [XYZ, XYZ, XYZ, XYZ],
    radius: number,
    flat = 0.64,
    sides = 6,
    segments = 12,
    tip = 0.015
  ) {
    const [a, b, c, d] = points.map(V)
    if (a.y - d.y > 0.216 && a.z * d.z > 0.004) segments = Math.max(segments, 29)
    const curve = (t: number) =>
      a
        .scale((1 - t) ** 3)
        .add(b.scale(3 * t * (1 - t) ** 2))
        .add(c.scale(3 * t * t * (1 - t)))
        .add(d.scale(t * t * t))
    let axis = new Vector3(0, 0, 1),
      N = axis,
      T = axis,
      pos = axis
    this.grid(sides, segments, color, (u, v) => {
      if (u === 0) {
        pos = curve(v)
        T = curve(v + 0.001)
          .subtract(curve(v - 0.001))
          .normalize()
        if (Math.abs(Vector3.Dot(axis, T)) > 0.994) axis = new Vector3(0, 1, 0)
        N = Vector3.Cross(axis, T).normalize()
        axis = Vector3.Cross(T, N).normalize()
      }
      const w =
        radius *
        mix(Math.sqrt(Math.max(0, 1 - v * v)) * (0.85 + 0.19 * Math.sin(Math.PI * v)), 1, tip) *
        (1 - v * (1 - tip) * 0.39)
      const p = pos.add(axis.scale(w * Math.cos(tau * u))).add(N.scale(w * flat * Math.sin(tau * u)))
      return [p.x, p.y, p.z, 0.523 + 0.44 * u, 0.524 + v * 0.447, 0.87 + 0.24 * Math.sin(Math.PI * v)]
    })
  }
  finish(parent: TransformNode, tag: string, sheet = '', spec = 0.12) {
    const scene = parent.getScene(),
      m = new Mesh(tag, scene),
      d = new VertexData(),
      normals: number[] = []
    VertexData.ComputeNormals(this.positions, this.indices, normals)
    Object.assign(d, {
      positions: this.positions,
      indices: this.indices,
      normals,
      colors: this.colors,
      uvs: this.uvs,
    })
    d.applyToMesh(m)
    m.parent = parent
    const mat = new StandardMaterial(tag, scene)
    mat.backFaceCulling = false
    mat.twoSidedLighting = false
    if (sheet) {
      mat.diffuseTexture = new Texture(
        '/art/' + sheet + '.jpg',
        scene,
        false,
        true,
        Texture.TRILINEAR_SAMPLINGMODE
      )
      mat.diffuseTexture.anisotropicFilteringLevel = 4
    }
    mat.specularColor = new Color3(spec, spec * 0.92, spec * 0.81)
    mat.specularPower = tag === 'hair' ? 78 : 42
    if (tag === 'hair' && sheet) groomLight(mat)
    if (['tailoring', 'coat', 'collar', 'stitching'].includes(tag)) wovenLight(mat)
    m.material = mat
    m.receiveShadows = tag !== 'skin'
    return m
  }
}
// Hermite interpolation follows the jaw and garment silhouettes through profile samples.
export function sample(profile: number[][], x: number, k: number) {
  let j = 0
  while (j < profile.length - 2 && profile[j + 1][0] < x) j++
  const a = profile[j],
    b = profile[j + 1],
    p = profile[Math.max(0, j - 1)],
    q = profile[Math.min(profile.length - 1, j + 2)],
    dx = b[0] - a[0],
    t = clamp((x - a[0]) / dx)
  return (
    mix(a[k], b[k], t * t * (3 - 2 * t)) +
    dx * t * (1 - t) * (((1 - t) * (b[k] - p[k])) / (b[0] - p[0]) - (t * (q[k] - a[k])) / (q[0] - a[0]))
  )
}
export function tunic(root: TransformNode, h: Hero) {
  const chest = new Surface(),
    n = h.portrait,
    athlete = h.theme === 'sun',
    plate = h.theme === 'sky' || h.theme === 'city'
  const profile = [
    [0, 0.151, 0.182, 0.003],
    [0.123, 0.142, 0.166, 0],
    [0.207, 0.134, 0.155, 0.003],
    [0.289, 0.148, 0.172, 0.004],
    [0.39, 0.167, 0.191, h.f ? 0.022 : 0.012],
    [0.46, 0.172, 0.214, h.f ? 0.024 : 0.012],
    [0.52, 0.164, 0.23, 0.008],
    [0.55, 0.15, 0.242, 0],
    [0.583, 0.127, 0.217, 0],
    [0.617, 0.103, 0.127, 0.002],
    [0.626, 0.091, 0.105, 0],
  ]
  chest.grid(64, 43, '#ffffff', (u, v) => {
    const a = (u - 0.5) * tau,
      cs = Math.cos(a),
      sn = Math.sin(a),
      y = v * 0.625
    const wrinkle = plate ? 0.002 : 0.004
    const wave = wrinkle * Math.sin(85 * y + sn * 3.1) * Math.sin(39 * y + cs * 4)
    const x = cs * (sample(profile, y, 1) + wave) + sample(profile, y, 3),
      z = sn * (sample(profile, y, 2) + wave)
    const U = clamp(0.5 + (Math.asin(sn) / Math.PI) * 0.938, 0.034, 0.966)
    return [
      x,
      y,
      z,
      ((n % 5) + U) / 5,
      (Math.floor(n / 5) + 0.965 - (athlete ? 0.781 : 0.93) * v) / 2,
      (0.78 + 0.14 * v) * (cs < 0 ? 0.79 : 1),
    ]
  })
  chest.finish(root, 'tailoring', 'cuirass', plate ? 0.197 : athlete ? 0.039 : 0.073)
  // Raised binding and rows of stitches follow the same chest profile as
  // the printed garment. They retain parallax when seen over the shoulder.
  const braid = new Surface()
  if (athlete) {
    // Raised rib knit follows the shoulder opening instead of a flat,
    // second printed neckline below the actual base of the neck.
    for (const [radius, w, col] of [
      [0.009, 0.072, pigment(h.cloth, 0.69)],
      [0.004, 0.027, h.trim],
    ] as const) {
      braid.grid(80, 12, col, (u, v) => {
        const a = (u - 0.5) * tau,
          cs = Math.cos(a),
          sn = Math.sin(a)
        const b = v * tau,
          y = 0.618 - 0.023 * Math.max(0, cs) ** 3
        const r = radius * Math.cos(b) + w * 0.097
        return [
          cs * (sample(profile, y, 1) + r),
          y + 0.007 + radius * Math.sin(b) + (radius < 0.005 ? 0.005 : 0),
          sn * (sample(profile, y, 2) + r),
          u,
          v,
          0.8 + 0.13 * Math.sin(b) + 0.065 * Math.sin(u * tau * 36),
        ]
      })
    }
  }
  const seam = (y: number, z: number, delta = 0): XYZ => {
    const w = sample(profile, y, 2),
      a = Math.asin(clamp(z / w, -0.985, 0.985))
    const wave =
      (plate ? 0.002 : 0.004) * Math.sin(85 * y + Math.sin(a) * 3.1) * Math.sin(39 * y + Math.cos(a) * 4)
    return [
      Math.cos(a) * (sample(profile, y, 1) + wave + delta) + sample(profile, y, 3),
      y,
      (w + wave + delta) * Math.sin(a),
    ]
  }
  const ink = h.theme === 'ink',
    guard = h.theme === 'sky',
    utility = h.theme === 'dock' || h.theme === 'city'
  const trim = ink ? '#cd985e' : guard ? '#e3b261' : athlete ? '#edc6ad' : '#88909e'
  for (const j of [-1, 1]) {
    const points = (t: number, u: number, height: number): XYZ => {
      const y = ink ? 0.139 + 0.429 * t : guard ? 0.147 + 0.389 * t : 0.114 + 0.447 * t
      const z = ink
        ? -0.091 + 0.181 * t + j * 0.039
        : guard
          ? j * (0.062 + 0.051 * Math.sin(2.6 * t))
          : j * (0.093 + 0.054 * t - 0.019 * Math.sin(3 * t))
      return seam(y, z + u, height)
    }
    if (guard) {
      for (let row = 0; row < 4; row++)
        braid.grid(26, 6, trim, (u, v) => {
          const z = j * u * 0.124
          return [
            ...seam(
              0.186 + row * 0.097 + 0.051 * Math.sin(1.871 * u) + v * 0.007,
              z,
              0.001 + 0.005 * Math.sin(Math.PI * v)
            ),
            u,
            v,
            0.74 + 0.33 * Math.sin(Math.PI * v),
          ]
        })
    } else {
      const w = utility ? 0.016 : ink ? 0.005 : 0.002
      braid.grid(8, 50, utility ? '#272733' : ink ? '#ad7646' : pigment(h.cloth, 1.3), (u, v) => [
        ...points(v, (2 * u - 1) * w, 0.001 + 0.004 * Math.sin(Math.PI * u)),
        u,
        v,
        0.8 + 0.36 * Math.sin(u * Math.PI),
      ])
      for (let k = 0; k < 38; k++)
        braid.grid(2, 3, trim, (u, v) => [
          ...points((k + v * 0.57) / 38, (u - 0.5) * 0.0018 + w * 0.59, 0.006),
          u,
          v,
          0.89,
        ])
      if (utility)
        for (const k of [0.36, 0.67, 0.746])
          braid.grid(14, 4, k === 0.67 ? h.trim : trim, (u, v) => [
            ...points(k + 0.014 * v, (2 * u - 1) * 0.02, 0.007 + 0.003 * Math.sin(Math.PI * v)),
            u,
            v,
            0.77 + 0.16 * Math.sin(Math.PI * v),
          ])
    }
  }
  braid.finish(root, 'stitching', '', guard ? 0.27 : 0.083)
}
export function skirt(root: TransformNode, h: Hero) {
  const mantle = new Surface(),
    cloth = h.cloth
  for (const j of [-1, 1]) {
    mantle.grid(48, 26, cloth, (u, v) => {
      const a = j * (0.14 * (1 - v) + u * 3.19),
        q = 1 - v
      const flutter = q * q * (0.011 * Math.sin(12 * a) + 0.009 * Math.cos(7 * a))
      const cs = Math.cos(a),
        sn = Math.sin(a)
      const x = cs * (0.165 + 0.18 * q + flutter) - q * 0.056
      const Y = 0.085 - q * (0.32 - 0.127 * cs + 0.048 * Math.sin(a * 2))
      return [x, Y, sn * (0.195 + q * 0.113 + flutter), 0.512 + 0.477 * u, 0.99 - 0.48 * v, 1.12 - 0.28 * q]
    })
  }
  const gold = Color3.FromHexString(h.trim)
  // A narrow hem and a second row of thread use the same cloth vertices,
  // so they cannot float away when a knee lifts the skirt.
  for (let i = 0; i < mantle.colors.length / 4; i++) {
    const row = Math.floor(i / 49) % 27,
      column = i % 49
    const edge = row === 1 || (row === 3 && column % 2 === 0) || column === 1
    if (!edge) continue
    const w = row === 1 ? 0.81 : 0.46
    for (let c = 0; c < 3; c++)
      mantle.colors[4 * i + c] = mix(mantle.colors[4 * i + c], [gold.r, gold.g, gold.b][c], w)
  }
  mantle.finish(root, 'coat', 'detail', 0.055)
}
export const hairline = (a: number, n: number) => {
  const c = Math.cos(a)
  const part = [0.32, -0.22, 0.12, -0.37, 0.58, 0.11, -0.14, 0.25, 0.5, -0.14][n]
  const peak = [0.009, 0.003, 0.002, 0.002, 0.001, 0.012, 0.003, 0.011, 0.006, 0.014][n]
  return (
    -0.022 +
    (0.136 + [0.004, 0.009, 0, 0.008, -0.006, 0.002, 0, 0.008, 0.006, 0.013][n]) * clamp((c - 0.04) / 0.92) -
    0.075 * clamp(-c * 2.95) +
    0.002 * Math.sin(a * 11 + n) +
    0.001 * Math.sin(a * 23 - n) -
    peak * Math.exp(-((a * 3.4) ** 2)) +
    0.005 * Math.exp(-(((a - part) * 6) ** 2))
  )
}
// Anisotropic fine strand silhouettes over a solid sculpt. Keep the hair mask
// in a single draw call per attachment; only the ends have soft transparency.
function plumage(parent: TransformNode) {
  const cards = new Surface()
  function lock(color: string, points: [XYZ, XYZ, XYZ, XYZ], width: number, angle: number) {
    const [a, b, c, d] = points.map(V)
    let center = a
    cards.grid(6, 15, color, (u, t) => {
      if (!u)
        center = a
          .scale((1 - t) ** 3)
          .add(b.scale(3 * (1 - t) ** 2 * t))
          .add(c.scale(3 * (1 - t) * t * t))
          .add(d.scale(t ** 3))
      const w = width * (u - 0.5) * (1 + 0.19 * Math.sin(t * 3.1))
      const theta = angle + 0.42 * (u - 0.5) + 0.22 * t
      return [
        center.x + w * Math.sin(theta),
        center.y + 0.084 * w,
        center.z + w * Math.cos(theta),
        0.508 + 0.483 * u,
        0.009 + 0.48 * t,
        0.92 + 0.28 * Math.sin(t * 4),
      ]
    })
  }
  function build(style = -1) {
    if (style >= 0) comb(cards, style)
    const m = cards.finish(parent, 'wisps', '', 0.058)
    const mat = m.material as StandardMaterial
    mat.opacityTexture = new Texture('/art/detail.jpg', parent.getScene())
    mat.opacityTexture.getAlphaFromRGB = true
    mat.opacityTexture.anisotropicFilteringLevel = 4
    mat.transparencyMode = 2
    mat.alpha = style < 0 ? 0.39 : 0.224
    mat.twoSidedLighting = true
    mat.specularPower = 57
    m.receiveShadows = false
    m.isPickable = false
    return m
  }
  return { lock, build }
}
// Style the strand bundle in skull space, using the same deformation for
// the soft silhouette and the actual fibres, preserving the root line.
function comb(surface: Surface, n: number, first = 0) {
  const p = surface.positions
  for (let i = first; i < p.length; i += 3) {
    const x = p[i],
      y = p[i + 1],
      z = p[i + 2],
      a = Math.abs(z)
    const crown = clamp((y - 0.038) / 0.141)
    const edge = clamp((a - 0.013) / 0.126)
    const side = clamp((a - 0.071) / 0.041) * clamp((0.095 - y) / 0.132)
    const flow = clamp((x + 0.161) / 0.268)
    const variation = Math.cos(58 * z - 16 * y) * 0.0034
    if (n !== 6) {
      const shift = [0.02, -0.016, 0.052, -0.023, 0.012, -0.019, 0, 0.035, 0.034, -0.031][n]
      const peak = clamp((y - 0.086) / 0.119)
      p[i + 2] += peak * shift * (0.43 + flow * 0.57)
      p[i + 1] -= peak * (n === 7 || n === 9 ? 0.025 : n === 1 ? 0.014 : 0.007)
      p[i + 1] += peak * (0.007 * Math.sin(43 * z - 15 * x) + 0.006 * Math.cos(35 * z + 26 * x))
      p[i + 1] += crown * (0.013 - 0.046 * edge * edge + variation + 0.007 * Math.sin(36 * x + 4 * edge))
      p[i] -= crown * (0.023 * edge + 0.007)
      p[i + 2] *= 1 - 0.104 * crown * edge
      // Sweep the upper silhouette back from the forehead and round the temples.
      const r = Math.hypot((p[i] + 0.027) / 0.172, (p[i + 1] - 0.013) / 0.205, p[i + 2] / 0.165)
      const shrink = 1 - crown * Math.max(0, 1 - 1.04 / r) * 0.83
      p[i] = (p[i] + 0.027) * shrink - 0.027
      p[i + 1] = (p[i + 1] - 0.013) * shrink + 0.013
      p[i + 2] *= shrink
      p[i] -= crown * (n === 1 ? 0.027 : 0.013) * flow
      if (n === 0) p[i + 2] -= 0.024 * crown
    }
    if (n === 2 || n === 7) {
      const wave = (n === 2 ? 32 : 48) * y + z * 26 + x * 29 + n
      p[i] += side * (0.012 * Math.cos(wave) + 0.013 * Math.sin(24 * y - 14 * x))
      p[i + 2] += Math.sign(z) * side * (0.014 * Math.sin(wave + 0.45) + 0.009 * Math.cos(y * 23))
      p[i + 1] += side * (0.019 * Math.sin(x * 33) + 0.009 * flow)
    }
    if (n === 3) {
      const curl = clamp((-y - 0.051) / 0.15)
      p[i + 2] += Math.sign(z) * side * (0.011 * Math.cos(y * 21) - 0.021 * curl)
      p[i + 1] += side * flow * (z < 0 ? 0.071 : -0.028)
      p[i] += 0.028 * curl
      p[i + 2] -= 0.018 * crown
      // Sweep the bob under the padded headset, with the temple lock
      // dividing naturally in front of and behind the cup.
      const temple = clamp((0.133 - y) / 0.093) * clamp((a - 0.067) / 0.042)
      // Keep a window around the eye from the sideline camera. Tuck
      // the strands up and around the ear cup instead of over the pupil.
      const sweep = clamp((p[i] - 0.016) / 0.106) * temple
      p[i] -= ((z > 0 ? 0.116 : 0.086) + 0.011 * Math.sin(29 * y + 42 * z)) * sweep
      p[i + 1] += (z > 0 ? 0.018 : 0.006) * sweep
      const gate = Math.exp(-(((p[i] + 0.027) / 0.067) ** 4 + ((y + 0.006) / 0.085) ** 4))
      p[i + 2] *= 1 - 0.29 * gate * temple
      p[i] += 0.017 * Math.tanh((p[i] + 0.027) * 38) * temple * gate
    }
    if (n === 4) {
      const sweep = clamp((x - 0.082) / 0.05) * clamp((y - 0.008) / 0.037)
      p[i + 2] += sweep * (0.027 + 0.019 * Math.sin(48 * z - 7 * x)) - 0.029 * crown
      p[i + 1] += sweep * (0.016 * Math.sin(47 * z) + 0.012 * Math.sin(91 * z))
      // Keep the cropped crown close to the skull. Only the ends over
      // the brow are free to separate into individual locks.
      const dx = p[i] + 0.018,
        dy = p[i + 1] - 0.02,
        dz = p[i + 2]
      const radius = Math.hypot(dx / 0.157, dy / 0.174, dz / 0.133)
      const wrap = clamp((y - 0.038) / 0.079) * clamp((0.14 - x) / 0.047)
      const fit = 1 - wrap * Math.max(0, 1 - (1.061 + 0.016 * Math.sin(53 * x + z * 34)) / radius)
      p[i] = dx * fit - 0.018
      p[i + 1] = dy * fit + 0.02
      p[i + 2] *= fit
      const temple = clamp((a - 0.048) / 0.069) * clamp((x - 0.029) / 0.093) * clamp((0.106 - y) / 0.082)
      p[i] -= 0.043 * temple
      p[i + 1] += 0.035 * temple
    }
    if (n === 0 || n === 1 || n === 5) {
      const near = clamp((x - 0.02) / 0.08) * clamp((0.113 - y) / 0.121)
      const bow = Math.sin(y * 19 + z * 7 + n)
      p[i] -= near * ((n === 1 ? 0.058 : 0.036) + 0.015 * bow)
      p[i + 2] += near * Math.sign(z) * 0.009 * Math.cos(y * 18)
    }
  }
}
export function hairstyle(skull: TransformNode, tail: TransformNode, h: Hero) {
  const top = new Surface(),
    flow = new Surface(),
    n = h.style,
    curly = n === 6,
    bob = n === 3,
    braid = n === 2 || n === 7
  const swept = n === 8,
    short = n === 4,
    tie = n === 0 || n === 1 || n === 5
  let seed = 4812 + 13 * n
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const base =
    [
      '#2b2022',
      '#422a24',
      '#d2a061',
      '#ac78ad',
      '#1f2026',
      '#231d1f',
      '#241917',
      '#ae723f',
      '#b3a49b',
      '#584940',
    ][n] || h.hair
  const hue = (gain = 1) => pigment(base, gain * (0.77 + 0.56 * random()))
  const line = (a: number) => hairline(a, n)
  // Smooth scalp under the roots. Individual wisps cross the transition out of the forehead.
  top.grid(108, 34, hue(1.09), (u, v) => {
    const a = (u - 0.5) * tau,
      edge = Math.max(line(a), 0.028 - 0.049 * ((Math.abs(a) - 1.57) / 0.324) ** 2)
    const phi = mix(Math.asin(clamp((edge - 0.02) / 0.174, -1, 1)), Math.PI / 2, v)
    const r = Math.cos(phi)
    return [
      -0.018 + r * (0.156 - 0.016 * Math.cos(a)) * Math.cos(a),
      0.02 + 0.174 * Math.sin(phi),
      0.133 * r * Math.sin(a),
      0.51 + 0.478 * u,
      0.513 + 0.472 * v,
      0.74 + 0.18 * v,
    ]
  })
  const scalpEnd = top.positions.length
  if (curly) {
    for (let k = 0; k < 330; k++) {
      const t = k * 2.4,
        r = Math.sqrt((k + 0.25) / 330),
        z = Math.sin(t) * r * 0.122,
        x = Math.cos(t) * r * 0.145 - 0.021
      const y = 0.073 + 0.109 * Math.sqrt(1 - r * r) + random() * 0.009
      top.lock(
        hue(),
        [
          [x, y - 0.024, z],
          [x - 0.02, y + 0.038, z + 0.016],
          [x + 0.018, y + 0.025, z - 0.018],
          [x + 0.014, y - 0.018, z],
        ],
        0.012 + random() * 0.008,
        0.87,
        6,
        7,
        0.37
      )
    }
  } else {
    for (let k = 0; k < 118; k++) {
      const t = (k / 117) * 2 - 1,
        r = random(),
        a = 1.097 * t,
        z = Math.sin(a) * 0.115
      const x = 0.118 * Math.cos(a) - 0.014,
        y = line(a) + 0.022 + 0.009 * Math.sin(t * 7) + 0.005 * r
      const lift = 0.154 + 0.064 * r + 0.006 * Math.sin(t * 9)
      // Varying roots and tapered arcs preserve a combed shape without a hard horizontal fringe.
      if (n === 9) {
        const tilt = 0.028 * Math.sin(t * 11),
          shade = k % 8 === 1 ? '#9f9589' : hue(1.07)
        top.lock(
          shade,
          [
            [x, y - 0.029, z],
            [x + 0.051 + 0.026 * r, 0.146 + 0.06 * r, z * 1.32],
            [-0.034 + tilt, 0.181 + 0.068 * r - 0.03 * Math.abs(t), z * 1.26],
            [-0.126 + tilt, 0.118 + 0.088 * r - 0.061 * Math.abs(t), z + 0.051],
          ],
          0.005 + r * 0.006,
          0.66,
          6,
          15
        )
      } else if (short || swept || bob) {
        const dir = bob ? (t < 0.16 ? -1 : 1) : 1
        const finish = swept ? -0.137 - 0.078 * r : bob ? 0.033 + 0.074 * r : 0.121 + 0.028 * r
        const step = swept
          ? 0.14 + 0.02 * r
          : bob
            ? -0.087 - 0.154 * r
            : 0.046 + 0.059 * r - 0.041 * Math.abs(t)
        const endZ = bob ? dir * (0.12 + 0.032 * r) : t * 0.118 + 0.029 * Math.cos(t * 2)
        top.lock(
          hue(1.17),
          [
            [0.007, 0.154, z * 0.64],
            [swept ? 0.133 : 0.048, 0.244 + 0.038 * r, z * 0.88],
            [swept ? -0.112 : 0.173, 0.145 + 0.065 * r, endZ * 1.16],
            [finish, step, endZ],
          ],
          0.002 + 0.005 * r,
          0.52,
          5,
          15
        )
      } else {
        top.lock(
          hue(1.08),
          [
            [x, y - 0.013, z],
            [x + 0.066, 0.184 + r * 0.049, z * 1.29],
            [-0.062, lift + 0.044 - 0.061 * Math.abs(t), z * 1.44],
            [-0.149, 0.14 - 0.018 * Math.abs(t), z * 0.69],
          ],
          0.004 + r * 0.005,
          0.52,
          5,
          14
        )
      }
    }
  }
  for (const side of [-1, 1]) {
    if (braid || bob)
      for (let i = 0; i < 21; i++) {
        const p = i / 20,
          r = random(),
          span = (bob ? 0.173 : n === 2 ? 0.268 : 0.163) * (0.81 + 0.17 * r)
        const wave = 0.018 * Math.sin(p * 15),
          lock = side * (0.137 + 0.014 * r)
        top.lock(
          hue(0.94),
          [
            [0.078 - 0.2 * p, 0.128, 0.061 * side],
            [0.137 - 0.277 * p, 0.149, lock],
            [0.093 - 0.25 * p + wave, -0.073, lock * 1.14],
            [0.077 - 0.23 * p + wave * 1.27, -span, lock * 0.947],
          ],
          0.014 + 0.006 * r,
          0.51,
          8,
          19,
          0.08
        )
      }
    if (curly) {
      for (let i = 0; i < 105; i++) {
        const a = 0.89 + random() * 1.57,
          r = random(),
          y = 0.043 + r * 0.071 - 0.036 * (a - 1)
        const radius = Math.sqrt(1 - ((y - 0.02) / 0.174) ** 2)
        const x = -0.018 + radius * (0.157 - 0.016 * Math.cos(a)) * Math.cos(a),
          z = 0.134 * side * radius * Math.sin(a)
        top.lock(
          hue(0.99),
          [
            [x, y - 0.009, z * 0.94],
            [x + 0.009, y + 0.011, z * 1.06],
            [x - 0.012, y + 0.016, z * 1.02],
            [x - 0.007, y - 0.009, z * 0.92],
          ],
          0.006 + r * 0.007,
          0.86,
          5,
          6,
          0.3
        )
      }
    }
    for (let i = 0; i < (curly ? 0 : 82); i++) {
      const p = i / 81,
        r = random(),
        t = 0.69 + p * 1.1
      const z = side * (0.079 + 0.043 * Math.sin(t * 0.99)),
        x = 0.127 * Math.cos(t) - 0.003
      const y = Math.max(line(t * side), 0.035 - 0.035 * ((t - 1.57) / 0.31) ** 2)
      if ((braid || bob) && !curly) {
        const span = (bob ? 0.204 : n === 2 ? 0.31 : 0.197) * (0.66 + r * 0.48)
        const wave = 0.029 * Math.sin(p * 19)
        top.lock(
          hue(1.05),
          [
            [0.108 - 0.247 * p, 0.133, side * 0.077],
            [0.151 - 0.303 * p, 0.118, side * (0.14 + r * 0.038)],
            [0.094 - 0.237 * p + wave, -0.062, side * (0.148 + r * 0.032)],
            [0.057 - 0.24 * p + 0.039 * r + wave, -span, side * (0.139 + 0.028 * r)],
          ],
          0.002 + 0.004 * r,
          0.52,
          5,
          15
        )
      } else {
        const arc = curly ? 0.04 : 0.119
        top.lock(
          hue(),
          [
            [x, y + 0.001, z * 0.9],
            [x + 0.006, y + arc * 0.33, side * 0.155],
            [-0.148, 0.05 + arc * (1 - p), side * 0.126],
            [-0.15, tie ? 0.152 - p * 0.089 : -0.046 + 0.143 * r, 0.041 * side],
          ],
          0.004 + 0.006 * r,
          0.62,
          5,
          11,
          0.089
        )
      }
    }
    // A soft, graduated hairline, flyaways at the temple, sideburns and fine ends.
    for (let k = 0; k < (curly ? 35 : 86); k++) {
      const t = random() * 1.41,
        r = random(),
        x = 0.117 * Math.cos(t) - 0.006,
        z = side * Math.sin(t) * 0.117
      const y = Math.max(line(t * side), 0.035 - 0.035 * ((t - 1.57) / 0.31) ** 2) - 0.012 * r
      const tip = curly ? 0.05 : 0.138
      top.lock(
        hue(1.44),
        [
          [x - 0.004, y, z],
          [x + 0.033, y + 0.046, z + side * 0.031],
          [-0.022, 0.166 + r * 0.101, z * 1.26],
          [-0.126, tip, 0.044 * side],
        ],
        0.00064 + r * 0.00076,
        0.68,
        4,
        11
      )
    }
    if (!curly)
      for (let k = 0; k < 32; k++) {
        const r = random(),
          p = k / 31,
          len = (tie && n !== 1 ? 0.186 : 0.095) * (0.19 + 0.84 * r)
        const ax = 0.127 - 0.064 * p
        top.lock(
          hue(1.24),
          [
            [0.064, 0.143, 0.068 * side],
            [ax + 0.019, 0.113, (0.093 + p * 0.03) * side],
            [ax, 0.025 - len * 0.47, (0.108 + 0.022 * r) * side],
            [ax + 0.023 * r, 0.056 - len, (0.104 + 0.021 * p) * side],
          ],
          0.00053 + random() * 0.00144,
          0.61,
          4,
          11
        )
      }
    if (n === 9 || n === 7) {
      for (let i = 0; i < 110; i++) {
        const f = random(),
          r = random(),
          x = 0.091 - 0.106 * f,
          z = (0.067 + 0.042 * f + 0.008 * r) * side,
          y = -0.092 + 0.056 * f - 0.025 * r
        top.lock(
          hue(0.77 + r * 0.46),
          [
            [x, y, z * 0.72],
            [x + 0.007, y - 0.007, z],
            [x + 0.002, y - 0.018, z * 1.013],
            [x - 0.004, y - 0.022 - r * 0.037, z * 0.91],
          ],
          0.002 + 0.003 * r,
          0.68,
          4,
          7
        )
      }
    }
    if (n === 5 || n === 7 || n === 9)
      for (let k = 0; k < 79; k++) {
        const u = k / 78,
          r = random(),
          y = -0.119 + u * 0.065,
          x = 0.106 - 0.124 * u,
          z = 0.007 + 0.094 * Math.sin(1.43 * u)
        if (n === 5 && u > 0.43) continue
        const len = (n === 7 ? 0.093 : n === 9 ? 0.055 : 0.043) * (1 - u * 0.47)
        top.lock(
          hue(0.92),
          [
            [x - 0.01, y, side * z],
            [x + 0.026, y - 0.025, side * (z + 0.011)],
            [x + 0.023, y - len * 0.75 - 0.008, side * z],
            [x + 0.001 + r * 0.017, y - len * (0.72 + r * 0.84), side * z * 0.8],
          ],
          0.003 + 0.004 * r,
          0.65,
          5,
          9
        )
      }
  }
  // Fine flyaways and the side-part over the main volume.
  if (!curly)
    for (let j = 0; j < 184; j++) {
      const t = (j / 183) * 2 - 1,
        s = t > 0 ? 1 : -1,
        a = 1.45 * t,
        r = random()
      const root: XYZ = [0.119 * Math.cos(a) - 0.009, line(a) + 0.007 * r, Math.sin(a) * 0.122]
      const to = 0.105 * t
      if (tie || braid || n === 9)
        top.lock(
          hue(1.21 + 0.5 * r),
          [
            root,
            [root[0] + 0.082, 0.194 + 0.046 * r, to * 1.76],
            [-0.102, 0.299 + 0.012 * r, to * 1.53],
            [-0.161, 0.128 + 0.04 * r, to * 0.51],
          ],
          0.00054 + 0.00058 * r,
          0.78,
          4,
          14
        )
      else if (bob || short)
        top.lock(
          hue(1.26),
          [
            [0.023, 0.171, 0.035],
            [0.139, 0.26 - 0.032 * r, to * 0.67],
            [0.145, 0.111 + 0.086 * r, to * 1.4],
            [0.119, short ? 0.036 + 0.079 * r : -0.07 - 0.084 * r, bob ? s * 0.143 : to + 0.023],
          ],
          0.0007 + r * 0.00063,
          0.6,
          4,
          14
        )
    }
  if (tie || short)
    for (const side of [-1, 1])
      for (let i = 0; i < 54; i++) {
        const t = i / 53,
          r = random(),
          w = side * (0.047 + 0.037 * t)
        const long = n === 0 ? 0.154 : n === 1 ? 0.077 : n === 4 ? 0.069 : 0.128
        const end = 0.082 - long * (0.39 + 0.68 * r) * (0.92 + 0.08 * side)
        top.lock(
          hue(1.21),
          [
            [0.06, 0.14, w],
            [0.15 - 0.05 * t, 0.13, 0.116 * side],
            [0.101 - 0.061 * t, 0.022, 0.139 * side],
            [0.142 - 0.078 * t, end, side * (0.102 + 0.032 * t)],
          ],
          0.00048 + 0.001 * r,
          0.54,
          4,
          13
        )
      }
  if (n === 0 || n === 3 || n === 4)
    for (let j = 0; j < 78; j++) {
      const a = j / 77,
        r = random(),
        bend = 0.01 * Math.sin(a * 21)
      const long = n === 0 ? 0.154 : n === 3 ? 0.213 : 0.061
      const side = n === 3 ? 1 : -1
      const span = (0.073 + 0.041 * a) * side
      const end = 0.031 - long * (0.57 + 0.43 * r)
      top.lock(
        hue(1.18),
        [
          [0.039 + 0.047 * a, 0.166, -side * 0.036],
          [0.157 - 0.015 * a, 0.159 + 0.028 * r, side * 0.04],
          [0.127 + 0.033 * r, 0.095 - 0.073 * a, 1.35 * span],
          [0.144 - 0.055 * a + bend, end, span * 1.22],
        ],
        (0.00056 + 0.00184 * r) * (n === 0 ? 0.32 : 1),
        0.58,
        5,
        24
      )
    }
  if (n === 0 || n === 3 || n === 1) {
    const sign = n === 3 ? 1 : -1
    for (let i = 0; i < 97; i++) {
      const u = i / 96,
        r = random(),
        z = 0.088 * u
      const short = n === 1
      const start = n === 3 ? -0.046 : -0.028
      const tip = short ? 0.039 : n === 3 ? -0.075 : -0.037
      top.lock(
        hue(1.25),
        [
          [0.087, 0.133 + 0.016 * r, start * sign],
          [0.157, 0.091 + 0.053 * r, sign * (0.037 + z * 0.41)],
          [0.111 + 0.019 * r, 0.115 - 0.06 * u, sign * (0.129 + 0.011 * r)],
          [0.036 + 0.081 * r, tip + 0.054 * u, sign * (0.129 + 0.021 * u)],
        ],
        (0.00033 + 0.00159 * r) * (n === 3 ? 0.67 : 0.42),
        0.54,
        4,
        21
      )
    }
  }
  const fringe = plumage(skull)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 28; i++) {
      const r = random(),
        u = i / 27,
        t = u * 1.39,
        z = side * 0.127 * Math.sin(t),
        x = 0.124 * Math.cos(t) - 0.007
      const y = line(t) + 0.009 + 0.009 * Math.cos(t * 14 + side * 0.5)
      if (curly) {
        fringe.lock(
          hue(1.18),
          [
            [x - 0.022, y + 0.033, z * 0.83],
            [x + 0.01, y + 0.031, z],
            [x + 0.008, y + 0.012, z * 1.05],
            [x - 0.004, y - 0.014 * r, z * 1.02],
          ],
          0.057,
          -t * side
        )
      } else if (short || bob) {
        const q = bob ? 0.126 + 0.032 * r : 0.105 * u,
          end = bob ? -0.21 * r : 0.032 + 0.065 * r - 0.051 * u
        fringe.lock(
          hue(0.91),
          [
            [0.01, 0.18, z * 0.61],
            [0.109, 0.249 + r * 0.037, z],
            [0.145, 0.132, side * q * 1.17],
            [0.097 + 0.044 * r, end, side * q],
          ],
          0.049,
          -side * t * 0.63
        )
      } else {
        const w = 0.053 * r
        fringe.lock(
          hue(0.86),
          [
            [x - 0.005, y - 0.004, z],
            [x + 0.066, 0.174 + w, z * 1.24],
            [-0.015, 0.25 + w - 0.062 * u, z * 1.13],
            [swept ? -0.239 : -0.183, 0.118 + w, z * 0.57],
          ],
          0.049,
          -side * t * 0.46
        )
        fringe.lock(
          hue(0.87),
          [
            [x - 0.012, y + 0.046, z * 0.81],
            [x + 0.024, y + 0.038, z * 1.01],
            [x + 0.014, y + 0.007, z * 1.02],
            [x - 0.004, y - 0.012 - 0.013 * r, z + side * 0.01],
          ],
          0.043,
          -side * t
        )
      }
    }
    if (!curly)
      for (let j = 0; j < 68; j++) {
        const r = random(),
          a = (j / 67) * 1.3
        const z = side * 0.119 * Math.sin(a),
          x = 0.119 * Math.cos(a) - 0.006,
          y = line(a) + 0.005 * Math.cos(a * 6 + side)
        const twist = Math.sin(11 * a) * 0.01
        if (!bob && !short)
          top.lock(
            hue(1.54),
            [
              [x, y - 0.006 * r, z],
              [x + 0.092, 0.15 + 0.086 * r, z * 1.38],
              [-0.055, 0.25 + 0.073 * r - 0.065 * a, z * 1.36 + twist],
              [-0.184, 0.148 - 0.037 * a, z * 0.42],
            ],
            0.00071 + 0.00064 * r,
            0.42,
            4,
            16
          )
        if (braid || bob)
          top.lock(
            hue(1.54),
            [
              [0.048, 0.16, 0.086 * side],
              [0.141 - 0.18 * a, 0.136, 0.206 * side],
              [0.082 - 0.167 * a + twist, -0.125, side * 0.185],
              [0.103 - 0.217 * a, -0.143 - r * (n === 2 ? 0.19 : 0.081), side * (0.134 + twist + 0.032 * r)],
            ],
            0.00077 + 0.00067 * r,
            0.7,
            4,
            18
          )
      }
    if (!curly)
      for (let j = 0; j < 32; j++) {
        const r = random(),
          a = j / 31
        if (braid || bob) {
          const ox = 0.115 - 0.271 * a,
            L = (bob ? 0.22 : n === 7 ? 0.223 : 0.312) * (0.73 + 0.31 * r),
            z = 0.138 + 0.042 * r
          fringe.lock(
            hue(1.21),
            [
              [ox * 0.6, 0.149, 0.069 * side],
              [ox + 0.043, 0.133, z * 1.06 * side],
              [ox - 0.058 + 0.028 * Math.cos(a * 11), -0.117, side * z * 1.16],
              [ox + 0.078 * (r - 0.75), -L, 0.14 * side],
            ],
            0.084,
            1.29 * side
          )
        } else {
          const long = tie && n !== 1 ? 0.207 : 0.089
          const ox = 0.121 - a * 0.125
          fringe.lock(
            hue(1.09),
            [
              [ox * 0.66, 0.13, 0.065 * side],
              [ox + 0.021, 0.116, 0.15 * side],
              [ox - 0.015, 0.046 - long * 0.45 * r, 0.126 * side],
              [ox + 0.032 * (r - 0.4), 0.045 - long * (1 - 0.7 * a) * r, 0.12 * side],
            ],
            0.039,
            1.24 * side
          )
          fringe.lock(
            hue(0.99),
            [
              [0.069, 0.114, 0.088 * side],
              [0.072 - a * 0.084, 0.15, 0.163 * side],
              [-0.146, 0.083 + 0.093 * r, side * 0.134],
              [-0.187, 0.151 - 0.154 * a, side * 0.049],
            ],
            0.069,
            0.49 * side
          )
        }
      }
    if (n === 7 || n === 9 || n === 5)
      for (let j = 0; j < 31; j++) {
        const t = j / 30,
          r = random(),
          x = 0.105 - 0.11 * t,
          y = -0.115 + 0.053 * t,
          z = 0.096 * Math.sin(t * 1.56)
        if (n === 5 && t > 0.38) continue
        const L = (n === 7 ? 0.121 : n === 9 ? 0.074 : 0.041) * (1 - t * 0.53)
        fringe.lock(
          hue(0.98),
          [
            [x - 0.008, y + 0.014, side * z],
            [x + 0.028, y - 0.014, side * (z + 0.009)],
            [x + 0.021, y - 0.64 * L, side * (z + 0.016)],
            [x + r * 0.018, y - (0.67 + 0.56 * r) * L, side * z * 0.98],
          ],
          0.045,
          -1.39 * t * side
        )
      }
  }
  comb(top, n, scalpEnd)
  if (bob) {
    // The part sits off-centre. Lay a fan of short overlapping locks from
    // its high side to the top of the headphone cushion.
    for (let j = 0; j < 94; j++) {
      const u = (j + random()) / 94
      const r = random()
      const x = 0.072 - 0.183 * u
      top.lock(
        hue(1.14),
        [
          [x * 0.6, 0.173 - 0.013 * u, 0.029],
          [x + 0.031 - 0.021 * u, 0.204 + 0.021 * r - 0.011 * u, 0.117 + 0.022 * r],
          [x - 0.016 * u + 0.014 * r, 0.116 + 0.029 * r, 0.161 - 0.018 * u + 0.009 * r],
          [x - 0.023, 0.035 - 0.053 * r, 0.114 + 0.018 * r],
        ],
        0.0016 + 0.0029 * r,
        0.87,
        5,
        16
      )
    }
  }
  // Place the small, lighter roots directly across the boundary of the
  // scalp after combing. A shared skull-space boundary keeps the parting
  // attached even where the long lengths sweep away from the brow.
  {
    for (let j = 0; j < 235; j++) {
      const u = (j + random()) / 235,
        a = 2.52 * (u - 0.5),
        sn = Math.sin(a),
        cs = Math.cos(a)
      const y = line(a),
        r = Math.sqrt(1 - ((y - 0.02) / 0.174) ** 2)
      const x = -0.018 + r * (0.156 - 0.016 * cs) * cs,
        z = 0.133 * r * sn
      const bend = 0.012 * sn + 0.006 * Math.sin(a * 11)
      const lift = 0.014 + random() * 0.016
      top.lock(
        hue(0.97 + random() * 0.37),
        [
          [x - 0.005, y + 0.018, z],
          [x + 0.011, y + lift, z + bend],
          [x + 0.008, y - 0.001, z + bend * 0.58],
          [x + 0.003, y - 0.001 - 0.007 * random(), z + 0.009 * cs],
        ],
        0.00021 + random() * 0.00054,
        0.52,
        4,
        7
      )
    }
  }
  // Flyaway guides from the asymmetric part. Use the same scalp ellipse as
  // the hairline so even the finest isolated fibres start under a root.
  if (!curly) {
    for (let i = 0; i < 130; i++) {
      const side = i % 2 ? -1 : 1,
        t = random(),
        ran = random()
      const a = side * (0.07 + 0.89 * t) + (n === 3 ? -0.16 : n === 4 ? 0.1 : 0)
      const y = line(a) + 0.008,
        f = Math.sqrt(1 - ((y - 0.02) / 0.174) ** 2)
      const x = -0.018 + (0.156 - 0.016 * Math.cos(a)) * Math.cos(a) * f,
        z = 0.133 * f * Math.sin(a)
      const q = 0.011 * Math.sin(17 * t + n)
      const fall = short ? 0.04 : tie ? 0.061 : 0.105
      const sweep = short || n === 9
      const width = 0.00024 + 0.00054 * ran
      const stray = i % 5 === 1
      const endX = stray ? (sweep ? 0.119 : 0.11) - 0.078 * t + 0.018 * Math.cos(i) : -0.155 + 0.067 * t
      const endY = stray ? y - fall * (0.25 + 0.85 * ran) : 0.155 - 0.067 * t
      const endZ = stray ? (sweep ? 0.097 : 0.114) * side + q : z * 1.28 + 0.014 * side
      const tint = n === 9 && i % 3 === 0 ? '#968274' : hue(1.11 + ran * 0.86)
      top.lock(
        tint,
        [
          [x - 0.011, y + 0.008, z],
          [x + 0.046 + ran * 0.016, y + 0.024 + 0.049 * ran, z + q + side * 0.028],
          [
            stray ? 0.135 - 0.064 * t : -0.028,
            stray ? y + 0.006 + 0.028 * ran : 0.252 + 0.044 * ran - 0.044 * t,
            side * (0.049 + 0.096 * t + 0.017 * ran),
          ],
          [endX, endY, endZ],
        ],
        width,
        0.5,
        4,
        17
      )
    }
  }
  top.finish(skull, 'hair', 'swatches', curly ? 0.045 : 0.102)
  fringe.build(n)
  if (n === 1) {
    // A woven scrunchie around the base of the high ponytail.
    const band = new Surface()
    band.grid(76, 14, '#a62920', (u, v) => {
      const a = u * tau,
        r =
          0.068 + 0.007 * Math.cos(15 * a + 4 * v) + 0.003 * Math.sin(27 * a) + 0.005 * Math.sin(Math.PI * v)
      return [
        -0.149 - 0.036 * v + 0.26 * r * Math.cos(a),
        0.163 + r * Math.cos(a),
        r * Math.sin(a),
        0.517 + 0.468 * u,
        0.515 + 0.46 * v,
        1.6,
      ]
    })
    band.finish(skull, 'band', 'detail', 0.091)
  }
  if (tie || braid) {
    tail.position.set(tie ? -0.139 : -0.119, tie ? 0.15 : 0.075, 0)
    const L = n === 1 ? 0.354 : n === 0 ? 0.622 : n === 5 ? 0.079 : 0.473
    const count = n === 5 ? 48 : 108
    // Add underlayers so a backlight reveals fine edges without showing
    // the background through the entire ponytail.
    if (n !== 5)
      for (let i = 0; i < 24; i++) {
        const a = i * 0.2618,
          r = random(),
          z = (tie ? 0.046 : 0.093) * Math.sin(a),
          w = 0.047 * Math.cos(a)
        flow.lock(
          hue(0.87),
          [
            [0, 0, z * 0.68],
            [-0.145 + w, tie ? 0.137 : -0.065, z * 1.66],
            [-0.163 + w, -L * 0.61, z * 1.51],
            [-0.237 + w - 0.046 * r, -L * (0.72 + 0.245 * r), z * 1.15],
          ],
          0.015 + r * 0.007,
          0.76,
          7,
          18
        )
      }
    for (let i = 0; i < count; i++) {
      const t = i / count,
        r = random(),
        z = (t - 0.5) * (tie ? 0.105 : 0.214)
      const w = (r - 0.5) * 0.094
      flow.lock(
        hue(),
        [
          [0, 0, z * 0.77],
          [n === 5 ? -0.058 : -0.143 + w, n === 5 ? 0.058 : tie ? 0.127 : -0.07, z * 1.75],
          [n === 5 ? -0.097 : -0.177 + w, -L * 0.58, z * 1.64],
          [n === 5 ? -0.073 - 0.046 * r : -0.298 + r * 0.136, -L * (0.67 + 0.36 * r), z * 1.37],
        ],
        0.0025 + 0.0079 * r,
        0.58,
        5,
        17
      )
    }
    const hair = flow.finish(tail, 'hair', 'swatches', 0.086)
    if (n === 5) return
    const tips = plumage(tail)
    for (let i = 0; i < 54; i++) {
      const r = random(),
        z = (random() - 0.5) * (tie ? 0.114 : 0.226),
        x = -0.179 - 0.149 * r
      tips.lock(
        hue(1.14),
        [
          [0, 0, z * 0.64],
          [-0.163, tie ? 0.167 : -0.08, z * 1.81],
          [x * 0.63, -0.73 * L, z * 1.79],
          [x, -L * (0.73 + 0.39 * random()), z * 1.41],
        ],
        0.064,
        r * 2 - 1
      )
    }
    const veil = tips.build()
    const layers = [hair, veil].map((mesh) => {
      const rest = Float32Array.from(mesh.getVerticesData('position')!),
        bent = rest.slice()
      const flex = Float32Array.from({ length: rest.length / 3 }, (_, i) => clamp(-rest[3 * i + 1] / L))
      mesh.setVerticesData('position', bent, true)
      return { mesh, rest, bent, flex }
    })
    return (t: number, run: number, push: number, fall: number, inertia: number, turn: number) => {
      // All fibres share a delayed bend. A small travelling wave fans
      // the ends without separating flyaways from the main locks.
      for (const { mesh, rest, bent, flex } of layers) {
        for (let i = 0; i < flex.length; i++) {
          const a = flex[i],
            weight = a * a
          const phase = t * 0.126 + n - 2.18 * a + rest[i * 3 + 2] * 2
          const wave = 0.048 * inertia * (0.8 + 0.2 * Math.sin(phase + 3 * a)) + 0.027 * turn
          const swing = wave + 0.023 * Math.sin(phase) + run * 0.045 * Math.sin(phase * 1.82) + 0.035 * fall
          const drag =
            wave * (0.45 + rest[i * 3 + 2]) + 0.018 * Math.cos(phase * 0.9) - 0.068 * push - 0.025 * fall
          bent[3 * i] = rest[3 * i] + weight * drag
          bent[3 * i + 1] = rest[3 * i + 1] + weight * (0.024 * push + 0.75 * swing * swing)
          bent[3 * i + 2] = rest[3 * i + 2] + weight * (swing + rest[i * 3 + 2] * drag)
        }
        mesh.updateVerticesData('position', bent)
      }
    }
  }
}

export function neckline(root: TransformNode, h: Hero) {
  const neck = new Surface(),
    profile = [
      [0.517, 0.096, 0.119, -0.008],
      [0.565, 0.093, 0.118, -0.015],
      [0.61, 0.089, 0.104, -0.016],
      [0.664, 0.078, 0.084, -0.012],
      [0.714, 0.074, 0.081, 0.002],
      [0.775, 0.059, 0.065, -0.006],
      [0.843, 0.084, 0.086, 0.021],
    ]
  const color =
    [
      '#ce9077',
      '#ba7957',
      '#d19370',
      '#dda58c',
      '#b67353',
      '#b27753',
      '#733f2b',
      '#bc845e',
      '#ca8868',
      '#a56543',
    ][h.style] ?? h.skin
  neck.grid(43, 26, color, (u, v) => {
    const a = (u - 0.5) * tau,
      y = 0.52 + v * 0.25,
      tendon = 0.004 * Math.cos(Math.sin(a) * 8 + v * 2)
    const z = (sample(profile, y, 2) + tendon) * Math.sin(a)
    const x = sample(profile, y, 3) + (sample(profile, y, 1) + tendon) * Math.cos(a)
    return [x, y - 0.56, z, 0, 0, 0.88 - 0.41 * clamp((y - 0.66) / 0.098) + 0.037 * Math.sin(a * 9 + v * 3)]
  })
  neck.finish(root, 'neck', '', 0.044)
}
export function collar(root: TransformNode, h: Hero) {
  const opening = new Surface(),
    silk = h.theme === 'ink',
    isSport = h.theme === 'sun',
    high = h.theme === 'dock' || h.theme === 'city'
  opening.grid(56, 17, '#ffffff', (u, v) => {
    const a = (u - 0.5) * tau,
      cs = Math.cos(a),
      sn = Math.sin(a),
      x = cs * (0.174 - 0.055 * v) - 0.003 - 0.003 * v,
      z = sn * (0.256 - 0.13 * v)
    const height = high ? 0.714 : isSport ? 0.609 : 0.689
    const y =
      0.55 + v * (height - 0.55) - Math.max(0, cs) * v * (silk ? 0.052 : 0.018) + 0.006 * Math.sin(a * 9)
    const uvX = clamp(0.5 + (Math.asin(sn) / Math.PI) * 0.93, 0.036, 0.964)
    return [
      x,
      y,
      z,
      ((h.portrait % 5) + uvX) / 5,
      (Math.floor(h.portrait / 5) + 0.035 + (1 - v) * 0.124) / 2,
      0.815,
    ]
  })
  opening.finish(root, 'collar', 'cuirass', 0.081)
}

// Shoulder cap and articulated leaves share the humerus transform. V runs
// from the lower hem up the dome so the tangent frame matches the sleeves.
export function mantle(bone: TransformNode, h: Hero, size: number) {
  const shell = new Surface(),
    seam = new Surface()
  const steel = h.theme === 'sky',
    urban = h.theme === 'city',
    textile = h.theme === 'ink'
  const metal = steel ? '#b58c53' : urban ? '#384460' : textile ? pigment(h.cloth, 0.74) : h.cloth
  const edge = urban ? h.trim : steel ? '#f1cf83' : textile ? '#d99d55' : '#d8d9cf'
  const radius = size * (steel ? 0.754 : urban ? 0.664 : 0.685)
  const layers = steel || textile ? 3 : 2
  const pt = (u: number, t: number, k: number, gap = 0): XYZ => {
    const a = u * tau
    const r = radius * (1 - 0.11 * t - 0.054 * k + 0.03 * Math.cos(4 * a)) + gap
    return [
      1.08 * r * Math.cos(a),
      size * (0.29 - 0.32 * k - 0.415 + 0.44 * t - 0.085 * Math.sin(2 * a) ** 2 * (1 - t)),
      r * Math.sin(a),
    ]
  }
  shell.grid(48, 14, pigment(metal, 0.85), (u, v) => {
    const r = radius * 0.91 * Math.cos(v * 1.567),
      a = u * tau
    return [
      1.08 * r * Math.cos(a),
      size * (0.165 + 0.47 * Math.sin(v * 1.567)),
      r * Math.sin(a),
      0.511 + 0.475 * u,
      0.51 + 0.478 * v,
      1.08,
    ]
  })
  for (let k = layers - 1; k >= 0; k--) {
    shell.grid(48, 9, metal, (u, v) => [
      ...pt(u, v, k),
      (textile ? 0.51 : 0.009) + 0.48 * u,
      0.507 + 0.486 * v,
      textile ? 1.04 : 2.27 + 0.71 * v,
    ])
    for (const t of [0, 0.115, 0.853]) {
      seam.grid(48, 4, t === 0 ? edge : t > 0.2 ? pigment(metal, 0.42) : pigment(edge, 0.63), (u, v) => [
        ...pt(u, t + v * (t === 0 ? 0.057 : 0.024), k, 0.0006 + 0.0016 * Math.sin(v * Math.PI)),
        u,
        v,
        0.72 + 0.28 * Math.sin(v * Math.PI),
      ])
    }
    for (let s = 0; s < 12; s++) {
      const shift = (s + 0.5) / 12
      seam.grid(8, 5, edge, (u, v) => [
        ...pt(
          shift + 0.0065 * Math.cos(u * tau) * v,
          0.32 + 0.069 * Math.sin(u * tau) * v,
          k,
          0.0002 + 0.0035 * Math.sqrt(1 - v * v)
        ),
        u,
        v,
        0.85,
      ])
    }
  }
  shell.finish(bone, 'pauldron', 'detail', steel ? 0.32 : 0.113)
  seam.finish(bone, 'edging', '', urban ? 0.23 : 0.37)
}
