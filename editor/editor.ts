import { Camera, Matrix, Vector3 } from '@babylonjs/core'
import { Book, standard, install, verify } from '../src/content'
import {
  joints,
  limits,
  route,
  labels,
  phase,
  sampleMotion,
  defaultFX,
  lensAt,
  type Joint,
  type Clip,
} from '../src/choreography'
import { boneLimit, emptyDelta } from '../src/choreography'
import { boneList, boneName, groupOf, groups as boneGroups, overlay, type Control } from './bones'
import { record, studioFrame, filmSample, example } from './lab'
import { View, partNames } from '../src/view'
import { Weapon, Move, halfWidth, gearOf, family, secondary } from '../src/arsenal'
import { clamp, ground } from '../src/catalog'
import { fighter } from '../src/game'
import { special } from '../src/techniques'
import { rehearse } from '../src/rehearsal'
import { castFiles, restoreSkin, setRoster, validateCast } from '../src/cast'
import { insignia } from '../src/menu'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const text = (id: string, s: string) => (el(id).textContent = s)
const status = (s: string, problem = false) => {
  text('state', s)
  el('state').classList.toggle('bad', problem)
}
const error = (e: unknown) => status(e instanceof Error ? e.message : String(e), true)
const click = (id: string, fn: () => unknown) =>
  (el(id).onclick = () => {
    try {
      Promise.resolve(fn()).catch(error)
    } catch (e) {
      error(e)
    }
  })
async function api(path: string, data?: unknown) {
  const r = await fetch(path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { 'x-duel-editor': '1' },
    body: data === undefined ? undefined : data instanceof File ? data : JSON.stringify(data),
  })
  const v = await r.json()
  if (!r.ok) throw Error(v.error || '读取失败')
  return v
}
const groups = { heroes: '角色', arms: '武器', maps: '场景', levels: '关卡' }
type Group = keyof typeof groups
let doc = structuredClone(standard),
  saved = '',
  group: Group = 'heroes',
  hi = 0,
  ai = 3,
  mi = 0,
  li = 0,
  ci = 0
let tick = 14,
  speed = 1,
  side = 1,
  rolling = false,
  follow = false,
  showRig = true,
  unique = false,
  real = true,
  dirtyScene = true
let attack: Move = 'cleave'
const historyStack: string[] = [],
  redoStack: string[] = []
const serial = () => JSON.stringify(doc)
function remember(old = serial()) {
  if (old !== historyStack.at(-1)) historyStack.push(old)
  if (historyStack.length > 65) historyStack.shift()
  redoStack.length = 0
}
function undo(reverse = false) {
  const a = reverse ? redoStack : historyStack,
    b = reverse ? historyStack : redoStack
  if (!a.length) return
  b.push(serial())
  doc = JSON.parse(a.pop()!)
  refresh()
}
const curr = () => ({ heroes: hi, arms: ai, maps: mi, levels: li })[group]
function pick(i: number) {
  if (group === 'heroes') {
    hi = i
    slot = 0
  }
  if (group === 'arms') ai = i
  if (group === 'maps') {
    mi = i
    ci = 0
  }
  if (group === 'levels') {
    li = i
    const l = doc.levels[li]
    mi = Math.max(
      0,
      doc.maps.findIndex((m) => m.id === l.map)
    )
    hi = Math.max(
      0,
      doc.heroes.findIndex((h) => h.id === l.opponent)
    )
    ai = Math.max(
      0,
      doc.arms.findIndex((a) => a.id === l.kit[0])
    )
  }
  refresh()
}
const view = new View(el('web'), el('back'), el('fx'))
view.studio = true
view.onCastError = (n) => status(n + ' 的模型加载失败，请检查骨架', true)
new ResizeObserver(() => view.resize()).observe(el('stage'))
const canvas = el<HTMLCanvasElement>('handles'),
  ctx = canvas.getContext('2d')!
const search = el<HTMLInputElement>('search')
const esc = (v: unknown) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
function library() {
  const items = el('items')
  items.innerHTML = ''
  doc[group].forEach((item, i) => {
    if (!(item.name + item.id).includes(search.value)) return
    const b = document.createElement('button')
    b.classList.toggle('on', i === curr())
    const art =
      group === 'heroes'
        ? '<img src="/performers/cards/' + (doc.heroes[i].baseId || item.id) + '.jpg">'
        : group === 'maps'
          ? '<img src="/art/map' + doc.maps[i].art + '.jpg">'
          : group === 'arms'
            ? insignia(doc.arms[i].family)
            : '<span class="num">' + (i + 1) + '</span>'
    b.innerHTML = art + '<span>' + esc(item.name) + '<small>' + item.id + '</small></span>'
    b.onclick = () => pick(i)
    items.append(b)
  })
  text('num', doc[group].length + ' 项')
}
search.oninput = library
for (const tab of Object.keys(groups) as Group[]) {
  const b = document.createElement('button')
  b.textContent = groups[tab]
  b.id = 'nav-' + tab
  b.onclick = () => {
    group = tab
    search.value = ''
    pick(curr())
  }
  el('tabs').append(b)
}
let lab = true,
  panel = '骨骼',
  slot = 0,
  lead = 0,
  boneGroup = 0,
  boneId = 'hips',
  film = false,
  inspectorKey = '',
  recording: ReturnType<typeof record> | undefined
const drill = { opponent: 'lorn', rival: 'saber', gap: 1.33, guard: false, kind: '连招' }
function changed(simulate = true) {
  if (simulate) recording = undefined
  view.contactPoint = undefined
  text('dirty', saved === serial() ? '已保存' : '未保存')
  el<HTMLButtonElement>('undo').disabled = !historyStack.length
  el<HTMLButtonElement>('redo').disabled = !redoStack.length
  try {
    verify(doc)
    status(
      '✓ 校验通过　·　' +
        doc.heroes.length +
        ' 位角色　/　' +
        doc.arms.length +
        ' 件武器　/　' +
        doc.maps.length +
        ' 张地图　/　' +
        doc.levels.length +
        ' 关'
    )
  } catch (e) {
    error(e)
  }
}
function refresh() {
  hi = Math.min(hi, doc.heroes.length - 1)
  ai = Math.min(ai, doc.arms.length - 1)
  mi = Math.min(mi, doc.maps.length - 1)
  li = Math.min(li, doc.levels.length - 1)
  ci = Math.max(0, Math.min(ci, doc.maps[mi].covers!.length - 1))
  install({ ...doc })
  dirtyScene = true
  const h = doc.heroes[hi],
    a = doc.arms[ai],
    m = doc.maps[mi]
  setRoster(real)
  for (const role of doc.heroes) {
    const h = role
    restoreSkin(h.id)
    if (real && h.asset) {
      const id = h.asset
      castFiles.set(h.id, { arrayBuffer: () => fetch('/asset/' + id).then((r) => r.arrayBuffer()) })
    } else if (!real) castFiles.delete(h.id)
  }
  if (!doc.heroes.some((v) => v.id === drill.opponent)) drill.opponent = 'lorn'
  if (group === 'maps' || group === 'levels') lab = false
  el('lab').classList.toggle('on', lab)
  el<HTMLButtonElement>('lab').disabled = group === 'maps' || group === 'levels'
  view.sceneKey = ''
  if (a.family !== 'saber') attack = secondary[a.family]
  else if (!['slash', 'cleave'].includes(attack)) attack = 'cleave'
  el<HTMLInputElement>('name').value = doc.name
  text('caption', group === 'maps' ? m.name : h.name + '　/　' + a.name)
  el('back').style.backgroundImage = 'url(/art/map' + m.art + '.jpg)'
  for (const tab in groups) el('nav-' + tab).classList.toggle('on', tab === group)
  text(
    'tip',
    group === 'maps'
      ? '拖动金色掩体、青色地形节点或两侧出生点'
      : '拖动旋转　·　滚轮推近　·　拖动标记校准握点与判定'
  )
  library()
  changed()
  setupLab()
  inspect()
  tracks()
}
const form = el('form')
type Options = Array<[string, string]>
const choices = (items: { id: string; name: string }[]): Options => items.map((x) => [x.id, x.name])
function title(t: string) {
  const h = document.createElement('h3')
  h.textContent = t
  form.append(h)
}
function note(t: string) {
  const p = document.createElement('p')
  p.textContent = t
  form.append(p)
}
function action(t: string, fn: () => void) {
  const b = document.createElement('button')
  b.textContent = t
  b.onclick = fn
  form.append(b)
}
function field(label: string, obj: any, k: string | number, options?: Options, after?: () => void) {
  const line = document.createElement('label'),
    v = obj[k]
  line.textContent = label
  const input = document.createElement(options ? 'select' : 'input') as HTMLInputElement | HTMLSelectElement
  if (options) {
    for (const [value, name] of options) (input as HTMLSelectElement).add(new Option(name, value))
  } else if (input instanceof HTMLInputElement) {
    input.type =
      typeof v === 'boolean'
        ? 'checkbox'
        : typeof v === 'number'
          ? 'number'
          : String(v).startsWith('#')
            ? 'color'
            : 'text'
    input.step = 'any'
    input.checked = !!v
  }
  input.value = String(v)
  input.onchange = () => {
    remember()
    obj[k] =
      typeof v === 'boolean'
        ? (input as HTMLInputElement).checked
        : typeof v === 'number'
          ? Number(input.value)
          : input.value
    changed()
    after?.()
    library()
    recording = undefined
    tracks()
    text('caption', group === 'maps' ? doc.maps[mi].name : doc.heroes[hi].name + '　/　' + doc.arms[ai].name)
    dirtyScene = true
  }
  line.append(input)
  form.append(line)
}
const modes = ['连招', '双人连招', '格挡反击', '交锋', '受击', '受击倒地', '蓄力', '轻击', '近身', '专属']
function tape() {
  if (!recording) {
    verify(doc)
    recording = record(
      doc.arms[ai],
      doc.heroes[hi].id,
      drill.opponent,
      drill.gap,
      drill.guard,
      side,
      drill.kind,
      drill.rival,
      lead
    )
  }
  return recording
}
const selectedHero = () =>
  slot ? (doc.heroes.find((h) => h.id === drill.opponent) ?? doc.heroes[hi]) : doc.heroes[hi]
const selectedGear = () =>
  slot ? (doc.arms.find((a) => a.id === drill.rival) ?? doc.arms[ai]) : doc.arms[ai]
const sampleAt = (t: number) => (film && filmSample(tape(), t)) || studioFrame(tape(), t)
function selectSlot(i: number) {
  slot = i
  if (panel === '属性' || panel === '特效' || panel === '镜头') panel = '骨骼'
  setupLab()
  inspect()
  tracks()
}
click('editA', () => selectSlot(0))
click('editB', () => selectSlot(1))
const shot = el<HTMLSelectElement>('shot')
shot.onchange = () => {
  rolling = false
  if (shot.value === 'side') {
    film = false
    tick = drill.kind === '受击倒地' ? 72 : 14
  } else {
    const mode = shot.value
    if (!filmSample(tape(), tick)) {
      lead = slot
      sequence('受击倒地')
      if (!filmSample(tape(), tick)) {
        shot.value = 'side'
        status('当前站位没有致命命中，请调整间距', true)
        return
      }
    }
    film = true
    shot.value = mode
    view.inspection = mode as typeof view.inspection
    tick = mode === 'grip' ? 98 : mode === 'face' ? 120 : 115
    panel = '骨骼'
    boneGroup = 0
    showRig = false
  }
  view.contactPoint = undefined
  setupLab()
  inspect()
  tracks()
}
function contacts() {
  return tape()[150].events.filter((e) => e.loss || e.k === 'block' || e.k === 'prop')
}
function sourceHit() {
  const hits = contacts().filter((e) => e.gear === selectedGear().id)
  return hits.filter((e) => e.t <= tick).at(-1)
}
function jump(t: number) {
  rolling = false
  tick = clamp(t, 0, 150)
  inspect()
}
click('impact', () => {
  if (film) {
    jump(111.9)
    return
  }
  const list = contacts()
  jump((list.find((e) => e.t > tick) ?? list[0])?.t ?? 0)
})
function sequence(kind: string) {
  film = false
  shot.value = 'side'
  lead = slot
  view.contactPoint = undefined
  drill.kind = kind
  rolling = false
  const equipSword = (i: number) => {
    if (i) drill.rival = 'saber'
    else ai = doc.arms.findIndex((a) => a.id === 'saber')
  }
  if (kind === '格挡反击') equipSword(lead)
  if (kind === '格挡反击' || kind === '受击倒地') equipSword(1 - lead)
  drill.gap =
    kind === '连招' && doc.arms[ai].family === 'saber'
      ? 1.33
      : kind === '交锋'
        ? 1
        : kind === '蓄力'
          ? 1.8
          : 1.08
  drill.guard = false
  recording = undefined
  if (panel !== '骨骼') panel = '动作'
  tick =
    kind === '受击倒地'
      ? 72
      : kind === '受击' || kind === '格挡反击'
        ? (contacts()[0]?.t ?? 20) + 6
        : kind === '蓄力'
          ? 38
          : kind === '专属'
            ? 27
            : kind === '近身'
              ? 23
              : 12
  setupLab()
  inspect()
  tracks()
  library()
}
function setupLab() {
  for (const id of ['tools', 'drills', 'sides', 'shot']) el(id).hidden = !lab
  text('front', lab ? '正侧视角' : '正面')
  el('front').title = lab ? '拖动画面空白处检查前后间距，点击重置角度和缩放' : '回到正面'
  for (const id of ['camera', 'unique']) el(id).hidden = lab
  text('lab', lab ? '切至单人' : '双人编排')
  text('panel', lab ? '双人编排' : '属性检查器')
  if (!lab) {
    film = false
    shot.value = 'side'
    return
  }
  text('editA', '主角 · ' + doc.heroes[hi].name)
  text('editB', '对手 · ' + (doc.heroes.find((h) => h.id === drill.opponent)?.name ?? ''))
  for (const [i, id] of ['editA', 'editB'].entries()) el(id).classList.toggle('on', slot === i)
  text('rig', panel === '骨骼' ? '骨架' : '握点')
  el('rig').classList.toggle('on', showRig)
  const a = doc.arms[ai]
  text('caption', doc.heroes[hi].name + '　/　' + a.name)
  if (!doc.arms.some((v) => v.id === drill.rival)) drill.rival = 'saber'
  if (
    (lead ? doc.arms.find((v) => v.id === drill.rival) : a)?.family !== 'saber' &&
    drill.kind === '格挡反击'
  )
    drill.kind = '连招'
  const select = (id: string, options: Options, value: string, set: (v: string) => void) => {
    const menu = el<HTMLSelectElement>(id)
    menu.replaceChildren(...options.map(([v, n]) => new Option(n, v)))
    menu.value = value
    menu.onchange = () => {
      if (id !== 'routine') {
        film = false
        shot.value = 'side'
      }
      set(menu.value)
      view.contactPoint = undefined
      recording = undefined
      setupLab()
      inspect()
      tracks()
    }
  }
  select(
    'routine',
    modes.map((v) => [v, v]),
    drill.kind,
    sequence
  )
  select('opponent', choices(doc.heroes), drill.opponent, (v) => (drill.opponent = v))
  select('rival', choices(doc.arms), drill.rival, (v) => (drill.rival = v))
  select('mygear', choices(doc.arms), a.id, (v) => {
    ai = doc.arms.findIndex((a) => a.id === v)
    if (drill.kind === '连招') drill.gap = doc.arms[ai].family === 'saber' ? 1.33 : 0.95
    refresh()
  })
  const gap = el<HTMLInputElement>('gap')
  gap.value = String(drill.gap)
  gap.onchange = () => {
    drill.gap = clamp(gap.valueAsNumber || 1.33, 0.88, 6)
    gap.value = String(drill.gap)
    recording = undefined
    inspect()
    tracks()
  }
  el('tools').replaceChildren(
    ...['骨骼', '动作', '招式', '特效', '镜头', '属性'].map((n) => {
      const b = document.createElement('button')
      b.textContent = n
      b.classList.toggle('on', panel === n)
      b.onclick = () => {
        panel = n
        if (n === '属性') {
          slot = 0
        }
        if (n === '骨骼' && !film) showRig = true
        if (n === '镜头' || n === '特效') {
          film = false
          shot.value = 'side'
        }
        if (n === '特效' || n === '镜头') {
          const first = contacts().find((e) => e.gear === selectedGear().id)
          if (first) {
            rolling = false
            tick = first.t + (n === '镜头' ? 7 : 4)
          }
        }
        setupLab()
        inspect()
        form.scrollTop = 0
      }
      return b
    })
  )
}
function poseAt(time: number) {
  const { frame, fall } = sampleAt(time),
    p = frame.p[slot]
  const mark = phase(p, doc.moves[p.strike].end, !p.hp ? fall : 0)
  if (!mark || mark[1] <= 0 || mark[1] >= 100) return
  const [clip, at] = mark
  return { clip, at: clamp(Math.round(at), 1, 99), id: p.action }
}
const activeSkill = () => special(selectedHero().id, selectedGear().family)
type Marker = NonNullable<ReturnType<typeof poseAt>>
function keyFor(m: Marker, create = false) {
  const s = activeSkill(),
    list = s.motion?.[m.clip] ?? []
  const old = list.find((k) => k.at === m.at)
  if (old || !create) return old
  if (list.length >= 32) {
    status('每条动作最多 32 帧，请先删除一帧', true)
    return
  }
  const k = { ...sampleMotion(list, m.at), at: m.at }
  list.push(k)
  list.sort((a, b) => a.at - b.at)
  ;(s.motion ??= {})[m.clip] = list
  return k
}
function positionOf(m: Marker, at: number, from: number) {
  let lo = from,
    hi = from
  const same = (a: ReturnType<typeof poseAt>) => a?.clip === m.clip && a.id === m.id
  while (lo > 0 && same(poseAt(lo - 1))) lo--
  while (hi < 150 && same(poseAt(hi + 1))) hi++
  lo = Math.max(0, lo - 1)
  hi = Math.min(150, hi + 1)
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2,
      a = poseAt(mid)
    if (same(a) ? a!.at < at : mid < from) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
const clipName = (clip: Clip) =>
  clip === 'rest'
    ? '待机'
    : clip === 'ready'
      ? '架刀'
      : clip === 'load'
        ? '蓄力'
        : clip === 'guard'
          ? '卸力'
          : clip === 'hurt'
            ? '受击'
            : clip === 'fall'
              ? '倒地'
              : clip === 'skill'
                ? activeSkill().name
                : clip === 'riposte'
                  ? '卸力反击'
                  : clip in doc.moves
                    ? doc.moves[clip as Move].name
                    : labels[selectedGear().family][Number(clip.slice(4))]
function labLanes(
  lane: (n: string, row: string) => string,
  bar: (t: number, end: number, c: string, n: string) => string
) {
  const frames = tape(),
    tracks = ['', '']
  if (film && frames[150].last) {
    const cue = 150 * 0.746
    const row =
      bar(0, 32, '#365975', '建立') +
      bar(32, 88.5, '#357269', '跟随') +
      bar(88.5, cue, '#9b6744', '接触') +
      bar(cue, 150, '#804959', '倒地')
    const keys = new Set<string>()
    let diamonds = ''
    if (activeSkill().motion)
      for (let j = 0; j < 150; j++) {
        const m = poseAt(j)
        if (!m || keys.has(m.clip)) continue
        keys.add(m.clip)
        for (const k of activeSkill().motion?.[m.clip] ?? []) {
          const t = positionOf(m, k.at, j)
          diamonds += '<i data-seek="' + t + '" style="left:calc(' + t / 1.5 + '% - 5px)"></i>'
        }
      }
    return (
      lane('电影', row) +
      lane('主角', bar(0, 150, '#326861', lead ? '终结攻击' : '受击倒地')) +
      lane('对手', bar(0, 150, '#425778', lead ? '受击倒地' : '终结攻击')) +
      lane('关键帧', diamonds)
    )
  }
  const diamond = (t: number) =>
    t > 150 ? '' : '<i data-seek="' + t + '" style="left:calc(' + t / 1.5 + '% - 5px)"></i>'
  let keys = '',
    lens = ''
  const placements = new Set<string>()
  for (let i = 0; i < 2; i++) {
    let start = 0,
      tag = '',
      name = '',
      color = ''
    for (let j = 0; j <= 151; j++) {
      const p = frames[j]?.phase === 'replay' ? studioFrame(frames, j).frame.p[i] : frames[j]?.p[i],
        r = p && doc.moves[p.strike]
      const state = !p
        ? ''
        : !p.hp
          ? '倒地'
          : p.hit
            ? '受击'
            : p.braceTicks
              ? '卸力'
              : p.guard
                ? '格挡'
                : p.action && p.age < r.end
                  ? p.age < r.wind
                    ? '起手'
                    : p.age < r.wind + r.active
                      ? '出招'
                      : '收势'
                  : p.charge
                    ? '蓄力'
                    : p.wind
                      ? '释放'
                      : ''
      const next = state + (p?.action || 0)
      if (next !== tag) {
        if (name)
          tracks[i] += bar(start, Math.min(150, j), color, esc(name)).replace(
            '<span ',
            '<span data-seek="' + Math.floor((start + j) / 2) + '" '
          )
        start = j
        tag = next
        name = state
        color =
          state === '出招'
            ? '#a36640'
            : state === '受击' || state === '倒地'
              ? '#864953'
              : state === '卸力' || state === '格挡'
                ? '#565788'
                : i
                  ? '#425778'
                  : '#326861'
        if (state === '出招' && p.variant) name = labels[p.weapon][p.variant]
        if (state === '收势' && r.end - r.wind - r.active < 9) name = ''
      }
      if (i === slot && j < 150 && activeSkill().motion) {
        const m = poseAt(j)
        if (!m || placements.has(m.clip + m.id)) continue
        placements.add(m.clip + m.id)
        for (const k of activeSkill().motion?.[m.clip] ?? []) keys += diamond(positionOf(m, k.at, j))
      }
    }
  }
  for (const e of contacts()) {
    keys += bar(e.t, Math.min(150, e.t + 7), '#95532c', e.k === 'block' ? '挡' : '−' + e.loss).replace(
      '<span ',
      '<span data-seek="' + e.t + '" '
    )
    if (e.gear === selectedGear().id) for (const k of doc.arms[ai].lens ?? []) lens += diamond(k.at + e.t)
  }
  return (
    lane('主角', tracks[0]) +
    lane('对手', tracks[1]) +
    lane('接触', keys) +
    lane('镜头', lens || bar(0, 30, 'transparent', '点击时间轴定位'))
  )
}
function slider(
  name: string,
  value: number,
  min: number,
  max: number,
  update: (v: number) => void,
  step = 0.01,
  resim = false
) {
  const row = document.createElement('label'),
    input = document.createElement('input'),
    out = document.createElement('output')
  row.className = 'slider'
  row.textContent = name
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.value = String(value)
  input.setAttribute('aria-label', name)
  out.value = String(+value.toFixed(3))
  let editing = false
  input.oninput = () => {
    if (!editing) {
      remember()
      editing = true
    }
    rolling = false
    out.value = input.value
    update(input.valueAsNumber)
    changed(resim)
  }
  input.onchange = () => {
    editing = false
    tracks()
    if (resim || panel === '镜头' || panel === '骨骼') inspect()
  }
  row.append(input, out)
  form.append(row)
}
function commit(fn: () => void, sim = false) {
  remember()
  rolling = false
  fn()
  changed(sim)
  inspect()
  tracks()
}
function keyButtons<T extends { at: number }>(
  list: T[],
  value: number,
  seekTo: (k: T) => number,
  suffix: string
) {
  for (const k of list) {
    const b = document.createElement('button')
    b.textContent = '◆ ' + k.at + suffix
    b.className = 'key' + (value === k.at ? ' on' : '')
    b.onclick = () => jump(seekTo(k))
    form.append(b)
  }
}
function jointDelta(m: Marker, name: string) {
  const k = keyFor(m, true)
  if (!k) return
  return ((k.bones ??= {})[name] ??= emptyDelta())
}
function bonePanel(m: Marker, values: ReturnType<typeof sampleMotion>) {
  const nodes = boneList(view, slot)
  if (!real) {
    note('逐骨骼编辑使用写实造型。经典造型仍可使用动作面板。')
    action('切换至写实造型', () => el('style').click())
    return
  }
  if (!nodes.length) {
    note('正在读取模型骨架…')
    return
  }
  const row = document.createElement('nav')
  const list = nodes.filter((n) => groupOf(n.id) === boneGroup)
  if (!list.some((v) => v.id === boneId)) boneId = list[0]?.id ?? 'hips'
  boneGroups.forEach((g, i) => {
    const b = document.createElement('button')
    b.textContent = g
    b.classList.toggle('on', i === boneGroup)
    b.disabled = !nodes.some((n) => groupOf(n.id) === i)
    b.onclick = () => {
      boneGroup = i
      showRig = true
      view.zoomScale = 1
      if (film && i) {
        film = false
        shot.value = 'side'
        tick = drill.kind === '受击倒地' ? 65 : 14
      }
      setupLab()
      inspect()
      tracks()
    }
    row.append(b)
  })
  form.append(row)
  const label = document.createElement('label')
  label.textContent = '骨骼 · ' + nodes.length
  const menu = document.createElement('select')
  menu.setAttribute('aria-label', '当前骨骼')
  for (const { id, bone } of list) {
    const option = new Option((values.bones?.[id] ? '◆ ' : '') + boneName(id), id)
    option.title = bone.name
    menu.add(option)
  }
  menu.value = boneId
  menu.onchange = () => {
    boneId = menu.value
    showRig = true
    el('rig').classList.add('on')
    inspect()
  }
  label.append(menu)
  form.append(label)
  const delta = values.bones?.[boneId] ?? emptyDelta()
  const axis = ['前后', '上下', '深度', '旋转 X', '旋转 Y', '旋转 Z']
  axis.forEach((name, i) => {
    const max = boneLimit(boneId, i),
      scale = i < 3 ? 1000 : 180 / Math.PI
    slider(
      name + (i < 3 ? ' mm' : ' °'),
      delta[i] * scale,
      -max * scale,
      max * scale,
      (v) => {
        const d = jointDelta(m, boneId)
        if (d) d[i] = clamp(v / scale, -max, max)
      },
      i < 3 ? 0.1 : 0.5
    )
  })
  action('还原此骨骼', () =>
    commit(() => {
      const key = keyFor(m)
      if (key?.bones) delete key.bones[boneId]
    })
  )
  note('拖关节点自动落帧，拖空白处转视角。选择手指或面部会切到局部特写。可切换双方，设定各自的骨骼和连招。')
  if (
    doc.heroes[hi].id === drill.opponent &&
    selectedGear().family === doc.arms[ai].family &&
    doc.arms.find((a) => a.id === drill.rival)?.family === doc.arms[ai].family
  )
    note('同角色使用同类武器时共享招式资产。复制新增角色可独立制作。')
}

function contextId() {
  if (rolling) return 'playing'
  if (panel === '骨骼') return panel + slot + tick + ':' + (view.actors[slot]?.sockets.skin.length ?? 0)
  if (panel === '动作' || panel === '镜头') return panel + tick
  return panel
}
function buildPanel() {
  inspectorKey = contextId()
  const a = selectedGear(),
    s = activeSkill(),
    family = a.family
  if (panel === '动作' || panel === '骨骼') {
    const m = poseAt(tick)
    title(selectedHero().name + '　/　' + a.name)
    if (rolling) {
      note('暂停可编辑当前姿势。薄荷色菱形表示已保存的关键帧。')
      return
    }
    if (!m) {
      note('在时间轴选择主角的出招、卸力、受击或倒地片段。')
      action('定位可编辑姿势', () => {
        const n = tape().findIndex((_, i) => !!poseAt(i))
        if (n < 0) sequence('连招')
        else jump(n + 3)
      })
      return
    }
    const list = s.motion?.[m.clip] ?? [],
      key = keyFor(m),
      values = key ?? sampleMotion(list, m.at)
    title(clipName(m.clip) + '　·　' + m.at + ' %')
    action(key ? '删除姿势帧' : '＋ 姿势帧', () =>
      commit(() => {
        if (key) list.splice(list.indexOf(key), 1)
        else keyFor(m, true)
      }, true)
    )
    keyButtons(list, m.at, (k) => positionOf(m, k.at, tick), '%')
    if (panel === '骨骼') {
      bonePanel(m, values)
      return
    }
    note('拖手或滑杆自动落帧，拖背景转动视角。修改作用于该角色使用此类武器的同名动作。')
    for (const k of Object.keys(joints) as Joint[]) {
      if (k === 'edge' && (family === 'bow' || m.clip === 'fall')) continue
      slider(
        joints[k],
        values[k],
        -limits[k],
        limits[k],
        (v) => {
          const frame = keyFor(m, true)
          if (frame) frame[k] = v
        },
        0.005,
        true
      )
    }
    if (list.length) action('还原此动作', () => commit(() => delete s.motion![m.clip], true))
  } else if (panel === '招式') {
    title(selectedHero().name + '　/　近战连招')
    const routeIds = route(selectedHero().id, family, a.link)
    note('起手为' + labels[family][0] + '。在收势时再按攻击，依次接续下列三式。')
    const names: Options = labels[family].slice(1).map((n, i) => [String(i + 1), n])
    for (let i = 0; i < 3; i++) {
      const curr = { index: routeIds[i] }
      field('第 ' + (i + 2) + ' 式', curr, 'index', names, () => {
        ;(s.combo ??= [...routeIds])[i] = curr.index
      })
    }
    action('预演连招', () => {
      sequence('连招')
      panel = '招式'
      setupLab()
      tick = 0
      rolling = true
      inspect()
    })
    action('还原顺序', () => commit(() => delete s.combo, true))
    slider('衔接窗口', a.chain, 0, 42, (v) => (a.chain = v), 1, true)
    title('专属技　/　' + s.name)
    field('动作', s, 'variant', names)
    slider('时长倍率', s.tempo, 0.65, 1.6, (v) => (s.tempo = v), 0.01, true)
    slider('步幅', s.step, -0.5, 0.5, (v) => (s.step = v), 0.01, true)
    slider('弧线', s.arc, -0.6, 0.6, (v) => (s.arc = v), 0.01, true)
    action('预演专属', () => {
      sequence('专属')
      panel = '招式'
      setupLab()
      tick = 0
      rolling = true
      inspect()
    })
    const r = doc.moves[family === 'saber' && drill.kind === '蓄力' ? 'cleave' : secondary[family]]
    title('通用动作　/　' + r.name)
    for (const [name, k] of [
      ['起手步数', 'wind'],
      ['有效步数', 'active'],
      ['总步数', 'end'],
    ] as const)
      field(name, r, k)
    note('通用动作影响使用此招的所有角色。收势至少保留 3 步。')
  } else if (panel === '特效') {
    title(a.name + '　/　碰撞反馈')
    const fx = () => (a.impact ??= { ...defaultFX })
    const val = a.impact ?? defaultFX
    const row = document.createElement('label'),
      color = document.createElement('input')
    row.textContent = '火花颜色'
    color.type = 'color'
    color.value = val.color
    let editing = false
    color.oninput = () => {
      if (!editing) remember()
      editing = true
      fx().color = color.value
      changed(false)
    }
    color.onchange = () => (editing = false)
    row.append(color)
    form.append(row)
    slider('火花数量', val.sparks, 0, 2, (v) => (fx().sparks = v))
    slider('持续倍率', val.duration, 0.3, 2, (v) => (fx().duration = v))
    slider('震屏幅度', val.shake, 0, 1.6, (v) => (fx().shake = v))
    slider('闪光强度', a.flash, 0, 2, (v) => (a.flash = v))
    action('恢复默认', () =>
      commit(() => {
        delete a.impact
        a.flash = 1
      })
    )
    note('设置跟随武器。切换到连招并点击接触点，逐帧观察碰撞。')
  } else if (panel === '镜头') {
    title(a.name + '　/　接触运镜')
    const hit = sourceHit()
    if (rolling) {
      note('暂停后可调整当前镜位。')
      return
    }
    const at = hit ? Math.round(tick - hit.t) : 0
    if (!hit || at <= 0 || at >= 48) {
      note('请定位到这件武器命中或被格挡后的第 1 至 47 步。')
      action('定位命中后', () => {
        const e = contacts().find((e) => e.gear === a.id)
        if (e) jump(e.t + 7)
        else {
          sequence('连招')
          panel = '镜头'
          setupLab()
          jump((contacts()[0]?.t ?? 8) + 5)
        }
      })
      return
    }
    const list = a.lens ?? [],
      key = list.find((k) => k.at === at)
    const val = key ?? { at, ...(lensAt(list, at) ?? { zoom: 1, pan: 0, lift: 0 }) }
    const add = () => {
      if (!list.includes(val)) {
        if (list.length >= 24) {
          status('镜头最多 24 帧', true)
          return
        }
        list.push(val)
        a.lens = list.sort((a, b) => a.at - b.at)
      }
      return val
    }
    title('接触后　+ ' + at + ' 步')
    action(key ? '删除镜位' : '＋ 镜头帧', () =>
      commit(() => (key ? list.splice(list.indexOf(key), 1) : add()))
    )
    keyButtons(list, at, (k) => k.at + hit.t, ' 步')
    note('接触时从默认视角开始，第 48 步回到默认构图。镜头会保留双方在画面内。')
    for (const [label, k, lo, hi] of [
      ['推近', 'zoom', 0.8, 1.65],
      ['左右', 'pan', -1, 1],
      ['上下', 'lift', -0.6, 0.6],
    ] as const)
      slider(label, val[k], lo, hi, (v) => {
        const pos = add()
        if (pos) pos[k] = v
      })
    action('推近再回拉', () =>
      commit(() => {
        a.lens = [
          { at: 7, zoom: 1.29, pan: 0.09, lift: 0.08 },
          { at: 23, zoom: 1.13, pan: 0, lift: 0.03 },
        ]
      })
    )
    action('清空运镜', () => commit(() => delete a.lens))
  }
}

function inspect() {
  const scroll = form.scrollTop
  form.replaceChildren()
  const a = doc.arms[ai],
    h = doc.heroes[hi],
    m = doc.maps[mi],
    l = doc.levels[li],
    item = doc[group][curr()]
  if (lab && panel !== '属性') {
    buildPanel()
    form.scrollTop = scroll
    return
  }
  if (lab) {
    title('双人编排　/　暮光田径场')
    field('对方格挡', drill, 'guard')
    note('大刀可格挡。受击、反击与交锋片段按双方指令演示。')
  }
  field('名称', item, 'name')
  note(item.id)
  if (group === 'maps') {
    field('说明', m, 'note')
    field('左出生点', m.spawns!, 0)
    field('右出生点', m.spawns!, 1)
    title('可破坏掩体')
    const items = m.covers!
    if (items.length) {
      const obj = items[ci]
      field(
        '当前物件',
        { ci },
        'ci',
        items.map((c, i) => [String(i), c.id]),
        function (this: void) {}
      )
      const sel = form.lastElementChild!.querySelector('select')!
      sel.onchange = () => {
        ci = Number(sel.value)
        inspect()
      }
      field('水平位置', obj, 'x')
      field('宽度', obj, 'width')
      field('高度', obj, 'height')
      action('移除掩体', () => {
        remember()
        items.splice(ci, 1)
        ci = 0
        refresh()
      })
    }
    action('＋ 掩体', () => {
      if (items.length >= 8) return
      remember()
      const x = [0, 2.5, -2.5, 4, -4, 6.9, -6.9].find((v) => items.every((c) => Math.abs(c.x - v) > 2.3)) ?? 0
      items.push({ id: 'prop-' + Date.now().toString(36), width: 0.56, height: 0.73, x })
      ci = items.length - 1
      refresh()
    })
    title('地形节点　/　高度')
    m.terrain.forEach((p, i) => field('X ' + p[0].toFixed(2), p, 1))
    action('插入节点', () => {
      remember()
      const x = m.terrain.map((p, i) =>
          i ? Math.min(halfWidth(m), p[0]) - Math.max(-halfWidth(m), m.terrain[i - 1][0]) : 0
        ),
        i = x.indexOf(Math.max(...x))
      const a = Math.max(-halfWidth(m), m.terrain[i - 1][0]) + x[i] / 2
      m.terrain.splice(i, 0, [a, ground(m, a)])
      refresh()
    })
  } else if (group === 'levels') {
    field('章节', l, 'title')
    field('关卡提示', l, 'hint')
    field('前置', l, 'requires', [['', '无'], ...choices(doc.levels.slice(0, li))])
    field('首领战', l, 'boss')
    field('难度 1–40', l, 'difficulty')
    field('战场', l, 'map', choices(doc.maps), () => pick(li))
    field('对手', l, 'opponent', choices(doc.heroes), () => pick(li))
    field('开场装备', l.kit, 0, choices(doc.arms), () => pick(li))
    field('备用装备', l.kit, 1, choices(doc.arms))
    note('试玩直接进入本关整备。电脑和玩家使用相同的出招、命中及卸力规则。')
  } else {
    if (group === 'heroes') {
      field('身份', h, 'job')
      field('头发 · 经典', h, 'hair', undefined, () => (view.sceneKey = ''))
      field('服装 · 经典', h, 'cloth', undefined, () => (view.sceneKey = ''))
      field('饰边 · 经典', h, 'trim', undefined, () => (view.sceneKey = ''))
      const file = document.createElement('input')
      file.type = 'file'
      file.accept = '.glb'
      file.onchange = async () => {
        try {
          const f = file.files?.[0]
          if (!f) return
          status('正在检查 GLB 骨架与关节…')
          await validateCast(view.scene, f)
          const result = await api('/edit/import', f)
          remember()
          h.asset = result.id
          real = true
          refresh()
          status('已绑定 ' + f.name + '，请逐帧检查双手与足底')
        } catch (e) {
          error(e)
        }
      }
      action('导入本机 GLB', () => file.click())
      if (h.asset)
        action('恢复内置模型', () => {
          remember()
          delete h.asset
          refresh()
        })
      note(
        h.asset
          ? '已关联模型 ' + h.asset.slice(0, 10)
          : '复用现有骨架，自动匹配标准关节。导入模型需为站姿、Y 轴向上。'
      )
      const sel = { ai }
      field(
        '试用武器',
        sel,
        'ai',
        doc.arms.map((g, i) => [String(i), g.name]),
        () => {
          ai = sel.ai
          refresh()
        }
      )
    } else {
      const sel = { hi }
      field(
        '试用角色',
        sel,
        'hi',
        doc.heroes.map((g, i) => [String(i), g.name]),
        () => {
          hi = sel.hi
          refresh()
        }
      )
      title('握持与碰撞')
      field('主手位置', a, 'grip')
      field('副手位置', a, 'support')
      field('握持弧度', a, 'angle')
      field('判定长度倍率', a, 'reach')
      field('伤害倍率', a, 'power')
      if (a.family === 'saber') field('重斩躯干伤害', a, 'body')
      field('连招时限 · 步', a, 'chain')
      if (a.family === 'saber')
        field('横斩后接', a, 'link', [
          ['1', '回斩'],
          ['3', '上撩'],
          ['4', '反手斩'],
          ['5', '低扫'],
        ])
      title('共享招式　/　60 步每秒')
      if (a.family === 'saber') {
        const sel = { attack }
        field(
          '招式',
          sel,
          'attack',
          [
            ['slash', '横斩'],
            ['cleave', '重斩'],
          ],
          () => {
            attack = sel.attack
            inspect()
            tracks()
          }
        )
      }
      const move = doc.moves[attack]
      field('起手', move, 'wind')
      field('有效时间', move, 'active')
      field('总时长', move, 'end')
      field('可破防', doc.breakers, attack)
      field('击退', move, 'push')
      for (const [i, k] of ['头部', '躯干', '四肢'].entries())
        if (attack !== 'cleave' || i !== 1) field(k + '伤害', move.damage, i)
      note('共享招式影响该武器类型的所有角色。握点、范围与倍率仅影响当前装备。')
    }
    title('角色专属　/　' + h.name)
    const skill = special(h.id, a.family)
    field('招名', skill, 'name')
    field('步幅', skill, 'step')
    field('角度', skill, 'arc')
    field('动作模板', skill, 'variant', [
      ['1', '回切'],
      ['2', '斜劈'],
      ['3', '上撩'],
      ['4', '反手'],
      ['5', '低扫'],
    ])
    field('时长倍率', skill, 'tempo')
    field('攻击倍率', skill, 'power')
    field('冷却步数', skill, 'lock')
    title('试招镜头与效果')
    field('特写帧', a, 'focus')
    field('取景高度', a, 'zoom')
    field('环绕弧度', a, 'orbit')
    field('慢放倍率', a, 'slow')
    field('接触特效', a, 'flash')
    title('镜头关键帧　/　' + (a.keys?.length || 0))
    note('将时间指针拉到所需帧，旋转并缩放视图后记录。跟拍会在青色标记之间平滑过渡。')
    action('记录当前机位', () => {
      const at = clamp(Math.round(tick), 1, 149)
      if ((a.keys?.length || 0) >= 24 && !a.keys?.some((k) => k.at === at)) throw Error('最多 24 个机位')
      remember()
      const key = {
        at,
        scale: clamp(view.zoomScale, 0.55, 1.65),
        yaw: clamp(view.rotation * side, -1.4, 1.4),
      }
      a.keys = [...(a.keys || []).filter((k) => k.at !== at), key].sort((x, y) => x.at - y.at)
      view.zoomScale = 1
      view.rotation = 0
      follow = true
      rolling = false
      tick = at
      el('camera').classList.add('on')
      inspect()
      tracks()
      changed()
    })
    for (const [j, key] of (a.keys || []).entries()) {
      action('跳到 ' + key.at + ' 帧', () => {
        tick = key.at
        rolling = false
      })
      action('移除', () => {
        remember()
        a.keys!.splice(j, 1)
        inspect()
        tracks()
        changed()
      })
      field('画幅倍率', key, 'scale')
      field('附加弧度', key, 'yaw')
    }
  }
  form.scrollTop = scroll
}
function tracks() {
  const a = doc.arms[ai],
    r = doc.moves[attack]
  const lane = (name: string, row: string) => '<div class="track"><b>' + name + '</b>' + row + '</div>'
  const bar = (t: number, end: number, c: string, n: string) =>
    '<span style="left:' + t / 1.5 + '%;width:' + (end - t) / 1.5 + '%;background:' + c + '">' + n + '</span>'
  const pin = (t: number, key: string) =>
    '<i data-pin="' + key + '" style="left:calc(' + t / 1.5 + '% - 5px)"></i>'
  if (lab) {
    try {
      el('tracks').innerHTML = labLanes(lane, bar) + '<div id="cursor"></div>'
    } catch (e) {
      error(e)
    }
    return
  }
  const begin = 18
  el('tracks').innerHTML =
    lane(
      '近战',
      bar(begin, begin + r.wind, '#516582', '起手') +
        bar(begin + r.wind, begin + r.wind + r.active, '#a36349', '命中') +
        bar(begin + r.wind + r.active, begin + r.end, '#44645e', '收招') +
        pin(begin + r.wind, 'wind') +
        pin(begin + r.wind + r.active, 'active') +
        pin(begin + r.end, 'end')
    ) +
    lane(
      '专属',
      bar(
        18,
        18 + r.end * special(doc.heroes[hi].id, a.family).tempo,
        '#515384',
        esc(special(doc.heroes[hi].id, a.family).name)
      )
    ) +
    lane(
      '镜头',
      bar(a.focus - 10, a.focus + 10, '#835733', '特写') +
        pin(a.focus, 'focus') +
        (a.keys || []).map((v, i) => pin(v.at, 'cam' + i)).join('')
    ) +
    lane(
      '刻度',
      Array.from({ length: 10 }, (_, i) => bar(i * 15, i * 15 + 11, 'transparent', String(i * 15))).join('')
    ) +
    '<div id="cursor"></div>'
}
const tr = el('tracks')
let pin = '',
  dragging = false
function seek(e: PointerEvent) {
  const box = tr.getBoundingClientRect()
  tick = Math.round(clamp((e.clientX - box.left) / box.width) * 150)
  if (lab && e.type === 'pointerdown' && (e.target as HTMLElement).dataset.seek)
    tick = Number((e.target as HTMLElement).dataset.seek)
  if (!pin) return
  const r = doc.moves[attack]
  if (pin.startsWith('cam')) {
    const keys = doc.arms[ai].keys!,
      i = Number(pin.slice(3))
    tick = keys[i].at = clamp(tick, (keys[i - 1]?.at || 0) + 1, (keys[i + 1]?.at || 150) - 1)
  }
  if (pin === 'focus') doc.arms[ai].focus = clamp(tick, 12, 105)
  if (pin === 'wind') r.wind = clamp(tick - 18, 3, r.end - r.active - 3)
  if (pin === 'active') r.active = clamp(tick - 18 - r.wind, 3, r.end - r.wind - 3)
  if (pin === 'end') r.end = clamp(tick - 18, r.wind + r.active + 3, 130)
  tracks()
}
tr.onpointerdown = (e) => {
  tr.setPointerCapture(e.pointerId)
  dragging = true
  pin = (e.target as HTMLElement).dataset.pin || ''
  if (pin) remember()
  rolling = false
  seek(e)
}
tr.onpointermove = (e) => {
  if (dragging) seek(e)
}
tr.onpointerup = tr.onpointercancel = () => {
  dragging = false
  if (pin) {
    inspect()
    changed()
  }
  pin = ''
}
click('undo', () => undo())
click('redo', () => undo(true))
click('prev', () => {
  rolling = false
  tick = Math.max(0, (Math.ceil(tick / speed) - 1) * speed)
})
click('next', () => {
  rolling = false
  tick = Math.min(150, (Math.floor(tick / speed) + 1) * speed)
})
click('loop', () => {
  rolling = !rolling
})
click('flip', () => {
  side *= -1
  recording = undefined
})
click('front', () => {
  el('camera').classList.remove('on')
  view.rotation = 0
  view.zoomScale = 1
  view.studioYaw = 0
  if (lab) return
  follow = false
  tick = 0
  rolling = false
})
click('style', () => {
  real = !real
  text('style', real ? '写实造型' : '经典造型')
  refresh()
})
click('unique', () => {
  unique = !unique
  tick = 0
  rolling = true
  el('unique').classList.toggle('on', unique)
})
click('camera', () => {
  follow = !follow
  el('camera').classList.toggle('on', follow)
})
click('rig', () => {
  showRig = !showRig
  el('rig').classList.toggle('on', showRig)
})
click('screen', () => {
  el('stage').classList.toggle('phone')
  view.resize()
})
el<HTMLSelectElement>('speed').onchange = (e) => (speed = Number((e.target as HTMLSelectElement).value))
el<HTMLInputElement>('name').onchange = (e) => {
  remember()
  doc.name = (e.target as HTMLInputElement).value
  changed()
}
click('copy', () => {
  remember()
  const i = curr(),
    old = doc[group][i],
    id = group[0] + Date.now().toString(36)
  const item = structuredClone(old)
  item.id = id
  item.name = old.name + ' · 新'
  if (group === 'heroes') {
    Object.assign(item, { baseId: doc.heroes[i].baseId || old.id })
    for (const key in doc.skills)
      if (key.startsWith(old.id + '/'))
        doc.skills[id + key.slice(old.id.length)] = structuredClone(doc.skills[key])
  }
  if (group === 'levels') Object.assign(item, { requires: doc.levels.at(-1)!.id })
  doc[group].push(item as never)
  search.value = ''
  pick(doc[group].length - 1)
})
click('remove', () => {
  const i = curr(),
    row = doc[group][i]
  if (standard[group].some((v) => v.id === row.id)) throw Error('保留内置编号以兼容历史记录，请修改副本')
  const l = doc.levels.find((l) => [l.map, l.opponent, l.requires, ...l.kit].includes(row.id))
  if (l) throw Error(l.name + ' 正在引用 ' + row.id + '，请先更换引用')
  remember()
  doc[group].splice(i, 1)
  if (group === 'heroes')
    for (const key of Object.keys(doc.skills)) if (key.startsWith(row.id + '/')) delete doc.skills[key]
  pick(0)
})
click('reset', () => {
  const i = curr(),
    row = doc[group][i],
    base = standard[group].find((x) => x.id === row.id)
  if (!base) throw Error('新增资源可通过撤销恢复')
  remember()
  doc[group][i] = structuredClone(base)
  for (const key of Object.keys(doc.skills))
    if (key.startsWith(row.id + '/')) doc.skills[key] = structuredClone(standard.skills[key])
  refresh()
})
click('example', () => {
  const b = example(doc)
  remember()
  doc = b
  group = 'arms'
  search.value = ''
  hi = doc.heroes.length - 1
  ai = doc.arms.length - 1
  panel = '属性'
  slot = lead = 0
  film = false
  shot.value = 'side'
  Object.assign(drill, { rival: 'saber', opponent: 'lorn', gap: 1.8, guard: false, kind: '蓄力' })
  lab = true
  tick = 48
  side = 1
  rolling = false
  refresh()
})
click('lab', () => {
  lab = !lab
  rolling = false
  tick = lab ? 14 : 32
  view.zoomScale = 1
  refresh()
})
click('save', async () => {
  const draft = structuredClone(verify(doc))
  await api('/edit/draft', draft)
  saved = JSON.stringify(draft)
  changed()
  status('草稿已保存至本机')
})
click('build', async () => {
  verify(doc)
  if (
    doc.heroes.some((h) => h.asset) &&
    !confirm('生成版本后，局域网玩家可加载引用的模型。请确认你有权分发这些模型。')
  )
    return
  const { id } = await api('/edit/build', doc)
  status('已生成版本 ' + id.slice(0, 8) + '，可在版本库启用或在好友房选用')
})
const modal = el<HTMLDialogElement>('modal')
click('close', () => modal.close())
click('versions', async () => {
  const { list, active } = await api('/books')
  el('list').replaceChildren()
  for (const v of list.reverse()) {
    const line = document.createElement('div')
    line.innerHTML =
      '<b>' +
      esc(v.name) +
      '　<small>' +
      v.id.slice(0, 8) +
      '</small></b><button>载入</button><button>' +
      (active === v.id ? '当前版本' : v.id === 'standard' ? '回退正式版' : '启用') +
      '</button>'
    const [load, activate] = line.querySelectorAll('button')
    load.onclick = async () => {
      try {
        const data = verify(await api('/books/' + v.id))
        remember()
        doc = data
        modal.close()
        refresh()
      } catch (e) {
        error(e)
      }
    }
    activate.onclick = async () => {
      try {
        await api('/edit/active', { id: v.id })
        modal.close()
        status('已启用 ' + v.name + '，刷新本机游戏首页生效')
      } catch (e) {
        error(e)
      }
    }
    el('list').append(line)
  }
  modal.showModal()
})
click('play', () => {
  verify(doc)
  sessionStorage.setItem(
    'rehearsal',
    JSON.stringify({
      book: doc,
      hero: doc.heroes[hi].id,
      opponent: doc.heroes[(hi + 1) % doc.heroes.length].id,
      kit: [doc.arms[ai].id, 'saber'],
      map: doc.maps[mi].id,
      level: group === 'levels' ? doc.levels[li].id : '',
    })
  )
  const w = window.open('/?sandbox=1', '_blank')
  if (!w) throw Error('请允许本机试玩窗口')
  rolling = false
})
document.onkeydown = (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') {
    e.preventDefault()
    undo(e.shiftKey)
  }
  if (e.code === 'Space') {
    e.preventDefault()
    rolling = !rolling
  }
}
let handles: Control[] = [],
  moving: (typeof handles)[number] | undefined
let lastX = 0,
  lastY = 0,
  held = false
canvas.onwheel = (e) => {
  e.preventDefault()
  view.zoomScale = clamp(view.zoomScale + e.deltaY * 0.001, 0.45, 1.7)
}
canvas.onpointerdown = (e) => {
  const b = canvas.getBoundingClientRect()
  lastX = e.clientX
  lastY = e.clientY
  held = true
  const distance = (h: Control) => Math.hypot(e.clientX - b.left - h.x, e.clientY - b.top - h.y)
  moving = handles
    .filter((h) => distance(h) < (h.select ? 11 : 19))
    .sort((a, b) => distance(a) - distance(b))[0]
  moving?.select?.()
  if (moving) {
    if (!moving.select) remember()
    rolling = false
  }
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (!held) return
  if (moving) moving.drag(e.clientX - lastX, e.clientY - lastY)
  else if (lab) view.studioYaw = clamp(view.studioYaw + (e.clientX - lastX) * 0.006, -1.15, 1.15)
  else view.rotation += (e.clientX - lastX) * 0.009
  lastX = e.clientX
  lastY = e.clientY
}
canvas.onpointercancel = canvas.onpointerup = () => {
  if (moving) {
    dirtyScene = true
    inspect()
    changed()
  }
  moving = undefined
  held = false
}
let reference: HTMLCanvasElement | undefined,
  capture = false,
  referenceFrame = 0
click('compare', () => {
  if (reference || capture) {
    reference = undefined
    capture = false
    text('compare', '对照')
  } else {
    capture = true
    rolling = false
    text('compare', '结束对照')
  }
  el('compare').classList.toggle('on', capture)
})
function compare() {
  if (capture && !view.loadingCast) {
    const web = el<HTMLCanvasElement>('web')
    reference = document.createElement('canvas')
    reference.width = web.width
    reference.height = web.height
    reference.getContext('2d')!.drawImage(web, 0, 0)
    referenceFrame = Math.round(tick)
    capture = false
  }
  if (!reference) return
  const { width: w, height: h } = canvas
  ctx.save()
  ctx.fillStyle = '#151e2b'
  ctx.fillRect(0, 0, w, h)
  const live = el<HTMLCanvasElement>('web')
  for (const [i, shot] of [reference, live].entries()) {
    const scale =
      group === 'maps'
        ? Math.min(h / shot.height, w / (2 * shot.width))
        : Math.min(h / shot.height, w / (2 * shot.height))
    const sw = Math.min(shot.width, w / (2 * scale)),
      dh = shot.height * scale
    ctx.drawImage(
      shot,
      (shot.width - sw) / 2,
      0,
      sw,
      shot.height,
      w * (0.25 + 0.5 * i) - (sw * scale) / 2,
      (h - dh) / 2,
      sw * scale,
      dh
    )
  }
  ctx.fillStyle = '#8df4db'
  ctx.fillRect(w / 2, 0, 1, h)
  ctx.font = 'bold 12px system-ui'
  ctx.fillText('定格 ' + referenceFrame + ' 帧', 12, h - 35)
  ctx.fillText('实时', w - 42, h - 35)
  ctx.restore()
}
let prev = performance.now()
function draw(now: number) {
  const dt = Math.min(65, now - prev)
  prev = now
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h) return
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
    view.resize()
  }
  ctx.clearRect(0, 0, w, h)
  handles = []
  const dot = (
    x: number,
    y: number,
    name: string,
    drag: (dx: number, dy: number) => void,
    color = '#ffbe6e'
  ) => {
    handles.push({ x, y, drag })
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, Math.PI * 2)
    ctx.fillStyle = '#181f2c'
    ctx.fill()
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = color
    ctx.font = 'bold 12px system-ui'
    ctx.fillText(name, name === '副手' ? x - 37 : x + 9, name === '副手' ? y + 13 : y - 7)
  }
  const m = doc.maps[mi],
    a = doc.arms[ai],
    hero = doc.heroes[hi]
  if (rolling)
    tick = (tick + dt * 0.06 * speed * (!lab && follow && Math.abs(tick - a.focus) < 9 ? a.slow : 1)) % 150
  text('loop', rolling ? 'Ⅱ' : '▶')
  text('frame', (speed === 1 ? Math.floor(tick).toString().padStart(3, '0') : tick.toFixed(2)) + ' / 150')
  el('cursor').style.left = tick / 1.5 + '%'
  if (group === 'maps') {
    if (dirtyScene && !moving) {
      view.configure('arena' + performance.now(), m, [])
      dirtyScene = false
    }
    const c = view.cam,
      unit = w / ((halfWidth(m) + 1.1) * 2 * view.zoomScale),
      cx = w / 2,
      cy = h * 0.62
    c.mode = Camera.ORTHOGRAPHIC_CAMERA
    c.orthoLeft = -cx / unit
    c.orthoRight = cx / unit
    c.orthoTop = h / 2 / unit
    c.orthoBottom = -h / 2 / unit
    c.position.set(0, (cy - h / 2) / unit, -15)
    c.setTarget(c.position.add(new Vector3(0, 0, 15)))
    c.rotation.z = 0
    view.scene.render()
    compare()
    if (reference) return
    m.covers!.forEach((v, i) =>
      dot(cx + unit * v.x, cy - unit * (ground(m, v.x) + v.height + 0.29), '掩体 ' + (i + 1), (dx, dy) => {
        ci = i
        v.x = clamp(v.x + dx / unit, -halfWidth(m), halfWidth(m))
        v.height = clamp(v.height - dy / unit, 0.3, 1.05)
      })
    )
    m.spawns!.forEach((x, i) =>
      dot(
        cx + x * unit,
        cy - unit * (ground(m, x) + 1.45),
        '出生 ' + (i + 1),
        (dx) => (m.spawns![i] = clamp(m.spawns![i] + dx / unit, -halfWidth(m), halfWidth(m))),
        i ? '#80adff' : '#ff8376'
      )
    )
    m.terrain.forEach((v, i) =>
      dot(
        cx + unit * v[0],
        cy - unit * v[1],
        '',
        (dx, dy) => {
          v[1] = clamp(v[1] - dy / unit, -3, 3)
          if (i && i < m.terrain.length - 1)
            v[0] = clamp(v[0] + dx / unit, m.terrain[i - 1][0] + 0.15, m.terrain[i + 1][0] - 0.15)
        },
        '#68eac9'
      )
    )
    return
  }
  if (lab) {
    const rebuild = !recording
    const movie = film ? filmSample(tape(), tick) : undefined
    if (film && !movie) {
      film = false
      shot.value = 'side'
    }
    const { frame, fall } = movie ?? studioFrame(tape(), tick)
    if (rebuild && !moving) tracks()
    if (inspectorKey !== contextId() && panel !== '属性' && !moving && !dragging) inspect()
    view.demonstration = true
    view.studioFall = fall
    view.studioFocus = panel === '骨骼' && real && boneGroup && !film ? { group: boneGroup, slot } : undefined
    if (movie) view.render(movie.state, movie.frames, 0, tick * 36, false)
    else view.render(frame, [], 0, (tick * 1000) / 60, true)
    const hit = frame.events.filter((e) => e.loss || e.k === 'block').at(-1)
    const info = !hit
      ? tick < 65
        ? '等待接触'
        : '未命中'
      : hit.k === 'block'
        ? '格挡成功'
        : partNames[hit.k as keyof typeof partNames] + '　−' + hit.loss + '　·　第 ' + hit.t + ' 步'
    text(
      'tip',
      movie
        ? '终结回放　·　' + (tick / 1.5).toFixed(1) + ' %'
        : '主角 ' + frame.p[0].hp + '　/　' + info + '　/　对手 ' + frame.p[1].hp
    )
    compare()
    const m = poseAt(tick)
    if (!m || rolling || reference || !showRig || view.loadingCast) return
    if (panel === '骨骼' && real) {
      let editing = false
      overlay(
        view,
        ctx,
        slot,
        boneGroup,
        boneId,
        handles,
        (id) => {
          boneId = id
          inspect()
        },
        (id, delta) => {
          if (!editing) {
            remember()
            editing = true
          }
          const d = jointDelta(m, id)
          if (!d) return
          for (let i = 0; i < 3; i++) {
            const max = boneLimit(id, i)
            d[i] = clamp(d[i] + delta.asArray()[i], -max, max)
          }
          view.contactPoint = undefined
          const outputs = form.querySelectorAll('output')
          const inputs = form.querySelectorAll<HTMLInputElement>('input[type=range]')
          for (let i = 0; i < 3; i++)
            if (outputs[i]) {
              outputs[i].value = (d[i] * 1000).toFixed(1)
              inputs[i].value = String(d[i] * 1000)
            }
        }
      )
      return
    }
    if (panel !== '动作') return
    view.actors[slot].sockets.hands.forEach((hand, i) => {
      const v = hand.computeWorldMatrix(true).getTranslation()
      const [x, y] = view.xy(v.x, v.y, v.z)
      dot(
        x,
        y,
        i ? '副手' : '主手',
        (dx, dy) => {
          const k = keyFor(m, true)
          if (!k) return
          const X = i ? 'off' : 'hand',
            Y = i ? 'raise' : 'lift'
          k[X] = clamp(
            k[X] + (frame.p[slot].d * dx) / (view.size * Math.cos(view.studioYaw)),
            -limits[X],
            limits[X]
          )
          k[Y] = clamp(k[Y] - dy / view.size, -limits[Y], limits[Y])
          recording = undefined
        },
        i ? '#7fe1cf' : '#ffbe6e'
      )
    })
    return
  }
  const p = fighter(m, hero.id, side, [a.id, 'saber'])
  p.x = p.y = 0
  let { blend, flight } = rehearse(p, tick, unique)
  if (!follow && !unique && tick > 0) {
    const rule = doc.moves[attack]
    p.wind = p.charge = p.cd = p.guardTime = p.braceTicks = p.blockPose = 0
    p.guard = false
    p.strike = attack
    p.age = clamp((tick - 18) / p.tempo, 0, rule.end)
    p.action = +(p.age > 0 && p.age < rule.end)
    p.strokes = 1
    blend = 1
    flight = -1
  }
  view.focusFrame = follow ? tick : Infinity
  view.preview(p, tick, m, 0, false, blend, flight)
  compare()
  if (reference || !showRig || view.loadingCast) return
  const guy = view.actors[0],
    cam = view.cam
  const point = (v: Vector3) =>
    Vector3.Project(v, Matrix.Identity(), view.scene.getTransformMatrix(), cam.viewport.toGlobal(w, h))
  const hand = guy.sockets.hands.map((q) => point(q.computeWorldMatrix(true).getTranslation()))
  const unit = h / (2 * (cam.orthoTop || 1))
  const mesh = guy.binding(p)?.mesh
  if (mesh && p.weapon !== 'bow') {
    const tip = point(mesh.computeWorldMatrix(true).getTranslation())
    const x = hand[0].x + (tip.x - hand[0].x) * a.reach,
      y = hand[0].y + (tip.y - hand[0].y) * a.reach
    ctx.beginPath()
    ctx.moveTo(hand[0].x, hand[0].y)
    ctx.lineTo(x, y)
    ctx.strokeStyle = '#ffc26c88'
    ctx.lineWidth = 8
    ctx.stroke()
    dot(x, y, '范围', (dx, dy) => {
      a.reach = clamp(a.reach + (dx * side) / unit, 0.7, 1.25)
      a.angle = clamp(a.angle - dy / unit, -0.5, 0.5)
    })
  }
  hand.forEach((v, i) =>
    dot(
      v.x,
      v.y,
      i ? '副手' : '主手',
      (dx) => {
        const k = i ? 'support' : 'grip'
        a[k] = clamp(a[k] + (dx * side) / unit, -0.12, 0.12)
      },
      '#8df4db'
    )
  )
}
function animate(t: number) {
  try {
    draw(t)
  } catch (e) {
    error(e)
    rolling = false
  }
  requestAnimationFrame(animate)
}
void api('/edit/draft')
  .then((b) => {
    doc = verify(b)
    saved = serial()
    refresh()
    el('rig').classList.add('on')
    requestAnimationFrame(animate)
  })
  .catch(error)
