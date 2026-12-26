import assert from 'node:assert/strict'
import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { heroes, maps, ground } from '../src/catalog'
import { weapons, arms, secondary, moves } from '../src/arsenal'
import { fighter, pose } from '../src/game'
import { model } from '../src/models'
const engine = new NullEngine()
let groups = 0,
  poses = 0,
  vaultPoses = 0,
  min = Infinity,
  max = -Infinity
const point = new Vector3()
let gripError = 0,
  nocks = 0
for (const [i, h] of heroes.entries()) {
  const scene = new Scene(engine),
    person = model(scene, new TransformNode('world', scene), h, i % 2)
  const all = person.root.getChildMeshes(),
    boots = all.filter((m) => m.name === 'boot')
  for (const kind of weapons)
    for (const d of [-1, 1]) {
      const map = maps[i % 5]
      const p = fighter(map, h.id, d, [kind, 'saber'])
      p.x = -d * 0.925
      p.y = ground(map, p.x)
      p.strike = secondary[kind]
      for (const [charge, action, age, guard, vault = 0] of [
        [0, 0, 0, 0],
        [arms[kind].charge, 0, 0, 0],
        [0, 1, 3, 0],
        [0, 1, moves[p.strike].wind, 0],
        [0, 1, moves[p.strike].wind + 4, 0],
        [0, 1, moves[p.strike].end - 1, 0],
        [0, 0, 0, 1],
        ...Array.from({ length: 26 }, (_, k) => [0, 0, 0, 0, 26 - k]),
      ]) {
        Object.assign(p, { charge, action, age, guard: !!guard && kind === 'saber', vault })
        if (vault) {
          const u = (26 - vault) / 25
          p.x = d * (u - 0.5) * 1.4
          p.y = ground(map, p.x) + 0.58 * Math.sin(Math.PI * u)
        }
        person.update(p, 120, 0, 0, map)
        const bones = pose(p, map)
        assert(bones.arms.flat(2).every(Number.isFinite))
        for (const mesh of all) {
          const m = mesh.computeWorldMatrix(true)
          assert(m.m.every(Number.isFinite))
        }
        for (const gear of ['saber', 'knife', 'bow']) {
          const mesh = all.find((m) => m.name === gear)!
          assert.equal(mesh.isEnabled(), kind === gear)
        }
        const hands = all.filter((m) => m.name === 'hand').map((m) => m.parent as TransformNode)
        const slot = all.find((m) => m.name === (kind === 'spear' ? 'carried' : kind))!
        assert(slot.isEnabled(), `lost ${kind} during vault ${vault}`)
        const grip = Vector3.TransformCoordinates(
          new Vector3(
            kind === 'saber' ? -1.02 : kind === 'knife' ? -0.32 : kind === 'spear' ? -0.92 : 0,
            kind === 'saber' ? -0.11 : 0,
            kind === 'saber' || kind === 'knife' ? 0.018 : 0
          ),
          slot.getWorldMatrix()
        )
        const hand = hands[kind === 'bow' ? 1 : 0]
        gripError = Math.max(gripError, Vector3.Distance(grip, hand.getAbsolutePosition()))
        if (kind === 'bow' && charge) {
          const arrow = all.find((m) => m.name === 'arrow')!
          const tail = Vector3.TransformCoordinates(new Vector3(-0.86, 0, 0), arrow.getWorldMatrix())
          assert(Vector3.Distance(tail, hands[0].getAbsolutePosition()) < 0.001)
          nocks++
        }
        assert(gripError < 0.001, 'grip ' + kind + ' ' + h.id + ' ' + gripError)
        for (const boot of boots) {
          const v = boot.getVerticesData('position')!,
            world = boot.computeWorldMatrix(true)
          let low = Infinity
          for (let k = 0; k < v.length; k += 3) {
            Vector3.TransformCoordinatesFromFloatsToRef(v[k], v[k + 1], v[k + 2], world, point)
            low = Math.min(low, point.y - ground(map, point.x))
          }
          if (vault) {
            if (vault === 13) assert(low > 0.25, 'boots should clear broken cover')
            continue
          }
          assert(low >= -0.001 && low <= 0.012, 'unsupported ' + h.id + ' ' + kind + ' ' + low)
          min = Math.min(min, low)
          max = Math.max(max, low)
        }
        if (vault) vaultPoses++
        else poses++
      }
      groups++
    }
  scene.dispose()
}
engine.dispose()
console.log({ groups, poses, vaultPoses, min, max, gripError, nocks })
assert.equal(vaultPoses, 2080)
assert.equal(nocks, 20)
assert.equal(groups, 80)

// Rehearsal shares the production pose and launch clocks. A new
// preview starts from a clean fighter even after interrupting a release.
import { rehearse } from '../src/rehearsal'
import { swingClock } from '../src/combat'
let samples = 0
for (const h of heroes)
  for (const d of [-1, 1])
    for (const weapon of weapons) {
      let launch = 0,
        guard = false,
        cut = false
      for (let tick = 0; tick <= 140; tick += 0.5) {
        const p = fighter(maps[0], h.id, d, [weapon, 'saber'])
        const { progress, blend, flight } = rehearse(p, tick)
        assert(blend >= 0 && blend <= 1 && progress >= 0 && progress <= 1)
        if (flight === 0) launch++
        guard ||= p.guard
        cut ||= !!p.action
        const joints = pose(p).arms.flat(2)
        assert(joints.every(Number.isFinite))
        if (tick === 140) assert.equal(blend + p.cd + p.charge + p.action + p.blockPose, 0)
        samples++
      }
      assert.equal(launch, weapon === 'saber' ? 0 : 1)
      assert.equal(guard && cut, weapon === 'saber')
    }
for (const move of [moves.cleave, moves.slash]) {
  const at = (age: number) => {
    const c = swingClock(age, move)
    return c.ready + c.strike + c.back
  }
  assert.equal(at(move.wind + move.active / 2), 1.5)
  for (const age of [move.wind, move.wind + move.active]) {
    assert(at(age) - at(age - 0.01) > 0.0001)
    assert(at(age + 0.01) - at(age) > 0.0001)
  }
}
console.log({ rehearsalSamples: samples })
