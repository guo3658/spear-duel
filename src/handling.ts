import { arms, gearOf, moves, smooth, swing } from './arsenal'
import { clamp, mix } from './catalog'
import { adjustment } from './choreography'
import { launchPoint, pose, rad, type Fighter } from './game'

// Pose also supplies the simulation's hit zones. Shape the visible motion
// here, without moving those zones or changing the frame a projectile spawns.
export function handling(p: Fighter, rig: ReturnType<typeof pose>, time: number) {
  const strike = swing(p)
  if (p.roll || p.weapon === 'saber' || p.weapon === 'bow') return strike.tilt
  const [hand, lead] = rig.arms.map((a) => a[2])
  const gear = gearOf(p)
  const edit = adjustment(p, moves[p.strike].end)
  const idle = 0.075 + 0.014 * Math.sin(time * 0.05)
  const wind = p.weapon === 'knife' ? 2 : 5
  const send = p.wind ? clamp(1 - p.wind / wind) : p.cd ? 1 : 0
  const since = p.cd ? arms[p.weapon].cd - p.cd : 0
  const [x, y] = launchPoint(p)
  const pinX = (x - p.x) * p.d
  const pinY = y - p.y
  if (p.weapon === 'spear') {
    // One shoulder-height guard for both attacks. A jab chambers only a
    // few centimetres; the point leads and the empty hand folds inward.
    const readyX = 0.19 - 0.045 * Math.sin(p.stride) * p.run
    const readyY = 1.394 + 0.032 * p.run
    const brace = smooth(p.action ? p.inherited * (1 - smooth(p.age / moves.jab.wind)) : p.blockPose)
    const recoil = p.braceTicks ? Math.sin((Math.PI * p.braceTicks) / 15) : 0
    if (p.action) {
      const { wind, active, end } = moves.jab
      const ext = smooth((p.age - 3) / (wind + active - 5))
      const returnToGuard = smooth((p.age - wind - active) / (end - wind - active))
      const align = smooth(p.age / wind) * (1 - returnToGuard)
      const drive = ext * (1 - returnToGuard)
      // Preserve slope, combo, contact and workshop adjustments in pose().
      hand[0] +=
        (readyX - 0.28) * (1 - drive) + 0.21 * strike.lift - 0.032 * align + 0.35 * (drive - strike.drive)
      hand[0] += brace * 0.18
      hand[1] += (readyY - 1.35) * (1 - drive) - brace * 0.21
      lead[0] += 0.115 * (1 - align)
      lead[1] += 0.045 * (1 - align) - brace * 0.19
      return strike.tilt + (idle - 0.24) * (1 - align) - 0.055 * align * (1 - strike.drive) + 1.02 * brace
    }
    // Pull along one continuous path. A tap accelerates straight from the
    // guard; it never visits a fully drawn pose on the first wind tick.
    const draw = smooth(p.charge / 28)
    const push = send * (0.68 + 0.32 * send)
    const through = p.cd ? 1 - (1 - clamp(since / 10)) ** 2 : 0
    const reset = p.cd ? smooth((since - 9) / 24) : 0
    const lift = smooth(p.charge / 20)
    const set = lift * (1 - smooth(send))
    const block = smooth(send) * (1 - reset)
    hand[0] = mix(mix(readyX - 0.605 * draw, pinX, push) + 0.27 * through, readyX, reset)
    hand[1] =
      mix(mix(readyY + 0.36 * lift, pinY, smooth(send)) - 0.73 * smooth(since / 11), readyY, reset) +
      0.045 * Math.sin(send * Math.PI)
    lead[0] = 0.385 + 0.175 * set - 0.16 * block
    lead[1] = 1.295 + 0.245 * set - 0.115 * block
    hand[0] += gear.grip + edit.hand
    hand[1] += edit.lift
    lead[0] += gear.support + edit.off
    lead[1] += edit.raise
    const aim = p.cd ? 1 - smooth(since / 8) : mix(smooth(p.charge / 14), 1, smooth(send))
    hand[0] += brace * (0.18 - 0.085 * recoil)
    hand[1] -= brace * 0.21
    lead[1] -= brace * 0.19
    return mix(idle, rad(p.angle), aim) + brace * (1.02 + 0.14 * recoil)
  }
  if (p.weapon === 'knife' && !p.action) {
    // Two simulation ticks to release: cock the wrist by the ear, keeping
    // the elbow forward. Carry speed through release, then fold the arm.
    const load = smooth(p.charge / 21)
    const reset = p.cd ? smooth((since - 3) / 16) : 0
    const follow = p.cd ? 1 - (1 - clamp(since / 5)) ** 2 : 0
    hand[0] =
      mix(mix(0.28 - 0.23 * load, pinX - 0.08 * Math.cos(rad(p.angle)), send) + 0.21 * follow, 0.28, reset) +
      gear.grip +
      edit.hand
    hand[1] =
      mix(
        mix(1.35 + 0.345 * load, pinY - 0.08 * Math.sin(rad(p.angle)), send) - 0.135 * follow,
        1.35,
        reset
      ) + edit.lift
    const aim = p.cd ? 1 - smooth(since / 13) : send
    return mix(strike.tilt + 0.63 * load, rad(p.angle), aim)
  }
  return strike.tilt
}
