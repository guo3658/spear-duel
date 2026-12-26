import { build } from 'esbuild'
import { existsSync } from 'node:fs'
const cfg = { bundle: true, legalComments: 'linked', logLevel: 'info' }
await Promise.all([
  build({
    ...cfg,
    entryPoints: ['editor/editor.ts'],
    outfile: 'editor/editor.js',
    minify: true,
    target: 'es2020',
  }),
  build({
    ...cfg,
    entryPoints: ['studio/studio.ts'],
    outfile: 'studio/studio.js',
    minify: true,
    target: 'es2020',
  }),
  build({ ...cfg, entryPoints: ['src/main.ts'], outfile: 'public/game.js', minify: true, target: 'es2020' }),
  ...[
    'server',
    'startup',
    'ring',
    'balance',
    'tempo',
    'carry',
    'motion',
    'celebration',
    'curtain',
    'test',
    'rig',
    'mocap',
    'intersection',
    'footing',
    'expansion',
    'gear',
    'close',
    'crossing',
    'response',
    'hands',
    'release',
    'body',
    'duel',
    'skinned',
    'scanrig',
    'performers',
    'showcase',
    'lens',
    'sight',
    'tactics',
    'workshop',
    'subframes',
    'direction',
    'skeleton',
  ]
    .filter((n) => existsSync(n === 'server' ? 'src/server.ts' : 'test/' + n + '.ts'))
    .map((n) =>
      build({
        ...cfg,
        entryPoints: [n === 'server' ? 'src/server.ts' : 'test/' + n + '.ts'],
        platform: 'node',
        target: 'node20',
        outfile: 'dist/' + n + '.cjs',
      })
    ),
])
