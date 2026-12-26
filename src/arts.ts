import type { Move, Weapon } from './arsenal'

// Ground commands come in J/K pairs: standing, advancing, retreating.
// The simulation alone selects the fourth pair when the fighter is airborne.
export function command(key: number, move: number, facing: number) {
  return key + (move ? (move * facing > 0 ? 2 : 4) : 0)
}
export const validCommand = (n?: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 6
export const directions = ['原地', '向前', '后退', '空中']
export type Cut = {
  kind: Move
  variant: number
  arc: number
  step: number
  tempo: number
  power: number
  push: number
  lift: number
}
type Volley = {
  draw: number
  load: number
  height: number
  step: number
  spread: number[]
  power: number
}
export type Art = { name: string; hint: string } & ({ cuts: Cut[] } | { shot: Volley })
export const cut = (
  kind: Move,
  variant: number,
  arc: number,
  step: number,
  tempo: number,
  power: number,
  push = 1,
  lift = 0
): Cut => ({ kind, variant, arc, step, tempo, power, push, lift })
const melee = (name: string, hint: string, ...cuts: Cut[]): Art => ({ name, hint, cuts })
const shot = (
  name: string,
  hint: string,
  draw: number,
  load: number,
  height: number,
  step: number,
  power: number,
  ...spread: number[]
): Art => ({ name, hint, shot: { draw, load, height, step, power, spread } })

export const arts: Record<Weapon, Art[]> = {
  spear: [
    melee(
      '连环三刺',
      '三次递进，末刺击退',
      cut('jab', 1, -0.21, 0.11, 0.53, 0.48, 0.22),
      cut('jab', 3, -0.38, 0.15, 0.54, 0.51, 0.3),
      cut('jab', 2, 0.08, 0.27, 0.81, 0.82, 1.45)
    ),
    melee('横扫千军', '低身横扫，逼退近敌', cut('jab', 5, -0.08, 0.08, 1.14, 1.04, 3.4)),
    melee('踏步穿心', '抢步直刺，追击后撤', cut('jab', 1, -0.08, 0.68, 0.93, 1.05)),
    melee('挑枪问天', '先沉后挑，挑起对手', cut('jab', 3, -0.21, 0.34, 1.06, 0.91, 0.55, 3.5)),
    melee('回马枪', '先退半步，再返身进刺', cut('jab', 4, -0.16, 0.26, 1.31, 1.23, 1.25)),
    melee('截膝枪', '退步下扎，截住逼近', cut('jab', 5, -0.38, -0.29, 0.85, 0.89, 2.1)),
    melee('飞身点刺', '空中斜刺，轻快落地', cut('jab', 1, -0.22, 0.21, 0.74, 1.03)),
    melee('坠星枪', '俯冲下扎，落地收枪', cut('jab', 2, -0.47, 0.43, 1.08, 1.32, 1.55)),
  ],
  saber: [
    melee(
      '双燕斩',
      '反手回刀，连续两斩',
      cut('slash', 4, -0.17, 0.13, 0.65, 0.62, 0.28),
      cut('slash', 1, 0.1, 0.21, 0.84, 0.83, 1.25)
    ),
    melee('沉肩断岳', '原地蓄势，重劈破防', cut('cleave', 2, -0.2, 0.04, 1.26, 1.14, 1.35)),
    melee('疾步横斩', '快速贴身，横刀截击', cut('slash', 1, -0.21, 0.62, 0.86, 0.86)),
    melee('撩月刀', '由下向上，挑空近敌', cut('slash', 3, -0.12, 0.26, 1, 0.92, 0.65, 3.8)),
    melee('退步反切', '收身反腕，留出距离', cut('slash', 4, 0.18, -0.32, 0.79, 0.85, 1.55)),
    melee('扫堂刀', '退半步扫腿，击退来敌', cut('slash', 5, -0.32, -0.1, 1.05, 1, 2.1)),
    melee('凌空回斩', '空中反向挥刀', cut('slash', 1, -0.36, 0.15, 0.81, 1.04)),
    melee('跳劈', '俯冲重斩，劈开防御', cut('cleave', 2, -0.28, 0.37, 0.92, 1.08, 1.19)),
  ],
  bow: [
    shot('疾风箭', '短拉快射，打断起手', 7, 0.49, 1.37, 0, 0.7, 0),
    shot('穿云箭', '满弦重箭，蓄力较久', 28, 1, 1.65, 0, 1.16, 0),
    melee('抢步撞弓', '弓身前撞，推开对手', cut('shove', 1, 0, 0.54, 0.82, 1.6, 1.2)),
    shot('双羽并射', '进步双箭，分取高低', 17, 0.83, 1.29, 0.33, 0.63, -3, 3),
    shot('退步截足', '边退边射，压低箭路', 10, 0.65, 0.54, -0.47, 0.87, 0),
    melee('挑弓解围', '撤步上推，短暂挑空', cut('shove', 3, 0.25, -0.12, 0.75, 1.4, 0.7, 3.35)),
    shot('飞燕俯射', '跳起快射，瞄准胸口', 5, 0.71, 1.36, 0.09, 0.88, 0),
    shot('落雁三矢', '空中三箭，扇形覆盖', 13, 0.9, 1.16, -0.22, 0.49, -7, 0, 7),
  ],
  knife: [
    shot('弹指飞刀', '抖腕速发，抢先出手', 3, 0.54, 1.47, 0, 0.74, 0),
    shot('分叶双刀', '双刀分投，封住上下路', 10, 0.85, 1.26, 0, 0.62, -4, 4),
    melee(
      '贴身双刺',
      '抢进连刺，第二刀上挑',
      cut('stab', 1, -0.27, 0.42, 0.73, 0.76, 0.3),
      cut('stab', 3, -0.23, 0.22, 0.84, 0.94, 1.2, 2.6)
    ),
    melee('滑步割腿', '滑进低切，压制后撤', cut('stab', 5, -0.35, 0.61, 1.09, 1.24, 1.6)),
    shot('退步掷刃', '后撤取胸，拉开间距', 8, 0.74, 1.28, -0.54, 0.94, 0),
    melee('反手封喉', '收步高切，反制贴身', cut('stab', 3, 0.02, -0.14, 0.9, 1.1, 2.3)),
    melee('飞身凿击', '空中扑刺，压向地面', cut('stab', 2, -0.54, 0.54, 1.15, 1.28, 1.65)),
    shot('天女散花', '空中扇投三刀', 6, 0.96, 1.21, 0.15, 0.48, -9, 0, 9),
  ],
}
