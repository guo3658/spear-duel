import type { Celebration } from './ending'
import { weightTransfer } from './balance'
import { handling } from './handling'
import { adjustment } from './choreography'
import { panels, bladeContact } from './drape'
import { braceImpulse, performed } from './combat'
import { bowPoint, recurve } from './recurve'
import { steelLight, laminateLight, javelinLight } from './finish'
import { guideEdge, Hull, Meet } from './contact'
import { smooth, swing, moves } from './arsenal'
import { solveElbow, fitCombatElbow } from './limbs'
import {
  Scene,
  Mesh,
  MeshBuilder,
  TransformNode,
  Vector3,
  Color3,
  StandardMaterial,
  VertexData,
  Quaternion,
  Ray,
} from '@babylonjs/core'
import { retarget, fallingPose } from './retarget'
import { portrait } from './anatomy'
import { grip } from './digits'
import { mantle, hairstyle, neckline, collar, tunic, skirt, pigment, Surface } from './sculpt'
import { Hero, Point, mix, clamp, ground, Arena } from './catalog'
import { pose, Fighter, rad, Scar, impactResponse } from './game'
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export const tint = (hex: string) => Color3.FromHexString(hex)
export const teams = ['#ff4933', '#29ccff']
type Node = TransformNode
// Bake colored components sharing one bone into one mesh and one draw call.
export class Parts {
  raw: Mesh[] = []
  constructor(public scene: Scene) {}
  part(m: Mesh, col: string, x: number, y: number, z: number, rz = 0, ry = 0, rx = 0) {
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    const c = tint(col),
      colors: number[] = []
    for (let i = 0; i < m.getTotalVertices(); i++) colors.push(c.r, c.g, c.b, 1)
    m.setVerticesData('color', colors)
    this.raw.push(m)
    return m
  }
  oval(
    col: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
    rx = 0,
    seg = 6
  ) {
    return this.part(
      MeshBuilder.CreateSphere('', { diameterX: w, diameterY: h, diameterZ: d, segments: seg }, this.scene),
      col,
      x,
      y,
      z,
      rz,
      ry,
      rx
    )
  }
  box(col: string, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
    return this.part(
      MeshBuilder.CreateBox('', { width: w, height: h, depth: d }, this.scene),
      col,
      x,
      y,
      z,
      rz,
      ry,
      rx
    )
  }
  cone(
    col: string,
    x: number,
    y: number,
    z: number,
    b: number,
    t: number,
    h: number,
    rz = 0,
    flat = 1,
    n = 12
  ) {
    const m = MeshBuilder.CreateCylinder(
      '',
      { diameterTop: t, diameterBottom: b, height: h, tessellation: n },
      this.scene
    )
    m.scaling.z = flat
    return this.part(m, col, x, y, z, rz)
  }
  // Elliptical cross sections sculpt the shape from base to crown.
  form(col: string, rows: number[][], n = 18) {
    const positions: number[] = [],
      indices: number[] = [],
      normals: number[] = []
    rows.forEach(([y, w, d, x = 0], j) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          k = j * n + i,
          h = j * n + ((i + 1) % n)
        positions.push(x + (Math.cos(a) * w) / 2, y, (Math.sin(a) * d) / 2)
        if (j > 0) indices.push(k - n, h - n, k, k, h - n, h)
      }
    })
    VertexData.ComputeNormals(positions, indices, normals)
    const m = new Mesh('', this.scene),
      v = new VertexData()
    Object.assign(v, { positions, indices, normals, uvs: new Array((positions.length / 3) * 2).fill(0) })
    v.applyToMesh(m)
    return this.part(m, col, 0, 0, 0)
  }
  bake(parent: Node, shine = 0.14) {
    const m = Mesh.MergeMeshes(this.raw, true, true)!,
      mat = new StandardMaterial('atelier', this.scene)
    mat.specularColor = new Color3(shine, shine, shine)
    mat.specularPower = 34
    mat.backFaceCulling = false
    m.material = mat
    m.parent = parent
    m.receiveShadows = true
    this.raw = []
    return m
  }
}
export function spear(scene: Scene, parent: Node, team: number, h: Hero) {
  const q = new Parts(scene),
    a = teams[team],
    metal = h.theme === 'sky' ? h.trim : '#f3e0ba',
    tech = h.theme === 'city'
  q.cone(tech ? '#293954' : '#55352a', -1.2, 0, 0, 0.029, 0.04, 1.86, -Math.PI / 2)
  q.cone('#242030', -1, 0, 0, 0.046, 0.046, 0.47, -Math.PI / 2)
  for (let i = 0; i < 7; i++) q.cone(metal, -0.83 - 0.057 * i, 0, 0, 0.048, 0.048, 0.009, -1.69)
  q.cone(metal, -2.12, 0, 0, 0.008, 0.063, 0.17, -Math.PI / 2)
  q.cone(a, -0.408, 0, 0, 0.051, 0.054, 0.139, -Math.PI / 2)
  q.cone('#614533', -0.304, 0, 0, 0.061, 0.052, 0.165, -Math.PI / 2)
  for (let i = 0; i < 5; i++)
    q.cone(i % 2 ? metal : '#996734', -0.376 + i * 0.031, 0, 0, 0.066, 0.066, 0.014, -Math.PI / 2)
  const steel = new Mesh('blade', scene),
    data = new VertexData()
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = [],
    colors: number[] = []
  const points = [
    [0, 0, 0],
    [-0.189, 0.046, 0],
    [-0.296, 0, 0],
    [-0.189, -0.046, 0],
  ]
  for (const k of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const j = positions.length / 3
      positions.push(...points[i], ...points[(i + 1) % 4], -0.18, 0, k * 0.027)
      indices.push(j, j + 1, j + 2)
      const tone = tint(tech ? h.trim : ['#ccdce8', '#778696', '#485565', '#92a7b6'][i])
      for (const v of [1, 0.77, 1.31]) colors.push(tone.r * v, tone.g * v, tone.b * v, 1)
    }
  VertexData.ComputeNormals(positions, indices, normals)
  Object.assign(data, {
    positions,
    indices,
    normals,
    colors,
    uvs: new Array((positions.length / 3) * 2).fill(0),
  })
  data.applyToMesh(steel)
  q.raw.push(steel)
  for (const k of [-1, 1]) q.oval(metal, -0.221, 0, k * 0.018, 0.138, 0.007, 0.009)
  q.cone(a, -1.95, 0, 0, 0.051, 0.051, 0.21, -Math.PI / 2)
  if (h.theme === 'ink' || team === 0)
    for (let i = -1; i < 2; i++)
      q.oval(a, -0.46, -0.035 + 0.02 * i, i * 0.02, 0.25, 0.026, 0.016, 0.22 - i * 0.19)
  const mesh = q.bake(parent, 0.49)
  javelinLight(mesh.material as StandardMaterial)
  return mesh
}
// The tip is the local origin of every projectile. Hand grips are offsets from it.
export function sidearm(scene: Scene, parent: Node, kind: 'knife' | 'saber' | 'arrow' | 'bow', team: number) {
  const p = new Parts(scene),
    gold = '#ebbd72',
    edge = '#f0fbff',
    steel = '#8aa3b4',
    dark = '#253041',
    accent = teams[team]
  if (kind === 'arrow') {
    p.cone('#a87546', -0.455, 0, 0, 0.021, 0.019, 0.78, -Math.PI / 2)
    p.cone(steel, -0.07, 0, 0, 0.075, 0, 0.14, -Math.PI / 2, 0.55, 4)
    for (const s of [-1, 1]) {
      for (let n = 0; n < 11; n++) {
        const t = n / 10
        p.oval(
          n === 0 || n === 10 ? gold : accent,
          -0.817 + t * 0.128,
          s * (0.014 + 0.014 * (1 - t)),
          0,
          0.036,
          0.009,
          0.005,
          -s * (0.59 + 0.1 * t)
        )
      }
    }
    for (const x of [-0.838, -0.665, -0.19, -0.177]) p.cone(dark, x, 0, 0, 0.024, 0.024, 0.009, -Math.PI / 2)
    p.cone(gold, -0.154, 0, 0, 0.034, 0.034, 0.036, -Math.PI / 2)
  } else if (kind === 'bow') {
    for (const side of [-1, 1]) {
      // Laminate the limbs along a recurved profile with brass nocks.
      let x = 0,
        y = 0
      for (let n = 1; n <= 16; n++) {
        const t = n / 16,
          X = bowPoint(t),
          Y = side * t * 0.81
        const a = Math.atan2(Y - y, X - x),
          L = Math.hypot(X - x, Y - y)
        p.box(
          n === 5 || n === 14 || n === 16 ? gold : '#63382b',
          (x + X) / 2,
          (y + Y) / 2,
          0,
          L + 0.007,
          n <= 2 ? 0.045 : 0.059 - 0.034 * t,
          n <= 2 ? 0.031 : 0.039,
          a
        )
        p.box(n < 6 ? accent : gold, (x + X) / 2 + 0.01, (y + Y) / 2, -0.021, L + 0.004, 0.009, 0.006, a)
        // A gilded outer laminate and inlaid bindings. The metal nocks
        // deform with the same stave as the string's attachment points.
        p.box('#dfa869', (x + X) / 2 - 0.014, (y + Y) / 2, 0, L + 0.003, 0.004, 0.042, a)
        if (n === 4 || n === 9 || n === 15) {
          for (let k = -1; k <= 1; k++) {
            p.box(
              k ? gold : '#232130',
              (x + X) / 2 + 0.01 * k * Math.cos(a),
              (y + Y) / 2 + 0.01 * k * Math.sin(a),
              0,
              0.006,
              0.064 - 0.034 * t,
              0.046,
              a
            )
          }
        }
        x = X
        y = Y
      }
    }
    p.cone(dark, 0, 0, 0, 0.066, 0.066, 0.24)
    for (const d of [-1, 1]) {
      p.cone(gold, -0.12, d * 0.81, 0, 0.037, 0.037, 0.037, 0, 0.87, 16)
      p.oval(accent, -0.119, d * 0.809, -0.016, 0.017, 0.016, 0.009)
      for (const z of [-0.022, 0.022]) p.oval(gold, 0, d * 0.143, z, 0.04, 0.078, 0.009, 0, 0, 0, 9)
    }
    for (let j = -4; j <= 4; j++) p.cone(j % 3 ? gold : accent, 0, j * 0.027, 0, 0.069, 0.069, 0.007, 0.08)
  } else {
    const small = kind === 'knife',
      length = small ? 0.32 : 1.02,
      handle = small ? 0.2 : 0.34
    // Blade facets on both faces, tapering into an upswept point.
    const verts: number[] = [],
      ind: number[] = [],
      colors: number[] = [],
      normals: number[] = []
    // The sharpened edge, fuller and spine have separate normals.
    const profile = [
      [-1, 0, edge],
      [-0.84, 0.13, '#d5e4ea'],
      [-0.73, 0.215, '#f2f7fc'],
      [-0.47, 0.265, '#8399ae'],
      [0.28, 0.243, '#657789'],
      [0.34, 0.22, '#435466'],
      [0.42, 0.16, '#253342'],
      [0.51, 0.162, '#35445b'],
      [0.61, 0.24, '#b6cacf'],
      [0.69, 0.26, '#637589'],
      [0.82, 0.23, '#435266'],
      [0.9, 0.175, '#a6c0ce'],
      [1, 0.025, dark],
    ] as const
    for (const side of [-1, 1]) {
      for (let n = 0; n <= 36; n++) {
        const t = n / 36,
          x = -length + (length - 0.1) * t + 0.1
        const w = (small ? 0.048 : 0.072) * (1 + 0.35 * t) * (1 - t ** 9),
          y = small ? 0 : 0.11 * (t ** 4 - 1)
        for (const [row, [f, depth, tone]] of profile.entries()) {
          const k = verts.length / 3,
            m = profile.length
          verts.push(x, y + w * f, side * w * depth)
          const c = tint(tone)
          const grain = 0.94 + 0.06 * Math.sin(t * 22 + f * 0.5)
          colors.push(c.r * grain, c.g * grain, c.b * grain, 1)
          if (n && row) {
            if (side === -1) ind.push(k - m - 1, k - m, k, k - m - 1, k, k - 1)
            else ind.push(k - m - 1, k, k - m, k - m - 1, k - 1, k)
          }
        }
      }
    }
    const mesh = new Mesh('edge', scene),
      data = new VertexData()
    VertexData.ComputeNormals(verts, ind, normals)
    Object.assign(data, {
      positions: verts,
      indices: ind,
      normals,
      colors,
      uvs: new Array((verts.length / 3) * 2).fill(0),
    })
    data.applyToMesh(mesh)
    p.raw.push(mesh)
    const y = small ? 0 : -0.11
    // The blade's node is offset in depth so the handle axis is at +18 mm.
    // Center the actual grip on that axis as well as its collision guide.
    p.cone(
      '#392c32',
      -length - (small ? 0.014 : 0.032),
      y,
      0.018,
      0.042,
      0.038,
      small ? 0.15 : handle,
      -Math.PI / 2
    )
    p.cone(
      gold,
      -length + (small ? 0.097 : 0.118),
      y,
      0,
      small ? 0.096 : 0.195,
      small ? 0.096 : 0.195,
      0.031,
      -Math.PI / 2,
      0.44
    )
    p.cone(accent, -length + 0.06, y, 0.018, 0.052, 0.05, 0.034, -Math.PI / 2)
    for (let j = 0; j < 6; j++)
      p.cone(
        j === 5 ? gold : '#96664d',
        -length + 0.032 - j * handle * 0.105,
        y,
        0.018,
        0.044,
        0.044,
        0.012,
        -1.75
      )
    if (!small)
      for (const z of [-1, 1]) {
        for (const [k, r] of [
          [0, 0.029],
          [1, 0.019],
          [2, 0.012],
        ]) {
          p.oval(
            k === 0 ? '#e7b25f' : k === 1 ? '#3a2834' : accent,
            -length + 0.129,
            y,
            z * (0.046 + 0.002 * k),
            r,
            r,
            0.006,
            0,
            0,
            0,
            9
          )
        }
        for (const j of [-1, 1]) {
          p.oval('#72401f', -length + 0.117, y + j * 0.077, z * 0.024, 0.018, 0.023, 0.014)
          for (let k = 0; k < 3; k++) {
            const x = -length + 0.185 + 0.032 * k
            p.box('#c39c5b', x, y - 0.012, z * 0.02, 0.02, 0.02, 0.003, Math.PI / 4)
            p.box('#304252', x, y - 0.012, z * 0.022, 0.012, 0.012, 0.002, Math.PI / 4)
          }
        }
      }
    if (small) p.oval(gold, -length - 0.083, y, 0.018, 0.021, 0.047, 0.046)
    else p.oval(gold, -length - handle * 0.53, y, 0.018, 0.046, 0.061, 0.058)
  }
  const mesh = p.bake(parent, 0.61)
  mesh.name = kind
  if (kind === 'saber' || kind === 'knife') steelLight(mesh.material as StandardMaterial)
  if (kind === 'bow') laminateLight(mesh.material as StandardMaterial)
  return mesh
}
function mountedGear(scene: Scene, parent: Node, team: number) {
  const saber = sidearm(scene, parent, 'saber', team),
    knife = sidearm(scene, parent, 'knife', team),
    bow = sidearm(scene, parent, 'bow', team),
    arrow = sidearm(scene, parent, 'arrow', team)
  let stave: { x: number[]; y: number[] } | undefined
  const flex = recurve(bow)
  const strings = [-1, 1].map(() => {
    const parts = new Parts(scene)
    parts.box('#edd6ab', 0, 0, 0, 1, 0.006, 0.006)
    const string = parts.bake(parent)
    string.name = 'bowstring'
    return string
  })
  const mount = (p: Fighter, hands: Node[], fall: number, salute: number, finish?: Celebration) => {
    const show = !p.roll && p.switching < 9
    const loading = p.weapon === 'bow' && show
    bow.setEnabled(loading)
    arrow.setEnabled(loading && !p.action && p.cd < 6 && fall < 0.15 && salute < 0.22)
    saber.setEnabled(show && p.weapon === 'saber')
    knife.setEnabled(show && p.weapon === 'knife' && (!p.cd || !!p.action))
    const a = finish || (!fall && !p.roll) ? hands[0].rotation.z : swing(p).tilt + 0.235 * braceImpulse(p)
    if (saber.isEnabled() || knife.isEnabled()) {
      const o = p.weapon === 'saber' ? saber : knife,
        len = o === saber ? 1.02 : 0.32,
        offset = o === saber ? 0.11 : 0
      o.rotationQuaternion = null
      o.rotation.z = a
      o.position
        .copyFrom(hands[0].position)
        .addInPlace(
          V(Math.cos(a) * len - Math.sin(a) * offset, Math.sin(a) * len + Math.cos(a) * offset, -0.018)
        )
    }
    for (const l of strings) l.setEnabled(loading)
    if (!loading) return
    const center = hands[1].position,
      recovery = p.cd ? 1 - smooth((32 - p.cd - 6) / 24) : 0,
      ang = finish
        ? hands[1].rotation.z - Math.PI * 0.5
        : rad(p.angle) * (p.cd ? recovery * clamp(p.lastDraw / 5) : clamp(p.charge / 5))
    bow.position.copyFrom(center)
    bow.rotation.z = ang
    const dir = V(Math.cos(ang), Math.sin(ang), 0),
      pull = clamp(p.charge / 44)
    const nock = center.subtract(dir.scale(0.27 + 0.45 * pull))
    if (p.charge && !finish) {
      nock.copyFrom(hands[0].position)
      if (p.wind) {
        const pin = V(0.18 - 0.1 * dir.x, 1.49 - parent.position.y + p.y - 0.1 * dir.y, -0.235)
        // Short taps start close to the brace height. The release is
        // one-way: never draw the nock back through the opening fingers.
        const step = pin.subtract(nock)
        const forward = Vector3.Dot(step, dir)
        const phase = smooth(1 - p.wind / 5)
        nock.addInPlace(dir.scale(Math.max(0.036, forward) * phase))
        nock.addInPlace(step.subtract(dir.scale(forward)).scale(phase * smooth(forward / 0.19)))
      }
    }
    const since = 32 - p.cd
    const pulse =
      p.cd && !p.action ? clamp(p.lastDraw / 44) * Math.exp(-since * 0.29) * Math.sin(since * 1.76) : 0
    if (p.cd && !p.action) nock.addInPlace(dir.scale(0.052 * pulse))
    const tip = flex(nock.subtract(center), ang, -11 * pulse)
    // Turn the stave about its own long axis to clear the bracing arm.
    const cant = salute * (0.78 + 0.27 * (finish?.rack ?? 0))
    bow.rotationQuaternion = null
    if (cant) {
      const out = V(-Math.sin(ang), Math.cos(ang), 0)
      const q = Quaternion.RotationAxis(out, cant)
      bow.rotationQuaternion = q.multiply(Quaternion.RotationAxis(V(0, 0, 1), ang))
      hands[1].rotationQuaternion = q.multiply(Quaternion.RotationAxis(V(0, 0, 1), hands[1].rotation.z))
      nock.copyFrom(center.add(nock.subtract(center).applyRotationQuaternion(q)))
    }
    stave = tip.arc
    // Seat the arrow above the bow hand, on the camera side of the riser.
    const rest = center.add(V(-0.092 * Math.sin(ang), 0.092 * Math.cos(ang), -0.073))
    const axis = rest.subtract(nock).normalize()
    arrow.position.copyFrom(nock).addInPlace(axis.scale(0.86))
    arrow.rotationQuaternion = Quaternion.FromUnitVectorsToRef(V(1), axis, Quaternion.Identity())
    strings.forEach((l, i) => {
      const end = center.add(
        V(
          tip.x * Math.cos(ang) - (i ? 1 : -1) * tip.y * Math.sin(ang),
          tip.x * Math.sin(ang) + (i ? 1 : -1) * tip.y * Math.cos(ang),
          0
        )
      )
      if (cant)
        end.copyFrom(
          center.add(
            end
              .subtract(center)
              .applyRotationQuaternion(Quaternion.RotationAxis(V(-Math.sin(ang), Math.cos(ang), 0), cant))
          )
        )
      const vec = end.subtract(nock)
      l.position.copyFrom(Vector3.Lerp(end, nock, 0.5))
      l.scaling.x = vec.length()
      l.rotationQuaternion = Quaternion.FromUnitVectorsToRef(V(1), vec.normalize(), Quaternion.Identity())
    })
  }
  return {
    get stave() {
      return stave
    },
    mount,
    saber,
    knife,
    bow,
    arrow,
    strings,
  }
}
const dark = '#222232',
  leather = '#4b302b',
  gold = '#ffcf76'
function pivot(scene: Scene, parent: Node) {
  const n = new TransformNode('', scene)
  n.parent = parent
  return n
}
// Keep the rear part of the shaft beside the throwing shoulder until it
// has passed the face. Only the rendered depth changes, never the hit test.
const RELEASE_Z = -0.475
export function flightDepth(t: number, b: { t: number; vx: number }, target: number) {
  const u = clamp((((t - b.t) * Math.abs(b.vx)) / 60 - 0.65) / 0.75)
  return mix(RELEASE_Z, target, u * u * (3 - 2 * u))
}
export function model(scene: Scene, parent: Node, h: Hero, team: number) {
  const root = pivot(scene, parent),
    body = pivot(scene, root),
    skull = pivot(scene, root),
    lappet = pivot(scene, skull)
  const q = new Parts(scene),
    { f, cloth: c, hair: b, skin: s, trim: g, style: n } = h,
    a = teams[team]
  const armor = h.theme === 'sky',
    tech = h.theme === 'city',
    sport = h.theme === 'sun',
    ink = h.theme === 'ink',
    rescue = h.theme === 'dock'
  const width = f ? 0.94 : 1.13
  const face = portrait(skull, h)
  const breeze = hairstyle(skull, lappet, h)
  const bronze = '#ba7842',
    trim = pigment(g, 0.87),
    skin = pigment(s, 0.824)
  for (const side of [-1, 1]) {
    if (f && !sport) {
      q.oval(g, 0.001, -0.059, 0.128 * side, 0.014, 0.017, 0.012)
      if (ink) q.cone(c, 0.004, -0.097, side * 0.128, 0.012, 0.006, 0.061, 0.08)
    }
    if (n === 3) {
      q.oval(dark, -0.027, -0.001, 0.143 * side, 0.113, 0.115, 0.054)
      q.oval(g, -0.027, -0.001, 0.166 * side, 0.09, 0.088, 0.017)
      q.oval('#18222e', -0.027, -0.001, 0.174 * side, 0.072, 0.069, 0.02)
      q.oval('#67788a', -0.027, -0.001, 0.182 * side, 0.036, 0.035, 0.011)
      for (let i = 0; i < 14; i++) {
        const t = (i * Math.PI) / 7
        q.box(
          i % 7 ? '#94a3af' : g,
          -0.027 + 0.029 * Math.cos(t),
          -0.001 + 0.029 * Math.sin(t),
          side * 0.181,
          0.004,
          0.006,
          0.003,
          t
        )
      }
      q.oval('#223644', -0.027, -0.001, 0.188 * side, 0.029, 0.029, 0.007, 0, 0, 0, 12)
      q.oval(g, -0.027, -0.001, 0.192 * side, 0.014, 0.014, 0.003, 0, 0, 0, 10)
      if (side === -1) {
        const mic = new Surface()
        mic.lock(
          '#25384a',
          [
            [-0.022, -0.034, -0.16],
            [0.004, -0.078, -0.157],
            [0.083, -0.08, -0.13],
            [0.13, -0.092, -0.067],
          ],
          0.0053,
          0.87,
          10,
          25,
          1
        )
        mic.finish(skull, 'boom', '', 0.23)
        q.oval('#293947', 0.13, -0.092, -0.067, 0.033, 0.016, 0.018, 0, 0, 0, 10)
        q.oval(g, 0.139, -0.091, -0.073, 0.014, 0.005, 0.005)
      }
    }
    if (n === 8) {
      // Rest the amber wraparound goggles on the brow.
      const glass = new Surface()
      const lens = (t: number, v: number, offset = 0): [number, number, number] => {
        const a = 0.017 + t * 1.37
        const rise = 0.018 * Math.sin(Math.PI * t)
        return [
          -0.015 + (0.159 + offset) * Math.cos(a),
          0.071 + 0.032 * t + rise * 0.52 + (0.041 + rise) * v,
          side * (0.166 + offset) * Math.sin(a),
        ]
      }
      glass.grid(62, 18, '#bc5513', (u, v) => [
        ...lens(u, v),
        u,
        v,
        0.68 + v * 0.48 + 0.13 * Math.sin(27 * u + v * 3),
      ])
      for (const v of [0, 1])
        glass.grid(62, 6, '#172438', (u, t) => [
          ...lens(u, v + (t - 0.5) * 0.17, 0.004 * Math.sin(Math.PI * t)),
          u,
          t,
          0.91 + 0.22 * t,
        ])
      for (const u of [0, 1])
        glass.grid(8, 18, '#232d40', (t, v) => [...lens(u + (t - 0.5) * 0.042, v, 0.003), t, v])
      glass.grid(34, 2, '#ffe8a6', (u, t) => [
        ...lens(0.034 + 0.52 * u, 0.8 + 0.053 * t - 0.049 * u, 0.0009),
        u,
        t,
      ])
      glass.finish(skull, 'goggles', '', 0.48)
      q.box('#20242b', -0.009, 0.116, side * 0.17, 0.046, 0.047, 0.016, -0.19)
      q.box(g, -0.008, 0.118, side * 0.18, 0.025, 0.015, 0.007, -0.19)
    }
  }
  if (n === 0 || n === 1 || n === 5) {
    q.oval(b, -0.145, 0.155, 0, 0.112, n === 5 ? 0.166 : 0.135, 0.127, 0.68)
    q.oval(n === 5 ? bronze : c, -0.103, 0.154, 0, 0.088, 0.083, 0.13, 0.68)
    if (ink) {
      q.cone(g, -0.148, 0.176, 0, 0.008, 0.012, 0.277, 0.89)
      q.oval(g, -0.25, 0.257, 0, 0.026, 0.028, 0.025)
    }
    if (n === 0) {
      const knot = new Surface()
      for (let k = 0; k < 8; k++) {
        const u = k / 7,
          a = u * Math.PI * 2
        knot.lock(
          k % 3 ? c : g,
          [
            [-0.086, 0.122, 0.012],
            [-0.099, 0.208, 0.069 * Math.sin(a)],
            [-0.16, 0.243 + 0.018 * Math.cos(a), 0.097 * Math.sin(a)],
            [-0.175, 0.173, 0.062 * Math.sin(a)],
          ],
          0.013,
          0.41,
          7,
          15
        )
      }
      knot.finish(skull, 'silk-knot', 'swatches', 0.096)
    }
    if (n === 0) {
      const ribbon = new Surface()
      for (const j of [-1, 1]) {
        ribbon.lock(
          c,
          [
            [0, 0, 0.045 * j],
            [-0.18, 0.104, 0.13 * j],
            [-0.195, -0.244, 0.04 * j],
            [-0.472, -0.245, 0.086 * j],
          ],
          0.023,
          0.36,
          6,
          18
        )
      }
      ribbon.finish(lappet, 'silk')
    }
  }
  if (n === 2) {
    const diadem = new Surface()
    for (const j of [-1, 1]) {
      diadem.lock(
        bronze,
        [
          [0.138, 0.067, 0],
          [0.136, 0.097, 0.128 * j],
          [0.055, 0.117, 0.149 * j],
          [-0.032, 0.057, 0.147 * j],
        ],
        0.011,
        0.58,
        9,
        15,
        0.8
      )
      diadem.lock(
        g,
        [
          [0.147, 0.071, 0],
          [0.141, 0.106, 0.128 * j],
          [0.065, 0.115, 0.158 * j],
          [-0.02, 0.06, 0.154 * j],
        ],
        0.005,
        0.66,
        10,
        12,
        0.79
      )
      if (n === 2)
        for (let k = 0; k < 5; k++)
          diadem.lock(
            k % 2 ? g : bronze,
            [
              [0.07, 0.077, 0.132 * j],
              [0.056, 0.11, 0.153 * j],
              [0.046 - k * 0.024, 0.138 + 0.016 * k, 0.156 * j],
              [-0.055 - 0.024 * k, 0.159 + 0.02 * k, 0.186 * j],
            ],
            0.019,
            0.61
          )
    }
    if (n === 2) {
      q.box(g, 0.146, 0.077, 0, 0.015, 0.055, 0.055, 0, 0, 0.79)
      q.box('#274354', 0.156, 0.078, 0, 0.012, 0.034, 0.034, 0, 0, 0.79)
    }
    diadem.finish(skull, 'crest', '', 0.55)
  }
  if (q.raw.length) q.bake(skull, 0.14)
  tunic(body, h)
  const nape = pivot(scene, root)
  neckline(nape, h)
  if (!sport) collar(body, h)
  // Fill the garment opening under the neck on strong head turns.
  q.oval(pigment(skin, 0.82), 0, 0.6, 0, 0.207, 0.078, 0.253, 0, 0, 0, 12)
  q.cone(sport ? c : dark, 0, 0.019, 0, 0.345, 0.321, 0.126, 0, 1.167)
  if (!sport) {
    q.cone(leather, 0, 0.078, 0, 0.33, 0.317, 0.074, 0, 1.195)
    for (const y of [0.046, 0.109]) q.cone(ink || armor ? bronze : g, 0, y, 0, 0.335, 0.334, 0.009, 0, 1.19)
    q.box(bronze, 0.171, 0.08, 0, 0.028, 0.061, 0.105)
    q.box(dark, 0.189, 0.08, 0, 0.011, 0.047, 0.077)
    q.box(g, 0.196, 0.08, 0, 0.011, 0.026, 0.026, 0, 0, 0.78)
    for (const j of [-1, 1])
      for (let k = 0; k < 5; k++) {
        const a = 0.49 + k * 0.51
        q.oval(bronze, 0.166 * Math.cos(a), 0.08, j * 0.192 * Math.sin(a), 0.019, 0.015, 0.019)
      }
  }
  if (tech || rescue) {
    q.cone(dark, -0.019, 0.633, 0, 0.26, 0.259, 0.119, -0.28, 1.26)
    q.cone(tech ? g : c, -0.032, 0.687, 0, 0.274, 0.272, 0.013, -0.28, 1.21)
    if (rescue) q.oval(c, -0.14, 0.489, 0, 0.164, 0.31, 0.441, -0.24)
  }
  q.bake(body, armor ? 0.34 : 0.085)
  body.scaling.z = width
  const sash = pivot(scene, body),
    coat = pivot(scene, root)
  if (ink || armor) {
    skirt(coat, h)
    const fabric = new Surface()
    for (let j = 0; j < 3; j++) {
      const l = 0.49 + 0.135 * j
      fabric.lock(
        j === 2 ? a : c,
        [
          [0, 0, j * 0.037],
          [-0.22, -0.07, j * 0.084],
          [-0.395, -0.231, j * 0.068],
          [-l, -0.167 - 0.08 * j, j * 0.024],
        ],
        0.053 - 0.01 * j,
        0.208
      )
    }
    fabric.finish(sash, 'streamers')
    sash.position.set(-0.154, 0.091, -0.054)
  }
  const bones: Node[] = [],
    hands: Node[] = [],
    boots: Node[] = [],
    shoes: Mesh[] = [],
    fingers: ReturnType<typeof grip>[] = []
  for (const j of [-1, 1]) {
    for (const arm of [false, true]) {
      for (const upper of [true, false]) {
        const bone = pivot(scene, root)
        bones.push(bone)
        const size = (arm ? 0.142 : 0.215) * (upper ? 1 : 0.821) * width,
          L = arm ? 0.345 : 0.47
        const mat = arm ? (sport ? skin : upper ? c : ink ? leather : dark) : sport && !upper ? skin : dark
        const limb = new Surface()
        const profile = arm
          ? upper
            ? [0.71, 1.1, 1.08, 0.99, 0.93, 0.76, 0.69]
            : [0.86, 1.09, 1.04, 0.87, 0.75, 0.68, 0.64]
          : upper
            ? [0.88, 1.09, 1.07, 0.98, 0.88, 0.77, 0.68]
            : [0.78, 0.97, 1.07, 0.94, 0.71, 0.61, 0.56]
        limb.grid(28, 32, mat, (u, v) => {
          const t = (1 - v) * 5.999,
            l = Math.floor(t),
            r = 0.5 * size * mix(profile[l], profile[l + 1], t - l)
          const a = (u - 0.5) * 2 * Math.PI
          const pleat = !sport || (!arm && upper) ? 0.0034 * Math.sin(v * 35 + Math.cos(a) * 5) : 0
          const garment = !sport && arm
          return [
            (r + pleat) * Math.cos(a),
            -L * (1 - v),
            (r + pleat) * Math.sin(a),
            (upper ? 0.51 : 0.008) + 0.48 * u,
            0.507 + 0.486 * v,
            garment ? (upper ? 1.04 : 2.64) : 0.79 + (sport ? 0.027 : 0.09) * Math.cos(3 * v),
          ]
        })
        if (arm && upper) {
          // Rounded sleeve and fabric gathers continue through elbow flexion.
          // The elbow uses the same atlas and tint as its neighbouring cloth.
          limb.grid(39, 24, mat, (u, v) => {
            const a = u * Math.PI * 2,
              phi = (v - 0.5) * Math.PI
            const gather = sport ? 0 : 0.0022 * Math.sin(22 * v + 2 * Math.sin(a * 3)) * Math.cos(phi)
            const r = (size * 0.417 + gather) * Math.cos(phi)
            return [
              r * Math.cos(a),
              -L + 0.003 + size * 0.469 * Math.sin(phi),
              r * Math.sin(a),
              0.51 + 0.48 * u,
              0.519 + 0.33 * v,
              sport ? 0.756 : 1.02 + 0.19 * Math.sin(22 * v),
            ]
          })
        }
        limb.finish(bone, 'sleeve', !sport && arm ? 'detail' : '', sport ? 0.047 : 0.096)
        if (sport && arm && upper)
          q.oval(pigment(mat, 0.788), 0, -0.022, 0, size * 1.061, size * 1.094, size * 1.041, 0, 0, 0, 14)
        else q.oval(sport ? pigment(mat, 0.79) : mat, 0, -0.016, 0, size * 0.93, size * 0.81, size * 0.89)
        if (!arm || !upper)
          q.oval(sport ? pigment(mat, 0.79) : mat, 0, -L + 0.014, 0, size * 0.681, size * 0.68, size * 0.664)
        if (arm && upper) {
          if (!sport) mantle(bone, h, size)
          const band = sport ? -0.13 : -0.158
          q.cone(a, 0, band, 0, size * 1.123, size * 1.142, sport ? 0.038 : 0.016)
          q.cone(pigment(a, 0.56), 0, band - (sport ? 0.024 : 0.012), 0, size * 1.124, size * 1.137, 0.006)
          if (ink) {
            const cuff = new Surface()
            cuff.grid(56, 28, pigment(c, 0.89), (u, v) => {
              const a = u * 2 * Math.PI,
                r =
                  size * (0.598 - 0.1 * v) +
                  (0.004 + 0.002 * Math.sin(11 * a)) * Math.cos(6 * a + v) +
                  0.0027 * Math.sin(20 * v + 3 * a)
              return [
                r * Math.cos(a),
                -0.307 + 0.138 * v + 0.006 * Math.sin(a * 3) * v,
                r * Math.sin(a),
                0.509 + 0.48 * u,
                0.506 + 0.484 * v,
                0.77 + 0.24 * v,
              ]
            })
            cuff.finish(bone, 'silk-cuff', 'detail', 0.083)
            for (const k of [0, 1, 4])
              q.cone(
                k === 1 ? pigment(c, 0.56) : bronze,
                0,
                -0.308 + 0.006 * k,
                0,
                size * 1.292 - 0.001 * k,
                size * 1.281 - 0.001 * k,
                k === 1 ? 0.007 : 0.003
              )
          }
        }
        if (!upper) {
          if (arm) {
            const hem = sport ? skin : ink ? '#563227' : armor ? '#654836' : '#273143'
            q.oval(hem, 0, -L + 0.005, 0, size * 0.715, 0.089, size * 0.721, 0, 0, 0, 12)
            q.cone(hem, 0, -L * 0.881, 0, size * 0.769, size * 0.902, L * 0.158, 0, 1, 24)
            for (let i = 0; i < 3; i++)
              q.cone(
                i === 1 ? pigment(g, 0.54) : g,
                0,
                -L * (0.79 + i * 0.036),
                0,
                size * (0.914 - 0.031 * i),
                size * (0.931 - 0.03 * i),
                i === 1 ? 0.012 : 0.007,
                0,
                1,
                28
              )
          } else q.cone(c, 0, -0.82 * L, 0, size * 0.893, size * 0.917, 0.052)
          q.cone(g, 0, -0.7 * L, 0, size * 0.93, size * 0.95, 0.015)
          if (tech || armor || rescue) q.oval(armor ? g : dark, 0.071, -0.137, 0, 0.082, 0.227, size)
        }
        if (!upper && !sport) {
          for (let r = 0; r < 3; r++)
            q.cone(
              r === 1 ? leather : bronze,
              0,
              -L * (0.36 + 0.056 * r),
              0,
              size * 1.061,
              size * 1.085,
              r === 1 ? 0.021 : 0.008
            )
        }
        q.bake(bone, armor ? 0.34 : 0.074)
      }
    }
    const boot = pivot(scene, root)
    boots.push(boot)
    q.cone(sport ? c : leather, 0, 0.054, 0, 0.148, 0.128, 0.132)
    q.oval(sport ? c : leather, 0.047, -0.002, 0, 0.284, 0.149, 0.146, -0.16)
    q.oval(sport ? g : dark, 0.045, -0.046, 0, 0.294, 0.069, 0.156)
    q.box(g, 0.071, 0.053, 0, 0.027, 0.03, 0.147, -0.21)
    for (let j = 0; j < 4; j++)
      q.box(
        sport ? '#efe8db' : bronze,
        0.014 + j * 0.022,
        0.069 - j * 0.007,
        0,
        0.008,
        0.011,
        0.09,
        -0.19,
        0,
        j % 2 ? 0.09 : -0.09
      )
    const shoe = q.bake(boot, 0.07)
    shoe.name = 'boot'
    shoes.push(shoe)
    const hand = pivot(scene, root)
    hands.push(hand)
    fingers.push(grip(hand, h, j))
  }
  const gear = mountedGear(scene, root, team)
  const weapon = spear(scene, root, team, h),
    down = V(0, -1, 0)
  weapon.name = 'carried'
  for (const b of bones) b.rotationQuaternion = Quaternion.Identity()
  // Project only meshes within reach of the ground. Rebuild from the animated
  // rest shape each frame so a backward seek never leaves a folded ponytail.
  const touches = new Map<Mesh, Float32Array>()
  const buffer = new Map<Mesh, Float32Array>()
  const geometry = root.getChildMeshes() as Mesh[]
  const weapons = new Set([weapon, gear.bow, gear.arrow, gear.knife, gear.saber, ...gear.strings])
  const bodyMeshes = geometry.filter((m) => !weapons.has(m))
  const support = bodyMeshes.filter((m) => !['hair', 'silk', 'coat', 'wisps', 'streamers'].includes(m.name))
  // Once a grounded fighter loses the stance, transfer support from
  // the soles to the knee, hand or shoulder. A dropped weapon and loose
  // clothing cannot support the pelvis. Keep the real flight of a jumper.
  function settleBody(map: Arena, fall: number, air: boolean) {
    let gap = Infinity
    for (const mesh of support) {
      if (!mesh.isEnabled()) continue
      const mat = mesh.computeWorldMatrix(true).m
      const pos = mesh.getVerticesData('position')!
      for (let k = 0; k < pos.length; k += 3) {
        const x = pos[k],
          y = pos[k + 1],
          z = pos[k + 2]
        const worldY = mat[1] * x + mat[5] * y + mat[9] * z + mat[13]
        const worldX = mat[0] * x + mat[4] * y + mat[8] * z + mat[12]
        gap = Math.min(gap, worldY - ground(map, worldX))
        if (gap <= 0.007) return
      }
    }
    if (Number.isFinite(gap))
      root.position.y -= (gap - 0.007) * (air ? smooth((fall - 0.28) / 0.48) : smooth(fall / 0.046))
  }
  const fabricFit = panels(geometry, lappet, body, bones, width)
  const sockets = {
    root,
    edits: undefined as import('./choreography').BoneMap | undefined,
    body,
    skull,
    nape,
    bones,
    boots,
    hands,
    bodyMeshes,
    morphs: {} as Record<string, number>,
    curl: [[] as number[], [] as number[]],
    fist: [0, 0],
    pressure: 0,
    finishGrip: 0,
    held: ['loose', 'loose'],
    skin: [] as import('@babylonjs/core').AbstractMesh[],
    previewCuts: undefined as import('./combat').SlashPreview | undefined,
    gaze: undefined as Vector3 | undefined,
    drive: undefined as (() => void) | undefined,
  }
  const deflect = bladeContact(bodyMeshes)
  let falling = false
  function drape(t: number, map?: Arena, other?: Mesh) {
    sockets.drive?.()
    if (falling && map && sockets.skin.length) {
      // The fitted cast can extend beyond the collision rig (hair, helmet,
      // boots). Keep the full silhouette clear, with detached gear fixed.
      sockets.skin[0].skeleton?.prepare(true)
      let rise = 0
      for (const mesh of sockets.skin) {
        const mat = mesh.computeWorldMatrix(true).m
        const pos = mesh.getPositionData(true, true)
        if (!pos) continue
        for (let i = 0; i < pos.length; i += 3) {
          const x = pos[i],
            y = pos[i + 1],
            z = pos[i + 2]
          const worldY = mat[1] * x + mat[5] * y + mat[9] * z + mat[13]
          const worldX = mat[0] * x + mat[4] * y + mat[8] * z + mat[12]
          rise = Math.max(rise, ground(map, worldX) + 0.003 - worldY)
        }
      }
      if (rise > 0) {
        root.position.y += rise
        if (detached)
          for (const mesh of [gear.bow, gear.knife, gear.saber, gear.arrow, ...gear.strings, weapon]) {
            if (!mesh.isEnabled()) continue
            mesh.position.x -= root.scaling.x * Math.sin(root.rotation.z) * rise
            mesh.position.y -= Math.cos(root.rotation.z) * rise
          }
        root.computeWorldMatrix(true)
      }
    }
    fabricFit(applyContact, t, map)
    if (other) deflect(other, applyContact)
  }
  function applyContact(mesh: Mesh, pos: ArrayLike<number>, dst: Float32Array) {
    buffer.set(mesh, dst)
    const src = pos instanceof Float32Array ? pos : Float32Array.from(pos)
    // The floor and weapon can contact the same cuff in the same frame.
    if (!touches.has(mesh)) touches.set(mesh, src)
    if (mesh.isVertexBufferUpdatable('position')) mesh.updateVerticesData('position', dst)
    else mesh.setVerticesData('position', dst, true)
  }
  // Tuck the fabric away from the shaft in weapon space. This includes
  // bracelets, cuff piping and plate edges, even during a fractional replay step.
  const guards = geometry.filter((m) => m.parent === bones[2] || m.parent === bones[3])
  function shaftClearance(active = weapon) {
    const inverse = active.computeWorldMatrix(true).clone().invert()
    const p = V(),
      q = V()
    for (const mesh of guards) {
      const tr = mesh.computeWorldMatrix(true).multiply(inverse)
      const back = tr.clone().invert()
      const pos = mesh.getVerticesData('position')!
      let dst: Float32Array | undefined
      for (let j = 0; j < pos.length; j += 3) {
        Vector3.TransformCoordinatesFromFloatsToRef(pos[j], pos[j + 1], pos[j + 2], tr, p)
        if (p.x > 0.045 || p.x < -2.23 || Math.abs(p.y) > 0.157 || Math.abs(p.z) > 0.143) continue
        // Protect the swept-back pennants near the tip and the raised seams
        // of the grip. A smooth shoulder avoids a kink in the sleeve.
        const vane = clamp((0.269 - Math.abs(p.x + 0.44)) / 0.095)
        const wrap = clamp((0.28 - Math.abs(p.x + 1.14)) / 0.14)
        const r = (p.x > -0.32 ? 0.057 : 0.038) + 0.042 * vane + 0.021 * wrap
        const y = Math.abs(p.y + 0.036 * vane)
        if (y > r + 0.018) continue
        // A rounded cross section keeps folds continuous through the contact patch.
        const d = Math.sqrt(Math.max(0, (r + 0.018) ** 2 - y * y))
        if (p.z >= d) continue
        const delta = (d - p.z) * clamp((r + 0.018 - y) / 0.017)
        if (delta < 0.00001) continue
        if (!dst) {
          dst = buffer.get(mesh) ?? new Float32Array(pos.length)
          dst.set(pos)
        }
        p.z += delta
        Vector3.TransformCoordinatesToRef(p, back, q)
        dst[j] = q.x
        dst[j + 1] = q.y
        dst[j + 2] = q.z
      }
      if (dst) applyContact(mesh, pos, dst)
    }
  }
  function contactFloor(map: Arena, d: number) {
    const worldPoint = V(),
      local = V()
    for (const mesh of geometry) {
      if (!mesh.isEnabled()) continue
      const world = mesh.computeWorldMatrix(true)
      const box = mesh.getBoundingInfo().boundingBox
      const a = box.minimumWorld.x - 0.05,
        b = box.maximumWorld.x + 0.05
      let maximum = Math.max(ground(map, a), ground(map, b))
      for (const [x, y] of map.terrain) if (x > a && x < b) maximum = Math.max(maximum, y)
      if (box.minimumWorld.y > maximum + 0.085) continue
      const loose = ['hair', 'wisps', 'streamers', 'coat', 'silk'].includes(mesh.name)
      const pos = mesh.getVerticesData('position')!
      const dst = buffer.get(mesh) ?? new Float32Array(pos.length)
      const inverse = world.clone().invert()
      let changed = false
      for (let j = 0; j < pos.length; j += 3) {
        Vector3.TransformCoordinatesFromFloatsToRef(pos[j], pos[j + 1], pos[j + 2], world, worldPoint)
        if (worldPoint.y > maximum + 0.023) continue
        const amount = ground(map, worldPoint.x) + 0.005 - worldPoint.y
        if (amount < -0.018) continue
        if (!changed) {
          dst.set(pos)
          changed = true
        }
        if (loose && amount > 0) {
          worldPoint.z += Math.sign(worldPoint.z || -1) * amount * 0.39
          worldPoint.x -= d * amount * 0.37
        }
        const rise = ground(map, worldPoint.x) + 0.005 - worldPoint.y
        worldPoint.y += rise >= 0.018 ? rise : Math.max(0, rise + 0.018) ** 2 / 0.072
        Vector3.TransformCoordinatesToRef(worldPoint, inverse, local)
        dst[j] = local.x
        dst[j + 1] = local.y
        dst[j + 2] = local.z
      }
      if (changed) applyContact(mesh, pos, dst)
    }
  }
  let tipContact = 0,
    detached = false
  function update(
    p: Fighter,
    t: number,
    fall = 0,
    win = 0,
    map?: Arena,
    speech = 0,
    rival?: Fighter,
    finish?: Meet,
    portrait: number | boolean = false,
    ending?: Celebration
  ) {
    for (const [mesh, pos] of touches) mesh.updateVerticesData('position', pos)
    touches.clear()
    tipContact = 0
    falling = fall > 0
    sockets.finishGrip = smooth(Math.max(fall, win) / 0.05)
    detached = !!map && fall > 0.05
    p = performed(p)
    if (p.aim && !p.charge) p = { ...p, charge: p.aim }
    if (p.tech && p.wind) {
      const start = p.heldDraw ?? p.charge
      const phase = p.weapon === 'bow' ? smooth(1 - p.wind / 5) : 0
      p = { ...p, charge: mix(start, p.charge, phase) }
    }
    const braceMotion = braceImpulse(p)
    const edit = adjustment(p, moves[p.strike].end, fall)
    sockets.edits = edit.bones
    const rig = pose(p, map, sockets.previewCuts)
    const turnOut = p.roll ? smooth(Math.min(p.roll, 32 - p.roll) / 6) : 0
    let aim = handling(p, rig, t)
    if (p.roll && turnOut < 1) {
      const standing = { ...p, roll: 0 }
      const ready = pose(standing, map, sockets.previewCuts)
      aim = mix(handling(standing, ready, t), aim, turnOut)
      for (let j = 0; j < 2; j++)
        for (let k = 1; k < 3; k++)
          for (let i = 0; i < 2; i++) rig.arms[j][k][i] = mix(ready.arms[j][k][i], rig.arms[j][k][i], turnOut)
    }
    const { hip, head, shoulder, legs, lifts, arms, spin, take } = rig
    // Carry the actual draw into an interrupted throw or charged cut.
    const heldDraw = p.weapon === 'saber' ? p.windup * 34 : p.heldDraw || 0
    const transfer = p.action && heldDraw ? 1 - smooth(p.age / Math.min(moves[p.strike].wind, 8)) : 0
    if (transfer) {
      const fromPose = { ...p, action: 0, charge: heldDraw, strokes: Math.max(0, p.strokes - 1) }
      const held = pose(fromPose, map, sockets.previewCuts)
      aim = mix(aim, handling(fromPose, held, t), transfer)
      const from = [held.hip, held.head, held.shoulder, ...held.arms.flatMap((a) => a.slice(1))]
      ;[hip, head, shoulder, ...arms.flatMap((a) => a.slice(1))].forEach((point, i) => {
        for (let j = 0; j < 2; j++) point[j] = mix(point[j], from[i][j], transfer)
      })
    }
    const close = rival ? smooth((2.42 - Math.abs(rival.x - p.x)) / 1.38) : 0
    const side = team ? 1 : -1
    const passing = Math.max(
      p.roll ? Math.sin((Math.PI * p.roll) / 32) : 0,
      rival?.roll ? Math.sin((Math.PI * rival.roll) / 32) : 0,
      p.air || rival?.air ? 1 : 0
    )
    // Leave room for the skinned hands and the back end of a shaft.
    // Extra spacing is confined to a clinch, fading before striking range.
    // A broad guard projects beyond the knuckles. Allow a half
    // increment for each equipped saber, without a jump on guard input.
    const guardsOut = (Number(p.weapon === 'saber') + Number(rival?.weapon === 'saber')) * 0.5
    const crowded = rival
      ? (sockets.skin.length ? 1 : guardsOut) * smooth((1.42 - Math.abs(rival.x - p.x)) / 0.5)
      : 0
    // Keep the two inside elbows apart at minimum spacing. Blend by
    // distance alone so an attack starting or ending cannot pop the feet.
    const elbowRoom =
      rival && guardsOut === 1
        ? 0.101 * smooth((1.17 - Math.abs(rival.x - p.x)) / 0.26) +
          0.017 * smooth((1.52 - Math.abs(rival.x - p.x)) / 0.38)
        : 0
    // Two long shafts need clearance for both butts before a thrust.
    // Otherwise contact can flip one point across the other forearm.
    const shaftRoom = p.weapon === 'spear' && rival?.weapon === 'spear' ? 0.18 : 0
    const lane = side * (0.348 + 0.166 * passing + 0.094 * crowded + elbowRoom + shaftRoom) * close
    const salute = p.roll || p.vault ? 0 : smooth((win - 0.085) / 0.9)
    const finishLift = ending?.lift ?? 0
    const rest = ending?.relax ?? 0
    const breathe = (Math.sin(t * 0.053 + n) * 0.009 + (ending?.breath ?? 0) * 0.008) * (1 - fall)
    const stagger = Math.sin(Math.PI * fall),
      kick = impactResponse(p.hit) * p.shock * (1 - fall) + stagger * 0.27
    const headHit = p.wound === 'head' ? kick : 0,
      bodyHit = p.wound === 'body' ? kick : 0
    const legHit = p.wound === 'leg' ? kick : 0,
      armHit = p.wound === 'arm' ? kick : 0
    const fatigue = clamp((67 - p.hp) / 67)
    const flinch = clamp(kick * 1.35 + fall)
    const snap = p.wound === 'head' ? 0.26 : p.wound === 'body' ? 0.14 : 0.094
    const settle = map ? ground(map, p.x) : p.y
    const incline = map ? Math.atan2(ground(map, p.x + 0.69) - ground(map, p.x - 0.69), 1.38) : 0
    const effort = clamp(p.cd / 39) ** 3
    const strike = swing(p)
    // A short inertial response travels from the struck part into the jaw,
    // collar and hair. Sample the impact clock, never the previous render.
    const elapsed = p.hit ? 16 - p.hit : 16
    const impulse = (delay: number, frequency: number) => {
      const u = Math.max(0, elapsed - delay)
      return Math.sin(u * frequency) * Math.exp(-u * 0.167) * smooth(p.hit / 4)
    }
    const jaw = clamp(impulse(1.7, 0.397)) * (p.wound === 'head' ? 1 : p.wound === 'body' ? 0.67 : 0.23)
    const inertia = impulse(1.25, 0.49) * (p.wound === 'head' ? 1 : p.wound === 'body' ? 0.76 : 0.35)
    const followThrough = strike.drive - 0.66 * strike.lift
    sockets.morphs = face(
      t,
      clamp(flinch + 0.53 * braceMotion),
      Math.max(effort * 0.88, speech * 1.53, bodyHit * 0.54, strike.drive * 0.72),
      Math.max(clamp(p.charge / 9), strike.lift, 0.6 * p.blockPose) * (1 - smooth(fall / 0.4)),
      win,
      fatigue,
      clamp(0.98 * headHit + 0.65 * bodyHit + 0.32 * (armHit + legHit) + 0.24 * braceMotion),
      smooth(fall / 0.29),
      jaw
    )
    if (ending && win) {
      const { smile, blink, start, reach } = ending
      const m = sockets.morphs
      for (const side of ['Left', 'Right']) {
        const asym = side === 'Left' ? 1 : 0.84
        m['eyeBlink' + side] = mix(m['eyeBlink' + side], blink, start)
        m['mouthSmile' + side] = mix(m['mouthSmile' + side], smile * asym * (1.49 - 0.46 * speech), start)
        m['cheekSquint' + side] = mix(m['cheekSquint' + side], smile * 0.56, start)
        m['eyeSquint' + side] = mix(m['eyeSquint' + side], smile * 0.39 * asym, start)
        m['browDown' + side] *= 1 - start
        m['mouthPress' + side] *= 1 - start
      }
      m.browInnerUp = mix(m.browInnerUp, 0.29 * reach + 0.19 * speech, start)
      m.jawOpen = mix(m.jawOpen, 0.041 + 0.71 * speech + 0.03 * ending.breath, start)
    }
    const roll = p.roll ? Math.sin((Math.PI * p.roll) / 32) : 0
    // Evaluate the tail from simulation time, so a paused frame and a
    // backwards seek produce the same deflection and recovery.
    const swingTail =
      0.21 * Math.sin(t * 0.069 + n) +
      Math.sin(p.stride * 2) * 0.24 * Math.abs(p.run) +
      0.29 * followThrough +
      0.35 * inertia
    Object.assign(sockets.morphs, {
      tailLift: clamp(
        0.085 +
          0.44 * Math.abs(p.run) +
          0.37 * strike.drive +
          0.45 * impulse(1.1, 0.36) +
          0.21 * flinch +
          0.49 * roll
      ),
      tailSwing: clamp(swingTail),
      tailReturn: clamp(-swingTail),
    })
    const mocap = retarget(p)
    // The torso yields before the hips. Heavy blows spend less time
    // balancing, while the last segment still settles on the same floor.
    const fallClock = clamp(
      fall +
        (fall ? edit.sink : 0) +
        (0.12 * (p.shock - 1) + (p.wound === 'leg' ? 0.08 : p.wound ? -0.04 : 0)) * fall * (1 - fall)
    )
    const collapse = fallingPose(fallClock, p.wound),
      q = collapse.q,
      raw = mocap.throwFrame,
      brace = mocap.recoil
    const bodyWeight = mocap.capture.weight * (1 - collapse.bind)
    const flinchWeight = kick * (1 - collapse.bind)
    const measured = (seq: number[], i: number) => V(seq[i], seq[i + 1], seq[i + 2])
    coat.rotation.z =
      0.091 * inertia - 0.057 * followThrough + 0.058 * Math.sin(t * 0.097) + 0.14 * p.run + 0.13 * effort
    coat.scaling.y = 1 - roll * 0.43
    root.scaling.x = p.d
    const balance = weightTransfer(p, fall, close)
    if (ending && win) {
      balance.x += ending.shift
      balance.sink += ending.sink
    }
    // Shorten a committed step when the other fighter's bow is
    // between the two torsos. Keep the blade clear of the sash.
    if (rival?.weapon === 'bow') {
      const room = smooth((Math.abs(rival.x - p.x) - 0.9) / 0.55)
      balance.x *= room
      balance.sink *= room
    }
    root.position.set(
      p.x + (collapse.shift + balance.x) * p.d,
      mix(p.y + hip[1], settle + 0.253, collapse.down) + 0.02 * stagger - balance.sink,
      lane - (1 - close) * (0.46 * roll + (p.air ? 0.26 * clamp(p.y - settle) : 0))
    )
    const settleWeight = smooth((fall - 0.665) / 0.327)
    root.position.y -= 0.045 * settleWeight
    // Fit the back to the slope under the final hip and shoulder, not
    // the standing fighter's starting position on the other side of a ridge.
    const align = map && fall ? smooth((fall - 0.53) / 0.37) : 0
    const baseX = root.position.x
    const slope =
      map && align ? Math.atan2(ground(map, baseX) - ground(map, baseX - 0.96 * p.d), 0.96) * p.d : incline
    if (map && align) root.position.y += align * (ground(map, baseX) - settle)
    const initial = -spin * p.rollDir,
      targetAngle = p.d * (1.456 + 0.093 * settleWeight) + mix(incline, slope, align)
    const turn = Math.atan2(Math.sin(targetAngle - initial), Math.cos(targetAngle - initial))
    root.rotation.z =
      initial +
      turn * collapse.turn +
      p.d * (0.038 * Math.sin(Math.PI * fall * 2) * stagger + (fall ? edit.lean : 0))
    // Ground clearance is solved in world space, including mirrored slopes,
    // then transformed back into the rotating hip frame.
    const sin = Math.sin(root.rotation.z),
      cos = Math.cos(root.rotation.z)
    const liftJoint = (q: Vector3, r: number) => {
      if (!map) return
      const x = root.position.x + p.d * q.x * cos - q.y * sin
      const y = root.position.y + p.d * q.x * sin + q.y * cos
      const lift = Math.max(0, ground(map, x) + r - y)
      q.x += lift * p.d * sin
      q.y += lift * cos
    }
    // The recorded stumble ends with the forearms still in the air.
    // Finish the last part of the fall against the actual terrain.
    const onGround = (y: number, z: number, height: number) => {
      const x = root.position.x - y * sin
      const surface = map ? ground(map, x) : settle
      return V((surface + height - root.position.y - y * cos) / Math.max(0.25, p.d * sin), y, z)
    }
    const local = (pt: Point, z = 0) => V(pt[0], pt[1] - hip[1], z)
    // Maintain the archer's shoulder line through release. Only a
    // javelin uses the throwing shoulder pin.
    const archer = p.weapon === 'bow' && !p.action && !p.roll
    const bowSet = archer ? smooth((p.cd ? p.lastDraw : p.charge) / 32) * (p.cd ? smooth(p.cd / 26) : 1) : 0
    const load = archer
        ? bowSet
        : clamp((p.charge + heldDraw * transfer) / 15) *
          (p.wind ? p.wind / (p.weapon === 'knife' ? 2 : 5) : 1),
      reach = p.weapon !== 'spear' ? 0 : p.wind ? 1 - p.wind / 5 : clamp((p.cd - 33) / 6)
    body.position.y = breathe
    // Twist the jacket around the inclined spine. Both shoulders use this same basis.
    const dy = mix(shoulder[1] - hip[1], 0.557, collapse.bind)
    shoulder[0] = mix(
      shoulder[0] + 0.105 * bodyWeight * raw[3] + flinchWeight * (brace[3] - 0.12) * 0.32,
      0,
      collapse.bind
    )
    // Shoulder absorbs the blow after the wrist. A second impulse
    // rolls the upper torso when it meets the ground.
    const delayed = (time: number, lag: number) =>
      time > lag ? Math.sin((time - lag) * 0.43) * Math.exp(-0.19 * (time - lag)) : 0
    const absorb = p.braceTicks ? delayed(15 - p.braceTicks, 1.65) * smooth(p.braceTicks / 4) : 0
    const floorBeat = delayed(fall * 46, 30) * smooth((1 - fall) * 9)
    shoulder[0] -= 0.092 * absorb + 0.029 * floorBeat + 0.037 * impulse(1, 0.45) * (1 - collapse.bind)
    const upright = salute * (p.weapon === 'spear' ? 1 : 0.62)
    const straight = (ending?.lean ?? 0) + 0.016
    head[0] += (straight - shoulder[0]) * upright
    shoulder[0] = mix(shoulder[0], straight, upright)
    const tilt = Math.atan2(-shoulder[0], dy)
    const winding =
      0.39 + load * (0.25 + n * 0.014) - (0.59 + n * 0.016) * reach + 0.145 * Math.sin(p.stride) * p.run
    const baseYaw =
      (p.tech ? p.arc * 0.51 * (swing(p).lift + swing(p).drive) : 0) * (1 - collapse.bind) +
      swing(p).lift * 0.32 -
      swing(p).drive * 0.46 +
      mix(
        mix(winding, mocap.yaw + 0.055, 0.78 * mocap.span) +
          0.23 * bodyHit -
          0.17 * armHit +
          0.33 * flinchWeight * brace[9],
        q[9] * 0.74,
        collapse.bind
      )
    const captureMix = (take?.weight || 0) * (1 - collapse.bind) * (1 - 0.57 * kick)
    const twist = take ? clamp(Math.atan2(take.frame[9], Math.abs(take.frame[11])), -1.21, 1.21) : 0
    const turnLead =
      p.action && p.weapon === 'saber'
        ? smooth((p.age + 2) / moves[p.strike].wind) *
          (1 - smooth((p.age - moves[p.strike].wind) / moves[p.strike].active))
        : 0
    const rule = moves[p.strike]
    const release = p.action
      ? smooth((p.age - rule.wind - rule.active * 0.5) / (rule.end - rule.wind - rule.active * 0.5))
      : 0
    const follow = p.action ? Math.sin(Math.PI * release) : 0
    const wind = p.action ? smooth(p.age / rule.wind) : 0
    const trailing = (0.105 * wind * strike.lift - 0.17 * follow) * (1 - collapse.bind) * (1 - close)
    const motionYaw =
      edit.turn +
      trailing +
      mix(baseYaw, twist, captureMix * (p.weapon === 'bow' ? 0.81 : 0.56)) +
      (0.12 * bowSet - 0.14 * turnLead + 0.105 * absorb) * (1 - collapse.bind) +
      0.085 * floorBeat
    const yaw =
      mix(motionYaw, 0.21 + (ending?.turn ?? 0), upright) + settleWeight * (p.struck >= 16 ? -0.119 : 0.119)
    coat.rotation.y = trailing * 0.52 + mix(mocap.hip * 0.52, twist * 0.37, captureMix)
    const pitch = mix(
      mocap.tilt + 0.092 * legHit + 0.09 * bodyHit - 0.31 * brace[10] * flinchWeight,
      q[5] * 0.57,
      collapse.bind
    )
    // The selection stance rests the butt near the ground. As the
    // throw starts, draw the hand back and let the point travel forward.
    const victoryGrip = p.weapon === 'spear' && p.cd <= 5 && p.switching < 9 && map ? salute : 0
    const carry =
      victoryGrip || (p.weapon === 'spear' && !p.action && !p.wind && !p.cd && !map ? Number(portrait) : 0)
    const angle = mix(aim, victoryGrip ? 1.39 - finishLift * 0.54 + (ending?.spearTilt ?? 0) : 1.292, carry)
    // Roll the palm around the shaft as the elbow rises. The butt
    // arcs outside the sleeve, with hand and prop in the same frame.
    const carryFrame = carry
      ? Quaternion.RotationAxis(V(0, 1, 0), 0.19 * carry ** 3 - 0.18 * Math.sin(Math.PI * carry))
          .multiply(Quaternion.RotationAxis(V(0, 0, 1), angle))
          .multiply(Quaternion.RotationAxis(V(1, 0, 0), -(victoryGrip ? 3.01 : 1.52) * carry))
      : null
    body.rotationQuaternion = Quaternion.RotationAxis(V(0, 0, 1), tilt)
      .multiply(Quaternion.RotationAxis(V(0, 1, 0), yaw))
      .multiply(Quaternion.RotationAxis(V(1, 0, 0), pitch))
    body.scaling.y = Math.hypot(shoulder[0], dy) / 0.56
    skull.position.copyFrom(local(head))
    skull.position.y += breathe - 0.038 + 0.024 * roll
    skull.position.x -= 0.064 * absorb + 0.036 * impulse(2.1, 0.55) * (1 - collapse.bind)
    skull.position.x += shoulder[0] * 0.075 - 0.052 * headHit + 0.034 * bodyHit
    skull.position.x += 0.033 * bodyWeight * raw[6]
    Vector3.LerpToRef(
      skull.position,
      V(0.041 + q[6] * 0.159, 0.568 + q[7] * 0.269, q[8] * 0.141),
      collapse.bind,
      skull.position
    )
    if (fall || p.roll) liftJoint(skull.position, 0.218)
    // The gameplay rig reflects X for the opposing thrower. Reflect local
    // depth as well so the skull stays right-handed: the hair part, cheek
    // mark, earpiece and asymmetric brows stay on their anatomical side.
    skull.scaling.set(1.066, 1.012, 1.073 * p.d)
    skull.rotation.set(
      0.024 * Math.sin(t * 0.048) + 0.117 * mocap.blend(18) + 0.139 * headHit + 0.19 * stagger,
      0.33 + 0.035 * Math.sin(t * 0.029) - 0.15 * load + 0.14 * stagger + 0.245 * headHit - 0.13 * bodyHit,
      rad(p.angle) * load * 0.36 - 0.039 + kick * snap - 0.18 * bodyHit + 0.15 * win - 0.16 * fall
    )
    skull.rotation.x +=
      0.19 * captureMix * (take?.frame[8] || 0) + 0.24 * flinchWeight * brace[8] + 0.14 * bodyWeight * raw[8]
    skull.rotation.z -= captureMix * (take?.frame[6] || 0) * 0.36
    const landmarks = mocap.capture.joints
    skull.rotation.z += clamp(landmarks[16] - landmarks[18], -0.35, 0.35) * 0.32 * bodyWeight
    skull.rotation.z = mix(skull.rotation.z, -0.52 * q[6] - 0.061, collapse.bind)
    skull.rotation.x += inertia * 0.066 * (1 - collapse.bind)
    skull.rotation.y += 0.27 * collapse.bind * q[8]
    skull.rotation.z += salute * ((ending?.nod ?? 0) - 0.163 - 0.064 * rest)
    skull.rotation.y += (ending?.turn ?? 0) * 0.64 * salute + settleWeight * (p.struck >= 16 ? -0.38 : 0.22)
    if (ending && win) {
      skull.rotation.x += ending.tilt
      skull.rotation.y += ending.look - 0.64 * ending.turn
    }
    skull.rotation.x += settleWeight * (0.09 + 0.075 * rest)
    // The neckline follows the actual clavicles, including torso pitch and
    // roll. Aim the top into the skull instead of stretching in screen space.
    V(0, 0.589 * body.scaling.y, 0).rotateByQuaternionToRef(body.rotationQuaternion, nape.position)
    nape.position.addInPlace(body.position)
    const axis = V(-0.039, -0.024, 0)
    axis.rotateByQuaternionToRef(Quaternion.FromEulerVector(skull.rotation), axis)
    axis.addInPlace(skull.position).subtractInPlace(nape.position)
    nape.scaling.set(sport ? 0.914 : 1, Math.max(0.37, axis.length() / 0.247), width * (sport ? 0.92 : 1))
    nape.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
      V(0, 1, 0),
      axis.normalize(),
      Quaternion.Identity()
    )
    lappet.rotation.z = Math.min(
      -0.085,
      -0.117 -
        0.59 * p.run +
        0.109 * Math.sin(t * 0.093 + n) -
        0.035 * p.vy -
        0.417 * effort -
        0.2 * load +
        0.241 * stagger +
        0.17 * kick
    )
    lappet.scaling.y = 1 - 0.4 * fall - 0.31 * roll
    lappet.rotation.z -= 0.44 * fall + 0.19 * roll
    breeze?.(
      t,
      p.run,
      Math.max(effort, strike.drive * 0.82),
      stagger + 0.24 * kick,
      inertia + 0.49 * braceMotion,
      followThrough
    )
    lappet.rotation.x = 0.066 * Math.cos(t * 0.118 + n) + 0.28 * reach
    sash.rotation.z =
      0.16 * inertia -
      0.108 * followThrough -
      0.22 -
      0.37 * p.run +
      0.148 * Math.sin(t * 0.097) +
      p.vy * 0.056
    for (let j = 0; j < 2; j++) {
      const sign = 2 * j - 1,
        points = [legs[j], arms[j]]
      for (let l = 0; l < 2; l++) {
        const z = sign * width * (l ? 0.217 : 0.097),
          P = points[l].map((q) => local(q, z))
        if (!l) {
          // Keep both stance targets in world space while the pelvis travels.
          if (!p.air && !p.vault && !p.roll && !p.hit && !fall) {
            // A stationary draw comes from hip rotation, not both shoes
            // sliding outward and inward with the charge meter.
            const planted = (1 - smooth(p.run)) * (1 - salute)
            P[2].x = mix(P[2].x, clamp(P[2].x, -0.32, 0.32), planted)
          }
          P[2].x -= balance.x
          P[2].y += balance.sink
          P[1].x -= balance.x * 0.42
          P[1].y += balance.sink * 0.34
        } else {
          P[2].x -= balance.x * close * 0.8
          P[2].y += balance.sink * close * 0.8
        }
        if (l) {
          const mount = z * (sport ? 0.909 : 0.978)
          const mountPoint = V(0, dy, mount)
          mountPoint.rotateByQuaternionToRef(body.rotationQuaternion!, P[0])
          P[0].y += breathe
          P[1].z += sign * 0.052
          P[1].y += breathe
          if (!j) {
            const flick =
              p.weapon === 'knife' && !p.action ? (p.wind ? 1 - p.wind / 2 : smooth((p.cd - 16) / 4)) : 0
            P[2].y += (breathe * (1 - reach) + 0.017 * load) * (1 - flick)
            P[2].z = mix(P[2].z, RELEASE_Z, reach)
          }
          // Preserve measured in-plane javelin motion. Resolve depth from
          // the extra 3D skeleton and keep the lead hand free to counterbalance.
          const col = j ? 10 : 4
          const w = mocap.span
          if (w > 0.001) {
            const off = (k: number) => mocap.blend(col + k) / w
            const pole = P[0].add(V(off(0), off(1), off(2)))
            const measured = P[0].add(V(off(3), off(4), off(5)))
            if (j) {
              P[1] = Vector3.Lerp(P[1], pole, 0.6 * mocap.runWeight)
              P[2] = Vector3.Lerp(P[2], measured, 0.41 * mocap.runWeight * (1 - win))
            } else {
              P[1].z = mix(P[1].z, pole.z, 0.65 * mocap.runWeight)
              P[1].x = mix(P[1].x, pole.x, 0.71 * mocap.runWeight)
              P[1].y = mix(P[1].y, pole.y, 0.71 * mocap.runWeight)
              P[2].z = mix(P[2].z, measured.z, 0.45 * mocap.runWeight * (1 - reach))
              // Bring the hand around the outside of the throwing shoulder,
              // keeping the player's launch plane as the hard endpoint.
              P[2].z += clamp(mocap.capture.track[50] + 0.24, -0.32, 0) * 0.3 * bodyWeight * (1 - reach)
            }
          }
          // Keep the elbow in the plane selected by the animation while maintaining arm length.
          P[2].x -= stagger * (j ? 0.097 : 0.183)
          P[2].y += stagger * (j ? 0.183 : -0.097)
          P[2].z += sign * 0.082 * stagger
          // Pull the struck arm away; on a torso hit the free hand folds
          // across the ribs. Fade all secondary motion at the release pin.
          const free = 1 - reach
          const affected = (p.struck >= 36 ? 1 : 0) === j
          P[2].y -= free * ((affected ? 0.163 : 0.042) * armHit + 0.087 * headHit)
          P[2].x -= free * ((affected ? 0.102 : 0.026) * armHit + (j ? 0.21 : 0.025) * bodyHit)
          P[1].z += sign * 0.085 * (bodyHit + (affected ? armHit : 0))
          const start = 21 + j * 18
          const applyArm = (frame: number[], pole: number, palm: number) => {
            const elbow = P[0].add(measured(frame, start).scale(0.337))
            const wrist = elbow.add(measured(frame, start + 3).scale(0.337))
            P[1] = Vector3.Lerp(P[1], elbow, pole)
            P[2] = Vector3.Lerp(P[2], wrist, palm)
          }
          const guided = !p.roll && (p.weapon === 'spear' || (p.weapon === 'knife' && !p.action && !j))
          applyArm(
            raw,
            0.74 * bodyWeight * (j ? 1 : free),
            guided ? 0 : j ? 0.67 * bodyWeight * (1 - win) : 0.48 * bodyWeight * effort * free
          )
          if (take) {
            const anchor = P[2]
            applyArm(take.frame, 0.95 * captureMix, 0.84 * captureMix)
            P[2].x = anchor.x
            P[2].y = anchor.y
          }
          applyArm(brace, 0.66 * flinchWeight * free, (j ? 0.46 : 0.24) * flinchWeight * free)
          if (j && p.weapon === 'saber' && (p.charge || p.action) && !p.roll && !p.vault) {
            // The empty hand balances the hip. Keep the elbow behind the
            // ribs when the capture has the other hand on a second grip.
            // At clinch distance the captured guard leaves more clearance
            // for the incoming blade than a hand resting on the ribs.
            const space = rival ? smooth((Math.abs(p.x - rival.x) - 0.9) / 0.22) : 1
            const tuck = captureMix * (1 - collapse.bind) * 0.84 * space
            const bend = V(-0.065, -0.31, 0.116)
            const wrist = V(0.237 - 0.135 * strike.drive - 0.09 * close, -0.19 + 0.036 * strike.lift, 0.097)
            Vector3.LerpToRef(P[1], P[0].add(bend), tuck, P[1])
            Vector3.LerpToRef(P[2], P[0].add(wrist), tuck, P[2])
          }
          if (j && bodyWeight > 0 && !guided) {
            // The track loses sight of the far wrist when the torso crosses
            // it. Guide the block hand from its forward reach to the ribs.
            // This keeps the elbow pole away from the shoulder-wrist axis.
            const phase = mocap.capture.progress
            const b = clamp((phase - 27) / 7)
            const tuck = b * b * (3 - 2 * b)
            const target = P[0].add(V(0.454 - 0.235 * tuck, 0.116 - 0.419 * tuck, 0.067))
            const weight = bodyWeight * (1 - win)
            Vector3.LerpToRef(P[2], target, weight * (0.45 + 0.47 * tuck), P[2])
          }
          applyArm(q, collapse.bind, collapse.bind)
          if (collapse.bind) P[2].z += sign * 0.054 * collapse.bind
          // Break the fall with the leading palm first.
          const handSet = smooth((fall - (j ? 0.695 : 0.59)) / (j ? 0.297 : 0.34))
          if (handSet) {
            const lead = (p.struck >= 16 ? 1 : 0) === j
            const slip = smooth((fall - 0.79) / 0.21) + 0.27 * rest
            const end = onGround(
              lead ? 0.19 - 0.052 * slip : 0.042 - 0.038 * slip,
              sign * (lead ? 0.52 + 0.039 * slip : 0.377 + 0.026 * slip),
              0.068
            )
            const delta = end.subtract(P[0])
            if (delta.length() > 0.647) delta.normalize().scaleInPlace(0.647)
            P[2] = Vector3.Lerp(P[2], P[0].add(delta), handSet)
            P[1] = Vector3.Lerp(P[1], onGround(0.29, sign * 0.437, 0.094), handSet)
          }
          if (fall || p.roll) liftJoint(P[2], 0.103)
          // Keep the wrist and the full shaft outside the cheek and chest.
          const acquire = clamp((11 - p.cd) / 6)
          const turning = p.roll ? clamp(1 - Math.min(p.roll, 32 - p.roll) / 3.5) : 1
          const gripWeight =
            j || p.weapon !== 'spear'
              ? 0
              : acquire *
                acquire *
                (3 - 2 * acquire) *
                turning *
                turning *
                (3 - 2 * turning) *
                (1 - clamp(fall * 10))
          const outside = (joint: Vector3, extra: number) => {
            const upper = clamp((0.33 - Math.abs(joint.x - shoulder[0])) / 0.135)
            const torso = upper * clamp((dy + 0.19 - joint.y) / 0.16) * (0.265 * width + extra)
            const face = clamp(
              (0.306 - Math.hypot(joint.x - skull.position.x, joint.y - skull.position.y)) / 0.125
            )
            joint.z = sign * Math.max(sign * joint.z, torso, face * (0.233 + extra))
          }
          if (j && close && !p.roll && p.weapon !== 'bow') {
            const tuck = close * (1 - collapse.bind)
            P[2].z = mix(P[2].z, Math.min(0.208, P[2].z), tuck)
            P[2].x -= 0.085 * tuck
          }
          if (p.roll && !j) {
            // Route the palm above and outside the shoulder on the way to
            // the floor. A straight chord passes through the elbow pole.
            const tuck = Math.sin(Math.PI * clamp(Math.min(p.roll, 32 - p.roll) / 4.8))
            P[2].y += 0.185 * tuck
            P[2].z -= 0.098 * tuck
          }
          outside(P[2], 0.006)
          if (!j && (p.weapon === 'saber' || p.weapon === 'knife') && !p.roll) {
            const space = 0.292 + 0.025 * width + 0.041 * swing(p).lift
            P[2].z = mix(P[2].z, -clamp(-P[2].z, space, space + 0.048), 1 - collapse.bind)
            // Keep a fist's clearance in front of the shoulder. Pulling a
            // single hilt right into the deltoid inverts the elbow solution.
            if (p.weapon === 'saber' && !fall) {
              const gap = P[2].x - P[0].x
              P[2].x += Math.max(0, 0.187 - gap) * smooth((0.26 - gap) / 0.12)
            }
          }
          if (!j && finish && finish.weight > 0 && p.action && p.weapon === 'saber' && !fall && !p.roll) {
            // Live collision is 2D. During a finish the two fighters occupy
            // separate depth lanes, so rotate the shoulder into the reach
            // before fitting the elbow. Keep the actual weapon length.
            const goal = Vector3.TransformCoordinates(
              finish.point,
              root.computeWorldMatrix(true).clone().invert()
            )
            const delta = goal.subtract(P[2])
            const extra = clamp(delta.length() - 1.04, 0, 0.31) * finish.weight
            if (extra > 0) {
              P[2].addInPlace(delta.normalize().scale(extra))
              const span = P[2].subtract(P[0])
              if (span.length() > 0.662) P[2].copyFrom(P[0].add(span.normalize().scale(0.662)))
              outside(P[2], 0.006)
            }
          }
          if (j && p.weapon === 'bow' && p.action && !fall) {
            // A shove uses the riser, not the bowstring. Keep its palm in
            // the owner's lane as the opposing weapon reaches the guard.
            const extend = smooth(p.age / 7) * (1 - smooth((p.age - 16) / 20))
            P[2].z = mix(-0.171, -0.068, extend)
          }
          // Delayed recoil and an asymmetric catch keep wrists from
          // moving as a rigid pair with the chest.
          const catchWeight = stagger * (1 - smooth((fall - 0.21) / 0.24))
          if (fall) {
            P[2].x += (j ? edit.off : edit.hand) + 0.048 * (j ? 1 : -1) * catchWeight
            P[2].y += (j ? edit.raise : edit.lift) - 0.032 * catchWeight
          }
          if (j && !p.roll && p.weapon === 'saber' && close < 1) {
            P[2].x -= 0.07 * follow * (1 - collapse.bind) * (1 - close)
            P[1].y -= 0.045 * follow * (1 - collapse.bind) * (1 - close)
          }
          if (!j && braceMotion) {
            P[2].x -= 0.119 * braceMotion
            P[2].y += 0.054 * braceMotion
            P[1].y -= 0.043 * braceMotion
          }
          if (gripWeight) {
            // Sweep the whole shaft past the throwing shoulder, including
            // the butt behind the fist, when aiming either up or down.
            const delta = P[0].subtract(P[2])
            const height = Math.abs(delta.x * Math.sin(angle) - delta.y * Math.cos(angle))
            const spacer =
              0.144 * width + 0.055 + 0.07 * clamp((angle - 0.49) / 0.53) * Math.sin(Math.PI * reach)
            const side = P[0].z - Math.sqrt(Math.max(0, spacer ** 2 - height ** 2))
            P[2].z = mix(
              P[2].z,
              Math.min(P[2].z, -0.34 - 0.148 * clamp((angle - 0.41) / 0.561), side),
              gripWeight
            )
          }
          if (!j && team && p.action && p.weapon === 'spear' && close) {
            P[2].z = mix(P[2].z, Math.max(-0.376, P[2].z), smooth((close - 0.7) / 0.3))
          }
          if (!j && reach) P[2].z = mix(P[2].z, RELEASE_Z, reach * reach)
          // A wrist target moves the grip before fitting the arm, so the
          // held prop and the finger constraints share a single endpoint.
          if (!j && p.weapon === 'spear' && p.action && !fall && !p.roll) {
            const retract = smooth((p.age - 13) / 8) * (1 - smooth((p.age - 21) / 11))
            P[2].z -= 0.05 * retract
            if (p.art && p.variant === 5) P[2].z += 0.16 * strike.lift - 0.17 * strike.drive
          }
          if (carry && (!victoryGrip || !j)) {
            const rest = j ? V(0.13, dy - 0.598, 0.325 * width) : V(0.342, 1.247 - root.position.y, -0.494)
            if (victoryGrip && map) {
              // Lift the butt over the rising edge of the terrain, with
              // the shaft outside the hip and the tip ahead of the face.
              const gripX = 0.385 + (ending?.spearX ?? 0)
              const buttX = root.position.x + p.d * (gripX - 1.285 * Math.cos(angle))
              rest.set(
                gripX,
                ground(map, buttX) + 1.285 * Math.sin(angle) + 0.048 - root.position.y + finishLift,
                -0.49
              )
            }
            Vector3.LerpToRef(P[2], rest, carry, P[2])
            if (!j) {
              P[2].y += 0.155 * Math.sin(carry * Math.PI)
              P[2].z -= 0.158 * Math.sin(carry * Math.PI)
            }
            Vector3.LerpToRef(P[1], P[0].add(V(-0.064, -0.31, sign * 0.106)), carry, P[1])
          }
          const freeArm = j === (p.weapon === 'bow' ? 0 : 1)
          const released =
            !j && ((p.weapon === 'spear' && p.cd > 5) || (p.weapon === 'knife' && p.cd > 0 && !p.action))
          if (salute && !freeArm && !released && p.weapon === 'bow') {
            Vector3.LerpToRef(P[2], V(0.45, 0.267, 0.51), salute, P[2])
            Vector3.LerpToRef(P[1], P[0].add(V(-0.065, -0.31, 0.13)), salute, P[1])
          }
          if (ending && win && !freeArm && !released && p.weapon !== 'spear') {
            const [x, y, z] = ending.arm
            const dest = V(x, y, z)
            dest.z += sign * 0.09 * Math.sin(Math.PI * ending.rack)
            const span = dest.subtract(P[0])
            if (span.length() > 0.62) dest.copyFrom(P[0].add(span.normalize().scale(0.62)))
            Vector3.LerpToRef(P[2], dest, ending.rack, P[2])
            Vector3.LerpToRef(P[1], P[0].add(V(-0.065, -0.31, sign * 0.13)), ending.rack, P[1])
          }
          if (salute && (freeArm || released)) {
            const target = P[0].add(
              released
                ? V(0.1, -0.586, -0.156)
                : V(ending?.x ?? 0.14, ending?.y ?? -0.565, sign * (ending?.z ?? 0.123))
            )
            Vector3.LerpToRef(P[2], target, salute, P[2])
            // Follow the wrist back down after a raised fist. Keeping the
            // elbow at shoulder height through the return hides the hand.
            const raise = freeArm && ending ? ending.reach * smooth((ending.y + 0.22) / 0.55) : 0
            const pole = P[0].add(V(-0.064 + 0.21 * raise, -0.31 + 0.33 * raise, sign * 0.127))
            Vector3.LerpToRef(P[1], pole, salute, P[1])
          }
          const wristEdit = edit.bones?.[j ? 'lefthand' : 'righthand']
          if (wristEdit) {
            P[2].addInPlace(V(wristEdit[0], wristEdit[1], wristEdit[2]))
            const span = P[2].subtract(P[0])
            if (span.length() > 0.668) P[2].copyFrom(P[0].add(span.normalize().scale(0.668)))
            outside(P[2], 0.006)
            if (fall) liftJoint(P[2], 0.103)
          }
          solveElbow(
            P[0],
            P[1],
            P[2],
            sign,
            j ? 0 : reach,
            collapse.bind,
            0,
            mix(
              0.88 * captureMix + 0.65 * collapse.bind,
              1,
              freeArm || released ? Math.max(carry, salute) : carry
            )
          )
          outside(P[1], 0.016)
          if (fall || p.roll) liftJoint(P[1], 0.086)
          if (p.weapon === 'bow' && !p.roll && !p.action && !fall && !salute) {
            P[2].z = mix(
              P[2].z,
              j ? -0.171 : -0.235,
              p.cd ? 1 - 0.67 * smooth((32 - p.cd - 4) / 9) * (1 - smooth((32 - p.cd - 14) / 12)) : 1
            )
            P[1].y += (j ? -0.026 : 0.061) * bowSet
            P[1].x -= j ? 0 : 0.088 * bowSet
            solveElbow(P[0], P[1], P[2], sign, 0, 0, 0, captureMix * 0.97)
          }
          // Pose for a head-on portrait. Keep the sightline clear, then
          // blend into the regular two-handed draw during a move preview.
          if (portrait && p.weapon === 'bow') {
            const rest = Number(portrait) * (1 - smooth(p.charge / 14)) * (1 - smooth(p.cd / 10))
            if (j) {
              P[2].z = mix(P[2].z, 0.218, rest)
              P[2].y -= 0.094 * rest
            } else {
              P[2].y -= 0.229 * rest
              P[2].z -= 0.045 * rest
            }
            Vector3.LerpToRef(P[1], P[0].add(V(-0.055, -0.326, sign * 0.102)), rest, P[1])
          }
          if (portrait && !j && p.weapon === 'saber') {
            P[2].z -= 0.153 * Number(portrait) * (1 - Math.max(strike.lift, strike.drive))
          }
          hands[j].position.copyFrom(P[2])
          // The grip is at the fingers. Mount the forearm at the actual
          // wrist, guiding the elbow to the inside of steeply raised shafts.
          // The wrist offsets define the last loaded pose. Fade them
          // over the first follow-through steps instead of snapping
          // to an empty hand exactly when the projectile is spawned.
          const opening =
            p.weapon === 'spear' && !j && p.cd > 33 && !p.roll ? reach * reach * (3 - 2 * reach) : 0
          const wrap = gripWeight + opening * (1 - clamp(fall * 10))
          if (wrap) {
            const dx = P[1].x - P[2].x,
              dy = P[1].y - P[2].y
            const normal = Math.abs(dx * Math.sin(angle) - dy * Math.cos(angle))
            const close = clamp((0.218 - normal) / 0.118) * clamp((angle - 0.136) / 0.502)
            const wrist = 0.038 + 0.021 * close
            P[2].z += wrist * wrap
            P[2].x += Math.sin(angle) * 0.033 * wrap
            P[2].y -= Math.cos(angle) * 0.033 * wrap
            if (carryFrame) {
              const target = V(0, -0.088, 0.037)
                .applyRotationQuaternion(carryFrame)
                .addInPlace(hands[j].position)
              Vector3.LerpToRef(P[2], target, carry, P[2])
            }
            // Incorporate the wrist offset before solving the arm.
            const before = P[1].clone()
            solveElbow(P[0], P[1], P[2], sign, reach, collapse.bind, close * (1 - carry), carry)
            Vector3.LerpToRef(before, P[1], wrap, P[1])
            outside(P[1], 0.016)
          }
          // During a fall the throwing wrist crosses shoulder height.
          // Keep the elbow to the outside until the captured arm takes over.
          const fallingSpear = p.weapon === 'spear' && fall > 0
          const guideWeight = (1 - turnOut) * (1 - smooth(fall / (fallingSpear ? 0.46 : 0.17))) * (1 - salute)
          if (guideWeight && !j && p.weapon !== 'bow') {
            const original = P[1].clone()
            // A captured pole can cross the wrist axis when a two-handed
            // swing is fitted to one hand. Keep the elbow below the hilt.
            if (p.weapon === 'saber' || p.weapon === 'knife') {
              const guide = P[0].add(V(-0.135, -0.31, -0.18))
              Vector3.LerpToRef(guide, P[1], 0.12, P[1])
            }
            if (p.weapon === 'spear') {
              const drop = smooth(fall / 0.15)
              // A blow lowers the wrist first. Keep the upper arm raised
              // during that impulse, then hand it over to the fall.
              const recoil = 0.15 * armHit * (1 - drop)
              const high = smooth((P[2].y - dy + 0.055 + recoil + drop * 0.255) / 0.33)
              const guide = P[0].add(
                V(-0.09 + high * 0.36, -0.315 + high * 0.19, -0.11 - high * (0.075 + 0.035 * drop))
              )
              Vector3.LerpToRef(guide, P[1], carry, P[1])
            }
            fitCombatElbow(P[0], P[1], P[2], sign)
            Vector3.LerpToRef(original, P[1], guideWeight, P[1])
            if (fallingSpear) fitCombatElbow(P[0], P[1], P[2], sign)
          } else if (!p.roll && !fall && p.weapon !== 'spear') {
            if (j && p.weapon === 'saber' && !salute) {
              const guard = P[0].add(V(-0.105, -0.285, 0.19))
              Vector3.LerpToRef(P[1], guard, 0.78 * (1 - close), P[1])
            }
            fitCombatElbow(P[0], P[1], P[2], sign)
          }
          const extended = j ? clamp(load * 1.43) : p.cd ? clamp((p.cd - 6) / 9) : 0
          const fore = P[2].subtract(P[1])
          const openAngle =
            Math.atan2(-fore.x, fore.y) +
            0.28 *
              (q[start + 6] * collapse.bind + raw[start + 6] * bodyWeight + brace[start + 6] * flinchWeight)
          const unroll = Math.atan2(Math.sin(angle - openAngle), Math.cos(angle - openAngle))
          hands[j].rotationQuaternion = null
          hands[j].rotation.z = openAngle + wrap * unroll
          hands[j].rotation.x = (1 - wrap) * Math.asin(clamp(fore.z / fore.length(), -0.9, 0.9))
          if (!p.roll && fall < 0.4) {
            if (p.weapon === 'bow' && !j && !p.action) {
              const drawn =
                rad(p.angle) * clamp((p.cd ? p.lastDraw * smooth(p.cd / 10) : p.charge) / 5) - Math.PI * 0.5
              const recover = p.cd ? smooth((32 - p.cd) / 9) * (1 - smooth((32 - p.cd - 22) / 10)) : 0
              const delta = openAngle - drawn
              hands[j].rotation.z = drawn + recover * Math.atan2(Math.sin(delta), Math.cos(delta))
              hands[j].rotation.x *= recover
            }
            if (p.weapon === 'bow' && j) {
              const recovery = p.cd ? 1 - smooth((32 - p.cd - 6) / 24) : 1
              hands[j].rotation.z =
                rad(p.angle) * recovery * clamp((p.cd ? p.lastDraw : p.charge) / 5) + Math.PI * 0.5
              hands[j].rotation.x = 0
            }
            if ((p.weapon === 'saber' || p.weapon === 'knife') && !j) {
              hands[j].rotation.z = angle + 0.235 * braceMotion
              hands[j].rotation.x = 0
            }
          }
          if (ending && win && !freeArm && !released && p.weapon !== 'spear') {
            const to = ending.arm[3] + (p.weapon === 'bow' ? Math.PI * 0.5 : 0)
            hands[j].rotation.z = mix(hands[j].rotation.z, to, ending.rack)
          }
          if (carryFrame && !j) hands[j].rotationQuaternion = carryFrame
          if (freeArm && salute && p.weapon === 'bow') {
            hands[j].rotation.z = mix(hands[j].rotation.z, openAngle, salute)
          }
          const occupied = (p.weapon === 'bow' ? j : !j) && p.weapon !== 'spear'
          const releaseFingers =
            p.weapon === 'bow' && !j
              ? (p.wind ? smooth(1 - p.wind / 5) : p.cd ? smooth(p.cd / 23) : 0) * 0.93
              : 0
          const held =
            p.roll || ((freeArm || released) && salute > 0.1)
              ? 'loose'
              : p.weapon === 'bow'
                ? j
                  ? 'bow'
                  : !p.action
                    ? 'draw'
                    : 'loose'
                : j
                  ? 'loose'
                  : p.weapon
          const splay =
            (1 - wrap ** 4) *
            Math.max(
              releaseFingers,
              occupied || held === 'draw' ? 0 : extended * 0.91,
              fall * 0.83,
              armHit * 0.56
            )
          const squeeze =
            p.action && p.weapon === 'saber'
              ? smooth((p.age - moves[p.strike].wind + 6) / 6) *
                (1 - smooth((p.age - moves[p.strike].wind - 4) / 16))
              : 0
          sockets.pressure =
            clamp(
              Math.max(
                load,
                squeeze,
                carry * 0.62,
                strike.drive * 0.74,
                strike.lift * 0.48,
                p.blockPose * 0.62 + braceMotion
              )
            ) *
            (1 - smooth(fall / 0.55))
          sockets.held[j] = held
          sockets.curl[j] = fingers[j](
            held,
            Math.max(splay, p.roll ? 0.71 * roll : 0),
            sockets.pressure,
            p.wind || p.cd
          )
          sockets.fist[j] = freeArm && ending ? ending.fist * salute : 0
          if (freeArm && ending && salute)
            sockets.curl[j] = sockets.curl[j].map((v) => mix(v, mix(79, 2, ending.fist), ending.reach))
        } else {
          if (mocap.runWeight > 0.001) {
            const c = j ? 22 : 19
            P[1].x += mocap.runWeight * 0.087 * mocap.b[c]
            P[1].y += mocap.runWeight * 0.047 * (mocap.b[c + 1] + 0.91)
          }
          const start = 12 + j * 18
          function applyLeg(frame: number[], bend: number, ankle: number) {
            const knee = P[0].add(measured(frame, start).scale(0.455))
            const end = knee.add(measured(frame, start + 3).scale(0.455))
            P[1] = Vector3.Lerp(P[1], knee, bend)
            P[2] = Vector3.Lerp(P[2], end, ankle)
          }
          const planted = !p.roll && !p.air && !p.vault
          if (planted) {
            // Mocap supplies the knee pole and ankle depth. The two
            // in-plane coordinates already refer to the current hip.
            const ankle = P[2]
            applyLeg(raw, 0.45 * bodyWeight, (j ? 0.041 : 0.215) * bodyWeight)
            if (take) applyLeg(take.frame, 0.63 * captureMix, 0.21 * captureMix)
            applyLeg(brace, 0.42 * flinchWeight, 0.14 * flinchWeight)
            P[2].x = ankle.x
            P[2].y = ankle.y
          }
          const foot = boots[j],
            x = p.x + p.d * P[2].x
          let slope = 0
          if (map && planted) {
            slope = Math.atan2(ground(map, x + p.d * 0.17) - ground(map, x - p.d * 0.08), 0.25)
          }
          if ((p.struck >= 16 ? 1 : 0) === j) {
            P[1].x += legHit * 0.088
            if (!planted) {
              P[2].x -= legHit * 0.13
              P[2].y += legHit * 0.101
            }
          }
          if (fall || p.roll) {
            if (take && p.roll) applyLeg(take.frame, captureMix, captureMix)
            applyLeg(q, collapse.bind, collapse.bind)
            P[1].z += sign * 0.021 * collapse.bind
            P[2].z += sign * 0.026 * collapse.bind
            if (settleWeight) {
              // One heel skids out while the other knee stays flexed.
              const bent = (p.struck >= 16 ? 1 : 0) === j
              const end = onGround(
                bent ? -0.745 - 0.048 * rest : -0.894,
                sign * (bent ? 0.248 : 0.165),
                0.084
              )
              P[2] = Vector3.Lerp(P[2], end, settleWeight)
              const axis = P[2].subtract(P[0])
              const length = axis.length()
              const direction = axis.normalize()
              const pole = V(0.89, 0, sign * 0.27)
              pole.subtractInPlace(direction.scale(Vector3.Dot(direction, pole))).normalize()
              const knee = Vector3.Center(P[2], P[0]).add(
                pole.scale(Math.sqrt(Math.max(0.0001, 0.455 ** 2 - 0.25 * length * length)))
              )
              P[1] = Vector3.Lerp(P[1], knee, settleWeight)
            }
            liftJoint(P[1], 0.102)
            liftJoint(P[2], 0.102)
          }
          foot.position.copyFrom(P[2])
          foot.rotation.y = (raw[start + 8] * bodyWeight + q[start + 8] * collapse.bind) * 0.46
          foot.rotation.z =
            0.36 * q[start + 7] * collapse.bind +
            (j ? 0.065 : 0.23) * raw[start + 7] * bodyWeight +
            slope * (1 - collapse.bind) -
            (p.air ? 1 : p.vault ? Math.sin((Math.PI * (p.vault - 1)) / 25) : 0) * (j ? 0.24 : 0.6) -
            0.27 * p.run * Math.max(0, sign * Math.cos(p.stride))
          foot.rotation.y += sign * settleWeight * (j ? 0.53 : 0.81)
          const landing = p.roll ? smooth((14 - p.roll) / 5) : 0
          if (landing) foot.rotation.z = mix(foot.rotation.z, -root.rotation.z * p.d, landing)
          if ((planted || landing) && !fall) {
            // Measure the rotated boot, including toe and heel, in world
            // space. Moving an ankle in hip space by the *difference*
            // keeps the supporting sole planted when the pelvis dips.
            const shoe = shoes[j]
            const mat = shoe.computeWorldMatrix(true).m
            const verts = shoe.getVerticesData('position')!
            let gap = Infinity
            for (let i = 0; i < verts.length; i += 3) {
              const x = verts[i],
                y = verts[i + 1],
                z = verts[i + 2]
              const worldX = mat[0] * x + mat[4] * y + mat[8] * z + mat[12]
              const worldY = mat[1] * x + mat[5] * y + mat[9] * z + mat[13]
              gap = Math.min(gap, worldY - (map ? ground(map, worldX) : p.y))
            }
            const adjust = landing ? (0.003 - gap) * landing : lifts[j] + 0.003 - gap
            P[2].x += adjust * sin * p.d
            P[2].y += adjust * cos
            foot.position.copyFrom(P[2])
            // Bend the knee toward the measured pole on the circle of
            // possible solutions, retaining equal thigh and shin lengths.
            const axis = P[2].subtract(P[0]),
              length = axis.length()
            axis.scaleInPlace(1 / Math.max(0.001, length))
            const mid = Vector3.Center(P[0], P[2])
            const pole = P[1].subtract(mid)
            pole.x += 0.15
            pole.subtractInPlace(axis.scale(Vector3.Dot(pole, axis)))
            const bend = Math.sqrt(Math.max(0.0004, 0.457 ** 2 - length ** 2 / 4))
            const fitted = mid.add(pole.normalize().scale(bend))
            P[1] = landing ? Vector3.Lerp(P[1], fitted, landing) : fitted
            if (landing) liftJoint(P[1], 0.103)
          }
        }
        for (let k = 0; k < 2; k++) {
          const bone = bones[j * 4 + l * 2 + k],
            D = P[k + 1].subtract(P[k])
          bone.position.copyFrom(P[k])
          bone.scaling.y = D.length() / (l ? 0.345 : 0.47)
          Quaternion.FromUnitVectorsToRef(down, D.normalize(), bone.rotationQuaternion!)
        }
      }
    }
    if (map && fall) settleBody(map, fall, p.air)
    gear.mount(p, hands, fall, salute, win ? ending : undefined)
    weapon.rotationQuaternion = carryFrame
    weapon.setEnabled(p.weapon === 'spear' && !p.roll && p.switching < 9 && p.cd <= 5)
    weapon.rotation.z = angle
    const tipOffset = carryFrame
      ? V(0.92, 0, 0).applyRotationQuaternion(carryFrame)
      : V(Math.cos(angle) * 0.92, Math.sin(angle) * 0.92, 0)
    weapon.position.copyFrom(hands[0].position).addInPlace(tipOffset)
    if (map && fall && weapon.isEnabled()) {
      // The defender lets go. First follow the animated palm, then settle
      // away from the ribs on the camera side of the fighting lane.
      const u = clamp(fall * 2.43),
        blend = u * u * (3 - 2 * u)
      const x = p.x + p.d * 0.78,
        b = x - p.d * 2.22
      const y = ground(map, x),
        bottom = ground(map, b)
      const slope = Math.atan2(y - bottom, 2.22)
      let gap = 0.059
      for (const [xx, yy] of map.terrain)
        if ((xx - x) * (xx - b) < 0) gap = Math.max(gap, yy - mix(y, bottom, (xx - x) / (b - x)) + 0.043)
      const dx = x - root.position.x,
        dy = y + gap - root.position.y
      const rest = V(p.d * (dx * cos + dy * sin), dy * cos - dx * sin, -0.869)
      Vector3.LerpToRef(weapon.position, rest, blend, weapon.position)
      weapon.rotation.z = mix(angle, slope - root.rotation.z * p.d, blend)
      const letGo = clamp(fall * 15)
      weapon.position.z = Math.min(weapon.position.z, -0.34 - 0.529 * letGo * (2 - letGo))
    }
    if (map && fall && p.weapon !== 'spear') {
      const bow = p.weapon === 'bow',
        saber = p.weapon === 'saber'
      const item = bow ? gear.bow : saber ? gear.saber : gear.knife
      if (item.isEnabled()) {
        // Detach from the animated wrist. Give the grip its own arc and
        // lay the prop along the floor rather than vanishing at mid-fall.
        const drop = smooth((fall - 0.058) / 0.48)
        const x = p.x + p.d * (saber ? 0.82 : bow ? 0.1 : 0.47)
        const slope = Math.atan2(ground(map, x + p.d * 0.45) - ground(map, x - p.d * 0.45), 0.9)
        const y = ground(map, x) + (bow ? 0.125 : saber ? 0.19 : 0.055)
        const dx = x - root.position.x,
          dy = y - root.position.y
        const end = V(p.d * (dx * cos + dy * sin), dy * cos - dx * sin, bow ? 0.86 : -0.85)
        const src = item.position.clone()
        const angle = slope - root.rotation.z * p.d - (bow ? Math.PI / 2 : 0)
        const start = item.rotation.z
        const diff = Math.atan2(Math.sin(angle - start), Math.cos(angle - start)) * drop
        const rotate = Quaternion.RotationAxis(V(0, 0, 1), diff)
        const target = Vector3.Lerp(src, end, drop)
        const throwSide = bow ? 1 : -1
        target.z = throwSide * Math.max(target.z * throwSide, 0.27 + 0.585 * smooth(fall / 0.073))
        item.rotation.z = start + diff
        item.position.copyFrom(target)
        if (bow)
          for (const part of [...gear.strings, gear.arrow]) {
            const offset = part.position.subtract(src)
            offset.rotateByQuaternionToRef(rotate, part.position)
            part.position.addInPlace(target)
            if (part.rotationQuaternion) part.rotationQuaternion = rotate.multiply(part.rotationQuaternion)
            else part.rotation.z += diff
          }
      }
    }
    if (map && fall && gear.bow.isEnabled()) {
      // Translate the entire bow and string as one rigid object on slopes.
      let rise = 0
      for (const part of [gear.bow, ...gear.strings]) {
        const mat = part.computeWorldMatrix(true).m,
          pos = part.getVerticesData('position')!
        for (let i = 0; i < pos.length; i += 3) {
          const x = pos[i],
            y = pos[i + 1],
            z = pos[i + 2]
          rise = Math.max(
            rise,
            ground(map, mat[0] * x + mat[4] * y + mat[8] * z + mat[12]) +
              0.009 -
              (mat[1] * x + mat[5] * y + mat[9] * z + mat[13])
          )
        }
      }
      if (rise)
        for (const part of [gear.bow, ...gear.strings, gear.arrow]) {
          part.position.x += p.d * sin * rise
          part.position.y += cos * rise
        }
    }
    if (map && (fall || p.roll)) contactFloor(map, p.d)
    if (weapon.isEnabled()) shaftClearance()
  }
  function binding(p: Fighter) {
    if (detached) return
    const mesh = p.weapon === 'spear' ? weapon : gear[p.weapon]
    if (!mesh.isEnabled()) return
    return {
      root,
      mesh,
      hand: hands[p.weapon === 'bow' ? 1 : 0],
      p,
      skinned: !!sockets.skin.length,
      tipContact,
      stave: gear.stave,
      refit: () => shaftClearance(),
    }
  }
  function collisionHull(guard = false): Hull[] {
    const result: Hull[] = []
    if (guard && weapon.isEnabled()) {
      const world = weapon.computeWorldMatrix(true)
      for (let j = 0; j < 12; j++)
        result.push({
          center: Vector3.TransformCoordinates(V(-1.38 + j * 0.12, 0, 0), world),
          kind: 'guard',
          radius: 0.042,
        })
    }
    if (guard && gear.saber.isEnabled()) {
      const world = gear.saber.computeWorldMatrix(true)
      for (let j = 1; j <= 12; j++)
        result.push({
          center: Vector3.TransformCoordinates(
            V(-1.02 + j * 0.084, -0.11 * (1 - (j / 12) ** 4), 0.018),
            world
          ),
          kind: 'guard',
          radius: 0.062,
        })
    }
    const add = (joint: Node, local: Vector3, radius: number, kind: string) => {
      const center = Vector3.TransformCoordinates(local, joint.computeWorldMatrix(true))
      result.push({ center, radius, kind })
    }
    add(skull, V(0.012, 0.013, 0), 0.156, 'head')
    for (const y of [0.05, 0.23, 0.43, 0.51]) add(body, V(0, y, 0), width * 0.192, 'body')
    for (let i = 0; i < 8; i++) {
      const arm = i % 4 >= 2
      for (const y of [-0.033, -0.18, -0.327])
        add(bones[i], V(0, y, 0), arm ? 0.085 : 0.105, arm ? 'arm' : 'leg')
    }
    for (const hand of hands) add(hand, V(), 0.105, 'arm')
    // Include the outer shoulder and clothing around the hips. Long hair
    // trails the skull during the cut, outside the facial sphere.
    for (const i of [2, 6]) add(bones[i], V(0, -0.056, 0), 0.124 * width, 'arm')
    for (const sign of [-1, 1]) add(body, V(0, -0.048, sign * 0.124), 0.157 * width, 'cloth')
    if (sockets.skin.length) {
      for (const i of [2, 3, 6, 7]) {
        for (const y of [-0.098, -0.244]) add(bones[i], V(0, y, 0), 0.098, 'arm')
      }
      for (const boot of boots) {
        add(boot, V(0.065, -0.023, 0), 0.105, 'leg')
        add(boot, V(0.145, -0.036, 0), 0.086, 'leg')
      }
      // The equipment carrier extends past the chest of the underlying rig.
      if (sockets.skin.some((m) => m.material?.name.endsWith('_equipment'))) {
        for (const y of [0.12, 0.3, 0.44]) add(body, V(0.061, y, 0), 0.198 * width, 'cloth')
        for (const z of [-0.14, 0.14])
          for (const y of [0.1, 0.31]) {
            add(body, V(0.06, y, z), 0.138 * width, 'cloth')
            add(body, V(-0.12, y, z), 0.148 * width, 'cloth')
          }
      }
    }
    if (breeze) {
      add(lappet, V(-0.128, -0.089, 0), 0.157, 'cloth')
      add(lappet, V(-0.206, -0.24, 0), 0.147, 'cloth')
    }
    return result
  }
  function constrain(p: Fighter, other: Hull[], impact?: Meet) {
    if (detached) return
    if (p.weapon === 'bow' || p.roll) return
    const saber = p.weapon === 'saber',
      spear = p.weapon === 'spear'
    const mesh = spear ? weapon : saber ? gear.saber : gear.knife
    if (!mesh.isEnabled()) return
    const grip = hands[0].position
    const from = mesh.position.subtract(grip)
    const length = from.length()
    const inverse = root.computeWorldMatrix(true).clone().invert()
    const hull = other.map((e) => ({ ...e, center: Vector3.TransformCoordinates(e.center, inverse) }))
    if (!spear) {
      // Don't pass the guard or blade through the wielder's own face.
      hull.push({ center: skull.position, radius: 0.18, kind: 'head' })
    }
    // Resolve the closest limb first, then protect the torso and face
    // when a raised guard and a shoulder impose conflicting angles.
    hull.sort((a, b) => Number(['body', 'head'].includes(a.kind)) - Number(['body', 'head'].includes(b.kind)))
    const hit = impact ? { ...impact, point: Vector3.TransformCoordinates(impact.point, inverse) } : undefined
    tipContact = impact?.tip ? impact.weight : 0
    const correction = guideEdge(
      grip,
      from.scale(1 / length),
      length,
      saber ? 0.109 : spear ? 0.086 : 0.049,
      hull,
      hit
    )
    const rotation = mesh.rotationQuaternion ?? Quaternion.RotationAxis(V(0, 0, 1), mesh.rotation.z)
    mesh.rotationQuaternion = correction.multiply(rotation)
    from.rotateByQuaternionToRef(correction, mesh.position)
    mesh.position.addInPlace(grip)
    hands[0].rotationQuaternion = mesh.rotationQuaternion.clone()
    if (spear && correction.w < 0.99999) shaftClearance()
  }
  // Match a 2D hit to the visible surface only once per replay. The arm and leg
  // filters keep an overlapping weapon or cloak from catching the light instead.
  const groups = {
    head: [skull],
    body: [body],
    arm: [bones[2], bones[3], bones[6], bones[7], ...hands],
    leg: [bones[0], bones[1], bones[4], bones[5], ...boots],
  }
  function contactSurface(
    part: keyof typeof groups,
    x: number,
    y: number,
    vx: number,
    vy: number,
    approach?: Vector3
  ) {
    const ref = baseContact(part, x, y, vx, vy)
    if (!sockets.skin.length) return ref
    // Only sample CPU-skinned vertices at a hit. Restrict the search to
    // indexed vertices of the current material, not the whole shared buffer.
    sockets.drive?.()
    sockets.skin[0].skeleton!.prepare(true)
    const nearest = ref.clone(),
      v = V()
    let best = approach ? Infinity : 0.2 ** 2
    for (const mesh of sockets.skin) {
      const pos = mesh.getPositionData(true, true),
        indices = mesh.getIndices()
      if (!pos || !indices) continue
      const world = mesh.computeWorldMatrix(true)
      for (let j = 0; j < indices.length; j++) {
        const i = indices[j] * 3
        Vector3.TransformCoordinatesFromFloatsToRef(pos[i], pos[i + 1], pos[i + 2], world, v)
        const offset = Vector3.DistanceSquared(v, ref)
        if (approach && offset > 0.14 ** 2) continue
        const dist = approach ? Vector3.DistanceSquared(v, approach) : offset
        if (dist < best) {
          best = dist
          nearest.copyFrom(v)
        }
      }
    }
    return nearest
  }
  function baseContact(part: keyof typeof groups, x: number, y: number, vx: number, vy: number) {
    const surfaces = groups[part]
      .flatMap((node) => node.getChildMeshes())
      .filter(
        (mesh) =>
          mesh.isEnabled() &&
          mesh.name !== 'silk' &&
          mesh.name !== 'streamers' &&
          mesh.parent !== lappet &&
          mesh.name !== 'hair' &&
          mesh.name !== 'wisps'
      )
    const dir = V(vx, vy, 0).normalize()
    for (const mesh of surfaces) mesh.computeWorldMatrix(true)
    const entrance = (aim: Vector3) => {
      const ray = new Ray(aim.subtract(dir.scale(0.55)), dir, 0.94)
      let first = 0.94,
        point: Vector3 | undefined
      for (const mesh of surfaces) {
        const contact = ray.intersectsMesh(mesh, false)
        if (contact.pickedPoint && contact.distance < first) {
          point = contact.pickedPoint
          first = contact.distance
        }
      }
      if (point && Math.hypot(point.x - x, point.y - y) < 0.32) return point
    }
    // The server uses 2D silhouettes. First cast at the actual height of the
    // flying tip. A grazing hit or a raised limb may require another depth.
    const entry = entrance(V(x, y, root.position.z - 0.045))
    if (entry) return entry
    const candidate = V(),
      result = V(x, y, root.position.z - 0.04)
    let best = 0.32 ** 2
    for (const mesh of surfaces) {
      const positions = mesh.getVerticesData('position')
      if (!positions) continue
      const transform = mesh.computeWorldMatrix(true)
      for (let i = 0; i < positions.length; i += 3) {
        Vector3.TransformCoordinatesFromFloatsToRef(
          positions[i],
          positions[i + 1],
          positions[i + 2],
          transform,
          candidate
        )
        const d =
          (candidate.x - x) ** 2 + (candidate.y - y) ** 2 + 0.18 * (candidate.z - root.position.z + 0.04) ** 2
        if (d < best) {
          best = d
          result.copyFrom(candidate)
        }
      }
    }
    return entrance(result) ?? result
  }
  // Pigment is painted in vertex space on the actual skinned surfaces. It
  // follows facial deformation as well as joint rotations, including rolls.
  const cleanColors = new Map<import('@babylonjs/core').AbstractMesh, Float32Array>()
  function resetWear() {
    for (const [mesh, colors] of cleanColors) mesh.setVerticesData('color', colors.slice())
    cleanColors.clear()
  }
  function wear(e: Scar, map: Arena) {
    const part = e.k as keyof typeof groups
    update(e.target!, e.t, 0, 0, map)
    const pt = contactSurface(part, e.x, e.y, e.vx, e.vy)
    const p = V()
    const slope = (e.id % 2 ? 1 : -1) * (0.41 + Math.abs(e.vy / e.vx || 0) * 0.08)
    const imported = sockets.skin.length > 0
    const layers = imported ? sockets.skin : groups[part].flatMap((j) => j.getChildMeshes())
    for (const mesh of layers) {
      if (mesh.parent === lappet || mesh.name === 'streamers' || mesh.name === 'wisps') continue
      const pos = imported ? mesh.getPositionData(true, true) : mesh.getVerticesData('position'),
        base = mesh.getVerticesData('color')
      if (!pos || !base) continue
      const colors = Float32Array.from(base),
        world = mesh.computeWorldMatrix(true)
      const skin = imported
        ? part === 'head' || part === 'arm'
        : mesh.name === 'skin' || (sport && part !== 'body')
      const metal = !skin && (tech || armor)
      const r = part === 'head' ? 0.084 : part === 'body' ? 0.199 : 0.141
      let dirty = false
      for (let j = 0, k = 0; j < pos.length; j += 3, k += 4) {
        Vector3.TransformCoordinatesFromFloatsToRef(pos[j], pos[j + 1], pos[j + 2], world, p)
        const dx = p.x - pt.x,
          dy = p.y - pt.y,
          dz = p.z - pt.z
        const radius = Math.hypot(dx, dy, dz * 0.76) / r
        if (radius > 1.04) continue
        const crack =
          (dy + dx * slope - dz * 0.27) / r +
          0.041 * Math.sin(dx * 210 + e.id) +
          0.023 * Math.sin(dz * 327 - dy * 44)
        const mixin = clamp(1 - radius ** 1.7)
        const nick =
          clamp((0.132 - Math.abs(crack)) / 0.084) +
          0.52 * clamp((0.097 - Math.abs(crack - 0.29 + dx * 2)) / 0.075)
        const scuff = clamp((0.101 - Math.abs(crack + 0.143)) / 0.08)
        const bruise = clamp((0.66 - radius) * 1.48)
        const stain = clamp(0.52 * bruise + 0.15 * mixin + 0.79 * nick * mixin)
        const shade = skin ? [0.526, 0.206, 0.196] : metal ? [0.16, 0.116, 0.092] : [0.32, 0.078, 0.047]
        for (let ch = 0; ch < 3; ch++) {
          const rim = (metal ? 1.48 : skin ? 0.19 : 0.63) * scuff * mixin
          colors[k + ch] = mix(colors[k + ch], shade[ch], stain) + rim
        }
        dirty ||= stain > 0
      }
      if (dirty) {
        if (!cleanColors.has(mesh)) cleanColors.set(mesh, Float32Array.from(base))
        mesh.setVerticesData('color', colors)
      }
    }
    return pt
  }
  function measurements() {
    const axis = weapon.rotationQuaternion
      ? V(1, 0, 0).applyRotationQuaternion(weapon.rotationQuaternion)
      : V(Math.cos(weapon.rotation.z), Math.sin(weapon.rotation.z), 0)
    const grip = weapon.position.subtract(axis.scale(0.92))
    const shaft = Vector3.Cross(skull.position.subtract(grip), axis).length()
    const shoulderAxis = Vector3.Cross(bones[2].position.subtract(grip), axis).length()
    return {
      shaft,
      shoulderAxis,
      error: Vector3.Distance(grip, hands[0].position),
      grip,
      visible: weapon.isEnabled(),
      elbows: [bones[3].position.clone(), bones[7].position.clone()],
      lengths: [2, 3, 6, 7].map((i) => bones[i].scaling.y * 0.345),
    }
  }
  function eyes() {
    if (sockets.gaze) return Vector3.TransformCoordinates(sockets.gaze, root.computeWorldMatrix(true))
    return Vector3.TransformCoordinates(V(0.109, 0.012, 0), skull.computeWorldMatrix(true))
  }
  return {
    root,
    sockets,
    eyes,
    update,
    drape,
    binding,
    collisionHull,
    constrain,
    contactSurface,
    measurements,
    wear,
    resetWear,
    shaftClearance,
  }
}
