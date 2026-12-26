import { replayClock, contact, interpolate, reaction, replayFrame } from '../src/replay'
import { type Gear, weapons, moves } from '../src/arsenal'
import { REPLAY, create, tick, idle, type Match } from '../src/game'
import { ground, arena } from '../src/catalog'
import { type Book, verify } from '../src/content'

// Generate once per edit. Seeking never advances the rules or changes the draft.
export function record(
  gear: Gear,
  attacker: string,
  opponent: string,
  gap: number,
  guard: boolean,
  direction: number,
  kind: string,
  rival = 'saber',
  lead = 0
) {
  const m = arena('track')
  const s = create(
    m.id,
    [attacker, opponent],
    [
      [gear.id, 'bow'],
      [rival, 'knife'],
    ]
  )
  s.phase = 'fight'
  s.dents = 2
  s.p.forEach((p, i) => {
    p.d = i ? -direction : direction
    p.actionDir = p.d
    p.x = 4 - p.d * gap * 0.5
    p.y = ground(m, p.x)
  })
  if (kind === '受击倒地') s.p[lead].hp = 1
  let last = 0,
    links = 0
  const previous = [0, 0],
    total = [0, 0]
  const frames: Match[] = [structuredClone(s)]
  for (let n = 0; n < 150; n++) {
    const c = idle(),
      target = idle()
    target.alt = guard && n < 80
    const p = s.p[lead],
      q = s.p[1 - lead]
    const strike = (button: typeof c, blade: boolean) => {
      if (blade) button.tap = true
      else button.altTap = true
    }
    if (kind === '双人连招') {
      for (const [i, actor] of [p, q].entries()) {
        if (
          n === 2 + 18 * i ||
          (actor.action &&
            total[i] < 4 &&
            actor.action !== previous[i] &&
            actor.age >= moves[actor.strike].end - 5)
        ) {
          strike(i ? target : c, actor.weapon === 'saber')
          previous[i] = actor.action
          total[i]++
        }
      }
    } else if (kind === '连招') {
      if (n === 2 || (links < 4 && p.action && last !== p.action && p.age >= moves[p.strike].end - 5)) {
        strike(c, p.weapon === 'saber')
        last = p.action
        links++
      }
    } else if (kind === '格挡反击') {
      c.alt = n < 45 && !p.counter
      if (n === 9) strike(target, q.weapon === 'saber')
      c.tap = p.braceTicks === 10
    } else if (kind === '受击倒地' || kind === '受击') {
      if (q.weapon === 'saber') target.down = n < 23
      else if (n === 22) strike(target, false)
    } else if (kind === '交锋') {
      if (n === 8) strike(c, p.weapon === 'saber')
      if (n === 12) strike(target, q.weapon === 'saber')
    } else if (kind === '专属') c.skill = n === 17
    else if (kind === '近身' && p.weapon !== 'saber') c.altTap = n === 17
    else c.down = n < (kind === '轻击' ? 8 : 23)
    if (s.phase === 'fight') tick(s, lead ? [target, c] : [c, target])
    frames.push(structuredClone(s))
  }
  return frames
}

// Use the same interpolation and post-contact poses as the film camera, even on reverse seeks.
export function studioFrame(tape: Match[], time: number) {
  const n = Math.floor(time),
    s = tape[n]
  let fall = 0
  const pose = () => {
    if (!s.last || s.phase !== 'replay') return interpolate(s, tape[n + 1] ?? s, time - n)
    const u = Math.min(1, contact + (time - s.t) / 278)
    fall = reaction(u)
    return replayFrame(s, tape, u, s.t, s.last.started ?? s.t)
  }
  const frame = { ...s, ...pose(), t: time }
  return { frame, fall }
}
// The movie timeline is measured in shot time, not the 60 Hz combat ticks.
export function filmSample(tape: Match[], time: number) {
  const last = tape[150]
  if (last.phase !== 'replay' || !last.last) return
  const state = { ...last, wait: REPLAY * (1 - time / 150) }
  const frames = tape.slice(0, last.t + 1)
  const { u, t, t0 } = replayClock(state, frames)
  const frame = { ...state, ...replayFrame(state, frames, u, t, t0) }
  return { state, frames, frame, fall: reaction(u) }
}
export function example(src: Book) {
  const b = structuredClone(src)
  if (b.arms.some((a) => a.id === 'training')) throw Error('训练刀样例已存在')
  const gear = b.arms.find((a) => a.id === 'saber')!
  const hero = b.heroes.find((h) => h.id === 'qinghe')!
  const map = b.maps.find((m) => m.id === 'track')!
  b.name = '双垒试炼'
  b.arms.push({ ...gear, id: 'training', name: '训练刀', body: 22, power: 1 })
  b.heroes.push({ ...hero, id: 'pupil', baseId: 'qinghe', name: '叶知秋', job: '武馆学徒', cloth: '#22535e' })
  for (const w of weapons) b.skills['pupil/' + w] = structuredClone(b.skills['qinghe/' + w])
  b.skills['pupil/saber'].name = '收步截刃'
  b.maps.push({
    ...structuredClone(map),
    name: '双垒训练场',
    id: 'defense',
    covers: [-2.5, 2.5].map((x, i) => ({ x, width: 0.54, height: 0.77, id: 'post' + i })),
  })
  b.levels.push({
    ...b.levels[0],
    id: 'training-boss',
    title: '试炼',
    name: '双垒切磋',
    map: 'defense',
    opponent: 'pupil',
    kit: ['training', 'bow'],
    hint: '越过两道掩体，格挡后接上撩。',
    boss: true,
    requires: '',
    difficulty: 9,
  })
  return verify(b)
}
