import { Mesh, Quaternion, TransformNode, Vector3 as Vec } from '@babylonjs/core'
import type { Fighter } from './game'
import type { Hull } from './contact'
import { clamp } from './catalog'
import { bowPoint } from './recurve'

type Particle = { p: Vec; r: number }
type Handle = {
  root: TransformNode
  mesh: Mesh
  hand: TransformNode
  p: Fighter
  skinned?: boolean
  tipContact?: number
  stave?: { x: number[]; y: number[] }
  refit: () => void
}
const sphere = (x: number, y: number, z: number, r: number) => ({ p: new Vec(x, y, z), r })
function outline(k: string) {
  const set: Particle[] = []
  if (k === 'spear') {
    for (let i = 0; i <= 44; i++) {
      const x = -i * 0.05
      const r = i <= 6 ? 0.056 : i <= 11 ? 0.064 : i <= 25 ? 0.043 : 0.045
      set.push(sphere(x, 0, 0, r))
      if (i >= 7 && i <= 11) set.push(sphere(x, -0.056, 0, 0.047))
    }
  } else {
    const small = k === 'knife'
    const length = small ? 0.32 : 1.02,
      height = small ? 0 : -0.11
    for (let i = small ? -2 : -4; i <= 2; i++) set.push(sphere(i * 0.05 - length, height, 0, 0.046))
    set.push(sphere(0.097 - length, height, 0, small ? 0.054 : 0.102))
    const n = small ? 6 : 20
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const x = -length + 0.1 + (length - 0.1) * u,
        y = height * (1 - u ** 4)
      const w = (small ? 0.048 : 0.072) * (1 + 0.35 * u) * (1 - u ** 9)
      const rows = small ? 1 : 2
      for (let j = -rows; j <= rows; j++) set.push(sphere(x, y + (j / rows) * w * 0.83, 0, 0.042))
    }
  }
  return set
}
const profiles = { saber: outline('saber'), knife: outline('knife'), spear: outline('spear') }
function shape(h: Handle) {
  const { mesh, hand, p, root } = h
  const grip = Vec.TransformCoordinates(hand.position, root.computeWorldMatrix(true))
  const matrix = mesh.computeWorldMatrix(true)
  const points: Particle[] = []
  if (p.weapon === 'bow') {
    for (let i = -16; i <= 16; i++) {
      const j = Math.abs(i)
      points.push(
        sphere(h.stave?.x[j] ?? bowPoint(j / 16), Math.sign(i) * (h.stave?.y[j] ?? (0.81 * j) / 16), 0, 0.049)
      )
    }
    for (const u of points) Vec.TransformCoordinatesToRef(u.p, matrix, u.p)
  } else
    for (const { p: q, r } of profiles[p.weapon]) points.push({ p: Vec.TransformCoordinates(q, matrix), r })
  const weight = p.weapon === 'bow' ? 0 : p.wind ? 0.05 : p.guard ? 0.34 : p.action ? 1 : 0.68
  return { grip, points, h, weight, spin: Quaternion.Identity() }
}
type Form = ReturnType<typeof shape>
function nearest(a: Form, b: Form) {
  let best = 0.75,
    left = a.points[0],
    right = b.points[0]
  for (const x of a.points)
    for (const y of b.points) {
      const r = x.r + y.r
      const sq = Vec.DistanceSquared(x.p, y.p)
      if (sq >= (r + best) ** 2) continue
      const gap = Math.sqrt(sq) - r
      if (gap < best) {
        best = gap
        left = x
        right = y
      }
    }
  return { gap: best, left, right }
}
function turn(a: Form, axis: Vec, angle: number) {
  if (!a.weight || Math.abs(angle) < 1e-6) return
  const q = Quaternion.RotationAxis(axis, clamp(angle, -0.12, 0.12))
  a.spin = q.multiply(a.spin)
  for (const p of a.points) {
    p.p.subtractInPlace(a.grip)
    p.p.rotateByQuaternionToRef(q, p.p)
    p.p.addInPlace(a.grip)
  }
}
function commit(a: Form) {
  if (a.spin.w > 0.99999999) return
  const { root, hand, mesh, p, refit } = a.h
  // Axial vectors change sign under a reflection. Rotate in the reflected
  // hip coordinates while keeping both the palm and the handle fixed.
  const q = a.spin
  const correction = new Quaternion(q.x, q.y * p.d, q.z * p.d, q.w).normalize()
  const from = mesh.position.subtract(hand.position)
  from.rotateByQuaternionToRef(correction, mesh.position)
  mesh.position.addInPlace(hand.position)
  const basis = mesh.rotationQuaternion || Quaternion.FromEulerVector(mesh.rotation)
  mesh.rotationQuaternion = correction.multiply(basis)
  hand.rotationQuaternion = mesh.rotationQuaternion.clone()
  if (p.weapon === 'spear') refit()
}
function protect(form: Form, hull: Hull[]) {
  if (!form.weight) return
  let low = -0.001
  let axis: Vec | undefined
  for (const ball of hull) {
    if (ball.kind === 'guard') continue
    for (const { p, r } of form.points) {
      const radius = ball.radius + r
      const sq = Vec.DistanceSquared(p, ball.center)
      if (sq >= radius ** 2) continue
      const dist = Math.sqrt(sq) - radius
      if (dist < low) {
        const q = Vec.Cross(p.subtract(form.grip), p.subtract(ball.center).normalize())
        if (q.lengthSquared() < 0.02) continue
        low = dist
        axis = q
      }
    }
  }
  if (axis) turn(form, axis, -low / axis.length())
}
const fence = (form: Form, other: Hull[], sign: number, rotate: boolean) => {
  let depth = 0,
    offset = Vec.Zero()
  for (const { center, radius, kind } of other) {
    if (kind === 'guard') continue
    for (const { p, r } of form.points) {
      const dx = p.x - center.x,
        dy = p.y - center.y
      const radial = (radius + r) ** 2 - dx * dx - dy * dy
      if (radial <= 0) continue
      const limit = Math.sqrt(radial)
      const need = (limit - sign * (p.z - center.z)) * Math.min(1, limit / 0.04)
      if (need <= depth) continue
      const lever = p.subtract(form.grip)
      if (rotate && lever.x ** 2 + lever.y ** 2 < 0.018) continue
      depth = need
      offset = lever
    }
  }
  if (rotate && depth > 0.0001) {
    const axis = new Vec(sign * offset.y, -sign * offset.x, 0)
    const size = axis.length()
    turn(form, axis.scale(1 / size), depth / size)
  }
  return depth
}

// Apply once after both rigs have been posed. The normal's moment arm
// allocates the correction to the weapon with room to pivot. A drawn
// bow stays pinned at both hands. Results do not depend on render order.
export function clash(handles: (Handle | undefined)[], hull: Hull[][]) {
  if (!handles[0] || !handles[1]) {
    // A thrown knife, an empty throwing hand or a roll removes a
    // binding. The remaining shaft still needs the full silhouette,
    // including the section behind the hand that guideEdge cannot see.
    const i = handles[0] ? 0 : 1
    const h = handles[i]
    if (!h?.skinned) return
    const weapon = shape(h),
      side = i ? 1 : -1
    for (let pass = 0; weapon.weight && pass < 8; pass++) {
      if (fence(weapon, hull[1 - i], side, true) < 0.0001) break
    }
    const spare = fence(weapon, hull[1 - i], side, false)
    // guideEdge already used the measured skin surface at a finishing
    // thrust. Blend out the coarser envelope as the tip reaches it.
    const pin = clamp(h.tipContact || 0)
    if (pin) weapon.spin = Quaternion.Slerp(weapon.spin, Quaternion.Identity(), pin)
    h.root.position.z += side * Math.min(0.145, spare) * (1 - pin)
    commit(weapon)
    return
  }
  const pinned = Math.max(handles[0].tipContact || 0, handles[1].tipContact || 0)
  const a = shape(handles[0]),
    b = shape(handles[1])
  let pair = nearest(a, b)
  const before = pair.gap
  for (let i = 0; i < 14 && pair.gap < -0.0005; i++) {
    const { left, right, gap } = pair
    const n = left.p.subtract(right.p)
    // A section exactly on the centre line has no unique normal.
    if (n.lengthSquared() < 0.00025) n.set(0, 0, -1)
    else n.normalize()
    const u = Vec.Cross(left.p.subtract(a.grip), n)
    const v = Vec.Cross(right.p.subtract(b.grip), n)
    const u2 = u.lengthSquared() * a.weight,
      v2 = v.lengthSquared() * b.weight
    const force = (0.003 - gap) / Math.max(0.00001, u2 + v2)
    if (u2 > 1e-6) turn(a, u, force * u.length() * a.weight)
    if (v2 > 1e-6) turn(b, v, -force * v.length() * b.weight)
    protect(a, hull[1])
    protect(b, hull[0])
    pair = nearest(a, b)
  }
  // A blade can be tangent to an arm on the far side after a single
  // discrete step. Keep the edge on the approach side of the silhouette.
  if (a.h.skinned || b.h.skinned) {
    for (let k = 0; k < 8; k++) {
      const x = a.weight && fence(a, hull[1], -1, true)
      const y = b.weight && fence(b, hull[0], 1, true)
      if (Math.max(x, y) < 0.0001) break
    }
    let separation = Math.max(fence(a, hull[1], -1, false), fence(b, hull[0], 1, false))
    pair = nearest(a, b)
    if (pair.gap < 0) {
      for (const left of a.points)
        for (const right of b.points) {
          const z2 = (left.r + right.r) ** 2 - (left.p.x - right.p.x) ** 2 - (left.p.y - right.p.y) ** 2
          if (z2 > 0) separation = Math.max(separation, Math.sqrt(z2) + left.p.z - right.p.z)
        }
    }
    const step = Math.min(0.145, 0.5 * separation) * (1 - pinned)
    if (step > 0) {
      for (const [form, delta] of [
        [a, -step],
        [b, step],
      ] as const) {
        form.h.root.position.z += delta
        form.grip.z += delta
        for (const u of form.points) u.p.z += delta
      }
      pair = nearest(a, b)
    }
  }
  for (const form of [a, b])
    if (form.h.tipContact) form.spin = Quaternion.Slerp(form.spin, Quaternion.Identity(), form.h.tipContact)
  commit(a)
  commit(b)
  return { gap: pair.gap, point: Vec.Center(pair.left.p, pair.right.p), before }
}
