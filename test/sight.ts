import { NullEngine, Scene, FreeCamera, TransformNode, Vector3 as V, Ray } from '@babylonjs/core'
import { clash } from '../src/clash'
import { heroes, maps, ground } from '../src/catalog'
import { weapons } from '../src/arsenal'
import { model } from '../src/models'
import { direct } from '../src/camera'
import { create, snapshot, tick, idle } from '../src/game'
import { replayFrame, contact, replayClock, reaction, smooth } from '../src/replay'
import assert from 'node:assert/strict'
// Reproduce real fatal blows and ray-test the incoming view against both characters.
const eng = new NullEngine()
let samples = 0,
  rays = 0,
  obstructed = 0,
  occluded = 0,
  peak = 0
const blockers: Record<string, number> = {},
  examples: string[] = []
for (let j = 0; j < 5; j++) {
  const m = maps[j],
    scene = new Scene(eng),
    stage = new TransformNode('set', scene)
  const camera = new FreeCamera('lens', V.Zero(), scene)
  const rigs = [0, 1].map((i) => model(scene, stage, heroes[j * 2 + i], i))
  for (const i of [0, 1])
    for (const w of weapons) {
      const s = create(
        m.id,
        [heroes[j * 2].id, heroes[j * 2 + 1].id],
        [
          [w, 'bow'],
          [w, 'bow'],
        ]
      )
      s.phase = 'fight'
      s.dents = 2
      s.p.forEach((p, k) => {
        p.x = k ? 0.455 : -0.455
        p.y = ground(m, p.x)
      })
      const v = 1 - i
      s.p[v].hp = 1
      const tape = [snapshot(s)]
      while (s.phase === 'fight' && s.t < 55) {
        const input = [idle(), idle()]
        if (!s.t) Object.assign(input[i], w === 'saber' ? { tap: true } : { altTap: true })
        tick(s, input)
        tape.push(snapshot(s))
      }
      assert(s.last?.move)
      const hit = s.last!
      rigs[v].update({ ...s.p[v], hit: 0 }, s.t, 0, 0, m, 0, s.p[i])
      const pt = rigs[v].contactSurface(s.p[v].wound!, hit.x, hit.y, s.p[i].d, 0)
      for (let frame = 249; frame <= 276; frame += 3) {
        const { u, t, t0 } = replayClock({ ...s, wait: 324 - frame }, tape)
        const f = replayFrame(s, tape, u, t, t0)
        const time = f.t + (u - contact) * 324 * 0.48
        rigs.forEach((r, k) =>
          r.update(f.p[k], time, k === v ? reaction(u) : 0, k === i ? reaction(u) : 0, m, 0, f.p[1 - k])
        )
        const hull = rigs.map((r) => r.collisionHull())
        for (const k of [0, 1])
          rigs[k].constrain(
            f.p[k],
            hull[1 - k],
            k === i ? { point: pt, part: hit.k, weight: 1 - smooth((u - contact) / 0.065) } : undefined
          )
        clash(
          rigs.map((r, k) => r.binding(f.p[k])),
          hull
        )
        const eye = rigs[v].eyes()
        direct(camera, s, f, u, eye)
        const start = camera.position
        const obstacles = [
          ...rigs[i].root.getChildMeshes(),
          ...rigs[v].root.getChildMeshes().filter((a) => a.parent !== rigs[v].sockets.skull),
        ].filter((a) => a.isEnabled() && a.isVisible)
        for (const a of obstacles) a.computeWorldMatrix(true)
        let failures = 0
        for (const [x, y] of [
          [0, 0],
          [-0.045, 0],
          [0.045, 0],
          [0, 0.035],
          [0, -0.06],
        ]) {
          const delta = eye.add(new V(x, y, 0)).subtract(start)
          const range = delta.length()
          const ray = new Ray(start, delta.normalize(), range - 0.045)
          for (const a of obstacles) {
            const hit = ray.intersectsMesh(a, false)
            if (!hit.hit || hit.distance >= range - 0.045) continue
            blockers[a.name] = (blockers[a.name] || 0) + 1
            failures++
            obstructed++
            break
          }
          rays++
        }
        samples++
        peak = Math.max(peak, failures)
        if (failures >= 3) {
          occluded++
          if (examples.length < 10) examples.push([j, i, w, frame].join('/'))
        }
      }
    }
  scene.dispose()
}
eng.dispose()
console.log(JSON.stringify({ samples, rays, obstructed, occluded, peak, blockers, examples }))
assert.equal(occluded, 0)
