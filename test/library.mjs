import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import WS from 'ws'
const version = JSON.parse(await readFile('package.json', 'utf8')).version
const root = await mkdtemp(join(tmpdir(), 'duel-workshop-'))
const children = [],
  sockets = []
const port = Number(process.env.LIB_TEST_PORT || 4386)
const game = 'http://127.0.0.1:' + port,
  editor = 'http://127.0.0.1:' + (port + 1)
async function launch(edit) {
  const child = spawn(process.execPath, ['dist/server.cjs', ...(edit ? ['--editor'] : [])], {
    env: { ...process.env, PORT: String(port + Number(edit)), HOST: '127.0.0.1', DUEL_LIBRARY: root },
  })
  children.push(child)
  child.stderr.pipe(process.stderr)
  await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(() => {
      throw Error('服务启动失败')
    }),
  ])
  return child
}
async function request(url, payload, status = 200) {
  const r = await fetch(url, {
    headers: { 'X-Duel-Editor': '1' },
    ...(payload ? { method: 'POST', body: JSON.stringify(payload) } : {}),
  })
  const o = await r.json()
  assert.equal(r.status, status, JSON.stringify(o).slice(0, 120))
  return o
}
async function until(fn) {
  for (let i = 0; i < 300; i++) {
    if (fn()) return
    await sleep(20)
  }
  throw Error('未收到房间状态 ' + fn)
}
async function client(bookId, room = '', token = '') {
  const ws = new WS(game.replace('http', 'ws') + '/play')
  sockets.push(ws)
  const c = { ws, send: (d) => ws.send(JSON.stringify({ ...d, bookId, version })) }
  ws.on('message', (m) => {
    const msg = JSON.parse(m.toString())
    if (msg.type === 'seat') c.seat = msg
    else if (msg.type === 'error') c.error = msg.msg
    else c.packet = msg
  })
  await once(ws, 'open')
  c.send({ type: 'join', room, token, map: 'track' })
  await until(() => c.error || c.packet)
  return c
}
try {
  const [edit] = await Promise.all([launch(true), launch(false)])
  const draft = editor + '/edit/draft',
    build = editor + '/edit/build',
    active = editor + '/edit/active'
  assert.equal((await fetch(draft)).status, 403)
  await request(game + '/edit/draft', null, 403)
  const b = await request(draft)
  b.name = '训练版'
  b.arms.push({ ...b.arms.find((a) => a.id === 'saber'), id: 'practice', name: '训练刀', body: 22 })
  const hero = { ...b.heroes[0], baseId: b.heroes[0].id, id: 'student', name: '学员' }
  b.heroes.push(hero)
  for (const w of ['spear', 'bow', 'saber', 'knife'])
    b.skills['student/' + w] = b.skills[hero.baseId + '/' + w]
  b.skills['student/saber'] = {
    ...b.skills['student/saber'],
    combo: [5, 3, 2],
    motion: {
      form5: [
        {
          at: 36,
          bones: { leftforearm: [0.01, 0.02, 0.01, 0.03, 0, 0] },
          lean: 0.03,
          sink: 0.02,
          turn: 0.08,
          hand: 0.01,
          lift: 0.05,
          off: 0.03,
          raise: 0.02,
          edge: 0.12,
        },
      ],
    },
  }
  b.arms.at(-1).impact = { color: '#99eebd', sparks: 1.35, duration: 1.25, shake: 0.86 }
  b.arms.at(-1).lens = [{ at: 7, zoom: 1.3, pan: -0.25, lift: 0.16 }]
  const map = {
    ...b.maps[0],
    id: 'double',
    covers: [
      { x: -2, width: 0.5, height: 0.6, id: 'west' },
      { x: 2, width: 0.5, height: 0.6, id: 'east' },
    ],
  }
  b.maps.push(map)
  b.levels.push({
    ...b.levels[0],
    id: 'trial',
    opponent: 'student',
    map: 'double',
    kit: ['practice', 'bow'],
    boss: true,
  })
  await request(draft, b)
  const invalid = structuredClone(b)
  invalid.skills['student/saber'].motion.form5[0].bones.leftforearm[2] = 14
  await request(draft, invalid, 400)
  invalid.skills['student/saber'].motion.form5[0].bones.leftforearm[2] = 0.01
  invalid.skills['student/saber'].motion.form5[0].at = 0
  await request(draft, invalid, 400)
  assert.deepEqual(await request(draft), b)
  const faulty = structuredClone(b)
  faulty.levels.at(-1).map = 'missing'
  await request(draft, faulty, 400)
  faulty.levels.at(-1).map = 'double'
  faulty.heroes.at(-1).asset = '0'.repeat(64)
  await request(build, faulty, 400)
  edit.kill()
  await once(edit, 'exit')
  await launch(true)
  assert.deepEqual(await request(draft), b)
  console.log('动作、连招、镜头与特效草稿重开一致，越界帧未写入')
  assert.equal((await request(game + '/books')).list.length, 1)
  const { id } = await request(build, b)
  assert.equal((await request(build, b)).id, id)
  await request(active, { id })
  assert.equal((await request(game + '/books')).active, id)
  assert.deepEqual(await request(game + '/books/' + id), b)
  const [a, h] = await Promise.all([client('standard'), client(id)])
  assert.equal((await request(game + '/room-book/' + h.seat.room)).id, id)
  const wrong = await client('standard', h.seat.room)
  assert.match(wrong.error, /版本不一致/)
  const [d, e] = await Promise.all([client('standard', a.seat.room), client(id, h.seat.room)])
  for (const c of [a, d, h, e])
    c.send({
      type: 'ready',
      hero: c === h ? 'student' : 'qinghe',
      kit: [c === h ? 'practice' : 'saber', 'bow'],
    })
  await until(() => [a, d, h, e].every((c) => c.packet.s?.phase === 'fight'))
  await request(active, { id: 'standard' })
  assert.equal((await request(game + '/books')).active, 'standard')
  for (const [host, guest, key, weapon] of [
    [h, e, id, 'practice'],
    [a, d, 'standard', 'saber'],
  ]) {
    assert.equal(guest.packet.s.p[0].gear, weapon)
    const packet = {
      type: 'input',
      seq: 1,
      round: host.packet.s.round,
      sd: 0,
      c: { skill: true, angle: 10, move: 0 },
    }
    host.send(packet)
    host.send(packet)
    await until(() => guest.packet.s.attacks[0] === 1)
    host.ws.terminate()
    await until(() => guest.packet.pause > 0)
    const restored = await client(key, host.seat.room, host.seat.token)
    assert.equal(restored.packet.s.p[0].gear, weapon)
    assert.equal(restored.packet.s.attacks[0], 1)
    assert.equal(restored.packet.s.p[0].queued, 0)
    console.log(weapon, '房间重连、专属输入去重通过')
  }
  console.log('草稿重开、无效引用、缺失资源、双房同场、版本校验、启用和回退通过')
} finally {
  for (const ws of sockets) ws.terminate()
  for (const child of children) if (child.exitCode === null && !child.killed) child.kill()
}
