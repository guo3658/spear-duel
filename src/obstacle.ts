import { Arena, ground } from './catalog'
// A base-three digit per cover keeps legacy single-cover saves compatible.
// Both collision and rendering read the same dimensions for each damage stage.
export function obstacle(map: Arena, dents: number, index = 0) {
  const item = map.covers?.[index],
    x = item?.x ?? 0
  const base = ground(map, x)
  const wear = Math.floor(dents / 3 ** index) % 3
  const [width, height] = {
    ink: [0.38, 0.53],
    sun: [0.54, 0.62],
    sky: [0.51, 0.81],
    city: [0.61, 0.83],
    dock: [0.56, 0.65],
  }[map.theme]
  return {
    x,
    base,
    width: item?.width ?? width,
    height: (map.covers && !item ? 0 : (item?.height ?? height)) * (wear >= 2 ? 0 : wear ? 0.46 : 1),
    wear,
    index,
    id: item?.id ?? 'center',
  }
}
// Slab intersection, including grazing and a tip already inside.
export function covers(map: Arena, dents: number) {
  return Array.from({ length: map.covers?.length ?? 1 }, (_, i) => obstacle(map, dents, i))
}
export function nearest(map: Arena, dents: number, x: number, d = 0) {
  let best = Infinity,
    found
  for (let i = 0; i < (map.covers?.length ?? 1); i++) {
    const a = obstacle(map, dents, i)
    const dist = Math.abs(a.x - x) - a.width * 0.5
    if (a.height && (!d || (a.x - x) * d >= 0) && dist < best) {
      best = dist
      found = a
    }
  }
  return found ?? { ...obstacle(map, dents), height: 0 }
}
export function objectTime(map: Arena, dents: number, x: number, y: number, dx: number, dy: number) {
  let u = Infinity
  for (let i = 0; i < (map.covers?.length ?? 1); i++) {
    const obj = obstacle(map, dents, i)
    u = Math.min(u, intersect(obj, x - obj.x, y, dx, dy, map))
  }
  return u
}
function intersect(
  obj: ReturnType<typeof obstacle>,
  x: number,
  y: number,
  dx: number,
  dy: number,
  map: Arena
) {
  if (!obj.height) return Infinity
  let enter = 0,
    exit = 1
  for (const [pos, v, lo, hi] of [
    [x, dx, -obj.width * 0.5, obj.width * 0.5],
    [y, dy, obj.base - (map.theme === 'dock' ? 0.32 : 0), obj.base + obj.height],
  ]) {
    if (Math.abs(v) < 1e-10) {
      if (pos < lo || pos > hi) return Infinity
      continue
    }
    const a = (lo - pos) / v,
      b = (hi - pos) / v
    enter = Math.max(enter, Math.min(a, b))
    exit = Math.min(exit, Math.max(a, b))
    if (enter > exit) return Infinity
  }
  return enter
}
