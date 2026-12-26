type Vertex = number[]
// Shared edges and Catmull-Clark face points keep eyelids, ears and lips watertight after smoothing.
export function refine(input: Vertex[], faces: Int16Array) {
  const out = input.map((v) => [...v]),
    sizes = new Int16Array(input.length),
    ring = input.map(() => [0, 0, 0])
  const fg: number[] = [],
    edges = new Map<number, number>()
  const mid = (a: number, b: number, c: number) => {
    const key = Math.min(a, b) * 65536 + Math.max(a, b)
    let i = edges.get(key)
    if (i === undefined) {
      i = out.length
      edges.set(key, i)
      out.push(input[a].map((x, k) => (x + input[b][k] + out[c][k]) / 3))
    } else for (let k = 0; k < 3; k++) out[i][k] = (3 * out[i][k] + out[c][k]) * 0.25
    return i
  }
  for (let i = 0; i < faces.length; i += 4) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2],
      d = faces[i + 3],
      f = out.length
    out.push(input[a].map((x, k) => (x + input[b][k] + input[c][k] + input[d][k]) * 0.25))
    const edge = [mid(a, b, f), mid(b, c, f), mid(c, d, f), mid(d, a, f)]
    for (let j = 0; j < 4; j++) {
      const v = faces[i + j],
        u = faces[i + ((j + 1) % 4)]
      for (let k = 0; k < 3; k++) ring[v][k] += out[f][k] + input[v][k] + input[u][k]
      sizes[v]++
      fg.push(v, edge[j], f, v, f, edge[(j + 3) % 4])
    }
  }
  for (let i = 0; i < input.length; i++) {
    const n = sizes[i]
    if (n > 2) for (let k = 0; k < 3; k++) out[i][k] = input[i][k] * (1 - 3 / n) + ring[i][k] / (n * n)
  }
  return { out, fg }
}
