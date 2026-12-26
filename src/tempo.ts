import type { Fighter } from './game'

export const protectionFrames = (ring: boolean) => (ring ? 30 : 150)
export const chainLimit = 42
export const recovery = [0, 35, 55] as const

export function clearPressure(p: Fighter) {
  p.pressure = 0
  p.pressureTime = 0
}

// Health only. Guard damage, knockback, collision and animations retain their
// original impact. A new weapon or a fresh attack does not reset protection.
export function absorb(p: Fighter, projected: number, prior: number, strikes: number, ring: boolean) {
  const tier = Math.min(2, Math.max(p.pressure, strikes))
  const reduced = Math.round((projected * (100 - recovery[tier])) / 100)
  // A single strike is allowed its original power. Melee chains and fans
  // reaching the limit release the defender in the same simulation tick.
  const loss = Math.max(1, prior ? Math.min(reduced, chainLimit - prior) : reduced)
  p.pressure = Math.min(2, p.pressure + 1)
  p.pressureTime = protectionFrames(ring) + 1
  return loss
}

export const combatStats = () => ({ peak: 0, saved: 0, parries: 0, evades: 0, damage: 0 })
export const difficulties = [
  { name: '入门', level: 4 },
  { name: '标准', level: 8 },
  { name: '高手', level: 16 },
] as const
