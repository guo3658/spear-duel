// Re-cut the approved, already recorded takes without contacting the voice service.
import { readFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const takes = JSON.parse(readFileSync('originals/voices/index.json', 'utf8'))
mkdirSync('public/voices', { recursive: true })
for (const { id, file, start, end, pitch } of takes) {
  const fx = [
    'asetrate=' + Math.round(48000 * pitch),
    'aresample=24000',
    'atempo=' + 1 / pitch,
    'highpass=f=72',
    'afade=t=in:d=0.018',
    'afade=t=out:st=' + (end - start - 0.08) + ':d=0.075',
  ]
  execFileSync(process.env.FFMPEG || 'ffmpeg', [
    '-v',
    'error',
    '-y',
    '-ss',
    String(start),
    '-to',
    String(end),
    '-i',
    'originals/voices/' + file,
    '-af',
    fx.join(','),
    '-ac',
    '1',
    '-ar',
    '24000',
    'public/voices/' + id + '.wav',
  ])
}
