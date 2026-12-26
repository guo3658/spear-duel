import { readFile, writeFile, rename, mkdir, readdir, access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { homedir } from 'node:os'
import { createHash, randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { standard, Book, verify } from './content'
const dir = resolve(process.env.DUEL_LIBRARY || resolve(homedir(), '.spear-duel', 'library-v1'))
const hash = (v: string | Buffer) => createHash('sha256').update(v).digest('hex')
export const editor = process.argv.includes('--editor')
const books = new Map<string, Book>([['standard', standard]])
export const lookup = (id: string) => books.get(id)
const filename = (id: string) => resolve(dir, id)
async function atomic(id: string, data: string | Buffer) {
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const tmp = filename(randomUUID() + '.tmp')
  await writeFile(tmp, data, { mode: 0o600, flag: 'wx' })
  await rename(tmp, filename(id))
}
async function refresh() {
  const ids = await readdir(dir).catch(() => [] as string[])
  for (const file of ids) {
    const id = file.slice(0, -5)
    if (!/^[0-9a-f]{64}\.json$/.test(file) || books.has(id)) continue
    try {
      const text = await readFile(filename(file), 'utf8')
      if (hash(text) === id) books.set(id, verify(JSON.parse(text)))
    } catch {
      console.warn('版本不可用', id)
    }
  }
}
const body = async (req: IncomingMessage, max: number) => {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > max) throw Error('文件过大')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
export async function library(
  path: string,
  req: IncomingMessage,
  res: ServerResponse,
  roomVersion: (id: string) => string | undefined
) {
  const local =
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') &&
    /^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '') &&
    !req.headers.forwarded &&
    !req.headers['x-forwarded-for']
  const json = (o: unknown, code = 200) =>
    res
      .writeHead(code, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Cross-Origin-Resource-Policy': 'same-origin',
      })
      .end(JSON.stringify(o))
  try {
    if (path === '/books') {
      await refresh()
      const id = local ? await readFile(filename('current'), 'utf8').catch(() => '') : ''
      return json({
        active: books.has(id) ? id : 'standard',
        list: Array.from(books, ([id, b]) => ({ id, name: b.name })),
      })
    }
    if (path.startsWith('/room-book/')) return json({ id: roomVersion(path.slice(11)) })
    if (path.startsWith('/books/')) {
      const id = path.slice(7)
      if (!books.has(id)) await refresh()
      return books.has(id) ? json(books.get(id)) : json({ error: '版本不存在' }, 404)
    }
    if (/^\/asset\/[a-f0-9]{64}$/.test(path)) {
      const id = path.slice(7)
      if (!(editor && local) && ![...books.values()].some((b) => b.heroes.some((h) => h.asset === id)))
        return json({}, 404)
      const data = await readFile(filename(id + '.glb'))
      if (hash(data) !== id) throw Error('模型损坏')
      return res
        .writeHead(200, {
          'Content-Type': 'model/gltf-binary',
          'Cross-Origin-Resource-Policy': 'same-origin',
        })
        .end(data)
    }
    if (
      !editor ||
      !local ||
      req.headers['x-duel-editor'] !== '1' ||
      (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)
    )
      return json({}, 403)
    if (path === '/edit/draft' && req.method === 'GET')
      return json(
        JSON.parse(await readFile(filename('draft.json'), 'utf8').catch(() => JSON.stringify(standard)))
      )
    if (req.method !== 'POST') return json({}, 405)
    if (path === '/edit/import') {
      const data = await body(req, 128 * 1024 * 1024)
      if (data.readUInt32LE() !== 0x46546c67 || data.readUInt32LE(8) !== data.length)
        throw Error('GLB 格式错误')
      const id = hash(data)
      await atomic(id + '.glb', data)
      return json({ id })
    }
    const data = JSON.parse((await body(req, 2 * 1024 * 1024)).toString())
    if (path === '/edit/active') {
      await refresh()
      if (!books.has(data.id)) throw Error('未知版本')
      await atomic('current', data.id)
      return json({ id: data.id })
    }
    if (path === '/edit/draft' || path === '/edit/build') {
      const b = verify(data),
        text = JSON.stringify(b),
        id = hash(text)
      for (const h of b.heroes) if (h.asset) await access(filename(h.asset + '.glb'))
      if (path === '/edit/draft') await atomic('draft.json', text)
      else {
        await atomic(id + '.json', text)
        books.set(id, b)
      }
      return json({ id })
    }
    return json({}, 404)
  } catch (e) {
    return json({ error: (e as Error).message }, 400)
  }
}
