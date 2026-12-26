import { arms, moves } from './arsenal'
import { clamp, mix, arena, ground } from './catalog'
import { Match, Frame, REPLAY, snapshot, G, DT } from './game'
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
export const contact = 0.746,
  cut = 0.214,
  launch = 0.322
// A disconnect can also end a match, but has no closing shot.
export function hasFinalShot(s?: Match) {
  return s?.phase === 'over' && !!s.last && !s.forfeit
}

export function replayClock(s: Match, frames: Frame[]) {
  const u = 1 - s.wait / REPLAY
  const t0 = s.last!.started ?? s.events.find((e) => e.id === s.last!.shot)?.t ?? s.t - 28
  const start = Math.max(t0 - 24, frames[0]?.t ?? 0)
  const wind = Math.max(t0 - 5, start)
  const duration = Math.max(0, s.t - t0)
  // Bend time only on recorded frames. The last tenth of flight takes one sixth of the movie.
  let t = s.t
  if (u < cut) t = mix(start, wind, smooth((u - 0.047) / (cut - 0.047)))
  else if (u < launch) t = mix(wind, t0, (u - cut) / (launch - cut))
  else if (u < 0.59) t = t0 + (duration * 0.87 * (u - launch)) / (0.59 - launch)
  else if (u < contact) t = t0 + duration * (0.87 + 0.13 * (1 - (1 - (u - 0.59) / (contact - 0.59)) ** 2))
  return { start, t: Math.min(s.t, t), u, t0 }
}
export function reaction(u: number) {
  const elapsed = u - contact
  return 0.104 * smooth((elapsed - 0.013) / 0.089) + 0.896 * smooth((elapsed - 0.054) / 0.192)
}

// Blend only continuous controls. The five ticks of the wind-up end at the actual release,
// and a new projectile starts at the palm offset before its first physics step.
export function interpolate(a: Frame, b: Frame, u: number): Frame {
  if (u >= 1) return snapshot(b)
  return {
    t: mix(a.t, b.t, u),
    p: a.p.map((p, i) => {
      const q = { ...p },
        next = b.p[i]
      for (const k of [
        'x',
        'y',
        'stride',
        'angle',
        'vy',
        'run',
        'hit',
        'roll',
        'cd',
        'charge',
        'age',
        'blockPose',
        'braceTicks',
        'vault',
      ] as const)
        q[k] = mix(p[k], next[k], u)
      // Keep the loaded pose up to the cut, then finish each recovery
      // through its last fractional tick, even for a queued second strike.
      if (!p.action) q.age = p.age
      else if (p.action !== next.action)
        q.age = mix(
          p.age,
          p.recovery === 1
            ? moves[p.strike].end
            : Math.min(moves[p.strike].end, p.age + (b.t - a.t) / p.tempo),
          u
        )
      if (!p.action && next.action && p.charge) q.charge = p.charge
      // Impact is an event, never interpolate backwards into the approach.
      if (next.hit > p.hit) {
        q.hit = p.hit
        if (next.contactTick === b.t && u >= next.contactU) {
          q.shock = next.shock
          q.wound = next.wound
          q.struck = next.struck
          q.hit = 16 - (u - next.contactU)
        }
      }
      if (next.braceTicks > p.braceTicks) q.braceTicks = p.braceTicks
      if (next.wind) {
        q.wind = mix(p.wind || (p.weapon === 'knife' ? 2 : 5), next.wind, u)
        if (!p.wind && next.tech) {
          q.heldDraw = next.heldDraw
          q.tech = next.tech
          q.charge = next.charge
        }
      } else if (p.wind && next.cd === arms[p.weapon].cd) {
        q.wind = Math.max(0.00001, mix(p.wind, 0, u))
        q.cd = 0
        q.charge = p.charge
      }
      if (!p.roll && next.roll) q.roll = mix(32, next.roll, u)
      return q
    }),
    shots: a.shots.map((p) => {
      const q = b.shots.find((k) => k.id === p.id)
      return q ? { ...p, x: mix(p.x, q.x, u), y: mix(p.y, q.y, u), vy: mix(p.vy, q.vy, u) } : { ...p }
    }),
  }
}
export function replayFrame(s: Match, frames: Frame[], u: number, t: number, t0: number) {
  const hit = s.last!,
    idx = frames.findIndex((f) => f.t >= t)
  const b = frames[idx] ?? s,
    a = frames[idx - 1] ?? b
  const f = interpolate(a, b, clamp((t - a.t) / (b.t - a.t || 1)))
  const last = frames[frames.length - 2]?.shots.find((b) => b.id === hit.shot)
  let fly = f.shots.find((b) => b.id === hit.shot)
  if (!fly && last && t > s.t - 1) {
    fly = { ...last }
    f.shots.push(fly)
  }
  if (fly && t >= t0 && t < t0 + 2) {
    const v = 1 - (t - t0) * 0.5
    fly.x -= fly.vx * DT * v
    fly.y -= fly.vy * DT * v
    fly.vy += G * DT * v
  }
  if (t > s.t - 1) {
    if (fly && last) {
      fly.x = mix(last.x, hit.x, t - s.t + 1)
      fly.y = mix(last.y, hit.y, t - s.t + 1)
      fly.vy = last.vy - G * DT * (hit.u ?? 1) * (t - s.t + 1)
    }
    const victim = f.p[1 - hit.i]
    victim.hit = u < contact ? 0 : 16 * (1 - smooth((u - contact) / 0.157))
    if (u >= contact) {
      const attacker = f.p[hit.i]
      // Finish the winner's footwork on the replay copy. A projectile
      // can arrive while its owner is jumping or evading.
      if (s.winner === hit.i) {
        const land = smooth((u - contact) / 0.176)
        if (attacker.air || attacker.vault) {
          attacker.y = mix(attacker.y, ground(arena(s.map), attacker.x), land)
          attacker.vy *= 1 - land
          attacker.vault *= 1 - land
          if (land === 1) attacker.air = false
        }
        attacker.roll *= 1 - smooth((u - contact) / 0.122)
        if (!hit.move) attacker.run *= 1 - land
      }
      if (hit.move && attacker.action) {
        // Complete the recorded strike in movie time without advancing match state.
        const tail = smooth((u - contact - 0.008) / 0.206)
        attacker.age = mix(attacker.age, moves[attacker.strike].end, tail)
        attacker.run *= 1 - tail
        attacker.charge *= 1 - tail
      }
      victim.wound = s.p[1 - hit.i].wound
      victim.struck = s.p[1 - hit.i].struck
    }
  }
  return f
}
