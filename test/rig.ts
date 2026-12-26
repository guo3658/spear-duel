import assert from 'node:assert/strict'
import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { maps, heroes, ground } from '../src/catalog'
import { fighter, release, CHARGE, zones } from '../src/game'
import { model, flightDepth } from '../src/models'
import { stride, delivery } from '../src/motion.generated'
import { drop, brace, throw3D } from '../src/capture.generated'
import { fallingPose } from '../src/retarget'
import { readFileSync } from 'node:fs'

assert.equal(stride.length, 89)
assert.equal(delivery.length, 102)
for (const row of [...stride, ...delivery]) {
  assert.equal(row.length, 25)
  assert(row.every(Number.isFinite))
}
assert.deepEqual([throw3D.length, brace.length, drop.length], [102, 89, 107])
for (const row of [...throw3D, ...brace, ...drop]) {
  assert.equal(row.length, 48)
  assert(row.every(Number.isFinite))
}
assert(fallingPose(0.59).down > 1 && fallingPose(1).turn > 0.98)
const heads = new Map<string, number[]>()
const engine = new NullEngine()
let wearTests = 0,
  faceResets = 0,
  vertexTests = 0
const minimum = new Map<string, number>(),
  floorMin = new Map<string, number>()

let samples = 0,
  visible = 0,
  surfaceTests = 0,
  minShoulder = Infinity,
  minAxis = Infinity,
  worst = 0,
  min = 999,
  max = 0,
  releaseError = 0
for (const h of heroes) {
  const clip = readFileSync('public/voices/' + h.id + '.wav')
  assert.equal(clip.toString('ascii', 8, 12), 'WAVE')
  assert(clip.length > 35000)
  const scene = new Scene(engine),
    parent = new TransformNode('arena', scene)
  const a = model(scene, parent, h, 0)
  const head = a.root.getChildMeshes().find((m) => m.name === 'skin')!
  const xyz = head.getVerticesData('position')!
  const uv = head.getVerticesData('uv3')!
  assert(uv.length === (xyz.length / 3) * 2 && uv.every(Number.isFinite))
  if (h.f) {
    let jaw = 0,
      nose = 0,
      chin = 0
    for (let j = 0; j < xyz.length; j += 3) {
      const x = xyz[j],
        y = xyz[j + 1],
        z = Math.abs(xyz[j + 2])
      if (Math.abs(y + 0.094) < 0.003 && x > 0) jaw = Math.max(jaw, z)
      if (z < 0.012 && y < 0 && y > -0.062) nose = Math.max(nose, x)
      if (z < 0.015 && y < -0.127) chin = Math.max(chin, x)
    }
    const face = [jaw, nose, chin].map((v) => Math.round(v * 1000))
    assert(face.every((v) => v > 0))
    heads.set(h.name, face)
  }
  const p = fighter(maps[0], h.id, 1)
  const card = (suffix: string) => readFileSync('public/art/cast/' + h.id + suffix + '.jpg')
  assert(!card('').equals(card('-blue')), 'Missing alternate angle ' + h.id)
  const channels = ['position', 'normal', 'uv']
  for (const d of [1, -1]) {
    const pose = { ...p, d }
    a.update(pose, 1)
    const neutral = channels.map((key) => head.getVerticesData(key)!.slice())
    for (const amplitude of [0.8, 0.18, 0.002]) {
      a.update(pose, 24, 0, 0, undefined, amplitude)
      a.update(pose, 1)
      channels.forEach((key, k) => {
        const current = head.getVerticesData(key)!
        assert(
          current.every((v, i) => v === neutral[k][i]),
          h.id + ' face reset ' + key
        )
      })
      faceResets++
    }
  }
  for (const d of [-1, 1])
    for (const angle of [-32, -18, 0, 13, 35, 62, 74]) {
      Object.assign(p, { d, angle, run: 0, cd: 0, roll: 0, hit: 0, wind: 0, charge: 0, air: false })
      const check = (t: number) => {
        a.update(p, t, 0, 0, maps[0])
        const { shaft, shoulderAxis, error, visible: show, lengths } = a.measurements()
        samples++
        assert(lengths.every(Number.isFinite))
        max = Math.max(max, ...lengths)
        min = Math.min(min, ...lengths)
        assert.equal(show, p.cd <= 5 && !p.roll)
        if (show) {
          visible++
          minShoulder = Math.min(minShoulder, shoulderAxis)
          worst = Math.max(worst, error)
          minAxis = Math.min(minAxis, shaft)
          assert(shaft >= 0.222)
          assert(shoulderAxis >= 0.135)
          assert(
            lengths.every((length) => length > 0.24 && length < 0.43),
            JSON.stringify([p.id, t, p.angle, lengths])
          )
          assert(error < 1e-6)
        }
      }
      for (let i = 0; i < 48; i++) {
        p.stride = i * 0.25
        p.run = 1
        p.charge = i >= 20 ? i - 20 : 0
        p.air = i > 24
        check(i)
      }
      p.run = 0
      p.charge = CHARGE
      for (let i = 0; i < 20; i++) {
        p.wind = 5 - i * 0.25
        check(48 + i * 0.25)
      }
      p.wind = 0.00001
      check(53)
      const b = release(p, 1, 0, 53),
        g = a.measurements().grip.add(a.root.position)
      const difference = Math.hypot(
        g.x + 0.92 * Math.cos((angle * Math.PI) / 180) - (b.x - p.x) * d - p.x,
        g.y + 0.92 * Math.sin((angle * Math.PI) / 180) - b.y,
        g.z - flightDepth(53, b, -0.04)
      )
      releaseError = Math.max(releaseError, difference)
      assert(difference < 0.001, 'release error ' + difference)
      p.wind = 0
      p.charge = 0
      for (let i = 39; i >= 0; i--) {
        p.cd = i
        check(92 - i)
      }
      for (let i = 32; i >= 0; i--) {
        p.roll = i
        p.hit = i / 2
        check(124 - i)
      }
    }
  for (const d of [-1, 1]) {
    const target = fighter(maps[0], h.id, d)
    a.update(target, 0)
    for (const [part, offset] of [
      ['head', 1.772],
      ['body', 1.278],
    ] as const) {
      const point = a.contactSurface(part, target.x, target.y + offset, -d, 0)
      // Casting right through the middle must stop on the entry side.
      assert((point.x - target.x) * d > 0.08)
      assert(Math.abs(point.y - (target.y + offset)) < 0.00005)
      assert(Math.abs(point.z + 0.045) < 0.00005)
      surfaceTests++
    }
  }
  const all = a.root.getChildMeshes()
  const rod = all.find((m) => m.name === 'carried')!
  const point = new Vector3()
  const colors = () => all.map((m) => m.getVerticesData('color'))
  const victim = fighter(maps[0], h.id, 1)
  for (const zone of [0, 4, 8, 18, 28, 38]) {
    const [k, x, y] = zones(victim)[zone]
    const orig = colors()
    const e = { id: zone + 1, t: 1, target: victim, k, i: 1, x, y, vx: -20, vy: -2, zone }
    const pt = a.wear(e, maps[0])
    assert(pt.asArray().every(Number.isFinite))
    const current = colors()
    assert(
      current.some((c, i) => c !== orig[i] && c?.some((v, j) => v !== orig[i]?.[j])),
      h.id + ' ' + k
    )
    a.resetWear()
    for (const [i, c] of colors().entries())
      if (orig[i] !== c && c) assert(c.every((v, j) => Math.abs(v - orig[i]![j]) < 1e-6))
    wearTests++
  }
  for (const d of [1, -1]) {
    const f = fighter(maps[0], h.id, d)
    for (const degrees of [-32, 0, 11, 33, 44, 57, 65, 74]) {
      for (const wind of [0, 4, 3, 2.5, 2, 1.5, 1, 0.5, 0.01]) {
        f.angle = degrees
        f.charge = CHARGE
        f.wind = wind
        a.update(f, 23, 0, 0, maps[0])
        rod.computeWorldMatrix(true)
        const tip = rod.getAbsolutePosition()
        const vx = d * Math.cos(rod.rotation.z),
          vy = Math.sin(rod.rotation.z)
        for (const m of all) {
          if (
            ![
              'pauldron',
              'hair',
              'skin',
              'tailoring',
              'collar',
              'sleeve',
              'edging',
              'silk-cuff',
              'stitching',
              'band',
              'crest',
              'neck',
              'silk',
              'wisps',
              'goggles',
              'boom',
            ].includes(m.name)
          )
            continue
          const pos = m.getVerticesData('position')!,
            world = m.computeWorldMatrix(true)
          let best = minimum.get(m.name) ?? Infinity
          for (let j = 0; j < pos.length; j += 3) {
            Vector3.TransformCoordinatesFromFloatsToRef(pos[j], pos[j + 1], pos[j + 2], world, point)
            const dx = tip.x - point.x,
              dy = tip.y - point.y,
              ax = dx * vx + dy * vy
            if (ax < 0 || ax > 2.21) continue
            const r = Math.hypot(dx * vy - dy * vx, point.z - tip.z) - (ax < 0.41 ? 0.048 : 0.029)
            best = Math.min(r, best)
            vertexTests++
          }
          minimum.set(m.name, best)
        }
      }
    }
    for (const m of maps) {
      const player = fighter(m, h.id, d)
      player.hp = 0
      player.wound = 'head'
      for (const fall of [0.23, 0.41, 0.545, 0.71, 0.865, 1]) {
        a.update(player, 54, fall, 0, m)
        for (const mesh of all) {
          if (!mesh.isEnabled()) continue
          const pos = mesh.getVerticesData('position')!,
            world = mesh.computeWorldMatrix(true)
          let best = floorMin.get(mesh.name) ?? Infinity
          for (let j = 0; j < pos.length; j += 3) {
            Vector3.TransformCoordinatesFromFloatsToRef(pos[j], pos[j + 1], pos[j + 2], world, point)
            best = Math.min(best, point.y - ground(m, point.x))
          }
          floorMin.set(mesh.name, best)
        }
      }
    }
  }
  scene.dispose()
}
for (const [mesh, margin] of minimum) assert(Number.isFinite(margin) && margin > 0, mesh + ' shaft ' + margin)
for (const [mesh, margin] of floorMin)
  assert(Number.isFinite(margin) && margin > 0, mesh + ' ground ' + margin)
assert.equal(wearTests, heroes.length * 6)
assert.equal(new Set(Array.from(heads.values(), (v) => v.join(','))).size, 5)
engine.dispose()
console.log({
  models: heroes.length,
  faceResets,
  heads,
  mocapFrames: [throw3D.length, brace.length, drop.length],
  wearTests,
  vertexTests,
  minimum,
  floorMin,
  samples,
  surfaceTests,
  visible,
  minShoulder,
  minAxis,
  worst,
  releaseError,
  min,
  max,
})
