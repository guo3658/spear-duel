import { readFileSync } from 'node:fs'
import { attachCast } from '../src/cast'
import { Mesh, Vector3 as V } from '@babylonjs/core'
import { NullEngine, Scene, TransformNode } from '@babylonjs/core'
import { fighter } from '../src/game'
import { clash } from '../src/clash'
import { weapons, moves, secondary } from '../src/arsenal'
import { heroes, maps, ground } from '../src/catalog'
import { model } from '../src/models'
import { checks, crosses } from './triangles'
import assert from 'node:assert/strict'
async function verify() {
  const bodies = process.argv.includes('--bodies')
  const released = process.argv.includes('--released')
  const sweep = released || process.argv.includes('--sweep')
  const single = process.env.MAP_ONLY
  if (single !== undefined) assert(/^[0-4]$/.test(single))
  const engine = new NullEngine()
  let poses = 0,
    compared = 0
  const faults: Record<string, number> = {},
    examples: Record<string, string> = {}
  for (let j = 0; j < 5; j++) {
    if (single !== undefined && +single !== j) continue
    const map = maps[j],
      scene = new Scene(engine),
      stage = new TransformNode('floor', scene)
    const rigs = [0, 1].map((i) => model(scene, stage, heroes[j * 2 + i], i))
    const proxies = await Promise.all(
      rigs.map(async (a, i) => {
        const bytes = readFileSync('public/performers/' + heroes[j * 2 + i].id + '.glb')
        const cast = await attachCast(a.sockets, new Uint8Array(bytes))
        assert(cast)
        return cast.visible.map((m) => {
          const baked = new Mesh(m.material!.name, scene)
          baked.parent = cast.pivot
          baked.setVerticesData('position', m.getVerticesData('position')!, true)
          baked.setIndices(m.getIndices()!)
          return { m, baked }
        })
      })
    )
    for (const d of [-1, 1])
      for (const dist of sweep ? [0.91, 1.17, 1.39] : [0.88, 1.08, 1.32, 1.53, 1.87])
        for (const w of weapons)
          for (const second of released ? (['knife'] as const) : weapons)
            for (const sample of sweep ? [0, 1, 2, 3, 4, 5] : [0, 1, 2]) {
              if (!sweep && bodies && (dist > 1.32 || sample !== 1)) continue
              const p = rigs.map((r, i) => {
                const kind = released ? w : i ? second : w,
                  a = fighter(map, heroes[j * 2 + i].id, i ? -d : d, [kind, 'bow'])
                a.x = (-a.d * dist) / 2
                a.y = ground(map, a.x)
                a.action = i && sample === 2 && kind === 'saber' ? 0 : i + 1
                a.strokes = sample + 1
                a.strike = kind === 'saber' && sample === 2 ? 'cleave' : secondary[kind]
                a.age = moves[a.strike].wind + moves[a.strike].active * [0.08, 0.52, 0.86][sample]
                if (sweep) {
                  // Sample attacks at staggered clocks, including the approach
                  // and the first frames of recovery, with partial blocks.
                  const phase = [-0.27, 0.21, 0.39, 0.64, 0.95, 1.26][i ? (sample + 2) % 6 : sample]
                  a.age = moves[a.strike].wind + moves[a.strike].active * phase
                  a.windup = a.strike === 'cleave' ? 0.85 : 0
                }
                a.guard = !a.action
                a.blockPose = +a.guard
                if (sweep && a.guard) {
                  a.blockPose = 0.72
                  a.braceTicks = 11
                }
                if (released && i === sample % 2) {
                  a.action = 0
                  a.weapon = 'knife'
                  a.guard = false
                  a.blockPose = 0
                  a.cd = 18 - sample * 3
                  a.hit = 14 - sample * 2
                  a.wound = 'body'
                }
                return a
              })
              rigs.forEach((r, i) => r.update(p[i], 38, 0, 0, map, 0, p[1 - i]))
              const hull = rigs.map((r, i) => r.collisionHull(p[i].guard))
              rigs.forEach((r, i) => {
                const part = p[1 - i].guard ? 'guard' : sample ? 'body' : 'head'
                const target = hull[1 - i].find((b) => b.kind === part)!
                r.constrain(
                  p[i],
                  hull[1 - i],
                  p[i].action ? { point: target.center, part, weight: sample === 2 ? 0.75 : 1 } : undefined
                )
              })
              const handles = rigs.map((r, i) => r.binding(p[i])!)
              clash(handles, hull)
              if (!released && crosses(handles[0].mesh, handles[1].mesh)) {
                const key = w + '-' + second
                faults[key] = (faults[key] || 0) + 1
                examples[key] ??= [j, d, dist, sample].join('/')
              }
              rigs.forEach((a, i) => a.drape(38, map, handles[1 - i]?.mesh))
              for (let i = 0; i < 2; i++) {
                const atk = handles[i]
                if (!atk) continue
                const k = p[i].weapon
                rigs[1 - i].sockets.skin[0].skeleton!.prepare(true)
                for (const { m, baked: mesh } of proxies[1 - i]) {
                  mesh.updateVerticesData('position', m.getPositionData(true, true)!, true)
                  if (!mesh.isEnabled() || !mesh.getTotalVertices()) continue
                  if (bodies) continue
                  compared++
                  let at = ''
                  if (
                    crosses(
                      atk.mesh,
                      mesh,
                      (pt) =>
                        (at = pt
                          .asArray()
                          .map((v) => v.toFixed(2))
                          .join(','))
                    )
                  ) {
                    const world = (v: V) => V.TransformCoordinates(v, atk.mesh.getWorldMatrix())
                    const contact = world(V.FromArray(at.split(',').map(Number)))
                    const nearest = hull[1 - i]
                      .map((b) => [V.Distance(contact, b.center) - b.radius, b.kind])
                      .sort((a, b) => +a[0] - +b[0])[0]
                    const local = V.TransformCoordinates(
                      contact,
                      rigs[1 - i].root.computeWorldMatrix(true).clone().invert()
                    )
                    console.log(
                      'info',
                      local
                        .asArray()
                        .map((v) => v.toFixed(3))
                        .join('/'),
                      nearest
                    )
                    const label = k + '-' + mesh.name
                    faults[label] = (faults[label] || 0) + 1
                    examples[label] ??= [j, d, dist, w, second, sample, i, at].join('/')
                  }
                }
              }
              if (bodies) {
                for (const { baked: left } of proxies[0])
                  for (const { baked: right } of proxies[1]) {
                    compared++
                    if (crosses(left, right)) {
                      const key = left.name + '-' + right.name
                      faults[key] = (faults[key] || 0) + 1
                      examples[key] ??= [j, d, dist, w, second].join('/')
                    }
                  }
              }
              poses++
            }
    scene.dispose()
  }
  engine.dispose()
  console.log(JSON.stringify({ bodies, released, sweep, poses, compared, checks, faults, examples }))
  assert.equal(poses, (released ? 720 : sweep ? 2880 : bodies ? 480 : 2400) / (single === undefined ? 1 : 5))
  assert.deepEqual(faults, {})
}
verify().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
