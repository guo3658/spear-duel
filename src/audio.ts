import { Hero, Arena, actor, clamp } from './catalog'
import { Cue, Match } from './game'
const files = [
  'spear',
  'steps',
  'breath',
  'places',
  'air',
  'strike',
  'cloth',
  'crash',
  'flight',
  'clang',
  'draw',
  'thump',
  'release',
  'slash',
  'equip',
]
export const lines: Record<string, string> = {
  qinghe: '我来试试。',
  yue: '行，换我上。',
  ilay: '这里交给我。',
  xing: '走啊，跟上我。',
  lan: '别紧张，有我呢。',
  chuan: '来，过两招。',
  kane: '准备好了，来吧。',
  lorn: '我来守这边。',
  shuo: '让我试一把。',
  duo: '来，搭把手。',
}
export const victoryLines: Record<string, string> = {
  qinghe: '你这招，差点就赢了。',
  yue: '漂亮！这回稳了！',
  ilay: '终于，守住了。',
  xing: '嘿，还是我快吧？',
  lan: '赢了！你没事吧？',
  chuan: '好身手，承让了。',
  kane: '痛快！再来一场！',
  lorn: '这回，咱们守住了。',
  shuo: '哈，手感正好！',
  duo: '好！收工，回家！',
}
// breath.wav: two one-second slots per speaker, effort then impact.
// Workshop books can reorder heroes or change their visual style.
const speakers = ['qinghe', 'yue', 'ilay', 'xing', 'lan', 'chuan', 'kane', 'lorn', 'shuo', 'duo']
export const categories = ['战斗', '人物', '环境', '界面']
class Sound {
  ctx?: AudioContext
  buffers: AudioBuffer[] = []
  buses: GainNode[] = []
  master?: GainNode
  live = new Set<AudioBufferSourceNode>()
  ambient?: AudioBufferSourceNode
  voice?: AudioBufferSourceNode
  selection = 0
  active = ''
  startAt = 0
  amplitude: number[] = []
  phrases = new Map<string, Promise<AudioBuffer>>()
  silenceSpeech() {
    this.selection++
    this.voice?.stop()
    this.voice = undefined
    this.active = ''
  }
  async selectVoice(h: Hero, victoryDelay?: number) {
    this.silenceSpeech()
    const id = h.baseId || h.id
    const victory = victoryDelay !== undefined
    const voice = (victory ? '/victory/' : '/voices/') + id + '.wav'
    const cue = performance.now() + (victoryDelay ?? 0) * 1000
    if (!this.ctx || !(victory ? victoryLines : lines)[id] || this.muted) return
    const token = this.selection,
      ctx = this.ctx
    if (!this.phrases.has(voice)) {
      this.phrases.set(
        voice,
        fetch(voice)
          .then((r) => r.arrayBuffer())
          .then((b) => ctx.decodeAudioData(b))
      )
    }
    try {
      const clip = await this.phrases.get(voice)!
      if (victory) {
        const wait = cue - performance.now()
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
        // The round may have been dismissed or suspended during loading.
        if (performance.now() - cue > 550 || document.hidden) return
      }
      if (token !== this.selection || this.muted) return
      const pcm = clip.getChannelData(0),
        step = Math.round(clip.sampleRate / 30)
      let total = 0,
        count = 0
      this.amplitude = []
      for (let i = 0; i < pcm.length; i += step) {
        let energy = 0
        for (let j = i; j < Math.min(pcm.length, i + step); j++) energy += pcm[j] * pcm[j]
        const rms = Math.sqrt(energy / step)
        this.amplitude.push(rms)
        if (rms > 0.01) {
          total += energy
          count += step
        }
      }
      const gain = clamp(0.132 / Math.sqrt(total / Math.max(1, count)), 0.55, 2.6)
      this.amplitude = this.amplitude.map((a) => clamp(a * gain * 6))
      this.buffers[files.length] = clip
      this.active = h.id
      this.startAt = ctx.currentTime
      this.voice = this.play(files.length, 0, clip.duration, gain, 1, 0, 1)
      this.voice?.addEventListener('ended', () => {
        if (token === this.selection) this.active = ''
      })
    } catch {
      this.phrases.delete(voice)
      if (token === this.selection) console.warn('角色语音未加载')
    }
  }
  mouth(id: string) {
    if (this.active !== id || !this.ctx || this.muted || !this.levels[1]) return 0
    const offset = (this.ctx.currentTime - this.startAt) * 30,
      index = Math.floor(offset)
    const p = (k: number) => this.amplitude[k] || 0
    return p(index - 1) * 0.17 + p(index) * 0.55 + p(index + 1) * 0.28
  }
  flights = new Map<number, AudioBufferSourceNode>()
  flight = 0
  impact = 0
  step = 0
  scene = -1
  muted = localStorage.duelMute === '1'
  levels: number[] = JSON.parse(localStorage.duelVolume || '[0.82,0.66,0.48,0.65]')
  loaded?: Promise<void>
  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext()),
        out = ctx.createDynamicsCompressor()
      out.connect(ctx.destination)
      this.master = ctx.createGain()
      this.master.connect(out)
      this.buses = categories.map(() => {
        const g = ctx.createGain()
        g.connect(this.master!)
        return g
      })
      this.apply()
      this.loaded = Promise.all(
        files.map(async (n, i) => {
          const r = await fetch('/sound/' + n + '.wav')
          this.buffers[i] = await ctx.decodeAudioData(await r.arrayBuffer())
        })
      )
        .then(() => this.ambience(this.scene, true))
        .catch(() => {
          console.warn('音效载入失败')
        })
    }
    if (this.ctx.state !== 'running') void this.ctx.resume()
  }
  apply() {
    if (this.muted) this.silenceSpeech()
    localStorage.duelVolume = JSON.stringify(this.levels)
    localStorage.duelMute = this.muted ? '1' : '0'
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.86
    this.buses.forEach((b, i) => (b.gain.value = this.levels[i]))
  }
  play(
    n: number,
    start: number,
    len: number,
    gain: number,
    rate = 1,
    x = 0,
    group = 0,
    loop = false,
    to = x
  ) {
    const c = this.ctx
    if (!c || !this.buffers[n]) return
    const src = c.createBufferSource(),
      vol = c.createGain(),
      pan = c.createStereoPanner()
    src.buffer = this.buffers[n]
    src.playbackRate.value = rate
    vol.gain.value = gain
    pan.pan.value = clamp(x / 8, -0.94, 0.94)
    src.connect(vol).connect(pan).connect(this.buses[group])
    const t = c.currentTime
    if (x !== to) {
      pan.pan.setValueAtTime(pan.pan.value, t)
      pan.pan.linearRampToValueAtTime(clamp(to / 8, -0.94, 0.94), t + len / rate)
    }
    if (loop) {
      src.loop = true
      src.loopStart = start
      src.loopEnd = start + len
      src.start(t, start)
    } else {
      vol.gain.setValueAtTime(0, t)
      vol.gain.linearRampToValueAtTime(gain, t + 0.004)
      // Dialogue has its own release. Fading the final fifth swallows syllables.
      const fade = n === files.length ? Math.min(0.018, len * 0.21) : len * 0.21
      vol.gain.setValueAtTime(gain, t + (len - fade) / rate)
      vol.gain.linearRampToValueAtTime(0, t + len / rate)
      src.start(t, start, len)
      this.live.add(src)
      src.onended = () => this.live.delete(src)
    }
    return src
  }
  stop() {
    this.silenceSpeech()
    for (const s of this.live) s.stop()
    this.live.clear()
    this.flights.clear()
    if (this.ctx && this.buses[2]) {
      this.buses[2].gain.cancelScheduledValues(this.ctx.currentTime)
      this.buses[2].gain.setTargetAtTime(this.levels[2], this.ctx.currentTime, 0.06)
    }
  }
  ambience(i: number, force = false) {
    if (this.scene === i && !force) return
    this.scene = i
    this.ambient?.stop()
    if (i >= 0)
      this.ambient = this.play(
        3,
        [7.55, 1.7, 13.1, 19.16, 24.39][i],
        [4.19, 4.03, 4.46, 4.64, 5.38][i],
        [2.2, 23, 1.35, 4.6, 3.7][i],
        1,
        0,
        2,
        true
      )
  }
  prepare(x: number) {
    this.play(10, 0.07, 0.953, 0.61, 0.76, x, 1)
    this.play(6, 0.13, 0.502, 0.36, 0.63, x, 1)
  }
  click() {
    this.play(0, 7.955, 0.24, 0.42, 1.34, 0, 3)
  }
  exert(h: Hero, x = 0, impact = false) {
    const speaker = speakers.indexOf(h.baseId || h.id)
    if (speaker < 0) return
    this.play(2, 2 * speaker + Number(impact), 0.92, impact ? 0.65 : 0.74, 1, x, 1)
  }
  cue(e: Cue, m: Arena, s: Match, slow = false) {
    const { x, k, i } = e,
      h = actor(s.p[i].id),
      victim = actor(s.p[1 - i].id),
      v = slow ? 0.69 : 0.94 + Math.random() * 0.12
    const fx = (t: number, gain: number, rate = 1, len = 0.43, n = 0, group = 0) =>
      this.play(n, t, len, gain, v * rate, x, group)
    if (e.shot && k !== 'throw' && k !== 'near' && k !== 'evade') {
      const src = this.flights.get(e.shot)
      if (src) {
        src.stop()
        this.flights.delete(e.shot)
      }
    }
    if (e.broken || k === 'break') fx(0.07, 0.92, 0.56, 0.51, 14)
    if (e.release) fx(0.34, 0.9, 0.73, 0.48, 13)
    else if (e.aerial || e.launch) fx(0.34, 0.79, e.launch ? 1.23 : 1.48, 0.28, 13)
    switch (k) {
      case 'evade':
        fx(0.34, 0.82, 1.32, 0.43, 13)
        break
      case 'break':
        break
      case 'swap':
        fx(0.05, 0.82, 1, 0.31, 14)
        break
      case 'vault':
        fx(10.3, 0.76, 1.06, 0.61, 1, 1)
        break
      case 'block':
        fx(0.279, 1.1, e.defense === 'parry' ? 1.42 : e.defense ? 0.82 : 1.07, 0.82, 9)
        fx(0.07, 0.57, 0.76, 0.31, 14)
        break
      case 'swing':
        fx(
          0.34,
          e.move === 'cleave' ? 1.32 : 0.93,
          e.move === 'stab' ? 1.48 : e.move === 'cleave' ? 0.79 : 1,
          0.55,
          13
        )
        if (e.move === 'slash' || e.move === 'cleave') this.exert(h, x)
        break
      case 'pull':
        if (e.weapon && e.weapon !== 'spear') {
          fx(10.28, 0.52, 1, 0.35, 1, 1)
          break
        }
        fx(0.262, 0.61, 0.96, 0.71, 10, 1)
        fx(10.14, 1.3, 0.77, 0.55)
        fx(6.99, 0.48, 0.78, 0.4)
        break
      case 'step':
      case 'land': {
        const impact = k === 'land' ? 0.34 : 0.116
        const steps =
          m.material === 'metal'
            ? [3.955, 4.454, 4.955]
            : m.material === 'stone'
              ? [0.965, 1.954, 2.945]
              : [5.46, 5.964, 6.46]
        fx(steps[this.step++ % 3], impact, m.material === 'rubber' ? 1.16 : 0.97, 0.39, 1, 1)
        if (m.theme === 'dock') fx(1.96, 0.32, 1.29)
        break
      }
      case 'jump':
        fx(0.104, 0.61, 0.74)
        break
      case 'roll':
        fx(10.36, 1.17, 0.76, 0.59, 1, 1)
        fx(1.98, 0.46, 0.71)
        break
      case 'throw': {
        if (e.weapon === 'bow') {
          fx(0.26, 1.18, 1, 0.58, 12)
          fx(0.18, 0.48, 1.4, 0.45, 8)
          break
        }
        if (e.weapon === 'knife') {
          fx(0.36, 0.82, 1.54, 0.41, 13)
          fx(0.08, 0.43, 1.24, 0.21, 14)
          break
        }
        this.exert(h, x)
        const air = this.flight++ % 3,
          b = s.shots.find((b) => b.id === e.shot)
        const speed = b ? clamp(Math.hypot(b.vx, b.vy) / 18, 0.66, 1.16) : 1
        const draft = this.play(
          8,
          0.205,
          slow ? 1.96 : 1.41,
          slow ? 0.78 : 0.39,
          slow ? 0.82 : 1.23 * speed,
          x,
          0,
          false,
          x + 11 * s.p[i].d
        )
        if (draft && e.shot) {
          this.flights.set(e.shot, draft)
          draft.addEventListener('ended', () => {
            if (this.flights.get(e.shot!) === draft) this.flights.delete(e.shot!)
          })
        }
        fx(3.324, 0.66, 1.08, 0.28, 6)
        this.play(
          air === 2 ? 0 : 4,
          [0.305, 2.245, 0.114][air],
          0.49,
          [0.85, 1.1, 1.48][air] * speed,
          v * speed,
          x,
          0,
          false,
          x + 7 * s.p[i].d
        )
        fx(10.379, 0.61, 1.31, 0.57, 1)
        fx(1.112, 0.53, 1.09, 0.32, 6)
        break
      }
      case 'near':
        this.play(4, 2.247, 0.4, 1.22, 1.39 * v, x + 2 * s.p[i].d, 0, false, x - 5 * s.p[i].d)
        break
      case 'prop':
        if (m.theme === 'dock') fx(1.95, 0.94, 0.8, 0.66)
        if (m.theme === 'ink' || m.theme === 'sky') fx(0.055, 0.79, 0.76, 0.86, 7)
        fx(0.064, 0.61, 1.08, 1.1, 11)
        fx(0.279, 1.31, m.material === 'stone' ? 0.75 : 1.18, 0.76, 9)
        fx(1.952, 0.84, 0.81)
        break
      case 'earth':
        if (m.material === 'metal') {
          fx(0.275, 1.34, 0.93, 0.87, 9)
          fx(e.id % 2 ? 3.966 : 4.963, 0.67, 0.88)
          fx(1.96, 0.77, 0.83)
        } else if (m.material === 'stone') {
          fx(0.956, 0.79, 0.94)
          fx(1.952, 0.83, 0.85)
        } else fx(5.967, 0.78, 0.79)
        break
      default:
        this.exert(victim, x, true)
        const armored = victim.theme === 'sky' || victim.theme === 'city'
        const weight = k === 'head' ? 1 : k === 'body' ? 0.93 : 0.57
        fx(armored ? 0.064 : 0.085, weight * (armored ? 0.52 : 0.82), k === 'head' ? 1.02 : 0.86, 0.51, 11)
        if (armored) fx(0.279, 1.77, 1.08, 1.15, 9)
        if (!s.p[1 - i].hp && e.id === s.last?.id)
          this.play(7, 0, slow ? 1.073 : 0.44, slow ? 0.75 : 0.53, slow ? 0.92 : 1.13, x * 0.18)
        const variation = this.impact++ % 3
        fx(k === 'head' ? 2.958 : k === 'body' ? 5.966 : 6.961, 0.84, k === 'head' ? 1.24 : 0.88)
        fx(
          [0.067, 1.119, 3.32][variation],
          [0.64, 1.18, 1.02][variation] * (k === 'leg' || k === 'arm' ? 0.69 : 1),
          k === 'body' ? 0.8 : 1.02,
          0.36,
          variation ? 6 : 5
        )
        if (victim.theme === 'sky' || victim.theme === 'city') fx(3.962, 0.39, 1.17)
        if (!s.p[1 - i].hp || slow) fx(10.985, 0.47, 0.96, 1)
        if (this.ctx) {
          const t = this.ctx.currentTime,
            b = this.buses[2].gain
          b.cancelScheduledValues(t)
          b.setTargetAtTime(this.levels[2] * 0.12, t, 0.022)
          b.setTargetAtTime(this.levels[2], t + 0.29, 0.2)
        }
    }
  }
}
export const sound = new Sound()
