import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Matrix, NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { attachCast, inspectGLB, custom, setRoster, castFiles, restoreSkin } from '../src/cast'
import { heroes, maps, ground } from '../src/catalog'
import { fighter } from '../src/game'
import { model } from '../src/models'
import { moves } from '../src/arsenal'
import { combatPose } from '../src/combat'
import { takes } from '../src/combat.generated'

async function verify() {
  setRoster(true)
  assert.equal(castFiles.size, 10)
  castFiles.set(heroes[0].id, { arrayBuffer: async () => new ArrayBuffer(1) })
  setRoster(false)
  assert.equal(castFiles.size, 1)
  assert(custom(heroes[0].id))
  restoreSkin(heroes[0].id)
  assert.equal(castFiles.size, 0)
  const names = new Set<string>()
  const engine = new NullEngine()
  let grips = 0
  let minGripGap = Infinity,
    maxGripGap = 0
  let poses = 0,
    maxError = 0
  for (const [i, h] of heroes.entries()) {
    const bytes = readFileSync('public/performers/' + h.id + '.glb')
    inspectGLB(bytes)
    const end = 20 + bytes.readUInt32LE(12)
    const doc = JSON.parse(bytes.subarray(20, end).toString())
    names.add(doc.asset.generator)
    assert.equal(doc.asset.extras.attire, '2.12')
    const body = doc.meshes.find((m: any) => doc.materials[m.primitives[0].material].name.endsWith('_body'))
    const shape = body.primitives[0]
    const size = doc.accessors[shape.attributes.POSITION].count
    assert(size > 25000 && size < 65536, h.name)
    for (const attr of ['NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'])
      assert.equal(doc.accessors[shape.attributes[attr]].count, size, h.name)
    assert(doc.skins[0].joints.length >= 70)
    const head = doc.meshes.find((m: any) => doc.materials[m.primitives[0].material].name.endsWith('_head'))
    assert(doc.materials.some((m: any) => m.name.endsWith('_hair')))
    const labels = head.extras.targetNames
    assert.equal(labels.filter((l: string) => !l.startsWith('tail')).length, 22)
    assert(labels.includes('eyeBlinkLeft') && labels.includes('noseSneerRight'))
    assert(
      doc.meshes.reduce((total: number, m: any) => total + doc.accessors[m.primitives[0].indices].count, 0) >
        80000
    )
    assert(doc.images.length >= 4)
    for (const image of doc.images) {
      const v = doc.bufferViews[image.bufferView]
      const pos = end + 8 + v.byteOffset
      assert(pos + v.byteLength <= bytes.length && v.byteLength > 500)
      assert.equal(bytes[pos], image.mimeType === 'image/png' ? 137 : 255)
    }
    for (const mesh of doc.meshes) {
      const first = mesh.primitives[0].attributes
      const a = doc.accessors[first.WEIGHTS_0]
      const offset = doc.bufferViews[a.bufferView].byteOffset + end + 8
      assert(a.count > 0)
      for (let j = 0; j < a.count; j++) {
        let sum = 0
        for (let k = 0; k < 4; k++) sum += bytes.readFloatLE(offset + 16 * j + 4 * k)
        assert(Math.abs(sum - 1) < 1e-5)
      }
    }
    const scene = new Scene(engine),
      world = new TransformNode('match', scene)
    const a = model(scene, world, h, i % 2)
    const cast = await attachCast(a.sockets, new Uint8Array(bytes))
    assert(cast)
    const { skeleton, visible, pivot } = cast
    const map = maps[i % 5]
    for (const direction of [-1, 1])
      for (const weapon of ['saber', 'bow', 'knife', 'spear'] as const) {
        const p = fighter(map, h.id, direction, [weapon, weapon === 'knife' ? 'saber' : 'knife'])
        p.y = ground(map, p.x)
        p.charge = weapon === 'bow' ? 43 : 0
        if (weapon === 'saber') {
          p.strike = 'slash'
          p.strokes = 3
          p.action = 1
          p.age = moves.slash.wind + moves.slash.active * 0.5
          assert.deepEqual(combatPose(p)!.frame.slice(0, 3), takes.rising[20].slice(0, 3))
        }
        for (const fall of [0, 0.34, 0.7, 1]) {
          a.update(p, 60, fall, 0, map, fall ? 0 : 0.8)
          a.drape(60, map)
          skeleton.prepare(true)
          const palette = skeleton.getTransformMatrices(visible[0])!
          assert(palette.every(Number.isFinite))
          assert(a.sockets.gaze && a.eyes().asArray().every(Number.isFinite))
          for (const [j, k] of ['RightHandMiddle1', 'LeftHandMiddle1'].entries()) {
            const bone = skeleton.bones.find((b) => b.name === k)!
            const bind = bone.getAbsoluteInverseBindMatrix().clone().invert().getTranslation()
            const knuckle = Vector3.TransformCoordinates(
              Vector3.TransformCoordinates(bind, Matrix.FromArray(palette, bone.getIndex()! * 16)),
              pivot.computeWorldMatrix(true)
            )
            const hand = a.sockets.hands[j]
            hand.computeWorldMatrix(true)
            if (!fall && (j === 0 || weapon === 'bow')) {
              const body = visible.find((m) => m.material!.name.endsWith('_body'))!
              const skin = body.getPositionData(true, true)!
              const toSocket = body.computeWorldMatrix(true).multiply(hand.getWorldMatrix().clone().invert())
              const radius = weapon === 'bow' ? (j ? 0.0345 : 0.003) : weapon === 'spear' ? 0.023 : 0.022
              let gap = Infinity
              for (let k = 0; k < skin.length; k += 3) {
                const v = Vector3.TransformCoordinates(Vector3.FromArray(skin, k), toSocket)
                if (Math.abs(v.x) < 0.05) gap = Math.min(gap, Math.hypot(v.y, v.z) - radius)
              }
              assert(gap >= 0 && gap < 0.004, [h.id, weapon, j, gap].join('/'))
              grips++
              minGripGap = Math.min(minGripGap, gap)
              maxGripGap = Math.max(maxGripGap, gap)
            }
            maxError = Math.max(maxError, Vector3.Distance(knuckle, hand.getAbsolutePosition()))
            if (weapon === 'bow' && j === 1 && !fall) {
              // The palm should push the bow away, with the wrist behind the knuckles.
              const root = skeleton.bones.find((b) => b.name === 'LeftHand')!
              const wrist = Vector3.TransformCoordinates(
                Vector3.TransformCoordinates(
                  root.getAbsoluteInverseBindMatrix().clone().invert().getTranslation(),
                  Matrix.FromArray(palette, root.getIndex()! * 16)
                ),
                pivot.getWorldMatrix()
              )
              const push = Vector3.TransformNormal(new Vector3(0, -1, 0), hand.getWorldMatrix()).normalize()
              assert(Vector3.Dot(knuckle.subtract(wrist).normalize(), push) > 0.8, h.id + ' 握弓手方向')
            }
          }
          poses++
        }
      }
    const victim = fighter(map, h.id, 1)
    victim.x = 0
    victim.y = ground(map, 0)
    a.update(victim, 60, 0, 0, map)
    a.drape(60, map)
    const eye = a.eyes()
    const mark = a.wear(
      { x: eye.x, y: eye.y, k: 'head', id: 1, i: 1, t: 60, vx: -12, vy: 0, zone: 1, target: victim },
      map
    )
    assert(Vector3.Distance(eye, mark) < 0.21)
    const painted = () => visible.some((mesh) => mesh.getVerticesData('color')!.some((c) => c < 0.99))
    assert(painted(), h.id + ' 缺少命中痕迹')
    a.resetWear()
    assert(!painted())
    a.root.dispose(false, true)
    assert.equal(scene.skeletons.length, 0)
    scene.dispose()
  }
  console.log({ actors: names.size, poses, grips, minGripGap, maxGripGap, maxKnuckleOffset: maxError })
  assert.equal(names.size, 10)
  assert(maxError < 0.05)
  engine.dispose()
}
verify().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
