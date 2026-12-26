import fs from 'node:fs'
import { build } from 'esbuild'
const source = await build({ entryPoints: ['src/refine.ts'], format: 'esm', bundle: true, write: false })
const { refine } = await import(
  'data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64')
)
const read = (n) => fs.readFileSync('originals/anatomy/' + n, 'utf8').split(/\r?\n/)
const verts = [],
  parts = {}
let group
for (const line of read('base.obj')) {
  const [cmd, ...tokens] = line.trim().split(/ +/)
  if (cmd === 'v') verts.push(tokens.map(Number))
  if (cmd === 'g') group = parts[tokens[0]] = []
  if (cmd === 'f') group.push(tokens.map((x) => parseInt(x) - 1))
}
function morph(name) {
  const out = verts.map((v) => v.slice())
  for (const line of read(name + '.target')) {
    if (!/^\d/.test(line)) continue
    const [i, x, y, z] = line.trim().split(/ +/).map(Number)
    out[i] = verts[i].map((v, k) => v + [x, y, z][k])
  }
  return out
}
const avg = (vs) => [0, 1, 2].map((k) => vs.reduce((s, v) => s + v[k], 0) / vs.length)
const joint = (v, n) => avg(parts['joint-' + n].flat().map((i) => v[i]))
const names = [
  'asian-female-young',
  'caucasian-female-young',
  'asian-male-young',
  'caucasian-male-young',
  'asian-male-old',
  'african-male-young',
]
const targets = names.map(morph)
const fmt = (v) => v.map((x) => +x.toFixed(3))
// Restrict the base mesh to the facial surface and the hands. Topology is shared across all six shapes.
function region(filter) {
  const faces = parts.body.filter((f) => f.every((i) => filter(targets[0][i])))
  const indices = [...new Set(faces.flat())],
    xref = new Map(indices.map((i, j) => [i, j]))
  return { faces: faces.map((f) => f.map((i) => xref.get(i))), indices }
}
const head = region(([x, y, z]) => y >= 4.74 + (z < 0.85 ? 0.16 : 0) || (y >= 4.36 && Math.abs(x) < 0.865))
const hand = region(
  ([x, y, z]) => x > 3.15 && y < 1.64 && (x - 3.95) * 0.46 + (y - 0.94) * -0.55 + (z - 1.49) * 0.7 > -0.21
)
const quant = (n) => Math.round(n * 1e4)
const binary = (items) => Buffer.from(new Int16Array(items).buffer).toString('base64')
function makeProfile(v) {
  const eye = joint(v, 'l-eye')
  const o = (v[13352][1] + v[13370][1]) / 2
  const lip = v[468][1],
    nose = v[294][1],
    tip = v[780][1]
  const top = Math.max(...head.indices.map((i) => v[i][1]))
  const scale = 0.175 / (o - tip),
    width = 0.049 / eye[0]
  const a = v[13352][2],
    b = v[294][2]
  // Convert source axes into local (forward, up, side); register lips and nose independently.
  const coords = head.indices.flatMap((i) => {
    const [x, y, z] = v[i]
    const pitch = (y - o) * scale
    const Y = 0.012 + (y > o ? ((y - o) * 0.17) / (top - o) : pitch)
    const X = 0.116 + (z - a) * scale
    const Z = x * (width * 0.79 + 0.166 * 0.21)
    return [X, Y, Z].map(quant)
  })
  return {
    coords: binary(coords),
    nose: 0.012 + scale * (nose - o),
    lip: 0.012 + scale * (lip - o),
    eye: eye[0] * (width * 0.79 + 0.166 * 0.21),
  }
}
const minus = (a, b) => a.map((x, i) => x - b[i])
const unit = (a) => a.map((x) => x / Math.hypot(...a))
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x]
const handMesh = (v) => {
  const root = joint(v, 'l-hand')
  const palm = joint(v, 'l-finger-3-1')
  const u = unit(minus(palm, root)),
    axis = unit(minus(joint(v, 'l-finger-2-1'), joint(v, 'l-finger-5-1')))
  const w = unit(cross(u, axis)),
    s = unit(cross(w, u))
  const project = (x) => [s, u, w].map((k) => dot(k, minus(x, palm)) * 0.117)
  const local = hand.indices.flatMap((i) => project(v[i]).map(quant))
  const joints = Array.from({ length: 5 }, (_, i) =>
    Array.from({ length: 4 }, (_, k) => fmt(project(joint(v, 'l-finger-' + (i + 1) + '-' + (k + 1)))))
  )
  return { coords: binary(local), joints }
}
// Subdivide deltas on exactly the same edges as the base mesh, once at build time.
const shapes = [
  ['eye-left-closure', 'eye-right-closure'],
  ['eye-left-slit', 'eye-right-slit', 'eyebrows-left-down', 'eyebrows-right-down', 'nose-compression'],
  ['eyebrows-left-inner-up', 'eyebrows-right-inner-up', 'mouth-depression'],
  ['mouth-open'],
  ['mouth-compression'],
  ['mouth-retraction'],
  ['mouth-corner-puller'],
]
const expressions = shapes.map((group) => {
  const deltas = head.indices.map(() => [0, 0, 0])
  for (const file of group) {
    const target = morph('expressions/' + file)
    head.indices.forEach((i, j) => {
      const [x, y, z] = minus(target[i], verts[i])
      deltas[j][0] += z * 0.166
      deltas[j][1] += y * 0.166
      deltas[j][2] += x * 0.166
    })
  }
  const { out } = refine(deltas, new Int16Array(head.faces.flat()))
  const sparse = []
  out.forEach((v, i) => {
    const d = v.map((x) => Math.round(x * 1e5))
    if (d.some(Boolean)) sparse.push(i, ...d)
  })
  return binary(sparse)
})
const generated = {
  expressions,
  headFaces: binary(head.faces.flat()),
  handFaces: binary(hand.faces.flat()),
  profiles: targets.map(makeProfile),
  hand: handMesh(targets[0]),
}
if (head.faces.concat(hand.faces).some((f) => f.length !== 4)) throw Error('Topology must be quads')
console.log('head/hand faces', head.faces.length, hand.faces.length, generated.hand.joints)
fs.writeFileSync(
  'src/geometry.generated.ts',
  '// Generated by scripts/anatomy.mjs from CC0 MakeHuman geometry.\nexport default ' +
    JSON.stringify(generated) +
    '\n'
)
