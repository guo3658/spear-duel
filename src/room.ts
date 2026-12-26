import { validCommand } from './arts'
import { unlink } from './links'
import { validKit, Kit, defaultKit } from './arsenal'
import { actor, arena, clamp, version } from './catalog'
import { idle, Input, Match, create, tick, Frame, snapshot } from './game'

export type Session = {
  token: string
  kit: Kit
  hero: string
  connected: boolean
  used: boolean
  deadline: number
  seq: number
  input: Input
}
export function slot(token: string): Session {
  return {
    token,
    kit: defaultKit(),
    hero: '',
    connected: true,
    used: false,
    deadline: 0,
    seq: -1,
    input: idle(),
  }
}
export class Room {
  slots: Session[] = []
  state?: Match
  tape: Frame[] = []
  resume = 0
  expires = 0
  dirty = true
  constructor(
    public id: string,
    public map: string,
    now: number,
    public bookId = 'standard'
  ) {
    this.expires = now + 900000
  }
  join(token: string, now: number) {
    const i = this.slots.findIndex((p) => p.token === token)
    if (i >= 0) {
      const p = this.slots[i]
      if (!p.connected && p.deadline && now >= p.deadline) this.expire(now)
      if (!p.connected && p.deadline && this.state && this.state.phase !== 'over') this.resume = 120
      p.connected = true
      p.deadline = 0
      p.seq = -1
      this.dirty = true
      return i
    }
    if (this.slots.length === 2 || this.state) return -1
    this.slots.push(slot(token))
    this.dirty = true
    return this.slots.length - 1
  }
  get paused() {
    return this.slots.some((p) => p.deadline > 0)
  }
  ready(i: number, hero: string, v: string, kit: Kit = defaultKit()) {
    const p = this.slots[i]
    if (!p || this.state || p.hero || !validKit(kit) || !actor(hero) || v !== version) return false
    p.hero = hero
    p.kit = [...kit]
    this.dirty = true
    if (this.slots.length === 2 && this.slots.every((q) => q.connected && q.hero))
      this.state = create(
        this.map,
        this.slots.map((q) => q.hero),
        this.slots.map((q) => q.kit)
      )
    return true
  }
  end(i: number, now: number) {
    const s = this.state
    if (s && s.phase !== 'over' && !s.score.includes(3)) {
      s.winner = 1 - i
      s.forfeit = true
      s.wait = 0
      s.phase = 'over'
      for (const p of this.slots) p.deadline = 0
      this.resume = 0
      this.expires = now + 60000
      this.dirty = true
    }
  }
  disconnect(i: number, now: number, quit = false) {
    const p = this.slots[i]
    for (const other of this.slots) other.input = { ...idle(), cancel: true }
    for (const f of this.state?.p || []) {
      unlink(f)
      f.queued = f.queueTTL = f.chain = f.aim = 0
    }
    p.connected = false
    this.dirty = true
    const s = this.state
    if (!s) {
      p.hero = ''
      if (quit) {
        if (i === 0) this.expires = now
        else this.slots.pop()
      } else p.deadline = now + 10000
      return
    }
    if (s.phase === 'over' || s.score.includes(3)) return
    if (quit || p.used) {
      this.end(i, now)
      return
    }
    p.used = true
    p.deadline = now + 10000
  }
  expire(now: number) {
    const i = this.slots.findIndex((p) => p.deadline && now >= p.deadline)
    if (i !== -1) {
      if (this.state) this.end(i, now)
      else if (i === 0) this.expires = now
      else {
        this.slots.pop()
        this.dirty = true
      }
    }
  }
  control(i: number, seq: number, round: number, sd: number, c: Input) {
    const p = this.slots[i],
      s = this.state
    if (
      !s ||
      s.phase !== 'fight' ||
      s.round !== round ||
      s.sd !== sd ||
      this.paused ||
      !Number.isSafeInteger(seq) ||
      seq <= p.seq ||
      !c ||
      !Number.isFinite(c.angle) ||
      !Number.isFinite(c.move)
    )
      return
    p.seq = seq
    if (this.resume) {
      const keep = !!c.regrip && !!s.p[i].charge && !s.p[i].wind && !!c.down && !c.cancel
      p.input = { ...idle(), angle: clamp(c.angle, -32, 74), down: keep, cancel: !keep }
      return
    }
    p.input = {
      art: validCommand(c.art) ? c.art : p.input.art,
      ultimate: c.ultimate === true || !!p.input.ultimate,
      move: Math.sign(c.move),
      angle: clamp(c.angle, -32, 74),
      down: !!c.down,
      defend: !!c.defend,
      defendTap: !!c.defendTap || !!p.input.defendTap,
      skill: !!c.skill || !!p.input.skill,
      aiming: !!c.aiming,
      alt: !!c.alt,
      altTap: !!c.altTap || !!p.input.altTap,
      swap: !!c.swap || !!p.input.swap,
      tap: !!c.tap || !!p.input.tap,
      jump: p.input.jump || !!c.jump,
      roll: p.input.roll || !!c.roll,
      cancel: !!c.cancel || (!c.down && p.input.cancel),
    }
  }
  step(now: number) {
    this.expire(now)
    const s = this.state
    if (!s || s.phase === 'over' || this.paused) return
    this.expires = now + 120000
    if (this.resume) {
      this.resume--
      return
    }
    const phase = s.phase,
      r = s.round,
      t = s.t
    tick(
      s,
      this.slots.map((p) => p.input)
    )
    for (const p of this.slots) {
      p.input.skill = p.input.tap = p.input.altTap = p.input.swap = false
      p.input.defendTap = false
      p.input.art = 0
      p.input.ultimate = false
      p.input.jump = p.input.roll = p.input.cancel = false
      if (s.round !== r) p.used = false
      if (s.phase === 'count') p.input = idle()
    }
    if (t !== s.t) {
      this.tape.push(snapshot(s))
      if (this.tape.length > 155) this.tape.shift()
    }
    if (phase !== s.phase) {
      this.dirty = true
      if (s.phase === 'count') this.tape = []
    }
  }
  packet(now: number, withTape = false) {
    const s = this.state
    return {
      type: 'state',
      bookId: this.bookId,
      room: this.id,
      map: this.map,
      players: this.slots.map((p) => ({ id: p.hero, online: p.connected })),
      pause: Math.max(0, ...this.slots.map((p) => p.deadline - now)),
      resume: this.resume,
      s,
      tape: withTape && s?.phase === 'replay' ? this.tape : undefined,
    }
  }
}
