import { absorb, clearPressure, chainLimit, combatStats } from './tempo'
import { scoreRing, siteAt, type Ring } from './ring'
import { route, adjustment } from './choreography'
import { tactics, type Tactic } from './tactics'
import { validCommand, type Cut, type Art } from './arts'
import { artOf, earn, spend, styleOf, ultimate } from './spirit'
import { linkState, linkInput, takeLink, linkFrames, scales, maxStrikes, escapeFrames, unlink } from './links'
import { special, response } from './techniques'
import { family, gearOf, breakers, equipment } from './arsenal'
import { nearest, covers } from './obstacle'
import { fieldAt, footing, grounded, grounds, pulseIn, type Field } from './grounds'
import { combatPose } from './combat'
import {
  arms,
  defaultKit,
  halfWidth,
  Kit,
  Move,
  moves,
  secondary,
  smooth,
  swing as weaponSwing,
  Weapon,
} from './arsenal'
import { deliveryPose } from './retarget'
import { obstacle, objectTime } from './obstacle'
import { arena, maps, ground, clamp, mix, Point, Arena } from './catalog'
export const RELEASE_X = 0.41,
  RELEASE_Y = 1.927
export const DT = 1 / 60,
  G = 17,
  CHARGE = 58,
  REPLAY = 324,
  COUNT = 144
export type Input = {
  ultimate?: boolean
  art?: number
  defend?: boolean
  defendTap?: boolean
  skill?: boolean
  aiming?: boolean
  regrip?: boolean
  alt?: boolean
  altTap?: boolean
  swap?: boolean
  tap?: boolean
  move: number
  angle: number
  down: boolean
  jump: boolean
  roll: boolean
  cancel: boolean
}
export const idle = (): Input => ({
  move: 0,
  angle: 17,
  down: false,
  jump: false,
  roll: false,
  cancel: false,
})
export type Body = 'head' | 'body' | 'arm' | 'leg'
export const dmg = { head: 28, body: 17, arm: 10, leg: 10 }
export type EventKind =
  | Body
  | 'earth'
  | 'prop'
  | 'roll'
  | 'step'
  | 'throw'
  | 'near'
  | 'jump'
  | 'land'
  | 'pull'
  | 'swing'
  | 'block'
  | 'evade'
  | 'break'
  | 'swap'
  | 'vault'
export type Cue = {
  ultimate?: boolean
  bonus?: number
  id: number
  t: number
  k: EventKind
  i: number
  x: number
  y: number
  shot?: number
  u?: number
  loss?: number
  impact?: number
  saved?: number
  release?: boolean
  aerial?: boolean
  launch?: boolean
  depth?: number
  series?: number
  strikes?: number
  total?: number
  weapon?: Weapon
  move?: Move
  started?: number
  direction?: number
  tech?: string
  variant?: number
  speed?: number
  shock?: number
  phase?: string
  reaction?: string
  gear?: string
  remaining?: number
  defense?: 'parry' | 'clash' | 'overpower'
  broken?: boolean
}
export type Shot = {
  ultimate?: boolean
  series?: number
  depth?: number
  lifted?: boolean
  evaded?: boolean
  id: number
  i: number
  x: number
  y: number
  vx: number
  vy: number
  t: number
  near: boolean
  gear?: string
  tech?: string
  factor?: number
  speed?: number
  reference?: number
  variant?: number
  weapon?: Weapon
  move?: Move
}
export function fighter(map: Arena, id: string, d: number, kit: Kit = defaultKit()) {
  const x = map.spawns?.[d > 0 ? 0 : 1] ?? -5.45 * d
  return {
    id,
    ...linkState(),
    x,
    d,
    y: ground(map, x),
    vy: 0,
    hp: 100,
    kit,
    gear: kit[0],
    slot: 0,
    weapon: family(kit[0]),
    spare: family(kit[1]),
    inherited: 0,
    skillCd: 0,
    spirit: 0,
    tech: '',
    art: 0,
    beat: 0,
    series: 0,
    drawing: 0,
    followAngle: 0,
    variant: 0,
    arc: 0,
    advance: 0,
    tempo: 1,
    power: 1,
    shock: 1,
    momentum: 1,
    queued: 0,
    queueTTL: 0,
    chain: 0,
    comboIndex: 0,
    counter: 0,
    aim: 0,
    interrupted: false,
    pressure: 0,
    pressureTime: 0,
    contactTick: -1,
    contactU: 0,
    spareCd: 0,
    switching: 0,
    guard: false,
    guardTime: 0,
    posture: 100,
    recoverIn: 0,
    parry: 0,
    parryCd: 0,
    opening: 0,
    braceTicks: 0,
    stoppedAt: -1,
    strokes: 0,
    blockPose: 0,
    lastDraw: 0,
    // Visible draw immediately before a skill boosts power or a jab
    // interrupts a charge. It never contributes to damage or timing.
    heldDraw: 0,
    windup: 0,
    guardBreak: 0,
    altHeld: false,
    action: 0,
    age: 0,
    strike: 'jab' as Move,
    connected: false,
    actionDir: d,
    push: 0,
    vault: 0,
    grade: 0,
    vaultFrom: 0,
    vaultTo: 0,
    turn: 0,

    roll: 0,
    rd: 0,
    rollDir: d,
    charge: 0,
    wind: 0,
    held: false,
    cd: 0,
    angle: 17,
    stride: 0,
    run: 0,
    hit: 0,
    wound: undefined as Body | undefined,
    struck: 0,
    air: false,
  }
}
export type Fighter = ReturnType<typeof fighter>
// Permanent round damage is separate from the bounded sound/particle queue.
// Only body hits need a skeletal pose, so rejoining clients paint the same surface.
export type Scar = {
  id: number
  t: number
  k: Body | 'prop' | 'earth'
  i: number
  x: number
  y: number
  vx: number
  vy: number
  weapon?: Weapon
  move?: Move
  target?: Fighter
  zone: number
  cover?: number
  coverId?: string
}
export type Frame = { t: number; p: Fighter[]; shots: Shot[] }
export type Match = Frame & {
  map: string
  first: string
  attacks: number[]
  hits: number[]
  fightTicks: number
  stats: ReturnType<typeof combatStats>[]
  wins: number
  fixed: boolean
  round: number
  sd: number
  phase: 'count' | 'fight' | 'replay' | 'over'
  wait: number
  score: number[]
  winner: number
  last?: Cue
  forfeit: boolean
  scars: Scar[]
  dents: number
  ring?: Ring
  fields?: Field[]
  events: Cue[]
  serial: number
}
export function create(
  first: string,
  ids: string[],
  kits: Kit[] = [defaultKit(), defaultKit()],
  wins = 3,
  fixed = false
): Match {
  return {
    t: 0,
    map: first,
    first,
    attacks: [0, 0],
    hits: [0, 0],
    fightTicks: 0,
    stats: [combatStats(), combatStats()],
    wins,
    fixed,
    round: 1,
    sd: 0,
    phase: 'count',
    wait: COUNT,
    p: ids.map((id, i) => fighter(arena(first), id, 1 - 2 * i, kits[i])),
    shots: [],
    score: [0, 0],
    winner: -1,
    forfeit: false,
    scars: [],
    dents: 0,
    events: [],
    serial: 0,
  }
}
export function createRing(ids: string[], kits: Kit[]) {
  const s = create('temple', ids, kits, 1, true)
  s.ring = { elapsed: 0, held: [0, 0] }
  s.dents = 2
  for (const [i, p] of s.p.entries()) {
    p.x = siteAt(0).x + (i ? 1.94 : -1.94)
    p.y = ground(arena(s.map), p.x)
  }
  return s
}
export const snapshot = (s: Frame): Frame => ({
  t: s.t,
  p: s.p.map((p) => ({ ...p })),
  shots: s.shots.map((b) => ({ ...b })),
})
export function next(s: Match) {
  if (s.phase !== 'replay') return
  if (s.score.includes(s.wins)) {
    s.phase = 'over'
    s.wait = 0
    return
  }
  if (s.winner < 0) s.sd++
  else {
    s.round++
    s.sd = 0
    if (!s.fixed) s.map = maps[(maps.findIndex((m) => m.id === s.first) + s.round - 1) % maps.length].id
  }
  s.p = s.p.map((old, i) => ({
    ...fighter(arena(s.map), old.id, (1 - i * 2) * (s.round % 2 ? 1 : -1), old.kit),
    hp: s.sd ? 25 : 100,
  }))
  s.phase = 'count'
  s.winner = -1
  s.shots = []
  s.last = undefined
  s.wait = COUNT
  s.events = []
  s.fields = undefined
  if (!s.sd) {
    s.scars = []
    s.dents = 0
  }
}
function emit(s: Match, k: EventKind, i: number, x: number, y: number, shot?: number, u?: number) {
  if (k === 'throw' || k === 'swing') s.attacks[i]++
  if (k in dmg) s.hits[i]++
  const e: Cue = { id: ++s.serial, t: s.t, k, i, x, y, shot, u }
  s.events.push(e)
  if (s.events.length > 40) s.events.shift()
  return e
}
export const rad = (a: number) => (a * Math.PI) / 180
export function launchPoint(p: Fighter): Point {
  const [x, y] =
    p.weapon === 'bow' ? [0.18, 1.49] : p.weapon === 'knife' ? [0.45, 1.55] : [RELEASE_X, RELEASE_Y]
  return [p.x + p.d * x, p.y + y]
}
export function release(p: Fighter, id: number, i: number, t: number): Shot {
  const a = rad(p.angle),
    w = arms[p.weapon],
    v = w.base + (w.speed - w.base) * clamp(p.charge / w.charge),
    [x, y] = launchPoint(p),
    len = p.weapon === 'bow' ? 0.76 : p.weapon === 'knife' ? 0.24 : 0.92
  return {
    id,
    i,
    t,
    weapon: p.weapon,
    gear: p.gear,
    tech: p.tech,
    variant: p.variant,
    factor: p.power,
    x: x + p.d * len * Math.cos(a),
    y: y + len * Math.sin(a),
    vx: v * p.d * Math.cos(a),
    vy: v * Math.sin(a),
    near: false,
  }
}
export const path = (b: Shot, sec: number): Point => [b.x + sec * b.vx, b.y + sec * (b.vy - (G * sec) / 2)]
// Swept point against each linear terrain segment, including crossings of corners.
export function floorTime(m: Arena, x: number, y: number, X: number, Y: number) {
  const cuts = [0, 1]
  for (const [h] of m.terrain) {
    const t = (h - x) / (X - x)
    if (t > 0 && t < 1) cuts.push(t)
  }
  cuts.sort((a, b) => a - b)
  let last = y - ground(m, x)
  if (last <= 0) return 0
  for (let j = 1; j < cuts.length; j++) {
    const u = cuts[j],
      h = mix(y, Y, u) - ground(m, mix(x, X, u))
    if (h <= 0) return mix(cuts[j - 1], u, last / (last - h))
    last = h
  }
  return Infinity
}
// Position in the local plane of a right-facing actor. The renderer uses the same joints.
export function impactResponse(hit: number) {
  const t = clamp(1 - hit / 16)
  return Math.sin(Math.PI * Math.pow(t, 0.612)) * (1 - 0.45 * t)
}
const weaponCharge = (w: Weapon) => arms[w].charge
export function pose(p: Fighter, map?: Arena, visualClips?: import('./combat').SlashPreview) {
  const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n))
  const capture = deliveryPose(p)
  const tracked = capture.joints
  const tracking = capture.weight * (1 - (p.roll ? 1 : 0))
  const push = p.wind ? ease(1 - p.wind / 5) : 0,
    phase = p.stride,
    run = p.run,
    load = ease(p.charge / 19) * (1 - push),
    recover = p.wind ? push * 0.58 : ease((p.cd - 10) / 22) * (0.58 + 0.42 * ease((39 - p.cd) / 6)),
    hit = impactResponse(p.hit) * p.shock
  const take = combatPose(p, visualClips),
    w = take?.weight ?? 0
  const spin = take?.spin ?? 0,
    duck = p.roll ? ease(Math.min(p.roll, 32 - p.roll) / 7) : 0
  const motion = weaponSwing(p),
    edit = adjustment(p, moves[p.strike].end)
  const driveLean =
      edit.lean +
      motion.drive * 0.145 -
      motion.lift * 0.068 +
      0.09 * run -
      0.148 * load +
      0.225 * recover -
      (p.wound === 'leg' ? 0.035 : p.wound === 'body' ? 0.187 : 0.097) * hit +
      capture.tilt +
      tracking * 0.146 * tracked[14],
    restHeight =
      0.91 -
      (p.action && p.art ? (p.variant === 5 ? 0.16 : p.variant === 3 ? 0.105 : 0.035) * motion.lift : 0) -
      edit.sink -
      capture.bend -
      0.059 * load -
      0.067 * recover -
      0.062 * run * Math.abs(Math.cos(phase)) -
      0.38 * duck -
      (p.wound === 'leg' ? 0.142 : 0.047) * hit
  const lean = take
    ? mix(driveLean, clamp(take.frame[3] * 0.47, -0.19, 0.29), w * (p.roll ? 1 : 0.63))
    : driveLean
  const h = p.roll
    ? mix(0.91, take!.height, w)
    : restHeight + (take ? clamp((take.frame[1] - 17.7) * 0.026, -0.082, 0.014) * w : 0)
  const hip: Point = [0, h],
    shoulder: Point = [lean, h + 0.56 - 0.22 * duck],
    head: Point = [lean + 0.045, h + 0.89 - 0.27 * duck]
  const legs: Point[][] = [],
    lifts: number[] = [],
    arms: Point[][] = []
  // Transfer weight to the other leg on impact. A moving thrower keeps
  // the ordinary stance foot down even when it is the leg that was hit.
  const recoil = p.wound === 'leg' && !p.air && !p.roll ? hit : 0
  const struck = p.struck >= 16 ? 1 : -1
  const swing = (j: number) =>
    run * Math.max(0, j * Math.cos(phase)) * 0.31 + (j === struck ? 0.101 * recoil * (1 - run) : 0)
  const support = Math.min(swing(-1), swing(1))
  for (const j of [-1, 1]) {
    const a = j * Math.sin(phase) * p.d,
      lift = swing(j) - support
    lifts.push(lift)
    const foot: Point = [
      mix(j * (0.32 + 0.11 * load + 0.09 * recover), 0.46 * a, run) + j * 0.08 * Number(p.air),
      0.09 + lift + (p.air ? (j > 0 ? 0.33 : 0.17) : 0),
    ]
    if (!p.air && !p.roll && tracking) {
      const toe = j < 0 ? 0 : 10
      const block = clamp((capture.progress - 25) / 4)
      // Keep the front foot planted at the release. The thrower is not
      // allowed to teleport by the recorded run-up distance.
      foot[0] = mix(
        foot[0],
        clamp(tracked[toe] * 0.49, -0.51, 0.51),
        tracking * (j < 0 ? 0.26 : 0.21) * (1 - 0.64 * block)
      )
    }
    if (!p.air && !p.roll && !p.vault) {
      if (j === struck) foot[0] -= recoil * 0.13
      if (map) {
        // Shorten the step on a ledge instead of clamping the floor
        // height. The hit zones and rendered ankles use the same targets.
        const rise = (dx: number) => ground(map, p.x + p.d * dx) - p.y
        const reachable = (dx: number) => {
          const dh = rise(dx)
          return dh <= 0.34 && Math.hypot(dx, h - foot[1] - dh) <= 0.914
        }
        if (!reachable(foot[0])) {
          let lo = 0,
            hi = foot[0]
          for (let n = 0; n < 10; n++) {
            const mid = (lo + hi) / 2
            if (reachable(mid)) lo = mid
            else hi = mid
          }
          foot[0] = lo
        }
        foot[1] += rise(foot[0])
      }
    }
    foot[0] = mix(foot[0], j * 0.19, duck)
    foot[1] = mix(foot[1], 0.26, duck)
    if (p.vault) {
      const rise = Math.sin((Math.PI * (p.vault - 1)) / 25)
      foot[0] = mix(foot[0], j * 0.38 + 0.04, rise)
      foot[1] += rise * (j > 0 ? 0.36 : 0.2)
      if (map) foot[1] += clamp(ground(map, p.x + p.d * foot[0]) - p.y, -0.05, 0.34) * (1 - rise)
    }
    const len = Math.max(0.01, Math.hypot(foot[0], h - foot[1]))
    const bend = Math.sqrt(Math.max(0.002, 0.457 ** 2 - len * len * 0.25))
    const knee: Point = [
      foot[0] * 0.5 + (bend * (h - foot[1])) / len,
      (h + foot[1]) * 0.5 + (bend * foot[0]) / len,
    ]
    if (!p.roll && !p.air) {
      const observed = j < 0 ? capture.knee : capture.block
      const flex = 0.457 * Math.cos((observed * Math.PI) / 360)
      knee[0] = mix(knee[0], foot[0] * 0.5 + flex, 0.46 * capture.weight)
    }
    if (p.roll && take) {
      const start = j < 0 ? 12 : 30
      for (let i = 0; i < 2; i++) {
        const v = hip[i] + take.frame[start + i] * 0.455
        knee[i] = mix(knee[i], v, w)
        foot[i] = mix(foot[i], v + take.frame[start + 3 + i] * 0.455, w)
      }
    }
    legs.push([hip, knee, foot])
    const back = j < 0
    const draw = 0.59 + (capture.reach - 0.62) * 0.83
    const raised = 1.69 + (capture.shoulder - 53) * 0.0018
    const hand: Point = back
      ? [-0.225 - (draw - 0.225) * load - 0.045 * a * run, 1.47 + (raised - 1.47) * load + 0.052 * run]
      : [
          0.46 + load * 0.19 - recover * 0.26 - 0.16 * a * run,
          1.14 + load * 0.22 + 0.13 * run * a - recover * 0.14,
        ]
    if (back && (p.wind || p.cd > 0)) {
      const follow = ease((39 - p.cd) / 7),
        reset = ease((31 - p.cd) / 25)
      if (p.wind) {
        hand[0] = mix(-draw, RELEASE_X, capture.sendX)
        hand[1] = mix(raised, RELEASE_Y, capture.sendY) + 0.042 * Math.sin(push * Math.PI)
      } else {
        hand[0] = mix(RELEASE_X + 0.33 * follow, -0.225, reset)
        hand[1] = mix(RELEASE_Y - 0.81 * follow, 1.47, reset) - 0.245 * Math.sin(reset * Math.PI)
      }
    }
    if (tracking) {
      if (!back) {
        hand[0] = mix(hand[0], clamp(tracked[30] * 0.54, -0.28, 0.68), 0.49 * tracking)
        hand[1] = mix(hand[1], h + clamp(tracked[31] * 0.54, -0.074, 0.82), 0.54 * tracking)
      } else if (p.cd) {
        // Follow-through is zero at release and decays before the next load.
        const sweep = ease((capture.progress - 34) / 4) * tracking
        hand[0] = mix(hand[0], 0.14 + tracked[20] * 0.53, 0.62 * sweep)
        hand[1] = mix(hand[1], h + tracked[21] * 0.55, 0.61 * sweep)
      }
    }
    const elbow: Point = back
      ? [-0.414 - 0.143 * load, 1.243 + 0.097 * load]
      : [0.25 + 0.19 * load - 0.09 * a * run, 1.03 + 0.21 * load]
    // Solve the pulling arm in the sagittal plane. During release the elbow leads the wrist.
    if (back) {
      const dx = hand[0] - lean,
        dy = hand[1] - shoulder[1],
        dist = Math.max(0.01, Math.hypot(dx, dy))
      const bend = Math.sqrt(Math.max(0.0003, 0.336 ** 2 - (dist * 0.5) ** 2))
      const turn = p.wind ? push : p.cd ? 1 - ease((32 - p.cd) / 24) : 0
      elbow[0] = lean + dx * 0.5 - (dy / dist) * bend * (1 - 2 * turn)
      elbow[1] = shoulder[1] + dy * 0.5 + (dx / dist) * bend * (1 - 2 * turn) + turn * 0.047
      const w = capture.weight * 0.65
      elbow[0] = mix(elbow[0], lean + 0.337 * Math.cos(capture.arm), w)
      elbow[1] = mix(elbow[1], shoulder[1] + 0.337 * Math.sin(capture.arm), w)
    }
    if (!back) {
      hand[0] -= 0.14 * hit
      hand[1] -= 0.115 * hit
    }
    if (tracking) {
      const k = back ? 22 : 28
      elbow[0] = mix(elbow[0], 0.54 * tracked[k], tracking * 0.63)
      elbow[1] = mix(elbow[1], h + 0.54 * tracked[k + 1], tracking * 0.6)
    }
    if (p.action || p.weapon !== 'spear') {
      const { drive, lift } = motion
      const bow = p.weapon === 'bow',
        blade = p.weapon === 'saber'
      const angle = rad(p.angle),
        tension = clamp(p.charge / weaponCharge(p.weapon))
      const y = shoulder[1]
      if (bow) {
        // The bow arm stays extended after release. The draw hand finishes
        // behind the cheek, independently of the recoiling string.
        const power = p.cd ? clamp(p.lastDraw / 44) : tension
        const follow = p.cd ? 1 - ease((32 - p.cd - 5) / 25) : 1
        // Set the bow arm early, then draw the string to the cheek.
        const pull = (0.48 * power + 0.52 * ease(power)) * follow
        const raised = ease(pull / 0.45)
        const heading = angle * (p.action ? 0 : clamp(power * 5) * follow)
        const snap = p.wind ? ease(1 - p.wind / 5) : p.cd ? follow : 0
        const reach = back
          ? 0.2 - 0.32 * pull - 0.094 * snap
          : 0.43 + 0.165 * (0.55 * raised + 0.45 * pull) + 0.16 * drive
        const origin = mix(lean, 0.014, raised)
        hand[0] = origin + reach * Math.cos(heading)
        hand[1] =
          mix(y + 0.02, 1.535, raised) +
          reach * Math.sin(heading) -
          (back ? 0.06 : 0.16) * (1 - raised) -
          0.16 * drive
        if (!back) {
          hand[0] += 0.062 * Math.sin(heading) * raised
          hand[1] -= 0.062 * Math.cos(heading) * raised
        }
      } else if (back) {
        const guard = blade && !p.action ? ease(p.blockPose || +p.guard) : 0
        hand[0] = lean + mix(0.28 + 0.34 * drive - 0.21 * lift, 0.43, guard)
        const height = blade ? -0.31 + 0.52 * lift + 0.11 * drive + 0.29 * tension : -0.12 + 0.05 * lift
        hand[1] = y + mix(height, -0.36, guard)
        if (p.weapon === 'knife' && !p.action) {
          hand[0] -= 0.49 * tension
          hand[1] += 0.33 * tension
          if (p.wind || p.cd > 14) {
            hand[0] = 0.56
            hand[1] = 1.55
          }
        }
      } else {
        hand[0] = lean + 0.27 - 0.28 * drive
        hand[1] = y - 0.22 + 0.07 * lift
      }
      if (p.action && p.momentum < 1 && back) {
        hand[0] -= (1 - p.momentum) * 0.18 * drive
        hand[1] -= (1 - p.momentum) * 0.08 * drive
      }
      if (p.action && p.grade) {
        hand[1] += Math.sin(p.grade) * 0.61 * drive
        hand[0] -= (1 - Math.cos(p.grade)) * 0.56 * drive
      }
      const dx = hand[0] - lean,
        dy = hand[1] - y,
        len = Math.max(0.01, Math.hypot(dx, dy)),
        bend = Math.sqrt(Math.max(0.002, 0.335 ** 2 - (len * len) / 4))
      elbow[0] = lean + dx * 0.5 + (dy / len) * bend
      elbow[1] = y + dy * 0.5 - (Math.abs(dx) / len) * bend
    }
    for (const q of [elbow, hand]) {
      q[0] = mix(q[0], 0.32, duck)
      q[1] = mix(q[1], h + 0.11, duck)
    }
    if (take) {
      const r = take.frame,
        k = back ? 21 : 39
      const weight = p.roll
        ? w
        : p.weapon === 'bow'
          ? 0
          : (back
              ? p.blockPose || p.guard
                ? 0.62
                : p.strike === 'cleave' || p.charge
                  ? 0.34
                  : 0.29
              : 0.61) * w
      for (let i = 0; i < 2; i++) {
        const v = shoulder[i] + 0.337 * r[k + i]
        elbow[i] = mix(elbow[i], v, w)
        hand[i] = mix(hand[i], v + 0.337 * r[k + 3 + i], weight)
      }
    }
    const grip = gearOf(p)
    if (grip) {
      hand[0] += back ? grip.grip : grip.support
    }
    if (p.action && p.arc && back) hand[1] += p.arc * 0.27 * motion.drive
    if (p.art && p.action && back === (p.weapon !== 'bow')) {
      const { lift, drive } = motion
      if (p.variant === 3) hand[1] += 0.2 * drive - 0.26 * lift
      if (p.variant === 5) hand[1] -= 0.18 * lift + 0.27 * drive
      if (p.variant === 2) hand[1] += 0.18 * lift - 0.1 * drive
      if (p.variant === 4) hand[0] -= 0.13 * lift
      if (p.weapon === 'bow') hand[0] += 0.1 * drive
    }
    if (p.action && p.inherited && p.weapon === 'saber' && back) {
      const t = p.inherited * (1 - ease(p.age / Math.max(3, moves[p.strike].wind * 0.75)))
      hand[0] = mix(hand[0], lean + 0.43, t)
      hand[1] = mix(hand[1], shoulder[1] - 0.36, t)
    }
    if (p.action && p.comboIndex && back === (p.weapon !== 'bow')) {
      const stroke = [0, -0.053, 0.095, 0.128, -0.083, -0.156][p.variant] || 0
      hand[1] += stroke * (motion.drive - 0.48 * motion.lift)
      hand[0] -= 0.05 * motion.lift
    }
    hand[0] += back ? edit.hand : edit.off
    hand[1] += back ? edit.lift : edit.raise
    arms.push([shoulder, elbow, hand])
  }
  return { hip, shoulder, head, legs, lifts, arms, spin, take }
}
type Zone = [Body, number, number, number]
export function zones(p: Fighter, map?: Arena): Zone[] {
  const a = pose(p, map),
    out: Zone[] = []
  function add(k: Body, q: Point, r: number) {
    const c = Math.cos(a.spin),
      s = Math.sin(a.spin) * p.rollDir * p.d,
      x = q[0],
      y = q[1] - a.hip[1]
    out.push([k, p.x + p.d * (c * x + s * y), p.y + a.hip[1] + c * y - s * x, r])
  }
  add('head', a.head, 0.209)
  function limb(k: Body, u: Point, v: Point, r: number) {
    for (let j = 0; j <= 4; j++) add(k, [mix(u[0], v[0], j / 4), mix(u[1], v[1], j / 4)], r)
  }
  limb('body', a.hip, a.shoulder, 0.19)
  for (const [u, v, w] of a.legs) {
    limb('leg', u, v, 0.117)
    limb('leg', v, w, 0.09)
  }
  for (const [u, v, w] of a.arms) {
    limb('arm', u, v, 0.082)
    limb('arm', v, w, 0.075)
  }
  return out
}
function sweep(x: number, y: number, dx: number, dy: number, r: number) {
  const c = x * x + y * y - r * r
  if (c <= 0) return 0
  const a = dx * dx + dy * dy,
    b = x * dx + y * dy,
    D = b * b - a * c
  if (D < 0 || b >= 0) return Infinity
  const t = (-b - Math.sqrt(D)) / a
  return t <= 1 ? t : Infinity
}
// Movement and decisions are shared by a local duel, prediction and the room.
const gap = 0.88
export function canVault(p: Fighter, other: Fighter, wall: ReturnType<typeof obstacle>, d: number) {
  const clearance = wall.width / 2 + 0.32
  const far = (other.x - wall.x) * d
  return (
    wall.wear === 1 &&
    wall.height > 0 &&
    (wall.x - p.x) * d > 0 &&
    Math.abs(p.x - wall.x) <= clearance + 0.57 &&
    (far < 0 || far >= clearance + gap + 0.05)
  )
}
// Negative queue entries are movement after a cover hit; positive entries are attacks.
export const afterBreakJump = -1,
  afterCrackVault = -2
function roomBehind(s: Match, target: Fighter, d: number) {
  const map = arena(s.map),
    x = target.x + d * gap
  if (Math.abs(x) > halfWidth(map)) return false
  return covers(map, s.dents).every(
    (o) => !o.height || ((x - o.x) * (target.x - o.x) > 0 && Math.abs(x - o.x) >= o.width / 2 + 0.31)
  )
}
// Posture and timing are simulation ticks, shared by local play, rooms and replays.
function strain(p: Fighter, amount: number) {
  if (p.guardBreak) return false
  p.recoverIn = 42
  p.posture = Math.max(0, p.posture - amount)
  if (p.posture) return false
  p.guardBreak = 42
  unlink(p)
  p.guard = false
  p.parry = p.braceTicks = p.counter = p.opening = p.chain = p.queued = 0
  if (p.action && !p.connected) {
    p.stoppedAt = p.age
    p.connected = p.interrupted = true
    p.momentum = 0
  }
  if (!p.wind) {
    p.charge = p.aim = 0
    if (p.drawing) cancelDraw(p)
  }
  return true
}
function cancelDraw(p: Fighter) {
  p.drawing = p.art = p.charge = p.advance = 0
  p.tech = ''
  p.power = 1
}
// Resolve pulses after both moves so a last-tick jump works on either side.
function resolveFields(s: Match, { theme }: Arena) {
  if (!s.fields || theme === 'sun' || theme === 'dock') return
  for (const [i, p] of s.p.entries()) {
    if (!grounded(p)) continue
    const zone = fieldAt(s, theme, p.x)
    if (!zone) continue
    const age = s.t - zone.t
    if (theme === 'sky') {
      const other = s.p[1 - i]
      if (age % 6 === 0 && (!grounded(other) || Math.abs(other.x - zone.x) > grounds.sky.radius))
        p.spirit = Math.min(100, p.spirit + 1)
    } else if (pulseIn(theme, age) === 0) {
      if (theme === 'ink') p.push += (Math.sign(p.x - zone.x) || -p.d) * (p.guard ? 0.18 : 1.24)
      if (strain(p, theme === 'ink' ? (p.guard ? 10 : 40) : p.guard ? 12 : 24))
        emit(s, 'break', i, p.x, p.y + 1.3)
    }
  }
}
// Launch at the observed position. No homing after release. Account for
// the arrow/knife length in front of the hand and the actual draw speed.
function aimVolley(p: Fighter, other: Fighter, height: number) {
  const [x, y] = launchPoint(p)
  const distance = Math.max(0.4, (other.x - x) * p.d)
  const b = release(p, 0, 0, 0)
  const speed = Math.hypot(b.vx, b.vy)
  const length = p.weapon === 'bow' ? 0.76 : 0.24
  let angle = 0
  for (let i = 0; i < 4; i++) {
    const flight = Math.max(0, distance / Math.cos(angle) - length) / speed
    angle = clamp(Math.atan2(other.y + height - y + (G * flight * flight) / 2, distance), rad(-58), rad(58))
  }
  return (angle * 180) / Math.PI
}
function act(s: Match, i: number, c: Input) {
  const m = arena(s.map),
    p = s.p[i],
    other = s.p[1 - i],
    move = Math.sign(c.move)
  const event = (k: EventKind) => Object.assign(emit(s, k, i, p.x, p.y), { weapon: p.weapon, direction: p.d })
  const landing = p.roll === 1
  for (const key of [
    'cd',
    'rd',
    'skillCd',
    'chain',
    'counter',
    'queueTTL',
    'roll',
    'hit',
    'spareCd',
    'switching',
    'pressureTime',
    'guardBreak',
    'parryCd',
    'parry',
    'opening',
    'recoverIn',
    'followAngle',
    'escape',
    'braceTicks',
    'vault',
    'turn',
  ] as const)
    if (p[key] > 0) p[key]--
  if (!p.pressureTime) p.pressure = 0
  if (!p.guardBreak && !p.posture) p.posture = 55
  if (!p.recoverIn && !p.guard && !p.action && !p.guardBreak && !p.charge)
    p.posture = Math.min(100, p.posture + (Math.abs(p.x - other.x) > 2.6 ? 1 : 0.5))
  if (!p.queueTTL) p.queued = 0
  // A buffered riposte locks its direction in attack(), before the usual
  // end-of-tick facing update. Turn first if the roll crossed the opponent.
  if (landing && p.opening) faceOpponent(p, other)
  c = linkInput(p, c, other.air)
  let nextBeat = 0
  if (p.action && (p.age += 1 / p.tempo) >= moves[p.strike].end) {
    const art = artOf(p)
    if (
      art &&
      'cuts' in art &&
      art.cuts[p.beat + 1] &&
      !p.interrupted &&
      p.stoppedAt < 0 &&
      !p.guardBreak &&
      !p.pendingArt &&
      !p.pendingJump &&
      !p.pendingSwap
    )
      nextBeat = p.art
    p.art = 0
    p.heldDraw = 0
    if (!p.interrupted && p.stoppedAt < 0) p.chain = gearOf(p).chain
    p.tech = ''
    p.tempo = 1
    p.power = 1
    p.arc = 0
    p.advance = 0
    p.action = 0
    p.age = 0
    p.connected = false
  }
  const depth = p.depth
  c = takeLink(p, c)
  const linked = p.depth > depth
  if (p.drawing && (c.cancel || c.swap || c.roll)) cancelDraw(p)
  if (!p.wind && !p.action && !p.drawing) {
    const aim = clamp(c.angle, -32, 74)
    p.angle = p.followAngle ? mix(p.angle, aim, 1 - smooth(p.followAngle / 8)) : aim
  }
  const alt = !!c.altTap || (!!c.alt && !p.altHeld)
  p.altHeld = !!c.alt
  if (c.cancel && !p.wind) p.charge = 0
  const ready = !p.wind && !p.drawing && !p.action && !p.switching && !p.roll && !p.vault && !p.guardBreak
  const obs = nearest(m, s.dents, p.x),
    wall = obs.width / 2 + 0.32
  if (p.queued < 0) {
    if (c.cancel || c.defend || c.swap || c.roll || c.art || c.tap || c.altTap || c.skill || c.ultimate)
      p.queued = 0
    else if (ready) {
      c = {
        ...c,
        jump: p.queued === afterBreakJump,
        roll: p.queued === afterCrackVault && canVault(p, other, obs, move || p.d),
      }
      p.queued = 0
    }
  }
  const cancel = !!(c.cancel || c.swap || (c.roll && !p.roll) || p.guardBreak)
  if (cancel) {
    p.queued = p.queueTTL = p.chain = p.counter = p.opening = p.aim = 0
  }
  if (
    p.action &&
    p.connected &&
    !p.interrupted &&
    !p.guardBreak &&
    !p.air &&
    !c.swap &&
    !c.cancel &&
    (c.jump || c.roll)
  ) {
    const contact = s.scars.some(
      (e) => e.i === i && e.k === 'prop' && e.move && e.t >= s.t - p.age * p.tempo - 1
    )
    if (contact) {
      const zone = fieldAt(s, m.theme, p.x)
      if (c.jump && zone && Number.isFinite(pulseIn(m.theme, s.t - zone.t))) p.queued = afterBreakJump
      else if (c.roll && !p.rd && canVault(p, other, obs, move || p.d)) p.queued = afterCrackVault
      if (p.queued < 0) p.queueTTL = Math.ceil((moves[p.strike].end - p.age) * p.tempo) + 2
    }
  }
  const canQueue =
    (p.vault > 0 && validCommand(c.art)) ||
    p.braceTicks > 0 ||
    (p.opening && p.roll) ||
    (p.counter > 0 && p.guard) ||
    (p.action && p.age >= moves[p.strike].end - 8)
  if (
    !cancel &&
    canQueue &&
    (validCommand(c.art) ||
      (c.skill && !p.skillCd) ||
      c.tap ||
      (c.down && !p.held && p.braceTicks > 0) ||
      (c.altTap && p.weapon !== 'saber'))
  ) {
    p.queued = validCommand(c.art)
      ? 3 + c.art
      : c.skill && !p.skillCd
        ? 2
        : c.altTap && p.weapon !== 'saber'
          ? 3
          : 1
    p.queueTTL =
      Math.max(
        p.braceTicks,
        p.roll,
        p.vault,
        Math.ceil(p.action ? (moves[p.strike].end - p.age) * p.tempo : 0)
      ) + 7
  }
  if (ready && c.swap) {
    p.tech = ''
    p.variant = p.arc = p.advance = 0
    p.power = p.tempo = 1
    p.slot = 1 - p.slot
    p.followAngle = 0
    p.gear = p.kit[p.slot]
    p.charge = 0
    p.switching = p.relay ? 6 : 13
    if (p.weapon !== p.spare) {
      ;[p.weapon, p.spare] = [p.spare, p.weapon]
      ;[p.cd, p.spareCd] = [p.spareCd, p.cd]
    }
    event('swap')
  }
  const spec = arms[p.weapon]
  const guardKey = c.defend || c.defendTap || (p.weapon === 'saber' && (c.alt || c.altTap))
  const canGuard = p.weapon === 'saber' || (p.weapon === 'spear' && p.cd <= 5)
  const riposte = p.opening && (p.weapon === 'spear' ? alt || p.queued === 3 : c.tap || p.queued === 1)
  p.guard = !!(ready && !p.switching && !p.air && canGuard && guardKey && !cancel && !c.jump && !riposte)
  if (p.guard) {
    p.charge = p.aim = 0
    if (!p.guardTime && !p.parryCd && !p.braceTicks) {
      p.parry = 6
      p.parryCd = 24
    }
    if (++p.guardTime > 24 && !(p.guardTime % 2) && strain(p, 1)) emit(s, 'break', i, p.x, p.y + 1.3)
  } else p.guardTime = p.parry = 0
  p.blockPose =
    canGuard && !p.action
      ? clamp(p.blockPose + (p.guard ? (p.weapon === 'spear' ? 0.3 : 0.16) : p.braceTicks ? -0.012 : -0.14))
      : 0
  const nearWall = obs.height > 0 && Math.abs(p.x - obs.x) <= wall + 0.57
  if (ready && !p.switching && !p.rd && !p.air && c.roll) {
    const d = move || p.d
    p.guard = false
    p.rollDir = d
    p.rd = 84
    p.charge = 0
    if (nearWall && obs.wear === 1 && (p.x - obs.x) * d < 0) {
      if (canVault(p, other, obs, d)) {
        p.vault = 26
        p.vaultFrom = p.x
        p.vaultTo = obs.x + d * (wall + 0.045)
        event('vault')
      }
    } else {
      p.roll = 32
      event('roll')
    }
  }
  const free = ready && !p.switching && !p.roll && !p.vault
  if (free && c.jump && !p.air) {
    p.vy = p.relay ? 4.6 : 7.8
    p.air = true
    p.guard = false
    event('jump')
  }
  const form = special(p.id, p.weapon)
  function armSkill() {
    p.comboIndex = 0
    p.tech = form.name
    p.variant = form.variant
    p.power = form.power
    p.tempo = form.tempo
    p.arc = form.arc
    p.advance = form.step
    p.skillCd = form.lock
    p.chain = p.counter = p.opening = 0
  }
  function attack(kind: Move, unique = false, cut?: Cut) {
    if (!cut) {
      unlink(p)
      p.lifted = false
      p.depth = 0
      p.series = s.serial + 1
    }
    p.inherited = p.blockPose
    const follow = !unique && !p.counter && p.chain && p.strike === kind
    p.comboIndex = follow ? (p.comboIndex % 3) + 1 : 0
    p.momentum = 1
    p.interrupted = false
    if (cut) {
      p.comboIndex = 0
      p.tech = artOf(p).name
      p.tempo = cut.tempo
      p.arc = cut.arc
      p.advance = cut.step
      p.variant = cut.variant
      p.power = cut.power
      if (p.art === 7 || p.art === 8)
        p.vy = linked && p.lifted ? Math.min(p.vy, 1.85) : Math.min(p.vy, p.art === 8 ? -6 : -2.7)
    } else if (unique) armSkill()
    else {
      p.tech = ''
      p.tempo = p.power = 1
      p.arc = p.advance = 0
      p.variant =
        p.counter && kind === 'slash'
          ? 3
          : follow
            ? route(p.id, p.weapon, gearOf(p).link)[p.comboIndex - 1]
            : 0
      if (follow) {
        p.tempo = [1, 0.93, 1.08, 1.03, 0.87, 1.12][p.variant]
        p.arc = [0, -0.19, 0.17, 0.21, -0.29, -0.3][p.variant]
      }
      if (p.opening && kind !== 'cleave') {
        p.tempo = 0.8
        p.power = 1.18
        p.advance = 0.36
        p.tech = { jab: '回身反刺', slash: '弹刀反斩', stab: '闪身反切', shove: '回身推弓' }[kind]
      }
    }
    p.chain = p.counter = p.opening = 0
    p.stoppedAt = -1
    if (kind === 'slash' || kind === 'cleave') p.strokes++
    p.windup = p.weapon === 'saber' ? clamp(p.charge / 34) : 0
    p.heldDraw = p.charge
    p.charge = 0
    p.connected = false
    p.strike = kind
    p.age = 0
    p.actionDir = p.d
    const near = other.x - p.x
    const low =
      kind !== 'shove' &&
      !p.air &&
      obs.height > 0 &&
      (p.x - obs.x) * p.d < 0 &&
      Math.abs(p.x - obs.x) < moves[kind].reach + obs.width / 2 &&
      (other.x - obs.x) * p.d >= 0
    p.grade = low
      ? clamp(
          Math.atan2(
            obs.base + obs.height * 0.78 - (p.y + 1.24),
            Math.max(0.3, Math.abs(p.x - obs.x) - obs.width / 2)
          ),
          -1.12,
          -0.12
        )
      : Math.abs(near) < 2.25
        ? clamp(Math.atan2(other.y - p.y, Math.max(0.8, Math.abs(near))), -0.72, 0.56)
        : 0
    const e = event('swing')
    if (p.art === ultimate) e.ultimate = true
    e.move = kind
    e.tech = p.tech
    e.variant = p.variant
    e.gear = p.gear
    p.action = e.id
  }
  function beginArt(id: number, art: Art) {
    unlink(p)
    p.art = id
    if (!nextBeat && !linked) {
      p.series = s.serial + 1
      p.depth = 0
      p.lifted = false
    }
    p.beat = nextBeat ? p.beat + 1 : 0
    p.aim = 0
    if ('cuts' in art) {
      const cut = art.cuts[p.beat]
      attack(cut.kind, false, cut)
    } else {
      p.tech = art.name
      p.chain = p.counter = p.opening = p.variant = p.arc = 0
      p.drawing = art.shot.draw
      p.power = art.shot.power
      p.advance = art.shot.step
      const draw = event('pull')
      if (id === ultimate) {
        draw.tech = p.tech
        draw.ultimate = true
      }
    }
    p.power *= scales[p.depth]
  }
  if (free && !p.guard && !cancel && !p.braceTicks && !p.guardBreak) {
    const queued = p.queued
    p.queued = 0
    const key = validCommand(c.art) ? c.art : queued - 3
    const cast =
      !nextBeat &&
      c.ultimate === true &&
      p.spirit === 100 &&
      !p.air &&
      !p.cd &&
      !p.charge &&
      !c.aiming &&
      !c.down &&
      !linked
    const id = nextBeat || (cast ? ultimate : validCommand(key) ? (p.air ? 7 + ((key - 1) % 2) : key) : 0)
    const art = artOf(p, id)
    if (c.aiming && !p.skillCd && !p.cd && form.projectile && !p.charge)
      p.aim = Math.min(spec.charge, p.aim + 1)
    if (art && !p.charge && (!p.cd || ('cuts' in art && p.weapon !== 'spear'))) {
      if (cast) spend(p)
      beginArt(id, art)
    } else if ((c.skill || queued === 2) && !p.skillCd && !p.cd && !p.air && (!p.charge || form.projectile)) {
      if (form.projectile) {
        armSkill()
        p.heldDraw = Math.max(p.aim, p.charge)
        p.charge = Math.max(p.charge, p.aim, Math.round(spec.charge * 0.55))
        p.wind = p.weapon === 'knife' ? 2 : 5
      } else
        attack(p.weapon === 'saber' ? (form.variant === 2 ? 'cleave' : 'slash') : secondary[p.weapon], true)
      p.aim = 0
    } else if ((alt || queued === 3) && p.weapon !== 'saber' && (p.weapon !== 'spear' || p.cd <= 5)) {
      attack(secondary[p.weapon])
    } else if (!c.alt || riposte) {
      const tap = c.tap || queued === 1
      if ((c.down || tap) && (!p.held || !!queued || !!p.counter) && !p.cd && !p.charge) {
        p.charge = 1
        event('pull')
      } else if (c.down && p.charge) p.charge = Math.min(spec.charge, p.charge + 1)
      if (p.charge && !c.down && (p.held || tap)) {
        if (p.weapon === 'saber') attack(p.charge >= 23 ? 'cleave' : 'slash')
        else p.wind = p.weapon === 'knife' ? 2 : 5
      }
    }
  }
  if (!c.aiming || cancel) p.aim = 0
  const art = artOf(p)
  const volley = art && 'shot' in art ? art.shot : undefined
  if (p.drawing && volley) {
    p.charge = Math.round(spec.charge * volley.load)
    p.angle = aimVolley(p, other, volley.height)
    p.drawing--
    p.charge = Math.round(p.charge * (1 - p.drawing / volley.draw))
    if (!p.drawing) p.wind = p.weapon === 'knife' ? 2 : 5
  }
  p.held = c.down && !p.braceTicks && !p.guard
  const drive = p.action && p.age < moves[p.strike].wind + 3
  const v = p.guardBreak
    ? 0
    : p.roll
      ? p.rollDir * 5.6
      : p.art
        ? 0
        : move * (p.action ? 0.84 : p.guard ? 1.8 : p.charge ? 2.6 : 3.85)
  const prev = p.x,
    limit = halfWidth(m)
  let burst = p.tech
    ? p.action
      ? ((p.advance * 60) / (moves[p.strike].wind * p.tempo)) * (p.age < moves[p.strike].wind ? 1 : 0)
      : p.wind
        ? (p.advance * 60) / (p.weapon === 'knife' ? 2 : 5)
        : 0
    : 0
  if (volley) burst = (p.advance * 60) / (volley.draw + (p.weapon === 'knife' ? 1 : 4))
  if (p.art && p.action) {
    // Integrate the step over fractional animation ticks so short cuts
    // don't overshoot. The returning spear retreats before driving in.
    const stepAt = (age: number) => {
      const u = clamp(age / moves[p.strike].wind)
      return p.weapon === 'spear' && p.art === 5
        ? -0.39 * smooth(u / 0.42) + (0.39 + p.advance) * smooth((u - 0.42) / 0.58)
        : p.advance * smooth(u)
    }
    burst = p.interrupted || p.stoppedAt >= 0 ? 0 : 60 * (stepAt(p.age + 1 / p.tempo) - stepAt(p.age))
  }
  const speed = s.fields ? footing(s, m.theme, p, v) : v
  let x = clamp(
    p.x + (speed + burst * p.d + (drive ? 0.46 * p.actionDir : 0)) * DT + p.push * 0.19,
    -limit,
    limit
  )
  p.push *= 0.81
  if (p.vault) {
    const t = (26 - p.vault) / 25
    x = mix(p.vaultFrom, p.vaultTo, t * t * (3 - 2 * t))
    p.y = mix(ground(m, p.vaultFrom), ground(m, p.vaultTo), t) + 0.58 * Math.sin(Math.PI * t)
  } else {
    if (p.air) {
      p.y += p.vy * DT
      p.vy -= G * DT
    }
    if (obs.height && Math.abs(x - obs.x) < wall && (!p.air || p.y < obs.base + obs.height + 0.02)) {
      const sign = Math.sign(prev - obs.x) || -p.d
      x = obs.x + sign * wall
    }
    if (other.vault && Math.abs(x - other.vaultTo) < gap && (x - other.vaultTo) * other.rollDir >= -0.3)
      x = other.vaultTo + other.rollDir * gap
    const side = Math.sign(other.x - prev) || p.d
    // Reserve a safe landing lane before either body is allowed to cross.
    const passing =
      (p.roll > 0 || (p.air && p.y > other.y + 0.46)) &&
      (Math.abs(other.x - prev) < gap - 0.001 || roomBehind(s, other, side))
    const bypassed = other.roll > 0 || other.vault > 0 || (other.air && other.y > p.y + 0.46)
    if (!passing && !bypassed && side * (other.x - x) < gap) {
      x = clamp(other.x - side * gap, -limit, limit)
      if (obs.height && Math.abs(x - obs.x) < wall) x = obs.x + (Math.sign(prev - obs.x) || -side) * wall
    }
    const floor = ground(m, x)
    if (p.air && p.y <= floor) {
      p.air = false
      p.vy = 0
      event('land')
    }
    if (!p.air) p.y = floor
  }
  p.x = x
  const step = Math.floor(p.stride / Math.PI),
    distance = p.x - prev
  // A short lunge and passive knockback transfer weight through planted
  // feet. Only intentional travel should raise a knee into the run cycle.
  const strideWeight = Math.abs(v) > 0.01 ? clamp(Math.abs(v) / 2.6) : 0
  p.run = mix(p.run, Math.abs(distance) > 0.00001 && !p.air && !p.roll && !p.vault ? strideWeight : 0, 0.24)
  p.stride += Math.abs(distance) * 3.1
  if (!p.air && !p.roll && !p.vault && step !== Math.floor(p.stride / Math.PI)) event('step')
  if (p.wind && --p.wind === 0) {
    if (volley) p.followAngle = 13
    if (p.weapon === 'bow') p.lastDraw = p.charge
    p.heldDraw = 0
    for (const offset of volley?.spread ?? [0]) {
      const b = release(offset ? { ...p, angle: p.angle + offset } : p, s.serial + 1, i, s.t)
      if (volley) {
        if (p.art === ultimate) b.ultimate = true
        b.series = p.series
        b.depth = p.depth
        b.lifted = p.lifted
      }
      s.shots.push(b)
      Object.assign(emit(s, 'throw', i, b.x, b.y, b.id), {
        ultimate: b.ultimate,
        weapon: p.weapon,
        direction: p.d,
        tech: p.tech,
        variant: p.variant,
        gear: p.gear,
      })
    }
    p.charge = 0
    p.cd = spec.cd
    p.art = 0
    p.tech = ''
    p.power = p.tempo = 1
    p.arc = p.advance = 0
  }
}
// The second player can finish a roll after the first player has already
// moved. Resolve the two grounded bodies together, including a pinned corner.
function settleBodies(s: Match, map: Arena) {
  const [a, b] = s.p
  if (a.air || b.air || a.vault || b.vault || a.roll || b.roll || Math.abs(a.x - b.x) >= gap - 1e-8) return
  const [l, r] = a.x <= b.x ? [a, b] : [b, a]
  const limit = halfWidth(map)
  let min = -limit,
    max = limit
  for (const wall of covers(map, s.dents))
    if (wall.height) {
      const edge = wall.width * 0.5 + 0.32
      if (l.x > wall.x) min = Math.max(min, wall.x + edge)
      if (r.x < wall.x) max = Math.min(max, wall.x - edge)
    }
  l.x = clamp((l.x + r.x - gap) / 2, min, max - gap)
  r.x = l.x + gap
  l.y = ground(map, l.x)
  r.y = ground(map, r.x)
}
function faceOpponent(p: Fighter, o: Fighter) {
  if (p.guard || p.roll || p.vault || p.action || p.drawing || p.wind || Math.abs(o.x - p.x) < 0.1) return
  const d = Math.sign(o.x - p.x)
  if (d !== p.d) {
    p.d = d
    p.turn = 7
  }
}
type Hit = {
  b: Shot
  u: number
  k: Body | 'earth' | 'prop' | 'clash'
  zone: number
  fallback?: { u: number; k: Body | 'earth'; zone: number }
  start: Point
}
type Edge = { x: number; y: number; dx: number; dy: number }
type Stroke = { a: Edge; z: Edge; b: Shot }

// Sweep matching material points along each blade over the same tick.
// The earliest contact competes with body and projectile hits in the common queue.
function crossBlades(left: Stroke, right: Stroke, hits: Hit[]) {
  if (left.b.vx * right.b.vx >= 0) return
  const sample = ({ a, z }: Stroke, f: number) => {
    const x = a.x + a.dx * f,
      y = a.y + a.dy * f
    return { x, y, dx: z.x + z.dx * f - x, dy: z.y + z.dy * f - y }
  }
  let best = Infinity
  const start: Point = [0, 0]
  for (let i = 1; i <= 12; i++) {
    const a = sample(left, i / 12)
    for (let j = 1; j <= 12; j++) {
      const b = sample(right, j / 12)
      const u = sweep(a.x - b.x, a.y - b.y, a.dx - b.dx, a.dy - b.dy, 0.105)
      if (u < best) {
        best = u
        start[0] = (a.x + b.x + (a.dx + b.dx) * u) / 2
        start[1] = (a.y + b.y + (a.dy + b.dy) * u) / 2
      }
    }
  }
  if (best <= 1) hits.unshift({ b: left.b, k: 'clash', zone: -1, u: best, start })
}
function closeHits(s: Match, before: Fighter[], hits: Hit[], map: Arena) {
  let first: Stroke | undefined
  for (const i of [0, 1]) {
    const p = s.p[i],
      o = s.p[1 - i]
    if (!p.action || p.connected) continue
    const rule = moves[p.strike],
      d = p.actionDir
    if (p.age < rule.wind || p.age >= rule.wind + rule.active) continue
    const wall = nearest(map, s.dents, p.x, d)
    const dist = (wall.x - p.x) * d
    const b: Shot = {
      id: p.action,
      ultimate: p.art === ultimate || undefined,
      series: p.series || p.action,
      i,
      weapon: p.weapon,
      gear: p.gear,
      tech: p.tech,
      variant: p.variant,
      factor: p.power,
      move: p.strike,
      x: p.x,
      y: p.y + 1.2,
      vx: d * 6,
      vy: 0,
      t: s.t - p.age * p.tempo,
      near: false,
    }
    // A deliberate low cut at a barricade stops there even if an opponent stands behind it.
    if (
      wall.height &&
      dist > 0 &&
      dist < rule.reach + wall.width / 2 &&
      (o.x - wall.x) * d >= 0 &&
      !p.air &&
      p.strike !== 'shove'
    ) {
      b.x = wall.x + (-d * wall.width) / 2
      b.y = wall.base + wall.height * 0.78
      hits.push({ b, k: 'prop', zone: -1, u: 0, start: [b.x, b.y] })
      continue
    }
    const blade = (f: Fighter) => {
      const { tilt } = weaponSwing(f),
        heavy = f.weapon === 'saber'
      const a = pose(f, map).arms[f.strike === 'shove' ? 1 : 0][2]
      const len = heavy ? 1.02 : f.weapon === 'spear' ? 0.92 : f.weapon === 'bow' ? 0.27 : 0.32
      return {
        x: f.x + d * a[0],
        y: f.y + a[1],
        dx: d * Math.cos(tilt) * len * gearOf(f).reach,
        dy: Math.sin(tilt) * len * gearOf(f).reach,
      }
    }
    const a = blade(before[i]),
      z = blade(p)
    if (p.strike !== 'shove' && p.momentum > 0) {
      if (first) crossBlades(first, { a, z, b }, hits)
      else first = { a, z, b }
    }
    // Compare the same point on an uninterrupted swing, at the same
    // animation phase. Only pay for two extra poses during a deflection.
    const deflected = p.momentum < 1 || before[i].momentum < 1
    const idealA = deflected ? blade({ ...before[i], momentum: 1 }) : a
    const idealZ = deflected ? blade({ ...p, momentum: 1 }) : z
    const start = zones(before[1 - i], map),
      end = zones(o, map)
    let best = Infinity,
      k: Body = 'body',
      zone = -1,
      hx = 0,
      hy = 0
    for (let j = 0; j < start.length; j++) {
      const [part, X, Y, r] = start[j]
      for (let q = 0; q <= 10; q++) {
        const f = q / 10,
          x = a.x + a.dx * f,
          y = a.y + a.dy * f,
          dx = z.x + z.dx * f - x,
          dy = z.y + z.dy * f - y
        const u = sweep(x - X, y - Y, dx + X - end[j][1], dy + Y - end[j][2], r + 0.085)
        if (u < best) {
          best = u
          const rx = dx + X - end[j][1],
            ry = dy + Y - end[j][2]
          const dist = Math.hypot(X - x, Y - y)
          b.speed = dist ? Math.max(0, ((X - x) * rx + (Y - y) * ry) / dist / DT) : 0
          const vx = idealZ.x - idealA.x + (idealZ.dx - idealA.dx) * f
          const vy = idealZ.y - idealA.y + (idealZ.dy - idealA.dy) * f
          b.reference = dist ? Math.max(0, ((X - x) * vx + (Y - y) * vy) / dist / DT) : 0
          zone = j
          k = part
          hx = x + dx * u
          hy = y + dy * u
        }
      }
    }
    if (best <= 1) {
      b.x = hx
      b.y = hy
      hits.push({ b, u: best, k, zone, start: [hx, hy] })
    }
  }
}
export function tick(s: Match, input: Input[]) {
  if (s.phase === 'over') return
  if (s.phase === 'replay') {
    if (--s.wait <= 0) next(s)
    return
  }
  s.t++
  if (s.phase === 'count') {
    if (--s.wait <= 0) s.phase = 'fight'
    return
  }
  s.fightTicks++
  const m = arena(s.map),
    before = s.p.map((p) => ({ ...p }))
  for (let i = 0; i < 2; i++) act(s, i, input[i])
  settleBodies(s, m)
  resolveFields(s, m)
  faceOpponent(s.p[0], s.p[1])
  faceOpponent(s.p[1], s.p[0])
  const hits: Hit[] = []
  closeHits(s, before, hits, m)
  for (const b of s.shots) {
    const from = s.p[b.i]
    if (b.t === s.t && b.weapon) {
      // Sweep the launch path from the grip to the tip before the flight starts.
      const X = from.x + from.d * 0.18,
        Y = from.y + (b.weapon === 'spear' ? 1.79 : 1.47),
        dx = b.x - X,
        dy = b.y - Y
      let u = objectTime(m, s.dents, X, Y, dx, dy),
        k: Hit['k'] = 'prop',
        zone = -1
      zones(s.p[1 - b.i], m).forEach(([part, x, y, r], idx) => {
        const q = sweep(X - x, Y - y, dx, dy, r)
        if (q < u) {
          u = q
          k = part
          zone = idx
        }
      })
      if (u <= 1) {
        b.x = X + dx * u
        b.y = Y + dy * u
        hits.push({ b, u: 0, k, zone, start: [b.x, b.y] })
        continue
      }
    }
    const i = 1 - b.i,
      p = s.p[i],
      [x, y] = path(b, DT),
      dx = x - b.x,
      dy = y - b.y
    let u = floorTime(m, b.x, b.y, x, y),
      k: Body | 'earth' = 'earth',
      zone = -1
    if (!b.evaded && Math.abs(p.x - x) < 1.6) {
      const start = zones(before[i], m),
        end = zones(p, m)
      start.forEach(([part, X, Y, r], j) => {
        const t = sweep(b.x - X, b.y - Y, dx - end[j][1] + X, dy - end[j][2] + Y, r)
        if (t < u) {
          k = part
          zone = j
          u = t
        }
      })
      if (!b.near && u > 1 && (x - p.x) * Math.sign(b.vx) > 0.7 && Math.abs(y - p.y - 1.3) < 1.48) {
        b.near = true
        emit(s, 'near', i, x, y, b.id)
      }
    }
    const barrier = objectTime(m, s.dents, b.x, b.y, dx, dy)
    if (barrier < u)
      hits.push({ b, u: barrier, k: 'prop', zone: -1, fallback: { u, k, zone }, start: [b.x, b.y] })
    else if (u <= 1) hits.push({ b, u, k, zone, start: [b.x, b.y] })
    b.x += dx * Math.min(1, u)
    b.y += dy * Math.min(1, u)
    b.vy -= G * DT
  }
  let lethal = Infinity
  const spent = new Set<number>()
  const clashed = new Set<number>()
  // Resolve contacts chronologically. A second spear in the same tick may
  // pass through the section that the first just removed.
  while (hits.length) {
    const event = hits.sort((a, b) => a.u - b.u)[0]
    hits.shift()
    const { b, start, zone, k, u } = event
    if (u > lethal + 1e-7) break
    if (clashed.has(b.id)) continue
    if (k === 'clash') {
      if (s.p.some((p) => p.connected || p.interrupted || !p.momentum)) continue
      const heavy = s.p.findIndex((p) => p.strike === 'cleave')
      const overpowered = heavy >= 0 && s.p[1 - heavy].strike !== 'cleave'
      const clash = emit(s, 'block', overpowered ? heavy : 0, start[0], start[1], b.id, u)
      clash.defense = overpowered ? 'overpower' : 'clash'
      clash.weapon = s.p[clash.i].weapon
      clash.move = s.p[clash.i].strike
      clash.direction = s.p[clash.i].actionDir
      for (const [i, p] of s.p.entries()) {
        earn(p, clash)
        if (overpowered && i === heavy) {
          p.momentum *= 0.72
          continue
        }
        clashed.add(p.action)
        p.connected = p.interrupted = true
        p.stoppedAt = p.age
        p.push = -p.actionDir * (overpowered ? 0.36 : heavy >= 0 ? 0.42 : 0.21)
        if (strain(p, overpowered ? 34 : heavy >= 0 ? 24 : 13)) clash.broken = true
      }
      continue
    }
    if (k === 'prop' && !b.move && b.t !== s.t) {
      const test = objectTime(m, s.dents, start[0], start[1], b.vx * DT, (b.vy + G * DT * 0.5) * DT)
      if (test > u + 1e-7) {
        const back = event.fallback!
        if (test < back.u) hits.push({ ...event, u: test })
        else if (back.u <= 1) hits.push({ ...event, ...back })
        continue
      }
    }
    const striker = s.p[b.i]
    const simultaneous = striker.contactTick === s.t && Math.abs(striker.contactU - u) <= 1e-7
    const carry = simultaneous ? before[b.i].momentum : striker.momentum
    if (b.move && k in dmg && carry < 1 && (!carry || !b.speed)) continue
    spent.add(b.id)
    const x = start[0] + (b.move ? 0 : u * b.vx * DT),
      y = start[1] + (b.move ? 0 : u * (b.vy + G * DT * 0.5) * DT)
    const weapon = b.weapon || 'spear',
      direction = Math.sign(b.vx)
    const p = s.p[1 - b.i]
    // Simultaneous arrows may reach the same target at the release point.
    // Preserve the lethal hit while still allowing a trade in the other direction.
    if (k in dmg && !p.hp) continue
    if (b.move) s.p[b.i].connected = true
    if (k in dmg && p.escape) {
      if (b.move) {
        striker.interrupted = true
        striker.stoppedAt = striker.age
      }
      continue
    }
    const evadingVolley =
      b.series && !b.move && p.roll && s.events.some((e) => e.k === 'evade' && e.series === b.series)
    if (k in dmg && ((p.roll > 26 && !p.opening) || evadingVolley)) {
      if (!evadingVolley)
        earn(
          p,
          Object.assign(emit(s, 'evade', 1 - b.i, x, y, b.id, u), {
            weapon: p.weapon,
            move: b.move,
            direction,
            series: b.series,
          })
        )
      if (!evadingVolley) s.stats[1 - b.i].evades++
      clearPressure(p)
      p.opening = p.counter = p.roll + 20
      if (!b.move) {
        spent.delete(b.id)
        b.evaded = true
        // A dodge is a miss. Finish the flight step and still hit a wall or
        // the ground behind the defender, even on the very same tick.
        if (b.t !== s.t) {
          const dx = b.vx * DT,
            dy = (b.vy + G * DT * 0.5) * DT
          const floor = floorTime(m, start[0], start[1], start[0] + dx, start[1] + dy)
          const barrier = objectTime(m, s.dents, start[0], start[1], dx, dy)
          if (barrier < floor && barrier <= 1)
            hits.push({
              b,
              start,
              zone: -1,
              k: 'prop',
              u: barrier,
              fallback: { u: floor, k: 'earth', zone: -1 },
            })
          else if (floor <= 1) hits.push({ b, start, zone: -1, k: 'earth', u: floor })
          b.x = start[0] + dx
          b.y = start[1] + dy
        }
      }
      continue
    }
    const facing = p.guard && p.d === -direction
    // One parry covers the entire fan without granting multiple openings.
    if (
      k in dmg &&
      b.series &&
      !b.move &&
      s.events.some((e) => e.series === b.series && e.defense === 'parry')
    )
      continue
    if (k in dmg && facing && (p.parry || !b.move || !breakers[b.move])) {
      const guard = emit(s, 'block', 1 - b.i, x, y, b.id, u)
      guard.weapon = p.weapon
      guard.gear = b.gear || weapon
      guard.direction = direction
      guard.move = b.move
      guard.series = b.series
      if (p.parry) {
        guard.defense = 'parry'
        s.stats[1 - b.i].parries++
        clearPressure(p)
        p.blockPose = 1
        p.parry = 0
        p.push = direction * 0.06
        p.braceTicks = 5
        p.counter = p.opening = 30
        if (b.move) {
          striker.interrupted = true
          striker.push = -direction * 0.24
          guard.broken = strain(striker, 38)
          striker.guardBreak = Math.max(striker.guardBreak, 24)
          striker.queued = striker.chain = 0
        }
      } else {
        p.push = direction * 0.26
        p.braceTicks = 15
        p.opening = 0
        p.counter = 24
        guard.broken = strain(p, b.move ? (b.move === 'shove' ? 42 : 29) : weapon === 'knife' ? 13 : 23)
      }
      p.chain = 0
      guard.tech = b.tech
      guard.variant = b.variant
      earn(p, guard)
      if (b.move) s.p[b.i].stoppedAt = s.p[b.i].age
      continue
    }
    // Two simultaneous cuts can target the last piece of one wall. The
    // second must not leave a phantom scar or damage a different wall.
    const wall = k === 'prop' ? nearest(m, s.dents, x) : undefined
    if (wall && (!wall.height || Math.abs(x - wall.x) > wall.width / 2 + 1e-6)) continue
    const e = emit(s, k, b.i, x, y, b.id, u)
    Object.assign(e, {
      ultimate: b.ultimate,
      weapon,
      move: b.move,
      started: b.t,
      direction,
      tech: b.tech,
      variant: b.variant,
      speed: b.speed,
      gear: b.gear,
    })
    const scar: Scar = { id: e.id, t: s.t, k, i: b.i, x, y, vx: b.vx, vy: b.vy, zone, weapon, move: b.move }
    s.scars.push(scar)
    if (wall) {
      s.dents += 3 ** wall.index
      scar.cover = wall.index
      scar.coverId = wall.id
      if (wall.wear === 1) {
        s.fields ??= []
        s.fields.push({ x: wall.x, t: s.t, direction: direction || striker.d, cover: wall.index })
      }
      continue
    }
    if (k === 'earth' || k === 'prop') continue
    scar.target = { ...p }
    const profile = b.move ? moves[b.move] : arms[weapon]
    const gear = equipment[b.gear || weapon] || equipment[weapon]
    const base =
      b.move === 'cleave' && k === 'body'
        ? gear.body
        : profile.damage[k === 'head' ? 0 : k === 'body' ? 1 : 2]
    const reference = b.reference || b.speed || 0
    if (b.move) e.speed = reference
    e.remaining = b.move ? (b.speed || 0) * carry : Math.hypot(b.vx, b.vy)
    const ratio = b.move && carry < 1 ? (reference > 1e-5 ? clamp(e.remaining / reference) : 0) : 1
    const damage = Math.round(base * (b.factor ?? 1) * gear.power * ratio)
    if (!damage) {
      s.scars.pop()
      s.events.pop()
      s.hits[b.i]--
      continue
    }
    const previous = b.series
      ? s.events.filter((hit) => hit.series === b.series && hit.loss).at(-1)
      : undefined
    e.impact = damage
    const projected = s.ring ? Math.max(1, Math.round(damage / 4)) : damage
    const loss = s.sd ? 25 : absorb(p, projected, previous?.total ?? 0, previous?.strikes ?? 0, !!s.ring)
    e.loss = Math.min(p.hp, loss)
    if (!s.sd && e.loss < Math.min(projected, p.hp)) {
      e.saved = Math.min(projected, p.hp) - e.loss
      s.stats[1 - b.i].saved += e.saved
    }
    s.stats[b.i].damage += e.loss
    if (b.series) {
      e.series = b.series
      e.strikes = (previous?.strikes ?? 0) + 1
      e.total = (previous?.total ?? 0) + e.loss
      if (e.strikes > 1) s.stats[b.i].peak = Math.max(s.stats[b.i].peak, e.total)
      striker.best = Math.max(striker.best, e.strikes)
      e.depth = b.depth ?? striker.depth
      if (p.air && b.lifted && b.depth) e.aerial = true
    }
    const reaction = response(p, moves[p.strike], k, zone, damage / 24)
    p.contactTick = s.t
    p.contactU = u
    p.shock = reaction.shock
    e.shock = reaction.shock
    e.phase = reaction.phase
    e.reaction =
      p.hp <= e.loss ? 'fall' : reaction.stop ? 'interrupt' : reaction.shock > 0.85 ? 'stagger' : 'flinch'
    p.queued = p.chain = p.counter = p.opening = 0
    unlink(p)
    if (p.drawing) cancelDraw(p)
    if (p.art && p.action) p.interrupted = true
    if (p.action && !p.connected) {
      p.momentum *= reaction.carry
      if (reaction.stop) {
        p.stoppedAt = p.age
        p.interrupted = true
        p.connected = true
      } else if (reaction.phase === 'drive') p.arc -= reaction.shock * 0.18
    }
    p.hp -= e.loss
    const pressure = b.ultimate && styleOf(striker.id) === 'shuo' ? 2.1 : 0.65
    e.broken = strain(p, facing && b.move && breakers[b.move] ? 100 : Math.ceil(damage * pressure))
    if (b.move) {
      const art = artOf(striker)
      const cut = art && 'cuts' in art ? art.cuts[striker.beat] : undefined
      p.push = direction * moves[b.move].push * ratio * (cut?.push ?? 1)
      if (cut?.lift && !striker.lifted && !p.air && !p.vault && !p.roll && ratio >= 0.6 && p.hp > 0) {
        p.air = true
        p.vy = cut.lift + 1.35
        striker.lifted = true
        e.launch = true
      } else if (p.air && striker.depth && striker.lifted) {
        e.aerial = true
        if (striker.art === 8) p.vy = Math.min(p.vy, -4.5)
      }
      if (p.hp && !striker.interrupted && !striker.guardBreak && striker.contactTick !== s.t) {
        striker.link = linkFrames
        striker.linkFrom = striker.art
      }
    }
    if (
      p.hp &&
      ((e.strikes ?? 0) >= maxStrikes || e.depth === scales.length - 1 || (e.total ?? 0) >= chainLimit)
    ) {
      e.release = true
      clearPressure(p)
      p.escape = escapeFrames
      p.push = direction * 0.86
      p.guardBreak = 0
      e.broken = false
      p.posture = Math.max(p.posture, 35)
      if (striker.series === b.series) {
        unlink(striker)
        if (b.move) striker.interrupted = true
      }
    }
    earn(striker, e)
    p.spirit = Math.min(100, p.spirit + e.loss)
    p.hit = 16
    p.wound = k
    p.struck = zone
    if (!p.hp) {
      lethal = u
      s.last = e
    }
  }
  // Resolve after both sides. A simultaneous trade cannot favour the
  // fighter processed first by removing the other's protection mid-tick.
  for (const i of [0, 1]) {
    if (s.p[i].contactTick === s.t && s.p[1 - i].contactTick !== s.t) clearPressure(s.p[1 - i])
  }
  s.shots = s.shots.filter((b) => Math.abs(b.x) < halfWidth(m) + 3 && !spent.has(b.id))
  if (s.ring || s.last) {
    const winner = s.ring ? scoreRing(s.ring, s.p) : s.p.findIndex((p) => p.hp > 0)
    if (winner === undefined) return
    s.winner = winner
    // Only a single knockout has a standing winner for the finishing shot.
    if (s.ring && s.ring.reason !== 'knockout') {
      s.last = undefined
      if (winner >= 0) s.score[winner]++
      s.phase = 'over'
      return
    }
    if (s.winner >= 0) s.score[s.winner]++
    s.phase = 'replay'
    s.wait = REPLAY
  }
}
// Decisions use visible state sampled at intervals. Difficulty reduces reaction
// delay and aim error, never damage, cooldowns, collision radius or health.
export function robot(random = Math.random, difficulty = 7, boss = false, report?: (name: Tactic) => void) {
  const level = clamp(difficulty, 1, 40),
    skill = 1 - Math.exp(-level / 13)
  const react = Math.round(33 - 26 * skill)
  let strategy: ReturnType<typeof tactics> | undefined
  let think = 0,
    movement = 0,
    recover = 0,
    aim = 0,
    power = 0,
    delay = 55,
    cycle = 0,
    lastRound = '',
    lead = 0,
    previous = 0,
    guard = 0,
    dodge = 0,
    hold = false,
    seen = 0,
    waitForSwing = false
  return (s: Match, i = 1): Input => {
    const c = idle(),
      p = s.p[i],
      o = s.p[1 - i],
      map = arena(s.map),
      round = s.round + '/' + s.sd
    if (s.phase !== 'fight') return c
    if (lastRound !== round) {
      lastRound = round
      strategy = level >= 7 ? tactics(level, random, G, report) : undefined
      lead = 0
      think = guard = movement = recover = dodge = cycle = 0
      delay = react + 20
      hold = waitForSwing = false
      previous = o.x
      seen = s.t
    }
    const dist = Math.abs(o.x - p.x),
      forward = Math.sign(o.x - p.x) || p.d
    const w = p.weapon,
      stats = arms[w],
      barrier = nearest(map, s.dents, p.x, forward)
    const divided = (p.x - barrier.x) * (o.x - barrier.x) < 0 && barrier.height > 0
    const close = Math.abs(p.x - barrier.x) < barrier.width / 2 + 0.89 && divided
    const melee = w === 'saber',
      reach = melee ? 1.42 : w === 'spear' ? 1.38 : 1.11
    delay--
    recover--
    dodge--
    guard--
    if (
      strategy &&
      s.fields &&
      !p.action &&
      !p.wind &&
      !p.drawing &&
      !p.switching &&
      !p.guardBreak &&
      grounded(p)
    ) {
      const zone = fieldAt(s, map.theme, p.x)
      if (zone && pulseIn(map.theme, s.t - zone.t) === Math.max(8, 27 - react)) {
        strategy.stop()
        hold = false
        guard = 0
        return { ...c, jump: true, cancel: true }
      }
      if (map.theme === 'sky' && !zone && !divided && !hold && dist > 2.3 && fieldAt(s, map.theme, o.x))
        return { ...c, move: forward }
    }
    if (
      p.opening &&
      p.opening <= 24 &&
      !p.roll &&
      !p.braceTicks &&
      !p.guardBreak &&
      dist < reach + 0.38 &&
      level >= 6
    ) {
      strategy?.stop()
      guard = 0
      hold = false
      if (melee) c.tap = true
      else c.altTap = true
      return c
    }
    if (strategy && !hold && guard <= 0) {
      if (divided || p.guardBreak) strategy.stop()
      else {
        const decision = strategy.run(
          s,
          i,
          halfWidth(map) + p.x * forward,
          think <= 1 || delay === 0,
          delay <= 0
        )
        if (decision) {
          think = 0
          movement = 0
          if (decision.art) {
            cycle++
            delay = react + 19
          }
          return { ...c, ...decision }
        }
      }
    }
    if (!p.action && !p.wind && !p.drawing && !p.switching && !p.roll && !p.vault) {
      if (--think <= 0) {
        think = react + Math.floor(random() * 4)
        lead = clamp(((o.x - previous) * 60) / Math.max(1, s.t - seen), -4, 4) * skill
        previous = o.x
        seen = s.t
        const threat = s.shots.some((b) => b.i !== i && (p.x - b.x) / b.vx > 0 && (p.x - b.x) / b.vx < 0.45)
        const approach = level >= 3 && (threat || (dist < 2.2 && !!o.action))
        if (approach && dodge <= 0 && random() < 0.07 + 0.94 * skill ** 1.7) {
          if (
            (melee || (w === 'spear' && !p.cd && level >= 8)) &&
            !p.guardBreak &&
            p.posture >= 30 &&
            !breakers[o.strike] &&
            random() < 0.65
          )
            guard = react + 9
          else if (!p.rd && !p.air && !p.charge && level > 11) {
            c.roll = true
            movement = forward
          } else c.jump = true
          dodge = 85
        }
        const ideal = melee ? 1 : w === 'knife' ? 3.7 : w === 'bow' ? 8.4 : o.weapon === 'bow' ? 5.2 : 6.2
        const chase = melee || dist > ideal + 1.35 || level === 18
        if (!c.roll) {
          movement =
            level === 1
              ? 0
              : chase
                ? forward
                : dist < ideal - 1.3
                  ? -forward
                  : random() < 0.45
                    ? random() < 0.5
                      ? 1
                      : -1
                    : 0
          if (
            !melee &&
            o.weapon === 'saber' &&
            dist < (w === 'bow' ? 2.35 : 3) &&
            !p.charge &&
            !p.rd &&
            !divided &&
            grounded(p) &&
            (w === 'knife' || (level >= 10 && w === 'bow')) &&
            level >= 4 &&
            (o.action || o.charge > 0)
          ) {
            c.roll = true
            movement = forward
          }
          if (dist <= reach + 0.1 && !c.roll) movement = melee ? 0 : level === 1 ? 0 : -forward
          if (halfWidth(map) - Math.abs(p.x) < 0.4 && p.x * movement > 0) movement = forward
          // The skirmisher's retreat ends with the next throw. A saber
          // cannot advance the attack cycle from outside striking range.
          if (!melee && level >= 9 && level <= 12 && dist < 4 && cycle % 3 === 1) movement = -forward
        }
        // Prefer the bridge crown or the uphill side of a dock when it gives a clean line.
        if (level >= 7 && !melee && dist > 3.1 && !p.air && !p.charge && !c.roll && cycle % 3 !== 2) {
          const up = ground(map, p.x + 1.15 * forward) - ground(map, p.x)
          const back = ground(map, p.x - 1.15 * forward) - ground(map, p.x)
          if (up > 0.2 || back > 0.2) movement = up > back ? forward : -forward
        }
        if (close && movement === forward && !p.air) {
          if (barrier.wear === 1 && !p.rd && level > 5) c.roll = true
          else if (!melee || cycle % 2 === 1) c.jump = true
        }
        if (
          level > 3 &&
          !p.charge &&
          recover < 0 &&
          guard <= 0 &&
          !c.roll &&
          !c.jump &&
          ((dist <= 1.95 && p.spare === 'saber' && !melee) ||
            (!s.ring && dist > 6.2 && melee && level >= 16 && p.spare !== 'saber' && random() < 0.65) ||
            (level >= 11 &&
              p.cd > 19 &&
              dist > 3 &&
              p.spare !== 'saber' &&
              !p.spareCd &&
              p.spare !== w &&
              random() < 0.36))
        ) {
          c.swap = true
          hold = false
          recover = 58
          delay = 11
        }
        if (o.air && strategy?.repeatedJumps(s, i)) lead += forward * 0.37
        if (level >= 15 && dist < 1.55 && !p.rd && !p.air && !p.charge && random() < 0.29) {
          c.roll = true
          movement = forward
          delay = 21
        }
        waitForSwing = !divided && dist < reach + 0.21
      }
      c.move = movement
      if (c.roll || c.swap) {
        hold = false
        return c
      }
      if (
        level >= 6 &&
        p.spirit === 100 &&
        !divided &&
        !c.jump &&
        !p.air &&
        !p.charge &&
        !p.cd &&
        !p.guardBreak &&
        !p.braceTicks &&
        !o.escape &&
        delay <= 0 &&
        (w === 'bow' || w === 'knife' ? dist < 7 : dist < 1.63)
      ) {
        c.ultimate = true
        hold = false
        guard = 0
        delay = react + 20
        return c
      }
      if (
        level > 6 &&
        !p.skillCd &&
        !p.cd &&
        !p.charge &&
        !p.air &&
        delay <= 0 &&
        ((melee && (p.counter || dist < 1.5)) || (!melee && dist < 1.45 && !special(p.id, w).projectile))
      ) {
        c.skill = true
        hold = false
        delay = react + 18
        return c
      }
      if (guard > 0 && (melee || w === 'spear')) {
        c.defend = true
        hold = false
        return c
      }
      if (!p.charge) hold = false
      if (!hold && !p.charge && delay <= 0) {
        if (level >= 7 && !p.cd && !divided && cycle % 3 === 1 && !c.jump && !p.guardBreak) {
          if (melee && dist < 1.95) c.art = o.guard ? 2 : dist > 1.5 ? 3 : 1
          else if (w === 'spear' && dist < 2.1) c.art = dist > 1.65 ? 3 : 4
          else if (w === 'knife' && dist < 4.5) c.art = dist < 1.4 ? 3 : 2
          else if (w === 'bow' && dist < 8.5) c.art = dist < 1.5 ? 3 : 4
          if (c.art) {
            cycle++
            delay = react + 16
            return c
          }
        }
        if (melee) {
          if (dist < 2.09 || close) {
            power =
              level === 13
                ? 4
                : level === 14
                  ? 27
                  : level >= 15 && random() < 0.55
                    ? 24 + Math.floor(random() * 10)
                    : 3
            hold = true
            cycle++
          }
        } else if (waitForSwing && dist < reach + 0.25 && !divided && (w !== 'spear' || p.cd < 6)) {
          c.alt = true
          delay = react + 12
          cycle++
        } else if (p.cd === 0) {
          cycle++
          hold = true
          power = Math.ceil(stats.charge * clamp(0.45 + dist / 25 + random() * 0.18, 0.52, 1))
          aim = (random() * 2 - 1) * (0.11 + 1.63 * (1 - skill) + 0.4 * Math.sin(Math.PI * skill) ** 2)
          if (divided && level > 4 && cycle % 3 === 0 && Math.abs(p.x) > 1.4) c.jump = true
        }
      }
      if (hold) {
        if (!melee) {
          const speed = stats.base + ((stats.speed - stats.base) * power) / stats.charge
          const x = Math.max(0.12, dist - (w === 'spear' ? 1.27 : w === 'bow' ? 0.91 : 0.68))
          const y = o.y + 1.32 - p.y - (w === 'spear' ? RELEASE_Y : 1.5) + aim
          const X = Math.max(0.14, x + lead * forward * clamp(x / speed, 0, 0.85))
          const delta = speed ** 4 - G * (G * X * X + 2 * y * speed * speed)
          c.angle = clamp(
            delta < 0 ? 39 : (Math.atan((speed * speed - Math.sqrt(delta)) / (G * X)) * 180) / Math.PI,
            -31,
            60
          )
          if (divided && cycle % 3 === 1 && !p.air) {
            const a = rad(c.angle),
              t = Math.max(0, (Math.abs(p.x - barrier.x) - 0.7) / (speed * Math.cos(a)))
            if (p.y + 1.46 + t * (speed * Math.sin(a) - G * t * 0.5) < barrier.base + barrier.height)
              c.angle += 5
          }
        }
        c.down = p.charge < power
        if (!c.down && level > 6 && cycle % 3 === 0 && !p.skillCd && special(p.id, w).projectile && !melee)
          c.skill = true
        if (!c.down) {
          hold = false
          delay = Math.floor(
            (melee ? 41 : w === 'knife' ? 30 : w === 'bow' ? 44 : 40) +
              react * (0.93 + random()) +
              (boss ? -6 : 5)
          )
        }
      }
    } else {
      hold = false
      c.move = p.roll ? p.rollDir : 0
    }
    return c
  }
}
// Predict only the local pose between snapshots. Projectiles, HP and scores stay authoritative.
export function predict(s: Match, i: number, c: Input, ms: number) {
  const p = { ...s.p[i] },
    q = {
      ...s,
      p: [...s.p],
      attacks: [...s.attacks],
      hits: [...s.hits],
      events: [] as Cue[],
      shots: [] as Shot[],
    }
  q.p[i] = p
  for (let j = 0; j < clamp(Math.floor(ms * 0.06) + 1, 1, 4); j++) {
    act(
      q,
      i,
      j
        ? {
            ...c,
            art: 0,
            ultimate: false,
            skill: false,
            swap: false,
            roll: false,
            jump: false,
            tap: false,
            altTap: false,
            defendTap: false,
          }
        : c
    )
    faceOpponent(p, q.p[1 - i])
  }
  return { ...s, p: q.p }
}
