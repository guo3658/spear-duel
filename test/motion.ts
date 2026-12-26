import assert from 'node:assert/strict'
import { NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { arms, moves, type Move, type Weapon } from '../src/arsenal'
import { heroes, maps, ground, arena } from '../src/catalog'
import { fitContact } from '../src/contactFrame'
import { create, fighter, idle, snapshot, tick, type Fighter } from '../src/game'
import { interpolate } from '../src/replay'
import { model } from '../src/models'

const engine = new NullEngine()
const map = maps[1]
const verbose = process.argv.includes('--trace')
const faults: string[] = []
const peaks: Record<string, number[]> = {}
for (const h of heroes) {
  const scene = new Scene(engine)
  const actor = model(scene, new TransformNode('stage', scene), h, 0)
  const { bones, hands } = actor.sockets
  // Exercise the real input transitions, including boosted projectiles
  // where the amount visibly drawn differs from the power of the shot.
  for (const w of ['spear', 'knife', 'bow', 'saber'] as const) {
    const s = create(
      'track',
      [h.id, 'kane'],
      [
        [w, 'knife'],
        ['saber', 'bow'],
      ]
    )
    s.phase = 'fight'
    const p = s.p[0]
    for (let i = 0; i < arms[w].charge; i++) tick(s, [{ ...idle(), down: true }, idle()])
    const a = snapshot(s)
    actor.update(p, s.t, 0, 0, map)
    const before = hands[0].position.add(actor.root.position)
    tick(s, [{ ...idle(), altTap: w !== 'saber' }, idle()])
    assert(p.action && !p.charge)
    assert.equal(interpolate(a, s, 0.5).p[0].charge, arms[w].charge)
    actor.update(p, s.t, 0, 0, map)
    const delta = Vector3.Distance(before, hands[0].position.add(actor.root.position))
    if (delta > 0.12) faults.push(`${h.id} ${w}: interrupted draw ${delta}`)
  }
  if (h.id === 'kane') {
    const s = create('track', [h.id, 'qinghe'])
    s.phase = 'fight'
    const p = s.p[0]
    actor.update(p, 0, 0, 0, map)
    const ready = hands[0].position.x
    tick(s, [{ ...idle(), skill: true }, idle()])
    assert(p.charge >= 30 && p.wind === 4)
    actor.update(p, 1, 0, 0, map)
    assert(hands[0].position.x >= ready, 'unprepared skill jumped to full draw')
  }
  for (const d of [1, -1]) {
    function trace(weapon: Weapon, move: Move | number, angle = 11, variant = 0) {
      const p = fighter(map, h.id, d, [weapon, 'saber'])
      p.x = 0
      p.y = ground(map, p.x)
      p.angle = angle
      p.variant = variant
      const label = `${weapon}/${move}` + (variant ? `/${variant}` : '')
      const log = verbose && h === heroes[0] && d === 1 && angle === 11
      const peaksHere = [0, 0, 0, 0]
      let prev: Vector3[] | undefined
      let tick = 0
      function frame(name: string, state: Partial<Fighter>, print = false) {
        Object.assign(p, state)
        actor.update(p, tick++, 0, 0, map)
        const joints = [hands[0], bones[3], hands[1], bones[7]].map((n) =>
          n.position.add(new Vector3(d * actor.root.position.x, actor.root.position.y - p.y, 0))
        )
        const delta = joints.map((v, i) => (prev ? Vector3.Distance(v, prev[i]) : 0))
        delta.forEach((v, i) => (peaksHere[i] = Math.max(peaksHere[i], v)))
        if (log && (print || Math.max(...delta) > 0.14))
          console.log(
            label,
            name,
            ...joints.map((v) =>
              v
                .asArray()
                .map((x) => Math.round(x * 100))
                .join(',')
            ),
            'step',
            delta.map((v) => Math.round(v * 100)).join(',')
          )
        prev = joints
        return joints
      }
      const idle = frame('idle', {}, true)
      const check = (ok: boolean, reason: string) => {
        if (!ok && faults.length < 25) faults.push(`${h.id} ${d} ${label}: ${reason}`)
      }
      if (typeof move === 'string') {
        const m = moves[move]
        const windup = move === 'cleave' ? 1 : 0
        if (windup) for (let i = 1; i <= 34; i++) frame('hold' + i, { charge: i })
        let travel = 0
        for (let age = 0; age < m.end; age++) {
          const last = prev![0]
          const [hand] = frame(
            't' + age,
            { action: 1, strike: move, age, charge: 0, windup, strokes: 1 },
            age % 4 === 0 || age === m.wind
          )
          if (move === 'jab' && age <= m.wind + m.active) {
            if (age === 0) check(Vector3.Distance(last, hand) < 0.01, 'jab did not start in guard')
            if (age < m.wind) check(hand.x > idle[0].x - 0.07, 'excessive chamber')
            travel += Vector3.Distance(last, hand)
            if (age === m.wind + m.active) {
              check(hand.x - idle[0].x > 0.4, 'missing extension')
              check(travel < Vector3.Distance(hand, idle[0]) * 1.35, 'detour before thrust')
            }
          }
        }
        frame('rest', { action: 0, windup: 0 }, true)
      } else {
        for (let i = 1; i <= move; i++) frame('hold' + i, { charge: i }, i % 10 === 0 || i === move)
        for (let wind = weapon === 'knife' ? 1 : 4; wind > 0; wind--) {
          const last = prev![0]
          const [hand] = frame('wind' + wind, { wind }, true)
          if (weapon === 'spear') check(hand.x >= last.x - 0.005, 'backtrack on release')
        }
        for (let cd = arms[weapon].cd; cd >= 0; cd--)
          frame('cd' + cd, { wind: 0, charge: 0, cd, lastDraw: move }, cd % 5 === 0 || cd === arms[weapon].cd)
      }
      const peak = (peaks[label] ??= [0, 0, 0, 0])
      peaksHere.forEach((v, i) => (peak[i] = Math.max(peak[i], v)))
      check(Math.max(...peaksHere) < (typeof move === 'string' ? 0.18 : 0.25), `joint jump ${angle}`)
    }
    trace('spear', 'jab')
    trace('knife', 'stab')
    trace('bow', 'shove')
    trace('saber', 'slash')
    trace('saber', 'cleave')
    for (const v of [1, 2, 3, 4, 5]) trace('saber', 'slash', 11, v)
    for (const w of ['spear', 'knife', 'bow'] as const)
      for (const power of [1, arms[w].charge]) for (const angle of [-32, 11, 74]) trace(w, power, angle)
  }
  scene.dispose()
}
// A contact marker used to swivel the tip across both depth lanes on the
// first hit tick, even when the hand itself followed a straight line.
const stage = new Scene(engine)
const rigs = [0, 1].map((i) => model(stage, new TransformNode('ring', stage), heroes[i], i))
let tipStep = 0
for (const i of [0, 1]) {
  const duel = create('track', [heroes[0].id, heroes[1].id])
  const floor = arena(duel.map)
  duel.phase = 'fight'
  duel.dents = 2
  for (const p of duel.p) {
    p.x = -p.d * 0.61
    p.y = ground(floor, p.x)
  }
  let last: Vector3 | undefined
  for (let n = 0; n <= moves.jab.end; n++) {
    const cmds = [idle(), idle()]
    cmds[i].altTap = n === 1
    tick(duel, cmds)
    rigs.forEach((actor, j) => actor.update(duel.p[j], n, 0, 0, floor, 0, duel.p[1 - j]))
    fitContact(rigs, duel, duel)
    const tip = rigs[i].binding(duel.p[i])!.mesh.position.clone()
    if (last) tipStep = Math.max(tipStep, Vector3.Distance(last, tip))
    last = tip
  }
  assert(duel.p[1 - i].hp < 100)
}
console.log('contact tip step', tipStep)
assert(tipStep < 0.2)
stage.dispose()
engine.dispose()
const s = create('track', ['qinghe', 'kane'])
s.phase = 'fight'
for (let i = 0; i <= moves.jab.end; i++) {
  const a = snapshot(s)
  tick(s, [{ ...idle(), altTap: i === 0 }, idle()])
  if (i === moves.jab.end) {
    assert(a.p[0].action && !s.p[0].action)
    const halfway = interpolate(a, s, 0.5).p[0]
    assert.equal(halfway.age, moves.jab.end - 0.5)
  }
}
for (const [name, peak] of Object.entries(peaks))
  console.log(
    name,
    peak.map((v) => Math.round(v * 1000))
  )
assert.deepEqual(faults, [])
