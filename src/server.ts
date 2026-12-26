import { createServer } from 'node:http'
import { gzipSync } from 'node:zlib'
import { stat } from 'node:fs/promises'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { networkInterfaces } from 'node:os'
import { randomBytes } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { version, arena } from './catalog'
import { Room } from './room'
import { library, editor, lookup } from './library'
import { inBook } from './content'
const port = Number(process.env.PORT || (editor ? 4199 : 4189)),
  host = editor ? '127.0.0.1' : process.env.HOST || '0.0.0.0'
const ips = Object.entries(networkInterfaces())
  .filter(([n]) => !/^utun|docker|bridge|awdl|llw/.test(n))
  .flatMap(([, v]) => v ?? [])
  .filter((i) => i.family === 'IPv4' && !i.internal)
  .map((i) => i.address)
const lan =
  process.env.PUBLIC_URL ||
  'http://' +
    (host === '127.0.0.1'
      ? '127.0.0.1'
      : ips.find((i) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i)) || ips[0] || 'localhost') +
    ':' +
    port
const types: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.glb': 'model/gltf-binary',
  '.jpg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
}
const root = resolve(__dirname, '../public')
let compressed: Buffer | undefined,
  mtime = -1
const srv = createServer(async (req, res) => {
  const path = (req.url || '/').split('?')[0]
  if (/^\/(books|room-book|edit|asset)(\/|$)/.test(path)) {
    await library(path, req, res, (id) => rooms.get(id)?.bookId)
    return
  }
  if (editor && ['/editor', '/editor.js', '/editor.css'].includes(path)) {
    try {
      const name = path === '/editor' ? 'index.html' : path.slice(1)
      const data = await readFile(resolve(__dirname, '../editor', name))
      res
        .writeHead(200, {
          'Content-Type': types[extname(name)],
          'Cache-Control': 'no-cache',
          'X-Frame-Options': 'SAMEORIGIN',
        })
        .end(data)
    } catch {
      res.writeHead(404).end()
    }
    return
  }
  if (path === '/evaluation/slash') {
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    const same = [`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host ?? '')
    if (
      !local ||
      !same ||
      req.method !== 'GET' ||
      req.headers['sec-fetch-site'] !== 'same-origin' ||
      req.headers['x-evaluation'] !== 'slash' ||
      req.headers['x-forwarded-for'] ||
      req.headers.forwarded
    ) {
      res.writeHead(404).end()
      return
    }
    try {
      const body = await readFile(resolve(__dirname, '../originals/evaluation/slash.json'))
      res
        .writeHead(200, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Cross-Origin-Resource-Policy': 'same-origin',
        })
        .end(body)
    } catch {
      res.writeHead(404).end()
    }
    return
  }
  if (path === '/config') {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ lan, ws: process.env.WS_URL || '', version }))
    return
  }
  if (!/^\/[a-zA-Z0-9/.\-_]*$/.test(path) || path.includes('..')) {
    res.writeHead(400).end()
    return
  }
  try {
    const file = root + (path === '/' ? '/index.html' : path)
    let data: Buffer
    if (path === '/game.js' && req.headers['accept-encoding']?.includes('gzip')) {
      const stamp = (await stat(file)).mtimeMs
      if (!compressed || stamp !== mtime) {
        compressed = gzipSync(await readFile(file), { level: 5 })
        mtime = stamp
      }
      data = compressed
      res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Vary', 'Accept-Encoding')
    } else data = await readFile(file)
    res
      .writeHead(200, {
        'Content-Type': types[extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      })
      .end(data)
  } catch {
    res.writeHead(404).end('Not found')
  }
})
const wss = new WebSocketServer({ server: srv, path: '/play', maxPayload: 4096 })
const rooms = new Map<string, Room>(),
  sockets = new Map<Room, WebSocket[]>()
const token = () => randomBytes(20).toString('hex')
// WebSocket is ordered. Resend the full damage log on a change or a new
// connection, and remember progress only after enqueueing that packet.
const sentImpact = new WeakMap<WebSocket, number>()
function broadcastState(w: WebSocket, packet: ReturnType<Room['packet']>) {
  const s = packet.s
  if (!s || w.readyState !== WebSocket.OPEN) return send(w, packet)
  const tail = s.scars.at(-1)?.id ?? 0
  if (tail === sentImpact.get(w)) return send(w, { ...packet, s: { ...s, scars: undefined } })
  send(w, packet)
  sentImpact.set(w, tail)
}
function send(w: WebSocket, o: unknown) {
  if (w.readyState === WebSocket.OPEN) w.send(JSON.stringify(o))
}
wss.on('connection', (ws, req) => {
  if (process.env.ORIGIN && req.headers.origin !== process.env.ORIGIN) {
    ws.close(1008)
    return
  }
  let r: Room | undefined,
    i = -1,
    alive = true
  const ping = setInterval(() => {
    if (!alive) return ws.terminate()
    alive = false
    ws.ping()
  }, 1800)
  ws.on('pong', () => (alive = true))
  const fail = (msg: string) => {
    send(ws, { type: 'error', msg })
    ws.close()
  }
  ws.on('message', (data) => {
    let a
    try {
      a = JSON.parse(data.toString())
    } catch {
      return fail('消息格式错误')
    }
    if (!a || typeof a !== 'object') return
    const now = Date.now()
    if (!r) {
      if (a.type !== 'join' || a.version !== version) return fail('游戏版本不一致，请刷新网页')
      if (!a.room) {
        const bookId = a.bookId ?? 'standard',
          b = lookup(bookId)
        if (!b || !b.maps.some((m) => m.id === a.map) || rooms.size >= 250) return fail('暂时无法创建房间')
        const id = randomBytes(4).toString('hex').toUpperCase()
        r = new Room(id, a.map, now, bookId)
        rooms.set(id, r)
        sockets.set(r, [])
      } else r = rooms.get(a.room)
      if (!r || r.expires <= now) return fail('邀请链接已过期，请重新开房')
      if ((a.bookId ?? 'standard') !== r.bookId) return fail('内容版本不一致，请重新打开邀请链接')
      const key = r.slots.find((p) => a.token === p.token)?.token || token()
      i = r.join(key, now)
      if (i === -1) return fail('房间已满或比赛已开始')
      const peers = sockets.get(r)!,
        old = peers[i]
      peers[i] = ws
      if (old) {
        send(old, { type: 'error', msg: '已在另一页面恢复连接' })
        old.close()
      }
      send(ws, { type: 'seat', i, token: key, room: r.id, lan })
      broadcastState(ws, r.packet(now, true))
      return
    }
    if (sockets.get(r)?.[i] !== ws) return
    if (a.type === 'ready') {
      const room = r
      if ((a.bookId ?? 'standard') !== room.bookId) return fail('房间内容已变更')
      inBook(lookup(room.bookId)!, () => room.ready(i, a.hero, a.version, a.kit))
    }
    if (a.type === 'input') {
      const previous = r.slots[i].input
      r.control(i, a.seq, a.round, a.sd, a.c)
      const c = r.slots[i].input
      if (process.env.TRACE && (previous.down !== c.down || c.jump || c.roll || c.move !== previous.move))
        console.log(JSON.stringify({ room: r.id, t: r.state?.t, player: i, seq: a.seq, input: c }))
    }
    if (a.type === 'leave') {
      delete sockets.get(r)![i]
      r.disconnect(i, now, true)
      ws.close()
    }
  })
  ws.on('error', () => ws.terminate())
  ws.on('close', () => {
    clearInterval(ping)
    if (r && i >= 0 && sockets.get(r)?.[i] === ws) {
      delete sockets.get(r)![i]
      r.disconnect(i, Date.now())
    }
  })
})
let frame = 0,
  then = performance.now()
function loop() {
  const now = Date.now()
  for (const r of rooms.values()) {
    if (r.expires <= now) {
      for (const w of sockets.get(r)!)
        if (w) {
          send(w, { type: 'error', msg: '房间已关闭' })
          w.close()
        }
      rooms.delete(r.id)
      sockets.delete(r)
      continue
    }
    const s = r.state,
      id = s?.serial
    inBook(lookup(r.bookId)!, () => r.step(now))
    if (process.env.TRACE && s && s.serial !== id)
      console.log(
        JSON.stringify({
          room: r.id,
          round: s.round,
          score: s.score,
          events: s.events.filter((e) => e.id > (id || 0)),
        })
      )
    if (r.dirty || (r.state && r.state.phase !== 'over' && frame % (r.paused ? 6 : 2) === 0)) {
      const packet = r.packet(now, r.dirty)
      for (const w of sockets.get(r)!) if (w && w.bufferedAmount < 1e6) broadcastState(w, packet)
      r.dirty = false
    }
  }
  frame++
  then = Math.max(then + 1000 / 60, performance.now() - 50)
  setTimeout(loop, Math.max(0, then - performance.now()))
}
srv.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code === 'EADDRINUSE')
    console.error(
      '端口 ' +
        port +
        ' 正在使用。如游戏已启动，请打开 http://localhost:' +
        port +
        ' 。也可以通过 PORT 选择其他端口。'
    )
  else console.error(e.message)
  process.exitCode = 1
})
srv.listen(port, host, () => {
  console.log(
    editor
      ? '创作工坊  http://localhost:' + port + '/editor'
      : '长矛对决  http://localhost:' + port + '   局域网 ' + lan
  )
  loop()
})
