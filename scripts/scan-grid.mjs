// Reproject Infinite, 3D Head Scan by Lee Perry-Smith (CC BY 3.0).
// A regular facial depth/UV field lets all morphs keep the same topology.
import { readFileSync } from 'node:fs'
const base = 'originals/scan/'
const glb = readFileSync(base + 'LeePerrySmith.glb')
const end = 20 + glb.readUInt32LE(12)
const json = JSON.parse(glb.subarray(20, end))
const prim = json.meshes[0].primitives[0]
function data(id, Ctor) {
  const attr = json.accessors[id],
    v = json.bufferViews[attr.bufferView]
  return new Ctor(
    glb.buffer,
    glb.byteOffset + end + 8 + v.byteOffset + (attr.byteOffset || 0),
    v.byteLength / Ctor.BYTES_PER_ELEMENT
  )
}
const idx = data(prim.indices, Uint16Array),
  p = data(prim.attributes.POSITION, Float32Array),
  tex = data(prim.attributes.TEXCOORD_0, Float32Array)
const W = 121,
  H = 137
const z = new Float32Array(W * H).fill(-10),
  uv = new Float32Array(W * H * 2)
const X = (k) =>
    ((p[k * 3] + 0.1) / (1.245 - 0.402 * Math.max(0, Math.min(1, (1.15 - p[k * 3 + 1]) / 1.78))) + 1) *
    0.5 *
    (W - 1),
  Y = (k) => ((p[k * 3 + 1] + 0.63) * (H - 1)) / 3.69
for (let i = 0; i < idx.length; i += 3) {
  const [a, b, c] = idx.subarray(i, i + 3)
  const ax = X(a),
    ay = Y(a),
    bx = X(b) - ax,
    by = Y(b) - ay,
    cx = X(c) - ax,
    cy = Y(c) - ay
  const den = bx * cy - cx * by
  if (Math.abs(den) < 1e-9) continue
  const minx = Math.max(0, Math.ceil(Math.min(ax, ax + bx, ax + cx))),
    maxx = Math.min(W - 1, Math.floor(Math.max(ax, ax + bx, ax + cx)))
  const miny = Math.max(0, Math.ceil(Math.min(ay, ay + by, ay + cy))),
    maxy = Math.min(H - 1, Math.floor(Math.max(ay, ay + by, ay + cy)))
  for (let y = miny; y <= maxy; y++)
    for (let x = minx; x <= maxx; x++) {
      const u = ((x - ax) * cy - (y - ay) * cx) / den,
        v = (bx * (y - ay) - by * (x - ax)) / den
      if (u < 0 || v < 0 || u + v > 1) continue
      const get = (t, d, j) => (1 - u - v) * t[a * d + j] + u * t[b * d + j] + v * t[c * d + j]
      const i = y * W + x,
        q = get(p, 3, 2)
      if (q < z[i]) continue
      z[i] = q
      uv[2 * i] = get(tex, 2, 0)
      uv[2 * i + 1] = get(tex, 2, 1)
    }
}

export { base, W, H, z, uv }
