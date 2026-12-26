import { clash } from '../src/clash'
import assert from 'node:assert/strict'
import { NullEngine, Scene, TransformNode, MeshBuilder, Vector3 as Vec } from '@babylonjs/core'
import { maps, heroes, ground } from '../src/catalog'
import { model, V } from '../src/models'
import { fighter } from '../src/game'
import { weapons, moves, secondary } from '../src/arsenal'

import { crosses, checks, resetChecks } from './triangles'
const engine = new NullEngine()
// Positive and negative controls exercise the triangle test itself.
{
  const scene = new Scene(engine)
  const a = MeshBuilder.CreateBox('blade', { size: 1 }, scene)
  const b = MeshBuilder.CreateBox('hilt', { size: 0.8 }, scene)
  b.position.set(0.58, 0.13, 0.21)
  b.rotation.z = 0.51
  assert(crosses(a, b))
  b.position.x = 2
  assert(!crosses(a, b))
  scene.dispose()
  resetChecks()
}
let samples = 0,
  bad = 0,
  grips = 0,
  maxSlip = 0
const faults: Record<string, number> = {}
const cases: string[] = []
for (let pair = 0; pair < 5; pair++) {
  const m = maps[pair],
    scene = new Scene(engine),
    world = new TransformNode('arena', scene)
  const rigs = [0, 1].map((i) => model(scene, world, heroes[pair * 2 + i], i))
  const meshes = rigs.map((r) => r.root.getChildMeshes())
  for (const d of [-1, 1])
    for (const a of weapons)
      for (const b of weapons)
        for (const distance of [0.88, 1.37, 1.84, 2.12]) {
          const p = [a, b].map((weapon, i) => {
            const x = fighter(m, heroes[pair * 2 + i].id, i ? -d : d, [weapon, 'knife'])
            x.x = (-x.d * distance) / 2
            x.y = ground(m, x.x)
            x.strike = secondary[weapon]
            return x
          })
          const gear = p.map((q, i) =>
            meshes[i].find((v) => v.name === (q.weapon === 'spear' ? 'carried' : q.weapon))!
          )
          // Only sword poses change on the second stroke. Exercise all
          // slashes and overhead cuts against every other weapon.
          for (const variant of a === 'saber' || b === 'saber' ? [0, 1, 2, 3, 4, 5, 6] : [0])
            for (const [time, mode] of [
              [0, 0],
              [0.1, 1],
              [0.32, 1],
              [0.62, 1],
              [0.88, 2],
              [0.51, 3],
              [0.73, 3],
            ]) {
              for (const i of [0, 1]) {
                const q = p[i]
                q.strokes = [1, 2, 1, 2, 3, 3, 4][variant]
                q.strike =
                  [2, 3, 5].includes(variant) && q.weapon === 'saber' ? 'cleave' : secondary[q.weapon]
                q.windup = q.strike === 'cleave' ? 0.93 : 0
                q.action = mode && (mode === 1 || i === 0) ? i + 1 : 0
                q.age = moves[q.strike].wind + time * moves[q.strike].active
                q.guard = mode === 3 && i === 1 && b === 'saber'
                q.blockPose = q.guard ? 1 : 0
                q.braceTicks = q.guard && variant >= 4 ? 10 : 0
                q.guardTime = q.guard ? (variant % 2 ? 35 : 10) : 0
                q.charge = q.weapon === 'bow' && !q.action ? 44 : 0
                rigs[i].update(q, 32, 0, 0, m, 0, p[1 - i])
              }
              const hull = rigs.map((r, i) => r.collisionHull(p[i].guard))
              for (const i of [0, 1]) {
                const target = hull[1 - i].find((h) => h.kind === (p[1 - i].guard ? 'guard' : 'body'))!
                const meet =
                  p[i].action && time > 0.2
                    ? { point: target.center, weight: time < 0.8 ? 1 : 0.46, part: target.kind }
                    : undefined
                rigs[i].constrain(p[i], hull[1 - i], meet)
              }
              const correction = clash(
                rigs.map((rig, i) => rig.binding(p[i])),
                hull
              )
              for (const i of [0, 1]) {
                const id = p[i].weapon
                const at =
                  id === 'knife'
                    ? V(-0.32, 0, 0.018)
                    : id === 'saber'
                      ? V(-1.02, -0.11, 0.018)
                      : id === 'spear'
                        ? V(-0.92)
                        : V()
                const hand = meshes[i].filter((m) => m.name === 'hand')[id === 'bow' ? 1 : 0]
                  .parent as TransformNode
                const dist = Vec.Distance(
                  Vec.TransformCoordinates(at, gear[i].computeWorldMatrix(true)),
                  Vec.TransformCoordinates(V(), hand.computeWorldMatrix(true))
                )
                maxSlip = Math.max(dist, maxSlip)
                grips++
              }
              if (crosses(gear[0], gear[1])) {
                const label = a + '-' + b
                faults[label] = (faults[label] || 0) + 1
                if (cases.length < 6)
                  cases.push(
                    [pair, d, a, b, distance, time, mode, variant, correction?.gap.toFixed(3)].join('/')
                  )
                bad++
              }
              samples++
            }
        }
  scene.dispose()
}
engine.dispose()
console.log(JSON.stringify({ samples, checks, grips, maxSlip, bad, faults, cases }))
assert(maxSlip < 0.001)
assert.equal(bad, 0)
