import { clips, boneLimit, limits, type Joint } from './choreography'
import { heroes, maps, Hero, Arena } from './catalog'
import { moves, breakers, weapons, equipment, Gear, Kit, halfWidth } from './arsenal'
import { levels } from './campaign'
import { signature, specialties, Signature } from './techniques'
import { obstacle } from './obstacle'

export type Chapter = {
  id: string
  name: string
  title: string
  hint: string
  map: string
  opponent: string
  kit: Kit
  boss: boolean
  difficulty: number
  requires: string
}
export type Book = {
  schema: 1
  name: string
  heroes: Hero[]
  maps: Arena[]
  arms: Gear[]
  skills: Record<string, Signature>
  moves: typeof moves
  breakers: typeof breakers
  levels: Chapter[]
}
export const standard = structuredClone<Book>({
  schema: 1,
  name: '正式版',
  heroes,
  maps: maps.map((m) => {
    const { width, height } = obstacle(m, 0)
    return { ...m, covers: [{ x: 0, width, height, id: 'center' }], spawns: [-5.45, 5.45] }
  }),
  arms: Object.values(equipment),
  skills: Object.fromEntries(heroes.flatMap((h) => weapons.map((w) => [h.id + '/' + w, signature(h.id, w)]))),
  moves,
  breakers,
  levels: levels.map((l, i) => ({
    id: l.id,
    name: l.name,
    title: l.title,
    hint: l.hint,
    map: l.map.id,
    opponent: l.opponent.id,
    kit: l.kit,
    difficulty: l.level,
    boss: l.boss,
    requires: i ? levels[i - 1].id : '',
  })),
})

export function verify(book: Book) {
  const check = (yes: unknown, key: string) => {
    if (!yes) throw Error(key)
  }
  const range = (n: number, min: number, max: number, label: string) =>
    check(Number.isFinite(n) && n >= min && n <= max, label + ' 应在 ' + min + ' 到 ' + max + ' 之间')
  const label = (s: string, path: string) =>
    check(
      typeof s === 'string' && s.trim().length && s.length < 81 && !/[<>"'&\\]/.test(s),
      path + ' 名称或文字无效'
    )
  check(book.schema === 1, '配置格式不兼容')
  label(book.name, '版本')
  for (const [group, list] of Object.entries({
    heroes: book.heroes,
    maps: book.maps,
    arms: book.arms,
    levels: book.levels,
  })) {
    check(Array.isArray(list) && list.length && list.length <= 128, group + ' 数量无效')
    const ids = new Set()
    for (const x of list) {
      check(
        typeof x.id === 'string' &&
          /^[a-z][a-z0-9_-]{0,38}$/.test(x.id) &&
          !Object.hasOwn(Object.prototype, x.id) &&
          !ids.has(x.id),
        group + ' 重复或无效编号 ' + x.id
      )
      ids.add(x.id)
      label(x.name, x.id)
    }
    for (const x of standard[group as 'arms']) check(ids.has(x.id), '请保留内置编号 ' + x.id)
  }
  for (const h of book.heroes) {
    check(
      standard.heroes.some((x) => x.id === (h.baseId || h.id)),
      h.id + ' 模型引用无效'
    )
    check(!h.asset || /^[a-f0-9]{64}$/.test(h.asset), h.id + ' 模型标识错误')
    label(h.job, h.id)
    range(h.style, 0, 9, h.id + ' 造型')
    for (const c of [h.skin, h.hair, h.cloth, h.trim]) check(/^#[0-9a-f]{6}$/i.test(c), h.id + ' 颜色错误')
    for (const w of weapons) {
      const key = h.id + '/' + w,
        s = book.skills[key]
      check(s, key + ' 缺招式')
      label(s.name, key)
      if (s.combo !== undefined)
        check(
          Array.isArray(s.combo) &&
            s.combo.length === 3 &&
            s.combo.every((v) => Number.isInteger(v) && v >= 1 && v <= 5),
          key + ' 连招顺序无效'
        )
      if (s.motion !== undefined) {
        check(s.motion && typeof s.motion === 'object' && !Array.isArray(s.motion), key + ' 动作配置错误')
        for (const [clip, track] of Object.entries(s.motion)) {
          check(
            clips.some((name) => name === clip) && Array.isArray(track) && track.length <= 32,
            key + ' 动作轨道错误'
          )
          let prev = 0
          for (const pose of track) {
            check(Number.isInteger(pose.at) && pose.at > prev && pose.at < 100, key + ' 姿势帧必须递增')
            prev = pose.at
            if (pose.bones !== undefined) {
              const bones = pose.bones
              check(
                bones &&
                  typeof bones === 'object' &&
                  !Array.isArray(bones) &&
                  Object.keys(bones).length <= 200,
                key + ' 骨骼列表无效'
              )
              for (const [name, delta] of Object.entries(bones)) {
                check(
                  /^[a-z0-9]{1,64}$/.test(name) &&
                    !Object.hasOwn(Object.prototype, name) &&
                    Array.isArray(delta) &&
                    delta.length === 6,
                  key + ' 骨骼参数无效'
                )
                for (let j = 0; j < 6; j++)
                  range(delta[j], -boneLimit(name, j), boneLimit(name, j), key + ' ' + name)
              }
            }
            for (const k of Object.keys(limits) as Joint[])
              range(pose[k], -limits[k], limits[k], key + ' ' + k)
          }
        }
      }
      range(s.step, -0.5, 0.5, key + ' 步法')
      range(s.arc, -0.6, 0.6, key + ' 轨迹')
      range(s.lock, 15, 600, key + ' 恢复')
      range(s.power, 0.3, 2, key + ' 力度')
      range(s.tempo, 0.65, 1.6, key + ' 时长')
      range(s.variant, 1, 5, key + ' 动作')
      check(
        Number.isInteger(s.variant) &&
          Number.isInteger(s.lock) &&
          typeof s.projectile === 'boolean' &&
          (w === 'spear' || s.projectile === (w !== 'saber')),
        key + ' 招式类型不符'
      )
    }
  }
  for (const a of book.arms) {
    if (a.impact !== undefined) {
      const f = a.impact
      check(/^#[0-9a-f]{6}$/i.test(f.color), a.id + ' 特效颜色错误')
      range(f.sparks, 0, 2, a.id + ' 火花')
      range(f.shake, 0, 1.6, a.id + ' 震感')
      range(f.duration, 0.3, 2, a.id + ' 持续时间')
    }
    if (a.lens !== undefined) {
      check(Array.isArray(a.lens) && a.lens.length <= 24, a.id + ' 运镜轨道错误')
      let prev = 0
      for (const k of a.lens) {
        check(Number.isInteger(k.at) && k.at > prev && k.at < 48, a.id + ' 运镜帧必须递增')
        prev = k.at
        range(k.zoom, 0.8, 1.65, a.id + ' 推近')
        range(k.pan, -1, 1, a.id + ' 平移')
        range(k.lift, -0.6, 0.6, a.id + ' 升降')
      }
    }
    check(
      weapons.includes(a.family) && (!weapons.some((w) => w === a.id) || a.id === a.family),
      a.id + ' 武器模板错误'
    )
    for (const key of ['grip', 'support'] as const) range(a[key], -0.12, 0.12, a.id + key)
    range(a.chain, 0, 42, a.id + ' 连招窗口')
    range(a.link, 1, 5, a.id + ' 衔接动作')
    check(Number.isInteger(a.chain) && Number.isInteger(a.link), a.id + ' 连招参数需为整数')
    range(a.body, 1, 90, a.id + ' 重斩')
    range(a.reach, 0.7, 1.25, a.id + ' 范围')
    range(a.angle, -0.5, 0.5, a.id + ' 握角')
    range(a.power, 0.2, 2, a.id + ' 伤害')
    range(a.zoom, 0.65, 2, a.id + ' 镜头')
    range(a.orbit, -0.65, 0.65, a.id + ' 环绕')
    if (a.keys !== undefined) {
      check(Array.isArray(a.keys) && a.keys.length <= 24, a.id + ' 镜头关键帧过多')
      let prev = 0
      for (const key of a.keys) {
        check(
          Number.isInteger(key.at) && key.at > prev && key.at < 150,
          a.id + ' 镜头帧必须递增且在 1–149 之间'
        )
        range(key.scale, 0.55, 1.65, a.id + ' 画幅')
        range(key.yaw, -1.4, 1.4, a.id + ' 镜头角度')
        prev = key.at
      }
    }
    range(a.flash, 0, 2, a.id + ' 闪光')
    range(a.focus, 12, 105, a.id + ' 关键帧')
    range(a.slow, 0.25, 1, a.id + ' 慢放')
  }
  for (const k of Object.keys(standard.moves) as (keyof typeof moves)[]) {
    const move = book.moves[k]
    label(move.name, k)
    check(typeof book.breakers[k] === 'boolean', k + ' 破防错误')
    for (const v of [move.wind, move.active, move.end])
      check(Number.isInteger(v) && v >= 3 && v <= 130, k + ' 时间轴错误')
    check(move.end >= move.wind + move.active + 3, k + ' 收招必须晚于有效期')
    check(
      move.damage.length === 3 && move.damage.every((n) => Number.isInteger(n) && n > 0 && n <= 90),
      k + ' 伤害错误'
    )
    range(move.reach, 0.5, 2.5, k)
    range(move.push, 0, 2, k)
  }
  for (const m of book.maps) {
    const lim = halfWidth(m)
    check(
      standard.maps.some((x) => x.art === m.art && x.theme === m.theme),
      m.id + ' 场景资源无效'
    )
    label(m.note, m.id)
    label(m.en, m.id)
    check(m.spawns?.length === 2 && m.spawns[1] - m.spawns[0] > 1.4, m.id + ' 出生点重叠')
    check(m.covers && m.covers.length <= 8, m.id + ' 掩体数量')
    for (const x of m.spawns!) range(x, -lim, lim, m.id + ' 出生点')
    for (const [i, c] of m.covers!.entries()) {
      range(c.width, 0.28, 1.1, c.id)
      range(c.height, 0.3, 1.05, c.id)
      range(c.x, -lim + 1.9, lim - 1.9, m.id + ' 掩体边界')
      check(
        /^[a-z0-9_-]+$/.test(c.id) && m.spawns!.every((x) => Math.abs(c.x - x) > c.width / 2 + 0.38),
        m.id + ' 掩体与出生点重叠'
      )
      check(
        m
          .covers!.slice(0, i)
          .every((a) => a.id !== c.id && Math.abs(a.x - c.x) > (c.width + a.width) / 2 + 1.65),
        m.id + ' 掩体重复或过近'
      )
    }
    check(
      m.terrain.length >= 2 && m.terrain[0][0] <= -lim && m.terrain.at(-1)![0] >= lim,
      m.id + ' 地面未覆盖边界'
    )
    m.terrain.forEach(([x, y], i) => {
      range(x, -40, 40, m.id)
      range(y, -4, 5, m.id)
      if (i) {
        const [a, b] = m.terrain[i - 1]
        check(x > a && Math.abs(y - b) < (x - a) * 2.0, m.id + ' 地形断层 ' + i)
      }
    })
  }
  for (const [i, l] of book.levels.entries()) {
    check(
      typeof l.boss === 'boolean' && Array.isArray(l.kit) && typeof l.requires === 'string',
      l.id + ' 关卡类型无效'
    )
    label(l.hint, l.id)
    label(l.title, l.id)
    range(l.difficulty, 1, 40, l.id)
    check(
      !l.requires || book.levels.slice(0, i).some((q) => q.id === l.requires),
      l.id + ' 前置关卡不存在或循环'
    )
    check(
      book.maps.some((m) => m.id === l.map) &&
        book.heroes.some((h) => h.id === l.opponent) &&
        l.kit.length === 2 &&
        l.kit.every((k) => book.arms.some((a) => a.id === k)),
      l.id + ' 引用失效，检查地图、对手与武器'
    )
  }
  return book
}
// Only installed on a browser or inside one synchronous simulation step.
// Async I/O, model loading and socket sends never run inside a room scope.
let active: Book | undefined
export function install(b: Book) {
  if (active === b) return
  active = b
  heroes.splice(0, heroes.length, ...b.heroes)
  maps.splice(0, maps.length, ...b.maps)
  for (const key of Object.keys(equipment)) delete equipment[key]
  for (const a of b.arms) equipment[a.id] = a
  for (const key of Object.keys(specialties)) delete specialties[key]
  for (const h of b.heroes) for (const w of weapons) specialties[h.id + '/' + w] = b.skills[h.id + '/' + w]
  for (const k of Object.keys(standard.moves) as (keyof typeof moves)[]) {
    moves[k] = b.moves[k]
    breakers[k] = b.breakers[k]
  }
  levels.splice(
    0,
    levels.length,
    ...b.levels.map((l, i) => ({
      ...l,
      level: i + 1,
      map: maps.find((m) => m.id === l.map)!,
      opponent: heroes.find((h) => h.id === l.opponent)!,
    }))
  )
}
export function inBook<T>(b: Book, fn: () => T): T {
  const old = active || standard
  if (old === b) return fn()
  try {
    install(b)
    return fn()
  } finally {
    install(old)
  }
}
