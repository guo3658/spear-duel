import fs from 'node:fs'
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
const mul = (a, b) => a.map((r, i) => r.map((_, j) => r.reduce((s, k, l) => s + k * b[l][j], 0)))
const I = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
export function motion(file, directory = 'originals/capture', absoluteChannels = false) {
  const [hier, raw] = fs.readFileSync(directory + '/' + file + '.bvh', 'utf8').split('MOTION')
  const chain = [],
    stack = []
  let pending
  for (const l of hier.trim().split(/\n/)) {
    const [op, n, ...v] = l.trim().split(/\s+/)
    if (op === 'ROOT' || op === 'JOINT' || op === 'End') pending = { name: n, parent: stack.at(-1) }
    if (op === '{') {
      stack.push(pending)
      if (pending.name !== 'Site') chain.push(pending)
    }
    if (op === '}') stack.pop()
    if (op === 'OFFSET') pending.off = [n, ...v].map(Number)
    if (op === 'CHANNELS') pending.channels = v
  }
  const columns = chain.reduce((n, j) => n + j.channels.length, 0)
  const frames = raw
    .trim()
    .split(/\n/)
    .slice(2)
    .map((l, index) => {
      const v = l.trim().split(/\s+/).map(Number),
        p = {}
      if (v.length !== columns || !v.every(Number.isFinite)) {
        throw new Error(file + ' invalid BVH data at frame ' + index)
      }
      let k = 0
      for (const j of chain) {
        let r = I,
          offset = j.off.slice()
        for (const channel of j.channels) {
          const n = 'XYZ'.indexOf(channel[0]),
            a = v[k++]
          if (channel.endsWith('position')) offset[n] = absoluteChannels ? a : offset[n] + a
          else {
            const c = Math.cos((a * Math.PI) / 180),
              s = Math.sin((a * Math.PI) / 180),
              m = I.map((l) => l.slice()),
              i = (n + 1) % 3,
              h = (n + 2) % 3
            m[i][i] = m[h][h] = c
            m[i][h] = -s
            m[h][i] = s
            r = mul(r, m)
          }
        }
        const b = j.parent
        j.r = b ? mul(b.r, r) : r
        j.p = p[j.name] = b ? b.p.map((x, i) => x + dot(b.r[i], offset)) : offset
      }
      return p
    })
  return frames
}
