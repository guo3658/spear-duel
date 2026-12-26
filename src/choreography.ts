import { clamp, mix } from './catalog'
import { special } from './techniques'
import type { Fighter } from './game'
import type { Weapon } from './arsenal'

export const joints = {
  lean: '上身前倾',
  sink: '屈膝下沉',
  turn: '肩胯转角',
  hand: '主手前伸',
  lift: '主手抬高',
  off: '副手前伸',
  raise: '副手抬高',
  edge: '武器俯仰',
}
export const limits = {
  lean: 0.1,
  sink: 0.09,
  turn: 0.45,
  hand: 0.14,
  lift: 0.18,
  off: 0.14,
  raise: 0.18,
  edge: 0.55,
}
export type Joint = keyof typeof joints
export const combos = ['form1', 'form2', 'form3', 'form4', 'form5'] as const
export const clips = [
  'slash',
  'cleave',
  'stab',
  'jab',
  'shove',
  'guard',
  'hurt',
  'fall',
  'rest',
  'ready',
  'load',
  'riposte',
  'skill',
  ...combos,
] as const
export type Clip = (typeof clips)[number]
// XYZ translation in actor metres and local Euler corrections in radians.
export type BoneDelta = [number, number, number, number, number, number]
export type BoneMap = Record<string, BoneDelta>
export const emptyDelta = (): BoneDelta => [0, 0, 0, 0, 0, 0]
export const fingerBone = (k: string) => /hand(thumb|index|middle|ring|pinky)/.test(k)
export const bodyBone = (k: string) =>
  /^(hips|spine[0-9]*|neck|head|(right|left)(shoulder|arm|forearm|hand|upleg|leg|foot|toebase))$/.test(k)
export const boneLimit = (k: string, i: number) =>
  i >= 3 ? (bodyBone(k) ? 0.55 : 0.38) : bodyBone(k) ? 0.115 : fingerBone(k) ? 0.012 : 0.009
export type PoseKey = Record<Joint, number> & { at: number; bones?: BoneMap }
export type Motion = Partial<Record<Clip, PoseKey[]>>
export type LensKey = { at: number; zoom: number; pan: number; lift: number }
export type FX = { color: string; sparks: number; duration: number; shake: number }
export const defaultFX: FX = { color: '#ffb15a', sparks: 1, duration: 1, shake: 1 }
export const neutral = (at: number): PoseKey => ({
  at,
  lean: 0,
  sink: 0,
  turn: 0,
  hand: 0,
  lift: 0,
  off: 0,
  raise: 0,
  edge: 0,
})
const channels = Object.keys(joints) as Joint[]
export const labels: Record<Weapon, string[]> = {
  saber: ['横斩', '回斩', '斜劈', '上撩', '反手斩', '低扫'],
  spear: ['直刺', '收步再刺', '挑枪', '上挑', '回身刺', '低位突刺'],
  knife: ['短刺', '回切', '斜刺', '上挑', '反手刺', '下切'],
  bow: ['推击', '回拉推击', '斜推', '上架', '反推', '压弓'],
}

// A return, a change of level and a finishing stroke. Weapon families
// rotate the emphasis; an authored route always takes precedence.
const cuts: Record<string, number[]> = {
  qinghe: [1, 3, 5],
  yue: [2, 5, 4],
  ilay: [3, 1, 2],
  xing: [4, 3, 1],
  lan: [5, 1, 3],
  chuan: [3, 5, 2],
  kane: [2, 1, 5],
  lorn: [2, 4, 3],
  shuo: [1, 4, 2],
  duo: [5, 3, 2],
}
export function route(id: string, w: Weapon, link: number) {
  const s = special(id, w)
  if (s.combo) return s.combo
  const bias = { saber: 0, spear: 1, bow: 3, knife: 2 }[w]
  const seq = (cuts[id] ?? [s.variant, s.variant + 2, s.variant + 3]).map((n) => 1 + ((n - 1 + bias) % 5))
  if (w === 'saber' && link !== 1) seq[0] = link
  return seq
}
export function phase(p: Fighter, end: number, fall = 0): [Clip, number] | undefined {
  if (fall > 0) return ['fall', fall * 100]
  if (p.hit > 0) return ['hurt', (1 - p.hit / 16) * 100]
  if (p.braceTicks > 0) return ['guard', (1 - p.braceTicks / 15) * 100]
  if (p.action) {
    const clip = p.art
      ? p.strike
      : p.tech
        ? 'skill'
        : p.comboIndex
          ? combos[p.variant - 1]
          : p.variant === 3
            ? 'riposte'
            : p.strike
    return [clip ?? p.strike, (100 * p.age) / end]
  }
  if (p.guard || p.blockPose > 0.02) return ['ready', Math.min(99, p.blockPose * 99)]
  if (p.charge > 0)
    return ['load', Math.min(99, (100 * p.charge) / { saber: 34, bow: 44, knife: 21, spear: 58 }[p.weapon])]
  if (!p.air && !p.run && !p.roll && !p.vault && !p.cd && !p.wind) return ['rest', 50]
}
const zero = neutral(0)
export function sampleMotion(keys: PoseKey[] | undefined, at: number) {
  if (!keys?.length || at <= 0 || at >= 100) return zero
  let a = zero
  for (let i = 0; i <= keys.length; i++) {
    const b = keys[i] || neutral(100)
    if (at <= b.at) {
      const u = clamp((at - a.at) / (b.at - a.at)),
        t = u * u * (3 - 2 * u),
        out = neutral(at)
      for (const k of channels) out[k] = mix(a[k], b[k], t)
      if (a.bones || b.bones) {
        const bones: BoneMap = Object.create(null)
        for (const name of new Set([...Object.keys(a.bones ?? {}), ...Object.keys(b.bones ?? {})])) {
          const start = a.bones?.[name],
            end = b.bones?.[name],
            v = emptyDelta()
          for (let j = 0; j < 6; j++) v[j] = mix(start?.[j] ?? 0, end?.[j] ?? 0, t)
          bones[name] = v
        }
        out.bones = bones
      }
      return out
    }
    a = b
  }
  return zero
}
export function adjustment(p: Fighter, end: number, fall = 0) {
  const track = special(p.id, p.weapon).motion
  if (!track) return zero
  const state = phase(p, end, fall)
  return state ? sampleMotion(track[state[0]], state[1]) : zero
}
export function lensAt(keys: LensKey[] | undefined, t: number) {
  if (!keys?.length || t <= 0 || t >= 48) return
  let a = { at: 0, zoom: 1, pan: 0, lift: 0 }
  for (let i = 0; i <= keys.length; i++) {
    const b = keys[i] || { at: 48, zoom: 1, pan: 0, lift: 0 }
    if (t <= b.at) {
      const u = (t - a.at) / (b.at - a.at),
        v = u * u * (3 - 2 * u)
      return { zoom: mix(a.zoom, b.zoom, v), pan: mix(a.pan, b.pan, v), lift: mix(a.lift, b.lift, v) }
    }
    a = b
  }
}
