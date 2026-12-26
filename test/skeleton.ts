import { readFileSync } from 'node:fs'
import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import assert from 'node:assert/strict'
import { install, standard, verify } from '../src/content'
import { jointKey, attachCast } from '../src/cast'
import { neutral, emptyDelta, sampleMotion, boneLimit } from '../src/choreography'
import { model } from '../src/models'
import { maps } from '../src/catalog'
import { equipment } from '../src/arsenal'
import { record, filmSample, studioFrame } from '../editor/lab'
import { weightTransfer } from '../src/balance'
async function main() {
  const book = structuredClone(standard)
  install(book)
  const eng = new NullEngine()
  let total = 0,
    drift = 0
  for (const h of book.heroes) {
    const scene = new Scene(eng),
      root = new TransformNode('test', scene)
    const r = model(scene, root, h, 0)
    const skin = await attachCast(r.sockets, readFileSync('public/performers/' + h.id + '.glb'))
    assert(skin)
    const tape = record(equipment.saber, h.id, 'lorn', 1.33, false, 1, '连招')
    const p = tape[14].p[0],
      q = tape[14].p[1]
    const map = maps.find((m) => m.id === tape[0].map)!
    const drive = () => {
      r.update(p, 14, 0, 0, map, 0, q)
      r.drape(14, map)
      skin.skeleton.prepare(true)
    }
    drive()
    const bones = skin.skeleton.bones.filter((b) => b.getIndex() >= 0)
    const read = () => bones.map((b) => b.getAbsolutePosition(skin.visible[0]).clone())
    const base = read()
    const names = bones.map((b) => jointKey(b.name))
    assert.equal(names.length, new Set(names).size)
    const key = { ...neutral(32), bones: { head: emptyDelta() } }
    book.skills[h.id + '/saber'].motion = { slash: [key] }
    for (const [i, name] of names.entries()) {
      const d = emptyDelta()
      d[0] = Math.min(0.005, boneLimit(name, 0) * 0.45)
      d[4] = 0.025
      Object.assign(key, { bones: { [name]: d } })
      drive()
      const after = read()[i]
      assert(Vector3.Distance(after, base[i]) > 1e-5, h.id + '/' + name + ' translation')
      const first = bones[i].rotationQuaternion!.clone()
      drive()
      drift = Math.max(drift, Vector3.Distance(after, read()[i]))
      assert(bones[i].rotationQuaternion!.equalsWithEpsilon(first, 1e-5))
      total++
    }
    delete book.skills[h.id + '/saber'].motion
    drive()
    read().forEach((v, i) => assert(Vector3.Distance(v, base[i]) < 0.00001))
    console.log(h.id, names.length)
    scene.dispose()
  }
  eng.dispose()
  assert(drift < 1e-5)
  const pose = {
    ...neutral(50),
    bones: { head: [0.004, 0.003, 0, 0, 0.2, 0] as ReturnType<typeof emptyDelta> },
  }
  assert.equal(sampleMotion([pose], 25).bones!.head[4], 0.1)
  assert(!sampleMotion([pose], 0).bones)
  book.skills['qinghe/saber'].motion = { fall: [pose] }
  verify(book)
  pose.bones.head[0] = 2
  assert.throws(() => verify(book))
  pose.bones.head[0] = 0.004
  const blade = record(equipment.saber, 'qinghe', 'lorn', 1.33, false, 1, '连招')
  const offsets = blade.slice(3, 37).map((s) => weightTransfer(s.p[0], 0, 0).x)
  assert(blade.slice(3, 36).every((f) => f.p[0].run === 0))
  assert(Math.min(...offsets) < -0.06 && Math.max(...offsets) > 0.1)
  const parry = record(equipment.saber, 'qinghe', 'lorn', 1.08, false, 1, '格挡反击')
  assert(weightTransfer(parry[26].p[0], 0, 0).sink > 0.08)
  for (const lead of [0, 1]) {
    const m = record(equipment.saber, 'qinghe', 'lorn', 1.08, false, 1, '受击倒地', 'saber', lead)
    assert.equal(m[150].winner, 1 - lead)
    const a = filmSample(m, 118.75)!
    assert(a.fall > 0 && a.fall < 1)
    filmSample(m, 39)
    assert.deepEqual(a, filmSample(m, 118.75))
    assert.equal(studioFrame(m, 130).frame.p[lead].hp, 0)
    const duel = record(equipment.saber, 'qinghe', 'lorn', 1.33, false, 1, '双人连招', 'saber', lead)
    assert(duel[150].attacks.every((n) => n >= 2))
  }
  console.log({ total, drift, wind: Math.min(...offsets), drive: Math.max(...offsets) })
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
