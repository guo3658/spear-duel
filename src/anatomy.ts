import { identity, shape, register } from './identity'
import { refine } from './refine'
import { TransformNode, StandardMaterial, Color3, VertexData, Texture } from '@babylonjs/core'
import data from './geometry.generated'
import { clamp, mix, Hero } from './catalog'
import { Surface, hairline } from './sculpt'
import { skinLight } from './finish'

function unpack(s: string) {
  const a = Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  return new Int16Array(a.buffer)
}
type Vertex = number[]
const origin = data.profiles.map((p) => unpack(p.coords))
const quads = unpack(data.headFaces)
const expressions = data.expressions.map(unpack)
const configurations = [
  [0, 1, 0.085, 0.967, 1.027],
  [0, 1, 0.195, 1.036, 0.952],
  [1, 0, 0.421, 0.982, 1.0],
  [0, 1, 0.535, 0.968, 0.976],
  [0, 1, 0.102, 1.018, 0.992],
  [2, 3, 0.12, 1.018, 1],
  [5, 3, 0.06, 1.01, 1.04],
  [3, 2, 0.16, 1.03, 1.03],
  [2, 3, 0.32, 0.995, 0.972],
  [4, 2, 0.28, 1.04, 1.009],
]
const bump = (a: number, b: number) => Math.exp(-((a / b) ** 2))
export function portrait(root: TransformNode, h: Hero) {
  const n = h.portrait,
    [a, b, weight, width, length] = configurations[n] || configurations[0]
  const blend = (k: 'lip' | 'nose' | 'eye') => mix(data.profiles[a][k], data.profiles[b][k], weight)
  const lip = blend('lip'),
    nose = blend('nose'),
    eye = blend('eye') * width,
    eyeY = 0.012
  const src: Vertex[] = []
  for (let j = 0; j < origin[a].length; j += 3) {
    const v = [0, 1, 2].map((k) => mix(origin[a][j + k], origin[b][j + k], weight) * 0.0001)
    v[2] *= width
    v[1] *= length
    if (h.f) {
      shape(v, n)
      v[2] *= 1 - 0.057 * clamp((-v[1] - 0.043) / 0.071)
      v[0] += 0.0023 * clamp((v[0] - 0.082) / 0.031) * bump(v[1] + 0.096, 0.023)
    }
    // Distinct cheekbone, nasal projection, mandibular width and chin length.
    const cheek = bump(v[1] + 0.021, 0.039) * clamp((v[0] - 0.027) / 0.062)
    const jawShape = clamp((-v[1] - 0.045) / 0.075)
    v[2] *=
      1 +
      cheek * [0.023, 0.041, 0.012, -0.012, 0.047, 0.036, 0.023, 0.047, -0.023, 0.055][n] +
      jawShape * [-0.027, 0.028, -0.008, -0.054, 0.023, 0.021, 0.031, 0.071, -0.033, 0.047][n]
    v[0] +=
      bump(v[2], 0.019) *
      bump(v[1] + 0.048, 0.044) *
      clamp((v[0] - 0.085) / 0.057) *
      [0.002, -0.003, 0.001, -0.002, 0.001, 0.004, -0.002, 0.006, 0.005, -0.001][n]
    const tuck = clamp((-0.082 - v[1]) / 0.036) * clamp((0.039 - v[0]) / 0.059)
    v[2] *= 1 - 0.29 * tuck
    v[0] *= 1 - 0.29 * tuck
    // Retain the original under-chin rings and blend the lower neck
    // seam into the articulated neck even as the jaw opens.
    const throat = clamp((-v[1] - 0.131) / 0.064)
    v[0] = mix(v[0], v[0] * 0.22 - 0.029, throat)
    v[2] *= 1 - 0.56 * throat
    if (v[0] < -0.082) v[0] = -0.082 + (v[0] + 0.082) * 0.81
    // Each head has different temples and occipital volume. Fit the portion
    // under the shared scalp without narrowing the visible forehead or ears.
    const az = Math.atan2(v[2] / 0.133, (v[0] + 0.018) / 0.156)
    const ear =
      n === 3 || n === 8
        ? 0
        : clamp((1 - Math.hypot((v[0] + 0.022) / 0.047, (v[1] + 0.016) / 0.073)) / 0.44) *
          clamp((Math.abs(v[2]) - 0.105) / 0.019)
    const under = (1 - ear) * clamp((v[1] - hairline(az, n) + 0.001) / 0.014)
    v[2] += Math.sign(v[2]) * (h.f ? 0.003 : 0.009) * ear
    if (h.f) v[1] -= 0.12 * ear * (v[1] + 0.018)
    if (under) {
      const ellipse = Math.hypot((v[0] + 0.018) / (0.156 - 0.016 * Math.cos(az)), v[2] / 0.133)
      const limit = Math.sqrt(Math.max(0.001, 1 - ((v[1] - 0.02) / 0.174) ** 2))
      const fit = mix(1, Math.min(1, (limit - 0.038) / Math.max(0.001, ellipse)), under)
      v[0] = (v[0] + 0.018) * fit - 0.018
      v[2] *= fit
    }
    src.push(v)
  }
  const face = new Surface(),
    { out, fg } = refine(src, quads)
  face.indices = fg
  // Two of the original colour tiles have a closer match to the concept
  // art. Their eye/lip landmarks differ from those of the 3-column sheet.
  const closeTile = h.f && n !== 2 && n !== 4
  const [cx, eyes, span, tip, mouth, orbitalSlope] = closeTile
    ? identity[n]
    : n === 2
      ? [0.503, 0.381, 0.179, 0.599, 0.738, -0.025]
      : n === 4
        ? [0.497, 0.387, 0.184, 0.587, 0.738, 0.055]
        : [0.5, 0.388, 0.181, 0.589, 0.737, 0]
  const spans = [
    [0.19, -0.04],
    [0.107, closeTile ? 0.012 : 0.125],
    ...(closeTile
      ? [
          [0.064, 0.029],
          [0.047, 0.079],
        ]
      : []),
    [eyeY, eyes],
    [nose, tip],
    [lip, mouth],
    ...(closeTile
      ? [
          [lip - 0.025, 0.945],
          [-0.16, 0.971],
        ]
      : [[-0.163, 0.937]]),
  ]
  const map = (y: number) => {
    let k = 0
    while (k < spans.length - 2 && spans[k + 1][0] > y) k++
    const [top, t] = spans[k],
      [bot, d] = spans[k + 1]
    return mix(t, d, clamp((top - y) / (top - bot)))
  }
  const detail: number[] = [],
    scanUV: number[] = []
  // Precompute smooth muscle masks in the character's own face coordinates.
  const muscles: number[] = []
  function vertex(x: number, y: number, z: number, i: number) {
    const Z = Math.abs(z),
      side = Math.sign(z)
    const dy = y / length
    const [relief, s, t, volume, weight] = register(z, dy, eye, nose, lip)
    const ridge =
      clamp((x - 0.047) / 0.052) *
      (1 - 0.88 * bump(Z - eye, 0.035) * bump(dy - eyeY, 0.019)) *
      (1 - 0.91 * bump(Z, 0.047) * bump(dy - lip, 0.028))
    if (i < out.length) {
      // Transfer the scan's broad facial planes without replacing each
      // character's lids, lip seam or underlying expression topology.
      const mask = ridge * weight * clamp((0.127 - dy) / 0.035) * clamp((dy + 0.156) / 0.035)
      const target = 0.113 + volume + 0.003 * bump(dy - 0.054, 0.045)
      const delta = Math.tanh((target - x) / 0.023) * 0.014
      const identityWeight = [0.33, 0.41, 0.31, 0.35, 0.36, 0.57, 0.46, 0.51, 0.61, 0.48][n]
      x += delta * mask * identityWeight + relief * ridge * (h.f ? [0.63, 0.57, 0.49, 0.55, 0.61][n] : 0.94)
    }
    if (i < out.length && x > 0.045) {
      const front = clamp((x - 0.045) / 0.04)
      const cheek = front * bump(Z - eye - 0.009, 0.027) * bump(dy - eyeY + 0.043, 0.021)
      const corner = front * bump(Z - 0.035, 0.018) * bump(dy - lip, 0.017)
      const brow = front * bump(Z - eye + 0.013, 0.024) * bump(dy - eyeY - 0.034, 0.014)
      const chin = front * bump(Z, 0.046) * bump(dy - lip + 0.027, 0.023)
      if (Math.max(cheek, corner, brow, chin) > 0.008)
        muscles.push(i * 3, cheek, corner, brow, chin, Math.tanh(z / 0.03))
    }
    scanUV.push(s, t)
    const distance = Z / eye
    const lower = clamp((-dy - 0.052) / 0.106)
    const u0 = distance * span * (closeTile ? 1 + lower * [-0.053, 0.044, -0.02, -0.029, -0.042][n] : 1),
      edge = closeTile ? 0.477 - 0.079 * lower : 0.357 - 0.14 * lower ** 1.32
    const cap = closeTile ? 0.346 - 0.089 * lower : 0.267 - 0.096 * lower
    const u1 = u0 < cap ? u0 : cap + (edge - cap) * Math.tanh((u0 - cap) / (edge - cap))
    const sideMask = clamp((0.075 - x) / 0.099)
    const u = closeTile
      ? clamp(
          cx + side * mix(u1, 0.431 + 0.087 * x, sideMask) * (1 - 0.37 * clamp((dy - 0.062) / 0.037)),
          0.012,
          0.988
        )
      : 0.5 + side * mix(u1, 0.273 + 0.45 * x + 0.081 * y, sideMask)
    const relax = n === 2 ? 0.26 : n === 4 ? 0.157 : 0.052
    const adjust =
      ((Z - eye) * orbitalSlope * 0.53 + (dy - eyeY) * relax) * bump(dy - eyeY, 0.024) * bump(Z - eye, 0.049)
    const v = mix(map(dy - adjust), (closeTile ? 0.467 : 0.584) - 0.91 * y - 0.18 * x, sideMask)
    const occ =
      0.996 -
      0.13 * clamp((0.028 - x) / 0.078) -
      0.28 * clamp((-0.124 - y) / 0.051) * clamp((0.086 - x) / 0.05)
    face.positions.push(x, y, z)
    const cols = closeTile ? 3 : 5
    face.uvs.push(((n % cols) + u) / cols, 1 - (Math.floor(n / cols) + clamp(v, 0.012, 0.976)) * 0.5)
    // Attenuate the vertical texture stretch beyond the registered lip/forehead.
    const tone = h.f ? clamp((dy - 0.057) / 0.032) + clamp((lip - 0.024 - dy) / 0.036) : 0
    const color = occ * (1 - 0.08 * tone)
    const spot = n === 0 ? 0.74 * bump(z + 0.06, 0.0034) * bump(dy + 0.014, 0.0036) : 0
    const inlay =
      n === 3 && z < -0.04 && x > 0.054
        ? clamp((Z - 0.04) / 0.01) *
          clamp((0.088 - Z) / 0.009) *
          (0.87 * bump(dy + 0.02 - 0.71 * (Z - 0.049), 0.0025) +
            0.66 * bump(dy + 0.031 - 0.71 * (Z - 0.049), 0.002))
        : 0
    const tint = h.f
      ? [0.018, 0.032, 0.077, 0.038, 0.063][n] *
        bump(dy - lip, 0.014) *
        bump(z, 0.042) *
        clamp((x - 0.071) / 0.042)
      : 0
    const light = h.f
      ? bump(Z - eye + 0.0035, 0.0021) * bump(dy - eyeY - 0.004, 0.0027) * 0.74 * clamp((x - 0.084) / 0.021)
      : 0
    face.colors.push(
      color * (1 - spot - 0.3 * inlay + tint) + light,
      color * (0.988 - spot - 0.54 * inlay - tint * 0.74) + light,
      color * (0.959 - spot + 0.68 * inlay - tint * 0.22) + light,
      1
    )
    if (x > 0.072 && Math.abs(dy - eyeY) < 0.034 && Math.abs(Z - eye) < 0.038)
      detail.push(i, dy - eyeY, Z - eye, v - eyes)
  }
  out.forEach(([x, y, z], i) => vertex(x, y, z, i))
  // The eye whites and irises use the actual portrait, on two independent curved lenses.
  const lenses: number[] = []
  for (const side of [-1, 1]) {
    for (let r = 0; r <= 20; r++)
      for (let col = 0; col <= 36; col++) {
        const u = (col / 36 - 0.5) * 0.078,
          dy = (r / 20 - 0.5) * 0.048
        const x = 0.1145 - 0.009 * (u / 0.039) ** 2 - 0.009 * (dy / 0.024) ** 2 - (0.003 * side * u) / 0.039
        const i = face.positions.length / 3
        vertex(x, eyeY + dy, side * eye + u, i)
        lenses.push(i)
        if (r && col) face.indices.push(i - 38, i - 37, i - 1, i - 1, i - 37, i)
      }
  }
  // The source includes the lip rims but its teeth and oral cavity
  // are separate assets. Fit a recessed palate under the moving lower lip.
  const depth = Math.max(
    ...src.filter((v) => Math.abs(v[2]) < 0.007 && Math.abs(v[1] - lip) < 0.015).map((v) => v[0])
  )
  const inside = new Surface()
  inside.grid(34, 16, '#471e20', (u, v) => {
    const z = (u - 0.5) * 0.082
    return [
      depth - 0.031 - 0.027 * (z / 0.041) ** 2 - 0.007 * v,
      lip * length + 0.004 - 0.028 * v,
      z,
      0,
      0,
      0.42 + 0.42 * v,
    ]
  })
  inside.grid(48, 7, '#dcbda2', (u, v) => {
    const z = (u - 0.5) * 0.062,
      edge = Math.sqrt(1 - (u * 2 - 1) ** 2)
    return [
      depth - 0.026 - 0.019 * (z / 0.031) ** 2,
      lip * length + 0.004 - 0.01 * v * edge,
      z,
      0,
      0,
      0.62 - 0.084 * Math.cos(605 * z) - 0.23 * (1 - v),
    ]
  })
  inside.finish(root, 'palate', '', 0.004)
  const m = face.finish(root, 'skin', closeTile ? 'identity' : 'visage', h.f ? 0.073 : 0.095),
    mat = m.material as StandardMaterial
  skinLight(mat)
  let closure = 0,
    offset = 0
  mat.onBindObservable.add(() => {
    const effect = mat.getEffect()
    effect?.setFloat4('orbitData', cx, eyes, span, closeTile ? 3 : 5)
    effect?.setFloat4('lidData', closure, offset, 0, 0)
  })
  mat.emissiveColor = new Color3(0.039, 0.026, 0.023)
  // Microstructure comes from the head scan. Cloth grain over the
  // albedo made convex cheeks look pitted at cinematic distances.
  mat.specularPower = 74
  m.setVerticesData('uv3', scanUV)
  const normal = new Texture('/art/scan-normal.jpg', m.getScene())
  normal.coordinatesIndex = 2
  normal.level = h.f ? 0.105 : 0.34
  mat.bumpTexture = normal
  const gloss = new Texture('/art/scan-spec.jpg', m.getScene())
  gloss.coordinatesIndex = 2
  gloss.level = 0.88
  mat.specularTexture = gloss
  const base = Float32Array.from(face.uvs),
    uv = base.slice(),
    orig = Float32Array.from(face.positions),
    pos = orig.slice()
  const normals = new Float32Array(pos.length)
  m.setVerticesData('uv', uv, true)
  m.setVerticesData('position', pos, true)
  m.setVerticesData('normal', m.getVerticesData('normal')!, true)
  let lastGaze = -2,
    previous: number[] = []
  const mood = [
    [0.12, 0.0, 0.04, 1.04, 227],
    [0.026, 0.05, 0.24, 0.91, 192],
    [0.058, 0.056, 0.032, 0.89, 274],
    [0.059, 0.01, 0.12, 0.88, 206],
    [0.106, 0.073, 0.041, 0.82, 249],
    [0.075, 0.035, 0.028, 0.88, 232],
    [0.048, 0.049, 0.127, 1.06, 182],
    [0.153, 0.067, 0.008, 0.79, 271],
    [0.043, 0.084, 0.036, 0.9, 219],
    [0.097, 0.031, 0.098, 0.98, 245],
  ][n] ?? [0.094, 0.02, 0.04, 0.94, 243]
  return (
    t: number,
    strain: number,
    effort: number,
    concentration: number,
    smile = 0,
    fatigue = 0,
    impact = 0,
    release = 0,
    lag = 0
  ) => {
    const phase = ((t + 17 * n) % mood[4]) - mood[4] * 0.53
    // Eyelids shut quickly and take longer to open. Keep left and right
    // slightly out of phase, including during a fractional replay step.
    const u = clamp(1 - Math.abs(phase) / (phase < 0 ? 3.4 : 6.7))
    const blink = clamp(Math.max(u * u * (3 - 2 * u) * (1 - concentration), strain * 1.24))
    const side = n % 2 ? 1 : -1
    offset = side * blink * (1 - blink) * (0.19 + 0.21 * impact)
    const tension = impact * (0.78 + 0.2 * mood[3])
    const relax = 1 - 0.6 * release
    // Brief refixations separated by stillness. Avoid a continuously
    // swimming pupil, especially in the long-lens finishing shot.
    const tick = (t + n * 23) / (62 + n * 1.7)
    const interval = Math.floor(tick),
      phaseEye = clamp((tick - interval) * 18)
    const fixation = (j: number) => Math.sin(4.11 * j + n * 0.71) * 0.86
    const gaze =
      mix(fixation(interval - 1), fixation(interval), phaseEye ** 2 * (3 - 2 * phaseEye)) *
      (1 - 0.9 * concentration) *
      (1 - release)
    const weights = [
      blink * 0.24,
      mood[0] * (1 - strain) + 0.49 * concentration + 0.63 * strain * relax + 0.11 * fatigue,
      mood[1] * (1 - concentration) + 0.56 * strain * relax + 0.18 * fatigue,
      0.187 * lag + 0.255 * mood[3] * clamp(effort) + 0.123 * strain * relax + 0.029 * fatigue,
      concentration * 0.39,
      0.11 * lag + 0.42 * strain * relax + 0.13 * effort,
      mood[2] * (1 - strain) * (1 - concentration) + smile * 0.36,
    ]
    closure = blink
    if (gaze !== lastGaze) {
      for (const k of lenses) uv[k * 2] = base[k * 2] + 0.00072 * gaze
      m.updateVerticesData('uv', uv)
      lastGaze = gaze
    }
    // A face must look identical after speech and when seeking in the replay.
    // Cache only exact repeats and update lighting with the same pose.
    const state = [...weights, tension, release, offset, lag]
    if (!previous.length || state.some((v, k) => v !== previous[k])) {
      pos.set(orig)
      weights.forEach((v, k) => {
        if (v < 0.0001) return
        const delta = expressions[k]
        for (let i = 0; i < delta.length; i += 4) {
          const j = delta[i] * 3
          for (let axis = 0; axis < 3; axis++) pos[j + axis] += v * delta[i + axis + 1] * 0.00001
        }
      })
      // The cheek tightens on contact, then the lower jaw trails the skull.
      if (tension || release || lag)
        for (let i = 0; i < muscles.length; i += 6) {
          const j = muscles[i],
            cheek = muscles[i + 1],
            lip = muscles[i + 2],
            brow = muscles[i + 3],
            chin = muscles[i + 4],
            z = muscles[i + 5]
          const pull = tension * (1 + z * side * 0.27)
          pos[j] -= 0.0021 * lag * chin
          pos[j + 1] -= 0.0042 * lag * chin + 0.0013 * lag * lip
          pos[j + 2] += 0.0022 * side * lag * lip
          pos[j] += 0.0018 * cheek * pull - 0.0015 * chin * release
          pos[j + 1] +=
            (0.0034 * cheek - 0.0031 * brow) * pull +
            0.0021 * z * side * tension * lip -
            0.0032 * chin * release
          pos[j + 2] += 0.0016 * z * (lip - brow) * pull + 0.0011 * side * release * chin
        }
      if (blink > 0)
        for (let i = 0; i < detail.length; i += 4) {
          const k = detail[i],
            y = detail[i + 1],
            z = detail[i + 2]
          pos[k * 3 + 1] -=
            clamp((0.036 - Math.abs(z)) / 0.014) *
            clamp((0.031 - Math.abs(y)) / 0.016) *
            (blink + offset * Math.sign(orig[k * 3 + 2])) *
            y *
            0.24
        }
      m.updateVerticesData('position', pos)
      VertexData.ComputeNormals(pos, face.indices, normals)
      m.updateVerticesData('normal', normals)
      previous = state
    }
    return {
      eyeBlinkLeft: clamp(blink + offset),
      eyeBlinkRight: clamp(blink - offset),
      jawOpen: clamp(weights[3] * 1.36 + 0.12 * release),
      browDownLeft: weights[1],
      browDownRight: weights[1],
      mouthSmileLeft: weights[6],
      mouthSmileRight: weights[6],
      cheekSquintLeft: weights[5],
      cheekSquintRight: weights[5],
      browInnerUp: 0.11 * fatigue + 0.29 * lag + 0.085 * release,
      eyeSquintLeft: (0.16 + 0.34 * concentration + 0.17 * effort) * (1 - blink),
      eyeSquintRight: (0.14 + 0.31 * concentration + 0.16 * effort) * (1 - blink),
      eyeWideLeft: 0.135 * effort * (1 - blink) * (1 - concentration),
      eyeWideRight: 0.122 * effort * (1 - blink) * (1 - concentration),
      noseSneerLeft: tension * (0.34 + side * 0.09) + effort * 0.09,
      noseSneerRight: tension * (0.34 - side * 0.09) + effort * 0.09,
      mouthPressLeft: (0.36 * concentration + 0.22 * effort) * (1 - strain),
      mouthPressRight: (0.4 * concentration + 0.2 * effort) * (1 - strain),
      mouthFrownLeft: 0.29 * tension + 0.08 * fatigue,
      mouthFrownRight: 0.24 * tension + 0.08 * fatigue,
      mouthLowerDownLeft: 0.33 * lag + 0.12 * strain,
      mouthLowerDownRight: 0.27 * lag + 0.09 * strain,
    }
  }
}
