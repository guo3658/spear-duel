import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Mesh, NullEngine, Scene, TransformNode, Vector3 as V } from '@babylonjs/core'
import { attachCast } from '../src/cast'
import { heroes, maps, ground } from '../src/catalog'
import { fighter } from '../src/game'
import { model } from '../src/models'
import { celebration, endingSeconds } from '../src/ending'
import { reaction, smooth } from '../src/replay'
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

    for (const d of [1, -1]) {
      let last: V | undefined
      const p = fighter(maps[0], h.id, d, ['spear', 'saber'])
      const rival = fighter(maps[0], h.id, -d, ['knife', 'spear'])
      p.x = -d * 0.57
      rival.x = d * 0.57
      p.y = ground(maps[0], p.x)
      rival.y = ground(maps[0], rival.x)
      rival.hp = 0
      p.action = 1
      p.strike = 'jab'
      p.age = 32
      p.actionDir = d
      // First replay the rising strike age after contact, then isolate
      // the wrap path with a fully retracted hand, then sample all gestures.
      for (let k = -40; k <= 70; k++) {
        const clock = ((40 + k) / 40) * 0.254
        p.age = k < 0 ? 10 + 22 * smooth((clock - 0.008) / 0.206) : 32
        const u = k < 0 ? reaction(0.746 + clock) : Math.min(1, k / 40)
        const beat =
          k > 40 ? celebration(h.style, ((k - 41) * endingSeconds) / 29, false, 'spear', d) : undefined
        a.update(p, 180, 0, u, maps[0], 0, rival, undefined, 0, beat)
        a.constrain(p, [])
        a.drape(180, maps[0])
        const { mesh, hand } = a.binding(p)!
        const mat = mesh.computeWorldMatrix(true)
        const tip = mat.getTranslation()
        const at = hand.computeWorldMatrix(true).getTranslation()
        error = Math.max(error, V.Distance(at, V.TransformCoordinates(new V(-0.92, 0, 0), mat)))
        if (last && k > 0 && k <= 40) maxStep = Math.max(maxStep, V.Distance(last, tip))
        last = tip
        a.sockets.skin[0].skeleton!.prepare(true)
        for (const { baked, m } of parts) {
          baked.updateVerticesData('position', m.getPositionData(true, true)!, true)
          let x = 0
          if (crosses(mesh, baked, (v) => (x = v.x))) {
            if (faults++ < 30) console.log(h.id, k, baked.name, x)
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
