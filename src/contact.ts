import { Quaternion, Vector3 } from '@babylonjs/core'

export type Hull = { center: Vector3; radius: number; kind: string }
export type Meet = { point: Vector3; part: string; weight: number; tip?: boolean }

// Rotate the rigid blade about its grip. Work in the wielder's hip space.
// For each sphere the forbidden directions form a cone. At the tangent,
// the flat neither crosses the target nor stretches to follow a hit marker.
export function guideEdge(
  grip: Vector3,
  original: Vector3,
  length: number,
  thickness: number,
  hull: Hull[],
  meet?: Meet
) {
  let axis = original.clone()
  if (meet) {
    const aim = meet.point.subtract(grip)
    if (aim.lengthSquared() > 0.01) {
      axis = Vector3.Lerp(axis, aim.normalize(), meet.weight).normalize()
    }
  }
  for (let pass = 0; pass < 4; pass++) {
    let corrected = false
    for (const { center, radius, kind } of hull) {
      const delta = center.subtract(grip)
      const d = delta.length()
      let r = radius + thickness
      // At full reach only the tapered tip approaches the measured
      // surface. Guard the blade's full width everywhere else, including
      // the wielder's own head and any contact along the flat.
      if (meet?.tip && kind === 'head' && d > length && Vector3.Distance(grip, meet.point) >= length) {
        const shell = Vector3.Distance(center, meet.point)
        if (shell < 0.19) r += (Math.max(0.098, shell + 0.004) - r) * meet.weight
      }
      if (d >= length + r || d <= r) continue
      const line = delta.scale(1 / d),
        projected = Vector3.Dot(axis, line)
      const tangent = Math.sqrt(d * d - r * r)
      const bound = tangent < length ? tangent / d : (length * length + d * d - r * r) / (2 * length * d)
      if (projected <= bound + 1e-6) continue
      const outward = axis.subtract(line.scale(projected))
      if (outward.lengthSquared() < 0.0001) {
        const normal = new Vector3(0, 0, delta.z > 0 ? -1 : 1)
        outward.copyFrom(normal.subtract(line.scale(Vector3.Dot(line, normal))))
        if (outward.lengthSquared() < 0.0001) outward.set(0, 1, 0)
      }
      axis = line.scale(bound).addInPlace(outward.normalize().scale(Math.sqrt(1 - bound * bound)))
      corrected = true
    }
    if (!corrected) break
  }
  return Quaternion.FromUnitVectorsToRef(original, axis, Quaternion.Identity())
}
