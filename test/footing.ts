import { halfWidth } from '../src/arsenal'
import assert from 'node:assert/strict'
import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { heroes, maps, ground } from '../src/catalog'
import { fighter, CHARGE, create, idle, tick, predict } from '../src/game'
import { model } from '../src/models'

// Measure the actual shoe meshes in the world, independently of the ankle
// targets. Measure both boots even when only one foot needs to bear weight.
const engine = new NullEngine(),
  point = new Vector3()
let samples = 0,
  floating = 0,
  buried = 0,
  worst = -Infinity,
  minimum = Infinity,
  stationary = 0,
  boundary = 0
for (const [i, h] of heroes.entries()) {
  const scene = new Scene(engine)
  const actor = model(scene, new TransformNode('stage', scene), h, i % 2)
  const shoes = actor.root.getChildMeshes().filter((m) => m.name === 'boot')
  assert.equal(shoes.length, 2)
  for (const m of maps)
    for (const d of [-1, 1]) {
      const p = fighter(m, h.id, d)
      const measure = () => {
        actor.update(p, 120, 0, 0, m)
        return shoes.map((mesh) => {
          const pos = mesh.getVerticesData('position')!,
            world = mesh.computeWorldMatrix(true)
          let gap = Infinity
          for (let k = 0; k < pos.length; k += 3) {
            Vector3.TransformCoordinatesFromFloatsToRef(pos[k], pos[k + 1], pos[k + 2], world, point)
            gap = Math.min(gap, point.y - ground(m, point.x))
          }
          return gap
        })
      }
      const locations = [
        1.18,
        1.54,
        3.17,
        5.45,
        7.1,
        halfWidth(m),
        0.45,
        0.62,
        ...m.terrain.map(([x]) => -d * x).filter((x) => x > 1.18 && x < 7),
      ]
      for (const distance of locations) {
        p.x = -d * distance
        p.y = ground(m, p.x)
        for (const [charge, wind, cd, run = 0, stride = 0, hit = 0] of [
          [0, 0, 0],
          [10, 0, 0],
          [28, 0, 0],
          [CHARGE, 0, 0],
          [CHARGE, 4, 0],
          [CHARGE, 1, 0],
          [0, 0, 39],
          [0, 0, 29],
          [0, 0, 18],
          [0, 0, 5],
          [0, 0, 0, 1, 0.13],
          [CHARGE, 0, 0, 1, 0.97],
          [CHARGE, 0, 0, 1, 3.7],
          [0, 0, 19, 1, 2.42],
          [27, 0, 0, 0, 0, 12],
          [CHARGE, 0, 0, 1, 3.85, 11],
        ]) {
          Object.assign(p, {
            charge,
            wind,
            cd,
            run,
            stride,
            hit,
            wound: hit ? 'leg' : undefined,
            struck: d > 0 ? 18 : 7,
          })
          const gaps = measure(),
            low = Math.min(...gaps)
          if (i === 0 && distance === 1.18 && m === maps[0] && charge === CHARGE && !run && !wind && !hit)
            console.log(
              'bridge, closest stance, full charge',
              d,
              gaps.map((n) => n.toFixed(5))
            )
          const both = !run && !hit
          const support = both ? Math.max(...gaps) : low
          if (both) stationary++
          if (distance === 1.18) boundary++
          if (support > 0.012) floating++
          if (low < -0.001) buried++
          minimum = Math.min(minimum, low)
          worst = Math.max(worst, support)
          samples++
        }
      }
      Object.assign(p, fighter(m, h.id, d))
      Object.assign(p, { y: ground(m, p.x) + 1.25, air: true, charge: CHARGE })
      assert(Math.min(...measure()) > 0.75, 'intentional jump')
    }
  scene.dispose()
}
engine.dispose()
console.log(JSON.stringify({ samples, stationary, boundary, floating, buried, minimum, worst }))
assert.equal(floating, 0, 'missing support')
assert.equal(buried, 0, 'shoe under terrain')

for (const map of maps) {
  for (const dir of [-1, 1]) {
    const match = create(map.id, ['qinghe', 'chuan'])
    const commands = [
      { ...idle(), move: dir },
      { ...idle(), move: -dir },
    ]
    while (match.phase === 'count') tick(match, [idle(), idle()])
    for (let i = 0; i < 198; i++) tick(match, commands)
    const initial = match.p.map((p) => p.stride)
    const t = match.t
    for (let i = 0; i < 42; i++) tick(match, commands)
    for (let i = 0; i < 2; i++) {
      const predicted = predict(match, i, commands[i], 50).p[i]
      for (const p of [match.p[i], predicted]) {
        assert.equal(p.stride, initial[i])
        assert(p.run < 0.001 && !p.air)
        assert.equal(p.y, ground(map, p.x))
      }
    }
    assert(!match.events.some((e) => e.t > t && e.k === 'step'))
  }
}
console.log('5 maps, both movement limits: no extra steps in simulation or prediction')
