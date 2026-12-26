import type { Fighter, Input } from './game'
import { arts, validCommand } from './arts'
import { moves } from './arsenal'

export const linkFrames = 22
export const maxStrikes = 6
export const scales = [1, 0.85, 0.7, 0.55]
export const escapeFrames = 24

// Flat fields are copied with the fighter by prediction and replay snapshots.
export const linkState = () => ({
  link: 0,
  linkFrom: 0,
  pendingArt: 0,
  pendingJump: false,
  pendingSwap: false,
  recovery: 0,
  relay: false,
  depth: 0,
  lifted: false,
  escape: 0,
  best: 0,
})
export function unlink(p: Fighter) {
  p.pendingArt = p.link = p.linkFrom = p.recovery = 0
  p.pendingJump = p.pendingSwap = p.relay = false
}
export function canLink(p: Fighter, key: number) {
  const weapon = p.pendingSwap ? p.spare : p.weapon
  const cd = p.pendingSwap ? p.spareCd : p.cd
  const id = p.air || p.pendingJump ? 7 + ((key - 1) % 2) : key
  return (
    (p.relay || p.pendingSwap || id !== p.linkFrom) &&
    (!cd || (weapon !== 'spear' && 'cuts' in arts[weapon][id - 1]))
  )
}

// Only a confirmed hit opens this path. Keep the active pose for at least
// five ticks, then play the recovery faster instead of snapping to rest.
export function linkInput(p: Fighter, c: Input, airborneTarget: boolean): Input {
  if (!p.link) return c
  if (
    c.cancel ||
    c.roll ||
    c.defend ||
    c.defendTap ||
    p.guardBreak ||
    p.interrupted ||
    p.charge ||
    p.wind ||
    (p.weapon === 'saber' && (c.alt || c.altTap))
  ) {
    unlink(p)
    return c
  }
  if (!p.relay) {
    if (c.swap && !p.air) {
      p.pendingSwap = true
      p.pendingJump = false
      p.pendingArt = 0
    } else if (c.jump && !p.air && !p.pendingSwap && p.lifted && airborneTarget) p.pendingJump = true
  }
  if (validCommand(c.art) && canLink(p, c.art)) p.pendingArt = c.art
  const requested = p.pendingArt || p.pendingJump || p.pendingSwap
  if (!requested) {
    if (--p.link <= 0) unlink(p)
    // A second swap or jump uses normal timing and ends the relay.
    if (p.relay && (c.swap || c.jump)) unlink(p)
    return c
  }
  if (p.action) {
    const rule = moves[p.strike]
    if (!p.recovery && p.link <= linkFrames - 5) p.recovery = 4
    if (p.recovery) {
      const remaining = rule.end - p.age
      p.age += Math.max(0, remaining / p.recovery - 1 / p.tempo)
      p.recovery--
    }
    p.link = Math.max(1, p.link - 1)
  }
  // The original pulses have been captured. Do not also put them into
  // the ordinary end-of-move queue or let swap cancel its own follow-up.
  p.queued = p.queueTTL = 0
  return { ...c, art: 0, swap: false, jump: false }
}

export function takeLink(p: Fighter, c: Input): Input {
  if (p.action || p.switching || !p.link) return c
  if (p.pendingSwap || p.pendingJump) {
    const jump = p.pendingJump
    p.pendingSwap = p.pendingJump = false
    p.relay = true
    p.link = 15
    return { ...c, swap: !jump, jump, art: 0 }
  }
  if (!p.pendingArt) return c
  const art = p.pendingArt
  unlink(p)
  p.depth++
  return { ...c, art }
}
