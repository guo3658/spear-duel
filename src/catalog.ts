export const version = '3.0.0'
export type Point = [number, number]
export type Theme = 'ink' | 'sun' | 'sky' | 'city' | 'dock'
export type Cover = { id: string; x: number; width: number; height: number }
export type Arena = {
  covers?: Cover[]
  spawns?: Point
  id: string
  name: string
  en: string
  theme: Theme
  art: number
  light: string
  floor: string
  edge: string
  terrain: Point[]
  note: string
  material: 'stone' | 'metal' | 'rubber'
}
export const maps: Arena[] = [
  {
    id: 'bridge',
    name: '水墨石桥',
    en: 'INKSTONE BRIDGE',
    theme: 'ink',
    art: 0,
    light: '#fff2e2',
    floor: '#515961',
    edge: '#ead9ba',
    material: 'stone',
    terrain: [
      [-19, 0],
      [-5, 0],
      [-3, 0.74],
      [-1.3, 1.25],
      [0, 1.37],
      [1.3, 1.25],
      [3, 0.74],
      [5, 0],
      [19, 0],
    ],
    note: '拱桥中央隆起，抬高出手角度越过桥脊。',
  },
  {
    id: 'track',
    name: '暮光田径场',
    en: 'SUNSET STADIUM',
    theme: 'sun',
    art: 1,
    light: '#ffcc91',
    floor: '#a54833',
    edge: '#fff1ca',
    material: 'rubber',
    terrain: [
      [-19, 0.65],
      [-6, 0.65],
      [-3, 0],
      [3, 0],
      [5, 0.36],
      [19, 0.36],
    ],
    note: '两端坡道围住低洼跑道，抢占高处压制对手。',
  },
  {
    id: 'temple',
    name: '苍穹神殿',
    en: 'TEMPLE OF DAWN',
    theme: 'sky',
    art: 2,
    light: '#fff3be',
    floor: '#887468',
    edge: '#ffd177',
    material: 'stone',
    terrain: [
      [-19, 1.15],
      [-4.5, 1.15],
      [-2.7, 0],
      [1.2, 0],
      [2, 1.42],
      [4, 1.42],
      [5.2, 0.35],
      [19, 0.35],
    ],
    note: '两座石台高低错落，利用台沿掩护起跳。',
  },
  {
    id: 'roof',
    name: '霓虹天台',
    en: 'NEON HEIGHTS',
    theme: 'city',
    art: 3,
    light: '#baaaff',
    floor: '#222a4e',
    edge: '#56edff',
    material: 'metal',
    terrain: [
      [-19, 0.3],
      [-5, 0.3],
      [-4, 1],
      [-2, 1],
      [-1, 0.12],
      [1, 0.12],
      [2, 1],
      [4, 1],
      [5, 0.3],
      [19, 0.3],
    ],
    note: '双层屋顶遮挡低矛，注意对方从平台后跃起。',
  },
  {
    id: 'port',
    name: '雨港码头',
    en: 'RAIN HARBOR',
    theme: 'dock',
    art: 4,
    light: '#bae7ff',
    floor: '#344653',
    edge: '#ffad4b',
    material: 'metal',
    terrain: [
      [-19, 0],
      [-4, 0],
      [-2, 1.6],
      [-0.7, 1.6],
      [1, 0],
      [3, 0],
      [5, 0.8],
      [19, 0.8],
    ],
    note: '装卸坡道错位分布，越过集装箱寻找落点。',
  },
]
export type Hero = {
  baseId?: string
  asset?: string
  id: string
  name: string
  job: string
  theme: Theme
  f: boolean
  portrait: number
  skin: string
  hair: string
  cloth: string
  trim: string
  style: number
  voice: number
}
function hero(
  id: string,
  name: string,
  job: string,
  style: number,
  skin: string,
  hair: string,
  cloth: string,
  trim: string,
  voice: number
): Hero {
  return {
    id,
    name,
    job,
    theme: maps[style % 5].theme,
    f: style < 5,
    portrait: style,
    skin: '#' + skin,
    hair: '#' + hair,
    cloth: '#' + cloth,
    trim: '#' + trim,
    style,
    voice,
  }
}
export const heroes = [
  hero('qinghe', '沈青禾', '游侠', 0, 'ffd1af', '211b28', 'ab2527', 'ffcb73', 1.03),
  hero('yue', '林越', '标枪运动员', 1, 'eaa579', '422326', 'e32d32', 'fff7ed', 1.12),
  hero('ilay', '伊蕾', '守殿卫士', 2, 'f5b78a', 'e8ad57', '66345b', 'ffd58b', 0.9),
  hero('xing', '岑星', '竞速信使', 3, 'ffc5b0', 'b98aea', '3d306c', '53ffff', 1.17),
  hero('lan', '夏岚', '海上救援员', 4, 'cc8255', '181f29', 'fa6522', 'fff2b0', 0.97),
  hero('chuan', '顾川', '镖师', 5, 'e0a275', '191e29', '14616b', 'eac888', 1.06),
  hero('kane', '凯恩', '十项全能选手', 6, '86472f', '211a17', '048784', 'c2ffed', 0.97),
  hero('lorn', '洛恩', '山城卫兵', 7, 'e5a06f', 'b97637', '14407d', 'ffcb6f', 0.82),
  hero('shuo', '陆朔', '机甲技师', 8, 'e1a27e', 'd3dae8', '2a3759', 'ff8530', 1.14),
  hero('duo', '周铎', '码头吊装工', 9, 'ba7750', '61595a', 'e6a313', 'd3f7fa', 0.89),
]
export const arena = (id: string) => maps.find((m) => m.id === id)!
export const actor = (id: string) => heroes.find((h) => h.id === id)!
export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function ground(m: Arena, x: number) {
  let a = m.terrain[0]
  for (let i = 1; i < m.terrain.length; i++) {
    const b = m.terrain[i]
    if (x <= b[0]) return mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0])))
    a = b
  }
  return a[1]
}
