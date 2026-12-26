import { crosses, checks } from './triangles'
import { weapons, arms, secondary, moves } from '../src/arsenal'
import { NullEngine, Scene, TransformNode, AbstractMesh } from '@babylonjs/core'
import { model } from '../src/models'
import { heroes, maps, ground } from '../src/catalog'
import { fighter } from '../src/game'
import assert from 'node:assert/strict'
const engine = new NullEngine()
let poses = 0,
  probes = 0
const bad: Record<string, number> = {},
  total: Record<string, number> = {}
const cases: Record<string, string[]> = {}
for (const [i, h] of heroes.entries()) {
  const scene = new Scene(engine),
    actor = model(scene, new TransformNode('stage', scene), h, i % 2),
    m = maps[i % maps.length]
  const all = actor.root.getChildMeshes()
  const hands = all.filter((m) => m.name === 'hand')
  const pick = (n: string) => all.find((m) => m.name === n)!
  const strings = all.filter((m) => m.name === 'bowstring')
  for (const d of [-1, 1])
    for (const k of weapons) {
      const p = fighter(m, h.id, d, [k, 'knife'])
      p.x = -d * 0.61
      p.y = ground(m, p.x)
      const gear = pick(k === 'spear' ? 'carried' : k)
      const options = [
        [0, 0, 0, 0],
        [11, 0.5, 0, 0],
        [55, 1, 0, 0],
        [0, 0, 1, 0],
        [13, 0, 2, 0],
      ]
      if (k === 'bow')
        options.push([11, 1, 0, 0], [-24, 1, 0, 0], [32, 0.4, 0, 0], [11, 1, 0, 3], [11, 1, 0, 1])
      for (const [angle, draw, action, wind] of options) {
        p.angle = angle
        p.charge = arms[k].charge * draw
        p.wind = wind
        p.action = action
        p.strike = secondary[k]
        p.age = action === 1 ? moves[p.strike].wind : 7
        actor.update(p, 141, 0, 0, m)
        actor.drape(141, m)
        poses++
        function check(name: string, a: AbstractMesh, b: AbstractMesh) {
          assert(a.isEnabled() && b.isEnabled())
          total[name] = (total[name] || 0) + 1
          probes++
          if (crosses(a, b)) {
            bad[name] = (bad[name] || 0) + 1
            const code = [angle, draw, action, wind].join('/')
            const list = (cases[name] ??= [])
            if (!list.includes(code)) list.push(code)
          }
        }
        const n = k === 'bow' ? 1 : 0
        check(k, gear, hands[n])
        check(k + '-other', gear, hands[1 - n])
        if (k === 'bow' && !action) {
          check('arrow-fore', pick('arrow'), hands[1])
          check('arrow-back', pick('arrow'), hands[0])
          check('arrow-riser', pick('arrow'), gear)
          for (const str of strings) check('string', str, hands[0])
        }
      }
    }
  scene.dispose()
}
engine.dispose()
console.log(JSON.stringify({ poses, probes, checks, total, bad, cases }))
assert.equal(Object.keys(bad).length, 0)
