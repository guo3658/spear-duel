import assert from 'node:assert/strict'
import { directory, homeBook, readService } from '../src/gameApi'

async function run() {
  const original = globalThis.fetch
  const builtin = { id: 'standard', name: '正式版' }
  const custom = { id: 'a'.repeat(64), name: '训练' }
  try {
    for (const request of [
      async () => new Response('Not found', { status: 404 }),
      async () => new Response('<html>loading</html>'),
      async () => new Response('bad', { headers: { 'content-type': 'application/json' } }),
      async () => Response.json(null),
      async () => Response.json({ active: custom.id, list: [builtin] }),
      async () => Response.json({ active: 'standard', list: [null] }),
      async () => {
        throw Error('network')
      },
    ]) {
      globalThis.fetch = request
      assert.deepEqual(await homeBook(), { id: 'standard', fallback: true })
      await assert.rejects(directory(), /无法读取版本列表/)
    }
    for (const { id } of [builtin, custom]) {
      globalThis.fetch = async (path) => {
        assert.equal(path, '/books')
        return Response.json({ active: id, list: [builtin, custom] })
      }
      assert.deepEqual(await homeBook(), { id, fallback: false })
    }
    globalThis.fetch = async () => new Response('Not found', { status: 404 })
    await assert.rejects(readService('/books/' + custom.id, '指定版本不可用'), /指定版本不可用/)
    globalThis.fetch = (_, options) =>
      new Promise((_, reject) => options?.signal?.addEventListener('abort', () => reject(Error('aborted'))))
    await assert.rejects(readService('/books', '读取超时', 10), /读取超时/)
    console.log('首页兼容旧服务、异常响应、超时、指定版本与联机隔离通过')
  } finally {
    globalThis.fetch = original
  }
}
void run()
