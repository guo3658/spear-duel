import { copyFileSync, writeFileSync } from 'node:fs'
import { base, W, H, z } from './scan-grid.mjs'
// Millimetre-scale depth relative to the donor's pupil line, before the
// residual pass. The target's expression mask is applied at character build.
const volume = Int16Array.from(z, (value) => (value < 0.45 ? 0 : Math.round((value - 1.9) * 8100)))
if (volume.length !== W * H) throw Error('volume')
writeFileSync(
  'src/volume.generated.ts',
  '// Reprojected Infinite, 3D Head Scan by Lee Perry-Smith, CC BY 3.0\nexport const volume=' +
    JSON.stringify(Buffer.from(volume.buffer).toString('base64')) +
    '\n'
)
copyFileSync(base + 'Map-SPEC.jpg', 'public/art/scan-spec.jpg')
