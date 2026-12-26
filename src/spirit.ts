import { actor } from './catalog'
import { arts, cut, type Art, type Cut } from './arts'
import type { Weapon } from './arsenal'
import type { Style } from './techniques'
import type { Cue, Fighter } from './game'

// Internal slot only. The room accepts an intent, never an art index or meter value.
export const ultimate = 9
type School = {
  title: string
  bonus: string
  color: string
  reward: (e: Cue) => number
  forms: Record<Weapon, Art>
}
// The spear and saber follow the same footwork. Only the saber can cleave.
function school(
  title: string,
  name: string,
  color: string,
  bonus: string,
  reward: School['reward'],
  hint: string,
  cuts: Cut[],
  draw: number,
  height: number,
  step: number,
  spread: number[],
  perk = ''
): School {
  const suffix = perk ? ' · ' + perk : ''
  const volley = (bow: boolean): Art => ({
    name,
    hint: `${step < 0 ? '撤步' : step > 0 ? '进步' : '定身'}${spread.length}发 · ${height > 1.5 ? '取上路' : height < 1 ? '截下路' : '取中路'}${suffix}`,
    shot: {
      draw: bow ? draw : Math.ceil(draw * 0.6),
      height,
      load: 1,
      step,
      spread,
      power: (bow ? 1.98 : 3.1) / spread.length,
    },
  })
  return {
    title,
    color,
    bonus,
    reward,
    forms: {
      saber: { name, hint: hint + suffix, cuts },
      spear: {
        name,
        hint: hint + suffix,
        cuts: cuts.map((c) => ({ ...c, kind: 'jab', power: c.power * (c.kind === 'cleave' ? 1.46 : 1.1) })),
      },
      bow: volley(true),
      knife: volley(false),
    },
  }
}
const schools: Record<Style, School> = {
  qinghe: school(
    '凌云',
    '青龙出水',
    '#78ffdc',
    '挑空或追击',
    (e) => (e.aerial ? 28 : e.launch ? 20 : 0),
    '低扫接上挑，可跳起追击',
    [cut('slash', 5, -0.24, 0.32, 0.66, 0.62, 0.25), cut('slash', 3, -0.16, 0.36, 0.89, 1.22, 0.6, 4.2)],
    14,
    1.36,
    0.22,
    [-4, 0, 4]
  ),
  yue: school(
    '贯日',
    '长虹贯日',
    '#ff9169',
    '投射命中',
    (e) => (e.loss && !e.move ? 9 : 0),
    '长步突进，直取中路',
    [cut('slash', 1, -0.12, 1.12, 1.18, 1.86, 1.8)],
    20,
    1.42,
    0.55,
    [0]
  ),
  ilay: school(
    '金刚',
    '镇殿伏魔',
    '#ffe485',
    '精准弹反',
    (e) => (e.defense === 'parry' ? 36 : 0),
    '沉肩重击',
    [cut('cleave', 2, -0.21, 0.29, 1.08, 1.2, 1.6)],
    20,
    1.22,
    0,
    [-2, 2],
    '起手回满架势'
  ),
  xing: school(
    '追风',
    '疾影三叠',
    '#7eeaff',
    '第二击起',
    (e) => (e.loss && (e.strikes ?? 0) > 1 ? 10 : 0),
    '快进三击，末击推远',
    [
      cut('slash', 1, -0.15, 0.42, 0.55, 0.51, 0.2),
      cut('slash', 4, 0.08, 0.18, 0.57, 0.55, 0.25),
      cut('slash', 1, -0.14, 0.3, 0.74, 0.8, 1.6),
    ],
    8,
    1.36,
    0.32,
    [-3, 0, 3]
  ),
  lan: school(
    '回澜',
    '潮生回浪',
    '#7cbcff',
    '极限闪避',
    (e) => (e.k === 'evade' ? 48 : 0),
    '先撤后进',
    [cut('slash', 4, 0.12, -0.24, 0.76, 0.68, 0.35), cut('slash', 1, -0.21, 0.96, 0.91, 1.13, 1.9)],
    12,
    1.27,
    -0.66,
    [-2, 2],
    '重置翻滚'
  ),
  chuan: school(
    '连环',
    '燕返双绝',
    '#f4d890',
    '变招接击',
    (e) => (e.loss && e.depth ? 16 : 0),
    '两段反切',
    [cut('slash', 4, 0.14, 0.21, 0.68, 0.77, 0.32), cut('slash', 5, -0.31, 0.46, 0.84, 1.02, 1.32)],
    12,
    0.84,
    0.1,
    [-3, 3],
    '重置 F 专属'
  ),
  kane: school(
    '鹰隼',
    '鹰击长空',
    '#b4ff9e',
    '命中头部',
    (e) => (e.loss && e.k === 'head' ? 12 : 0),
    '前冲上挑，挑飞对手',
    [cut('slash', 3, -0.09, 0.78, 0.91, 1.61, 1, 5)],
    15,
    1.76,
    0.18,
    [0]
  ),
  lorn: school(
    '铁壁',
    '山崩地裂',
    '#ffa65c',
    '普通格挡',
    (e) => (e.k === 'block' && !e.defense && !e.broken ? 14 : 0),
    '蓄势重击，大幅击退',
    [cut('cleave', 2, -0.25, 0.47, 1.34, 1.39, 2.5)],
    24,
    1.54,
    -0.16,
    [-1, 1]
  ),
  shuo: school(
    '截脉',
    '星罗封穴',
    '#d8aeff',
    '命中四肢',
    (e) => (e.loss && (e.k === 'arm' || e.k === 'leg') ? 20 : 0),
    '低切接快刺',
    [cut('slash', 5, -0.38, 0.53, 0.79, 0.73, 0.35), cut('slash', 1, -0.09, 0.22, 0.62, 0.89)],
    10,
    0.78,
    -0.18,
    [-6, -2, 2, 6],
    '额外削减架势'
  ),
  duo: school(
    '破军',
    '开山破阵',
    '#ff7863',
    '减伤前单击 ≥ 20',
    (e) => ((e.impact ?? e.loss ?? 0) >= 20 ? 23 : 0),
    '抢步横扫接沉重终击',
    [cut('slash', 5, -0.21, 0.36, 0.74, 0.58, 0.2), cut('cleave', 2, -0.18, 0.32, 1.04, 1.02, 1.75)],
    18,
    1.47,
    0.45,
    [-2, 0, 2]
  ),
}
export function styleOf(id: string): Style {
  const key = actor(id)?.baseId || id
  return Object.hasOwn(schools, key) ? (key as Style) : 'qinghe'
}
export const schoolOf = (id: string) => schools[styleOf(id)]
export const artOf = (p: Fighter, id = p.art) =>
  id === ultimate ? schoolOf(p.id).forms[p.weapon] : arts[p.weapon][id - 1]
export function spend(p: Fighter) {
  p.spirit = 0
  switch (styleOf(p.id)) {
    case 'ilay':
      p.posture = 100
      break
    case 'lan':
      p.rd = 0
      break
    case 'chuan':
      p.skillCd = 0
      break
  }
}
export function earn(p: Fighter, e: Cue) {
  // Shots keep their source even after a swap. Never fund a second cast with the first.
  if (e.loss && e.ultimate) return
  const base = e.loss
    ? 7 + Math.ceil(e.loss * 1.4)
    : e.k === 'evade' || e.defense === 'parry'
      ? 32
      : e.defense
        ? 12
        : e.broken
          ? 0
          : 14
  const bonus = schoolOf(p.id).reward(e)
  if (bonus && p.spirit + base < 100) e.bonus = Math.min(bonus, 100 - p.spirit - base)
  p.spirit = Math.min(100, p.spirit + base + bonus)
}
