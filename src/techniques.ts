import { labels } from './choreography'
import { clamp, type Hero } from './catalog'
import type { Fighter, Body } from './game'
import type { Weapon, Move } from './arsenal'

// Ordered by weapon family. The role key survives reordering the portrait gallery.
const forms = {
  qinghe: ['撤步探龙', '退步穿杨', '回身飞叶', '撤步回斩', -0.32, -0.21, 0.91, 1],
  yue: ['滑步投枪', '踏步追风', '跨步直掷', '跨步斜劈', 0.42, 0.16, 1.09, 2],
  ilay: ['沉肩截刺', '定弦重箭', '架臂直掷', '架刀上撩', 0.09, -0.12, 1.04, 3],
  xing: ['掠影穿刺', '游弦快射', '疾风反掷', '抢步快斩', 0.31, -0.27, 0.84, 4],
  lan: ['退潮平刺', '侧身放箭', '侧步投刀', '回浪低扫', -0.22, -0.36, 0.97, 5],
  chuan: ['探步截枪', '短弓截击', '反腕摘星', '虚步挑刀', 0.16, -0.16, 0.92, 3],
  kane: ['踏地远掷', '稳步贯射', '转肩重投', '沉肩纵劈', 0.21, 0.26, 1.14, 2],
  lorn: ['压步长刺', '沉弓穿甲', '重手直掷', '压刀斜劈', 0.34, 0.32, 1.19, 2],
  shuo: ['低位截枪', '定点速射', '折腕快掷', '贴身反切', 0.13, -0.32, 0.95, 1],
  duo: ['沉身投枪', '开弓重射', '摆臂侧掷', '沉步破阵', 0.24, 0.24, 1.22, 5],
} as const
export type Style = keyof typeof forms
export type Signature = {
  combo?: number[]
  motion?: import('./choreography').Motion
  name: string
  step: number
  arc: number
  tempo: number
  variant: number
  lock: number
  power: number
  projectile: boolean
}
export function signature(style: string, w: Weapon): Signature {
  const f = forms[style as Style] || forms.qinghe
  const i = ({ spear: 0, bow: 1, knife: 2, saber: 3 } as const)[w]
  return {
    name: f[i],
    step: f[4],
    arc: f[5],
    tempo: f[6],
    variant: f[7],
    lock: w === 'knife' ? 73 : 104,
    // Keep the motion's timing, but narrow the power gap between the
    // quicker retreating techniques and the slower advancing ones.
    power: clamp(f[6] * 1.04, 1.02, 1.1),
    projectile: w === 'bow' || w === 'knife' || (w === 'spear' && ['yue', 'kane', 'duo'].includes(style)),
  }
}
export const specialties: Record<string, Signature> = {}
export const special = (id: string, w: Weapon) => specialties[id + '/' + w] || signature(id, w)
export const posture = (h: Hero) => (forms[(h.baseId || h.id) as Style] || forms.qinghe)[5]
export const phaseOf = (p: Fighter, rule: { wind: number; active: number }) =>
  !p.action ? 'rest' : p.age < rule.wind ? 'wind' : p.age < rule.wind + rule.active ? 'drive' : 'return'
export function response(
  p: Fighter,
  rule: { wind: number; active: number },
  part: Body,
  zone: number,
  force: number
) {
  const phase = phaseOf(p, rule)
  const leverage =
    part === 'head' ? 1.26 : part === 'arm' && zone >= 26 && zone < 36 ? 1.42 : part === 'leg' ? 1.13 : 1
  const shock = clamp(force * leverage, 0.16, 1.65)
  const stop = phase === 'wind' ? shock >= 0.47 : phase === 'drive' ? shock >= 1.31 : false
  const carry = stop ? 0 : clamp(1 - shock * (phase === 'drive' ? 0.47 : 0.77))
  return { phase, shock, carry, stop }
}
export const formName = (p: Fighter, normal: string) =>
  p.tech || (p.variant ? labels[p.weapon][p.variant] : normal)
