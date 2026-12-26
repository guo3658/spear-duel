import assert from 'node:assert/strict'
import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { arena, ground, heroes, maps } from '../src/catalog'
import { fighter, create, idle, tick, type Cue } from '../src/game'
import { model, V } from '../src/models'
import { performed, braceImpulse } from '../src/combat'
import { moves } from '../src/arsenal'
import { edgeLight, impactPose, wake } from '../src/weaponFX'
import { feedback, cameraBeat, intensity } from '../src/feedback'
import { collision } from '../src/impact'

{
  const attack = fighter(maps[0], heroes[0].id, 1, ['saber', 'bow'])
  const target = fighter(maps[0], heroes[5].id, -1)
  Object.assign(attack, { action: 7, strike: 'cleave', age: 18 })
  Object.assign(target, { contactTick: 90, hit: 12 })
  const frame = { t: 94, p: [attack, target], shots: [] }
  const hit = { id: 8, shot: 7, t: 90, i: 0, k: 'body', move: 'cleave', x: 0, y: 1, loss: 26 } as const
  const before = JSON.stringify(frame)
  const held = impactPose(frame, [hit])
  assert.equal(held.p[0].age, 14)
  assert.equal(held.p[1].hit, 16)
  assert.equal(held.shots, frame.shots)
  assert.equal(impactPose(frame, [{ ...hit, move: 'jab', loss: 16 }]), frame)
  assert.equal(impactPose(frame, [{ ...hit, shot: 99 }]).p[0], attack)
  assert.equal(impactPose({ ...frame, t: 100 }, [hit]).p[0], attack)
  assert.equal(impactPose(frame, [hit], 0), frame)
  const lift: Cue = { ...hit, move: 'jab', launch: true, loss: 11 }
  const fracture: Cue = { ...hit, broken: true }
  const guard: Cue = { ...hit, k: 'block', loss: undefined }
  const parry: Cue = { ...guard, defense: 'parry' }
  const clash: Cue = { ...guard, defense: 'clash' }
  const light: Cue = { ...hit, move: 'stab', loss: 7 }
  const shot: Cue = { ...hit, move: undefined, loss: 6, series: 1 }
  const chase: Cue = { ...hit, move: 'jab', aerial: true }
  const cues: Cue[] = [
    hit,
    light,
    guard,
    parry,
    clash,
    fracture,
    lift,
    chase,
    shot,
    { ...hit, release: true },
  ]
  assert.deepEqual(['0', '1', '2', 'bad', undefined].map(intensity), [0, 1, 2, 1, 1])
  assert(feedback(parry).force > feedback(guard).force && feedback(clash).tint !== feedback(parry).tint)
  assert(feedback(fracture).force > feedback(hit).force && feedback(hit).force > feedback(light).force)
  assert.deepEqual(
    [lift, chase, hit, fracture, light].map((e) => feedback(e).hold),
    [2, 3, 4, 5, 0]
  )
  assert.equal(impactPose(frame, [lift]).p[0].age, 16.3125)
  assert.equal(impactPose(frame, [hit, { ...light, t: 92 }]), frame)
  assert.equal(cameraBeat([hit, light], 92, 1).event, hit)
  assert.deepEqual(cameraBeat([shot, shot, shot], 92, 1), cameraBeat([shot], 92, 1))
  assert.equal(cameraBeat([hit], 89, 2).event, undefined)
  assert(cameraBeat([hit], 92, 2).zoom > cameraBeat([hit], 92, 1).zoom)
  assert.equal(cameraBeat([hit], 92, 1).x, -cameraBeat([{ ...hit, direction: -1 }], 92, 1).x)
  for (const e of cues) {
    const still = cameraBeat([e], 92, 0)
    assert(still.x === 0 && still.y === 0 && still.zoom === 1)
    const done = cameraBeat([e], 106, 2)
    assert(done.x === 0 && done.y === 0 && done.zoom === 1)
    const peak = cameraBeat([e], 92, 2)
    assert(Math.abs(peak.x) < 0.26 && Math.abs(peak.y) < 0.18 && peak.zoom <= 1.08)
    assert.deepEqual(cameraBeat([e], 92, 2), peak)
  }
  // Check the paths with a strict drawing context. No retained state should
  // survive a rewind, a weapon switch or the end of a flash.
  function draw(setting: number, level: number) {
    let depth = 0,
      calls = 0
    const finite = (...args: unknown[]) => {
      assert(args.every((x) => typeof x !== 'number' || Number.isFinite(x)))
      calls++
    }
    const ink = new Proxy(
      { globalAlpha: 1 },
      {
        get: (o, k) => {
          if (k === 'globalAlpha') return o.globalAlpha
          if (k === 'save') return () => depth++
          if (k === 'restore') return () => assert(--depth >= 0)
          if (String(k).endsWith('Gradient'))
            return (...args: unknown[]) => {
              finite(...args)
              return { addColorStop: finite }
            }
          return finite
        },
      }
    ) as CanvasRenderingContext2D
    for (const d of [-1, 1]) {
      for (const e of cues)
        for (const fraction of [0, 0.13, 0.46, 1])
          collision(ink, e, 50, 80, fraction, 140, maps[0], heroes[5], d, level, false, setting)
      edgeLight(ink, { ...attack, actionDir: d, age: 22 }, [d * 130, 20], [0, 50], level, setting)
      for (const w of ['spear', 'knife', 'bow'] as const)
        wake(ink, w, 15, (t) => [t * 800 * d, t * t * 120], level, setting)
    }
    assert.equal(depth, 0)
    return calls
  }
  assert(draw(0, 1) < draw(1, 2))
  assert(draw(2, 3) > draw(1, 2))
  assert.equal(JSON.stringify(frame), before)
  for (const weapon of ['spear', 'knife', 'bow'] as const) {
    // A trail must never draw behind the release position.
    const times: number[] = []
    const c = new Proxy(
      {},
      { get: (_, name) => (String(name).endsWith('Gradient') ? () => ({ addColorStop() {} }) : () => {}) }
    ) as CanvasRenderingContext2D
    wake(
      c,
      weapon,
      1,
      (t) => {
        times.push(t)
        return [t * 1200, 0]
      },
      1
    )
    assert.equal(Math.min(...times), -1 / 60)
    assert.equal(Math.max(...times), 0)
  }
}

const engine = new NullEngine()
let facialChecks = 0,
  maxDrift = 0
let draws = 0,
  maxLengthError = 0,
  maxSlip = 0,
  maxSeekError = 0,
  minFlex = Infinity,
  checkedLayers = 0
for (const [i, h] of heroes.entries()) {
  const map = maps[i % maps.length],
    scene = new Scene(engine)
  const actor = model(scene, new TransformNode('world', scene), h, i % 2)
  const all = actor.root.getChildMeshes()
  const hand = all.find((m) => m.name === 'hand')!.parent as TransformNode
  const strings = all.filter((m) => m.name === 'bowstring')
  const layers = all.filter((m) => ['bow', 'coat', 'streamers', 'silk', 'hair', 'wisps'].includes(m.name))
  assert.equal(strings.length, 2)
  const vertices = () => layers.map((m) => Float32Array.from(m.getVerticesData('position')!))
  for (const d of [-1, 1]) {
    const p = fighter(map, h.id, d, ['bow', 'saber'])
    p.x = -d * 1.17
    p.y = ground(map, p.x)
    p.angle = 11
    function sample() {
      actor.update(p, 120, 0, 0, map)
      actor.drape(120, map)
    }
    let base = 0
    for (const charge of [0, 11, 22, 33, 44]) {
      p.charge = charge
      sample()
      const len = strings.reduce((n, m) => n + m.scaling.x, 0)
      maxLengthError = Math.max(maxLengthError, Math.abs(len - 2 * Math.hypot(0.81, 0.15)))
      const middle = Vector3.TransformCoordinates(V(), hand.computeWorldMatrix(true))
      if (charge)
        for (const s of strings) {
          const at = Vector3.TransformCoordinates(V(-0.5), s.computeWorldMatrix(true))
          maxSlip = Math.max(maxSlip, Vector3.Distance(at, middle))
        }
      const span = Vector3.Distance(
        ...(strings.map((m) => Vector3.TransformCoordinates(V(0.5), m.computeWorldMatrix(true))) as [
          Vector3,
          Vector3,
        ])
      )
      if (!charge) base = span
      if (charge === 44) minFlex = Math.min(minFlex, base - span)
      draws++
    }
    const skin = all.find((m) => m.name === 'skin')!
    const ref = Float32Array.from(skin.getVerticesData('position')!)
    for (const wound of ['head', 'body', 'leg', 'arm'] as const) {
      actor.update({ ...p, hit: 12, wound }, 120, 0.081, 0, map)
      const hurt = skin.getVerticesData('position')!
      assert(hurt.some((v, j) => Math.abs(v - ref[j]) > 0.001))
      actor.update({ ...p, hit: 0, wound }, 120, 0.89, 0, map)
      sample()
      const reset = skin.getVerticesData('position')!
      for (let j = 0; j < reset.length; j++) maxDrift = Math.max(maxDrift, Math.abs(reset[j] - ref[j]))
      facialChecks++
    }
    const before = vertices()
    p.roll = 12
    sample()
    p.roll = 0
    sample()
    vertices().forEach((v, i) => {
      assert.equal(v.length, before[i].length)
      for (let j = 0; j < v.length; j++) maxSeekError = Math.max(maxSeekError, Math.abs(v[j] - before[i][j]))
      checkedLayers++
    })
  }
  scene.dispose()
}
engine.dispose()
const s = create(
  'track',
  ['qinghe', 'kane'],
  [
    ['saber', 'bow'],
    ['saber', 'bow'],
  ]
)
s.phase = 'fight'
s.dents = 2
s.p.forEach((p, i) => {
  p.x = i ? 0.45 : -0.45
  p.y = ground(arena(s.map), p.x)
})
let peak = 0,
  blockedAt = -1,
  minPoseAge = Infinity,
  held = 0
for (let i = 0; i < 5 + moves.slash.end; i++) {
  tick(s, [
    { ...idle(), down: i < 4 },
    { ...idle(), alt: true },
  ])
  const [a, b] = s.p
  if (i >= 4) assert.equal(!!a.action, i < 4 + moves.slash.end)
  if (a.action && a.stoppedAt >= 0) {
    const pose = performed(a)
    assert(pose.age <= a.stoppedAt)
    assert(a.age < moves[a.strike].end)
    blockedAt = a.stoppedAt
    if (pose.age === blockedAt) held++
    minPoseAge = Math.min(minPoseAge, pose.age)
  }
  peak = Math.max(peak, braceImpulse(b))
}
const blocks = s.events.filter((e) => e.k === 'block').length
assert(maxDrift < 1e-6)
console.log({
  facialChecks,
  maxDrift,
  draws,
  maxLengthError,
  maxSlip,
  minFlex,
  checkedLayers,
  maxSeekError,
  peak,
  blockedAt,
  minPoseAge,
  held,
  blocks,
})
assert.equal(blocks, 1)
assert.equal(s.p[1].hp, 100)
assert.equal(s.p[0].action, 0)
assert.equal(braceImpulse(s.p[1]), 0)
assert(peak > 0.35 && held >= 2 && minPoseAge < 1 && blockedAt > 0)
assert(maxSeekError < 1e-5 && checkedLayers > 20)
assert(maxSlip < 1e-5 && minFlex > 0.05 && maxLengthError < 0.0001)
