import type { Theme } from './catalog'
import type { Fighter, Match } from './game'

export const grounds = {
  ink: {
    name: '碎石震波',
    prop: '石灯',
    color: '#ffc07a',
    radius: 2.8,
    duration: 78,
    hint: '跳起避震，架防减轻冲击',
  },
  sun: {
    name: '疾风跑道',
    prop: '跨栏',
    color: '#91fff2',
    radius: 3,
    duration: 360,
    hint: '在光带内跑动加速，抢步追击',
  },
  sky: {
    name: '聚气阵',
    prop: '金灯',
    color: '#ffe285',
    radius: 1.55,
    duration: 360,
    hint: '独占金圈积攒战意，逼退对手',
  },
  city: {
    name: '连环电弧',
    prop: '电箱',
    color: '#74eeff',
    radius: 2.4,
    duration: 198,
    hint: '三次放电，跳起或撤出蓝圈',
  },
  dock: {
    name: '破箱潮涌',
    prop: '货箱',
    color: '#8fceff',
    radius: 3.6,
    duration: 228,
    hint: '顺击打方向推人，架防站稳',
  },
} as const
export const warning = 48
export const pulseGap = 60
export type Field = { x: number; t: number; direction: number; cover: number }
export function pulseIn(theme: Theme, age: number) {
  if (theme === 'ink' && age <= warning) return warning - age
  if (theme === 'city' && age <= warning + 2 * pulseGap)
    return age <= warning ? warning - age : (warning + 2 * pulseGap - age) % pulseGap
  return Infinity
}
// Overlapping workshop props never stack bonuses. Newest takes precedence.
export function fieldAt(s: Match, theme: Theme, x: number) {
  const { duration, radius } = grounds[theme]
  for (let i = (s.fields?.length ?? 0) - 1; i >= 0; i--) {
    const zone = s.fields![i]
    if (s.t - zone.t >= duration) break
    if (s.t >= zone.t && Math.abs(x - zone.x) <= radius) return zone
  }
}
export function grounded(p: Fighter) {
  return !p.air && !p.vault && !p.roll
}
export function footing(s: Match, theme: Theme, p: Fighter, v: number) {
  if (!grounded(p) || (theme !== 'sun' && theme !== 'dock')) return v
  const zone = fieldAt(s, theme, p.x)
  if (!zone) return v
  if (theme === 'sun') return !p.guard && !p.action && !p.charge && !p.wind ? v * 1.45 : v
  return !p.guard && s.t - zone.t >= warning ? v + zone.direction * 2.6 : v
}
export function fieldHint(s: Match, theme: Theme, i: number) {
  const rule = grounds[theme]
  const zone = fieldAt(s, theme, s.p[i].x) ?? s.fields?.at(-1)
  if (!zone) return ''
  const age = s.t - zone.t
  if (age < 0 || age >= rule.duration) return ''
  const countdown = pulseIn(theme, age)
  const left = Math.ceil((rule.duration - age) / 60)
  if (Number.isFinite(countdown)) return `${rule.name} · ${(countdown / 60).toFixed(1)} 秒　跳起或撤离`
  if (theme === 'city' || theme === 'ink') return `${rule.name} · 冲击结束`
  if (theme === 'dock')
    return `潮涌 ${zone.direction > 0 ? '→' : '←'}　${age < warning ? '即将来袭' : '架防站稳'} · ${left} 秒`
  if (theme === 'sky') {
    const inside = s.p.map((p) => grounded(p) && Math.abs(p.x - zone.x) <= rule.radius)
    return `聚气阵 · ${inside[i] ? (inside[1 - i] ? '双方争夺' : '我方聚气') : inside[1 - i] ? '对方聚气' : '进入金圈'}　${left} 秒`
  }
  return `疾风跑道 · 光带内跑动加速　${left} 秒`
}
