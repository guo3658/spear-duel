import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import WS from 'ws'
const port = Number(process.env.TEST_PORT || 4351),
  origin = 'http://127.0.0.1:' + port
const child = spawn(process.execPath, ['dist/server.cjs'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), TRACE: '1' },
})
let protocolVersion
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const until = async (fn, timeout = 5000) => {
  const start = Date.now()
  while (!fn()) {
    if (Date.now() - start > timeout) throw Error('timeout ' + String(fn))
    await wait(15)
  }
}
async function client(id = '', token = '', version = protocolVersion) {
  const ws = new WS(origin.replace('http', 'ws') + '/play'),
    c = { ws, send: (d) => ws.send(JSON.stringify(d)), seq: 0 }
  ws.on('message', (m) => {
    const a = JSON.parse(m.toString())
    if (a.type === 'seat') c.seat = a
    else if (a.type === 'error') c.error = a.msg
    else {
      if (a.s && !a.s.scars) {
        assert(c.state?.s?.scars)
        c.saved = true
        a.s.scars = c.state.s.scars
      }
      c.state = a
      if (a.tape) c.tape = a.tape
    }
  })
  await once(ws, 'open')
  c.send({ type: 'join', map: 'bridge', room: id, version, token })
  await until(() => c.error || c.state)
  return c
}
const command = (c, action = {}, round = c.state.s.round) =>
  c.send({ type: 'input', round, sd: 0, seq: ++c.seq, c: { angle: 10, move: 0, ...action } })
async function startPair(kit, spare = ['spear', 'saber']) {
  const a = await client(),
    b = await client(a.seat.room)
  for (const c of [a, b])
    c.send({ type: 'ready', hero: 'qinghe', version: protocolVersion, kit: c === a ? kit : spare })
  await until(() => [a, b].every((c) => c.state.s?.phase === 'fight'))
  return [a, b]
}
async function pauseAt(a, b, phase) {
  a.ws.terminate()
  await until(() => b.state.pause > 0)
  const frozen = structuredClone(b.state.s)
  await wait(5000)
  assert.deepEqual(frozen, b.state.s)
  const fresh = await client(b.seat.room, a.seat.token)
  assert(fresh.state.resume > 0)
  assert.deepEqual(frozen, fresh.state.s)
  console.log(phase, '断开 5 秒，重连前后状态一致')
  return fresh
}
async function newInputs() {
  let [a, b] = await startPair(['bow', 'saber'], ['knife', 'spear'])
  command(a, { down: true })
  command(b, { down: true })
  await until(() => b.state.s.p.every((p) => p.charge > 6))
  a = await pauseAt(a, b, '蓄力')
  command(a, { regrip: true, down: true, swap: true, move: -1 })
  await until(() => !a.state.resume && a.state.s.p[0].charge === 44)
  assert.equal(a.state.s.p[1].charge, 0)
  assert.equal(a.state.s.shots.length, 0)
  assert.equal(a.state.s.p[0].weapon, 'bow')
  command(a, { altTap: true })
  command(a)
  await until(() => b.state.s.p[0].action)
  b = await pauseAt(b, a, '推击起手')
  await until(() => !a.state.resume && !a.state.s.p[0].action)
  assert.equal(a.state.s.attacks[0], 1)
  assert.equal(a.state.s.events.filter((e) => e.k === 'throw').length, 0)
  command(a, { swap: true }, 0)
  command(a, { swap: true })
  command(a)
  await until(() => a.state.s.p[0].weapon === 'saber' && !a.state.s.p[0].switching)
  command(a, { alt: true })
  await until(() => b.state.s.p[0].guard)
  command(a, { alt: false, move: 1 })
  command(b, { move: -1 })
  await until(() => Math.abs(a.state.s.p[0].x) < 1.5)
  command(a, { move: 1, jump: true })
  await until(() => a.state.s.p[0].x > 0)
  command(a, { move: 1, roll: true })
  await until(() => a.state.s.p[0].x > a.state.s.p[1].x)
  command(a)
  command(b)
  await until(() => a.state.s.p[0].d === -1 && !a.state.s.p[0].roll && !a.state.s.p[0].air)
  command(a, { tap: true })
  await until(() => a.state.s.scars.length && b.state.s.scars.length)
  assert.equal(a.state.s.scars.at(-1).move, 'slash')
  assert(a.state.s.p[1].hp < 100)
  assert.deepEqual(a.state.s.scars, b.state.s.scars)
  console.log('双武器、恢复蓄力、未接手取消、推击、换刀、格挡、移动、换边斩击', a.state.s.p[1].hp)
  assert(a.state.s.p[0].link > 0)
  command(a, { art: 3 })
  command(a)
  await until(() => [a, b].every((c) => c.state.s.events.some((e) => e.depth === 1 && e.strikes === 2)))
  const chain = (c) => c.state.s.events.find((e) => e.strikes === 2)
  assert.deepEqual(chain(a), chain(b))
  assert.equal(chain(a).tech, '疾步横斩')
  console.log('换边命中后变招，连击次数与累计伤害同步', chain(a).total)
  a.ws.close()
  b.ws.close()
}
async function fiveGames() {
  const pair = await startPair(['spear', 'knife'])
  command(pair[0], { defend: true })
  await until(() => pair[1].state.s.p[0].guard && pair[1].state.s.p[0].posture < 100)
  command(pair[0])
  await until(() => !pair[1].state.s.p[0].guard)
  const angles = [11, 9, 5.5, 10, 14.75]
  for (const [index, angle] of angles.entries()) {
    const i = index % 2,
      c = pair[i]
    await until(() => pair.every((p) => p.state.s.round === index + 1 && p.state.s.phase === 'fight'), 11500)
    if (index) command(c, { swap: true }, index)
    for (let j = 1; j <= 7; j++) {
      command(c, { down: true, angle })
      await until(() => c.state.s.p[i].charge === 58)
      command(c, { angle })
      await until(() => c.state.s.phase === 'replay' || (!c.state.s.p[i].cd && c.state.s.scars.length === j))
      assert.equal(c.state.s.scars.at(-1).k, 'head')
    }
    await until(() => pair.every((p) => p.state.s.phase === 'replay'))
    if (!index) {
      pair[1] = await pauseAt(pair[1], pair[0], '命中回放')
      assert.deepEqual(pair[1].tape, c.tape)
    }
    assert.deepEqual(pair[0].state.s.score, pair[1].state.s.score)
    assert.deepEqual(pair[0].tape, pair[1].tape)
    console.log('第', index + 1, '局', c.state.s.map, c.state.s.score)
  }
  await until(() => pair.every((p) => p.state.s.phase === 'over'), 8000)
  assert.deepEqual(pair[0].state.s.score, [3, 2])
  assert(!pair[0].state.s.forfeit)
  for (const c of pair) c.ws.close()
}
try {
  await once(child.stdout, 'data')
  const cfg = await (await fetch(origin + '/config')).json()
  protocolVersion = cfg.version
  child.stdout.resume()
  assert.equal(cfg.version, '3.0.0')
  assert.equal(cfg.lan, origin)
  const stale = await client('', '', '1.6.1')
  assert(stale.error.includes('版本'))
  await Promise.all([
    newInputs(),
    fiveGames(),
    (async () => {
      let [a, b] = await startPair(['spear', 'saber'])
      command(a, { move: 1, fields: [{ x: 0, t: 0 }], dents: 2 })
      await until(() => a.state.s.p[0].x > -0.65)
      assert(!b.state.s.fields && !b.state.s.dents)
      command(a, { altTap: true })
      await until(() => b.state.s.dents === 1 && !b.state.s.p[0].action)
      command(a, { altTap: true })
      await until(() => [a, b].every((c) => c.state.s.fields?.length === 1))
      assert.deepEqual(a.state.s.fields, b.state.s.fields)
      a = await pauseAt(a, b, '石桥震波预警')
      await until(() => !a.state.resume && !a.state.s.p[0].action)
      command(a, { jump: true })
      await until(() => [a, b].every((c) => c.state.s.t > c.state.s.fields[0].t + 50))
      for (const c of [a, b]) {
        assert.equal(c.state.s.p[0].posture, 100)
        assert.equal(c.state.s.dents, 2)
        c.ws.close()
      }
    })(),
    (async () => {
      const [a, b] = await startPair(['spear', 'bow'])
      for (let i = 1; i <= 3; i++) {
        command(a, { down: true, angle: 11 })
        await until(() => a.state.s.p[0].charge === 58)
        command(a, { angle: 11 })
        await until(() => [a, b].every((c) => c.state.s.scars.length === i && !c.state.s.p[0].cd))
      }
      for (const c of [a, b])
        assert.deepEqual(
          c.state.s.p.map((p) => p.spirit),
          [100, 59]
        )
      command(a, { swap: true })
      await until(() => a.state.s.p[0].weapon === 'bow' && !a.state.s.p[0].switching)
      // Try a spoofed meter and the internal art index on the other seat.
      command(b, { ultimate: true, spirit: 100, art: 9 })
      command(a, { ultimate: true })
      command(a)
      await until(() =>
        [a, b].every((c) => c.state.s.events.filter((e) => e.ultimate && e.k === 'throw').length === 3)
      )
      for (const c of [a, b]) {
        assert.equal(c.state.s.p[0].spirit, 0)
        assert.equal(c.state.s.attacks[1], 0)
        assert.equal(c.state.s.attacks[0], 6)
      }
      assert.deepEqual(...[a, b].map((c) => c.state.s.events.filter((e) => e.k === 'throw')))
      console.log('满战意换弓绝技同步、连续输入与伪造战意校验通过')
      a.ws.close()
      b.ws.close()
    })(),
    (async () => {
      const pair = await startPair(['spear', 'bow'])
      command(pair[0], { art: 1 })
      command(pair[0])
      await until(() => pair.every((c) => c.state.s.attacks[0] === 3 && !c.state.s.p[0].action))
      for (const c of pair)
        assert.equal(c.state.s.events.filter((e) => e.k === 'swing' && e.tech === '连环三刺').length, 3)
      command(pair[0], { swap: true })
      await until(() => pair[0].state.s.p[0].weapon === 'bow' && !pair[0].state.s.p[0].switching)
      command(pair[0], { art: 4 })
      await until(() =>
        pair.every(
          (c) => c.state.s.events.filter((e) => e.k === 'throw' && e.tech === '双羽并射').length === 2
        )
      )
      assert.deepEqual(...pair.map((c) => c.state.s.events.filter((e) => e.k === 'throw')))
      console.log('双方三刺、换弓与双箭同步通过')
      for (const c of pair) c.ws.close()
    })(),
    (async () => {
      const a = await client(),
        id = a.seat.room
      let b = await client(id)
      const extra = await client(id)
      assert(extra.error)
      assert.equal(a.seat.lan, origin)
      console.log('端口', port, '建房、同角色、满房拒绝')
      for (const c of [a, b]) c.send({ type: 'ready', hero: 'qinghe', version: cfg.version })
      await until(() => a.state.s?.phase === 'fight' && b.state.s?.phase === 'fight')
      const input = (down) =>
        a.send({ type: 'input', seq: ++a.seq, round: 1, sd: 0, c: { move: 0, angle: 11, down } })
      for (let i = 1; i <= 6; i++) {
        input(true)
        await until(() => a.state.s.p[0].charge === 58)
        input(false)
        await until(() => a.state.s.scars.length === i && b.state.s.scars.length === i && !a.state.s.p[0].cd)
        assert.equal(a.state.s.p[1].hp, [72, 54, 41, 28, 15, 2][i - 1])
        assert.deepEqual(a.state.s.scars, b.state.s.scars)
      }
      assert(a.saved && b.saved)
      assert.deepEqual(a.state.s.stats, b.state.s.stats)
      assert.equal(a.state.s.stats[1].saved, 57)
      console.log('6 次头部命中，双方伤痕一致，剩余生命', b.state.s.p[1].hp)
      for (const c of [a, b])
        assert.deepEqual(
          c.state.s.p.map((p) => p.spirit),
          [100, 98]
        )
      input(true)
      await until(() => a.state.s.p[0].charge === 58)
      input(false)
      await until(() => a.state.s.shots.length)
      b.ws.terminate()
      await until(() => a.state.pause > 0)
      const f = structuredClone(a.state.s)
      await wait(8000)
      assert.deepEqual(f, a.state.s)
      b = await client(id, b.seat.token)
      assert(b.state.resume > 0)
      assert.deepEqual(b.state.s, f)
      await until(() => b.state.s.scars.length === 7 && b.state.s.phase === 'replay')
      assert.deepEqual(a.state.s.scars, b.state.s.scars)
      await until(() =>
        b.state.s.events.some(
          (e) => e.k === 'head' || e.k === 'arm' || e.k === 'leg' || e.k === 'body' || e.k === 'earth'
        )
      )
      await until(() => a.state.s.events.length === b.state.s.events.length)
      assert.deepEqual(a.state.s.events, b.state.s.events)
      assert.ok(a.tape && a.tape.length > 30)
      assert.deepEqual(a.tape, b.tape)
      assert.equal(a.tape.at(-1).t, b.state.s.last.t)
      console.log('双方回放帧一致', a.tape.length, '帧')
      console.log('真实 WS 断开 8 秒，恢复倒数、飞矛与双方裁决', b.state.s.events.at(-1).k)
      b.ws.terminate()
      await until(() => a.state.s.phase === 'over')
      assert(a.state.s.forfeit)
      console.log('同局二次断线', a.state.s.score, '整场弃权', a.state.s.forfeit)
      const u = await client(),
        v = await client(u.seat.room)
      for (const c of [u, v]) c.send({ type: 'ready', hero: 'lan', version: cfg.version })
      await until(() => u.state.s && v.state.s)
      const t = Date.now()
      u.ws.terminate()
      await until(() => v.state.s?.phase === 'over', 12000)
      assert(Date.now() - t >= 9900)
      assert(v.state.s.forfeit && v.state.s.winner === 1)
      console.log('未重连耗时', Date.now() - t, 'ms · 整场弃权，无额外记分', v.state.s.score)
    })(),
  ])
} finally {
  child.kill()
}
