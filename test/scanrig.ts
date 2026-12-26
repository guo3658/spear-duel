import { Scene, NullEngine, TransformNode, Vector3, Matrix } from '@babylonjs/core'
import assert from 'node:assert/strict'
import { castId, readCast, attachCast, jointKey } from '../src/cast'
import { heroes, maps } from '../src/catalog'
import { model } from '../src/models'
import { fighter } from '../src/game'
// Small diagnostic skin authored in this test. Not a character asset.
// Each bone receives an independent triangle so we can test GPU transforms too.
function fixture(fault = '') {
  const nodes: any[] = [],
    bind: Matrix[] = [],
    verts: number[] = [],
    joints: number[] = [],
    weights: number[] = []
  function bone(name: string, parent: number, x: number, y: number, z = 0) {
    const joint = nodes.length
    const alias = name
      .replace('Hips', 'Pelvis')
      .replace(
        /^(Left|Right)(.+)$/,
        (_, side, limb) =>
          side[0] +
          ' ' +
          ((
            {
              Arm: 'UpperArm',
              UpLeg: 'Thigh',
              Leg: 'Calf',
              HandMiddle1: 'Finger2',
              HandMiddle2: 'Finger21',
            } as Record<string, string>
          )[limb] || limb)
      )
    nodes.push({
      name: fault === 'biped' ? 'Bip001 ' + alias : 'mixamorig:' + name,
      translation: [x, y, z],
      children: [],
    })
    if (parent >= 0) nodes[parent].children.push(joint)
    const mat = Matrix.Translation(x, y, z)
    bind.push(parent >= 0 ? mat.multiply(bind[parent]) : mat)
    const p = bind[joint].getTranslation()
    for (const [dx, dy] of [
      [0, 0],
      [0.03, 0],
      [0, 0.03],
    ]) {
      verts.push(p.x + dx, p.y + dy, p.z)
      joints.push(joint, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
    return joint
  }
  const pelvis = bone('Hips', -1, 0, 1)
  const chest = bone('Spine', pelvis, 0, 0.28)
  const neck = bone('Neck', chest, 0, 0.31)
  bone(fault === 'head' ? 'Top' : 'Head', neck, 0, 0.09)
  for (const d of [-1, 1]) {
    const side = d > 0 ? 'Left' : 'Right'
    const arm = bone(side + 'Arm', chest, d * 0.18, 0.23)
    const elbow = bone(side + 'ForeArm', arm, d * 0.32, 0)
    const hand = bone(side + 'Hand', elbow, d * 0.28, 0)
    const mid = bone(side + 'HandMiddle1', hand, d * 0.08, 0)
    bone(side + 'HandMiddle2', mid, d * 0.03, 0)
    const thigh = bone(side + 'UpLeg', pelvis, d * 0.09, -0.03)
    const knee = bone(side + 'Leg', thigh, 0, -0.43)
    bone(side + 'Foot', knee, 0, -0.45)
  }
  const arrays = [
    new Float32Array(verts),
    new Uint16Array(joints),
    new Float32Array(weights),
    new Float32Array(bind.flatMap((m) => Array.from(m.clone().invert().m))),
    new Float32Array(verts.length),
  ]
  let offset = 0
  const bufferViews = arrays.map((a) => {
    const byteOffset = offset
    offset += a.byteLength
    return { buffer: 0, byteOffset, byteLength: a.byteLength }
  })
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0, nodes.length] }],
    nodes: [...nodes, { name: 'test-cloth', mesh: 0, skin: 0 }],
    skins: [{ joints: nodes.map((_, j) => j), inverseBindMatrices: 3, skeleton: 0 }],
    meshes: [
      {
        primitives: [{ attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 }, targets: [{ POSITION: 4 }] }],
        weights: [0],
        extras: { targetNames: ['jawOpen'] },
      },
    ],
    buffers: [{ byteLength: offset, ...(fault === 'external' ? { uri: 'external.bin' } : {}) }],
    bufferViews,
    accessors: arrays.map((a, i) => ({
      bufferView: i,
      componentType: i === 1 ? 5123 : 5126,
      count: i === 3 ? nodes.length : verts.length / 3,
      type: ['VEC3', 'VEC4', 'VEC4', 'MAT4', 'VEC3'][i],
      ...(i === 0 ? { min: [-1, 0, -1], max: [1, 2, 1] } : {}),
    })),
  }
  const raw = JSON.stringify(json),
    header = Buffer.from(raw.padEnd(Math.ceil(raw.length / 4) * 4))
  const buffer = Buffer.alloc(28 + header.length + offset)
  for (const [j, v] of [0x46546c67, 2, buffer.length, header.length, 0x4e4f534a].entries())
    buffer.writeUInt32LE(v, j * 4)
  header.copy(buffer, 20)
  buffer.writeUInt32LE(offset, 20 + header.length)
  buffer.writeUInt32LE(0x004e4942, 24 + header.length)
  arrays.forEach((a, i) => Buffer.from(a.buffer).copy(buffer, 28 + header.length + bufferViews[i].byteOffset))
  return new Uint8Array(buffer)
}
async function check() {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const world = new TransformNode('stage', scene)
  for (const h of heroes) {
    assert.equal(castId(h.name + '.glb'), h.id)
    assert.equal(castId(h.id + '.glb'), h.id)
  }
  assert.equal(castId('ghost.glb'), undefined)
  for (const [name, key] of Object.entries({
    'root:upperarm_l': 'leftarm',
    'armature|hand_r': 'righthand',
    'Bip001 L Finger21': 'lefthandmiddle2',
    calf_r: 'rightleg',
    spine_01: 'spine',
    'forearm.L': 'leftforearm',
    pelvis: 'hips',
    'mixamorig:LeftHandIndex1': 'lefthandindex1',
  }))
    assert.equal(jointKey(name), key)
  const alt = await readCast(scene, fixture('biped'))
  assert(alt.rig.origin('lefthandmiddle1').asArray().every(Number.isFinite))
  alt.container.dispose()
  for (const data of [fixture('head'), fixture('external'), new Uint8Array(4)])
    await assert.rejects(readCast(scene, data))
  let max = 0,
    poses = 0,
    frames = 0
  for (const i of [0, 1]) {
    const h = heroes[i]
    const actor = model(scene, world, h, i)
    const start = scene.meshes.length
    const fighterState = fighter(maps[i], h.id, i ? -1 : 1, ['saber', 'bow'])
    await assert.rejects(attachCast(actor.sockets, fixture('head')))
    assert(actor.sockets.bodyMeshes.some((m) => m.isVisible))
    const replacement = await attachCast(actor.sockets, fixture())
    assert(replacement)
    assert(!actor.sockets.bodyMeshes.some((m) => m.isVisible))
    assert(scene.meshes.length > start)
    const { skeleton, visible, pivot } = replacement
    const motion: number[] = []
    for (const t of [0, 4, 9, 15, 19, 11, 0]) {
      Object.assign(fighterState, { age: t, action: 1, strokes: 1, strike: 'slash' })
      actor.update(fighterState, t, 0, 0, maps[i], t === 9 ? 0.85 : 0)
      actor.drape(t, maps[i])
      skeleton.prepare(true)
      const palette = skeleton.getTransformMatrices(visible[0])!
      const bind = visible[0].getVerticesData('position')!
      assert(palette.every(Number.isFinite))
      for (const [name, index] of [
        ['RightForeArm', 3],
        ['LeftForeArm', 7],
        ['LeftLeg', 5],
        ['RightLeg', 1],
      ] as const) {
        const bone = skeleton.bones.find((x) => x.name === 'mixamorig:' + name)!
        const id = bone.getIndex()!
        const vertex = Vector3.FromArray(bind, id * 9)
        const m = Matrix.FromArray(palette, id * 16)
        const current = Vector3.TransformCoordinates(
          Vector3.TransformCoordinates(vertex, m),
          pivot.computeWorldMatrix(true)
        )
        const target = actor.sockets.bones[index]
        target.computeWorldMatrix(true)
        max = Math.max(max, Vector3.Distance(current, target.getAbsolutePosition()))
        if (index === 3) motion.push(current.x)
        frames++
      }
      if (t === 9) assert(visible[0].morphTargetManager!.getTarget(0).influence > 0.1)
      assert(actor.root.getChildMeshes().some((m) => m.name === 'saber' && m.isVisible && m.isEnabled()))
      poses++
    }
    assert(Math.max(...motion) - Math.min(...motion) > 0.01)
    assert(Math.abs(motion[0] - motion[motion.length - 1]) < 0.0001)
    actor.root.dispose(false, true)
    assert.equal(scene.skeletons.length, 0)
    assert.equal(scene.meshes.length, 0)
  }
  const gone = model(scene, world, heroes[4], 1)
  const pending = attachCast(gone.sockets, fixture())
  gone.root.dispose(false, true)
  assert.equal(await pending, undefined)
  assert.equal(scene.meshes.length, 0)
  console.log({ poses, frames, max, slots: heroes.length, rejected: 3, biped: true, aliases: 8 })
  assert(max < 0.0001)
  scene.dispose()
  engine.dispose()
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
