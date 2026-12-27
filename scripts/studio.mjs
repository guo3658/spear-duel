// Standalone loopback viewer. Never mount this directory on the game server.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const base = process.argv[2]
if (!base) throw Error('请指定原模所在目录')
const here = fileURLToPath(new URL('../studio/', import.meta.url))
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/studio.js', ['studio.js', 'text/javascript']],
])
for (const [key, model, suffix, tex] of [
  ['vivian', '30017_w_Vivian', '', ''],
  ['camilo', '17510_m_Camilo', '_50k', 'tex/'],
  ['juliette', '10781_w_Juliette', '_100k', ''],
]) {
  const dir = model + '_Free/'
  for (const [kind, path] of [
    ['mesh', model + suffix + '.fbx'],
    ['color', tex + model + '_D_8k.jpg'],
    ['normal', tex + model + '_N_8k.png'],
  ])
    files.set('/' + key + '/' + kind, [dir + path, 'application/octet-stream', true])
}
files.set('/bruce/photo', ['20376_m_Bruce_Free/20376-09.webp', 'image/webp', true])
const host = '127.0.0.1:4175'
createServer(async (req, res) => {
  const item = files.get(req.url)
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' blob: data:; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
  )
  if (
    !item ||
    req.method !== 'GET' ||
    req.headers.host !== host ||
    (item[2] && (req.headers['x-studio'] !== 'screen' || req.headers['sec-fetch-site'] !== 'same-origin'))
  )
    return res.writeHead(404).end()
  const path = join(item[2] ? base : here, item[0])
  try {
    const info = await stat(path)
    res.writeHead(200, { 'Content-Type': item[1], 'Content-Length': info.size })
    const stream = createReadStream(path)
    stream.on('error', () => res.destroy()).pipe(res)
    res.on('close', () => stream.destroy())
  } catch {
    res.writeHead(404).end()
  }
}).listen(4175, '127.0.0.1', () => console.log('本机原模试镜  http://' + host + '/'))
