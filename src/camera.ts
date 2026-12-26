import { distantFinish } from './ending'
import { fallingPose } from './retarget'
import { launchPoint } from './game'
import { Camera, FreeCamera, Vector3 } from '@babylonjs/core'
import { arena, clamp, ground, mix } from './catalog'
import { Match, Frame, pose } from './game'

import { smooth, contact, cut, reaction } from './replay'
const vec = (x: number, y: number, z: number) => new Vector3(x, y, z)
// Keep the lens on the open side of the fighting plane and above solid terrain.
export function direct(cam: FreeCamera, s: Match, f: Frame, u: number, eyes?: Vector3) {
  const hit = s.last!,
    who = hit.i,
    hero = f.p[who],
    target = f.p[1 - who],
    d = hit.direction || hero.d
  const fly = f.shots.find((b) => b.id === hit.shot),
    map = arena(s.map)
  const arc = smooth((u - 0.57) / 0.34)
  const kick = Math.sin(Math.PI * clamp((u - contact) / 0.037))
  const look = (
    x: number,
    y: number,
    z: number,
    tx: number,
    ty: number,
    tz: number,
    fov: number,
    bank = 0
  ) => {
    cam.position.set(x, Math.max(ground(map, x) + 0.41, y), z)
    cam.setTarget(vec(tx, ty, tz))
    cam.rotation.z = bank
    cam.fov = fov
  }
  cam.mode = Camera.PERSPECTIVE_CAMERA
  if (hit.move) {
    const travel = smooth((u - 0.13) / 0.61),
      returning = smooth((u - contact) / 0.245)
    const mid = (hero.x + target.x) * 0.5,
      dx = hit.direction || d
    const face = smooth((u - 0.678) / 0.127) * (1 - smooth((u - 0.811) / 0.117))
    const x = mix(mix(mix(mid, hit.x, travel), target.x, returning), eyes?.x ?? target.x, 0.92 * face)
    // Arc toward the victim's open cheek. A longer lens keeps both faces in
    // frame when the near edge of the blade passes between them.
    // Keep both brows inside the letterbox on low hits, then release
    // the extra headroom as the lens follows the falling fighter.
    const brow = Math.max(hero.y + pose(hero).head[1], eyes?.y ?? target.y + 1.65)
    const contactY = Math.max(brow - 0.23, mix(hit.y, target.y + 1.38, 0.44))
    const followY = mix(
      mix(hero.y + 1.14, contactY, travel),
      (eyes?.y ?? target.y + 0.72) + 0.42 * returning,
      returning
    )
    const wide = smooth((u - 0.89) / 0.11)
    const y = mix(followY, (eyes?.y ?? target.y + 1.69) - 0.077, 0.92 * face) + wide * 0.34
    const z = face * (eyes?.z ?? 0)
    // Ease the focal length in for the reaction and give the camera more
    // working distance. This keeps the nose and ears in proportion.
    const portrait = smooth((u - 0.697) / 0.105) * (1 - smooth((u - 0.834) / 0.122))
    // Bring the near-side shaft clear of the face while opening the shot.
    const nearShaft = who === 1 && hero.weapon === 'spear' && hero.cd <= 5
    const orbit =
      dx * (-0.61 + 0.44 * travel + 0.72 * returning - 0.41 * face - (nearShaft ? 0.91 * wide : 0))
    const radius =
      3.62 -
      1.81 * travel +
      0.3 * travel * (1 - face) * (1 - returning) +
      2.04 * returning +
      (nearShaft ? 1.54 : 0.84) * wide -
      0.061 * kick -
      0.269 * face
    // Clear the near forearm and the upper limb of the bow before the
    // reaction. A continuous arc is stable even on a backwards seek.
    const clearance = smooth((u - 0.57) / 0.19) * (1 - smooth((u - 0.86) / 0.14))
    const reverse = who === 0 ? 1 : -1
    const bow = hit.move === 'shove'
    look(
      x + Math.sin(orbit) * radius - dx * (bow ? 0.84 : 0.43) * clearance,
      y + 0.34 + 0.21 * returning + (bow ? 0.665 : 0.32) * clearance,
      z + reverse * Math.cos(orbit) * radius,
      x,
      y,
      z,
      0.86 - 0.12 * travel - 0.244 * portrait,
      dx * (0.045 * kick - 0.023)
    )
    return
  }
  if (u < cut) {
    // The thrower's gaze, the poised spear and the pivot of the shoulders.
    const a = smooth((u - 0.045) / 0.19),
      head = pose(hero).head
    // A near-horizontal shaft crosses the eyes when viewed broadside.
    // Move closer to the throwing line, easing back out for a steep release.
    const bow = hit.weapon === 'bow'
    const offset = 1 - smooth((Math.abs(hero.angle) - 12) / 26)
    look(
      hero.x + d * (bow ? 0.94 - 0.22 * a : 1.32 - 0.29 * a + (0.19 + 0.071 * a) * offset),
      hero.y + 1.69 - 0.12 * a - 0.065 * offset,
      bow ? -1.57 + 0.26 * a : -1.16 + 0.16 * a + (0.315 + 0.029 * a) * offset,
      hero.x + d * (head[0] + (bow ? 0.174 : 0.036)),
      hero.y + head[1] - 0.147 + 0.05 * clamp(hero.angle / 46),
      -0.047,
      0.714 - 0.107 * a,
      d * (-0.044 + 0.028 * a)
    )
  } else if (u < 0.392) {
    const q = smooth((u - cut) / 0.18)
    const [gripX, gripY] = launchPoint(hero)
    const x = fly?.x ?? gripX + 0.22 * d,
      y = fly?.y ?? gripY
    const near = hero.x - (hit.weapon === 'bow' ? 0.94 : 1.26) * d
    look(
      mix(near, x - d * 1.79, q),
      mix(hero.y + 1.971, y + 0.295, q),
      -0.81 - 0.39 * q,
      mix(hero.x + 0.57 * d, x + d * 0.62, q),
      mix(hero.y + 1.53, y, q),
      0,
      0.873 - 0.15 * q,
      0.042 * d * q
    )
  } else if (u < 0.595) {
    const q = smooth((u - 0.392) / 0.203),
      x = fly?.x ?? hit.x,
      y = fly?.y ?? hit.y
    // Truck alongside the tip. The target comes into view as the shaft passes the lens.
    look(
      x - d * mix(1.79, 0.73, q),
      y + mix(0.295, -0.098, q),
      -1.2 - 0.57 * q,
      x + mix(0.62, 0.016, q) * d,
      y + 0.035 * q,
      0,
      0.723 - 0.105 * q,
      d * (0.042 - 0.118 * q)
    )
  } else {
    const v = smooth((u - 0.595) / (contact - 0.595)),
      after = smooth((u - contact) / 0.26)
    // Ease out of the tracking shot on the identical position and focal
    // length. Keep the impact in frame, then rack up to the facial response.
    const head = pose(target).head
    const eyeLine = target.y + head[1] - 0.08
    const focus = smooth((u - contact - 0.003) / 0.075) * (1 - smooth((u - 0.865) / 0.097))
    const rise = clamp(eyeLine - hit.y, -0.19, hit.k === 'leg' ? 0.64 : 0.39)
    const reach = mix(rise * 0.77, eyeLine - hit.y - 0.065, focus)
    // Hold a three-quarter view from the attacker's side during the
    // involuntary blink. Truck to broadside only as the shoulders land.
    const angle = mix(-0.99, -0.736, arc) + 0.93 * smooth((u - 0.84) / 0.154)
    // Preserve room for the crown and shoulders during an airborne hit.
    const airborne = clamp((target.y - ground(map, target.x)) / 0.68)
    const radius = mix(2.105, 1.69 + 0.15 * airborne, v) + 1.47 * after - 0.063 * kick - 0.257 * focus
    const landing = fallingPose(reaction(u), target.wound),
      fall = clamp(0.42 * landing.down + 0.58 * landing.turn)
    const centerX = mix(mix(hit.x, target.x + target.d * head[0], focus * 0.71), target.x + d * 0.64, fall)
    const centerY = mix(
      hit.y + (0.054 * airborne + 0.045 * (1 - focus)) * v,
      ground(map, target.x) + 0.34,
      fall
    )
    const tx = mix(centerX + d * (0.078 - 0.34 * after), eyes?.x ?? centerX, eyes ? focus : 0),
      ty = mix(centerY + reach * (1 - fall) + 0.016 * kick, (eyes?.y ?? eyeLine) - 0.081, eyes ? focus : 0),
      tz = (eyes?.z ?? 0) * focus
    // An elevated approach separates two overlapping shafts in projection.
    const over = (target.cd <= 5 && !target.roll ? 0.58 : 0.212) * (1 - smooth((u - contact) / 0.084))
    const lensY =
      over + Math.max(mix(target.y, ground(map, target.x), fall) + 0.83, ty + 0.17 + 0.168 * focus)
    const x = fly?.x ?? hit.x,
      y = fly?.y ?? hit.y
    const follow = smooth((u - 0.595) / 0.132)
    look(
      mix(x - d * 0.73, tx + Math.sin(angle) * d * radius, follow),
      mix(y - 0.098, lensY, follow),
      mix(-1.77, tz - Math.cos(angle) * radius, follow),
      mix(x + 0.016 * d, tx, follow),
      mix(y + 0.035, ty, follow),
      tz,
      mix(
        0.618,
        0.732 - 0.135 * v - 0.13 * focus + Math.max(-0.045, rise) * 0.36 * (1 - focus) + 0.157 * after,
        follow
      ),
      d * mix(-0.076, -0.035 + 0.083 * after + 0.012 * kick, follow)
    )
  }
}

// Begin at the exact last movie pose. Pan from a distant hit to the
// thrower, keeping both characters in a single shot at melee distance.
export function closeIn(
  cam: FreeCamera,
  s: Match,
  u: number,
  aspect: number,
  hero: Vector3,
  fallen: Vector3,
  eyes: Vector3
) {
  if (!u) return
  const m = arena(s.map),
    winner = s.p[s.winner]
  const side = s.last?.move && s.last.i === 0 ? 1 : -1
  const far = distantFinish(s)
  const pan = smooth(u / (far ? 0.48 : 0.71))
  const push = smooth(u / 0.91)
  const split = far ? 0 : 0.626
  const x = mix(hero.x, fallen.x, split),
    z = mix(hero.z, fallen.z, split)
  const y =
    ground(m, hero.x) + (far ? 1.22 : 0.774) + (far ? 0 : 0.29 * (ground(m, fallen.x) - ground(m, hero.x)))
  // On this side the grip is closer to the lens than the head. Approach
  // from behind the leading foot so the projected shaft stays out front.
  const nearShaft = side < 0 && winner.weapon === 'spear' && winner.cd <= 5
  const aim = vec(x, y + (nearShaft && !far ? 0.145 : 0), z)
  const angle = winner.d * (nearShaft ? (far ? -0.17 : -0.36 - 0.2 * push) : 0.34 + 0.17 * push)
  const distance = far ? 3.76 : nearShaft ? 5.27 : 4.92
  const height = far ? 0.69 : nearShaft ? 1.04 : 0.48
  const seat = aim.add(vec(distance * Math.sin(angle), height, side * distance * Math.cos(angle)))
  // Ease out of the two-shot before closing to a long-lens chest portrait.
  const portrait = smooth((u - 0.03) / 0.87)
  const face = vec(eyes.x + side * 0.1, eyes.y - 0.187, eyes.z - 0.13 * winner.d)
  const closeSeat = face.add(vec(winner.d * 1.97, 0.092, side * 1.64))
  Vector3.LerpToRef(seat, closeSeat, portrait, seat)
  Vector3.LerpToRef(aim, face, portrait, aim)
  cam.getViewMatrix(true)
  const target = Vector3.Lerp(cam.getTarget(), aim, pan)
  const bank = cam.rotation.z
  Vector3.LerpToRef(cam.position, seat, pan, cam.position)
  cam.position.y = Math.max(cam.position.y, ground(m, cam.position.x) + 0.57)
  cam.setTarget(target)
  cam.rotation.z = bank * (1 - pan)
  const fit = Math.max(1, 1.65 / aspect)
  cam.fov = mix(cam.fov, 0.434 * Math.min(1.55, fit), push)
}
