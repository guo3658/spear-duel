// Markerless, competition javelin capture. Nithin, 2022, MIT.
// Each trial is aligned to its annotated release. Only pooled statistics,
// never an individual recording, are used by the game.
import { readFileSync, writeFileSync } from 'node:fs'
const axes = [
  'right_elbow',
  'right_shoulder',
  'right_trunk',
  'left_trunk',
  'right_knee',
  'left_knee',
  'right_hip',
  'left_hip',
]
const tracks = ['andreas', 'rohler', 'vetter'].map((subject) =>
  axes.map((axis) => {
    const rows = readFileSync('originals/javelin/' + subject + '-' + axis + '_angles.csv', 'utf8')
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.split(','))
    return rows.map((row) => ({ sample: row.slice(1, -1).map((v) => (v ? +v : NaN)), mark: row.at(-1) }))
  })
)
const release = tracks.map((group) => group[0].findIndex((row) => row.mark === 'r'))
if (release.some((i) => i < 40)) throw Error('Missing release')
const n = tracks.reduce((s, g) => s + g[0][0].sample.length, 0)
function estimate(axis, frame) {
  const all = tracks
    .flatMap((group, j) => group[axis][release[j] + frame].sample)
    .filter((x) => x > 0 && x <= 180)
    .sort((a, b) => a - b)
  if (all.length < 10) throw Error('Missing samples')
  const valid = all.slice(Math.floor(all.length * 0.17), -Math.floor(all.length * 0.17))
  return valid.reduce((a, b) => a + b) / valid.length
}
const angles = Array.from({ length: 54 }, (_, i) =>
  axes.map((_, a) => {
    const t = i - 34
    return +((estimate(a, t - 1) + 2 * estimate(a, t) + estimate(a, t + 1)) * 0.25).toFixed(3)
  })
)
console.log('Javelin attempts', n, 'release frames', release)
console.log(
  angles.map((r, j) => [j - 34, ...r.map(Math.round)]).filter((r) => r[0] % 4 === 0 || Math.abs(r[0]) < 5)
)
writeFileSync(
  'src/javelin.generated.ts',
  '// Nithin (2022), MIT. See docs/Javelin-LICENSE.txt. Release = frame 34.\nexport const javelin=' +
    JSON.stringify(angles) +
    '\n'
)
