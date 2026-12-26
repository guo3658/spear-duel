import { adjustment, type FX, type LensKey } from './choreography'
import { Arena, clamp } from './catalog'
import type { Fighter } from './game'
export const weapons = ['spear', 'bow', 'knife', 'saber'] as const
export type Weapon = (typeof weapons)[number]
export type GearId = string
export type Kit = [GearId, GearId]
export const defaultKit = (): Kit => ['spear', 'saber']
export function validKit(v: unknown): v is Kit {
  return (
    Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'string' && Object.hasOwn(equipment, x))
  )
}
export const arms = {
  spear: {
    name: '长矛',
    sub: '突刺',
    main: '蓄力投掷',
    hint: '远投与突刺兼备，适合控制距离',
    cd: 36,
    charge: 58,
    base: 7,
    speed: 20,
    damage: [28, 17, 10],
  },
  bow: {
    name: '弓箭',
    sub: '推击',
    main: '拉弓射箭',
    hint: '箭速快、弹道平直，推开贴身对手',
    cd: 34,
    charge: 44,
    base: 10,
    speed: 26,
    damage: [22, 15, 9],
  },
  knife: {
    name: '飞刀',
    sub: '短刺',
    main: '快速投刀',
    hint: '快速连投，近身短刺收招最快',
    cd: 18,
    charge: 21,
    base: 13,
    speed: 18,
    damage: [14, 10, 7],
  },
  saber: {
    name: '大刀',
    sub: '格挡',
    main: '轻斩 / 重斩',
    hint: '点按挥砍，长按重斩，可正面格挡',
    cd: 0,
    charge: 34,
    base: 0,
    speed: 0,
    damage: [0, 0, 0],
  },
}
export const moves = {
  jab: { name: '突刺', wind: 8, active: 7, end: 32, reach: 1.61, damage: [23, 16, 12], push: 0.28 },
  shove: { name: '推击', wind: 6, active: 6, end: 36, reach: 1.05, damage: [6, 5, 4], push: 1.42 },
  stab: { name: '短刺', wind: 5, active: 6, end: 21, reach: 1.06, damage: [14, 11, 8], push: 0.13 },
  slash: { name: '横斩', wind: 9, active: 9, end: 34, reach: 1.58, damage: [24, 17, 12], push: 0.34 },
  cleave: { name: '重斩', wind: 14, active: 12, end: 49, reach: 1.72, damage: [34, 26, 20], push: 0.62 },
}
export type Move = keyof typeof moves
export const secondary = { spear: 'jab', bow: 'shove', knife: 'stab', saber: 'slash' } as const
export const halfWidth = (map: Arena) => (map.theme === 'ink' || map.theme === 'city' ? 8.875 : 10.65)
export const smooth = (u: number) => clamp(u) ** 2 * (3 - 2 * clamp(u))
export function swing(p: Fighter) {
  const move = moves[p.strike],
    t = p.age
  const attack = p.action ? smooth((t - move.wind + 3) / (move.active + 2)) : 0
  const back = p.action ? smooth((t - move.wind - move.active) / (move.end - move.wind - move.active)) : 0
  const lift = p.action ? (p.windup + (1 - p.windup) * smooth(t / move.wind)) * (1 - attack) : 0
  const drive = attack * (1 - back)
  const tilt =
    p.guard || (p.blockPose && !p.action && p.weapon === 'saber')
      ? 0.84 + 0.59 * smooth(p.blockPose || 1)
      : p.weapon === 'saber'
        ? p.action && p.strike === 'slash'
          ? 0.84 + 0.12 * lift - drive * 1.12
          : 0.84 + 0.95 * (p.action ? lift : clamp(p.charge / 30)) - drive * 1.51
        : p.weapon === 'spear'
          ? 0.24 * (1 - drive) - 0.18 * drive
          : p.weapon === 'knife'
            ? 0.45 * (1 - drive) - 0.12 * drive
            : 0
  const arc = p.arc || 0
  const change =
    p.variant === 3
      ? -(p.art && p.weapon === 'saber' ? 1.56 : 0.92) * lift + 0.68 * drive
      : p.variant === 5
        ? -0.45 * drive
        : 0
  const prepare =
    p.art && p.action
      ? (p.weapon === 'saber'
          ? p.variant === 5
            ? -1.24
            : 0
          : p.variant === 2
            ? 0.53
            : p.variant === 5
              ? -0.57
              : p.variant === 4
                ? 0.29
                : -0.12) * lift
      : 0
  return {
    drive,
    lift,
    tilt:
      tilt +
      prepare +
      adjustment(p, move.end).edge +
      (p.weapon === 'saber' && p.action && p.inherited
        ? 0.59 * p.inherited * (1 - smooth(t / move.wind))
        : 0) +
      p.grade * drive +
      (arc * drive + change) * (p.action ? 1 : 0) +
      (gearOf(p)?.angle || 0),
  }
}

// A selectable weapon can reuse one of the four rig families.
export type CameraKey = { at: number; scale: number; yaw: number }
export function sampleCamera(keys: CameraKey[] | undefined, frame: number) {
  if (!keys?.length || !Number.isFinite(frame)) return
  let prev = { at: 0, scale: 1, yaw: 0 }
  for (let i = 0; i <= keys.length; i++) {
    const next = keys[i] || { at: 150, scale: 1, yaw: 0 }
    if (frame <= next.at) {
      const t = smooth((frame - prev.at) / (next.at - prev.at))
      return { scale: prev.scale + (next.scale - prev.scale) * t, yaw: prev.yaw + (next.yaw - prev.yaw) * t }
    }
    prev = next
  }
}
export type Gear = {
  impact?: FX
  lens?: LensKey[]
  keys?: CameraKey[]
  id: GearId
  family: Weapon
  name: string
  power: number
  reach: number
  grip: number
  support: number
  angle: number
  zoom: number
  orbit: number
  flash: number
  chain: number
  link: number
  body: number
  focus: number
  slow: number
}
export const equipment: Record<string, Gear> = Object.fromEntries(
  weapons.map((id) => [
    id,
    {
      id,
      family: id,
      name: arms[id].name,
      power: 1,
      reach: 1,
      grip: 0,
      support: 0,
      angle: 0,
      zoom: 0.94,
      orbit: 0.22,
      flash: 1,
      chain: 17,
      link: 1,
      body: 26,
      focus: id === 'saber' ? 60 : id === 'knife' ? 37 : 65,
      slow: 0.55,
    },
  ])
)
export const family = (id: GearId): Weapon => equipment[id].family
export const gearOf = (p: Fighter) => equipment[p.gear] || equipment[p.weapon]
export const rules = (p: Fighter) => moves[p.strike]
export const breakers: Record<Move, boolean> = {
  cleave: true,
  slash: false,
  jab: false,
  shove: false,
  stab: false,
}
