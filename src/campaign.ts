import { heroes, maps } from './catalog'
import type { Kit } from './arsenal'

const chapters = [
  {
    map: 1,
    title: '初锋',
    fights: ['起手试锋', '追逐移动靶', '迎风闪避', '枪出如虹'],
    hints: [
      '蓄力瞄准站定的对手，松手发射',
      '跟着对手的移动调整落点',
      '观察抬手动作，跳起或翻滚',
      '小心近身突刺，抓住补矛空当',
    ],
  },
  {
    map: 0,
    title: '渡桥',
    fights: ['越过石灯', '断壁借力', '抢占桥顶', '弦上惊鸿'],
    hints: [
      '起跳越过完整的石灯',
      '击损石灯，靠近后向前翻滚即可翻越',
      '击碎石灯争夺桥顶，逼近弓手',
      '变化起跳时机，诱使弓手射空',
    ],
  },
  {
    map: 4,
    title: '夜航',
    fights: ['暗雨', '刃间一隙', '跟上潮汐', '回头刃'],
    hints: ['注意飞刀的快速连投', '趁对手补刀时靠近', '追上后撤的对手，别让出高台', '提防佯退后的回身短刺'],
  },
  {
    map: 3,
    title: '霓虹',
    fights: ['横刀', '蓄势', '错身', '迟锋'],
    hints: [
      '持大刀按住格挡，或跳出刀锋范围',
      '重斩能破防，观察抬刀动作',
      '向前翻滚绕到对方背后',
      '刀客会延迟出手，别过早闪避',
    ],
  },
  {
    map: 2,
    title: '登顶',
    fights: ['居高临下', '步步紧逼', '虚实之间', '巅峰对决'],
    hints: [
      '高抛或抢占高台，避开远射',
      '用推击和翻滚摆脱追击',
      '变换打法，避开预判',
      '读懂换武器的时机，击败最后的守卫',
    ],
  },
]
const kits: Kit[] = [
  ['spear', 'saber'],
  ['spear', 'knife'],
  ['spear', 'bow'],
  ['spear', 'saber'],
  ['bow', 'spear'],
  ['bow', 'knife'],
  ['spear', 'bow'],
  ['bow', 'saber'],
  ['knife', 'spear'],
  ['knife', 'bow'],
  ['knife', 'saber'],
  ['knife', 'saber'],
  ['saber', 'spear'],
  ['saber', 'bow'],
  ['saber', 'knife'],
  ['saber', 'spear'],
  ['bow', 'spear'],
  ['saber', 'knife'],
  ['knife', 'bow'],
  ['spear', 'saber'],
]
export const levels = chapters.flatMap((ch, a) =>
  ch.fights.map((name, b) => {
    const n = a * 4 + b
    return {
      id: 'duel-' + (n + 1),
      map: maps[ch.map],
      title: ch.title,
      name,
      hint: ch.hints[b],
      difficulty: n + 1,
      requires: n ? 'duel-' + n : '',
      level: n + 1,
      boss: b === 3,
      opponent: heroes[[1, 6, 5, 7, 0, 2, 5, 0, 4, 9, 8, 5, 3, 7, 2, 8, 6, 9, 4, 2][n]],
      kit: kits[n],
    }
  })
)
export type Stage = (typeof levels)[number]
export function endless(n: number, seed: number): Stage {
  const boss = n % 5 === 0
  const pick = (salt: number, count: number) => {
    const x = Math.sin(seed + n * 135.71 + salt) * 9316.737
    return Math.floor((x - Math.floor(x)) * count)
  }
  return {
    ...levels[pick(8, levels.length)],
    id: 'wave-' + n,
    name: '无尽挑战',
    level: Math.min(40, 4 + n + (boss ? 3 : 0)),
    boss,
    difficulty: Math.min(40, 4 + n + (boss ? 3 : 0)),
    map: maps[(n + seed) % maps.length],
    opponent: heroes[pick(13, heroes.length)],
    kit: kits[pick(31, kits.length)],
  }
}
export type Progress = { v: 1; done: string[]; best: number; won: number; attacks: number; hits: number }
export const emptyProgress = (): Progress => ({ v: 1, done: [], best: 0, won: 0, attacks: 0, hits: 0 })
export const progressKey = 'duel.progress.v1'
export function unlocked(p: Progress, l: Stage) {
  return !l.requires || p.done.includes(l.requires) || p.done.includes(l.id)
}
export function readProgress(data: string | null) {
  const result = emptyProgress()
  if (!data) return result
  const src = JSON.parse(data)
  if (src?.v !== 1 || !Array.isArray(src.done)) throw Error('存档格式有误')
  for (const l of levels) {
    if (!src.done.includes(l.id) || !unlocked(result, l)) continue
    result.done.push(l.id)
  }
  for (const key of ['best', 'won', 'attacks', 'hits'] as const)
    if (Number.isSafeInteger(src[key]) && src[key] >= 0) result[key] = src[key]
  return result
}
export function settle(
  old: Progress,
  stage: Stage,
  wave: number,
  won: boolean,
  attacks: number,
  hits: number
) {
  const next = {
    ...old,
    done: [...old.done],
    won: old.won + Number(won),
    attacks: old.attacks + attacks,
    hits: old.hits + hits,
  }
  if (won) {
    if (wave) next.best = Math.max(old.best, wave)
    else if (levels.some((l) => l.id === stage.id) && unlocked(old, stage) && !old.done.includes(stage.id))
      next.done.push(stage.id)
  }
  return next
}
