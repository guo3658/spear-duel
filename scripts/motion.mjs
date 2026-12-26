import { motion } from './bvh.mjs'
import fs from 'node:fs'
const sub = (a, b) => a.map((v, i) => v - b[i])
const norm = (a) => Math.hypot(...a)
const unit = (a) => a.map((x) => x / (norm(a) || 1))
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
// BVH forward kinematics in the source coordinate system. Project +Z forward,
// +Y up and the thrower's right side onto the camera-facing side of the rig.
const project = (p, q) => {
  const [x, y, z] = sub(p, q)
  return [z, y, x]
}
const angle = (p, q) => Math.atan2(q[2] - p[2], q[0] - p[0])
const rounded = (arr) => arr.map((x) => Math.round(x * 10000) * 0.0001).map((x) => +x.toFixed(4))
function features(p) {
  const { Hips: h, RightArm: r, LeftArm: l, Neck: k } = p
  const stand = norm(sub(p.RightForeArm, r)) + norm(sub(p.RightHand, p.RightForeArm))
  const upper = (v, a) => project(v, a).map((x) => (x * 0.674) / stand)
  return rounded([
    angle(r, l),
    angle(p.RightUpLeg, p.LeftUpLeg),
    (r[1] - l[1]) / norm(sub(l, r)),
    Math.atan2(k[2] - h[2], k[1] - h[1]),
    ...upper(p.RightForeArm, r),
    ...upper(p.RightHand, r),
    ...upper(p.LeftForeArm, l),
    ...upper(p.LeftHand, l),
    ...unit(project(p.Head, k)),
    ...unit(project(p.RightFoot, p.RightUpLeg)),
    ...unit(project(p.LeftFoot, p.LeftUpLeg)),
  ])
}
const throwing = motion('111_33').slice(747, 849)
const release = throwing.map(features)
const run = motion('09_01').slice(12, 101).map(features)
fs.writeFileSync(
  'src/motion.generated.ts',
  '// CMU Graphics Lab, captured movement. See docs/来源与动捕.md.\nexport const delivery=' +
    JSON.stringify(release) +
    '\nexport const stride=' +
    JSON.stringify(run) +
    '\n'
)
console.log('retarget', release.length, run.length)

// Forward kinematics on all channels first. Convert to normalized segment
// directions, in a frame that rolls with the spine in the falling take.
function body(p, lying = false) {
  const up = project(p.Neck1, p.Hips)
  const angle = lying ? Math.atan2(-up[0], up[1]) : 0
  const c = Math.cos(angle),
    s = Math.sin(angle)
  function bone(b, a) {
    const [x, y, z] = unit(project(p[b], p[a]))
    return [c * x + s * y, c * y - s * x, z]
  }
  const pose = [
    angle,
    p.Hips[1],
    p.Hips[2],
    ...bone('Neck1', 'Hips'),
    ...bone('Head', 'Neck1'),
    ...bone('LeftArm', 'RightArm'),
  ]
  for (const side of ['Right', 'Left']) {
    for (const [b, a] of [
      ['Leg', 'UpLeg'],
      ['Foot', 'Leg'],
      ['ToeBase', 'Foot'],
      ['ForeArm', 'Arm'],
      ['Hand', 'ForeArm'],
      ['HandIndex1', 'Hand'],
    ])
      pose.push(...bone(side + b, side + a))
  }
  if (!pose.every(Number.isFinite)) throw Error('invalid body landmarks')
  return rounded(pose)
}
const clips = {
  throw3D: throwing.map((p) => body(p)),
  brace: motion('23_12')
    .slice(7, 96)
    .map((p) => body(p)),
  slip: motion('90_17')
    .slice(339, 503)
    .map((p) => body(p, true)),
  drop: motion('90_18')
    .slice(77, 184)
    .map((p) => body(p, true)),
}
fs.writeFileSync(
  'src/capture.generated.ts',
  '// CMU Graphics Lab. See docs/来源与动捕.md.\n' +
    Object.entries(clips)
      .map(([key, rows]) => 'export const ' + key + '=' + JSON.stringify(rows) + '\n')
      .join('')
)
for (const [id, frames] of Object.entries(clips)) console.log(id, frames.length, frames[0].length)
