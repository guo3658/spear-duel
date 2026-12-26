import assert from 'node:assert/strict'
import { NullEngine, Scene, TransformNode, AbstractMesh, Vector3 } from '@babylonjs/core'
import { heroes, ground, maps } from '../src/catalog'
import { model } from '../src/models'
import { fighter } from '../src/game'
import { crosses } from './triangles'
const engine = new NullEngine()
const failures: Record<string, number> = {},
  first: Record<string, string> = {}
let count = 0,
  steps = 0
const near: Record<string, number> = {},
  far: Record<string, number> = {}
const scene = new Scene(engine),
  h = heroes[0],
  map = maps[0]
const actor = model(scene, new TransformNode('stage', scene), h, 0),
  all = actor.root.getChildMeshes()
const hands = all.filter((m) => m.name === 'hand'),
  bow = all.find((m) => m.name === 'bow')!,
  arrow = all.find((m) => m.name === 'arrow')!,
  strings = all.filter((m) => m.name === 'bowstring')
const p = fighter(map, h.id, 1, ['bow', 'spear'])
p.x = -1
p.y = ground(map, p.x)
function probe(k: string, a: AbstractMesh, b: AbstractMesh) {
  if (!a.isEnabled() || !b.isEnabled()) return
  count++
  if (crosses(a, b)) {
    failures[k] = (failures[k] || 0) + 1
    first[k] ??= [p.angle, p.charge, p.wind, p.cd].join('/')
  }
}
function spacing(
  k: string,
  hand: AbstractMesh,
  axis: AbstractMesh,
  offset: number[],
  length: number,
  rad: number
) {
  const mat = hand.computeWorldMatrix(true).multiply(axis.computeWorldMatrix(true).clone().invert()),
    v = hand.getVerticesData('position')!,
    pt = new Vector3()
  let min = Infinity
  for (let i = 0; i < v.length; i += 3) {
    Vector3.TransformCoordinatesFromFloatsToRef(v[i], v[i + 1], v[i + 2], mat, pt)
    const d =
      k === 'bow'
        ? Math.hypot(pt.x, pt.z)
        : Math.abs(pt.x - offset[0]) < length
          ? Math.hypot(pt.y - offset[1], pt.z - (offset[2] ?? 0))
          : Infinity
    min = Math.min(min, d - rad)
  }
  far[k] = Math.max(far[k] ?? -1, min)
  near[k] = Math.min(near[k] ?? 1, min)
}
for (const k of ['saber', 'knife', 'spear'] as const) {
  const f = fighter(map, h.id, 1, [k, 'bow'])
  f.x = p.x
  f.y = p.y
  actor.update(f, 0, 0, 0, map)
  spacing(
    k,
    hands[0],
    all.find((m) => m.name === (k === 'spear' ? 'carried' : k))!,
    // The new 44 mm wrap sits 18 mm forward of the blade plane.
    k === 'spear' ? [-0.92, 0, 0] : [k === 'saber' ? -1.02 : -0.32, k === 'saber' ? -0.11 : 0, 0.018],
    0.055,
    k === 'spear' ? 0.023 : 0.022
  )
}
for (const a of [-32, 11, 74]) {
  p.angle = a
  const sample = () => {
    actor.update(p, 54, 0, 0, map)
    actor.drape(54, map)
    steps++
    probe('arrow-grip', arrow, hands[1])
    probe('arrow-stringhand', arrow, hands[0])
    probe('arrow-riser', arrow, bow)
    if (p.charge && !p.wind) spacing('bow', hands[1], bow, [0, 0], 0.06, 0.033)
    let gap = Infinity
    for (const line of strings) {
      probe('string', line, hands[0])
      if (p.charge && !p.wind) {
        const tr = hands[0].computeWorldMatrix(true).multiply(line.computeWorldMatrix(true).clone().invert())
        const v = hands[0].getVerticesData('position')!,
          pt = new Vector3()
        for (let i = 0; i < v.length; i += 3) {
          Vector3.TransformCoordinatesFromFloatsToRef(v[i], v[i + 1], v[i + 2], tr, pt)
          gap = Math.min(gap, Math.hypot(Math.max(-0.5 - pt.x, 0) * line.scaling.x, pt.y, pt.z) - 0.003)
        }
      }
    }
    if (Number.isFinite(gap)) {
      far.string = Math.max(far.string ?? -1, gap)
      near.string = Math.min(near.string ?? 1, gap)
    }
  }
  p.cd = 0
  for (let q = 0; q <= 44; q += 2) {
    p.charge = q
    sample()
  }
  for (const draw of [1, 20, 44]) {
    p.charge = draw
    p.cd = 0
    for (let n = 5; n > 0; n -= 0.5) {
      p.wind = n
      sample()
    }
    p.wind = 0
    p.charge = 0
    p.lastDraw = draw
    for (const cd of [32, 29, 26, 21, 17, 12, 6, 5, 3, 1]) {
      p.cd = cd
      sample()
    }
  }
}
console.log(JSON.stringify({ steps, count, near, far, failures, first }))
assert.deepEqual(failures, {})
for (const k of ['spear', 'saber', 'knife', 'bow', 'string']) {
  assert(near[k] >= 0 && far[k] < 0.004, k + ' grip clearance outside tolerance')
}
scene.dispose()
engine.dispose()
