import { clash } from '../src/clash'
import assert from 'node:assert/strict'
import { exhibitions, Exhibition, practiceMatch, practiceInput } from '../src/showcase'
import { heroes, maps } from '../src/catalog'
import { tick, Frame, snapshot, REPLAY, fighter } from '../src/game'
import { combatPose, previewData } from '../src/combat'
import { contact, replayClock, replayFrame } from '../src/replay'
import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { model } from '../src/models'
import { attachCast } from '../src/cast'
import { existsSync, readFileSync } from 'node:fs'
import { takes } from '../src/combat.generated'
const file = 'originals/evaluation/slash.json'
const preview = existsSync(file) ? previewData(JSON.parse(readFileSync(file, 'utf8'))) : undefined
assert.throws(() => previewData({ heavy: [], light: [] }))
const m = maps[1]
const guard = fighter(m, 'xing', 1, ['saber', 'bow'])
guard.blockPose = 1
guard.guard = true
const steady = combatPose(guard)!
guard.braceTicks = 10
const deflection = combatPose(guard)!
assert.notDeepEqual(steady.frame.slice(21, 27), deflection.frame.slice(21, 27))
assert.deepEqual(steady.frame.slice(12, 21), deflection.frame.slice(12, 21))
for (const [weapon, action] of [
  ['bow', true],
  ['knife', false],
] as const) {
  const p = fighter(m, 'yue', 1, [weapon, 'saber'])
  p.action = action ? 1 : 0
  p.charge = action ? 0 : 16
  p.age = 8
  p.strike = 'shove'
  const take = combatPose(p)
  assert(take && take.weight > 0 && take.frame.every(Number.isFinite))
}
assert.equal(takes.diagonal.length, 85)
assert.equal(takes.lowReturn.length, 50)
async function run() {
  const engine = new NullEngine()
  for (const mode of Object.keys(exhibitions) as Exhibition[]) {
    const scene = new Scene(engine),
      world = new TransformNode('stage', scene)
    const ids = mode === 'bow' ? ['yue', 'kane'] : ['kane', 'yue']
    const s = practiceMatch(mode, ids)
    const actors = ids.map((id, i) =>
      model(
        scene,
        world,
        heroes.find((h) => h.id === id)!,
        i
      )
    )
    const skins = await Promise.all(
      actors.map((a, i) =>
        attachCast(a.sockets, new Uint8Array(readFileSync('public/performers/' + ids[i] + '.glb')))
      )
    )
    const use = mode === 'duel' ? preview : undefined
    let differences = 0
    if (use) actors.forEach((a) => (a.sockets.previewCuts = use))
    const tape: Frame[] = []
    let guards = 0,
      frames = 0
    const observe = (f: Frame) => {
      for (const [i, p] of f.p.entries()) {
        if (use && p.action && p.weapon === 'saber') {
          const b = combatPose(p, use),
            c = combatPose(p)
          if (b) assert(b.frame[40] < -0.6, '空手侧的肘部应低于肩部')
          if (b && c && Math.abs(b.frame[21] - c.frame[21]) > 0.001) differences++
        }
        const a = actors[i],
          skin = skins[i]!
        a.update(p, f.t, 0, 0, m, 0, f.p[1 - i])
        a.drape(f.t, m)
        skin.skeleton.prepare(true)
        assert(skin.skeleton.getTransformMatrices(skin.visible[0])!.every(Number.isFinite))
        assert(a.eyes().asArray().every(Number.isFinite))
      }
      frames++
    }
    for (let t = 0; t < 860 && s.phase !== 'replay'; t++) {
      tick(s, practiceInput(mode, s))
      const frame = snapshot(s)
      tape.push(frame)
      if (tape.length > 155) tape.shift()
      guards += s.events.filter((e) => e.t === s.t && e.k === 'block').length
      if (t % 9 === 0) observe(frame)
    }
    assert.equal(s.phase, 'replay')
    assert.equal(s.winner, 0)
    if (mode === 'duel') {
      assert.equal(guards, 3)
      assert.equal(s.p[0].strokes, 6)
      assert.equal(s.last!.move, 'cleave')
      assert(s.p[0].hp < 100)
    }
    if (mode === 'bow') assert.equal(s.last!.weapon, 'bow')
    const sample = (wait: number) => {
      const clone = { ...s, wait }
      const { u, t, t0 } = replayClock(clone, tape)
      return replayFrame(clone, tape, u, t, t0)
    }
    if (mode === 'duel') {
      const hit = s.last!
      assert.equal(hit.k, 'head')
      // Sample the actual close-up independently of the 2D hit boxes.
      // Check the visible character's vertices, not just the guard hull.
      for (const take of preview ? [undefined, preview] : [undefined]) {
        for (const a of actors) a.sockets.previewCuts = take
        const [attacker, target] = actors
        target.update({ ...s.p[1], hit: 0 }, s.t, 0, 0, m, 0, s.p[0])
        attacker.update(s.p[0], s.t, 0, 0, m, 0, s.p[1])
        const approach = attacker.binding(s.p[0])!.hand.computeWorldMatrix(true).getTranslation()
        const point = target.contactSurface('head', hit.x, hit.y, hit.direction ?? 1, 0, approach)
        const end = sample((1 - contact) * REPLAY),
          finish = { part: 'head', point, weight: 1, tip: true }
        for (const [i, a] of actors.entries())
          a.update(end.p[i], end.t, 0, 0, m, 0, end.p[1 - i], i ? undefined : finish)
        attacker.constrain(end.p[0], target.collisionHull(false), finish)
        const handle = attacker.binding(end.p[0])!
        const hulls = actors.map((a, i) => a.collisionHull(end.p[i].guard))
        target.constrain(end.p[1], hulls[0])
        clash(
          actors.map((a, i) => a.binding(end.p[i])),
          hulls
        )
        const tip = handle.mesh.computeWorldMatrix(true).getTranslation()
        target.drape(end.t, m)
        skins[1]!.skeleton.prepare(true)
        let gap = Infinity
        for (const skin of target.sockets.skin) {
          const world = skin.computeWorldMatrix(true),
            vertices = skin.getPositionData(true, true)!
          for (const i of skin.getIndices()!) {
            const pt = Vector3.TransformCoordinates(Vector3.FromArray(vertices, i * 3), world)
            gap = Math.min(gap, Vector3.Distance(tip, pt))
          }
        }
        console.log({ slash: take ? 'local' : 'builtin', gap, miss: Vector3.Distance(tip, point) })
        assert(gap > 0.003 && gap < 0.045)
      }
    }
    const still = sample(65)
    for (const wait of [302, 193, 110, 82, 65, 45, 35, 23, 8, 65]) observe(sample(wait))
    assert.equal(s.wait, REPLAY)
    assert.deepEqual(still, sample(65))
    if (use) assert(differences >= 8, '未实际使用两段斩击')
    console.log({
      differences,
      mode,
      frames,
      ticks: s.t,
      guards,
      hits: s.hits,
      weapon: s.last!.weapon,
      part: s.last!.k,
      move: s.last!.move,
    })
    scene.dispose()
  }
  engine.dispose()
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
