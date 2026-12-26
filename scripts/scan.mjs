import { base, W, H, z, uv } from './scan-grid.mjs'
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const disp = execFileSync(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-v',
    'error',
    '-i',
    base + 'Infinite-Level_02_Disp_NoSmoothUV-4096.jpg',
    '-pix_fmt',
    'gray',
    '-f',
    'rawvideo',
    '-',
  ],
  { maxBuffer: 20000000 }
)
if (disp.length !== 4096 ** 2) throw Error('Expected a 4096 square displacement field')
const field = new Int16Array(W * H * 3)
let used = 0
for (let i = 0; i < z.length; i++) {
  const u = uv[2 * i],
    v = uv[2 * i + 1],
    x = i % W,
    y = Math.floor(i / W)
  if (z[i] < 0.45) continue
  const sample = (x, y) => disp[4096 * Math.round((1 - y) * 4095) + Math.round(x * 4095)]
  const height = (sample(u, v) - 121) / 255
  // Subtract a broad local average rather than transferring the donor's
  // proportions. Preserve glabella, nasolabial creases, and zygomatic relief.
  let w = 0,
    avg = 0
  for (let j = -7; j <= 7; j++)
    for (let l = -7; l <= 7; l++) {
      if (x + l < 0 || x + l >= W || y + j < 0 || y + j >= H) continue
      const k = i + W * j + l
      if (z[k] < 0.45) continue
      const a = Math.exp(-(l * l + j * j) / 32)
      w += a
      avg += a * z[k]
    }
  const residual = (z[i] - avg / w) * 0.067 + height * 0.016
  field[3 * i] = Math.round(1e5 * Math.max(-0.006, Math.min(0.006, residual)))
  field[3 * i + 1] = Math.round(30000 * u)
  field[3 * i + 2] = Math.round(30000 * v)
  used++
}
if (used < W * H * 0.9 || field.some((x) => !Number.isFinite(x))) throw Error('Incomplete scan projection')
console.log({ triangles: idx.length / 3, width: W, height: H, used })
writeFileSync(
  'src/relief.generated.ts',
  '// Lee Perry-Smith, Infinite 3D Head Scan, CC BY 3.0. See docs/Scan-LICENSE.txt\nexport const width=' +
    W +
    ', height=' +
    H +
    ', relief=' +
    JSON.stringify(Buffer.from(field.buffer).toString('base64')) +
    '\n'
)
