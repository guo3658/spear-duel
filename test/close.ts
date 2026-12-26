import { NullEngine, Ray, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import assert from 'node:assert/strict'
import { ground, maps, heroes } from '../src/catalog'
import { moves, secondary, weapons, Move } from '../src/arsenal'
import { fighter, pose } from '../src/game'
import { model, V } from '../src/models'
import { takes } from '../src/combat.generated'
import { combatPose } from '../src/combat'
let sampleCount = 0
for (const clip of Object.values(takes))
  for (const row of clip) {
    assert.equal(row.length, 48)
    for (let i = 3; i < 48; i += 3) assert(Math.abs(Math.hypot(...row.slice(i, i + 3)) - 1) < 0.0001)
    sampleCount++
  }
const engine = new NullEngine()
let gripError = 0,
  worstDrop = 0,
  edges = 0,
  minimum = Infinity,
  probes = 0,
  landings = 0,
  contact = 0
let detail = '',
  rays = 0,
  hits = 0
const collisions = new Map<string, number>()
let stretched = 0,
  shortest = 1,
  longest = '',
  smallest = ''
const bad = new Map<string, number>()
for (let pair = 0; pair < 5; pair++) {
  const scene = new Scene(engine),
    world = new TransformNode('stage', scene),
    map = maps[pair]
  const actors = [0, 1].map((j) => model(scene, world, heroes[pair * 2 + j], j))
  const meshes = actors.map((a) => a.root.getChildMeshes())
  for (const rig of meshes) {
    const face = rig.find((m) => m.name === 'skin')!
    assert(face.getVerticesData('position')!.every(Number.isFinite))
  }
  for (const i of [0, 1]) {
    const actor = actors[i],
      other = actors[1 - i],
      id = heroes[pair * 2 + i].id
    const hands = meshes[i].filter((m) => m.name === 'hand').map((m) => m.parent as TransformNode)
    for (const sign of [-1, 1]) {
      const o = fighter(map, heroes[2 * pair + 1 - i].id, -sign, ['saber', 'bow'])
      for (const distance of [0.88, 1.22, 1.65]) {
        o.x = sign * 0.5 * distance
        o.y = ground(map, o.x)
        o.guard = distance === 1.22
        o.blockPose = Number(o.guard)
        o.guardTime = o.guard ? 20 : 0
        const p = fighter(map, id, sign, ['saber', 'knife'])
        p.x = -o.x
        p.y = ground(map, p.x)
        other.update(o, 10, 0, 0, map, 0, p)
        const hull = other.collisionHull(o.guard)
        const head = hull.find((x) => x.kind === 'head')!
        for (const weapon of weapons) {
          p.weapon = weapon
          const actions: Move[] = weapon === 'saber' ? ['slash', 'cleave'] : [secondary[weapon]]
          const slot = meshes[i].find((m) => m.name === (weapon === 'spear' ? 'carried' : weapon))!
          const offset =
            weapon === 'saber'
              ? V(-1.02, -0.11, 0.018)
              : weapon === 'knife'
                ? V(-0.32, 0, 0.018)
                : weapon === 'spear'
                  ? V(-0.92, 0, 0)
                  : V()
          for (const strike of actions) {
            const rule = moves[strike]
            p.strike = strike
            p.action = 1
            p.windup = strike === 'cleave' ? 1 : 0
            for (const phase of [
              0,
              rule.wind * 0.5,
              rule.wind,
              rule.wind + 0.5,
              rule.wind + 3,
              rule.wind + rule.active,
              rule.end - 2,
            ]) {
              p.age = phase
              actor.update(p, phase, 0, 0, map, 0, o)
              const { lengths } = actor.measurements()
              const top = Math.max(...lengths)
              if (top > stretched) {
                stretched = top
                longest = [id, weapon, strike, phase, distance].join('/')
              }
              if (Math.min(...lengths) < shortest) {
                smallest = [id, weapon, strike, phase, distance, lengths.indexOf(Math.min(...lengths))].join(
                  '/'
                )
                shortest = Math.min(...lengths)
              }
              const hit = phase === rule.wind + 0.5
              actor.constrain(p, hull, hit ? { point: head.center, part: 'head', weight: 1 } : undefined)
              const matrix = slot.computeWorldMatrix(true)
              const grip = Vector3.TransformCoordinates(offset, matrix)
              const hand = hands[weapon === 'bow' ? 1 : 0]
              hand.computeWorldMatrix(true)
              gripError = Math.max(gripError, Vector3.Distance(grip, hand.getAbsolutePosition()))
              if (weapon !== 'bow') {
                // Cast the real hilt-to-tip centre line at the opponent's
                // rendered triangles, independently of the analytic hulls.
                const line = Vector3.TransformCoordinates(V(), matrix).subtract(grip)
                const ray = new Ray(grip, line.clone().normalize(), line.length())
                for (const mesh of meshes[1 - i]) {
                  if (!['skin', 'tailoring', 'neck', 'collar'].includes(mesh.name)) continue
                  mesh.computeWorldMatrix(true)
                  const pick = ray.intersectsMesh(mesh, false)
                  if (pick.hit && pick.distance < line.length()) {
                    hits++
                    const label = [weapon, mesh.name, distance, phase].join('/')
                    collisions.set(label, 1 + (collisions.get(label) ?? 0))
                  }
                  rays++
                }
              }
              const pos = slot.getVerticesData('position')!
              for (const ball of hull) {
                if (!['head', 'body'].includes(ball.kind)) continue
                const origin = Vector3.TransformCoordinates(ball.center, matrix.clone().invert())
                let low = Infinity
                for (let j = 0; j < pos.length; j += 3) {
                  low = Math.min(
                    low,
                    (pos[j] - origin.x) ** 2 + (pos[j + 1] - origin.y) ** 2 + (pos[j + 2] - origin.z) ** 2
                  )
                  probes++
                }
                const gap = Math.sqrt(low) - ball.radius
                if (gap < 0) bad.set(weapon, 1 + (bad.get(weapon) ?? 0))
                if (gap < minimum) {
                  minimum = gap
                  detail = [id, weapon, distance, phase, ball.kind].join('/')
                }
                if (hit && weapon === 'saber' && ball.kind === 'head' && gap < 0.12) contact++
              }
              edges++
            }
          }
        }
      }
      const p = fighter(map, id, sign)
      for (const direction of [sign, -sign]) {
        p.rollDir = direction
        for (const t of [32, 30, 25, 20, 16, 13, 9, 7, 5, 3, 1]) {
          p.roll = t
          p.x = direction * (16 - t) * 0.093
          p.y = ground(map, p.x)
          const a = pose(p, map)
          assert(a.spin >= 0 && a.spin <= Math.PI * 2)
          assert.equal(combatPose(p)?.spin, a.spin)
          actor.update(p, 50 - t, 0, 0, map, 0, o)
          if (t > 9) continue
          for (const mesh of meshes[i].filter((m) => m.name === 'boot')) {
            const M = mesh.computeWorldMatrix(true),
              data = mesh.getVerticesData('position')!
            let low = Infinity
            for (let j = 0; j < data.length; j += 3) {
              const v = Vector3.TransformCoordinates(Vector3.FromArray(data, j), M)
              low = Math.min(low, v.y - ground(map, v.x))
            }
            worstDrop = Math.max(worstDrop, Math.abs(low))
            landings++
          }
        }
      }
    }
  }
  scene.dispose()
}
engine.dispose()
console.log({
  sampleCount,
  edges,
  probes,
  bad,
  rays,
  hits,
  collisions,
  minimum,
  detail,
  stretched,
  shortest,
  longest,
  smallest,
  gripError,
  worstDrop,
  landings,
  contact,
})
assert(stretched < 0.375 && shortest > 0.27)
assert(rays > 0 && hits === 0)
assert(gripError < 0.001)
assert(minimum >= 0)
assert(contact > 0)
assert(worstDrop < 0.013)
