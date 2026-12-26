import { Mesh, AbstractMesh, Vector3 as Vec, Ray } from '@babylonjs/core'
// Check triangle edges against the other surface, independently from
// the weapon proxies. AABB tests reject disjoint meshes and edge pairs.
function bounds(mesh: AbstractMesh) {
  if (mesh instanceof Mesh && mesh.isVertexBufferUpdatable('position')) mesh.refreshBoundingInfo({})
  mesh.computeWorldMatrix(true)
  return mesh.getBoundingInfo().boundingBox
}
function tris(mesh: AbstractMesh, band: { minimumWorld: Vec; maximumWorld: Vec }) {
  const m = mesh.getWorldMatrix(),
    v = mesh.getVerticesData('position')!,
    indices = mesh.getIndices()!
  const pts: Vec[] = []
  for (let n = 0; n < v.length; n += 3) pts.push(Vec.TransformCoordinates(Vec.FromArray(v, n), m))
  const tris = []
  for (let i = 0; i < indices.length; i += 3) {
    const a = pts[indices[i]],
      b = pts[indices[i + 1]],
      c = pts[indices[i + 2]]
    const lo = Vec.Minimize(a, Vec.Minimize(b, c)),
      hi = Vec.Maximize(a, Vec.Maximize(b, c))
    if (!overlap(lo, hi, band.minimumWorld, band.maximumWorld)) continue
    tris.push({ a, b, c, lo, hi })
  }
  return tris
}
function overlap(a: Vec, b: Vec, c: Vec, d: Vec) {
  return b.x >= c.x && a.x <= d.x && b.y >= c.y && a.y <= d.y && b.z >= c.z && a.z <= d.z
}
type Tri = ReturnType<typeof tris>[number]
function pierced(a: Tri, b: Tri) {
  function edge(u: Vec, v: Vec) {
    const hit = new Ray(u, v.subtract(u)).intersectsTriangle(b.a, b.b, b.c)
    return hit != null && hit.distance > 1e-5 && hit.distance < 0.99999
  }
  return edge(a.a, a.b) || edge(a.b, a.c) || edge(a.c, a.a)
}
export let checks = 0
export function resetChecks() {
  checks = 0
}
export function crosses(a: AbstractMesh, b: AbstractMesh, report?: (v: Vec) => void) {
  const A = bounds(a),
    B = bounds(b)
  if (!overlap(A.minimumWorld, A.maximumWorld, B.minimumWorld, B.maximumWorld)) return false
  const x = tris(a, B)
  if (!x.length) return false
  const y = tris(b, A)
  for (const u of x)
    for (const v of y) {
      if (!overlap(u.lo, u.hi, v.lo, v.hi)) continue
      checks++
      if (pierced(u, v) || pierced(v, u)) {
        report?.(Vec.TransformCoordinates(Vec.Center(v.lo, v.hi), a.getWorldMatrix().clone().invert()))
        return true
      }
    }
  return false
}
