import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Mesh, NullEngine, Scene, TransformNode, Vector3 as V } from '@babylonjs/core'
import { attachCast } from '../src/cast'
import { heroes, maps } from '../src/catalog'
import { fighter } from '../src/game'
import { model } from '../src/models'
import { rehearse } from '../src/rehearsal'
import { crosses } from './triangles'
async function run() {
  const engine = new NullEngine()
  let poses = 0,
    faults = 0,
    error = 0,
    maxStep = 0
  for (const h of heroes) {
    const scene = new Scene(engine)
    const a = model(scene, new TransformNode('stage', scene), h, 0)
    const cast = await attachCast(
      a.sockets,
      new Uint8Array(readFileSync('public/performers/' + h.id + '.glb'))
    )
    assert(cast)
    const parts = cast.visible.map((m) => {
      const baked = new Mesh(m.material!.name, scene)
      baked.parent = cast.pivot
      baked.setVerticesData('position', m.getVerticesData('position')!, true)
      baked.setIndices(m.getIndices()!)
      return { m, baked }
    })
    for (const d of [1, -1])
      for (const [start, end] of [
        [0, 22],
        [114, 135],
      ]) {
        let last: V | undefined
        for (let t = start; t <= end; t += 0.5) {
          const p = fighter(maps[0], h.id, d, ['spear', 'saber'])
          p.x = p.y = 0
          p.angle = 11
          const { blend } = rehearse(p, t)
          a.update(p, t, 0, 0, undefined, 0, undefined, undefined, 1 - blend)
          a.drape(t)
          const { mesh, hand } = a.binding(p)!
          const mat = mesh.computeWorldMatrix(true)
          const tip = mat.getTranslation(),
            butt = V.TransformCoordinates(new V(-2.205, 0, 0), mat)
          const at = hand.computeWorldMatrix(true).getTranslation()
          error = Math.max(error, V.Distance(at, V.TransformCoordinates(new V(-0.92, 0, 0), mat)))
          if (!t || t === 135) {
            assert(tip.y > 2 && tip.y < 2.21 && butt.y >= 0 && butt.y < 0.06)
            assert(Math.abs(tip.z) > 0.35)
          }
          if (last) maxStep = Math.max(maxStep, V.Distance(last, tip))
          last = tip
          a.sockets.skin[0].skeleton!.prepare(true)
          for (const { baked, m } of parts) {
            baked.updateVerticesData('position', m.getPositionData(true, true)!, true)
            let x = 0
            if (crosses(mesh, baked, (v) => (x = v.x))) {
              if (faults++ < 15) console.log(h.id, t, baked.name, x)
            }
          }
          poses++
        }
      }
    scene.dispose()
  }
  console.log({ poses, error, maxStep, faults })
  assert(!faults && error < 1e-5 && maxStep < 0.085)
}
void run()
