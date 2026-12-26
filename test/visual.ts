// Local rendering probe. Built separately from the shipping client.
// Use the same renderer, geometry and fixed steps as the game. No save writes.
import { View } from '../src/view'
import { sourceTile } from '../src/stage'
import { idle, tick, create, REPLAY, Frame, snapshot } from '../src/game'
import { arms, halfWidth, Weapon, weapons } from '../src/arsenal'
import { ground, maps, heroes } from '../src/catalog'

const el = (id: string) => document.getElementById(id) as HTMLCanvasElement
const view = new View(el('game'), el('back'), el('fx'))
document.body.dataset.page = 'battle'
document.querySelector('header')!.hidden = true
document.querySelector('header')!.style.display = 'none'
const params = new URLSearchParams(location.search)
const log: {
  name: string
  mode: number
  level: number
  ms: number
  frames: number
  p95: number
  fps: number
}[] = []
let current = 0,
  ready = false,
  frame = 0,
  err = ''
let recorder: MediaRecorder | undefined,
  clip: HTMLCanvasElement | undefined,
  background: HTMLImageElement | undefined
let recorded = '',
  started = 0
async function capture(i: number) {
  if (recorder) throw Error('recording')
  bench = false
  position = 0.001
  choose(i, 2)
  background = new Image()
  background.src = '/art/map' + maps.find((m) => m.id === live.map)!.art + '.jpg'
  await background.decode()
  clip = document.createElement('canvas')
  clip.width = innerWidth
  clip.height = innerHeight
  const chunks: Blob[] = []
  recorded = ''
  recorder = new MediaRecorder(clip.captureStream(30), {
    mimeType: 'video/mp4;codecs=avc1.42001E',
    videoBitsPerSecond: 5000000,
  })
  recorder.ondataavailable = (e) => chunks.push(e.data)
  recorder.onstop = () => {
    const f = new FileReader()
    f.onload = () => (recorded = String(f.result))
    f.readAsDataURL(new Blob(chunks, { type: 'video/mp4' }))
    recorder = undefined
    clip = undefined
  }
  started = 0
}
function recordFrame(now: number) {
  if (!clip || !background?.complete || !ready || !recorder) return
  if (!started) {
    started = now
    recorder.start()
  }
  const c = clip.getContext('2d')!,
    w = clip.width,
    h = clip.height
  c.fillStyle = '#15121a'
  c.fillRect(0, 0, w, h)
  const cover = Math.max(w / background.width, h / background.height)
  const a = background.width * cover,
    b = background.height * cover
  c.save()
  c.filter = 'brightness(71%) blur(5px)'
  c.translate(w / 2, h / 2)
  c.transform(
    ...(new DOMMatrix(getComputedStyle(el('back')).transform)
      .toFloat64Array()
      .filter((_, i) => [0, 1, 4, 5, 12, 13].includes(i)) as unknown as [
      number,
      number,
      number,
      number,
      number,
      number,
    ])
  )
  c.drawImage(background, -a / 2, -h * 0.5 + (h - b) * 0.48, a, b)
  c.restore()
  c.drawImage(el('game'), 0, 0, w, h)
  c.drawImage(el('fx'), 0, 0, w, h)
  position = Math.min(0.999, 0.05 + (now - started) / 5400)
  if (now - started >= 5320 && recorder.state === 'recording') recorder.stop()
}
const modes = ['long', 'close', 'effects', 'replay']
const samples = [0, 1, 2, 3].flatMap((mode) => modes.map((name, i) => ({ name, mode, i })))
function setScene(index: number) {
  const m = maps[Math.floor(index / 3) % 5],
    dist = index % 3
  const shot = index >= 15,
    weapon = shot ? weapons[(index - 15) % 4] : dist === 0 ? 'bow' : dist === 1 ? 'spear' : 'saber'
  const s = create(
    m.id,
    [heroes[2 * maps.indexOf(m)].id, heroes[2 * maps.indexOf(m) + 1].id],
    [
      [weapon, 'knife'],
      ['knife', 'bow'],
    ],
    1,
    true
  )
  const pos = shot ? (weapon === 'saber' ? 0.46 : 3.25) : [halfWidth(m), 4.3, 0.54][dist]
  s.dents = pos < 1 ? 2 : 0
  s.p.forEach((p, i) => {
    p.x = i ? pos : -pos
    p.y = ground(m, p.x)
  })
  s.phase = 'fight'
  return s
}
function record(w: Weapon) {
  for (let angle = -16; angle <= 45; angle += 1) {
    const s = setScene(15 + weapons.indexOf(w))
    s.dents = 2
    s.p[1].hp = 1
    const tape: Frame[] = []
    for (let t = 0; t < 145 && s.phase === 'fight'; t++) {
      tick(s, [{ ...idle(), down: t < arms[w].charge, angle }, idle()])
      tape.push(snapshot(s))
    }
    if (s.last && (s.last.k === 'body' || s.last.k === 'head')) return { s, tape }
  }
  throw Error('no contact: ' + w)
}
let live = setScene(0),
  saved: ReturnType<typeof record> | undefined
let frames: number[] = [],
  then = 0,
  start = 0,
  last = 0,
  acc = 0,
  job = 0
const seconds = Number(params.get('seconds')) || 60
let bench = params.has('bench')
function choose(index: number, mode = 0) {
  current = index
  ready = false
  frame = 0
  view.clean()
  view.qualitySet(mode)
  view.resize()
  saved = index >= 15 ? record(weapons[index - 15]) : undefined
  live = saved?.s || setScene(index)
  if (!saved) live.p[0].charge = arms[live.p[0].weapon].charge
  if (!saved) live.p[1].charge = 12
  if (!saved) live.p[0].angle = 12
  if (!saved) {
    live.phase = 'count'
    live.wait = 144
  }
  frames = []
  then = 0
  start = 0
  last = 0
  acc = 0
}
function selectJob() {
  const q = samples[job]
  choose([0, 2, 1, 16][q.i], q.mode)
  if (!saved) {
    live.phase = 'fight'
    live.dents = 2
    for (const p of live.p) p.charge = 0
  }
}
let position = -1
function render(now: number) {
  try {
    if (!last) last = now
    const dt = now - last
    last = now
    if (ready && bench) {
      if (!start) start = now
      if (then) frames.push(now - then)
      then = now
      view.cost(dt, now)
      if (now - start >= (samples[job].mode ? 5 : seconds) * 1000) {
        frames.sort((a, b) => a - b)
        const { name, mode } = samples[job],
          ms = Math.round(now - start)
        log.push({
          name,
          mode,
          level: view.level,
          ms,
          frames: frames.length,
          fps: +((1000 * frames.length) / ms).toFixed(2),
          p95: +frames[Math.floor(frames.length * 0.95)].toFixed(2),
        })
        if (++job < samples.length) selectJob()
        else {
          bench = false
          choose(0, 2)
        }
      }
    }
    if (saved) {
      const u = position < 0 ? ((now - start) % 5400) / 5400 : position
      live.wait = REPLAY * (1 - u)
    } else if (bench) {
      acc += Math.min(125, dt)
      while (acc >= 1000 / 60) {
        const k = live.t,
          near = current === 2
        const a = {
          ...idle(),
          angle: current === 0 ? 16 : 6,
          down: k % (near ? 44 : 82) < (near ? 8 : 43),
          move: near ? live.p[0].d : 0,
        }
        const b = {
          ...idle(),
          angle: 5,
          down: k % 55 < 21,
          move: near ? live.p[1].d : 0,
          altTap: near && k % 43 === 0,
        }
        tick(live, [a, b])
        acc -= 1000 / 60
        for (const p of live.p) p.hp = 100
        if (live.t > 420) {
          live = setScene(current)
          live.phase = 'fight'
          live.dents = 2
          view.clean()
        }
      }
    }
    view.render(live, saved?.tape ?? [], 0, now)
    if (recorder) recordFrame(now)
    frame++
    if (!ready && frame > 12 && view.scene.isReady()) ready = true
    requestAnimationFrame(render)
  } catch (e) {
    err = String(e)
    console.error(e)
  }
}
Object.assign(window, {
  probe: {
    capture,
    pose(action: string, t: number) {
      bench = false
      position = -1
      choose(2, 3)
      live.p.forEach((p, i) => {
        p.charge = 0
        p.weapon = 'saber'
        p.angle = 0
        p.x = (i ? 1 : -1) * 0.56
        p.y = ground(maps[0], p.x)
      })
      const [p, o] = live.p
      if (action === 'parry') {
        live.phase = 'fight'
        for (let k = 0; k < t; k++)
          tick(live, [
            { ...idle(), down: k < 4 },
            { ...idle(), alt: true },
          ])
      }
      if (action === 'roll') {
        p.roll = t
        p.rollDir = 1
        p.x = 0.56 + (16 - t) * 0.093
        p.y = ground(maps[0], p.x)
      }
      if (action === 'block' || action === 'slash') {
        p.action = 71
        p.age = t
        p.strike = 'slash'
        o.guard = true
        o.guardTime = 20
        o.blockPose = 1
      }
      if (action === 'cleave') {
        p.action = 72
        p.age = t
        p.strike = 'cleave'
        p.windup = 1
      }
      if (action === 'bow') {
        p.weapon = 'bow'
        p.charge = t
      }
    },
    get clip() {
      return recorded
    },
    get data() {
      return {
        log,
        current,
        ready,
        frame,
        err,
        job,
        w: innerWidth,
        h: innerHeight,
        ua: navigator.userAgent,
        active: document.visibilityState,
        hit: live.last?.k,
      }
    },
    show(i: number, t = -1) {
      bench = false
      position = t
      choose(i, 2)
    },
    seek(t: number) {
      position = t
      frame = 0
    },
  },
})
window.addEventListener('resize', () => view.resize())
sourceTile.decode().then(() => {
  if (bench) selectJob()
  else choose(0, 2)
  requestAnimationFrame(render)
})
