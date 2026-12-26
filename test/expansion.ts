import assert from 'node:assert/strict'
import { create, idle, tick, Input, Match, next, snapshot, robot, predict } from '../src/game'
import { linkFrames, maxStrikes } from '../src/links'
import { heroes, maps, arena, ground, version } from '../src/catalog'
import { earn, schoolOf, ultimate } from '../src/spirit'
import { weapons, Kit, halfWidth, arms } from '../src/arsenal'
import { emptyProgress, levels, endless, settle, readProgress } from '../src/campaign'
import { Room } from '../src/room'
import { replayClock, replayFrame } from '../src/replay'
import { sparring } from '../src/showcase'
import { arts, command } from '../src/arts'
import { fieldAt, grounds, warning, pulseGap, fieldHint } from '../src/grounds'
const pair = ['qinghe', 'kane']
const fresh = (kit: Kit = ['spear', 'saber'], id = 'track', other: Kit = ['saber', 'bow']) => {
  const s = create(id, pair, [kit, other])
  s.phase = 'fight'
  return s
}
function step(s: Match, a: Partial<Input> = {}, b: Partial<Input> = {}, times = 1) {
  for (let i = 0; i < times; i++)
    tick(s, [
      { ...idle(), ...a },
      { ...idle(), ...b },
    ])
}
function set(s: Match, x: number, y: number, d = 1) {
  for (const [idx, p] of s.p.entries()) {
    p.x = idx ? y : x
    p.d = idx ? -d : d
    p.y = ground(arena(s.map), p.x)
  }
}
{
  const forms = heroes.map((h) => schoolOf(h.id))
  assert.equal(new Set(forms.map((f) => f.title)).size, 10)
  assert.equal(new Set(forms.map((f) => f.forms.spear.name)).size, 10)
  heroes.push({ ...heroes[3], id: 'custom', baseId: 'xing' })
  assert.equal(schoolOf('custom'), schoolOf('xing'))
  heroes.pop()
  const scenarios = [
    { launch: true },
    { move: undefined },
    { k: 'block', loss: undefined, defense: 'parry' },
    { strikes: 2 },
    { k: 'evade', loss: undefined },
    { depth: 1 },
    { k: 'head' },
    { k: 'block', loss: undefined },
    { k: 'arm' },
    { loss: 21 },
  ] as const
  for (const [index, hero] of heroes.entries()) {
    const p = fresh().p[0]
    p.id = hero.id
    const e = {
      id: 1,
      t: 1,
      i: 0,
      x: 0,
      y: 0,
      k: 'body' as const,
      loss: 10,
      move: 'jab' as const,
      ...scenarios[index],
    }
    earn(p, e)
    const bonus = schoolOf(hero.id).reward(e)
    assert(bonus > 0, hero.id)
    assert.equal(p.spirit, bonus + (e.loss ? 7 + Math.ceil(e.loss * 1.4) : index === 7 ? 14 : 32))
    for (const d of [-1, 1])
      for (const w of weapons) {
        const s = fresh([w, 'saber'])
        s.dents = 2
        const form = schoolOf(hero.id).forms[w]
        const x = 'cuts' in form ? 0.65 : 2.6
        set(s, -x * d, x * d, d)
        const [a, b] = s.p
        a.id = hero.id
        a.spirit = 99
        step(s, { art: ultimate, ultimate: true })
        assert(!a.art && a.spirit === 99)
        a.spirit = 100
        a.rd = a.skillCd = 70
        a.posture = 34
        const before = structuredClone(s)
        const local = predict(s, 0, { ...idle(), ultimate: true }, 44)
        assert.equal(local.p[0].tech, form.name)
        assert.deepEqual(s, before)
        step(s, { ultimate: true })
        assert.equal(a.spirit, 0)
        assert.equal(a.art, ultimate)
        assert.equal(a.tech, form.name)
        if (hero.id === 'ilay') assert.equal(a.posture, 100)
        if (hero.id === 'lan') assert.equal(a.rd, 0)
        if (hero.id === 'chuan') assert.equal(a.skillCd, 0)
        step(s, { ultimate: true }, {}, 120)
        const hits = s.events.filter((e) => e.loss)
        const label = [hero.id, w, d].join('/')
        assert(hits.length > 0, label)
        assert(
          hits.every((e) => e.ultimate && e.tech === form.name),
          label
        )
        assert.equal(s.attacks[0], 'cuts' in form ? form.cuts.length : form.shot.spread.length, label)
        assert.equal(a.spirit, 0, label)
        assert.equal(b.spirit, 100 - b.hp, label)
        assert.equal(hits.at(-1)?.total, 100 - b.hp, label)
        assert(b.hp >= 50 && b.hp < 100, label)
        assert(!a.art && !a.action && !a.drawing && !a.tech && !a.cd, label)
      }
  }
  const make = () => {
    const s = fresh()
    set(s, -0.65, 0.65)
    s.dents = 2
    s.p[0].spirit = 100
    return s
  }
  for (const c of [
    { jump: true },
    { roll: true },
    { defend: true },
    { cancel: true },
    { swap: true },
    { down: true },
    { aiming: true },
  ]) {
    const s = make()
    step(s, { ...c, ultimate: true })
    assert.equal(s.p[0].spirit, 100)
    assert(!s.events.some((e) => e.ultimate))
  }
  const chase = make()
  step(chase, { ultimate: true })
  step(chase, {}, {}, 34)
  assert(chase.p[0].lifted && chase.p[0].link)
  step(chase, { jump: true })
  step(chase, {}, {}, 5)
  step(chase, { art: 2 })
  step(chase, {}, {}, 19)
  assert(chase.events.some((e) => e.aerial && e.depth === 1 && e.strikes === 3 && e.total === 33))
  assert(chase.p[0].spirit > 0)
  const real = make()
  real.p[0].spirit = 0
  step(real, { art: 4 })
  step(real, {}, {}, 12)
  assert.equal(real.events.find((e) => e.launch)?.bonus, 20)
  step(real, { jump: true })
  step(real, {}, {}, 6)
  step(real, { art: 2 })
  step(real, {}, {}, 45)
  assert.equal(real.p[0].spirit, 100)
  step(real, { ultimate: true })
  assert.equal(real.p[0].art, ultimate)
  const spar = make()
  spar.p[1].spirit = 100
  const ai = robot(() => 0.5, 8)
  for (let n = 0; n < 85; n++) tick(spar, [idle(), ai(spar)])
  assert(spar.events.some((e) => e.ultimate && e.i === 1 && e.loss))
  assert.equal(spar.p[1].spirit, 0)
  const parry = make()
  parry.p[1].id = 'ilay'
  step(parry, { ultimate: true })
  step(parry, {}, {}, 3)
  step(parry, {}, { defend: true }, 30)
  assert.equal(parry.p[1].hp, 100)
  assert.equal(parry.p[1].spirit, 68)
  assert.equal(parry.attacks[0], 1)
  assert.equal(parry.p[0].spirit, 0)
  const cancel = fresh(['bow', 'knife'])
  cancel.p[0].spirit = 100
  step(cancel, { ultimate: true })
  step(cancel, { roll: true })
  step(cancel, {}, {}, 60)
  assert(!cancel.p[0].spirit && !cancel.attacks[0])
  const room = new Room('SPIRIT', 'track', 0)
  room.join('A', 0)
  room.join('B', 0)
  const s = (room.state = make())
  room.control(0, 1, 1, 0, { ...idle(), art: 9 })
  room.step(16)
  assert(!s.p[0].art)
  room.control(0, 2, 1, 0, { ...idle(), ultimate: true })
  room.control(0, 3, 1, 0, idle())
  room.step(32)
  assert.equal(s.p[0].art, ultimate)
  assert(!s.p[0].spirit && !room.slots[0].input.ultimate)
  room.disconnect(1, 40)
  room.join('B', 50)
  for (let i = 0; i < 195; i++) room.step(50 + 16 * i)
  assert.equal(s.attacks[0], 2)
  assert.equal(s.p[0].spirit, 0)
  const end = make()
  end.p[1].hp = 15
  step(end, { ultimate: true })
  step(end, {}, {}, 32)
  assert(end.phase === 'replay' && end.last?.ultimate)
  next(end)
  assert(end.p.every((p) => p.spirit === 0))
  console.log(
    '10 schools, 80 directional casts, meter, parry, pursuit, cancellation, prediction, room and replay passed'
  )
}
for (const d of [1, -1]) {
  const setup = (w: Kit[0] = 'spear', dist = 1.12) => {
    const s = fresh([w, w === 'saber' ? 'spear' : 'saber'])
    s.dents = 2
    set(s, (-d * dist) / 2, (d * dist) / 2, d)
    return s
  }
  function sequence(s: Match, commands: Record<number, Partial<Input>>, n = 95) {
    for (let j = 0; j < n && s.phase === 'fight'; j++) step(s, commands[j])
    return s.events.filter((e) => e.loss)
  }
  const lifted = setup()
  const hits = sequence(lifted, { 0: { art: 4 }, 13: { jump: true }, 20: { art: 2 } })
  assert.equal(hits.length, 2)
  assert(hits[0].launch && hits[1].aerial)
  assert.equal(hits[1].depth, 1)
  assert.equal(hits[1].total, 100 - lifted.p[1].hp)
  assert.equal(hits[0].series, hits[1].series)
  assert.equal(lifted.p[0].best, 2)
  assert(lifted.events.some((e) => e.k === 'jump' && e.t < 28))
  const swap = setup()
  const switchHits = sequence(swap, { 0: { art: 4 }, 13: { swap: true }, 18: { art: 1 } })
  assert.equal(switchHits.length, 3)
  assert.equal(switchHits[2].strikes, 3)
  assert.equal(switchHits[1].weapon, 'saber')
  assert.equal(switchHits[1].started! - swap.events.find((e) => e.k === 'swap')!.t, 6)
  const bow = sequence(setup('bow'), { 0: { art: 6 }, 11: { art: 1 } })
  assert(bow[1].aerial && bow[1].strikes === 2)
  const knives = sequence(setup('knife'), { 0: { art: 3 }, 23: { art: 4 }, 44: { art: 2 } })
  assert.equal(knives.at(-1)!.strikes, 5)
  const fan = sequence(setup('knife'), { 0: { art: 3 }, 28: { jump: true }, 34: { art: 2 } })
  assert.equal(fan.length, 5)
  assert(fan.slice(2).every((e) => e.depth === 1 && e.aerial && e.tech === '天女散花'))
  const end = setup()
  end.p[1].hp = hits[0].loss! + 1
  sequence(end, { 0: { art: 4 }, 13: { jump: true }, 20: { art: 2 } })
  assert.equal(end.phase, 'replay')
  assert(end.last?.aerial && end.last.loss === 1 && end.last.total === hits[0].loss! + 1)
  next(end)
  assert(end.p.every((p) => !p.best && !p.escape && !p.depth && !p.link))
  const timeout = setup()
  sequence(timeout, { 0: { art: 4 } }, 10 + linkFrames)
  assert(!timeout.p[0].link)
  const freshHits = sequence(timeout, { 0: { art: 3 } })
  assert.equal(freshHits[1].strikes, 1)
  assert.equal(freshHits[1].depth, 0)
  const stop = setup()
  sequence(stop, { 0: { art: 4 }, 11: { jump: true, art: 2 }, 12: { cancel: true } })
  assert.equal(stop.attacks[0], 1)
  assert(!stop.events.some((e) => e.k === 'jump'))
  const guarded = setup()
  step(guarded, { art: 4 }, { defend: true })
  step(guarded, {}, { defend: true }, 11)
  assert(!guarded.p[0].link)
  step(guarded, { art: 1 })
  step(guarded, {}, {}, 31)
  assert.equal(guarded.attacks[0], 1)
  const miss = setup('spear', 4)
  sequence(miss, { 0: { art: 4 }, 14: { art: 1 } })
  assert.equal(miss.attacks[0], 1)
  assert.equal(miss.hits[0], 0)
  const cut = setup()
  const cap = sequence(cut, { 0: { art: 1 }, 43: { art: 4 }, 65: { art: 1 } }, 93)
  assert.equal(cap.length, maxStrikes)
  assert(cap.at(-1)!.release && cut.p[1].escape === 24 && !cut.p[0].link)
  assert.equal(cap[3].depth, 1)
  assert.equal(cap[4].depth, 2)
  assert.equal(cap.filter((e) => e.launch).length, 1)
  const shot = () =>
    cut.shots.push({
      id: ++cut.serial,
      i: 0,
      x: cut.p[1].x,
      y: cut.p[1].y + 1.18,
      vx: d * 18,
      vy: 0,
      t: cut.t,
      near: false,
      weapon: 'knife',
    })
  shot()
  step(cut)
  assert.equal(cut.hits[0], 6)
  step(cut, {}, {}, 23)
  assert.equal(cut.p[1].escape, 0)
  shot()
  step(cut)
  assert.equal(cut.hits[0], 7)
  const four = sequence(setup(), { 0: { art: 1 }, 9: { art: 4 }, 30: { art: 1 }, 47: { art: 3 } }, 70)
  assert.equal(four.length, 4)
  assert(four[3].release && four[3].depth === 3)
  const scaled = setup()
  sequence(scaled, { 0: { art: 1 }, 9: { art: 4 }, 30: { art: 1 }, 47: { art: 3 } }, 52)
  const thrust = arts.spear[2]
  assert('cuts' in thrust && scaled.p[0].power === thrust.cuts[0].power * 0.55)
  const room = new Room('COMBO', 'track', 0)
  room.join('A', 0)
  room.join('B', 0)
  room.state = setup()
  const s = room.state
  sequence(s, { 0: { art: 4 } }, 10)
  assert.equal(s.p[0].link, linkFrames)
  const f = snapshot(s)
  const local = predict(s, 0, { ...idle(), jump: true, art: 2 }, 40)
  assert.deepEqual(snapshot(s), f)
  assert(local.p[0].pendingJump && local.p[0].pendingArt === 2)
  room.control(0, 1, s.round, s.sd, { ...idle(), jump: true, art: 2 })
  room.step(100)
  assert(s.p[0].pendingJump)
  room.disconnect(0, 120)
  assert(!s.p[0].pendingArt && !s.p[0].pendingJump && !s.p[0].link)
}
console.log('Hit confirms, launch pursuit, swap, damage scaling, six hits, protection and disconnect passed')
for (const d of [1, -1]) {
  for (const w of weapons) {
    assert.equal(new Set(arts[w].map((a) => a.name)).size, 8)
    for (const [j, art] of arts[w].entries()) {
      const dist = 'shot' in art ? 5.2 : 0.96
      const s = fresh([w, 'saber'])
      set(s, (-d * dist) / 2, (d * dist) / 2, d)
      s.dents = 2
      const id = command(1 + (j % 2), j < 2 || j >= 6 ? 0 : j < 4 ? d : -d, d)
      if (j >= 6) {
        step(s, { jump: true })
        step(s, {}, {}, 14)
      }
      step(s, { art: id })
      assert.equal(s.p[0].tech, art.name)
      const trace = [snapshot(s)]
      for (let i = 0; i < 105; i++) {
        step(s)
        trace.push(snapshot(s))
      }
      const hits = s.events.filter((e) => e.loss && e.tech === art.name)
      assert(hits.length, 'miss: ' + art.name + ' ' + d)
      assert.equal(hits.at(-1)?.strikes, hits.length)
      assert.equal(hits.at(-1)?.total, 100 - s.p[1].hp)
      assert.equal(s.attacks[0], 'cuts' in art ? art.cuts.length : art.shot.spread.length)
      if ('cuts' in art) {
        assert.equal(hits.length, art.cuts.length, art.name)
        if (art.cuts.some((c) => c.lift)) assert(trace.some((f) => f.p[1].vy > 0))
      }
      assert(!s.p[0].art && !s.p[0].drawing && !s.p[0].tech)
      assert(!s.p.some((p) => p.air || p.action || p.wind || p.cd))
    }
  }
}
{
  const s = fresh()
  set(s, -0.56, 0.56)
  s.dents = 2
  step(s, { art: 1 }, { defend: true })
  step(s, {}, { defend: true }, 72)
  assert.equal(s.attacks[0], 1)
  assert.equal(s.p[1].hp, 100)
  const b = fresh(['bow', 'knife'])
  step(b, { art: 2 })
  step(b, { roll: true })
  step(b, {}, {}, 60)
  assert(!b.p[0].art && !b.p[0].charge && !b.attacks[0])
  for (const bad of [-1, 0, 0.1, 7, 8, NaN, Infinity]) step(b, { art: bad })
  assert(!b.p[0].art)
  for (const w of weapons) {
    const finish = fresh([w, 'saber'])
    const dist = w === 'bow' || w === 'knife' ? 4 : 1
    set(finish, -dist / 2, dist / 2)
    finish.dents = 2
    finish.p[1].hp = w === 'spear' ? 18 : 1
    const tape = [snapshot(finish)]
    for (let j = 0; j < 90 && finish.phase === 'fight'; j++) {
      step(finish, { art: j === 0 ? (w === 'bow' ? 4 : w === 'knife' ? 2 : 1) : 0 })
      tape.push(snapshot(finish))
    }
    assert.equal(finish.phase, 'replay')
    assert.equal(finish.last?.strikes, w === 'spear' ? 3 : 1)
    assert.equal(finish.last?.total, w === 'spear' ? 18 : 1)
    assert(tape.some((f) => f.t === finish.last?.started || Math.abs(f.t - finish.last!.started!) < 1e-6))
    for (const wait of [295, 221, 126, 75, 2]) {
      finish.wait = wait
      const { u, t, t0 } = replayClock(finish, tape)
      const f = replayFrame(finish, tape, u, t, t0)
      assert(Number.isFinite(f.t) && f.p.every((a) => Number.isFinite(a.x + a.y + a.age)))
    }
  }
  for (const defense of ['roll', 'parry']) {
    const volley = fresh(['bow', 'saber'])
    set(volley, -1.5, 1.5)
    volley.dents = 2
    step(volley, { art: 4 })
    step(volley, {}, {}, 20)
    step(volley, {}, defense === 'roll' ? { roll: true } : { defend: true }, 5)
    step(volley, {}, {}, 14)
    assert.equal(volley.p[1].hp, 100)
    assert.equal(volley.events.filter((e) => e.defense === 'parry' || e.k === 'evade').length, 1)
    assert(volley.p[1].opening)
  }
}
console.log('32 directional techniques in both directions, interrupted chains and cancelled volleys passed')
{
  const s = fresh()
  set(s, -2.15, 2.15)
  s.dents = 2
  const partner = sparring(() => 0.6)
  for (let i = 0; i < 90; i++) step(s, { art: i === 36 ? 1 : 0 }, partner(s))
  assert.equal(s.hits[0], 3)
  assert.equal(s.p[0].hp, 100)
  const bow = fresh(['bow', 'saber'])
  set(bow, -2, 2)
  bow.dents = 2
  step(bow, { jump: true })
  step(bow, {}, {}, 14)
  step(bow, { art: 2 })
  step(bow, {}, {}, 16)
  const angle = bow.p[0].angle
  assert(angle < 0 && bow.shots.length === 3)
  step(bow, {}, {}, 4)
  assert.equal(bow.p[0].angle, angle)
}
for (const d of [1, -1]) {
  const duel = (gap = 1.25) => {
    const s = fresh()
    s.dents = 2
    set(s, (-d * gap) / 2, (d * gap) / 2, d)
    return s
  }
  for (const early of [0, 5, 6]) {
    const s = duel()
    step(s, {}, { tap: true })
    step(s, {}, {}, 9 - early)
    step(s, { defend: true }, {}, early + 1)
    const [a, b] = s.p
    assert.equal(a.hp, 100)
    const block = s.events.find((e) => e.k === 'block')
    assert(block && block.weapon === 'spear')
    assert.equal(block.defense === 'parry', early < 6)
    assert.equal(b.guardBreak, early < 6 ? 24 : 0)
    assert.equal(a.posture, early < 6 ? 100 : 71)
    step(s, { altTap: true })
    step(s, {}, {}, 23)
    assert(b.hp < 100)
    assert.equal(
      s.events.some((e) => e.tech === '回身反刺'),
      early < 6
    )
  }
  const broken = duel()
  step(broken, { defend: true }, { down: true }, 24)
  step(broken, { defend: true }, {}, 20)
  assert(broken.p[0].hp < 100 && broken.p[0].guardBreak && !broken.p[0].posture)
  step(broken, { roll: true, swap: true, altTap: true })
  assert(!broken.p[0].roll && !broken.p[0].switching && !broken.p[0].action)
  step(broken, {}, {}, 50)
  assert(broken.p[0].posture >= 55 && !broken.p[0].guardBreak)
  const tired = duel()
  step(tired, { defend: true }, {}, 224)
  assert(tired.events.some((e) => e.k === 'break') && !tired.p[0].guard)
  const dodge = duel()
  step(dodge, {}, { tap: true })
  step(dodge, {}, {}, 9)
  step(dodge, { roll: true })
  assert(dodge.events.some((e) => e.k === 'evade') && dodge.p[0].hp === 100)
  step(dodge, { altTap: true })
  step(dodge, {}, {}, 49)
  assert(dodge.p[0].d === -d && dodge.events.some((e) => e.tech === '回身反刺' && e.loss))
  const away = duel(3.8)
  step(away, { roll: true })
  assert(!away.p[0].opening)
  for (const defense of ['defend', 'roll', 'late']) {
    const s = duel(4)
    const a = s.p[0]
    if (defense === 'late') {
      step(s, { defend: true })
      step(s)
    }
    const x = a.x + 0.29 * d
    s.shots.push({
      id: ++s.serial,
      i: 1,
      x,
      y: a.y + 1.2,
      vx: -24 * d,
      vy: 0,
      t: s.t,
      near: false,
      weapon: 'bow',
    })
    step(s, defense === 'roll' ? { roll: true } : { defend: true })
    assert.equal(a.hp, 100)
    assert.equal(!!a.opening, defense !== 'late')
    assert.equal(s.p[1].guardBreak, 0)
    if (defense === 'roll') {
      assert(s.shots[0].evaded && Math.abs(s.shots[0].x - (x - 0.4 * d)) < 1e-7)
      step(s, {}, {}, 45)
      assert.equal(a.hp, 100)
    } else assert.equal(s.shots.length, 0)
  }
  const blade = duel()
  step(blade, { altTap: true })
  step(blade, {}, {}, 5)
  step(blade, {}, { alt: true }, 4)
  assert(blade.events.some((e) => e.defense === 'parry' && e.i === 1))
  step(blade, {}, { tap: true, alt: true })
  step(blade, {}, {}, 19)
  assert(blade.events.some((e) => e.tech === '弹刀反斩' && e.loss))
  const power = duel()
  step(power, {}, { down: true }, 24)
  step(power, {}, {}, 15)
  step(power, { defend: true }, {}, 5)
  assert(power.p[0].hp === 100 && power.events.some((e) => e.defense === 'parry' && e.move === 'cleave'))
  const heavy = duel(1.45)
  step(heavy, {}, { down: true }, 24)
  step(heavy, {}, {}, 9)
  step(heavy, { altTap: true })
  step(heavy, {}, {}, 20)
  assert(heavy.events.some((e) => e.defense === 'overpower'))
  assert(heavy.p[1].hp === 100 && heavy.p[0].hp < 100)
  for (const gap of [1.25, 4]) {
    const bind = duel(gap)
    step(bind, {}, { tap: true })
    step(bind, { altTap: true })
    step(bind, {}, {}, 25)
    assert.equal(
      bind.events.some((e) => e.defense === 'clash'),
      gap < 2
    )
    assert.equal(bind.hits[0] + bind.hits[1], 0)
  }
}
console.log(
  'Spear guard, six-tick parries, guard break, roll counter and swept clashes passed in both directions'
)
{
  const s = create(
    'track',
    ['qinghe', 'chuan'],
    [
      ['spear', 'saber'],
      ['saber', 'spear'],
    ],
    1,
    true
  )
  s.phase = 'fight'
  s.dents = 2
  set(s, -2.15, 2.15)
  const rival = sparring(() => 0.6)
  for (let n = 0; n < 230; n++) {
    const [a, b] = s.p
    tick(s, [
      {
        ...idle(),
        defend: !!b.action && b.strike === 'slash' && b.age >= 6 && b.age < 11,
        roll: !!b.action && b.strike === 'cleave' && b.age === 15,
        altTap: !!a.opening && !a.queued,
      },
      rival(s),
    ])
    if (s.hits[0] === 2) break
  }
  assert.equal(s.p[0].hp, 100)
  assert.equal(s.events.filter((e) => e.tech === '回身反刺' && e.loss).length, 2)
  assert(s.events.some((e) => e.k === 'evade') && s.events.some((e) => e.defense === 'parry'))
}
for (const map of maps)
  for (const d of [1, -1])
    for (const dents of [0, 1, 2]) {
      const s = fresh(undefined, map.id)
      s.dents = dents
      set(s, -d * 1, d * 4, d)
      step(s, { move: d }, {}, 15)
      if (dents < 2) assert(s.p[0].x * d < -0.31)
      step(s, { move: d, roll: true })
      step(s, { move: d }, {}, 34)
      assert.equal(s.p[0].x * d > 0, dents > 0, map.id + ' roll/vault ' + dents)
      const j = fresh(undefined, map.id)
      j.dents = dents
      set(j, -d * 1.34, d * 5, d)
      step(j, { move: d, jump: true })
      step(j, { move: d }, {}, 50)
      assert(j.p[0].x * d > 0, map.id + ' jump ' + d)
      const k = fresh(undefined, map.id)
      k.dents = dents
      step(k, { move: -d }, { move: d }, 0)
      set(k, -d * 3, -d * 1.72, d)
      step(k, { move: d }, {}, 24)
      assert(Math.abs(k.p[0].x - k.p[1].x) >= 0.879)
      const first = k.p[0].stride
      step(k, { move: d }, {}, 5)
      assert.equal(k.p[0].stride, first)
      step(k, { roll: true, move: d })
      step(k, { move: d }, {}, 33)
      assert.equal(k.p[0].d, -d, map.id + ' side swap')
      assert.equal(k.p[1].d, d)
      const edge = fresh(undefined, map.id)
      const end = halfWidth(map) * d
      set(edge, end - d * 1.09, end, d)
      step(edge, { roll: true, move: d })
      step(edge, { move: d }, {}, 40)
      assert.equal(edge.p[0].d, d)
      assert.equal(edge.p[1].x, end)
      assert(Math.abs(edge.p[0].x - end) > 0.87)
      const low = fresh(undefined, map.id)
      low.dents = dents
      low.shots.push({
        id: 5,
        i: 0,
        x: -d * 0.33,
        y: ground(map, 0) + (map.theme === 'dock' && d > 0 ? 0.37 : 0.19),
        vx: d * 22,
        vy: map.theme === 'dock' && d > 0 ? -18 : 0,
        near: false,
        t: 0,
      })
      step(low)
      assert.equal(low.dents, Math.min(2, dents + 1), map.id + d + dents)
    }
for (const map of maps)
  for (const d of [-1, 1])
    for (const who of [0, 1]) {
      const s = fresh(undefined, map.id)
      const end = halfWidth(map) * d
      set(s, end - 0.68 * d, end - 0.21 * d, d)
      Object.assign(s.p[who], { roll: 1, rollDir: d })
      step(s, { move: d }, { move: d })
      assert(Math.abs(s.p[0].x - s.p[1].x) >= 0.879999)
      for (const p of s.p) {
        assert(Math.abs(p.x) <= Math.abs(end) + 1e-8)
        assert.equal(p.y, ground(map, p.x))
      }
    }
console.log('20 corner roll recovery cases passed')
for (const map of maps)
  for (const d of [1, -1]) {
    const cracked = () => {
      const s = fresh(undefined, map.id)
      set(s, -0.8 * d, 1.98 * d, d)
      step(s, { altTap: true })
      step(s, {}, {}, 47)
      assert.equal(s.dents, 1)
      assert(!s.fields)
      return s
    }
    const vault = cracked()
    step(vault, { roll: true, move: d })
    step(vault, { art: 3 })
    assert(vault.p[0].vault && vault.p[0].queued === 6)
    step(vault, {}, {}, 25)
    assert.equal(vault.p[0].art, 3)
    assert(vault.p[0].x * d > 0)
    assert.equal(vault.dents, 1)
    const simultaneous = cracked()
    simultaneous.p[1] = fresh(undefined, map.id, ['spear', 'saber']).p[1]
    set(simultaneous, -0.8 * d, 0.8 * d, d)
    step(simultaneous, { altTap: true }, { altTap: true })
    step(simultaneous, {}, {}, 18)
    assert.equal(simultaneous.scars.filter((e) => e.k === 'prop').length, 2, 'one scar per damage stage')
    assert.equal(simultaneous.fields?.length, 1)
    const buffered = fresh(undefined, map.id)
    set(buffered, -0.8 * d, 1.98 * d, d)
    step(buffered, { altTap: true })
    step(buffered, {}, {}, 12)
    step(buffered, { roll: true })
    assert(buffered.p[0].action && !buffered.p[0].vault)
    step(buffered, {}, {}, 25)
    assert(buffered.p[0].vault, 'vault after cracking cover')
    const s = cracked()
    step(s, { altTap: true })
    for (let n = 0; n < 40 && !s.fields; n++) step(s)
    assert.equal(s.dents, 2)
    assert.deepEqual(s.fields, [{ x: 0, t: s.t, direction: d, cover: 0 }])
    if (map.theme === 'ink' || map.theme === 'city') {
      const early = structuredClone(s)
      step(early, { jump: true })
      assert(!early.p[0].air && early.p[0].action)
      step(early, {}, {}, warning - 1)
      assert(early.p[0].air && early.p[0].posture === 100, 'jump after breaking cover')
    }
    const zone = s.fields![0],
      theme = map.theme,
      rule = grounds[theme]
    assert.equal(fieldAt(s, theme, rule.radius), zone)
    assert(!fieldAt(s, theme, -rule.radius - 0.001))
    const original = JSON.stringify(s)
    predict(s, 0, { ...idle(), move: d }, 50)
    assert.equal(JSON.stringify(s), original)
    step(s, {}, {}, warning - 1)
    const [a, b] = s.p
    assert.equal(a.posture, 100)
    assert.equal(b.posture, 100)
    if (theme === 'ink' || theme === 'city') {
      const dodge = structuredClone(s)
      dodge.t = zone.t + warning - 10
      const ai = robot(() => 0.5, 12)
      for (let n = 0; n < 10; n++) tick(dodge, [idle(), ai(dodge)])
      assert(dodge.p[1].air && dodge.p[1].posture === 100, 'AI should jump the pulse')
      const block = structuredClone(s)
      block.p[1].posture = 8
      block.p[1].recoverIn = 10
      step(block, { defend: true })
      assert.equal(block.p[0].posture, theme === 'ink' ? 90 : 88)
      assert(block.p[1].guardBreak)
      step(s, { jump: true })
      assert.equal(a.posture, 100)
      assert.equal(b.posture, theme === 'ink' ? 60 : 76)
      if (theme === 'ink') {
        assert(b.push * d > 1)
        assert.equal(a.push, 0)
      } else {
        for (let n = 0; n < 2; n++) {
          step(s, {}, {}, pulseGap - 1)
          b.recoverIn = 2
          const prev: number = b.posture
          step(s)
          assert.equal(b.posture, prev - 24)
        }
      }
    } else if (theme === 'sun') {
      const x = a.x
      step(s, { move: d })
      assert(Math.abs(a.x - x - (3.85 * d * 1.45) / 60) < 1e-6)
      set(s, -3.1 * d, 3.1 * d, d)
      step(s, { move: d })
      assert(Math.abs(a.x * d + 3.1 - 3.85 / 60) < 1e-6)
    } else if (theme === 'sky') {
      const contest = structuredClone(s)
      set(contest, -0.7 * d, 2 * d, d)
      assert.equal(robot(() => 0.5, 12)(contest).move, -d)
      assert.equal(a.spirit, 7)
      assert.equal(b.spirit, 0)
      set(s, -d, d, d)
      step(s, {}, {}, 12)
      assert.equal(a.spirit, 7)
      assert(fieldHint(s, theme, 0).includes('争夺'))
      a.spirit = 99
      step(s, {}, { jump: true }, 14)
      assert.equal(a.spirit, 100)
    } else {
      const x = a.x,
        y = b.x
      step(s, { defend: true })
      assert.equal(a.x, x)
      assert(Math.abs(b.x - y - (2.6 * d) / 60) < 1e-6)
    }
    assert.deepEqual(
      s.p.map((p) => p.hp),
      [100, 100]
    )
    step(s, {}, {}, zone.t + rule.duration - s.t)
    assert(!fieldAt(s, theme, 0))
    assert.equal(fieldHint(s, theme, 0), '')
    s.phase = 'replay'
    s.winner = 0
    next(s)
    assert(!s.fields && !s.dents)
  }
console.log(
  'Five terrain effects, vault inputs, counters, prediction and round reset passed in both directions'
)
console.log('5 maps / 2 directions / 3 cover conditions: 30 passed')
for (const w of weapons)
  for (const v of weapons) {
    const s = fresh([w, v])
    s.dents = 2
    set(s, -0.45, 0.45)
    step(s, w === 'saber' ? { tap: true } : { alt: true })
    step(s, {}, {}, 19)
    assert.equal(s.hits[0], 1, w + ' near')
    assert.equal(s.attacks[0], 1)
    step(s, {}, {}, 40)
    assert.equal(s.hits[0], 1)
    step(s, { swap: true })
    assert.equal(s.p[0].weapon, v)
    step(s, {}, {}, 15)
    step(s, { swap: true })
    assert.equal(s.p[0].weapon, w)
  }
for (const weapon of weapons) {
  const s = fresh([weapon, 'bow'])
  s.dents = 2
  set(s, -0.44, 0.44)
  s.p[1].hp = 1
  const tape = [snapshot(s)]
  step(s, weapon === 'saber' ? { tap: true } : { altTap: true })
  for (let i = 0; i < 44 && s.phase === 'fight'; i++) {
    tape.push(snapshot(s))
    step(s)
  }
  tape.push(snapshot(s))
  assert(s.last?.move)
  for (let i = 0; i < 300; i += 3) {
    const q = { ...s, wait: 324 - i }
    const { t, t0, u } = replayClock(q, tape)
    const frame = replayFrame(q, tape, u, t, t0)
    assert(frame.p.every((p) => isFinite(p.x + p.y + p.age)))
    assert.equal(frame.shots.length, 0)
  }
  assert.equal(s.score[0], 1)
}
for (const weapon of ['spear', 'bow', 'knife'] as const) {
  for (const variant of ['release', 'alt', 'cancel']) {
    const s = fresh([weapon, 'saber'])
    s.dents = 2
    set(s, -0.45, 0.45)
    step(s, { down: true, angle: -8 }, {}, 24)
    step(s, { altTap: variant === 'alt', cancel: variant === 'cancel', angle: -8 })
    step(s, {}, {}, 19)
    assert.equal(s.attacks[0], variant === 'cancel' ? 0 : 1)
    assert.equal(s.events.filter((e) => e.k === 'throw').length, Number(variant === 'release'))
    assert.equal(s.hits[0], variant === 'cancel' ? 0 : 1, weapon + variant)
  }
  const q = fresh([weapon, 'saber'])
  step(q, { down: true }, {}, 9)
  step(q, {}, {}, 5)
  const cool = q.p[0].cd
  assert(cool > 0)
  step(q, { swap: true })
  step(q, {}, {}, 12)
  step(q, { swap: true })
  assert.equal(q.p[0].cd, Math.max(0, cool - 14))
}
for (const heavy of [false, true]) {
  const s = fresh(['saber', 'bow'])
  s.dents = 2
  set(s, -0.45, 0.45)
  step(s, { down: true }, { alt: true }, heavy ? 30 : 4)
  step(s, {}, { alt: true }, 29)
  assert.equal(s.p[1].hp < 100, heavy)
  assert.equal(
    s.events.some((e) => e.k === 'block'),
    !heavy
  )
}
for (const w of ['spear', 'saber', 'knife'] as const) {
  const s = fresh([w, 'bow'])
  set(s, -0.67, 2.2)
  for (let n = 1; n <= 2; n++) {
    step(s, w === 'saber' ? { tap: true } : { altTap: true })
    step(s, {}, {}, 52)
    assert.equal(s.dents, n)
  }
}
console.log(
  '16 kits, 4 melee replays, 9 release/cancel variants, cooldowns, guard and breakable cover passed'
)
for (const i of [0, 1]) {
  const s = fresh(['spear', 'bow'], 'port', ['spear', 'knife'])
  s.dents = 2
  set(s, -0.44, 0.44)
  step(s, { altTap: !i }, { altTap: !!i })
  step(s, {}, {}, 20)
  assert.equal(s.hits[i], 1)
}
function score(s: Match, i: number) {
  s.phase = 'fight'
  s.dents = 2
  set(s, -7.44, -6.56)
  for (const p of s.p) p.hp = 1
  const jab = { altTap: true }
  if (i < 0) {
    // Simultaneous jabs now bind. Two airborne spears still trade lethally.
    for (const [j, p] of s.p.entries()) {
      const target = s.p[1 - j]
      s.shots.push({
        id: ++s.serial,
        i: j,
        x: target.x,
        y: target.y + 1.1,
        vx: p.d * 12,
        vy: 0,
        t: s.t,
        near: false,
        weapon: 'spear',
      })
    }
    step(s)
  } else step(s, i === 1 ? {} : jab, i === 0 ? {} : jab)
  for (let n = 0; n < 40 && s.phase === 'fight'; n++) step(s)
  assert.equal(s.phase, 'replay')
  assert.equal(
    s.winner,
    i,
    s.map + ' ' + s.phase + JSON.stringify(s.p.map((p) => [p.x, p.y, p.d, p.hp, p.weapon, p.action]))
  )
  next(s)
}
let prog = emptyProgress()
for (const stage of levels) {
  const s = create(
    stage.map.id,
    pair,
    [
      ['spear', 'knife'],
      ['spear', 'bow'],
    ],
    stage.boss ? 2 : 1,
    true
  )
  if (stage.boss) {
    score(s, 0)
    score(s, 1)
    score(s, -1)
    score(s, -1)
    assert.equal(s.sd, 2)
    assert.equal(s.map, stage.map.id)
    assert.deepEqual(s.score, [1, 1])
    assert.equal(s.dents, 2)
  }
  score(s, 0)
  assert.equal(s.phase, 'over')
  assert.equal(s.winner, 0)
  prog = settle(prog, stage, 0, true, 5, 4)
  assert.equal(prog.done.length, stage.level)
  const lost = settle(prog, stage, 0, false, 3, 0)
  assert.deepEqual(lost.done, prog.done)
  const again = settle(prog, stage, 0, true, 4, 3)
  assert.deepEqual(again.done, prog.done)
}
for (const n of [0, 1]) {
  const s = create(
    'track',
    pair,
    [
      ['spear', 'bow'],
      ['spear', 'bow'],
    ],
    2,
    true
  )
  if (n === 1) score(s, 0)
  score(s, n)
  score(s, n)
  assert.equal(s.phase, 'over')
  assert.equal(s.winner, n)
}
assert.deepEqual(prog, readProgress(JSON.stringify(prog)))
assert.throws(() => readProgress('broken'))
assert.equal(readProgress('{"v":1,"done":["duel-9"]}').done.length, 0)
for (let i = 1; i <= 23; i++) {
  const stage = endless(i, 11)
  const s = create(stage.map.id, pair, [['bow', 'knife'], stage.kit], 1, true)
  assert.equal(stage.boss, i % 5 === 0)
  assert.equal(s.p[0].hp, 100)
  s.p[0].hp = 32
  prog = settle(prog, stage, i, i < 23, 2, 1)
}
assert.equal(prog.best, 22)
assert.equal(prog.done.length, 20)
console.log('20 stages, boss scores 2-0 2-1 1-2, sudden deaths, corrupted saves and 23 waves passed')
for (const d of [1, -1]) {
  const s = fresh(['saber', 'bow'])
  s.dents = 2
  set(s, -d * 0.46, d * 0.46, d)
  s.p[1].d = d
  step(s, { tap: true }, { alt: true })
  step(s, {}, { alt: true }, 20)
  assert(s.p[1].hp < 100, 'guarding from wrong side')
  const r = fresh(['bow', 'knife'])
  r.dents = 2
  set(r, -d * 2, d * 2, d)
  step(r, { down: true }, {}, 6)
  step(r, { down: true, jump: true })
  assert(r.p[0].charge > 6)
  step(r, { down: true }, {}, 60)
  step(r, { down: true, roll: true })
  assert.equal(r.p[0].charge, 0)
  step(r, {}, {}, 45)
  assert.equal(r.attacks[0], 0)
}
const lobby = new Room('kit', 'bridge', 0)
lobby.join('a', 0)
lobby.join('b', 0)
for (const invalid of [['spear'], ['none', 'bow'], ['bow', 'knife', 'saber'], null, {}]) {
  assert(!lobby.ready(0, pair[0], version, invalid as Kit))
}
assert(lobby.ready(0, pair[0], version, ['bow', 'bow']))
assert(!lobby.ready(0, pair[0], version, ['knife', 'saber']))
assert(lobby.ready(1, pair[1], version, ['saber', 'knife']))
const active = lobby.state!
active.phase = 'fight'
lobby.control(0, 1, 1, 0, { ...idle(), swap: true })
lobby.step(0)
lobby.control(0, 1, 1, 0, { ...idle(), swap: true })
lobby.control(0, 2, 1, 1, { ...idle(), swap: true })
for (let i = 0; i < 20; i++) lobby.step(i * 16)
assert.equal(active.events.filter((e) => e.k === 'swap').length, 1)
console.log('Rear hits, jump/roll, invalid loadouts, duplicate commands and stale sudden death inputs passed')
for (const mode of ['charge', 'swing', 'tap']) {
  const room = new Room('test', 'track', 0)
  for (const id of ['a', 'b']) room.join(id, 0)
  room.ready(0, pair[0], version, ['bow', 'saber'])
  room.ready(1, pair[1], version, ['saber', 'knife'])
  const s = room.state!
  s.phase = 'fight'
  s.dents = 2
  set(s, -0.45, 0.45)
  room.control(0, 1, 1, 0, {
    ...idle(),
    down: mode === 'charge',
    altTap: mode === 'swing',
    tap: mode === 'tap',
  })
  if (mode === 'tap') room.control(0, 2, 1, 0, idle())
  room.step(100)
  room.disconnect(0, 101)
  const frozen = JSON.stringify(s)
  room.join('a', 5101)
  for (let i = 0; i < 120; i++) room.step(5102 + i * 16)
  assert.equal(JSON.stringify(s), frozen)
  for (let i = 0; i < 40; i++) room.step(7200 + i * 16)
  assert.equal(s.attacks[0], mode === 'charge' ? 0 : 1)
  assert.equal(s.hits[0], mode === 'charge' ? 0 : 1)
}
console.log('5s reconnect with charge, melee in progress, single-step tap passed')
for (const l of levels) {
  const s = fresh(['spear', 'saber'], l.map.id, l.kit)
  const ai = robot(() => 0.52, l.level, l.boss)
  for (let i = 0; i < 5400 && s.phase === 'fight'; i++) tick(s, [idle(), ai(s)])
  assert.equal(s.phase, 'replay', l.name + ' vs idle ' + JSON.stringify(s.p[1]))
}
console.log('20 AI opponents can finish a match')
