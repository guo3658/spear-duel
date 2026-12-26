import { report, shield } from './roundReport'
import { difficulties } from './tempo'
import { defendRing, ringName, occupation, siteAt } from './ring'
import { closingFrame, clock, meter, ringHint, result as ringResult } from './ringUI'
import { distantFinish, endingSeconds, voiceCue } from './ending'
import { directory, homeBook, readService } from './gameApi'
import { special, formName } from './techniques'
import { arts, command, directions } from './arts'
import { schoolOf, ultimate } from './spirit'
import { strategy, tacticalKit, advice, type Tactic } from './tactics'
import { fieldHint, grounds } from './grounds'
import { covers, nearest } from './obstacle'
import { canLink, linkFrames, maxStrikes } from './links'
import { intensities } from './feedback'
import { Book, verify, standard, install } from './content'
import { equipment, gearOf, family } from './arsenal'
import { rehearse, demonstration } from './rehearsal'
import { previewData, type SlashPreview } from './combat'
import { exhibitions, Exhibition, practiceInput, practiceMatch, sparring } from './showcase'
import {
  modern,
  setRoster,
  custom,
  restoreSkin,
  castFiles,
  validateCast,
  castId,
  castPortraits,
  tileKey,
} from './cast'
import { arms, Kit, defaultKit, moves } from './arsenal'
import {
  levels,
  unlocked,
  Stage,
  emptyProgress,
  readProgress,
  progressKey,
  settle,
  endless,
} from './campaign'
import { loadout, chaptersUI } from './menu'
import { launchPoint } from './game'
import { View, partNames } from './view'
import { sourceTile } from './stage'
import { contact, hasFinalShot } from './replay'
import { teams } from './models'
import { maps, heroes, actor, arena, ground, clamp, version, Hero } from './catalog'
import {
  predict,
  create,
  createRing,
  fighter,
  Frame,
  Match,
  canVault,
  afterBreakJump,
  afterCrackVault,
  robot,
  Input,
  idle,
  tick,
  snapshot,
  next,
  CHARGE,
  REPLAY,
} from './game'
import { categories, sound, lines, victoryLines } from './audio'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const main = $('main'),
  body = document.body,
  back = $('#back'),
  modal = $<HTMLDialogElement>('dialog')
const icons: Record<string, string> = {
  sound: '<path d="M3 9v6h4l5 5V4L7 9zM16 8q4 4 0 8M19 5q7 7 0 14"/>',
  mute: '<path d="M3 9v6h4l5 5V4L7 9zM16 9l6 6m0-6-6 6"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  settings:
    '<path d="M9 4l1-2h4l1 2 2 1 3 .5 2 3-2 2v3l2 2-2 3-3 .5-2 1-1 2h-4l-1-2-2-1-3-.5-2-3 2-2v-3l-2-2 2-3L7 5z"/><circle cx="12" cy="12" r="3.5"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  ring: '<ellipse cx="12" cy="16" rx="10" ry="4"/><path d="m12 2 4 6-4 6-4-6zM2 11v5m20-5v5"/>',
  story: '<path d="M3 20V4m1 1c6-5 10 4 17-1v11c-7 5-11-4-17 1M1 21h6"/>',
  endless: '<path d="M12 12c-9-15-15 5-6 5S16 1 21 9s-4 13-9 3Z"/>',
  bot: '<rect x="3" y="6" width="18" height="14" rx="4"/><path d="M12 2v4M8 11v2m8-2v2m-6 3h4M1 11v4m22-4v4"/>',
  friends: '<circle cx="9" cy="8" r="4"/><path d="M2 20v-2a7 5 0 0 1 14 0v2m0-16q7 3 0 8m2 2q4 1 4 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9c0-4 7-4 6 0 0 2-3 2-3 5m0 3v.2"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  next: '<path d="M8 5l7 7-7 7"/>',
  link: '<path d="M9 15l6-6M7 11l-2 2a4 4 0 1 0 6 6l2-2m4-4 2-2a4 4 0 1 0-6-6l-2 2"/>',
  restart: '<path d="M4 11a8 8 0 1 1 1 6M4 4v7h7"/>',
}
const icon = (key: string, cls = '') =>
  '<svg aria-hidden="true" class="' + cls + '" viewBox="0 0 24 24">' + icons[key] + '</svg>'
const btn = (id: string, label: string, key = '', primary = true) =>
  '<button id="' +
  id +
  '" class="action ' +
  (primary ? 'primary' : '') +
  '">' +
  (key ? icon(key) : '') +
  label +
  icon('next', 'chev') +
  '</button>'
const tool = (id: string, key: string, title: string) =>
  '<button class="tool" id="' +
  id +
  '" title="' +
  title +
  '" aria-label="' +
  title +
  '">' +
  icon(key) +
  '</button>'
const bind = (id: string, f: () => void) => {
  const e = $('#' + id)
  if (e) e.onclick = f
}
const show = (id: string, on: boolean) => {
  $('#' + id).hidden = !on
}
const put = (id: string, html: string) => {
  const el = $('#' + id)
  if (el && el.innerHTML !== html) el.innerHTML = html
}
let toastId = 0
function toast(msg: string) {
  $('#toast').textContent = msg
  clearTimeout(toastId)
  toastId = window.setTimeout(() => ($('#toast').textContent = ''), 3000)
}
let difficulty: (typeof difficulties)[number] = difficulties[1]
function adjustable() {
  return mode === 'ai' && !stage && !room && drill < 0
}
let view: View,
  mode: 'ai' | 'friend' = 'ai',
  challenge = false,
  page = '',
  map = maps[0],
  chosen = heroes[0],
  opponent = heroes[5],
  enemySelect = false
let received = 0,
  me = 0,
  s: Match | undefined,
  tape: Frame[] = [],
  ai = robot(),
  control = idle(),
  acc = 0,
  last = performance.now(),
  demo = -Infinity,
  skipped = false,
  stamp = '',
  drag = 0
let ws: WebSocket | undefined,
  room = '',
  invite = '',
  token = '',
  seq = 0,
  players: { id: string; online: boolean }[] = [],
  pause = 0,
  resume = 0,
  disconnected = 0
let retry = 0,
  lastSend = 0,
  locked = false,
  inviteEntry = false
let appearance = new URLSearchParams(location.search).get('cast')
try {
  appearance ||= localStorage.getItem('duelCast')
} catch {}
setRoster(appearance !== 'classic')
const debug = new URLSearchParams(location.search).has('debug')
const audit: { t: number; round: number; sd: number; inputs: Input[] }[] = []
const asset = Promise.all(
  ['worlds', 'visage', 'cuirass', 'swatches', 'identity', 'scan-normal', 'detail'].map(async (n) => {
    if (n === 'swatches') return sourceTile.decode()
    const i = new Image()
    i.src = '/art/' + n + '.jpg'
    await i.decode()
  })
).then(
  () => true,
  () => false
)
const config = readService<{ ws: string; version: string }>('/config', '无法读取联机配置').catch(() => null)
const restartHint = '联机服务不可用或版本不一致，请重启最新版游戏服务并刷新页面'
function ensure() {
  if (view) return true
  try {
    view = new View($<HTMLCanvasElement>('#game'), back, $<HTMLCanvasElement>('#fx'))
    view.onCastError = (name) => {
      toast(name + ' 的本地模型加载失败，已恢复内置角色')
      if (page === 'select') drawRoster()
    }
    return true
  } catch {
    error('当前浏览器未能启动 3D 画面，请启用硬件加速后重试。')
    return false
  }
}
function route(name: string, title = '', step = '') {
  sound.silenceSpeech()
  page = name
  const hold = name === 'over' && (hasFinalShot(s) || !!s?.ring)
  body.dataset.ending = hold ? 'scene' : 'none'
  body.dataset.page = name
  body.dataset.movie = 'no'
  modal.close()
  if (!hold) back.style.filter = ''
  main.innerHTML = ''
  $('#crumb').innerHTML = title + (step ? '<small>' + step + '</small>' : '')
  show('backBtn', !['home', 'battle', 'over', 'error'].includes(name))
  if (name !== 'battle') {
    if (!hold) view?.clean()
    sound.stop()
    sound.ambience(-1)
  }
  if (name !== 'home') $('#embers').replaceChildren()
}
function detach() {
  clearTimeout(retry)
  if (ws) {
    const old = ws
    ws = undefined
    if (old.readyState === 1) old.send('{"type":"leave"}')
    old.close()
  }
  room = invite = token = ''
  players = []
  me = 0
  pause = resume = disconnected = 0
  locked = inviteEntry = false
  if (location.search.includes('room=')) history.replaceState({}, '', location.pathname)
}
let stage: Stage | undefined,
  wave = 0,
  seed = 0,
  kit: Kit = defaultKit(),
  slot = 0,
  preparing = false
let bookId = 'standard',
  book = standard,
  demoSpecial = false
const qs = new URLSearchParams(location.search),
  sandbox = qs.has('sandbox')
const saveKey = () => progressKey + (bookId === 'standard' ? '' : '.' + bookId)
async function useBook(id: string, local?: Book) {
  const b =
    id === 'standard'
      ? standard
      : verify(local || (await readService<Book>('/books/' + id, '无法读取指定内容版本，请检查版本库后重试')))
  if (id === bookId && !local) return
  const resources = new Set(b.heroes.map((x) => x.asset).filter(Boolean))
  const models = new Map<string, ArrayBuffer>()
  for (const h of b.heroes) {
    if (!h.asset || models.has(h.asset)) continue
    if (page === 'wait') {
      const label = main.querySelector('h2')
      if (label) label.textContent = b.name + ' · 正在校验角色 ' + (models.size + 1) + ' / ' + resources.size
    }
    const res = await fetch('/asset/' + h.asset)
    if (!res.ok) throw Error(h.name + ' 模型载入失败')
    const bytes = await res.arrayBuffer()
    if (!ensure()) throw Error('模型校验需要 3D 渲染')
    await validateCast(view.scene, new File([bytes], h.name + '.glb'))
    models.set(h.asset, bytes)
  }
  // Only swap after every model has been validated. A failed load leaves
  // the existing game and its local character overrides untouched.
  for (const h of book.heroes) if (h.asset || h.baseId) castFiles.delete(h.id)
  install(b)
  book = b
  bookId = id
  setRoster(modern)
  for (const h of b.heroes)
    if (h.asset) {
      const data = models.get(h.asset)!
      castFiles.set(h.id, { arrayBuffer: async () => data.slice(0) })
    }
  if (view) view.sceneKey = ''
  chosen = actor(chosen.id) || heroes[0]
  opponent = actor(opponent.id) || heroes[5]
  map = arena(map.id) || maps[0]
  if (!equipment[kit[0]] || !equipment[kit[1]]) kit = defaultKit()
  progress = emptyProgress()
  if (!sandbox)
    try {
      progress = readProgress(localStorage.getItem(saveKey()) ?? localStorage.getItem(progressKey))
    } catch {
      saveProblem = true
    }
}
async function chooseBook() {
  if (sandbox) return toast('隔离试玩不连接好友房')
  const cfg = await config
  if (page !== 'home') return
  if (cfg?.version !== version) return toast(restartHint)
  const index = await directory().catch(() => null)
  if (page !== 'home') return
  if (!index) return toast('无法加载对战版本，请检查游戏服务并重试')
  const { list } = index
  const open = async (id: string) => {
    modal.close()
    try {
      await useBook(id)
      await openSetup()
    } catch {
      error('房间版本资源加载失败，请重试')
    }
  }
  if (list.length === 1) return open('standard')
  dialog('选择对战版本', '<p>双方将载入同一套规则和资源</p><div id="booklist"></div>')
  for (const v of list) {
    const btn = document.createElement('button')
    btn.className = 'action'
    btn.textContent = v.name + (v.id === 'standard' ? ' · 默认' : ' · ' + v.id.slice(0, 7))
    btn.onclick = () => void open(v.id)
    $('#booklist').append(btn)
  }
}
let progress = emptyProgress(),
  saveProblem = false
try {
  progress = readProgress(localStorage.getItem(progressKey))
} catch {
  saveProblem = true
}
function chapters(
  idx = Math.max(
    0,
    levels.findIndex((l) => unlocked(progress, l) && !progress.done.includes(l.id))
  )
) {
  wave = 0
  mode = 'ai'
  stage = levels[idx]
  map = stage.map
  opponent = stage.opponent
  enemySelect = false
  route('chapters', '章节闯关', progress.done.length + ' / ' + levels.length)
  picture()
  main.innerHTML =
    chaptersUI(progress, idx) +
    `<section class="gearFoot"><div>${opponent.name}　·　${stage.kit.map((k) => equipment[k].name).join(' / ')}　·　${stage.boss ? '三局两胜' : '一局定胜负'}${saveProblem ? '　存档异常，本次进度暂存于内存' : ''}</div>${btn('playStage', !unlocked(progress, stage) ? '先通过前一关' : '选择角色')}</section>`
  document
    .querySelectorAll<HTMLElement>('[data-level]')
    .forEach((el) => (el.onclick = () => chapters(Number(el.dataset.level))))
  document
    .querySelectorAll<HTMLElement>('[data-chapter]')
    .forEach((el) => (el.onclick = () => chapters(Number(el.dataset.chapter) * 4)))
  $('#playStage').toggleAttribute('disabled', !unlocked(progress, stage))
  bind('playStage', () => chooseStage(stage!))
}
async function chooseStage(l: Stage) {
  stage = l
  map = l.map
  opponent = l.opponent
  enemySelect = false
  mode = 'ai'
  if (!ensure()) return
  if (!(await asset) || !(await prepareMap())) return error('场景加载失败，请刷新重试')
  select()
}
function endlessMenu() {
  if (progress.done.length < levels.length) {
    dialog(
      '无尽挑战',
      '<p>通关五章后开启。已通过 ' +
        progress.done.length +
        ' / ' +
        levels.length +
        ' 关。</p><p>每五场迎战一位首领，每胜一场恢复满血。挑战结束后记录最高连胜。</p>' +
        btn('resumeStory', '继续闯关')
    )
    bind('resumeStory', () => chapters())
    return
  }
  seed = Math.floor(Math.random() * 1e5)
  wave = 1
  mode = 'ai'
  stage = endless(wave, seed)
  map = stage.map
  picture()
  route('endless', '无尽挑战', '最高 ' + progress.best + ' 连胜')
  main.innerHTML = `<div class="panel"><div class="kicker">ENDLESS</div><h2 class="display">${map.name}</h2><p>首战 · ${stage.opponent.name}　${stage.kit.map((k) => equipment[k].name).join(' / ')}</p><p>每胜一场恢复满血。每五场迎战首领。<br>历史最高 ${progress.best} 连胜　·　获胜 ${progress.won} 场</p>${btn('startEndless', '选择角色')}</div>`
  bind('startEndless', () => chooseStage(stage!))
}
function equip() {
  const update = () => {
    enemySelect = false
    demoSpecial = false
    demo = performance.now()
    view.rotation = 0
    drawRoster()
  }
  main.querySelectorAll<HTMLButtonElement>('[data-arm]').forEach((el) => {
    el.onclick = () => {
      if (locked || preparing) return
      kit[slot] = el.dataset.arm!
      update()
    }
  })
  main.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((el) => {
    el.onclick = () => {
      if (preparing) return
      slot = Number(el.dataset.slot)
      update()
    }
  })
  bind('sidePick', () => {
    enemySelect = !enemySelect
    demo = -Infinity
    view.rotation = 0
    drawRoster()
    void sound.selectVoice(enemySelect ? opponent : chosen)
  })
  bind('fight', async () => {
    if (locked || preparing) return
    preparing = true
    const loaded = await prepareMap()
    preparing = false
    if (page !== 'select') return
    if (!loaded) return error('场景加载失败，请重试')
    if (!room) return mode === 'ai' ? localBattle() : connect('')
    if (!ws || ws.readyState !== 1) return toast('正在恢复连接')
    locked = true
    send({ type: 'ready', bookId, hero: chosen.id, kit, version })
    drawRoster()
  })
}
const drills = [
  { name: '石桥练步', hint: '越过石灯，试试翻滚绕后和突刺', map: 0, kit: ['spear', 'saber'] },
  { name: '换刀追击', hint: '拉弓时改按推击，再切换大刀追击', map: 3, kit: ['bow', 'saber'] },
  { name: '终结特写', hint: '对手只剩一点生命，任意招式都能触发回放', map: 1, kit: ['saber', 'knife'] },
  {
    name: '枪刀拆招',
    hint: '练自由连招。前 + K 挑空，跳起后按 K 追击，也能换刀接 J',
    map: 1,
    kit: ['spear', 'saber'],
  },
  { name: '绝技试招', hint: '满战意开局，按 R 施展绝技。两秒后自动回满', map: 1, kit: ['spear', 'saber'] },
  { name: '战术对练', hint: '选诱攻、强攻、守反或游射，跟着场上提示拆招', map: 1, kit: ['spear', 'saber'] },
  { name: '破阵演练', hint: '选地图，击破掩体引发场景变化，或翻越接招', map: 0, kit: ['spear', 'saber'] },
] as const
let lastTactic: Tactic | undefined,
  tacticAt = 0
const seenTactics = new Set<Tactic>()
function noteTactic(name: Tactic) {
  seenTactics.add(name)
  lastTactic = name
  tacticAt = s!.t
}
let refillAt = 0
let parries = 0,
  evades = 0
let drill = -1,
  showDemo = false,
  pausedFilm = false,
  stopForClose = false,
  holdAt = 0
let exhibition: Exhibition = 'quick',
  loadedCuts: SlashPreview | undefined
const showLinks =
  '<div class="show-links"><button class="chip" id="seeDuel">双刀交锋</button><button class="chip" id="seeBow">拉弓射箭</button></div>'
function bindShows() {
  for (const [button, mode] of [
    ['seeDuel', 'duel'],
    ['seeBow', 'bow'],
  ] as const)
    bind(button, () => {
      if (modal.open) modal.close()
      exhibition = mode
      void train(2, true)
    })
}
function practice() {
  dialog(
    '练习场',
    '<p>自由搭配武器，练习不计入闯关战绩。金条代表架势，耗尽后会破防。</p><div class="drills">' +
      drills
        .map(
          (d, i) => '<button id="train' + i + '"><b>' + d.name + '</b><small>' + d.hint + '</small></button>'
        )
        .reverse()
        .join('') +
      '</div><p>观看实战演示</p>' +
      showLinks
  )
  bindShows()
  drills.forEach((_, i) => bind('train' + i, () => void train(i)))
}
async function train(i: number, auto = false, localSlot?: string) {
  showDemo = auto
  const d = drills[i]
  drill = i
  mode = 'ai'
  enemySelect = false
  stage = undefined
  kit = [...d.kit]
  map = maps[d.map]
  opponent = heroes[i >= 3 ? 5 : 1 + d.map * 2]
  chosen = heroes[i >= 3 ? 0 : d.map * 2]
  route('wait')
  picture()
  if (!ensure()) return
  if (!(await asset) || !(await prepareMap())) return error('场景资源加载失败，请刷新重试')
  if (page !== 'wait') return
  if (auto) {
    const filter = new URLSearchParams(location.search)
    const archer = exhibition === 'bow'
    if (!archer && filter.get('motion') === 'bnr' && !loadedCuts) {
      try {
        const response = await fetch('/evaluation/slash', { headers: { 'x-evaluation': 'slash' } })
        if (!response.ok) throw Error()
        loadedCuts = previewData(await response.json())
      } catch {
        return error(
          '未能读取本机评估动捕。请在保存素材的电脑上使用 localhost 打开，或返回练习场观看常规演示。'
        )
      }
      if (page !== 'wait') return
    }
    chosen = heroes.find((h) => h.id === (localSlot ?? filter.get('a'))) ?? heroes[archer ? 1 : 6]
    opponent = heroes.find((h) => h.id === filter.get('b')) ?? heroes[archer ? 6 : 1]
    if (localSlot && chosen === opponent) opponent = heroes[chosen === heroes[6] ? 1 : 6]
    kit = [...exhibitions[exhibition].kit]
    localBattle()
  } else select()
}
function challengeSetup() {
  // Workshop arenas can replace the temple, terrain and spawns.
  if (bookId !== 'standard') return location.assign('/?trial=12')
  challenge = true
  mode = 'ai'
  map = arena('temple')
  chosen = heroes[0]
  opponent = heroes[5]
  kit = ['spear', 'saber']
  void openSetup()
}
function enemyKit(): Kit {
  if (challenge) return ['saber', 'spear']
  if (drill === 5 || (mode === 'ai' && !stage && drill < 0)) return tacticalKit(opponent.id)
  if (drill >= 3) return ['saber', 'spear']
  const enemy =
    stage?.kit ??
    ([
      ['bow', 'saber'],
      ['knife', 'spear'],
      ['saber', 'bow'],
      ['spear', 'knife'],
    ][opponent.style % 4] as Kit)
  return enemy
}
function localBattle() {
  parries = evades = 0
  lastTactic = undefined
  seenTactics.clear()
  if (challenge) {
    ai = defendRing(robot(Math.random, difficulty.level), difficulty.level)
    s = createRing([chosen.id, opponent.id], [[...kit], enemyKit()])
    tape = []
    battle()
    return
  }
  ai =
    drill === 5
      ? robot(Math.random, 12, false, noteTactic)
      : drill === 3
        ? sparring()
        : drill >= 0
          ? () => idle()
          : robot(Math.random, stage?.difficulty ?? difficulty.level, stage?.boss)
  if (showDemo && drill === 2 && !room) {
    s = practiceMatch(exhibition, [chosen.id, opponent.id])
    tape = []
    battle()
    return
  }
  const enemy = enemyKit()
  s = create(
    map.id,
    [chosen.id, opponent.id],
    [[...kit], [...enemy]],
    drill >= 0 ? 1 : stage ? (wave ? 1 : stage.boss ? 2 : 1) : 3,
    !!stage || drill >= 0
  )
  if (drill === 6) {
    const props = covers(map, 0)
    const wall = props[0]
    if (props.length === 1 && wall.x === 0 && wall.width < 0.9) {
      s.p[0].x = -0.8
      s.p[1].x = map.theme === 'sky' || map.theme === 'city' ? 1.58 : 1.98
      for (const p of s.p) p.y = ground(map, p.x)
    }
    const fight = robot(Math.random, 8)
    let engage = Infinity
    ai = (a) => {
      if (a.fields || a.p[0].vault || a.p[1].hp < 100 || !props.length || Math.abs(a.p[0].x - a.p[1].x) < 1.4)
        engage = Math.min(engage, a.t + (a.fields ? 102 : 52))
      return a.t >= engage ? fight(a) : idle()
    }
  } else if (drill > 0) {
    s.dents = 2
    if (drill === 4) {
      s.p[0].spirit = 100
      refillAt = 0
    }
    for (const [i, p] of s.p.entries()) {
      const ranged = s.p[0].weapon === 'bow' || s.p[0].weapon === 'knife'
      p.x = (i ? 1 : -1) * (drill === 3 || drill === 5 ? 2.15 : drill === 4 ? (ranged ? 2.6 : 0.65) : 0.48)
      p.y = ground(map, p.x)
    }
    if (drill === 2) s.p[1].hp = 1
  }
  tape = []
  battle()
}
const stageName = () =>
  challenge
    ? ringName
    : drill >= 0
      ? showDemo
        ? exhibitions[exhibition].title
        : drills[drill].name
      : !stage
        ? ''
        : wave
          ? '无尽 ' + wave + (stage.boss ? ' · 首领' : '')
          : '第 ' + stage.level + ' 关' + (stage.boss ? ' · 首领' : '')
// The result is a HUD over the final shot. Keep the centre clear for both actors.
function resultOverlay(label: string, title: string, score: string, details: string, actions: string) {
  main.innerHTML = `<section class="outcome" aria-labelledby="outcomeTitle">
    <div class="outcomeTitle"><div class="outcomeLabel"></div>
      <h2 class="display" id="outcomeTitle"></h2><div class="outcomeScore"></div><div class="victoryQuote"></div></div>
    <div class="outcomeFoot"><div class="outcomeDetails"></div><div class="outcomeActions">${actions}</div></div>
  </section>`
  $('.outcomeLabel').textContent = label
  $('#outcomeTitle').textContent = title
  if (s && hasFinalShot(s)) {
    const hero = actor(s.p[s.winner].id)
    const quote = victoryLines[hero.baseId || hero.id]
    if (quote) {
      const caption = $('.victoryQuote')
      caption.textContent = hero.name + '　' + quote
      caption.style.animationDelay = voiceCue - (performance.now() - endingStart) / 1000 + 's'
    }
  }
  $('.outcomeScore').textContent = score
  $('.outcomeDetails').textContent = details
  if (s && !showDemo && drill < 0) {
    const ended = s
    const button = document.createElement('button')
    button.id = 'report'
    button.textContent = '查看战报'
    button.onclick = () => dialog('对战复盘', report(ended, me))
    $('.outcomeLabel').append(button)
  }
}
function resultScore(state: Match) {
  const player = actor(state.p[me].id).name
  const rival = actor(state.p[1 - me].id).name
  return (
    (player === rival ? '我方 · ' : '') +
    player +
    '　' +
    state.score[me] +
    ' ∶ ' +
    state.score[1 - me] +
    '　' +
    rival
  )
}
function stageResult(state: Match, level: Stage, won: boolean) {
  progress = settle(progress, level, wave, won, state.attacks[0], state.hits[0])
  try {
    if (!sandbox && !saveProblem) localStorage.setItem(saveKey(), JSON.stringify(progress))
  } catch {
    saveProblem = true
  }
  const final = progress.done.length === levels.length && !wave,
    label = wave ? (won ? '再战一场' : '重新挑战') : won ? (final ? '无尽挑战' : '下一关') : '重试本关'
  const accuracy = state.attacks[0] ? Math.round((state.hits[0] / state.attacks[0]) * 100) : 0
  const stats = wave
    ? '本轮 ' + (wave - Number(!won)) + ' 连胜　·　最高 ' + progress.best + ' 连胜'
    : '章节进度 ' + progress.done.length + ' / ' + levels.length
  const note = saveProblem
    ? '存档不可用，当前进度仅保留在此页面'
    : wave && won
      ? '下一场恢复满血'
      : !won
        ? level.hint
        : final
          ? '无尽挑战已开启'
          : '已保存通关进度'
  resultOverlay(
    stageName(),
    won ? (final ? '五章通关' : '挑战成功') : '挑战失利',
    resultScore(state),
    stats + '　·　命中率 ' + accuracy + '%\n' + note,
    `<button class="chip" id="leaveStory">${wave ? '返回首页' : '关卡列表'}</button>` +
      (!won && !wave ? '<button class="chip" id="adjust">更换装备</button>' : '') +
      btn('advance', label)
  )
  bind('adjust', () => select())
  bind('leaveStory', () => (wave ? home() : chapters(level.level - 1)))
  bind('advance', async () => {
    if (wave) {
      if (!won) return endlessMenu()
      stage = endless(++wave, seed)
      map = stage.map
      opponent = stage.opponent
      picture()
      if (!(await prepareMap())) return error('场景加载失败')
      return localBattle()
    }
    if (!won) return localBattle()
    if (final) return endlessMenu()
    chapters(levels.findIndex((l) => unlocked(progress, l) && !progress.done.includes(l.id)))
  })
}
function home() {
  if (mode === 'friend' && bookId !== 'standard' && !sandbox) {
    detach()
    location.replace('/')
    return
  }
  challenge = false
  drill = -1
  showDemo = false
  stage = undefined
  wave = 0
  enemySelect = false
  detach()
  s = undefined
  route('home')
  $('#embers').innerHTML = Array.from(
    { length: 44 },
    (_, i) =>
      '<i style="left:' +
      ((i * 23) % 95) +
      '%;bottom:' +
      ((i * i * 21) % 67) +
      '%;animation-delay:-' +
      i * 0.37 +
      's"></i>'
  ).join('')
  main.innerHTML =
    '<section class="home"><h1 hidden>长矛对决</h1><img class="logo" src="/art/title.png" alt="长矛对决"><div class="english">SPEAR DUEL</div><div class="options">' +
    btn('story', '章节闯关', 'story') +
    '<div class="duo">' +
    btn('solo', '人机对战', 'bot', false) +
    btn('multi', '好友对战', 'friends', false) +
    '</div>' +
    btn('ring', ringName + '<small>限时挑战</small>', 'ring', false) +
    '<button id="infinite" class="endlessBtn">' +
    icon('endless') +
    '无尽挑战 <small>' +
    (progress.done.length === levels.length
      ? '最佳 ' + progress.best + ' 连胜'
      : progress.done.length + ' / ' + levels.length + ' 通关解锁') +
    '</small></button>' +
    '</div></section><footer><button id="help" class="hint">' +
    icon('help') +
    '玩法说明</button><button class="hint" id="practice">练习场</button><span class="version">V ' +
    version +
    (sandbox ? '　隔离试玩' : '　' + book.name) +
    '</span></footer>'
  bind('story', () => chapters())
  bind('ring', challengeSetup)
  bind('infinite', endlessMenu)
  bind('solo', () => {
    mode = 'ai'
    void openSetup()
  })
  bind('multi', () => {
    mode = 'friend'
    void chooseBook()
  })
  bind('help', guide)
  bind('practice', practice)
}
function dialog(title: string, content: string) {
  modal.innerHTML = tool('close', 'close', '关闭') + '<h2>' + title + '</h2>' + content
  bind('close', () => modal.close())
  if (!modal.open) modal.showModal()
}
function guide() {
  dialog(
    '玩法说明',
    '<p>章节闯关共五章。普通关一局定胜负，首领三局两胜。全部通关后开启无尽挑战，每胜一场恢复满血。人机与好友自由对战保留五局三胜。</p><hr><p><b>电脑</b>　A / D 移动，空格跳跃，Shift 翻滚。左键蓄力瞄准，松手出招。右键或 E 突刺、推击或短刺，持刀时按住右键格挡。Q 切换武器，F 发动专属招式。连续点按可顺势变招，格挡成功后可提前按 F 反击。</p>' +
      '<p><b>护体</b>　常规对战受击后 2.5 秒内，第二击减伤 35%，第三击起减伤 55%。每次受击刷新时间，换武器不清除。命中对手、弹反或极限闪避后重新计算。神殿夺阵的护体只持续 0.5 秒。突然死亡仍是一击决胜。</p>' +
      '<p><b>神殿夺阵</b>　单机限时 24 秒。双方生命伤害约为平时的四分之一，击退与破防不变。独自站在金圈内累计 4 秒或击倒对手即胜。双方同圈、无人站稳时不计分。跳跃和翻滚期间不占圈。每 6 秒换阵，进度保留。超时或同时倒地比较独占时间，相同则平局。挑战不计入闯关战绩。</p>' +
      '<p><b>方向招式</b>　点 J 或 K 出招，按住前进或后退可变招，跳起后再按可空中攻击。手机点对应招名。选角页点「招式表」查看四种兵器的打法。</p>' +
      '<p><b>场景互动</b>　靠近掩体，用长矛按 E 突刺。打裂后朝掩体翻滚可翻越，途中按 J / K 落地接招；再次击打可摧毁掩体。石桥震退、跑道提速、神殿聚气、天台放电、码头涌潮。双方都受影响，跳起可躲避冲击。</p>' +
      '<p><b>战意绝技</b>　命中、受击和成功防守积攒战意。每位角色另有流派加成。战意到 100，站稳收招后按 R 或点绝技名。长矛与大刀近攻，弓箭与飞刀远攻。起手即消耗，打空或被打断也不会退回。每局重新积攒。</p>' +
      '<p><b>自由连招</b>　近战命中后，趁金线还在点亮起的另一招，可提前收招。上挑后按跳跃再接 J / K；按 Q 快速换武器也能接招。攻击被挡、打空或挨打会断招。伤害逐招降低，连招累计 42 伤害、命中 6 次或第 4 招命中时，对手获得 0.4 秒脱身保护。</p>' +
      '<p><b>枪刀拆招</b>　长矛和大刀按 G 防御。金条是架势，久挡会破防，松开退远可加快恢复。迎击瞬间按防御能弹反重斩，也可按翻滚极限闪避。成功后长矛按 E 反刺，大刀轻点左键反斩。翻滚中可以提前输入反击。双方同时挥击，兵刃相交会震开，重斩能压过轻击。</p>' +
      '<p><b>手机</b>　左侧移动键上滑跳跃、下滑翻滚。右侧空白区按住调角度，松手攻击。可滑入近战键松手改招。点备用武器切换，点专属按钮出招。远程专属按住瞄准，松开发射。</p><p>大刀点按轻斩，长按重斩破防。跳跃保留蓄力，翻滚取消。贴身时跳过或翻滚绕后。石灯等掩体可跳过，受损后向前翻滚可翻越，击碎后可以通行。</p><hr><p>头、躯干和四肢伤害不同。常规对战中双方同时倒下后，突然死亡先命中者胜。好友对战需在同一局域网，每人每局一次 10 秒重连机会。</p>'
  )
}
const linkExamples = {
  spear: '前 + K 挑枪问天 → 跳跃 → K 坠星枪',
  saber: '前 + K 撩月刀 → 跳跃 → J 凌空回斩',
  knife: '前 + J 贴身双刺 → 跳跃 → K 天女散花',
  bow: '后 + K 挑弓解围 → J 疾风箭',
}
function moveList(w: keyof typeof arts) {
  const school = schoolOf((enemySelect ? opponent : chosen).id)
  dialog(
    '招式表 · ' + arms[w].name,
    `<div class="artTabs">${Object.entries(arms)
      .map(([k, v]) => `<button class="chip" id="list-${k}" aria-pressed="${k === w}">${v.name}</button>`)
      .join('')}</div>
    <div class="artList">${directions
      .map(
        (label, i) =>
          `<b>${label}</b>` +
          arts[w]
            .slice(i * 2, i * 2 + 2)
            .map((art, j) => `<div><kbd>${j ? 'K' : 'J'}</kbd>${art.name}<small>${art.hint}</small></div>`)
            .join('')
      )
      .join('')}</div>
    <p><b style="color:${school.color}">${school.title}流 · R ${school.forms[w].name}</b>　${school.forms[w].hint}<br>${school.bonus}额外攒战意。满 100 后在地面出招，起手即消耗。</p>
    <p><b>试试这套</b>　${linkExamples[w]}</p>
    <p>先按方向或跳跃，再点 J / K。前进指靠近对手。近战命中后，趁金线还在，点亮起的招式或换武器接招。手机直接点招名。</p>
    <p>左键 · ${arms[w].main}　 E · ${arms[w].sub}　 F · 角色专属<br>极限闪避后${w === 'saber' ? '点左键' : '按 E'} · ${{ spear: '回身反刺', saber: '弹刀反斩', bow: '回身推弓', knife: '闪身反切' }[w]}</p>`
  )
  for (const key of Object.keys(arts) as (keyof typeof arts)[]) bind('list-' + key, () => moveList(key))
}
function castDialog(message = '') {
  dialog(
    '本地角色模型',
    '<p>选择已获授权、内嵌贴图且有全身骨架的 GLB。支持 Mixamo 和部分 Biped、UE 命名。仅本页生效，文件留在本机。</p>' +
      '<label class="row between">应用角色<select id="castSlot"><option value="">按文件名自动匹配</option>' +
      heroes.map((h) => '<option value="' + h.id + '">' + h.name + '</option>').join('') +
      '</select></label>' +
      '<div class="row between"><button class="chip" id="castImport">选择模型</button><button class="chip" id="returnSettings">返回设置</button></div>' +
      '<input type="file" id="castInput" accept=".glb" multiple hidden><p id="castStatus" role="status"></p>' +
      heroes
        .map(
          (h, i) =>
            '<div class="row between"><b>' +
            h.name +
            '</b><span class="small">' +
            h.id +
            '.glb</span>' +
            (custom(h.id)
              ? '<span><button class="chip" id="watchCast' +
                i +
                '">实战试镜</button> <button class="chip" id="clearCast' +
                i +
                '">恢复内置</button></span>'
              : '<span class="small">' + (modern ? '写实' : '经典') + '</span>') +
            '</div>'
        )
        .join('')
  )
  const status = $('#castStatus')
  status.textContent = message
  const dirty = () => {
    castPortraits.clear()
    view.sceneKey = ''
    if (page === 'select') drawRoster()
  }
  heroes.forEach((h, i) => {
    bind('watchCast' + i, () => {
      modal.close()
      exhibition = 'duel'
      void train(2, true, h.id)
    })
    bind('clearCast' + i, () => {
      restoreSkin(h.id)
      dirty()
      castDialog('已恢复' + h.name + '的内置模型')
    })
  })
  bind('returnSettings', settings)
  const picker = $<HTMLInputElement>('#castInput')
  const slot = $<HTMLSelectElement>('#castSlot')
  slot.onchange = () => {
    picker.multiple = !slot.value
  }
  bind('castImport', () => picker.click())
  picker.onchange = async () => {
    const notes: string[] = []
    const files = Array.from(picker.files || [])
    for (const b of modal.querySelectorAll('button:not(#close)')) b.setAttribute('disabled', '')
    let loaded = 0
    for (const file of files) {
      if (!modal.open || !picker.isConnected) return
      const id = slot.value || castId(file.name)
      if (!id) {
        notes.push(file.name + ' 未匹配角色，请先指定应用角色')
        continue
      }
      status.textContent = '正在检查 ' + file.name
      try {
        await validateCast(view.scene, file)
        if (!modal.open || !picker.isConnected) return
        castFiles.set(id, file)
        loaded++
        dirty()
      } catch (err) {
        notes.push(file.name + ' ' + (err instanceof Error ? err.message : '读取失败'))
      }
    }
    if (modal.open && picker.isConnected) castDialog(['已载入 ' + loaded + ' 个模型', ...notes].join(' · '))
  }
}
function settings() {
  ensure()
  const quality = ['自动', '流畅', '高清', '极致']
  dialog(
    '游戏设置',
    '<div class="row between"><b>画质</b>' +
      quality
        .map(
          (v, i) =>
            '<button class="chip ' +
            (i === view?.quality ? 'on' : '') +
            '" id="q' +
            i +
            '">' +
            v +
            '</button>'
        )
        .join('') +
      '</div><p id="perf"></p><hr><div class="row between"><b>打击效果</b>' +
      intensities
        .map(
          (v, i) =>
            `<button class="chip ${i === view?.intensity ? 'on' : ''}" aria-pressed="${i === view?.intensity}" id="impact${i}">${v}</button>`
        )
        .join('') +
      '</div><p>轻柔关闭震屏和命中顿帧，减少闪光与火花。</p><hr>' +
      categories
        .map(
          (v, i) =>
            '<label class="row between">' +
            v +
            '<input id="volume' +
            i +
            '" aria-label="' +
            v +
            '" type="range" min="0" max="100" value="' +
            sound.levels[i] * 100 +
            '"></label>'
        )
        .join('') +
      '<div class="row between"><button class="chip" id="mutes">' +
      (sound.muted ? '开启声音' : '全部静音') +
      '</button><button class="chip" id="guide">玩法说明</button></div>' +
      (page === 'battle'
        ? '<hr><p>' +
          (mode === 'ai' ? '对局已暂停' : '好友比赛仍在进行，退出将判整场弃权') +
          '</p><div class="row between"><button class="chip" id="exit">退出对局</button>' +
          (challenge ? '<button class="chip" id="restartRing">重新挑战</button>' : '') +
          btn('continue', '继续比赛') +
          '</div>'
        : '<hr><div class="row between"><button class="chip" id="castSettings">本地角色模型</button><span class="small">' +
          heroes.filter((h) => custom(h.id)).length +
          ' / 10</span></div>')
  )
  bind('castSettings', () => castDialog())
  const perf = () =>
    put(
      'perf',
      '当前采用' +
        quality[view?.level || 1] +
        '画质' +
        (page === 'battle' ? '　' + Math.round(1000 / view.avg) + ' FPS' : '')
    )
  perf()
  intensities.forEach((_, i) =>
    bind('impact' + i, () => {
      view.intensity = i
      localStorage.duelImpact = String(i)
      settings()
    })
  )
  quality.forEach((_, i) =>
    bind('q' + i, () => {
      view.qualitySet(i)
      settings()
    })
  )
  categories.forEach((_, i) => {
    const input = $<HTMLInputElement>('#volume' + i)
    input.oninput = () => {
      sound.levels[i] = +input.value / 100
      sound.apply()
    }
  })
  bind('mutes', () => {
    mute()
    settings()
  })
  bind('guide', guide)
  bind('continue', () => modal.close())
  if (challenge) bind('restartRing', localBattle)
  bind('exit', () => {
    dialog(
      '离开比赛',
      '<p>' +
        (mode === 'friend' ? '退出将判整场弃权。' : '本场进度将结束。') +
        '</p><div class="row between"><button class="chip" id="stay">取消</button>' +
        btn('confirmExit', '确认退出') +
        '</div>'
    )
    bind('stay', () => modal.close())
    bind('confirmExit', home)
  })
}
function mute() {
  sound.muted = !sound.muted
  sound.apply()
  $('#sound').innerHTML = icon(sound.muted ? 'mute' : 'sound')
}
$('#tools').innerHTML =
  tool('sound', sound.muted ? 'mute' : 'sound', '声音') +
  tool('full', 'full', '切换全屏') +
  tool('settings', 'settings', '游戏设置')
$('#backBtn').innerHTML = icon('back')
bind('sound', mute)
bind('settings', settings)
bind('full', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await body.requestFullscreen()
  } catch {
    toast('当前浏览器不支持全屏，请横屏游玩')
  }
})
bind('backBtn', () => {
  if (page === 'select' && stage) return wave ? endlessMenu() : chapters(stage.level - 1)
  if (page === 'select' && room && locked) return home()
  if (page === 'select' && enemySelect) {
    enemySelect = false
    select()
    return
  }
  if (page === 'select' && drill >= 0) {
    home()
    practice()
    return
  }
  home()
})
document.addEventListener(
  'pointerdown',
  (e) => {
    sound.unlock()
    if ((e.target as Element).closest('button:not(.portrait):not(.phrase)')) sound.click()
  },
  { capture: true }
)
document.addEventListener('keydown', () => sound.unlock())
modal.addEventListener('close', () => {
  last = performance.now()
})
function picture() {
  back.style.backgroundImage = 'url(/art/map' + map.art + '.jpg)'
}
async function openSetup() {
  s = undefined
  enemySelect = false
  if (!ensure()) return
  route('wait')
  if (!(await asset)) return error('场景资源加载失败，请刷新重试')
  if (page === 'wait') select()
}
function select() {
  if (!ensure()) return
  route(
    'select',
    '战前整备',
    (stage || challenge ? stageName() : drill >= 0 ? '练习场' : mode === 'ai' ? '人机对战' : '好友对战') +
      (bookId === 'standard' ? '' : ' · ' + (sandbox ? '隔离试玩 · ' : '') + book.name)
  )
  slot = 0
  view.battleAngle = false
  picture()
  view.close = false
  view.rotation = 0
  demo = -Infinity
  drawRoster()
  void sound.selectVoice(enemySelect ? opponent : chosen)
}
function rosterFacing() {
  return (mode === 'ai' ? enemySelect : me === 1) ? -1 : 1
}
function drawRoster() {
  const h = enemySelect ? opponent : chosen
  const rival = strategy(opponent.id)
  const coaches = ['chuan', 'xing', 'ilay', 'yue']
    .map((id) => heroes.find((v) => v.id === id))
    .filter((v): v is Hero => !!v)
  const school = schoolOf(h.id)
  const form = school.forms[family(enemySelect ? enemyKit()[0] : kit[slot])]
  const fixed = challenge || !!stage || !!room || (drill >= 0 && drill !== 6)
  const rule = grounds[map.theme]
  const focus = document.activeElement as HTMLElement | null
  const ref = focus?.id
    ? '#' + focus.id
    : focus?.dataset.arm
      ? '[data-arm="' + focus.dataset.arm + '"]'
      : focus?.dataset.slot
        ? '[data-slot="' + focus.dataset.slot + '"]'
        : ''
  main.innerHTML =
    `
    <div id="spin" aria-label="拖动旋转角色"></div>
    <section class="person">
      <div class="kicker">${h.job}　<span style="color:${school.color}">${school.title}流</span></div><h2 class="display">${h.name}</h2>
      <button id="phrase" class="phrase" title="重播角色台词">${icon('sound')}${lines[h.baseId || h.id] || '准备就绪'}</button>
      <div class="row"><button id="zoom" class="chip">${view.close ? '全身' : '近景'}</button>
        <button id="demo" class="chip" title="重播武器招式">试招</button><button id="moveList" class="chip">招式表</button></div><div class="row"><button id="specialDemo" class="chip">专属 · ${special(h.id, family(enemySelect ? enemyKit()[0] : kit[slot])).name}</button><button id="school" class="chip" style="color:${school.color}">R · ${form.name}</button></div>
      <div class="styleBonus">${school.bonus} · 额外积攒战意</div>
    </section>
    <div class="viewTools"><div class="angles" role="group" aria-label="角色视角">
      <button id="portraitAngle" aria-pressed="${!view.battleAngle}">正面</button>
      <button id="battleAngle" aria-pressed="${view.battleAngle}">侧面</button></div><small>拖动旋转</small></div>
    <section class="roster">
      <section class="venues">
        <div class="row between"><h2><i>01</i>${fixed || drill === 6 ? '对战场景' : '首局场景'}</h2>
        ${
          room
            ? `<div class="room"><strong>${room}</strong><button class="chip" id="copy">${icon('link')} 复制邀请</button><span class="small" id="peer"></span></div>`
            : `<small>${
                challenge
                  ? '24 秒 · 每 6 秒换阵 · 双方减伤约 75%'
                  : drill === 6
                    ? map.covers?.length === 0
                      ? '本场无掩体 · 自由对练'
                      : `${rule.name} · ${rule.hint}`
                    : drill === 5
                      ? `对手 · ${opponent.name}　${enemyKit()
                          .map((w) => arms[family(w)].name)
                          .join(' / ')}`
                      : drill === 4
                        ? '满战意开局 · 按 R 或点绝技名'
                        : drill === 3
                          ? '自由连招 · 命中后接亮起的招式'
                          : fixed
                            ? '本场固定'
                            : mode === 'ai'
                              ? `电脑 · ${rival.name}　五局三胜 · 逐局换图`
                              : '五局三胜　·　逐局换图'
              }</small>`
        }</div>
        <div class="locations">${maps
          .filter((m) => !fixed || map === m)
          .map(
            (m) =>
              `<button class="venue" id="map${maps.indexOf(m)}" aria-pressed="${map === m}" ${fixed ? 'disabled' : ''} title="${m.note} ${grounds[m.theme].name} · ${grounds[m.theme].hint}" style="background-image:linear-gradient(transparent 18%,#080d1df0),url(/art/map${m.art}.jpg)"><b>${m.name}</b></button>`
          )
          .join('')}
          ${challenge ? '<div class="terrain ringRules"><b>独占金圈累计 4 秒，或击倒对手获胜</b><br>同圈停计，离圈保留。超时或同倒比独占时间。</div>' : drill === 5 ? `<div class="terrain"><div class="strategies">${coaches.map((v) => `<button class="chip" id="coach-${v.id}" aria-pressed="${strategy(v.id) === rival}">${strategy(v.id).name}</button>`).join('')}</div>${rival.hint}</div>` : fixed ? `<div class="terrain">${drill === 4 ? school.forms[family(enemySelect ? enemyKit()[0] : kit[0])].hint : drill === 3 ? linkExamples[family(kit[0])] : map.note}</div>` : ''}
        </div>
      </section>
      <section><div class="row between"><h2><i>02</i>${enemySelect ? '电脑对手' : mode === 'ai' ? '出战角色' : me === 0 ? '红方 · 房主' : '蓝方 · 好友'}</h2>
      ${adjustable() ? `<div class="difficulty" role="group" aria-label="电脑难度">${difficulties.map((d) => `<button id="difficulty${d.level}" aria-pressed="${difficulty === d}">${d.name}</button>`).join('')}</div>` : ''}
      <button id="castSwitch" title="切换写实与经典造型" class="chip">${modern ? '写实' : '经典'}造型　⇄</button></div>
      <div class="portraits">` +
    heroes
      .map(
        (v, i) =>
          '<button class="portrait ' +
          (v === h ? 'chosen' : '') +
          '" id="hero' +
          i +
          '" aria-pressed="' +
          (v === h) +
          '"><img alt="" draggable="false" src="' +
          (custom(v.id)
            ? castPortraits.get(tileKey(v.id, rosterFacing(), view.battleAngle)) || '/mark.svg'
            : (castFiles.has(v.id) ? '/performers/cards/' : '/art/cast/') +
              (view.battleAngle ? 'side/' : '') +
              (v.baseId || v.id) +
              (rosterFacing() < 0 ? '-blue' : '') +
              '.jpg') +
          '"><b>' +
          v.name +
          '</b></button>'
      )
      .join('') +
    '</div></section>' +
    loadout(kit, slot, chosen.name) +
    '<div class="row between deploy">' +
    (mode === 'ai' && !stage
      ? '<button class="chip" id="sidePick">' +
        (enemySelect ? '返回我方 · ' + chosen.name : '电脑 · ' + opponent.name + '　切换') +
        '</button>'
      : '<span class="small">' +
        (mode === 'friend' ? (room ? '阵容整场固定' : '创建后可邀请好友') : '对手 · ' + opponent.name) +
        '</span>') +
    btn(
      'fight',
      locked
        ? '等待好友'
        : room
          ? '锁定并准备'
          : mode === 'friend'
            ? '创建房间'
            : challenge
              ? '开始夺阵'
              : drill >= 0
                ? drill >= 3
                  ? drills[drill].name
                  : '开始练习'
                : '开始对战'
    ) +
    '</div></section>'
  if (adjustable())
    for (const choice of difficulties)
      bind('difficulty' + choice.level, () => {
        if (preparing || choice === difficulty) return
        difficulty = choice
        drawRoster()
      })
  if (ref) main.querySelector<HTMLElement>(ref)?.focus({ preventScroll: true })
  if (drill === 5)
    for (const v of coaches)
      bind('coach-' + v.id, () => {
        if (preparing || strategy(v.id) === rival) return
        opponent = v
        demo = -Infinity
        drawRoster()
        void sound.selectVoice(v)
      })
  if (!fixed)
    maps.forEach((m, i) =>
      bind('map' + i, () => {
        if (preparing || locked || m === map) return
        map = m
        picture()
        drawRoster()
      })
    )
  const spin = $('#spin')
  spin.onpointerdown = (e) => {
    drag = e.clientX
    spin.setPointerCapture(e.pointerId)
  }
  spin.onpointermove = (e) => {
    if (spin.hasPointerCapture(e.pointerId)) {
      demo = -Infinity
      view.rotation += (e.clientX - drag) * 0.016
      drag = e.clientX
    }
  }
  bind('phrase', () => void sound.selectVoice(h))
  bind('moveList', () => moveList(family(enemySelect ? enemyKit()[0] : kit[slot])))
  bind('school', () => moveList(family(enemySelect ? enemyKit()[0] : kit[slot])))
  const align = (side: boolean) => {
    view.battleAngle = side
    view.rotation = 0
    demo = -Infinity
    drawRoster()
  }
  bind('castSwitch', () => {
    setRoster(!modern)
    try {
      localStorage.setItem('duelCast', modern ? 'modern' : 'classic')
    } catch {}
    view.sceneKey = ''
    align(view.battleAngle)
  })
  bind('portraitAngle', () => align(false))
  bind('battleAngle', () => align(true))
  bind('zoom', () => {
    demo = -Infinity
    view.close = !view.close
    drawRoster()
  })
  bind('specialDemo', () => {
    demoSpecial = true
    demo = performance.now()
    view.rotation = 0
    drawRoster()
  })
  bind('demo', () => {
    demoSpecial = false
    demo = performance.now()
    view.rotation = 0
    drawRoster()
  })
  heroes.forEach((v, i) =>
    bind('hero' + i, () => {
      if (preparing) return
      if (locked) return toast('角色已锁定，整场比赛保留')
      if (enemySelect) opponent = v
      else chosen = v
      demo = -Infinity
      view.rotation = 0
      drawRoster()
      void sound.selectVoice(v)
    })
  )
  bind('copy', copyInvite)
  peerText()
  equip()
  if (locked)
    main.querySelectorAll<HTMLButtonElement>('[data-arm],#fight').forEach((b) => (b.disabled = true))
}
function peerText() {
  if (!$('#peer')) return
  const peer = players[1 - me]
  put('peer', !peer?.online ? '等待好友加入' : peer.id ? '对方已准备' : '对方选角中')
}
let demoFrame: number | undefined
function preview(now: number) {
  const h = enemySelect ? opponent : chosen,
    equipment: Kit = enemySelect ? enemyKit() : [kit[slot], kit[1 - slot]],
    p = fighter(map, h.id, rosterFacing(), equipment)
  p.x = p.y = 0
  p.angle = 11
  if (view.loadingCast && Number.isFinite(demo)) demo = Math.max(now, demo)
  const timing = gearOf(p)
  const clock = (now - demo) * 0.06,
    begin = timing.focus - 9,
    hold = 18 / timing.slow
  const t =
    demoFrame ??
    (clock < begin ? clock : clock < begin + hold ? begin + (clock - begin) * timing.slow : clock - hold + 18)
  const { blend, flight, progress } = rehearse(p, t, demoSpecial)
  view.focusFrame = t
  view.preview(p, now * 0.06, map, undefined, view.battleAngle, blend, flight)
  if (progress < 1 && view.loadingCast) demo = now
  const status = $('#demo')
  if (status) {
    const label =
      progress < 1 ? (demoSpecial ? '专属演示' : demonstration[p.weapon]) : '试招 · ' + gearOf(p).name
    if (status.textContent !== label) status.textContent = label
    status.style.setProperty('--play', progress < 1 ? progress * 100 + '%' : '0%')
  }
  if (custom(h.id)) {
    const thumb = castPortraits.get(tileKey(h.id, p.d, view.battleAngle))
    const img = $<HTMLImageElement>('#hero' + heroes.indexOf(h) + ' img')
    if (thumb && img && img.getAttribute('src') !== thumb) img.src = thumb
  }
}
async function prepareMap() {
  const img = new Image()
  img.src = '/art/map' + map.art + '.jpg'
  try {
    await img.decode()
    return true
  } catch {
    return false
  }
}
async function copyInvite() {
  try {
    await navigator.clipboard.writeText(invite)
    toast('已复制邀请链接，请在同一局域网打开')
  } catch {
    dialog(
      '邀请好友',
      '<p>同一局域网内打开下方链接</p><input id="invite" style="width:100%;user-select:text" readonly>'
    )
    const el = $<HTMLInputElement>('#invite')
    el.value = invite
    el.select()
  }
}
function send(o: unknown) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(o))
}
function error(msg: string) {
  const old = ws
  ws = undefined
  old?.close()
  route('error')
  main.innerHTML =
    '<div class="panel"><h2>暂时无法进入</h2><p id="err"></p><div class="row between"><button class="chip" id="home">返回首页</button>' +
    btn('retry', '重新加载') +
    '</div></div>'
  $('#err').textContent = msg
  bind('home', home)
  bind('retry', () => location.reload())
}
async function connect(id: string, rejoin = false) {
  mode = 'friend'
  if (!rejoin) {
    route('wait')
    main.innerHTML = '<div class="panel"><h2>正在连接房间…</h2><p>请确认两台设备连接同一局域网</p></div>'
    token = id ? sessionStorage.getItem('seat-' + id) || '' : ''
  }
  const cfg = await config
  if (!rejoin && page !== 'wait') return
  if (cfg?.version !== version) return error(restartHint)
  if (id && !rejoin) {
    try {
      const info = await readService<{ id?: string }>('/room-book/' + id, '无法读取房间版本')
      if (!info.id) return error('房间已关闭或邀请已过期')
      await useBook(info.id)
    } catch {
      return error('无法加载邀请对应的资源，请重试')
    }
  }
  if (!rejoin && page !== 'wait') return
  if (!(await asset)) return error('资源版本不匹配，请重新加载')
  const conn = (ws = new WebSocket(
    cfg.ws || (location.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + location.host + '/play'
  ))
  const timeout = setTimeout(() => {
    if (conn.readyState === 0) conn.close()
  }, 4000)
  conn.onopen = () => {
    clearTimeout(timeout)
    send({ type: 'join', bookId, room: id, version, token, map: map.id })
  }
  conn.onmessage = (e) => {
    if (conn !== ws || page === 'over') return
    const data = JSON.parse(e.data)
    if (data.type === 'error') return error(data.msg)
    if (data.type === 'seat') {
      room = data.room
      token = data.token
      me = data.i
      disconnected = 0
      sessionStorage.setItem('seat-' + room, token)
      const base = ['localhost', '127.0.0.1', '::1'].includes(location.hostname) ? data.lan : location.origin
      invite = base + '/?room=' + room
      history.replaceState({}, '', '/?room=' + room)
      return
    }
    if (data.type !== 'state') return
    if (data.bookId !== bookId) return error('内容版本不匹配')
    if ((data.pause && !pause) || (data.resume && !resume)) reset()
    players = data.players
    map = arena(data.map)
    pause = data.pause
    resume = data.resume
    if (data.s) {
      const prev = s
      data.s.scars ??= prev?.scars ?? []
      s = data.s
      received = performance.now()
      if (
        data.s.phase === 'count' &&
        page === 'battle' &&
        (prev?.round !== data.s.round || prev?.sd !== data.s.sd)
      )
        reset()
      if (data.tape) tape = data.tape
      if (page !== 'battle' && page !== 'over') battle()
      if (prev?.phase === 'count' && data.s.phase === 'fight') lastSend = 0
      if (data.s.phase === 'over' && page !== 'over') finish()
      return
    }
    locked = !!players[me]?.id
    if (locked) chosen = actor(players[me].id)
    if (page === 'select' && rejoin && !locked) {
      drawRoster()
      rejoin = false
      return
    }
    if (page === 'wait') {
      if (!locked && me === 1) chosen = heroes.find((h) => h.theme === map.theme && h.f === (me === 0))!
      if (me === 1 && !rejoin && !inviteEntry) {
        inviteEntry = true
        picture()
        main.innerHTML =
          '<div class="panel"><h2>' +
          map.name +
          '</h2><p>好友邀请你加入房间 ' +
          room +
          '</p><p>' +
          map.note +
          '</p>' +
          btn('enter', '选择角色') +
          '</div>'
        bind('enter', select)
      } else if (!inviteEntry || rejoin) select()
    } else peerText()
  }
  conn.onclose = () => {
    clearTimeout(timeout)
    if (ws !== conn || page === 'over') return
    if (!room) return error('连接失败。请检查服务状态、访问地址及两台设备是否在同一局域网。')
    reset()
    disconnected ||= Date.now()
    if (Date.now() - disconnected > 11000) return error('重连超时，请检查局域网和服务状态')
    retry = window.setTimeout(() => connect(room, true), 350)
  }
}
const keys = new Set<string>(),
  touches = new Map<number, string>()
let pointer = -1,
  aimStart = 0,
  baseAngle = 0,
  leftY = 0,
  swiped = false
function reset() {
  keys.clear()
  touches.clear()
  pointer = -1
  control = idle()
  lastSend = 0
}
function input() {
  control.move =
    Number(keys.has('KeyD') || keys.has('ArrowRight') || [...touches.values()].includes('right')) -
    Number(keys.has('KeyA') || keys.has('ArrowLeft') || [...touches.values()].includes('left'))
  return { ...control }
}
const clearPulse = () => {
  control.art = 0
  control.ultimate = false
  control.skill =
    control.swap =
    control.tap =
    control.altTap =
    control.defendTap =
    control.jump =
    control.roll =
    control.cancel =
      false
}
function pressUltimate() {
  if (!canPlay()) return
  const p = s!.p[me]
  if (p.spirit < 100) return toast(`战意 ${p.spirit} / 100 · ${schoolOf(p.id).bonus}可加速积攒`)
  if (
    control.down ||
    control.aiming ||
    p.charge ||
    p.air ||
    p.roll ||
    p.vault ||
    p.guardBreak ||
    p.guard ||
    p.action ||
    p.cd ||
    p.switching ||
    p.braceTicks
  )
    return toast('请落地收招，等武器就绪后再施展绝技')
  control.ultimate = true
  transmit()
}
function pressArt(key: number) {
  if (!canPlay() || control.aiming || control.down) return
  control.art = command(key, input().move, s!.p[me].d)
  transmit()
}
function transmit() {
  // Discard the pending release even in local mode, before the network guard.
  if (control.roll || control.swap || control.cancel || control.defend) {
    control.aiming = false
    control.skill = false
  }
  if (!room || !s || s.phase !== 'fight' || pause || disconnected) return
  send({
    type: 'input',
    round: s.round,
    sd: s.sd,
    c: resume ? { ...idle(), regrip: true, down: control.down, angle: control.angle } : input(),
    seq: ++seq,
  })
  lastSend = performance.now()
  clearPulse()
}
function canPlay() {
  return page === 'battle' && s?.phase === 'fight' && !modal.open && !pause && !resume && !disconnected
}
function canRegrip() {
  return !!(
    resume &&
    !pause &&
    !disconnected &&
    page === 'battle' &&
    s?.phase === 'fight' &&
    s.p[me].charge &&
    !s.p[me].wind &&
    !modal.open
  )
}
function bindControls() {
  const el = $('#surface')
  function angle(e: PointerEvent) {
    if (e.pointerType === 'touch') {
      control.angle = clamp(baseAngle + ((aimStart - e.clientY) * 102) / innerHeight, -32, 74)
      return
    }
    const p = s!.p[me],
      [x, y] = view.xy(...launchPoint(p))
    control.angle = clamp(
      (Math.atan2(y - e.clientY, Math.max(38, (e.clientX - x) * p.d)) * 180) / Math.PI,
      -32,
      74
    )
  }
  const onAlt = (e: PointerEvent) =>
    e.pointerType === 'touch' && document.elementsFromPoint(e.clientX, e.clientY).includes($('#alt'))
  const endAlt = () => {
    control.alt = false
    transmit()
  }
  const pressAlt = () => {
    control.alt = true
    control.altTap = true
    transmit()
  }
  el.onpointerdown = (e) => {
    if (e.button === 2 && canPlay()) {
      pressAlt()
      return
    }
    if (control.aiming || e.button || pointer >= 0 || !(canPlay() || canRegrip())) return
    pointer = e.pointerId
    el.setPointerCapture(pointer)
    aimStart = e.clientY
    baseAngle = canRegrip() ? s!.p[me].angle : control.angle
    angle(e)
    control.down = true
    control.tap = !resume
    control.cancel = false
    transmit()
  }
  el.onpointermove = (e) => {
    if (control.aiming && e.pointerType === 'mouse') {
      angle(e)
      transmit()
    }
    if (pointer === e.pointerId) {
      angle(e)
      $('#alt').classList.toggle('armed', onAlt(e))
    }
  }
  el.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) {
      pointer = -1
      control.down = false
      control.tap = false
      control.cancel = true
      $('#alt')?.classList.remove('armed')
      transmit()
    }
  }
  el.onpointerup = (e) => {
    if (e.button === 2) {
      endAlt()
      return
    }
    if (pointer === e.pointerId) {
      angle(e)
      if (onAlt(e)) {
        control.altTap = true
        control.tap = false
      }
      $('#alt').classList.remove('armed')
      pointer = -1
      control.down = false
      transmit()
    }
  }
  el.onpointercancel = (e) => {
    if (pointer === e.pointerId) {
      pointer = -1
      control.down = false
      control.tap = false
      control.cancel = true
      $('#alt')?.classList.remove('armed')
      transmit()
    }
  }
  el.onmousedown = (e) => {
    if (e.button === 2 && canPlay() && !control.alt) pressAlt()
  }
  el.onmouseup = (e) => {
    if (e.button === 2 && control.alt) endAlt()
    if (e.button === 0 && pointer >= 0) {
      pointer = -1
      control.down = false
      transmit()
    }
  }
  const skill = $('#skill')
  let aimId = -1,
    startY = 0,
    angle0 = 0
  skill.onpointerdown = (e) => {
    if (!canPlay() || e.button || aimId !== -1 || control.aiming) return
    const p = s!.p[me]
    if (p.skillCd || p.cd || p.switching || p.roll || p.air || p.guardBreak) return toast('专属招式暂不可用')
    if (control.down) return toast('请先完成当前蓄力')
    skill.setPointerCapture(e.pointerId)
    aimId = e.pointerId
    if (special(p.id, p.weapon).projectile) {
      startY = e.clientY
      angle0 = control.angle
      control.aiming = true
    } else control.skill = true
    transmit()
  }
  skill.onpointermove = (e) => {
    if (e.pointerId === aimId && control.aiming) {
      control.angle = clamp(angle0 + ((startY - e.clientY) * 102) / innerHeight, -32, 74)
      transmit()
    }
  }
  skill.onpointerup = (e) => {
    if (e.pointerId !== aimId) return
    aimId = -1
    if (control.aiming) {
      control.aiming = false
      control.skill = true
      transmit()
    }
  }
  skill.onpointercancel = () => {
    aimId = -1
    control.aiming = control.skill = false
    control.cancel = true
    transmit()
  }
  const key = $('#alt')
  $('#artJ').onpointerdown = () => pressArt(1)
  $('#artK').onpointerdown = () => pressArt(2)
  $('#ultimate').onpointerdown = pressUltimate
  const defend = $('#defend')
  defend.onpointerdown = (e) => {
    if (!canPlay()) return
    defend.setPointerCapture(e.pointerId)
    control.defend = control.defendTap = true
    transmit()
  }
  defend.onpointerup = defend.onpointercancel = () => {
    control.defend = false
    transmit()
  }
  key.onpointerdown = (e) => {
    if (canPlay()) {
      key.setPointerCapture(e.pointerId)
      pressAlt()
    }
  }
  key.onpointerup = endAlt
  key.onpointercancel = () => {
    control.cancel = true
    control.altTap = control.alt = false
    transmit()
  }
  $('#swap').onpointerdown = () => {
    if (canPlay()) {
      control.swap = true
      transmit()
    }
  }
  for (const id of ['left', 'right', 'jump', 'roll']) {
    const b = $('#' + id)
    b.onpointerdown = (e) => {
      if (!canPlay()) return
      b.setPointerCapture(e.pointerId)
      touches.set(e.pointerId, id)
      if (id === 'jump' || id === 'roll') control[id] = true
      else {
        leftY = e.clientY
        swiped = false
      }
      transmit()
    }
    b.onpointermove = (e) => {
      if (!touches.has(e.pointerId) || swiped || !['left', 'right'].includes(id)) return
      if (Math.abs(e.clientY - leftY) > innerHeight * 0.065) {
        swiped = true
        if (e.clientY < leftY) control.jump = true
        else control.roll = true
        transmit()
      }
    }
    b.onpointercancel = b.onpointerup = (e) => {
      touches.delete(e.pointerId)
      transmit()
    }
  }
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !modal.open && page === 'battle') {
    e.preventDefault()
    settings()
    return
  }
  if (!canPlay() || e.repeat) return
  keys.add(e.code)
  if (e.code === 'KeyR') return pressUltimate()
  if (e.code === 'KeyJ' || e.code === 'KeyK') return pressArt(e.code === 'KeyJ' ? 1 : 2)
  if (e.code === 'KeyG') control.defend = control.defendTap = true
  if (e.code === 'KeyF' && !control.down && !control.aiming) {
    const p = s!.p[me]
    if (special(p.id, p.weapon).projectile) control.aiming = true
    else control.skill = true
  }
  if (e.code === 'KeyQ') control.swap = true
  if (e.code === 'KeyE') {
    control.alt = true
    control.altTap = true
  }
  if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
    e.preventDefault()
    control.jump = true
  }
  if (e.code.startsWith('Shift') || e.code === 'KeyS' || e.code === 'ArrowDown') control.roll = true
  transmit()
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyF' && control.aiming) {
    control.aiming = false
    control.skill = true
  }
  keys.delete(e.code)
  if (e.code === 'KeyE') control.alt = false
  if (e.code === 'KeyG') control.defend = false
  transmit()
})
window.addEventListener('blur', () => {
  reset()
  control.cancel = true
  transmit()
})
document.addEventListener('contextmenu', (e) => {
  if (page === 'battle') e.preventDefault()
})
function battle() {
  if (!s || !ensure()) return
  route('battle')
  view.clean()
  view.previewCuts = showDemo && !room && exhibition !== 'bow' ? loadedCuts : undefined
  reset()
  pausedFilm = false
  const params = new URLSearchParams(location.search)
  view.demonstration = showDemo && !room
  view.inspection = 'movie'
  const wanted = params.get('lens')
  const seek = Number(params.get('frame'))
  holdAt = seek >= 0.06 && seek <= 0.98 ? Math.round(REPLAY * (1 - seek)) : portraitWait
  stopForClose =
    view.demonstration &&
    (params.get('hold') === '1' || wanted === 'grip' || wanted === 'face' || holdAt !== portraitWait)
  audit.length = 0
  stamp = ''
  acc = 0
  last = performance.now()
  main.innerHTML =
    '<div id="surface"></div><div class="hud"><div class="hp" id="p0"></div><div class="round" id="round"></div><div class="hp right" id="p1"></div></div><div id="center" class="center"></div><div id="playUI"><div class="gauge"><div class="mobileNote" id="mobileNote">空白处蓄力 · 滑动瞄准</div><div class="row between"><b id="power"></b><small id="cool"></small></div><div class="life"><i id="bar"></i></div></div>' +
    '<div class="battleHelp">A / D 移动　空格 跳跃　Shift 翻滚　G 防御<br>左键攻击　右键 / E 近战　Q 换武器　F 专属<br>J / K 方向变招　R 满战意绝技</div><div class="loadBar"><div class="artKeys"><button id="ultimate"></button><button id="artJ"></button><button id="artK"></button></div><button id="skill"></button><button id="swap"></button><button id="defend"><small>防御 G</small>架枪</button><button id="alt"></button></div>' +
    '<div id="coach"></div><div id="combo"><b id="comboCount"></b><span id="comboText"></span><i id="comboClock"></i></div><div class="pad move"><button id="left" aria-label="向左">◀</button><button id="right" aria-label="向右">▶</button></div><div class="pad dodge"><button id="jump">跳跃</button><button id="roll">翻滚</button></div></div><div class="movie" id="movie"><b id="kill"></b><i id="timeline"></i><button class="chip" id="skip">跳过回放　»</button></div>'
  if (s.ring) $('.hud').classList.add('ringHud')
  if (showDemo && !room) {
    if (view.previewCuts)
      main.insertAdjacentHTML(
        'beforeend',
        '<div class="sourceCredit">Bandai Namco Research Inc.　·　挥斩动捕改编　·　CC BY-NC 4.0</div>'
      )
    $('#movie').insertAdjacentHTML(
      'beforeend',
      '<div id="filmTools"><button class="chip" id="holdFilm">暂停</button><button class="chip" id="movieLens" aria-pressed="true">电影</button><button class="chip" id="gripLens" aria-pressed="false">持械</button><button class="chip" id="faceLens" aria-pressed="false">面部</button><button class="chip" id="closeFilm">定格特写</button></div><input id="filmSeek" aria-label="回放进度" type="range" min="20" max="' +
        (REPLAY - 5) +
        '" step="1">'
    )
    bind('holdFilm', () => {
      pausedFilm = !pausedFilm
      if (pausedFilm) acc = 0
      stopForClose = false
      put('holdFilm', pausedFilm ? '继续' : '暂停')
    })
    const freeze = (wait: number, lens: View['inspection']) => {
      if (!s || s.phase !== 'replay') return
      s.wait = wait
      acc = 0
      stopForClose = false
      pausedFilm = true
      view.effects = []
      view.flash.intensity = 0
      view.progress = -1
      chooseLens(lens)
      put('holdFilm', '继续')
    }
    for (const key of ['movie', 'face', 'grip'] as const)
      bind(key + 'Lens', () => {
        if (s?.phase === 'replay') freeze(s.wait, key)
      })
    const seekBar = $<HTMLInputElement>('#filmSeek')
    seekBar.oninput = () => freeze(REPLAY - seekBar.valueAsNumber, view.inspection)
    bind('closeFilm', () => freeze(portraitWait, 'movie'))
  }
  bindControls()
  bind('skip', () => {
    if (s?.phase !== 'replay') return
    pausedFilm = false
    sound.stop()
    skipped = true
    if (!room) next(s)
  })
}
function chooseLens(lens: View['inspection']) {
  view.inspection = lens
  for (const key of ['movie', 'face', 'grip'])
    $('#' + key + 'Lens')?.setAttribute('aria-pressed', String(key === lens))
}
function hud(a: Match) {
  const movie = a.phase === 'replay' && a.wait < REPLAY - 15 && !skipped && !pause && !disconnected && !resume
  body.dataset.movie = movie ? 'yes' : 'no'
  show('playUI', !showDemo && (canRegrip() || (a.phase === 'fight' && !pause && !resume && !disconnected)))
  show('movie', movie)
  if (movie && a.last) {
    const u = view.progress
    if (view.demonstration) $<HTMLInputElement>('#filmSeek').value = String(Math.round(u * REPLAY))
    const cue =
      u < contact
        ? actor(a.p[a.last.i].id).name
        : partNames[a.last.k as keyof typeof partNames] + '命中　' + a.score.join(' : ')
    put('kill', '<span>终结回放</span>' + cue)
    $('#timeline').style.transform = 'scaleX(' + clamp((u - 0.05) / 0.95) + ')'
  }
  const p = a.p[me]
  if (a.phase === 'fight') {
    const rival = a.p[1 - me]
    const lastHit = a.events
      .filter((e) => e.i === me && e.loss && e.series && (!p.link || e.series === p.series))
      .at(-1)
    const chase = !!p.link && !p.relay && !p.air && p.lifted && rival.air
    const count = lastHit?.strikes ?? 0
    const activeCombo = !!lastHit && (p.link || (count > 1 && a.t - lastHit.t < 46))
    show('combo', !!activeCombo)
    if (lastHit && activeCombo) {
      put('comboCount', `<em>${count}</em> / ${maxStrikes} 连击`)
      const status = rival.escape
        ? '对手脱身'
        : p.pendingArt
          ? '已接招'
          : p.pendingSwap
            ? '换武器'
            : p.pendingJump
              ? '起跳追击'
              : lastHit.aerial
                ? '追击命中'
                : chase
                  ? '浮空追击'
                  : p.link
                    ? '可接招'
                    : ''
      put('comboText', `${lastHit.total} 伤害　${status}`)
      $('#comboClock').style.transform = `scaleX(${p.link / linkFrames})`
    }
    const groundOffset = command(1, input().move, p.d) - 1
    const offset = p.air || p.pendingJump ? 6 : groundOffset
    const school = schoolOf(p.id)
    const form = school.forms[p.weapon]
    const casting = p.art === ultimate
    const ready = p.spirit === 100
    const keyR = $('#ultimate')
    keyR.style.setProperty('--ink', school.color)
    keyR.classList.toggle('charged', ready || casting)
    put(
      'ultimate',
      `<small>${casting ? '施展中' : ready ? 'R · 绝技' : 'R · ' + p.spirit + '%'}</small>${form.name}`
    )
    if (a.ring) put('coach', ringHint(a, a.ring))
    else if (drill < 3 || drill === 6) {
      const m = arena(a.map),
        rule = grounds[m.theme]
      const wall = nearest(m, a.dents, p.x, p.d)
      const close = wall.height && Math.abs(wall.x - p.x) <= wall.width / 2 + 0.89
      const touch = $('#roll').offsetWidth > 0
      const strike = {
        spear: touch ? '点突刺' : 'E 突刺',
        saber: '轻斩',
        knife: touch ? '点短刺' : 'E 短刺',
        bow: '换近战武器',
      }[p.weapon]
      const vault =
        canVault(p, rival, wall, p.d) && !p.rd && (!p.action || p.connected) && !p.air && !p.guardBreak
      put('roll', vault ? '翻越' : '翻滚')
      $('#roll').classList.toggle('linkReady', !!vault)
      put(
        'coach',
        p.queued === afterBreakJump
          ? '已准备跳跃 · 收招后起跳'
          : p.queued === afterCrackVault
            ? '已准备翻越 · 途中按 J / K'
            : p.vault
              ? p.queued > 3
                ? '已接招 · 落地出招'
                : '<b>翻越中</b>　按 J / K 落地接招'
              : fieldHint(a, m.theme, me) ||
                (close && wall.wear
                  ? `<b>${rule.prop}已裂</b>　${vault ? (touch ? '点翻越 · ' : 'Shift 翻越 · ') : ''}再击触发${rule.name}`
                  : drill === 6 && wall.height
                    ? `${close ? '' : '靠近后'}${strike} · 击打${rule.prop}两次触发${rule.name}`
                    : '')
      )
    }
    if (drill === 5) {
      const riposte =
        p.weapon === 'spear' ? '按 E 或点反刺' : p.weapon === 'saber' ? '轻斩反击' : '贴身推击或短刺'
      const recent = a.events
        .filter((e) => e.i === me && a.t - e.t < 44 && (e.defense === 'parry' || e.k === 'evade'))
        .at(-1)
      put(
        'coach',
        p.opening
          ? `<b>反击机会</b>　${riposte}`
          : recent && recent.t >= tacticAt
            ? `<b>${recent.k === 'evade' ? '极限闪避' : '弹反成功'}</b>　${p.link ? '按亮起的招式追击' : '留意对手下一招'}`
            : lastTactic && a.t - tacticAt < 68
              ? `<b>${lastTactic}</b>　${advice[lastTactic]}`
              : `${strategy(rival.id).name} · ${strategy(rival.id).hint}`
      )
    }
    if (drill === 4)
      put(
        'coach',
        chase
          ? '现在跳跃 · 再按 J 或 K 追击'
          : casting
            ? form.hint
            : ready
              ? `按 R · ${form.name}　${'cuts' in form ? '近身施展' : '远程施展'}`
              : `战意恢复中 · ${Math.ceil((refillAt - a.t) / 60)} 秒`
      )
    for (const [i, key] of ['J', 'K'].entries()) {
      const weapon = p.pendingSwap ? p.spare : p.weapon
      const art = arts[weapon][offset + i]
      const busy = !!((p.pendingSwap ? p.spareCd : p.cd) && (weapon === 'spear' || 'shot' in art))
      const available = !!p.link && canLink(p, groundOffset + i + 1)
      const active = !available && !casting && p.art && (p.art - 1) % 2 === i
      const label = active ? p.tech : art.name
      put(
        'art' + key,
        `<small>${key} · ${busy ? '冷却' : directions[active ? Math.floor((p.art - 1) / 2) : offset / 2]}</small>${label}`
      )
      $('#art' + key).classList.toggle('acting', !!active)
      $('#art' + key).classList.toggle('waiting', busy)
      $('#art' + key).classList.toggle('linkReady', available)
    }
    $('#swap').classList.toggle('linkReady', !!p.link && !p.air && !p.relay && !p.pendingSwap)
    $('#jump').classList.toggle('linkReady', chase && !p.pendingSwap && !p.pendingJump)
    if (drill === 3) {
      const counter = p.weapon === 'spear' ? '按突刺反击' : p.weapon === 'saber' ? '轻斩反击' : '趁机抢攻'
      put(
        'coach',
        p.escape
          ? '脱身保护 · 拉开距离或反击'
          : rival.escape
            ? '对手脱身 · 准备防守'
            : p.link
              ? p.pendingArt
                ? '已接招'
                : p.relay || p.pendingJump || p.pendingSwap || p.air
                  ? '按金色亮框里的招式追击'
                  : chase
                    ? '跳跃接 J / K · 或换武器追击'
                    : '换方向接 J / K · 或换武器'
              : p.guardBreak
                ? p.posture
                  ? '失衡 · 等待恢复'
                  : '架势被破，恢复后拉开距离'
                : p.opening
                  ? p.queued
                    ? '已接招'
                    : counter
                  : rival.guardBreak
                    ? '对手失衡，趁机追击'
                    : rival.charge >= 23 ||
                        (rival.action && rival.strike === 'cleave' && rival.age < moves.cleave.wind)
                      ? '重斩将至 · 弹反或翻滚'
                      : p.posture < 35
                        ? '架势不足 · 后撤恢复'
                        : rival.guard
                          ? '对手防守 · 等他收刀'
                          : ready
                            ? `战意已满 · 收招后按 R ${form.name}`
                            : a.t < 360
                              ? {
                                  spear: '靠近后前 + K 挑空 · 跳跃接 K',
                                  saber: '前 + K 挑空 · 跳跃接 J',
                                  bow: '贴身后退 + K · 再按 J 射箭',
                                  knife: '前 + J 双刺 · 跳跃接 K',
                                }[p.weapon]
                              : ''
      )
    }
    show('mobileNote', a.round === 1 && !a.events.some((e) => e.i === me && e.k === 'pull'))
    const spec = arms[p.weapon],
      pct = Math.round(((p.aim || p.charge) / spec.charge) * 100)
    put(
      'swap',
      '<small>切换</small>' +
        equipment[p.kit[1 - p.slot]].name +
        (p.spareCd ? ' · ' + (p.spareCd / 60).toFixed(1) : '')
    )
    const skill = special(p.id, p.weapon),
      remaining = Math.max(p.skillCd, p.cd)
    put(
      'skill',
      '<small>' +
        (p.queued === 2
          ? '已接招'
          : remaining
            ? (remaining / 60).toFixed(1) + ' 秒'
            : p.aim
              ? '瞄准中'
              : '专属 F') +
        '</small>' +
        skill.name
    )
    $('#skill').classList.toggle('waiting', !!remaining)
    show('defend', p.weapon === 'spear')
    put('defend', '<small>防御 G</small>' + (p.cd > 5 ? '补矛中' : p.parry ? '弹反' : '架枪'))
    $('#defend').classList.toggle('acting', p.guard)
    put('alt', p.opening && p.weapon === 'spear' ? '反刺' : spec.sub)
    $('#alt').classList.toggle('acting', !!((p.guard && p.weapon === 'saber') || (p.action && !p.art)))
    put(
      'power',
      gearOf(p).name +
        ' · ' +
        (p.guardBreak
          ? p.posture
            ? '失衡'
            : '破防'
          : p.opening
            ? p.weapon === 'spear'
              ? 'E 反刺'
              : p.weapon === 'saber'
                ? '轻斩反击'
                : '抢攻'
            : p.vault
              ? '翻越'
              : p.switching
                ? '切换'
                : p.art
                  ? p.tech
                  : p.action
                    ? formName(p, moves[p.strike].name)
                    : p.guard
                      ? p.parry
                        ? '弹反'
                        : '格挡'
                      : p.cd
                        ? (p.cd / 60).toFixed(1) + 's'
                        : p.charge
                          ? p.weapon === 'saber'
                            ? p.charge >= 23
                              ? '重斩'
                              : '轻斩'
                            : pct + '% ' + Math.round(p.angle) + '°'
                          : '就绪')
    )
    put('cool', p.rd ? '翻滚 ' + (p.rd / 60).toFixed(1) + 's' : '翻滚就绪')
    $('#bar').style.width =
      (p.guard ? p.posture : p.cd ? 100 - (p.cd / Math.max(1, spec.cd)) * 100 : p.charge ? pct : 100) + '%'
  }
  const left = a.round % 2 ? 0 : 1
  const holder = a.ring && occupation(a.p, siteAt(a.ring.elapsed).x)
  for (const [j, i] of [left, 1 - left].entries()) {
    const { hp, posture, guardBreak, opening } = a.p[i]
    const fighter = a.p[i],
      school = schoolOf(fighter.id)
    const cast = a.events
      .filter((e) => e.i === i && e.ultimate && (e.k === 'pull' || e.k === 'swing') && a.t - e.t < 44)
      .at(-1)
    const bonus = a.events.filter((e) => e.i === i && e.bonus && a.t - e.t < 44).at(-1)?.bonus
    $('#p' + j).style.setProperty('--team', teams[i])
    put(
      'p' + j,
      '<div class="name">' +
        actor(a.p[i].id).name +
        ' · ' +
        gearOf(a.p[i]).name +
        '<span>' +
        (me === i ? '我方' : room ? '好友' : adjustable() ? difficulty.name : '电脑') +
        '</span>' +
        shield(fighter, !!a.ring) +
        '<em>' +
        hp +
        '</em></div><div class="life"><i style="width:' +
        hp +
        '%"></i></div><div class="life posture' +
        (posture <= 30 ? ' fragile' : '') +
        '"><i style="width:' +
        posture +
        '%"></i></div><div class="diamonds">' +
        [0, 1, 2]
          .slice(0, a.ring ? 0 : a.wins)
          .map((n) => '<i class="' + (a.score[i] > n ? 'won' : '') + '"></i>')
          .join('') +
        '<small class="stance">' +
        (a.p[i].escape
          ? '脱身保护'
          : guardBreak
            ? posture
              ? '失衡'
              : '破防'
            : opening
              ? '反击机会'
              : '架势 ' + Math.ceil(posture)) +
        '</small>' +
        `<span class="spirit" style="--ink:${school.color}"><b style="width:${fighter.spirit}%"></b></span><small class="spiritLabel" style="color:${school.color}">${fighter.spirit === 100 ? '绝技就绪' : bonus ? `${school.title} +${bonus}` : cast ? cast.tech : '战意 ' + fighter.spirit}</small>` +
        '</div>' +
        (a.ring ? meter(a.ring.held[i], holder === i) : '')
    )
  }
  put(
    'round',
    a.ring
      ? clock(a.ring)
      : a.score[left] +
          ' – ' +
          a.score[1 - left] +
          '<small>第 ' +
          a.round +
          ' 局 · ' +
          (a.sd ? '突然死亡' : stageName() || arena(a.map).name) +
          '</small>'
  )
  let msg = ''
  if (disconnected)
    msg = '尝试重连中<strong>' + Math.max(0, Math.ceil(10 - (Date.now() - disconnected) / 1000)) + '</strong>'
  else if (pause) msg = '等待好友重连<strong>' + Math.ceil(pause / 1000) + '</strong>'
  else if (resume)
    msg =
      '继续比赛<strong>' +
      Math.ceil(resume / 60) +
      '</strong>' +
      (canRegrip() ? '<small>' + (control.down ? '正在保持蓄力' : '重新按住以保持蓄力') + '</small>' : '')
  else if (a.phase === 'count')
    msg =
      (a.ring ? '独占金圈 4 秒' : a.sd ? '突然死亡 · 25 生命' : stageName() || arena(a.map).name) +
      '<strong>' +
      Math.ceil(a.wait / 48) +
      '</strong><small>你在' +
      (p.d === 1 ? '左' : '右') +
      '侧　·　' +
      actor(p.id).name +
      '</small>'
  else if (a.phase === 'replay' && !movie)
    msg =
      (a.winner === -1 ? '同时命中' : a.winner === me ? '本局获胜' : '本局失利') +
      (skipped ? '<br><small>等待本局结束</small>' : '')
  put('center', msg)
}
let endingStart = 0,
  endingFrame = 0
function renderEnding(state: Match, now: number) {
  const elapsed = clamp((now - endingStart) / 1000, 0, endingSeconds)
  endingFrame = now
  view.render(state, tape, me, now, false, elapsed)
  // During a long pan the winner enters from off screen. Reserve that side
  // from the start so the title and controls don't jump twice mid-sentence.
  if (distantFinish(state) && !state.last?.move) {
    body.dataset.ending = state.p[state.winner].x < state.p[1 - state.winner].x ? 'right' : 'scene'
    return
  }
  // The reverse angle can put the standing fighter on either side.
  const eye = view.actors[state.winner]?.eyes()
  if (!eye) return
  const [x, y] = view.xy(eye.x, eye.y, eye.z)
  if (x > -0.08 * view.width && x < 0.43 * view.width && y < 0.4 * view.height) body.dataset.ending = 'right'
  else body.dataset.ending = 'scene'
}

function finish() {
  if (!s) return
  reset()
  route('over')
  map = arena(s.map)
  if (hasFinalShot(s)) {
    view.inspection = 'movie'
    endingStart = performance.now()
    void sound.selectVoice(actor(s.p[s.winner].id), voiceCue)
    renderEnding(s, endingStart)
  } else if (s.ring) view.render(closingFrame(s, tape), tape, me, performance.now())
  else picture()
  if (s.ring) {
    const r = ringResult(s.ring, s.winner)
    resultOverlay(
      ringName + ' · ' + difficulty.name + ' · ' + r.reason,
      r.title,
      r.score,
      r.detail,
      '<button class="chip" id="home">返回首页</button><button class="chip" id="adjust">更换装备</button>' +
        btn('repeat', '再战一次', 'restart')
    )
    bind('home', home)
    bind('adjust', select)
    bind('repeat', localBattle)
    return
  }
  const won = s.winner === me
  if (drill >= 0) {
    resultOverlay(
      showDemo ? exhibitions[exhibition].title : drills[drill].name,
      showDemo
        ? '演示完成'
        : drill === 6
          ? won
            ? '破阵获胜'
            : '破阵落败'
          : drill === 3 || drill === 5
            ? won
              ? '拆招获胜'
              : '拆招落败'
            : '练习完成',
      '出招 ' + s.attacks[0] + ' 次　命中 ' + s.hits[0] + ' 次',
      drill === 6
        ? `${map.name} · ${s.fields?.length ? `触发${grounds[map.theme].name} ${s.fields.length} 次` : '未触发场景效果'}　最高 ${s.p[0].best} 连击`
        : drill === 5
          ? `${strategy(opponent.id).name} · 对手用了 ${seenTactics.size} 种战术　弹反 ${parries} 次　极限闪避 ${evades} 次`
          : drill === 3
            ? `最高 ${s.p[0].best} 连击　弹反 ${parries} 次　极限闪避 ${evades} 次`
            : map.name,
      (showDemo ? showLinks : '') +
        '<button class="chip" id="chooseDrill">其他练习</button><button class="chip" id="adjust">更换装备</button>' +
        btn('repeat', showDemo ? '重播演示' : '再练一次')
    )
    if (showDemo) bindShows()
    bind('repeat', localBattle)
    bind('adjust', () => {
      showDemo = false
      select()
    })
    bind('chooseDrill', () => {
      home()
      practice()
    })
    return
  }
  if (stage && !room) return stageResult(s, stage, won)
  resultOverlay(
    (won ? 'VICTORY' : 'DEFEAT') + (adjustable() ? ' · ' + difficulty.name : ''),
    won ? '对决胜利' : '对决落败',
    resultScore(s),
    s.forfeit
      ? won
        ? '对方离开或重连超时，整场弃权'
        : '已离开或重连超时，本场弃权'
      : '五局三胜 · 共 ' + s.round + ' 局',
    '<button class="chip" id="home">返回首页</button>' + btn('again', '再来一场', 'restart')
  )
  bind('again', () => {
    detach()
    void openSetup()
  })
  bind('home', home)
}
const portraitWait = Math.round(REPLAY * (1 - 0.798))
function run(now: number) {
  const dt = Math.min(125, now - last)
  last = now
  if (page === 'select') {
    preview(now)
    return
  }
  if (page === 'over' && s?.ring && !s.last) {
    if (!view.endingReady && !view.loadingCast) view.render(closingFrame(s, tape), tape, me, now)
    return
  }
  if (page === 'over' && s && hasFinalShot(s)) {
    // Stop rendering after the push-in. Resize or context restoration
    // redraws the last pose, without restarting the victory sequence.
    if (!view.loadingCast && !view.endingReady && now - endingFrame >= 31) renderEnding(s, now)
    return
  }
  if (page !== 'battle' || !s || (!room && modal.open)) return
  if (!room) {
    if (showDemo && pausedFilm && s.phase === 'replay') {
      if (Math.abs(view.progress - (1 - s.wait / REPLAY)) < 0.0001) return
    } else if (s.phase !== 'count' || !view.loadingCast) acc += dt
    while (acc >= 1000 / 60) {
      const t = s.t
      const commands = showDemo && drill === 2 ? practiceInput(exhibition, s) : [input(), ai(s)]
      if (debug) {
        audit.push({ t: s.t, round: s.round, sd: s.sd, inputs: commands })
        if (audit.length > 3600) audit.shift()
      }
      tick(s, commands)
      if (drill === 4 && s.phase === 'fight') {
        if (s.p[0].spirit === 100) refillAt = 0
        else if (!refillAt) refillAt = s.t + 120
        else if (s.t >= refillAt) {
          s.p[0].spirit = 100
          refillAt = 0
        }
      }
      if ((drill === 3 || drill === 5) && s.t !== t) {
        for (const e of s.events) {
          if (e.t !== s.t || e.i !== me) continue
          if (e.defense === 'parry') parries++
          if (e.k === 'evade') evades++
        }
      }
      clearPulse()
      if (s.t !== t) {
        tape.push(snapshot(s))
        if (tape.length > 155) tape.shift()
      }
      acc -= 1000 / 60
      if (stopForClose && s.phase === 'replay' && s.wait <= holdAt) {
        stopForClose = false
        const wanted = new URLSearchParams(location.search).get('lens')
        chooseLens(wanted === 'face' || wanted === 'grip' ? wanted : 'movie')
        pausedFilm = true
        put('holdFilm', '继续')
        acc = 0
        break
      }
    }
  } else if (now - lastSend > 32) transmit()
  if (s.phase === 'over') {
    finish()
    return
  }
  const st = s.round + '/' + s.sd
  if (stamp !== st) {
    stamp = st
    skipped = false
    reset()
    sound.stop()
    sound.ambience(arena(s.map).art)
    if (s.phase === 'count') tape = []
    const img = new Image()
    img.src = '/art/map' + maps[(maps.indexOf(arena(s.map)) + 1) % maps.length].art + '.jpg'
  }
  view.cost(dt, now)
  let drawState = room && canPlay() ? predict(s, me, input(), now - received) : s
  if (s.phase === 'replay' && !pause && !resume && !disconnected && !skipped && s.wait < REPLAY - 15) {
    const tickFraction = room ? clamp((now - received) * 0.06, 0, 2) : clamp(acc * 0.06)
    drawState = { ...s, wait: Math.max(0, s.wait - tickFraction) }
  }
  view.render(drawState, tape, me, now, skipped)
  hud(s)
}
// Fixed-rate visual QA of a local practice match. The same loop, fighter
// inputs and renderer run with a manually advanced clock in this mode.
const frames = debug && new URLSearchParams(location.search).get('debug') === 'frames'
function loop(now: number) {
  if (
    frames &&
    page === 'battle' &&
    (showDemo || drill >= 3 || challenge) &&
    !room &&
    view.actors.length &&
    !view.loadingCast &&
    (s?.phase !== 'count' || view.scene.isReady())
  ) {
    requestAnimationFrame(loop)
    return
  }
  try {
    run(now)
  } catch (e) {
    console.error(e)
    error('画面载入遇到问题，请刷新重试。')
    return
  }
  requestAnimationFrame(loop)
}
if (debug)
  Object.assign(window, {
    duel: {
      rehearse(tick?: number) {
        if (!frames || page !== 'select') return false
        demoFrame = tick
        preview(performance.now())
        return true
      },
      advance(ticks = 1) {
        if (
          !frames ||
          (!showDemo && drill < 3 && !challenge) ||
          room ||
          page !== 'battle' ||
          !Number.isInteger(ticks) ||
          ticks < 1 ||
          ticks > 6
        )
          return false
        run(last + (ticks * 1000) / 60)
        return true
      },
      // Card renders use the production rig, portrait material and preview
      // camera. A deterministic simulation time removes speech and blinking.
      renderCard(index: number, facing = 1, rotation = 0, hold = 0, side = view.battleAngle) {
        const h = heroes[index],
          p = fighter(map, h.id, facing)
        p.x = p.y = 0
        p.angle = 11
        p.charge = hold
        view.close = true
        view.rotation = facing * rotation
        view.preview(p, 1, map, 0, side)
        return [h.id, h.name]
      },
      cards: castPortraits,
      async renderRoster(index: number, d: number, side: boolean) {
        if (!ensure() || !(await asset) || page !== 'home') throw Error('请从首页渲染')
        const key = tileKey(heroes[index].id, d, side)
        castPortraits.delete(key)
        const deadline = performance.now() + 10000
        do {
          this.renderCard(index, d, 0, 0, side)
          if (castPortraits.has(key)) return castPortraits.get(key)!
          await new Promise(requestAnimationFrame)
        } while (performance.now() < deadline)
        throw Error('无法生成头像 ' + key)
      },
      get audit() {
        return audit
      },
      get state() {
        return s
      },
      get view() {
        return view
      },
      get sound() {
        return sound
      },
      get input() {
        return control
      },
      get seat() {
        return me
      },
      get socket() {
        return ws
      },
    },
  })
async function boot() {
  const requested = qs.get('room')
  if (sandbox) {
    const draft = JSON.parse(sessionStorage.getItem('rehearsal') || 'null')
    if (!draft) throw Error('请从编辑器打开试玩')
    await useBook('sandbox', draft.book)
    chosen = actor(draft.hero)
    kit = draft.kit
    map = arena(draft.map)
    opponent = actor(draft.opponent)
    if (!ensure() || !(await asset)) return
    if (draft.level) return chooseStage(levels.find((l) => l.id === draft.level)!)
    mode = 'ai'
    return select()
  }
  if (!requested && !qs.has('showcase') && !qs.has('trial')) {
    const { id, fallback } = await homeBook()
    await useBook(id)
    if (fallback) toast('版本列表暂不可用，已加载内置正式版，可继续单机游玩')
  }

  if (requested && /^[A-F0-9]{8}$/.test(requested)) connect(requested)
  else {
    home()
    const trial = Number(new URLSearchParams(location.search).get('trial'))
    const name = new URLSearchParams(location.search).get('showcase')
    if (!trial && name !== null) {
      exhibition = name === 'bow' || name === 'duel' ? name : 'quick'
      void train(2, true)
    }
    if ([1, 2, 5].includes(trial)) void train([1, 2, 5].indexOf(trial))
    if (trial === 8) void train(3)
    if (trial === 9) void train(4)
    if (trial === 10) void train(5)
    if (trial === 11) void train(6)
    if (trial === 12) challengeSetup()
    if (trial === 4) chapters()
    if (trial === 7) {
      mode = 'ai'
      if (ensure())
        void asset.then((ready) => {
          if (ready && page === 'home') select()
        })
    }
    if (trial === 3 || trial === 6) {
      mode = trial === 3 ? 'ai' : 'friend'
      void openSetup()
    }
  }
}
void boot().catch((e) => error(e.message))
requestAnimationFrame(loop)
