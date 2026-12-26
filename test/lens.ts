import { NullEngine, Scene, FreeCamera, TransformNode, Vector3 } from '@babylonjs/core'
import { create } from '../src/game'
import { reaction, contact, smooth } from '../src/replay'
import { direct } from '../src/camera'
import { model } from '../src/models'
import { heroes, maps, ground } from '../src/catalog'
import assert from 'node:assert/strict'

const engine = new NullEngine()
let samples = 0,
  maxOffset = 0,
  maxPan = 0,
  minDepth = 100,
  minFov = 10,
  peakZoom = 0,
  clearance = 100,
  details = ''
for (const [index, h] of heroes.entries()) {
  const scene = new Scene(engine),
    stage = new TransformNode('floor', scene),
    rig = model(scene, stage, h, index % 2)
  const camera = new FreeCamera('lens', Vector3.Zero(), scene)
  camera.minZ = 0.045
  const d = index % 2 ? -1 : 1,
    map = maps[index % 5]
  for (const melee of [true, false])
    for (const wound of ['head', 'leg'] as const) {
      const s = create(map.id, ['kane', h.id]),
        [a, v] = s.p
      a.d = d
      v.d = -d
      a.x = (melee ? -0.54 : -3.9) * d
      v.x = 0.54 * d
      v.hp = 0
      for (const f of s.p) f.y = ground(map, f.x)
      v.wound = wound
      s.last = {
        id: 1,
        t: 60,
        i: 0,
        k: wound,
        x: v.x,
        y: v.y + (wound === 'leg' ? 0.35 : 1.68),
        weapon: melee ? 'saber' : 'spear',
        move: melee ? 'slash' : undefined,
        direction: d,
      }
      let last: Vector3 | undefined
      for (let frame = 234; frame <= 324; frame += 2) {
        const u = frame / 324
        v.hit = u < contact ? 0 : 16 * (1 - smooth((u - contact) / 0.157))
        rig.update(v, 60 + Math.max(0, u - contact) * 324 * 0.48, reaction(u), 0, map, 0, a)
        const eye = rig.eyes()
        direct(camera, s, s, u, eye)
        const pos = camera.position
        const point = Vector3.TransformCoordinates(eye, camera.getViewMatrix(true))
        assert(point.z > 0 && Number.isFinite(point.x + point.y))
        clearance = Math.min(clearance, pos.y - ground(map, pos.x))
        if (last) {
          const pan = Vector3.Distance(last, pos)
          if (pan > maxPan) {
            maxPan = pan
            details = [h.id, melee, wound, frame].join('/')
          }
        }
        last = pos.clone()
        minDepth = Math.min(minDepth, point.z)
        minFov = Math.min(minFov, camera.fov)
        if (u >= 0.794 && u <= 0.847) {
          const extent = point.z * Math.tan(camera.fov * 0.5)
          const off = Math.max(Math.abs(point.x) / 1.333, Math.abs(point.y)) / extent
          maxOffset = Math.max(maxOffset, off)
          peakZoom = Math.max(peakZoom, 0.165 / extent)
        }
        samples++
      }
    }
  scene.dispose()
}
engine.dispose()
console.log({ samples, maxPan, details, maxOffset, peakZoom, clearance, minDepth, minFov })
assert(maxOffset < 0.62 && peakZoom < 0.59 && clearance > 0.4 && minDepth > 0.5)
assert(maxPan < 0.47)
