import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { FreeCamera, Mesh, NullEngine, Scene, TransformNode, Vector3 as V } from '@babylonjs/core'
import { attachCast } from '../src/cast'
import { closeIn, direct } from '../src/camera'
import { heroes, maps, ground } from '../src/catalog'
import { create, fighter, idle, next, tick } from '../src/game'
import { model } from '../src/models'
import { celebration, distantFinish, endingSeconds, gestureFor, voiceCue } from '../src/ending'
import { hasFinalShot, replayFrame } from '../src/replay'
import { arms, weapons, secondary, moves } from '../src/arsenal'
import { crosses } from './triangles'

// Generate a real projectile hit so the cooldown and empty hand come from
// the same tick as the replay. Both shooters use the non-reversed camera.
function rangedWin(id: string, w: 'spear' | 'knife' | 'bow', i: number) {
  const s = create(
    'track',
    [id, id],
    [
      [w, 'saber'],
      [w, 'saber'],
    ],
    1,
    true
  )
  s.phase = 'fight'
  s.dents = 2
  s.p[1 - i].hp = 1
  for (const p of s.p) {
    p.x = -p.d * 2.5
    p.y = ground(maps[1], p.x)
  }
  for (let k = 0; k < 110 && s.phase === 'fight'; k++) {
    const cmd = [idle(), idle()]
    cmd[i].down = k < arms[w].charge
    cmd[i].angle = 2
    tick(s, cmd)
  }
  next(s)
  assert(hasFinalShot(s) && distantFinish(s) && !s.last!.move, `${id}/${w}/${i}`)
  assert.equal(s.winner, i)
  assert.equal(s.last!.weapon, w)
  return s
}

async function run() {
  const engine = new NullEngine()
  let poses = 0,
    ranged = 0,
    waveGap = Infinity,
    faults = 0,
    error = 0,
    lowest = 1
  const categories: Record<string, number> = {}
  for (const h of heroes) {
    const scene = new Scene(engine)
    const camera = new FreeCamera('portrait', V.Zero(), scene)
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

    for (const w of weapons)
      for (const d of [1, -1]) {
        const map = maps[h.style % 5]
        const p = fighter(map, h.id, d, [w, w === 'saber' ? 'bow' : 'saber'])
        p.x = -d * 0.57
        p.y = ground(map, p.x)
        p.action = 1
        p.strike = secondary[w]
        p.age = moves[p.strike].end
        p.actionDir = d
        p.wound = 'body'
        for (const k of [
          -1,
          -0.82,
          -0.52,
          -0.36,
          -0.21,
          -0.11,
          -0.05,
          0,
          0.44,
          0.83,
          1.18,
          1.8,
          2.5,
          3.35,
          4.65,
          5.3,
          endingSeconds,
        ]) {
          p.hp = k < 0 ? 0 : 82
          a.update(
            p,
            180,
            Math.max(-k, 0),
            k < 0 ? 0 : 1,
            map,
            0,
            undefined,
            undefined,
            0,
            k < 0 ? undefined : celebration(h.style, k, false, w, d)
          )
          a.constrain(p, [])
          a.drape(180, map)
          const carry = a.binding(p)
          const items = a.root
            .getChildMeshes()
            .filter(
              (m) =>
                m.isEnabled() &&
                (m.name === 'carried' || m.name === w || (w === 'bow' && m.name === 'bowstring'))
            )
          assert(items.length > 0)
          if (k >= 0) {
            assert(carry)
            const grip =
              w === 'saber'
                ? new V(-1.02, -0.11, 0.018)
                : w === 'knife'
                  ? new V(-0.32, 0, 0.018)
                  : w === 'bow'
                    ? V.Zero()
                    : new V(-0.92, 0, 0)
            error = Math.max(
              error,
              V.Distance(
                carry.hand.computeWorldMatrix(true).getTranslation(),
                V.TransformCoordinates(grip, carry.mesh.computeWorldMatrix(true))
              )
            )
          }
          a.sockets.skin[0].skeleton!.prepare(true)
          const report = (kind: string, detail: string) => {
            const key = [w, k < 0 ? 'fall' : 'win', kind].join('/')
            if (!categories[key]) console.log(h.id, d, k, key, detail)
            categories[key] = (categories[key] || 0) + 1
            faults++
          }
          for (const item of items) {
            const mat = item.computeWorldMatrix(true),
              pos = item.getVerticesData('position')!
            let min = 1
            for (let i = 0; i < pos.length; i += 3) {
              const v = V.TransformCoordinates(V.FromArray(pos, i), mat)
              min = Math.min(min, v.y - ground(map, v.x))
            }
            lowest = Math.min(lowest, min)
            if (min < -0.001) report('floor', item.name + min)
          }
          for (const { m, baked } of parts) {
            baked.updateVerticesData('position', m.getPositionData(true, true)!, true)
            if (k < 0) {
              const xyz = baked.getVerticesData('position')!,
                mat = baked.computeWorldMatrix(true)
              let min = 1
              for (let i = 0; i < xyz.length; i += 3) {
                const v = V.TransformCoordinates(V.FromArray(xyz, i), mat)
                min = Math.min(min, v.y - ground(map, v.x))
              }
              if (min < -0.001) report('skin', baked.name + ' ' + min)
            }
            for (const item of items) {
              let pt = ''
              if (
                crosses(
                  item,
                  baked,
                  (v) =>
                    (pt = v
                      .asArray()
                      .map((x) => x.toFixed(3))
                      .join(','))
                )
              )
                report(item.name, baked.name + pt)
            }
          }
          poses++
        }
      }
    for (const w of ['spear', 'knife', 'bow'] as const)
      for (const i of [0, 1]) {
        const s = rangedWin(h.id, w, i)
        const victim = s.p[1 - i]
        const fallen = new V(victim.x, victim.y, 0)
        const style = gestureFor(s)
        assert.equal(style, h.style)
        const frame = replayFrame(s, [], 1, s.t, s.last!.started ?? s.t)
        const p = frame.p[i]
        // At this distance the knife flies for 13 ticks, with five left
        // to reload. Only spears reappear five ticks before cooldown.
        assert.equal(p.cd, arms[w].cd - (s.last!.t - s.last!.started!))
        assert.equal(p.cd, w === 'knife' ? 5 : 26)
        for (const t of [0, 0.83, 1.36, voiceCue, 2.9, 3.25, 4.2, 5.48, endingSeconds]) {
          const beat = celebration(style, t, true, w, -1)
          const speech = t === 2.9 ? 0.8 : 0
          a.update(p, s.t, 0, 1, maps[1], speech, frame.p[1 - i], undefined, 0, beat)
          a.constrain(p, [])
          a.drape(s.t, maps[1])
          assert(a.eyes().asArray().every(Number.isFinite))
          assert.equal(!!a.binding(p), w === 'bow')
          if (speech) assert(a.sockets.morphs.jawOpen > 0.5)
          if (t === endingSeconds) assert(a.sockets.morphs.jawOpen < 0.1 && beat.reach === 0)
          if (w === 'bow') {
            if (h.id === 'xing' && t >= voiceCue && t <= 4.2) {
              // The waving hand can cover the eyes without touching the face.
              // Measure the projected wrist gap at the depth of the wrist.
              const eyes = a.eyes()
              direct(camera, s, frame, 1, fallen)
              closeIn(camera, s, beat.phase, 844 / 390, a.root.position, fallen, eyes)
              const view = camera.getViewMatrix(true)
              const eye = V.TransformCoordinates(eyes, view)
              const hand = a.sockets.hands[0].computeWorldMatrix(true).getTranslation()
              const wrist = V.TransformCoordinates(hand, view)
              assert(eye.z > 0 && wrist.z > 0)
              waveGap = Math.min(waveGap, V.Distance(wrist, eye.scale(wrist.z / eye.z)))
            }
            const items = a.root
              .getChildMeshes()
              .filter((m) => m.isEnabled() && (m.name === 'bow' || m.name === 'bowstring'))
            assert(items.some((m) => m.name === 'bow') && items.some((m) => m.name === 'bowstring'))
            a.sockets.skin[0].skeleton!.prepare(true)
            for (const { m, baked } of parts) {
              baked.updateVerticesData('position', m.getPositionData(true, true)!, true)
              for (const item of items)
                assert(!crosses(item, baked), `${h.id}/${i}/${t}/${item.name}/${baked.name}`)
            }
          }
          ranged++
        }
      }
    scene.dispose()
  }
  console.log({ poses, ranged, waveGap, lowest, error, faults, categories })
  engine.dispose()
  assert(poses === heroes.length * weapons.length * 2 * 17)
  assert.equal(ranged, heroes.length * 3 * 2 * 9)
  assert(Number.isFinite(waveGap) && waveGap > 0.18)
  assert(!faults && error < 1e-5)
}
void run()
