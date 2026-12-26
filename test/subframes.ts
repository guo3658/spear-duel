import { neutral } from '../src/choreography'
import { install, standard } from '../src/content'
import { record, studioFrame, filmSample } from '../editor/lab'
import { equipment, weapons } from '../src/arsenal'
import { arts } from '../src/arts'
import { schoolOf } from '../src/spirit'
import { readFileSync } from 'node:fs'
import { Mesh, MeshBuilder, NullEngine, Scene, TransformNode, Vector3 } from '@babylonjs/core'
import { attachCast } from '../src/cast'
import { create, idle, snapshot, Frame, tick } from '../src/game'
import { special } from '../src/techniques'
import { maps, actor, ground } from '../src/catalog'
import { model } from '../src/models'
import { checks, crosses, resetChecks } from './triangles'
import { practiceMatch, practiceInput } from '../src/showcase'
import { fitContact } from '../src/contactFrame'
import { interpolate, reaction, smooth, contact } from '../src/replay'
import assert from 'node:assert/strict'
import { impactPose } from '../src/weaponFX'

async function main() {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    stage = new TransformNode('stage', scene)
  const box = MeshBuilder.CreateBox('control', { size: 1 }, scene)
  const angled = MeshBuilder.CreateBox('angled', { size: 0.9 }, scene)
  angled.position.x = 0.45
  angled.rotation.z = 0.8
  assert(crosses(box, angled) && checks > 0)
  resetChecks()
  box.dispose()
  angled.dispose()
  const style = process.argv.find((a) => a.startsWith('--ultimate='))?.split('=')[1]
  const map = maps[1],
    ids = style
      ? [style, style === 'chuan' ? 'qinghe' : 'chuan']
      : process.argv.includes('--defense') ||
          process.argv.includes('--arts') ||
          process.argv.includes('--links')
        ? ['qinghe', 'chuan']
        : process.argv.includes('--studio')
          ? ['qinghe', 'lorn']
          : ['lorn', 'xing']
  const s = practiceMatch('duel', ids)
  const rigs = ids.map((id, i) => model(scene, stage, actor(id), i))
  const meshes = await Promise.all(
    rigs.map(async (a, i) => {
      const skin = await attachCast(
        a.sockets,
        new Uint8Array(readFileSync('public/performers/' + ids[i] + '.glb'))
      )
      assert(skin)
      return skin.visible.map((m) => {
        const baked = new Mesh(m.material!.name, scene)
        baked.parent = skin.pivot
        baked.setVerticesData('position', m.getVerticesData('position')!, true)
        baked.setIndices(m.getIndices()!)
        return { m, baked }
      })
    })
  )
  let pairs = 0,
    minGap = Infinity
  let samples = 0,
    contacts = 0,
    falls = 0
  const errors: Record<string, number> = {}
  function inspect(
    f: Frame,
    progress = 0,
    point?: Vector3,
    state = s,
    fallen = 1,
    amount = reaction(progress)
  ) {
    const drop = amount,
      weight = smooth((progress - 0.44) / 0.294) * (1 - smooth((progress - contact) / 0.065))
    const t = f.t + Math.max(0, progress - contact) * 324 * 0.48
    rigs.forEach((r, i) =>
      r.update(
        f.p[i],
        t,
        i === fallen ? drop : 0,
        i === fallen ? 0 : drop,
        maps.find((m) => m.id === state.map)!,
        0,
        f.p[1 - i],
        point && !i ? { part: 'head', point, weight } : undefined
      )
    )
    fitContact(rigs, f, state, !!point, weight, point)
    const grip = rigs.map((r, i) => r.binding(f.p[i]))
    const fault = (k: string) => {
      if (!errors[k])
        console.log(
          '首例',
          k,
          f.t,
          progress,
          f.p.map((a) => [a.id, a.strike, a.age, a.guard])
        )
      errors[k] = (errors[k] || 0) + 1
    }
    if (grip[0] && grip[1] && crosses(grip[0].mesh, grip[1].mesh)) fault('刀身交叉')
    for (const [i, a] of rigs.entries()) {
      const enemy = grip[1 - i]
      a.drape(
        t,
        maps.find((m) => m.id === state.map)!,
        enemy?.mesh
      )
      assert(a.eyes().asArray().every(Number.isFinite))

      a.sockets.skin[0].skeleton!.prepare(true)
      for (const { m, baked } of meshes[i]) {
        baked.updateVerticesData('position', m.getPositionData(true, true)!, true)
        if (!enemy) continue
        pairs++
        if (progress === contact && i === 1) {
          const tip = enemy.mesh.computeWorldMatrix(true).getTranslation()
          const mat = baked.computeWorldMatrix(true),
            data = baked.getVerticesData('position')!
          for (const j of baked.getIndices()!)
            minGap = Math.min(
              minGap,
              Vector3.Distance(tip, Vector3.TransformCoordinates(Vector3.FromArray(data, j * 3), mat))
            )
        }
        if (crosses(enemy.mesh, baked)) fault(f.p[i].id + '/' + baked.name)
      }
    }
    for (const { baked: left } of meshes[0])
      for (const { baked: right } of meshes[1]) {
        pairs++
        if (crosses(left, right)) fault(left.name + '-' + right.name)
      }
    samples++
  }
  if (style) {
    for (const weapon of weapons) {
      const match = create(map.id, ids, [
        [weapon, 'saber'],
        ['saber', 'spear'],
      ])
      match.phase = 'fight'
      match.dents = 2
      match.p[0].spirit = 100
      const art = schoolOf(style).forms[weapon]
      for (const p of match.p) {
        p.x = -p.d * ('shot' in art ? 2.6 : 0.65)
        p.y = ground(map, p.x)
      }
      for (let n = 0; n < 110; n++) {
        const prev = snapshot(match)
        tick(match, [{ ...idle(), ultimate: n === 0 }, idle()])
        for (const u of [0, 0.25, 0.5, 0.75]) {
          const f = interpolate(prev, match, u)
          inspect(f, 0, undefined, match)
          const held = impactPose(f, match.events, 2)
          if (held !== f) inspect(held, 0, undefined, match)
        }
        if (!match.p[0].art && !match.p[1].air && !match.p[1].hit && !match.shots.length) break
      }
      console.log(style, weapon, art.name, { samples, pairs, errors })
      assert(match.events.some((e) => e.ultimate && e.loss))
    }
    assert.deepEqual(errors, {})
    return
  }
  if (process.argv.includes('--links')) {
    const routes: [string, string, Record<number, Partial<ReturnType<typeof idle>>>][] = [
      ['追击', 'spear', { 0: { art: 4 }, 13: { jump: true }, 20: { art: 2 } }],
      ['换刀', 'spear', { 0: { art: 4 }, 13: { swap: true }, 18: { art: 1 } }],
      ['六击', 'spear', { 0: { art: 1 }, 43: { art: 4 }, 65: { art: 1 } }],
      ['回斩', 'saber', { 0: { art: 4 }, 16: { jump: true }, 23: { art: 1 } }],
      ['弓箭', 'bow', { 0: { art: 6 }, 11: { art: 1 } }],
      ['双刀', 'knife', { 0: { art: 3 }, 23: { art: 4 }, 44: { art: 2 } }],
    ]
    for (const [name, weapon, commands] of routes) {
      const match = create(map.id, ids, [
        [weapon, 'saber'],
        ['saber', 'spear'],
      ])
      match.phase = 'fight'
      match.dents = 2
      for (const p of match.p) {
        p.x = -p.d * 0.56
        p.y = ground(map, p.x)
      }
      for (let n = 0; n < 116; n++) {
        const prev = snapshot(match)
        tick(match, [{ ...idle(), ...commands[n] }, idle()])
        for (const u of [0, 0.25, 0.5, 0.75]) {
          const frame = interpolate(prev, match, u)
          inspect(frame, 0, undefined, match)
          for (const strength of [1, 2]) {
            const held = impactPose(frame, match.events, strength)
            if (held !== frame) inspect(held, 0, undefined, match)
          }
        }
      }
      assert(match.events.some((e) => e.loss && e.depth))
      console.log(name, { samples, pairs, checks, errors })
    }
    assert.deepEqual(errors, {})
    return
  }
  if (process.argv.includes('--arts')) {
    for (const weapon of weapons) {
      for (const [i, art] of arts[weapon].entries()) {
        const match = create(map.id, ids, [
          [weapon, 'saber'],
          ['saber', 'spear'],
        ])
        match.phase = 'fight'
        match.dents = 2
        for (const p of match.p) {
          p.x = -p.d * ('shot' in art ? 2.6 : 0.54)
          p.y = ground(map, p.x)
        }
        const start = i >= 6 ? 15 : 0
        for (let n = 0; n < 95; n++) {
          const prev = snapshot(match)
          tick(match, [{ ...idle(), jump: i >= 6 && n === 0, art: n === start ? (i % 6) + 1 : 0 }, idle()])
          for (const u of [0, 0.25, 0.5, 0.75]) inspect(interpolate(prev, match, u), 0, undefined, match)
          if (n > start && match.p.every((p) => !p.art && !p.cd && !p.air && !p.hit) && !match.shots.length)
            break
        }
        console.log(art.name, { samples, pairs, checks, errors })
      }
    }
    assert.deepEqual(errors, {})
    return
  }
  if (process.argv.includes('--defense')) {
    for (const mode of ['parry', 'guard', 'clash', 'evade']) {
      const match = create(map.id, ids, [
        ['spear', 'saber'],
        ['saber', 'spear'],
      ])
      match.dents = 2
      match.phase = 'fight'
      for (const p of match.p) {
        p.x = -p.d * 0.625
        p.y = ground(map, p.x)
      }
      for (let n = 0; n < 65; n++) {
        const before = snapshot(match)
        tick(match, [
          {
            ...idle(),
            defend: mode === 'guard' ? n < 16 : mode === 'parry' && n >= 7 && n <= 10,
            roll: mode === 'evade' && n === 10,
            altTap: mode === 'clash' ? n === 1 : n === 14,
          },
          { ...idle(), tap: n === 0 },
        ])
        for (const t of [0, 0.25, 0.5, 0.75]) inspect(interpolate(before, match, t), 0, undefined, match)
      }
      assert(
        match.events.some((e) =>
          mode === 'guard' ? e.k === 'block' && !e.defense : e.defense === mode || e.k === mode
        )
      )
      console.log(mode, { samples, pairs, checks, errors })
    }
    assert.deepEqual(errors, {})
    return
  }
  if (!process.argv.includes('--studio')) {
    for (let n = 0; n < 900 && s.phase !== 'replay'; n++) {
      const a = snapshot(s)
      tick(s, practiceInput('duel', s))
      if (!s.p.some((p) => p.action || p.braceTicks || p.hit)) continue
      const ts = new Set([0, 0.25, 0.5, 0.75])
      for (const e of s.events)
        if (e.t === s.t && e.move && e.k !== 'swing' && e.u !== undefined) {
          contacts++
          for (const delta of [-0.001, 0, 0.001]) ts.add(Math.min(1, Math.max(0, e.u + delta)))
        }
      for (const t of Array.from(ts).sort((a, b) => a - b)) {
        const f = interpolate(a, s, t)
        inspect(f)
        const held = impactPose(f, s.events)
        if (held !== f) inspect(held)
      }
    }
    const hit = s.last!
    rigs[1].update({ ...s.p[1], hit: 0 }, s.t, 0, 0, map, 0, s.p[0])
    rigs[0].update(s.p[0], s.t, 0, 0, map, 0, s.p[1])
    const approach = rigs[0].binding(s.p[0])!.hand.computeWorldMatrix(true).getTranslation()
    const target = rigs[1].contactSurface('head', hit.x, hit.y, hit.direction ?? 1, 0, approach)
    for (let j = 0; j <= 330; j++) {
      inspect(snapshot(s), Math.min(1, contact + j / 1296), target)
      falls++
    }
    console.log({ ids, samples, contacts, falls, pairs, minGap, checks, errors })
    // Exercise close staggered attacks and their recovery at minimum separation.
    const close = practiceMatch('duel', ids)
    for (const [i, p] of close.p.entries()) {
      const form = special(p.id, 'saber')
      p.x = i ? 0.445 : -0.445
      p.y = ground(map, p.x)
      p.strike = i ? 'slash' : 'cleave'
      p.action = 300 + i
      p.strokes = 1
      p.variant = form.variant
      p.arc = form.arc
      p.actionDir = p.d
      p.tech = form.name
    }
    for (const dist of [0.88, 0.89, 0.95, 1.02, 1.08, 1.17, 1.31])
      for (let j = 0; j < 100; j++) {
        close.p.forEach((p, i) => {
          p.x = (i ? 0.5 : -0.5) * dist
          p.y = ground(map, p.x)
        })
        close.p[0].age = 6 + j / 4
        close.p[1].age = 3 + j / 4
        inspect(snapshot(close))
      }
    console.log('含贴身专属交锋', { samples, pairs, checks, errors })
    assert(pairs > 10000 && minGap < 0.045)
    assert.equal(s.phase, 'replay')
  }
  for (const kind of ['连招', '格挡反击', '交锋', '受击倒地']) {
    const tape = record(
      equipment.saber,
      ids[0],
      ids[1],
      process.argv.includes('--studio')
        ? kind === '连招'
          ? 1.33
          : kind === '交锋'
            ? 1
            : 1.08
        : kind === '交锋'
          ? 0.88
          : 1.29,
      false,
      1,
      kind
    )
    const limit = kind === '连招' ? 150 : kind === '受击倒地' ? 114 : 75
    for (let t = 0; t < limit; t += 0.25) {
      const { frame, fall } = studioFrame(tape, t)
      inspect(frame, 0, undefined, frame, 0, fall)
    }
    console.log(kind, { samples, pairs, checks, errors })
  }
  if (process.argv.includes('--studio')) {
    const book = structuredClone(standard)
    book.skills['qinghe/saber'].motion = {
      cleave: [{ ...neutral(35), bones: { leftforearm: [-0.025, 0.016, 0, 0, 0, 0.04] } }],
      slash: [{ ...neutral(32), bones: { leftforearm: [-0.054, 0.03, 0.003, 0, 0, 0] } }],
    }
    book.skills['lorn/saber'].motion = {
      fall: [{ ...neutral(30), bones: { head: [0, 0.003, 0, 0, 0.045, 0] } }],
      slash: [{ ...neutral(40), bones: { spine1: [0.002, 0, 0, 0.02, 0, 0] } }],
    }
    install(book)
    const exchange = record(equipment.saber, ids[0], ids[1], 1.33, false, 1, '双人连招')
    for (let t = 0; t < 150; t += 0.25) {
      const { frame } = studioFrame(exchange, t)
      inspect(frame, 0, undefined, frame)
    }
    console.log('双方改姿势后连招', { samples, pairs, checks, errors })
    const movie = record(equipment.saber, ids[0], ids[1], 1.08, false, 1, '受击倒地', 'saber', 1)
    const end = movie[150],
      last = end.last!,
      arena = maps.find((m) => m.id === end.map)!
    assert.equal(last.i, 0)
    rigs[1].update({ ...end.p[1], hit: 0 }, end.t, 0, 0, arena, 0, end.p[0])
    rigs[0].update(end.p[0], end.t, 0, 0, arena, 0, end.p[1])
    const from = rigs[0].binding(end.p[0])!.hand.computeWorldMatrix(true).getTranslation()
    const aim = rigs[1].contactSurface(
      last.k as 'head' | 'body' | 'arm' | 'leg',
      last.x,
      last.y,
      last.direction ?? 1,
      0,
      from
    )
    for (let j = 0; j <= 600; j++) {
      const { state, frame } = filmSample(movie, j / 4)!
      inspect(frame, j / 600, j / 600 > 0.44 ? aim : undefined, state, 1)
    }
    console.log('终结电影逐帧', { samples, pairs, checks, errors })
  }
  assert(pairs > 10000)
  scene.dispose()
  engine.dispose()
  assert(samples >= 1656)
  assert.deepEqual(errors, {})
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
