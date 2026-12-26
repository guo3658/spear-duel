import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import assert from 'node:assert/strict'
import { heroes, maps } from '../src/catalog'
import { model } from '../src/models'
import { fighter } from '../src/game'

import { attempts, fullThrow } from '../src/throwing4.generated'
import { reaction, contact } from '../src/replay'
const engine = new NullEngine()
assert.equal(fullThrow.length, 54)
assert.equal(attempts, 21)
assert(fullThrow.every((x) => x.length === 32 && x.every(Number.isFinite)))
type Stage = 'charge' | 'wind' | 'follow' | 'roll' | 'fall'
type Pose = (string | number)[]
interface Report {
  min: number
  max: number
  n: number
  jump: number
  worst?: Pose
  longest?: Pose
  pop?: Pose
}
const out: Partial<Record<Stage, Report>> = {}
for (const h of heroes) {
  const scene = new Scene(engine),
    parent = new TransformNode('arena', scene)
  const a = model(scene, parent, h, 0)
  const head = a.root.getChildMeshes().find((m) => m.name === 'skin')!
  const p = fighter(maps[0], h.id, 1)
  let initial: number[] = []
  for (const d of [1, -1]) {
    Object.assign(p, fighter(maps[0], h.id, d))
    a.update(p, 1)
    const xyz = head.getVerticesData('position')!
    if (d === 1) initial = Array.from(xyz)
    else assert(initial.every((x, k) => x === xyz[k]))
    assert(head.computeWorldMatrix(true).determinant() > 0, 'mirrored face ' + h.id)
    let prev: Vector3[] = []
    function check(key: Stage, t: number, fall = 0) {
      a.update(p, t, fall, 0, maps[0])
      const { lengths, elbows } = a.measurements()
      const z: Report = (out[key] ??= { min: 99, max: 0, n: 0, jump: 0 })
      z.n++
      const pos = [h.id, d, t, p.angle, p.cd, p.wind, p.roll, fall].map((v) =>
        typeof v === 'number' ? +v.toFixed(4) : v
      )
      const min = Math.min(...lengths),
        max = Math.max(...lengths)
      if (min < z.min) {
        z.min = min
        z.worst = pos
      }
      if (max > z.max) {
        z.max = max
        z.longest = pos
      }
      if (prev.length) {
        const jump = Math.max(...prev.map((pt, i) => Vector3.Distance(pt, elbows[i])))
        if (jump > z.jump) {
          z.jump = jump
          z.pop = pos
        }
      }
      prev = elbows
    }
    for (const angle of [-32, 11, 74]) {
      Object.assign(p, { angle, wind: 0, cd: 0, charge: 0, roll: 0, hit: 0, air: false })
      prev = []
      for (let i = 0; i <= 48; i++) {
        p.charge = i
        check('charge', i)
      }
      for (let i = 0; i < 40; i++) {
        p.wind = 5 - i / 8
        check('wind', 48 + i / 8)
      }
      p.wind = 0
      p.charge = 0
      for (let i = 0; i <= 156; i++) {
        p.cd = 39 - i / 4
        check('follow', 53 + i / 4)
      }
      prev = []
      for (let i = 0; i <= 128; i++) {
        p.roll = 32 - i / 4
        p.hit = p.roll / 2
        check('roll', 92 + i / 4)
      }
    }
    for (const wound of ['head', 'body', 'leg', 'arm'] as const) {
      prev = []
      Object.assign(p, { wound, angle: 11, charge: 28, cd: 0, wind: 0, roll: 0, hp: 0 })
      for (let i = 0; i <= 48; i++) {
        const u = contact + ((1 - contact) * i) / 48
        p.hit = Math.max(0, 16 * (1 - i / 28))
        check('fall', 100, reaction(u))
      }
    }
  }
  scene.dispose()
}
engine.dispose()
console.log(JSON.stringify(out, null, 0))

const steps: Record<Stage, number> = { charge: 49, wind: 40, follow: 157, roll: 129, fall: 196 }
for (const phase of Object.keys(steps) as Stage[]) {
  const stat = out[phase]!
  assert.equal(stat.n, steps[phase] * heroes.length * 2 * (phase === 'fall' ? 1 : 3))
  assert(stat.min > 0.27 && stat.max < 0.375, phase + ' arm length ' + JSON.stringify(stat))
  assert(
    stat.jump < (phase === 'wind' || phase === 'follow' ? 0.08 : 0.13),
    phase + ' elbow jump ' + JSON.stringify(stat)
  )
}
