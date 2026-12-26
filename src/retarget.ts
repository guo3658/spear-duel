import { fullThrow } from './throwing4.generated'
import { optical } from './optical.generated'
import { takes } from './combat.generated'
import { brace, drop, slip } from './capture.generated'
import { stride, delivery } from './motion.generated'
import { javelin } from './javelin.generated'
import type { Fighter } from './game'
import { clamp, mix } from './catalog'
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
function sample(track: number[][], t: number, loop = false) {
  const j = Math.floor(t),
    a = track[j],
    b = track[loop ? (j + 1) % track.length : Math.min(j + 1, track.length - 1)]
  return a.map((v, i) => mix(v, b[i], t - j))
}
// Markerless javelin angles in the throwing plane. Samples -34..19 are
// aligned to release, with the last 5 before the wrist opens at frame 34.
export function deliveryPose(p: Fighter) {
  if (p.weapon !== 'spear' || p.action || p.vault) p = { ...p, charge: 0, wind: 0, cd: 0 }
  const progress = p.wind
    ? 34 - p.wind
    : p.cd
      ? 34 + Math.min(19, (39 - p.cd) * 0.68)
      : 29 * ease(p.charge / 48)
  const weight = p.wind ? 1 : p.cd ? 1 - ease((27 - p.cd) / 20) : ease(p.charge / 20)
  const [elbow, shoulder, back, front, knee, block, hip, brace] = sample(javelin, progress)
  // Full-body side-view mean in pelvis-local coordinates, re-timed to
  // the same plant and wrist release as the markerless angle data.
  const joints = sample(fullThrow, progress)
  const drive = clamp((progress - 29) / 5)
  const axis = (k: number) => clamp((joints[k] - fullThrow[29][k]) / (fullThrow[34][k] - fullThrow[29][k]))
  const track = sample(optical, progress)
  const measured = (k: number) => clamp((track[k] - optical[29][k]) / (optical[34][k] - optical[29][k]))
  const sendX = mix(mix(ease(drive), axis(20), 0.78), measured(48), 0.8)
  const sendY = mix(mix(ease(drive), axis(21), 0.76), measured(49), 0.82)
  const arm = Math.PI - (shoulder - 48) * 0.009 - 2.23 * ease(drive) - 0.25 * ease((progress - 34) / 6)
  // Two segments of length .337. The markerless elbow gives the
  // projected extension, IK will restore depth and enforce palm contact.
  const reach = 0.674 * Math.sin((elbow * Math.PI) / 360)
  const tilt = ((front - back) * 0.0023 + (hip - brace) * 0.00078) * weight
  const rotation = (brace - hip) * 0.0044 * weight
  const bend = (180 - knee) * 0.00058 * weight
  return {
    weight,
    drive,
    joints,
    track,
    progress,
    sendX,
    sendY,
    arm,
    reach,
    tilt,
    rotation,
    bend,
    knee,
    block,
    shoulder,
    elbow,
    front,
    back,
  }
}
export function retarget(p: Fighter) {
  const capture = deliveryPose(p),
    w = capture.weight
  // The wrist and prop are from a continuous, single-camera javelin
  // take. Keep the CMU running stride and balance during recovery.
  const clock = p.wind
    ? 63 - p.wind * 4
    : p.cd
      ? 63 + Math.min(38, (39 - p.cd) * 1.83)
      : mix(0, 43, ease(p.charge / 48))
  const runWeight = p.run * (1 - w)
  const a = sample(delivery, clock)
  const phase = p.stride / (Math.PI * 2)
  const b = sample(stride, (((phase % 1) + 1) % 1) * stride.length, true)
  const span = clamp(w + runWeight)
  const blend = (k: number) => a[k] * w + b[k] * runWeight
  const track = capture.track
  const yaw = clamp(b[0] * runWeight * 0.62 + w * (track[0] * 0.84 + a[0] * 0.09), -0.57, 1.12)
  const tilt = b[2] * runWeight * 0.26 + track[2] * w * 0.67
  const hip = clamp(b[1] * runWeight * 0.62 + track[1] * w * 0.76, -0.82, 0.82)
  const throwFrame = track.slice(0, 48)
  // Occluded joints get a small population correction, keeping the
  // measured take's out-of-plane component.
  if (w > 0) {
    const f = capture.joints
    const project = (k: number, a: number, b: number, gain: number) => {
      const x = f[2 * b] - f[2 * a],
        y = f[2 * b + 1] - f[2 * a + 1]
      const m = Math.hypot(x, y)
      if (m < 0.055) return
      const size = Math.hypot(throwFrame[k], throwFrame[k + 1])
      const scale = clamp(m / 0.53) * gain * (k >= 39 ? 0.48 : 0.15)
      const X = mix(throwFrame[k], (size * x) / m, scale),
        Y = mix(throwFrame[k + 1], (size * y) / m, scale)
      const norm = Math.hypot(X, Y)
      if (norm > 0.08) {
        throwFrame[k] = (X * size) / norm
        throwFrame[k + 1] = (Y * size) / norm
      }
    }
    project(3, 6, 7, 0.94)
    project(6, 8, 9, 0.64)
    project(9, 12, 13, 0.46)
    for (let side = 0; side < 2; side++) {
      const leg = side ? 3 : 2,
        arm = side ? 13 : 12,
        d = side ? 1 : -1,
        off = 18 * side
      project(12 + off, leg, leg + d, 0.87)
      project(15 + off, leg + d, leg + 2 * d, 0.89)
      project(21 + off, arm, arm + d, 0.93)
      project(24 + off, arm + d, arm + 2 * d, 0.9)
    }
  }
  const recoil = sample(brace, clamp(1 - p.hit / 16) * (brace.length - 1))
  // Head strikes add the measured upper-body evasive reflex. Retain
  // the weight bearing legs from the collision and the map foot solver.
  if (p.hit && p.wound === 'head') {
    const evade = sample(takes.recoil, clamp(1 - p.hit / 16) * (takes.recoil.length - 1))
    for (let i = 3; i < 48; i++)
      if (i < 12 || (i >= 21 && i < 30) || i >= 39) recoil[i] = mix(recoil[i], evade[i], i < 12 ? 0.53 : 0.32)
  }
  return { capture, b, span, yaw, tilt, hip, runWeight, blend, throwFrame, recoil }
}

// The spine and all limb chains are in a hip-local coordinate frame.
// Each triplet is a measured direction, never an actor's absolute position.
export function fallingPose(t: number, wound?: Fighter['wound']) {
  if (wound === 'leg') {
    // The second take loses its support leg first. Remove the approach
    // translation and limit the turn until the pelvis is near the floor.
    const q = sample(slip, clamp(t) * (slip.length - 1))
    // The slip take swings the elbows across the wrist axis during
    // the catch. Use the backward fall's supporting arms as a pole guide
    // and retain the shoulder girdle in its recorded relation to the arms.
    const catchPose = sample(drop, clamp(t) * (drop.length - 1))
    for (const start of [3, 21, 39]) for (let i = 0; i < 9; i++) q[start + i] = catchPose[start + i]
    const slipDepth = clamp((slip[0][1] - q[1]) / (slip[0][1] - slip.at(-1)![1]), 0, 1.03)
    const settle = ease((t - 0.59) / 0.41)
    const slipTurn = mix(clamp((q[0] - slip[0][0]) / 2.28, 0, 1.01), 1, settle)
    const supportDepth = clamp((drop[0][1] - catchPose[1]) / (drop[0][1] - drop.at(-1)![1]), 0, 1.075)
    const supportTurn = clamp((catchPose[0] - drop[0][0]) / (drop.at(-1)![0] - drop[0][0]), 0, 1.023)
    const down = mix(supportDepth, slipDepth, 0.48)
    const turn = mix(supportTurn, slipTurn, 0.43)
    const shift = (q[2] - slip[0][2]) * 0.011 - 0.35 * ease(t)
    return { q, down, turn, shift, bind: ease(t / 0.415) }
  }
  const q = sample(drop, clamp(t) * (drop.length - 1))
  const down = clamp((drop[0][1] - q[1]) / (drop[0][1] - drop.at(-1)![1]), 0, 1.075)
  const turn = clamp((q[0] - drop[0][0]) / (drop.at(-1)![0] - drop[0][0]), 0, 1.023)
  return { q, down, turn, shift: (q[2] - drop[0][2]) * 0.048 - 0.21 * t, bind: ease(t / 0.415) }
}
