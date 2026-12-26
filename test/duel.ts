import { NullEngine, Scene, TransformNode } from '@babylonjs/core'
import { fighter } from '../src/game'
import { clash } from '../src/clash'
import { weapons, moves, secondary } from '../src/arsenal'
import { heroes, maps, ground } from '../src/catalog'
import { model } from '../src/models'
import { checks, crosses } from './triangles'
import assert from 'node:assert/strict'
const engine = new NullEngine()
let poses = 0,
  compared = 0
const faults: Record<string, number> = {},
  examples: Record<string, string> = {}
for (let j = 0; j < 5; j++) {
  const map = maps[j],
    scene = new Scene(engine),
    stage = new TransformNode('floor', scene)
  const rigs = [0, 1].map((i) => model(scene, stage, heroes[j * 2 + i], i))
  for (const d of [-1, 1])
    for (const dist of [0.88, 1.32, 1.87])
      for (const w of weapons)
        for (const sample of [0, 1, 2]) {
          const p = rigs.map((r, i) => {
            const kind = i ? 'saber' : w,
              a = fighter(map, heroes[j * 2 + i].id, i ? -d : d, [kind, 'bow'])
            a.x = (-a.d * dist) / 2
            a.y = ground(map, a.x)
            a.action = i && sample === 2 ? 0 : i + 1
            a.strokes = sample + 1
            a.strike = kind === 'saber' && sample === 2 ? 'cleave' : secondary[kind]
            a.age = moves[a.strike].wind + moves[a.strike].active * [0.08, 0.52, 0.86][sample]
            a.guard = !a.action
            a.blockPose = +a.guard
            return a
          })
          rigs.forEach((r, i) => r.update(p[i], 38, 0, 0, map, 0, p[1 - i]))
          const hull = rigs.map((r, i) => r.collisionHull(p[i].guard))
          rigs.forEach((r, i) => {
            const part = p[1 - i].guard ? 'guard' : sample ? 'body' : 'head'
            const target = hull[1 - i].find((b) => b.kind === part)!
            r.constrain(
              p[i],
              hull[1 - i],
              p[i].action ? { point: target.center, part, weight: sample === 2 ? 0.75 : 1 } : undefined
            )
          })
          const handles = rigs.map((r, i) => r.binding(p[i])!)
          clash(handles, hull)
          rigs.forEach((a, i) => a.drape(38, map, handles[1 - i].mesh))
          for (let i = 0; i < 2; i++) {
            const atk = handles[i]
            const k = p[i].weapon
            for (const mesh of [...rigs[1 - i].sockets.bodyMeshes, ...atk.hand.getChildMeshes()]) {
              if (!mesh.isEnabled() || !mesh.getTotalVertices()) continue
              compared++
              let at = ''
              if (
                crosses(
                  atk.mesh,
                  mesh,
                  (pt) =>
                    (at = pt
                      .asArray()
                      .map((v) => v.toFixed(2))
                      .join(','))
                )
              ) {
                const label = k + '-' + (mesh.parent === atk.hand ? 'own-' : '') + mesh.name
                faults[label] = (faults[label] || 0) + 1
                examples[label] ??= [j, d, dist, w, sample, i, at].join('/')
              }
            }
          }
          poses++
        }
  scene.dispose()
}
engine.dispose()
console.log(JSON.stringify({ poses, compared, checks, faults, examples }))
assert.equal(Object.keys(faults).length, 0)
