import assert from 'node:assert/strict'
import { NullEngine, Scene, TransformNode, Vector3 as Vec, Ray, AbstractMesh, Mesh } from '@babylonjs/core'
import { heroes, maps } from '../src/catalog'
import { model, flightDepth, spear } from '../src/models'
import { fighter, CHARGE, release, path, G } from '../src/game'
import { optical } from '../src/optical.generated'
assert.equal(optical.length, 54)
for (const row of optical) {
  assert.equal(row.length, 52)
  assert(row.every(Number.isFinite))
  for (let i = 3; i < 48; i += 3) assert(Math.abs(Math.hypot(row[i], row[i + 1], row[i + 2]) - 1) < 0.00002)
}
assert.equal(Math.abs(optical[34][51]), 0)
assert(optical[29][48] < -0.6 && optical[34][48] > 0.2 && optical[34][49] > 0.85)
assert(optical[29][0] > 0.6 && optical[34][0] < 0)
type Tri = { a: Vec; b: Vec; c: Vec; low: Vec; high: Vec }
const bounds = (a: Vec, b: Vec, c: Vec): Tri => ({
  a,
  b,
  c,
  low: Vec.Minimize(Vec.Minimize(a, b), c),
  high: Vec.Maximize(Vec.Maximize(a, b), c),
})
function intersects(a: Tri, b: Tri) {
  function test(t: Tri, x: Vec, y: Vec) {
    const ray = new Ray(x, y.subtract(x))
    const hit = ray.intersectsTriangle(t.a, t.b, t.c)
    return hit != null && hit.distance >= 0 && hit.distance <= 1
  }
  const cut = (u: Tri, v: Tri) => test(u, v.a, v.b) || test(u, v.b, v.c) || test(u, v.c, v.a)
  return cut(a, b) || cut(b, a)
}
const plane = bounds(new Vec(-1, 0, -1), new Vec(1, 0, -1), new Vec(0, 0, 1))
const vertical = (x: number) => bounds(new Vec(x, 1, 0), new Vec(x, -1, 0), new Vec(x + 1, -1, 0))
assert(intersects(plane, vertical(0)) && !intersects(plane, vertical(2)))
// Bin the actual blade, point, wrapping, fins and grip triangles along X.
// Test both sets of edges for non-coplanar penetration, even when a
// character triangle's three corners are all clear.
const bucket = (x: number) => Math.max(0, Math.min(47, Math.floor(-x * 20)))
function index(spear: AbstractMesh) {
  const bins: Tri[][] = Array.from({ length: 48 }, () => [])
  const pos = spear.getVerticesData('position')!,
    indices = spear.getIndices()!
  let y = 0,
    z = 0
  const v = (k: number) => Vec.FromArray(pos, 3 * indices[k])
  for (let i = 0; i < indices.length; i += 3) {
    const t = bounds(v(i), v(i + 1), v(i + 2))
    y = Math.max(y, -t.low.y, t.high.y)
    z = Math.max(z, -t.low.z, t.high.z)
    for (let j = bucket(t.high.x); j <= bucket(t.low.x); j++) bins[j].push(t)
  }
  return { bins, y, z }
}
const engine = new NullEngine()
let poses = 0,
  triangles = 0,
  pairs = 0,
  checks = 0
const collisions = new Map<string, { n: number; example: (number | string)[] }>()
for (let id = 0; id < heroes.length; id++) {
  const scene = new Scene(engine)
  const h = heroes[id]
  const map = maps[id % 5]
  const rig = model(scene, new TransformNode('stage', scene), h, id % 2)
  const meshes = rig.root.getChildMeshes()
  const shaft = meshes.find((m) => m.name === 'carried')!
  const hold = meshes.filter((m) => m.name === 'hand')[0]
  const carried = index(shaft)
  const projectile = spear(scene, new TransformNode('flight', scene), id % 2, h)
  const thrown = index(projectile)
  const local = new Float64Array(3 * Math.max(...meshes.map((m) => m.getTotalVertices())))
  const pt = new Vec()
  for (const d of [-1, 1])
    for (const angle of [-32, -15, 0, 11, 21, 33, 46, 55, 65, 74])
      for (const [charge, wind, elapsed = 0, fall = 0] of [
        ...[12, 58].flatMap((q) => [0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12].map((t) => [q, 0, t, 0])),
        ...[0.01, 0.05, 0.12, 0.25, 0.41, 0.63, 0.82, 1].map((t) => [34, 0, 0, t]),
        [0, 0],
        [12, 0],
        [24, 0],
        [36, 0],
        [CHARGE, 0],
        [CHARGE, 4.5],
        [CHARGE, 3.25],
        [CHARGE, 2.625],
        [CHARGE, 2.125],
        [CHARGE, 1.575],
        [CHARGE, 0.875],
        [CHARGE, 0.25],
        [CHARGE, 0.001],
      ]) {
        const player = { ...fighter(map, h.id, d), angle, charge, wind }
        const b = release(player, 1, id % 2, 0)
        if (elapsed) {
          const sec = elapsed / 60,
            [x0, y0] = path(b, sec)
          projectile.position.set(x0, y0, flightDepth(elapsed, b, -0.04))
          projectile.rotation.z = Math.atan2(b.vy - G * sec, b.vx)
          player.charge = 0
          player.cd = 39 - elapsed
        }
        if (fall) Object.assign(player, { hp: 0, wound: 'arm', hit: 16 * (1 - fall) })
        rig.update(player, 53 - wind + elapsed, fall, 0, map)
        if (elapsed && Math.abs(b.x + (b.vx * elapsed) / 60 - player.x) < 3.4) rig.shaftClearance(projectile)
        const { bins, y, z } = elapsed ? thrown : fall ? index(shaft) : carried
        poses++
        const inverse = (elapsed ? projectile : shaft).computeWorldMatrix(true).clone().invert()
        for (const mesh of meshes) {
          if (mesh === shaft || mesh === hold || !mesh.isEnabled()) continue
          if (mesh instanceof Mesh && mesh.isVertexBufferUpdatable('position')) mesh.refreshBoundingInfo()
          const world = mesh.computeWorldMatrix(true)
          let lx = Infinity,
            ly = Infinity,
            lz = Infinity,
            hx = -Infinity,
            hy = -Infinity,
            hz = -Infinity
          for (const p of mesh.getBoundingInfo().boundingBox.vectorsWorld) {
            Vec.TransformCoordinatesToRef(p, inverse, pt)
            lx = Math.min(lx, pt.x)
            ly = Math.min(ly, pt.y)
            lz = Math.min(lz, pt.z)
            hx = Math.max(hx, pt.x)
            hy = Math.max(hy, pt.y)
            hz = Math.max(hz, pt.z)
          }
          if (lx > 0 || hx < -2.23 || ly > y || hy < -y || lz > z || hz < -z) continue
          const mat = world.multiply(inverse)
          const pos = mesh.getVerticesData('position')!,
            ind = mesh.getIndices()!
          for (let n = 0; n < pos.length; n += 3) {
            Vec.TransformCoordinatesFromFloatsToRef(pos[n], pos[n + 1], pos[n + 2], mat, pt)
            local[n] = pt.x
            local[n + 1] = pt.y
            local[n + 2] = pt.z
          }
          triangles += ind.length / 3
          outer: for (let j = 0; j < ind.length; j += 3) {
            const a = ind[j] * 3,
              b = ind[j + 1] * 3,
              c = ind[j + 2] * 3
            if (
              Math.min(local[a + 2], local[b + 2], local[c + 2]) > z ||
              Math.max(local[a + 2], local[b + 2], local[c + 2]) < -z ||
              Math.min(local[a + 1], local[b + 1], local[c + 1]) > y ||
              Math.max(local[a + 1], local[b + 1], local[c + 1]) < -y
            )
              continue
            const tri = bounds(Vec.FromArray(local, a), Vec.FromArray(local, b), Vec.FromArray(local, c))
            const { low, high } = tri
            for (let k = bucket(high.x); k <= bucket(low.x); k++)
              for (const blade of bins[k]) {
                checks++
                if (
                  high.x < blade.low.x ||
                  low.x > blade.high.x ||
                  high.y < blade.low.y ||
                  low.y > blade.high.y ||
                  high.z < blade.low.z ||
                  low.z > blade.high.z
                )
                  continue
                pairs++
                if (intersects(tri, blade)) {
                  const key = (elapsed ? 'throw/' : fall ? 'fall/' : 'hold/') + h.id + '/' + mesh.name
                  const record = collisions.get(key) ?? {
                    n: 0,
                    example: [
                      d,
                      angle,
                      charge,
                      wind,
                      elapsed,
                      fall,
                      meshes.indexOf(mesh),
                      ...low
                        .asArray()
                        .concat(high.asArray())
                        .map((x) => +x.toFixed(3)),
                    ],
                  }
                  record.n++
                  collisions.set(key, record)
                  break outer
                }
              }
          }
        }
      }
  scene.dispose()
}
engine.dispose()
console.log(JSON.stringify({ poses, triangles, checks, pairs, collisions: Object.fromEntries(collisions) }))
assert.equal(collisions.size, 0)
