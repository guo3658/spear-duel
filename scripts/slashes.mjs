// Offline evaluation only. Never copy these non-commercial samples to public/.
import { motion } from './bvh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = process.argv[2]
if (!dir) throw Error('请提供包含两段 slash BVH 的目录')
function extract(id, frames, peak) {
  // These BVHs contain translated joints, so Xposition etc. already include the bind offsets.
  const raw = motion('dataset-1_slash_normal_00' + id, dir, true)
  assert.equal(raw.length, frames)
  const rows = []
  for (let k = peak - 48; k <= peak + 42; k++) {
    const f = raw[k]
    function vector(to, from) {
      const xyz = f[to].map((v, i) => v - f[from][i]),
        length = Math.hypot(...xyz)
      assert(length > 1e-5)
      return [xyz[2] / length, xyz[1] / length, xyz[0] / length]
    }
    const row = [
      0,
      17.7 + (f.Hips[1] - raw[peak - 48].Hips[1]) * 0.196,
      0,
      ...vector('Neck', 'Hips'),
      ...vector('Head', 'Neck'),
      ...vector('UpperArm_L', 'UpperArm_R'),
    ]
    for (const s of ['_R', '_L']) {
      const forearm = vector('Hand' + s, 'LowerArm' + s)
      // No finger or prop joints. Continue the forearm direction as the
      // hand guide and leave the grip and edge to the weapon solver.
      row.push(
        ...vector('LowerLeg' + s, 'UpperLeg' + s),
        ...vector('Foot' + s, 'LowerLeg' + s),
        ...vector('Toes' + s, 'Foot' + s),
        ...vector('LowerArm' + s, 'UpperArm' + s),
        ...forearm,
        ...forearm
      )
    }
    assert(row.length === 48 && row.every(Number.isFinite))
    rows.push(row.map((v) => +v.toFixed(6)))
  }
  return rows
}
const pack = {
  author: 'Bandai Namco Research Inc.',
  source:
    'https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset/tree/74ead3ba1ae4696404e6086233779f60de8bf9ef/dataset/Bandai-Namco-Research-Motiondataset-1',
  changes: 'Two excerpts from slash_normal_001 and 002, retargeted and time-warped for local evaluation',
  license: 'https://creativecommons.org/licenses/by-nc/4.0/',
  heavy: extract(1, 402, 208),
  light: extract(2, 478, 206),
}
const dest = 'originals/evaluation'
mkdirSync(dest, { recursive: true })
writeFileSync(join(dest, 'slash.json'), JSON.stringify(pack))
console.log('本机非商业预览', pack.author, pack.heavy.length, pack.light.length)
