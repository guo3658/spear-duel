import { actor, arena, ground } from './catalog'
import { moves, type Kit } from './arsenal'
import type { Input, Match } from './game'
import { canLink, linkFrames } from './links'
import { ultimate } from './spirit'

const styles = {
  bait: { name: '诱攻', hint: '后撤引你追击，再回身抢攻', kit: ['saber', 'spear'] },
  rush: { name: '强攻', hint: '抢步近身，挑空后追击', kit: ['spear', 'saber'] },
  guard: { name: '守反', hint: '架刀试探，抓住收招空当', kit: ['saber', 'bow'] },
  range: { name: '游射', hint: '边退边射，预判起跳落点', kit: ['bow', 'knife'] },
} satisfies Record<string, { name: string; hint: string; kit: Kit }>
export function strategy(id: string) {
  const base = actor(id)?.baseId || id
  if (['chuan', 'lan'].includes(base)) return styles.bait
  if (['ilay', 'lorn'].includes(base)) return styles.guard
  if (['yue', 'kane', 'shuo'].includes(base)) return styles.range
  return styles.rush
}
export function tacticalKit(id: string): Kit {
  if ((actor(id)?.baseId || id) === 'shuo') return ['knife', 'bow']
  return [...strategy(id).kit]
}

// Only the dedicated practice HUD subscribes to these decisions.
export const advice = {
  抢步近身: '迎着对方的脚步出招',
  佯退: '别急着追，等他回身',
  回身抢攻: '迎刀防御，或向后翻滚',
  架刀试探: '延迟出手，别撞上弹反',
  抢步突进: '迎击或向后闪开',
  近身挑空: '防住起手，别让他追击',
  空中追击: '落地后拉开距离',
  命中变招: '留意下一击，及时防御',
  重斩破防: '松开防御，迎刀弹反或翻滚',
  截击落点: '下一次换个起跳时机',
  等待翻滚: '试试走近后停步',
  抢收招: '缩短连招，留出防守时间',
  逼近弓手: '近身用前 + J 推开',
  避开刀锋: '换用远程或踏步追击',
  截住长矛: '换个蓄力节奏再投',
  防备飞刀: '延迟出手，等他撤防',
  退步快射: '向前翻滚，拉近距离',
  调整架势: '跟进一步，压住他',
}
export type Tactic = keyof typeof advice
type Plan = { name: Tactic; input: Partial<Input>; frames: number }
const plan = (name: Tactic, input: Partial<Input>, frames = 1): Plan => ({ name, input, frames })

// A round-local controller. Timed footwork commits to its original direction,
// so a player can stop short, cross behind it or catch the retreat.
export function tactics(
  level: number,
  random: () => number,
  gravity: number,
  report?: (name: Tactic) => void
) {
  let active: Plan | undefined
  let readyAt = 0,
    probeAt = 0,
    retreatAt = 0,
    quickShotAt = 0,
    lastLink = 0
  let baitUntil = 0,
    lastThrow = -Infinity,
    waitedUntil = 0,
    lastEvent = 0
  const jumps: number[] = [],
    rolls: number[] = []
  function observe(s: Match, i: number) {
    for (const e of s.events) {
      if (e.id <= lastEvent) continue
      lastEvent = e.id
      if (e.i === i) continue
      if (e.k === 'jump') jumps.push(e.t)
      if (e.k === 'roll') rolls.push(e.t)
      if (e.k === 'throw' && e.weapon === 'spear') lastThrow = e.t
    }
    for (const times of [jumps, rolls]) while (times.length && times[0] < s.t - 300) times.shift()
  }
  function decide(s: Match, i: number, space: number, attack: boolean) {
    observe(s, i)
    const p = s.p[i],
      o = s.p[1 - i],
      w = p.weapon
    const d = Math.sign(o.x - p.x) || p.d,
      dist = Math.abs(o.x - p.x)
    const close = w === 'saber' || w === 'spear',
      style = strategy(p.id)
    const armed = !p.cd && attack && s.t >= readyAt && !o.escape
    if (p.spirit === 100 && armed && dist < (close ? 1.63 : 7)) return
    if (p.posture < 27 && space > 1.1 && dist < 2.4 && s.t >= retreatAt) {
      retreatAt = s.t + 125
      return plan('调整架势', { move: -d }, 16)
    }
    if (armed && o.guard && o.guardTime > 12 && dist < 1.7 && w === 'saber')
      return plan('重斩破防', { art: 2 })
    if (armed && o.roll && rolls.length >= 2 && dist < 4 && s.t >= waitedUntil) {
      waitedUntil = s.t + 85
      return plan('等待翻滚', {}, o.roll + 2)
    }
    const late = o.action && o.age >= moves[o.strike].wind + moves[o.strike].active
    if (
      armed &&
      !o.roll &&
      (o.guardBreak || late || o.switching || (o.weapon === 'spear' && s.t - lastThrow < 27))
    ) {
      if (close && dist < 2.16) return plan('抢收招', { art: dist < 1.48 ? 1 : 3 })
      if (!close && dist > 1.45 && dist < 7) return plan('抢收招', { art: 1 })
    }
    if (armed && jumps.length >= 2 && o.air && o.vy < 0 && !o.roll && dist < (close ? 2.1 : 8)) {
      // Estimate time to ground from the visible descent. Don't track the
      // opponent during the wait: changing direction can spoil the read.
      const height = Math.max(0, o.y - ground(arena(s.map), o.x))
      const fall = ((Math.sqrt(o.vy * o.vy + 2 * gravity * height) + o.vy) * 60) / gravity
      const windup = close ? 8 : w === 'bow' ? 14 : 11
      if (fall > windup + 2) return plan('截击落点', {}, Math.ceil(fall - windup))
      if (!close && dist > 1.5) return plan('截击落点', { art: w === 'bow' ? 5 : 2 })
      if (close) return plan('截击落点', { art: 3 })
    }
    if (armed && baitUntil > s.t && !o.roll) {
      if (dist > 2.12 && dist < 3.4)
        return plan('回身抢攻', { move: d }, Math.ceil(((dist - 1.88) * 60) / 3.85))
      baitUntil = 0
      if (dist <= 2.12) return plan('回身抢攻', { art: dist < 1.48 ? 1 : 3 })
    }
    if (s.t >= probeAt) {
      if (o.weapon === 'bow' && close && dist > 2.2 && dist < 6 && o.charge) {
        probeAt = s.t + 85
        return plan('逼近弓手', { move: d, defend: !p.cd }, 18)
      }
      if (
        o.weapon === 'saber' &&
        dist < 2.25 &&
        (o.charge > 12 || (o.action && o.strike === 'cleave')) &&
        !p.rd &&
        space > 1.6
      ) {
        probeAt = s.t + 90
        return plan('避开刀锋', { move: -d, roll: true })
      }
      if (close && !p.cd && dist < 6.5 && p.posture > 36) {
        if (o.weapon === 'knife' && o.charge) {
          probeAt = s.t + 80
          return plan('防备飞刀', { defend: true }, 20)
        }
        if (o.weapon === 'spear' && o.charge > 20 && dist > 2.1) {
          probeAt = s.t + 108
          return plan('截住长矛', { defend: true, move: d }, 32)
        }
      }
      if (close && dist < 2.45 && !p.cd && !o.roll && !o.air && !o.charge) {
        if (style === styles.bait && space > 0.9 && dist < 2.08) {
          probeAt = s.t + 132
          baitUntil = s.t + 80
          return plan('佯退', { move: -d }, 23)
        }
        if (style === styles.guard && p.posture > 45) {
          probeAt = s.t + 132
          return plan('架刀试探', { defend: true, move: dist > 1.6 ? d : 0 }, 22)
        }
      }
    }
    if (
      style === styles.rush &&
      w === 'spear' &&
      !p.cd &&
      dist > 1.57 &&
      dist < 5.8 &&
      !o.action &&
      !o.roll &&
      !o.charge
    ) {
      return plan('抢步近身', { move: d }, Math.min(20, Math.ceil(((dist - 1.4) * 60) / 3.85)))
    }
    if (!armed || o.roll || o.air) return
    if (
      !close &&
      dist > 1.5 &&
      dist < (style === styles.range ? 7 : 3.1) &&
      space > 0.7 &&
      s.t >= quickShotAt
    ) {
      // After a snap shot, spend a cycle aiming or repositioning.
      quickShotAt = s.t + 140
      return plan('退步快射', { art: 5 })
    }
    if (close && dist < 2.12 && (style === styles.rush || random() < 0.42)) {
      if (dist < 1.57) return plan('近身挑空', { art: 4 })
      return plan('抢步突进', { art: 3 })
    }
  }
  function follow(s: Match, i: number) {
    const p = s.p[i],
      o = s.p[1 - i]
    if (
      !p.link ||
      p.relay ||
      p.pendingArt ||
      p.pendingJump ||
      p.pendingSwap ||
      p.air ||
      p.interrupted ||
      p.depth >= (level >= 15 ? 2 : 1) ||
      p.link > linkFrames - Math.max(6, 13 - Math.floor(level / 2)) ||
      p.action === lastLink ||
      !p.action ||
      o.escape ||
      Math.abs(p.x - o.x) > 2.08
    )
      return
    lastLink = p.action
    const pursuit = p.lifted && o.air
    const chance = (strategy(p.id) === styles.rush ? 0.48 : 0.26) + Math.min(0.36, level * 0.018)
    if (random() >= chance || (p.art === ultimate && !pursuit)) return
    if (pursuit && !p.cd) return plan('空中追击', { jump: true, art: 2 })
    const art = p.weapon === 'bow' || p.weapon === 'knife' ? 5 : p.linkFrom === 3 ? 4 : 3
    if (canLink(p, art)) return plan('命中变招', { art })
  }
  return {
    repeatedJumps(s: Match, i: number) {
      observe(s, i)
      return jumps.length >= 2
    },
    stop() {
      active = undefined
      baitUntil = 0
    },
    run(s: Match, i: number, space: number, sample: boolean, attack: boolean) {
      const p = s.p[i]
      if (
        p.hit ||
        p.guardBreak ||
        p.braceTicks ||
        p.roll ||
        p.vault ||
        p.switching ||
        p.air ||
        p.wind ||
        p.drawing ||
        p.charge
      ) {
        active = undefined
        return
      }
      if (!active) {
        active = p.action ? follow(s, i) : sample ? decide(s, i, space, attack) : undefined
        if (!active) return
        if (active.input.art) readyAt = s.t + 48
        report?.(active.name)
      }
      // Pause after twelve ticks of retreat. The pause is a real opening.
      const cmd = active.name === '佯退' && active.frames <= 11 ? {} : active.input
      if (--active.frames <= 0) active = undefined
      return cmd
    },
  }
}
