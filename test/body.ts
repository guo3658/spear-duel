import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import assert from 'node:assert/strict'
import { create, tick, snapshot, fighter, idle } from '../src/game'
import { combatPose } from '../src/combat'
import { fallingPose } from '../src/retarget'
import { interpolate } from '../src/replay'
import { model } from '../src/models'
import { heroes, maps, ground } from '../src/catalog'
import { moves } from '../src/arsenal'
const match = create(
  'track',
  ['qinghe', 'duo'],
  [
    ['saber', 'bow'],
    ['saber', 'knife'],
  ]
)
match.phase = 'fight'
const p = match.p[0]
const first = snapshot(match),
  second = snapshot(match)
second.p[1].hit = 16
assert.equal(interpolate(first, second, 0.99).p[1].hit, 0)
assert.equal(interpolate(first, second, 1).p[1].hit, 16)
for (const duration of [3, 27]) {
  const takes: number[][] = []
  for (let repeat = 0; repeat < 2; repeat++) {
    for (let t = 0; t <= duration; t++) tick(match, [{ ...idle(), down: t < duration }, idle()])
    assert.equal(p.strike, duration === 3 ? 'slash' : 'cleave')
    assert.equal(snapshot(match).p[0].strokes, (duration === 3 ? 1 : 3) + repeat)
    for (let j = 0; j <= Math.ceil(moves[p.strike].end * p.tempo) + 4; j++) {
      if (p.action && p.age >= moves[p.strike].wind && p.age - 1 / p.tempo < moves[p.strike].wind)
        takes.push(combatPose({ ...p, age: moves[p.strike].wind })!.frame)
      tick(match, [idle(), idle()])
    }
  }
  assert.equal(takes.length, 2)
  assert(takes[0].some((v, i) => i > 3 && Math.abs(v - takes[1][i]) > 0.1))
}
assert.equal(fallingPose(0, 'leg').shift, 0)
assert(Math.abs(fallingPose(0.55, 'leg').shift - fallingPose(0.55, 'body').shift) > 0.01)
const engine = new NullEngine()
let poses = 0,
  vertices = 0,
  low = Infinity,
  worst = '',
  high = -Infinity,
  above = '',
  drift = 0
const v = new Vector3()
for (const h of heroes) {
  const map = maps[h.style % 5],
    scene = new Scene(engine)
  const actor = model(scene, new TransformNode('floor', scene), h, 0)
  const meshes = actor.root.getChildMeshes()
  for (const d of [-1, 1]) {
    const f = fighter(map, h.id, d, ['saber', 'bow'])
    f.x = 2.05 * d
    f.y = ground(map, f.x)
    f.hp = 0
    for (const wound of ['leg', 'body'] as const) {
      f.wound = wound
      let last: number[] = []
      for (const fall of [0.22, 0.05, 0.4, 0.57, 0.68, 0.81, 0.93, 1, 0.22]) {
        f.hit = 16 * (1 - fall)
        actor.update(f, 74 + fall * 52, fall, 0, map)
        actor.drape(74 + fall * 52, map)
        let min = Infinity,
          hand: number[] = []
        for (const mesh of meshes) {
          if (!mesh.isEnabled()) continue
          const pos = mesh.getVerticesData('position')!
          if (!pos) continue
          if (mesh.name === 'hand') hand = hand.concat(Array.from(pos))
          const matrix = mesh.computeWorldMatrix(true)
          for (let j = 0; j < pos.length; j += 3) {
            Vector3.TransformCoordinatesFromFloatsToRef(pos[j], pos[j + 1], pos[j + 2], matrix, v)
            const delta = v.y - ground(map, v.x)
            assert(Number.isFinite(delta))
            if (delta < low) {
              low = delta
              worst = [h.id, d, mesh.name, wound, fall].join('/')
            }
            if (mesh.name !== 'saber') min = Math.min(min, delta)
            vertices++
          }
        }
        if (min > high) {
          high = min
          above = [h.id, d, wound, fall].join('/')
        }
        if (fall === 0.22) {
          assert(hand.length > 1000)
          if (last.length)
            for (let j = 0; j < last.length; j++) drift = Math.max(drift, Math.abs(last[j] - hand[j]))
          last = hand
        }
        poses++
      }
    }
  }
  scene.dispose()
}
engine.dispose()
console.log({ strokes: p.strokes, poses, vertices, low, worst, high, above, drift })
assert(low > -0.001)
assert(high < 0.04)
assert(drift < 1e-5)
