import { Vector3 } from '@babylonjs/core'
import { clamp } from './catalog'

// A circle centered at the midpoint of the shoulder and wrist contains
// all solutions of the equal-length, two-link arm. This also permits
// seeking in a replay without inheriting the previous frame's pose.
export function solveElbow(
  a: Vector3,
  elbow: Vector3,
  wrist: Vector3,
  side: number,
  drive: number,
  lower: number,
  guard = 0,
  measured = 0
) {
  const axis = wrist.subtract(a)
  const length = axis.length()
  if (length < 0.00001) return
  axis.scaleInPlace(1 / length)
  const mid = Vector3.Center(a, wrist)
  const radius = Math.sqrt(Math.max(0.00015, 0.337 ** 2 - 0.25 * length * length))
  const pole = elbow.subtract(mid)
  const captured = pole.clone()
  pole.scaleInPlace(0.62)
  pole.x += 0.072 * drive - 0.088 * lower
  pole.y -= 0.102 * (1 - drive)
  pole.z += side * (0.241 + 0.088 * lower + (side > 0 ? 0.226 * (1 - lower) : 0))
  if (measured) Vector3.LerpToRef(pole, captured, measured, pole)
  pole.subtractInPlace(axis.scale(Vector3.Dot(pole, axis)))
  const sideAxis = new Vector3(0, 0, side).subtractInPlace(axis.scale(side * axis.z))
  // For a steep delivery the bend should be behind and above the
  // shaft, away from the throwing hand. Use an orthonormal pair on the
  // circle to reduce the height of the lateral offset continuously.
  const guide = new Vector3(-axis.y, axis.x, 0)
  if (guard && guide.length() > 0.006) {
    guide.normalize()
    const swing = clamp((0.5 - drive) * 1.7, -0.52, 0.52)
    const g = guard * clamp((0.28 + drive) * 2)
    const aim = guide.scale(0.33).addInPlace(sideAxis.scale(0.08 + swing * 0.05))
    Vector3.LerpToRef(pole, aim, g, pole)
  }
  const bend = mid.add(pole.normalize().scale(radius))
  Vector3.LerpToRef(elbow, bend, 0.955, elbow)
}

// Reproject the shoulder guard correction onto the two-bone solution
// circle so an inside block can't shorten the forearm against the ribs.
export function fitCombatElbow(a: Vector3, elbow: Vector3, wrist: Vector3, side: number) {
  const axis = wrist.subtract(a)
  const length = axis.length()
  if (length < 1e-5) return
  axis.scaleInPlace(1 / length)
  const mid = Vector3.Center(a, wrist)
  const radius = Math.sqrt(Math.max(0.00015, 0.337 ** 2 - (length / 2) ** 2))
  const pole = elbow.subtract(mid)
  pole.subtractInPlace(axis.scale(Vector3.Dot(axis, pole)))
  const outer = new Vector3(0, 0, side).subtractInPlace(axis.scale(side * axis.z))
  const depth = outer.length()
  if (depth > 0.0001) {
    outer.scaleInPlace(1 / depth)
    const tangent = Vector3.Cross(axis, outer)
    const lower = clamp((0.239 - side * mid.z) / (depth * radius), -1, 1)
    const angle = Math.atan2(Vector3.Dot(pole, tangent), Vector3.Dot(pole, outer))
    const limit = Math.acos(lower)
    const clamped = clamp(angle, -limit, limit)
    pole.copyFrom(outer.scale(Math.cos(clamped)).addInPlace(tangent.scale(Math.sin(clamped))))
  }
  elbow.copyFrom(mid.add(pole.normalize().scale(radius)))
}
