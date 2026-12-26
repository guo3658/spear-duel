import { Mesh, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { Arena, clamp, ground, mix } from './catalog'
import { Scar } from './game'
import { Parts, teams, V } from './models'
import { obstacle } from './obstacle'

function randomFor(id: number) {
  let seed = (id * 173 + 411) % 2147483647
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// The centre prop is part of the playing plane. Scenery behind the players
// stays decorative. Both remaining shapes have an exact rules counterpart.
function barricade(scene: Scene, parent: TransformNode, m: Arena, level: number, index = 0) {
  const q = new Parts(scene),
    { base, width: w, height: h } = obstacle(m, level * 3 ** index, index)
  const ink = m.theme === 'ink',
    temple = m.theme === 'sky',
    track = m.theme === 'sun',
    dock = m.theme === 'dock'
  const dark = ink ? '#43434b' : temple ? '#856447' : dock ? '#583629' : '#1a2032'
  const light = ink ? '#c8bfa4' : temple ? '#f5d395' : track ? '#f6f1db' : dock ? '#b27041' : '#3e657c'
  const trim = ink ? '#f59943' : temple ? '#edb951' : track ? '#e84b2f' : dock ? '#f4bb57' : '#4aeeff'
  if (ink || temple) {
    q.box(dark, 0, 0.026, 0, w, 0.052, w)
    q.cone(light, 0, 0.086, 0, w * 0.87, w * 0.58, 0.106, 0, 1, 8)
    q.cone(dark, 0, h * 0.48, 0, w * 0.61, w * 0.63, h * 0.53, 0, 1, 8)
    for (const side of [-1, 1])
      q.box(light, side * w * 0.289, h * 0.5, -w * 0.245, w * 0.084, h * 0.49, w * 0.11)
    if (!level) {
      q.box(trim, 0, h * 0.53, -w * 0.308, w * 0.38, h * 0.35, 0.025)
      q.box(dark, 0, h * 0.53, -w * 0.33, w * 0.21, h * 0.16, 0.022, 0.7854)
      for (const a of [0.29, 0.72, 0.78])
        q.box(light, 0, h * a, 0, w * (a === 0.78 ? 1.03 : 0.815), 0.031, w * 0.8)
      q.cone(dark, 0, h * 0.865, 0, w * 1.23, 0.096, h * 0.175, 0, 1, 4).rotation.y = Math.PI / 4
      q.oval(trim, 0, h * 0.946, 0, 0.081, h * 0.11, 0.081)
    } else
      for (const s of [-1, 0, 1])
        q.box(s === 0 ? dark : light, s * 0.062, h * 0.82, 0, 0.078, h * 0.33, 0.17, s * 0.32)
  } else if (track) {
    for (const side of [-1, 1]) {
      q.box(dark, w * side * 0.39, 0.023, 0, 0.097, 0.045, 0.39)
      q.box(light, w * side * 0.39, h * 0.49, 0, 0.053, h * 0.9, 0.082, level ? 0.14 * side : 0)
    }
    q.box(light, 0, h - 0.091, 0, w, 0.18, 0.09, level ? -0.074 : 0)
    for (let i = -2; i <= 2; i++) q.box(trim, i * 0.104, h - 0.087, -0.052, 0.045, 0.147, 0.018, -0.4)
  } else {
    const foot = dock ? 0.28 : 0
    q.box(dark, 0, (h - foot) * 0.5, 0, w * 0.96, h + foot, 0.508)
    for (let j = 0; j < 5; j++) q.box(light, w * (j - 2) * 0.179, h * 0.5, -0.255, w * 0.165, h * 0.94, 0.021)
    for (const a of [0.051, h - 0.036]) q.box(dark, 0, a, -0.014, w, 0.075, 0.568)
    for (const side of [-1, 1]) {
      q.box(dark, w * side * 0.445, h * 0.49, -0.264, 0.05, h * 0.93, 0.035)
      if (dock)
        q.box(
          '#d39355',
          0,
          h * 0.5,
          -0.294,
          0.06,
          Math.hypot(h * 0.8, w * 0.77),
          0.034,
          side * Math.atan2(w * 0.77, h * 0.8)
        )
      for (const y of [0.063, h - 0.053]) q.oval('#c7c6b5', w * side * 0.42, y, -0.307, 0.034, 0.034, 0.012)
    }
    if (!dock)
      for (let n = -2; n <= 2; n++)
        q.box(level ? '#80492e' : trim, 0, h * 0.5 + n * h * 0.135, -0.283, w * 0.64, 0.027, 0.02)
  }
  if (level)
    for (let i = 0; i < 6; i++)
      q.box(
        '#251e21',
        0.045 * Math.sin(i * 1.43),
        h * 0.48 + i * 0.015,
        ink || temple ? -w * 0.36 : -0.326,
        0.016,
        0.094,
        0.012,
        Math.sin(i * 1.31)
      )
  const mesh = q.bake(parent, 0.1)
  mesh.position.y = base
  mesh.name = 'cover-' + level
  return mesh
}

type Fragment = { mesh: Mesh; advance: (age: number) => void }
function fracture(scene: Scene, parent: TransformNode, e: Scar, m: Arena, point: Vector3): Fragment {
  const rand = randomFor(e.id)
  const person = !!e.target,
    object = e.k === 'prop'
  const hard = m.material === 'metal',
    soft = m.material === 'rubber'
  const dark = hard ? '#101626' : soft ? '#501b13' : '#27222b'
  const stone = hard ? '#94b6c2' : soft ? '#ab412a' : m.theme === 'sky' ? '#decba5' : '#9a948e'
  const d = Math.sign(e.vx) || 1
  const floor = (x: number) => ground(m, x)
  const parts = new Parts(scene),
    pieces: Mesh[] = []
  const origin = point.x
  const top = object ? (m.theme === 'dock' ? '#b17743' : m.edge) : stone
  // Chipped lip and branching fissures on both the walkable surface and
  // the near fascia, so a shallow perspective doesn't erase the damage.
  if (!person) {
    const radius = 0.19 + rand() * 0.065
    const slope = Math.atan2(floor(origin + 0.042) - floor(origin - 0.042), 0.084)
    parts.oval(dark, origin, floor(origin) + 0.003, 0, radius * 1.58, 0.036, 0.38, slope)
    for (let k = 0; k < 10; k++) {
      const a = k * 2.4,
        x = origin + radius * 0.79 * Math.sin(a),
        z = radius * 0.73 * Math.cos(a)
      parts.box(
        k % 2 ? dark : top,
        x,
        floor(x) + 0.018,
        z,
        0.068 + rand() * 0.073,
        0.025 + rand() * 0.048,
        0.072,
        slope + rand() * 0.65,
        a
      )
    }
    for (let k = 0; k < 6; k++) {
      let x = origin,
        y = floor(x),
        z = 0
      const side = k % 2 ? 1 : -1
      for (let j = 0; j < 5; j++) {
        const nx = x + side * rand() * 0.094,
          nz = z - (k < 2 ? 0.215 : 0.07 + rand() * 0.101)
        const ny = floor(nx)
        parts.box(
          dark,
          (x + nx) / 2,
          (y + ny) / 2 + 0.012,
          (z + nz) / 2,
          0.022 - j * 0.002,
          0.015,
          Math.hypot(nx - x, nz - z) + 0.011,
          0,
          -Math.atan2(nx - x, z - nz),
          Math.atan2(ny - y, z - nz)
        )
        x = nx
        y = ny
        z = nz
      }
    }
    for (let j = 0; j < 3; j++) {
      let x = origin,
        y = floor(x) + 0.01
      for (let n = 0; n < 4; n++) {
        const x1 = x + (j - 1) * 0.042 + (rand() - 0.5) * 0.12,
          y1 = y - 0.046 - rand() * 0.043
        parts.box(
          dark,
          (x1 + x) * 0.5,
          (y + y1) * 0.5,
          -1.157,
          0.029 - 0.004 * n,
          Math.hypot(x1 - x, y1 - y) + 0.01,
          0.018,
          Math.atan2(x1 - x, y - y1)
        )
        x = x1
        y = y1
      }
    }
  }
  const mark = parts.raw.length ? parts.bake(parent, 0.055) : new Mesh('no-crater', scene)
  if (!mark.parent) mark.parent = parent
  mark.name = 'impact-' + e.id
  const moving: ((t: number) => void)[] = []
  const chunk = (
    mesh: Mesh,
    x: number,
    z: number,
    flight: number,
    rotation: number,
    lay: number,
    lift: number,
    offset = 0
  ) => {
    pieces.push(mesh)
    const y = floor(x) + lift,
      angle = Math.atan2(floor(x + 0.14) - floor(x - 0.14), 0.28)
    const sign = rand() > 0.5 ? 1 : -1
    moving.push((age) => {
      const u = clamp(age / flight),
        b = clamp((age - flight) / 9)
      mesh.position.set(
        mix(origin - offset * Math.cos(rotation), x, u),
        mix(point.y - offset * Math.sin(rotation), y, u) +
          4 * u * (1 - u) * (0.17 + flight * 0.006) +
          0.073 * Math.sin(b * Math.PI),
        mix(point.z, z, u)
      )
      mesh.rotation.z = mix(rotation, angle + lay + sign * Math.PI * 2, u) + 0.071 * Math.sin(b * Math.PI)
    })
  }
  // Two splintered shaft sections, a collar with fins, and a separate
  // deformed nose. They settle outside the foot lane, even on an incline.
  const yaw = Math.atan2(e.vy, e.vx)
  if (!e.move && (!e.weapon || e.weapon === 'spear')) {
    for (let i = 0; i < 2; i++) {
      const L = i ? 0.947 : 0.853
      parts.cone(i ? '#472e29' : '#272533', 0, 0, 0, 0.045, 0.037, L, -Math.PI / 2)
      for (let j = 0; j < 4; j++)
        parts.cone(
          j === 0 ? teams[e.i] : '#efbb76',
          L * 0.21 - 0.044 * j,
          0,
          0,
          0.051,
          0.051,
          j ? 0.012 : 0.057,
          -Math.PI / 2
        )
      for (let j = -1; j <= 1; j++)
        parts.box('#d8a872', L * 0.5 + 0.008, j * 0.012, 0, 0.056 + j * 0.019, 0.01, 0.016, j * 0.14)
      if (i)
        for (const j of [-1, 1]) parts.box(teams[e.i], -0.27, 0.034 * j, 0, 0.18, 0.035, 0.028, -j * 0.24)
      const shaft = parts.bake(mark, 0.13)
      const end = origin - d * (i ? 1.407 : 0.483)
      chunk(
        shaft,
        end,
        -0.82 + rand() * 0.194,
        person ? 24 + i * 4 : 16 + i * 5,
        yaw,
        d < 0 ? Math.PI : 0,
        0.046 + i * 0.013,
        i ? 1.657 : 0.699
      )
    }
    parts.cone('#9fb5c6', 0, 0, 0, 0.088, 0.016, 0.205, -Math.PI / 2)
    parts.cone('#e4c18e', -0.11, 0, 0, 0.079, 0.079, 0.062, -Math.PI / 2)
    parts.box('#e1edf0', 0.108, 0.018, 0, 0.052, 0.021, 0.02, 0.65)
    const pointMesh = parts.bake(mark, 0.42)
    if (!person && !object) {
      pointMesh.position.set(origin - d * 0.046, floor(origin) + 0.068, 0.28)
      pointMesh.rotation.z = d === 1 ? -0.91 : -2.23
    } else chunk(pointMesh, origin - d * 0.16, -0.58, 23, yaw, d < 0 ? Math.PI : 0, 0.04, 0.146)
  } else if (!e.move) {
    const blade = e.weapon === 'knife'
    parts.cone(
      blade ? '#c8d6e1' : '#97603d',
      -0.13,
      0,
      0,
      blade ? 0.11 : 0.022,
      0.006,
      0.29,
      -Math.PI / 2,
      0.5
    )
    parts.box(teams[e.i], -0.29, 0, 0, 0.086, 0.034, 0.012)
    chunk(parts.bake(mark, 0.44), origin - d * 0.26, -0.64, 15, yaw, 0, 0.037, 0.08)
  }
  for (let j = 0; j < (object ? 13 : person ? 4 : 7); j++) {
    const scale = object ? 0.12 : person ? 0.012 : 0.062,
      r = scale * (0.59 + rand() * 0.81)
    if (person) {
      // Small flecks of finish, kept in the world for the rest of the round.
      parts.oval(
        j % 2 ? '#ad7654' : '#e4c694',
        0,
        0,
        0,
        r * 1.6,
        r * 0.45,
        r * 0.27,
        0,
        rand() * 2,
        rand() * 0.5,
        2
      )
    } else parts.box(j % 3 ? top : dark, 0, 0, 0, r * 1.35, r, r * 0.75, 0, rand() * 2, rand() * 0.5)
    const shard = parts.bake(mark, 0.095)
    chunk(
      shard,
      origin + (rand() - 0.5) * (object ? 1.87 : 1.14),
      (rand() > 0.5 ? 1 : -1) * (0.37 + rand() * 0.59),
      11 + rand() * 15,
      yaw,
      rand() * 3,
      r * 0.47
    )
  }
  // Freeze all settled fragments in one draw call, preserving the transient
  // poses for the frame-accurate rewind of a recent impact.
  let frozen: Mesh | undefined
  let settled = false
  const advance = (age: number) => {
    if (age < 0) {
      mark.setEnabled(false)
      return
    }
    mark.setEnabled(true)
    if (age > 40 && settled) return
    settled = age > 40
    if (!settled || !frozen) for (const fn of moving) fn(age)
    if (settled && !frozen) {
      const mat = pieces[0].material
      pieces.forEach((mesh) => {
        if (mesh.material !== mat) mesh.material?.dispose()
        mesh.material = mat
      })
      frozen = Mesh.MergeMeshes(pieces, false, true)!
      frozen.parent = mark
    }
    frozen?.setEnabled(settled)
    for (const mesh of pieces) mesh.setEnabled(!settled)
  }
  return { mesh: mark, advance }
}
export class DamageField {
  cover: Mesh[]
  records: Fragment[] = []
  readonly contacts = new Map<number, Vector3>()
  count = 0
  constructor(
    private scene: Scene,
    private root: TransformNode,
    private map: Arena
  ) {
    this.cover = Array.from({ length: (map.covers?.length ?? 1) * 2 }, (_, j) => {
      const i = j >> 1,
        mesh = barricade(scene, root, map, j % 2, i)
      mesh.position.x += obstacle(map, 0, i).x
      mesh.setEnabled(j % 2 === 0)
      return mesh
    })
  }
  update(
    scars: Scar[],
    t: number,
    actors: { resetWear: () => void; wear: (e: Scar, m: Arena) => Vector3 }[],
    elapsed: number,
    currentDents?: number
  ) {
    let count = scars.length
    while (count && scars[count - 1].t > t + 1e-7) count--
    if (count < this.count) {
      for (const a of actors) a.resetWear()
      this.contacts.clear()
      this.count = 0
    }
    for (let i = this.count; i < count; i++) {
      const e = scars[i]
      const point = e.target ? actors[1 - e.i].wear(e, this.map) : V(e.x, e.y, -0.06)
      if (e.target) this.contacts.set(e.id, point)
      this.records[i] ??= fracture(this.scene, this.root, e, this.map, point)
    }
    this.count = count
    // Explicitly opened training arenas can begin without cover.
    let dents = currentDents ?? 0
    if (currentDents !== undefined)
      for (let j = count; j < scars.length; j++)
        if (scars[j].k === 'prop') dents -= 3 ** (scars[j].cover ?? 0)
    this.records.forEach((entry, i) => {
      if (currentDents === undefined && i < count && scars[i].k === 'prop')
        dents += 3 ** (scars[i].cover ?? 0)
      entry.advance(i < count ? t - scars[i].t + elapsed : -1)
    })
    this.cover.forEach((mesh, i) => mesh.setEnabled(i % 2 === Math.floor(dents / 3 ** (i >> 1)) % 3))
  }
}
