import { Mesh, Vector3, TransformNode, VertexData } from '@babylonjs/core'
import type { Arena } from './catalog'
import { clamp, ground } from './catalog'
import { smooth } from './arsenal'

// Capsules are evaluated after the arm and knee IK. Using the animated
// skeleton instead of a second simulation keeps a replay seek repeatable.
type Capsule = { a: Vector3; d: Vector3; inv: number; r: number }
function capsule(joint: TransformNode, y0: number, y1: number, r: number): Capsule {
  const matrix = joint.computeWorldMatrix(true)
  const a = Vector3.TransformCoordinates(new Vector3(0, y0, 0), matrix)
  const d = Vector3.TransformCoordinates(new Vector3(0, y1, 0), matrix).subtract(a)
  return { a, d, inv: 1 / Math.max(1e-8, d.lengthSquared()), r }
}
function press(p: Vector3, c: Capsule, weight: number) {
  const x = p.x - c.a.x,
    y = p.y - c.a.y,
    z = p.z - c.a.z
  const t = clamp((x * c.d.x + y * c.d.y + z * c.d.z) * c.inv)
  const dx = x - t * c.d.x,
    dy = y - t * c.d.y,
    dz = z - t * c.d.z
  const sq = dx * dx + dy * dy + dz * dz
  if (sq >= (c.r + 0.014) ** 2) return
  const dist = Math.sqrt(Math.max(sq, 0.000001))
  // Soft transition over the last 14 mm, then a hard inner boundary.
  const rise = c.r - dist
  const push = ((rise > 0.014 ? rise : (rise + 0.014) ** 2 / 0.056) * weight) / dist
  p.x += dx * push
  p.y += dy * push
  p.z += dz * push
}

export function panels(
  meshes: Mesh[],
  tail: TransformNode,
  body: TransformNode,
  bones: TransformNode[],
  width: number
) {
  const soft = meshes.filter(
    (m) =>
      ['coat', 'streamers', 'silk'].includes(m.name) ||
      (m.parent === tail && ['wisps', 'hair'].includes(m.name))
  )
  const layers = soft.map((mesh) => {
    const cloth = mesh.name === 'coat' || mesh.name === 'streamers'
    const pos = mesh.getVerticesData('position')!
    const weights = Float32Array.from({ length: pos.length / 3 }, (_, i) =>
      mesh.name === 'coat'
        ? smooth((0.064 - pos[3 * i + 1]) / 0.117)
        : mesh.name === 'streamers'
          ? smooth(-pos[3 * i] / 0.18)
          : smooth((Math.hypot(pos[3 * i], pos[3 * i + 1]) - 0.064) / 0.17)
    )
    const normals = mesh.name === 'coat' ? new Float32Array(pos.length) : undefined
    if (normals) mesh.setVerticesData('normal', mesh.getVerticesData('normal')!, true)
    return { mesh, weights, cloth, normals, dst: new Float32Array(pos.length) }
  })
  const p = new Vector3()
  return (apply: (m: Mesh, src: ArrayLike<number>, dst: Float32Array) => void, t: number, map?: Arena) => {
    if (!layers.length) return
    const legs = [0, 4].map((i) => capsule(bones[i], 0, -0.455, 0.127 * width))
    const upper = [
      capsule(body, 0.15, 0.51, 0.186 * width),
      ...[2, 6].map((i) => capsule(bones[i], 0.023, -0.29, 0.118 * width)),
    ]
    for (const { mesh, weights, cloth, normals, dst } of layers) {
      const world = mesh.computeWorldMatrix(true),
        inverse = world.clone().invert()
      const parts = cloth ? legs : upper
      const pos = mesh.getVerticesData('position')!
      for (let j = 0, i = 0; j < pos.length; j += 3, i++) {
        const w = weights[i]
        if (!w) {
          dst[j] = pos[j]
          dst[j + 1] = pos[j + 1]
          dst[j + 2] = pos[j + 2]
          continue
        }
        const fold = cloth ? w * 0.009 * Math.sin(t * 0.114 + pos[j] * 12 + pos[j + 2] * 15) : 0
        Vector3.TransformCoordinatesFromFloatsToRef(pos[j], pos[j + 1] + fold, pos[j + 2], world, p)
        for (const c of parts) press(p, c, w)
        if (map) p.y = Math.max(p.y, ground(map, p.x) + 0.005)
        Vector3.TransformCoordinatesToRef(p, inverse, p)
        dst[j] = p.x
        dst[j + 1] = p.y
        dst[j + 2] = p.z
      }
      apply(mesh, pos, dst)
      if (normals) {
        VertexData.ComputeNormals(dst, mesh.getIndices()!, normals)
        mesh.updateVerticesData('normal', normals)
      }
    }
  }
}

// After both wielders have found their final wrist angles, press compliant
// layers around the blade's flat and rounded pommel in weapon coordinates.
// Pick one side per layer, so adjacent vertices cannot split across the edge.
export function bladeContact(meshes: Mesh[]) {
  const layers = meshes.filter((m) =>
    ['hair', 'wisps', 'silk', 'coat', 'streamers', 'sleeve', 'silk-cuff'].includes(m.name)
  )
  const buffers = new Map<Mesh, Float32Array>()
  const point = new Vector3(),
    center = new Vector3()
  return (blade: Mesh, apply: (m: Mesh, src: ArrayLike<number>, dst: Float32Array) => void) => {
    if (blade.name !== 'saber' || !blade.isEnabled()) return
    const inverse = blade.computeWorldMatrix(true).clone().invert()
    for (const m of layers) {
      const world = m.computeWorldMatrix(true)
      const sphere = m.getBoundingInfo().boundingSphere
      Vector3.TransformCoordinatesToRef(sphere.centerWorld, inverse, center)
      const r = sphere.radiusWorld + 0.14
      if (
        center.x < -1.24 - r ||
        center.x > r ||
        Math.abs(center.y + 0.1) > 0.17 + r ||
        Math.abs(center.z) > r
      )
        continue
      const mat = world.multiply(inverse),
        back = mat.clone().invert()
      const pos = m.getVerticesData('position')!
      const sign = center.z < 0 ? -1 : 1
      // Long ribbons can cross a blade between distant vertices.
      // Widen the influence band for these coarse cloth triangles.
      const ribbon = m.name === 'streamers'
      const band = ribbon ? 0.28 : 0.16
      let dst: Float32Array | undefined
      for (let i = 0; i < pos.length; i += 3) {
        Vector3.TransformCoordinatesFromFloatsToRef(pos[i], pos[i + 1], pos[i + 2], mat, point)
        if (point.x < -1.36 || point.x > 0.09 || Math.abs(point.z) > band) continue
        const t = clamp((point.x + 0.92) / 0.92)
        const y = Math.abs(point.y + 0.11 * (1 - t ** 4))
        if (y > (ribbon ? 0.32 : 0.206)) continue
        const hilt = point.x < -0.85
        const limit = ribbon ? 0.081 : hilt ? 0.065 : 0.043
        const half = hilt ? (point.x < -1.03 ? 0.078 : 0.13) : 0.109
        const push = limit - point.z * sign
        if (push <= 0) continue
        const w =
          smooth((half + (ribbon ? 0.175 : 0.067) - y) / (ribbon ? 0.1 : 0.067)) *
          smooth((0.09 - point.x) / 0.062) *
          smooth((point.x + 1.36) / 0.076) *
          smooth((band - Math.abs(point.z)) / 0.088)
        if (!w) continue
        if (!dst) {
          dst = buffers.get(m) ?? new Float32Array(pos.length)
          buffers.set(m, dst)
          dst.set(pos)
        }
        point.z += sign * push * w
        Vector3.TransformCoordinatesToRef(point, back, point)
        dst[i] = point.x
        dst[i + 1] = point.y
        dst[i + 2] = point.z
      }
      if (dst) apply(m, pos, dst)
    }
  }
}
