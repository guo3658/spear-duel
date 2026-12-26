// Offline fixtures for close-up review only. Simulate one real throw into
// a low-health opponent, including obstruction, deflection and body zones.
import { create, tick, idle, REPLAY, snapshot, Frame } from '../src/game'
import { heroes, maps } from '../src/catalog'
import { writeFileSync } from 'node:fs'
const directory = process.argv[2]
for (let k = 0; k < 10; k++) {
  const side = k % 2,
    victim = 1 - side,
    slot = k % 5
  const pair = [heroes[k].id, heroes[(k + 5) % 10].id]
  if (victim === 1) pair.reverse()
  const samples = new Set<string>()
  for (const angle of [
    11, 12, 10, 9, 8, 13, 14, 15, 16, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6, -7, -8, 17, 18, 19, 20,
    21,
  ]) {
    const s = create(maps[slot].id, pair)
    const tape: Frame[] = []
    s.phase = 'fight'
    s.p[victim].hp = 1
    for (let i = 0; i < 143 && s.phase === 'fight'; i++) {
      const c = [idle(), idle()]
      c[side] = { ...idle(), angle, down: i < 59 }
      tick(s, c)
      tape.push(snapshot(s))
    }
    if (!s.last || s.last.i !== side || samples.has(s.last.k)) continue
    samples.add(s.last.k)
    writeFileSync(directory + '/' + k + '-' + s.last.k + '.json', JSON.stringify({ s, tape, REPLAY }))
  }
  console.log(k, heroes[k].name, [...samples])
}
