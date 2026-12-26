import { lensAt } from './choreography'
import { sampleCamera } from './arsenal'
import { castFiles, attachCast, tileKey, castPortraits } from './cast'
import { fitContact } from './contactFrame'
import { gearOf, equipment, arms } from './arsenal'
import { edgeLight, flourish, impactPose, wake } from './weaponFX'
import { schoolOf } from './spirit'
import { cameraBeat, feedback, intensity } from './feedback'
import { siteAt, occupation } from './ring'
import { COUNT, G, launchPoint } from './game'
import {
  Engine,
  Scene,
  FreeCamera,
  Camera,
  HemisphericLight,
  DirectionalLight,
  PointLight,
  Color3,
  Color4,
  TransformNode,
  Mesh,
  ShadowGenerator,
  Vector3,
  Matrix,
} from '@babylonjs/core'
import { arena, actor, clamp, mix, ground, Hero, Point, Arena } from './catalog'
import { Match, Fighter, Frame, Shot, Cue, dmg, path, release, REPLAY, rad } from './game'
import { flightDepth, model, V, tint, spear, teams, sidearm } from './models'
import { weather } from './weather'
import { drawField } from './groundFX'
import { DamageField } from './damage'
import { nearest } from './obstacle'
import { stage } from './stage'
import { sound } from './audio'

import { direct, closeIn } from './camera'
import { celebration, distantFinish, endingSeconds, gestureFor } from './ending'
import { hasFinalShot, replayClock, replayFrame, reaction, contact, smooth } from './replay'
import { glint, collision, halo, lens } from './impact'
export const partNames = { head: '头部', body: '躯干', arm: '手臂', leg: '腿部' }
// Arrows shed their wake from the fletching. Follow the changing pitch.
function trailPoint(shot: Shot, dt: number) {
  const pt = path(shot, dt)
  if (shot.weapon === 'bow') {
    const pitch = Math.atan2(shot.vy - dt * G, shot.vx)
    pt[0] -= 0.81 * Math.cos(pitch)
    pt[1] -= 0.81 * Math.sin(pitch)
  }
  return pt
}
export class View {
  engine: Engine
  scene: Scene
  cam: FreeCamera
  sky: HemisphericLight
  sun: DirectionalLight
  rim: DirectionalLight
  flash: PointLight
  focusX = 0
  offsetY = 0
  intensity = intensity(localStorage.duelImpact)
  damage = 0
  shadow: ShadowGenerator
  fx: CanvasRenderingContext2D
  root: TransformNode
  actors: ReturnType<typeof model>[] = []
  field?: ReturnType<typeof stage>
  ruins?: DamageField
  spears: Mesh[] = []
  arrows: Mesh[] = []
  knives: Mesh[] = []
  previewCuts?: import('./combat').SlashPreview
  onCastError?: (name: string) => void
  sceneKey = ''
  width = 0
  height = 0
  span = 17
  middle = 2
  size = 1
  quality = Number(localStorage.duelQuality || 0)
  level = 2
  avg = 17
  counter = 0
  since = 0
  rotation = 0
  focusFrame = Infinity
  studio = false
  zoomScale = 1
  close = false
  battleAngle = false
  effects: { e: Cue; born: number; point?: Vector3 }[] = []
  seen = 0
  replayed = 0
  inspection: 'movie' | 'face' | 'grip' = 'movie'
  studioFall = 0
  studioYaw = 0
  studioFocus?: { slot: number; group: number }
  demonstration = false
  progress = -1
  replayT = 0
  contactPoint?: Vector3
  depth = -0.04
  constructor(
    public canvas: HTMLCanvasElement,
    public backdrop: HTMLElement,
    fx: HTMLCanvasElement
  ) {
    this.engine = new Engine(canvas, true, { alpha: true, preserveDrawingBuffer: false, stencil: true })
    this.engine.onContextRestoredObservable.add(() => {
      this.endingReady = false
    })
    const s = (this.scene = new Scene(this.engine))
    s.clearColor = new Color4(0, 0, 0, 0)
    s.skipPointerMovePicking = true
    s.autoClear = true
    const c = (this.cam = new FreeCamera('lens', V(0, 2, -20), s))
    c.minZ = 0.045
    c.maxZ = 100
    c.fov = 0.73
    this.sky = new HemisphericLight('sky', V(0.18, 1, -0.5), s)
    this.sky.intensity = 0.93
    this.sky.groundColor = new Color3(0.39, 0.39, 0.49)
    this.sun = new DirectionalLight('key', V(0.58, -0.92, 0.34), s)
    this.sun.position = V(-4, 11, -4)
    this.sun.intensity = 1.25
    this.rim = new DirectionalLight('rim', V(-0.64, -0.35, -0.9), s)
    this.rim.diffuse = tint('#ffcd92')
    this.rim.intensity = 0.76
    this.flash = new PointLight('spark', V(0, 0, -0.46), s)
    this.flash.range = 2.21
    this.flash.intensity = 0
    this.sun.shadowMinZ = 1
    this.sun.shadowMaxZ = 35
    this.shadow = new ShadowGenerator(1024, this.sun)
    this.shadow.usePercentageCloserFiltering = true
    this.shadow.bias = 0.0009
    this.shadow.normalBias = 0.014
    this.shadow.setDarkness(0.36)
    this.root = new TransformNode('world', s)
    this.fx = fx.getContext('2d')!
    this.qualitySet(this.quality)
    window.addEventListener('resize', () => this.resize())
  }
  qualitySet(q: number, level = q || 2) {
    this.quality = q
    localStorage.duelQuality = q
    this.level = level
    this.scene.shadowsEnabled = level >= 2
    this.shadow.filteringQuality = level === 3 ? 0 : 2
    this.resize()
    this.since = performance.now()
    this.counter = 0
  }
  endingReady = false
  resize() {
    this.endingReady = false
    const w = (this.width = this.canvas.clientWidth || innerWidth),
      h = (this.height = this.canvas.clientHeight || innerHeight)
    const scale = Math.min(
      devicePixelRatio,
      [1, 1, 1.45, 2][this.level],
      Math.sqrt([1, 1200000, 2700000, 4700000][this.level] / (w * h))
    )
    this.engine.setHardwareScalingLevel(1 / scale)
    this.engine.resize(true)
    this.fx.canvas.width = w * scale
    this.fx.canvas.height = h * scale
    this.fx.setTransform(scale, 0, 0, scale, 0, 0)
    this.progress = -1
    this.span = Math.max(16.65, (7.25 * w) / h)
    this.size = w / this.span
  }
  cost(dt: number, now: number) {
    if (dt > 150) return
    this.avg = this.avg * 0.95 + dt * 0.05
    if (this.quality || now - this.since < 4500) return
    if (this.avg > 26 && this.level > 1) this.counter++
    else if (this.avg < 17.7 && this.level < 3) this.counter--
    else this.counter = 0
    if (this.counter > 59 || this.counter < -520) this.qualitySet(0, this.level + (this.counter > 0 ? -1 : 1))
  }
  private pending = new Set<unknown>()
  get loadingCast() {
    return this.pending.size > 0
  }
  clean() {
    this.endingReady = false
    this.pending.clear()
    this.shadow.getShadowMap()!.renderList = []
    this.root.dispose(false, true)
    this.root = new TransformNode('world', this.scene)
    this.field = undefined
    this.ruins = undefined
    this.actors = []
    this.spears = []
    this.arrows = []
    this.knives = []
    this.sceneKey = ''
    this.focusX = this.offsetY = this.damage = this.replayT = this.flash.intensity = 0
    this.contactPoint = undefined
    this.backdrop.style.transform = ''
    this.seen = this.replayed = 0
    this.effects = []
    this.progress = -1
    this.fx.clearRect(0, 0, this.width, this.height)
  }
  configure(key: string, map: Arena, roster: Hero[], preview = false, previewTeam = 0) {
    if (this.sceneKey === key) return
    this.clean()
    this.sceneKey = key
    this.rim.diffuse = tint(preview ? '#ffdbac' : map.theme === 'city' ? '#81baff' : map.light)
    const scene = this.scene
    if (!preview) {
      this.field = stage(scene, map)
      this.ruins = new DamageField(scene, this.root, map)
      this.field.root.parent = this.root
      this.backdrop.style.backgroundImage = 'url(/art/map' + map.art + '.jpg)'
      this.sun.diffuse = tint(map.light)
      this.sky.intensity = map.theme === 'city' ? 0.83 : 0.91
    } else {
      this.sun.position.z = -4
      this.sun.direction.z = 0.72
      this.rim.direction.z = -0.9
      this.sun.diffuse = tint('#fff0db')
      this.sky.intensity = 0.81
    }
    roster.forEach((h, i) => {
      const guy = model(scene, this.root, h, preview ? previewTeam : i)
      if (preview) {
        this.spears.push(spear(scene, this.root, previewTeam, h))
        this.arrows.push(sidearm(scene, this.root, 'arrow', previewTeam))
        this.knives.push(sidearm(scene, this.root, 'knife', previewTeam))
      }
      if (!preview) guy.sockets.previewCuts = this.previewCuts
      this.actors.push(guy)
      const file = castFiles.get(h.id)
      if (file) {
        this.pending.add(guy)
        void file
          .arrayBuffer()
          .then((data) => {
            if (!guy.root.isDisposed())
              return attachCast(guy.sockets, new Uint8Array(data), (m) =>
                this.shadow.addShadowCaster(m, false)
              )
          })
          .catch((err) => {
            if (!guy.root.isDisposed() && castFiles.get(h.id) === file) {
              console.warn('已回退至内置角色', h.id, err)
              castFiles.delete(h.id)
              this.onCastError?.(h.name)
            }
          })
          .finally(() => this.pending.delete(guy))
      }
      guy.root.getChildMeshes().forEach((m) => this.shadow.addShadowCaster(m, false))
      if (!preview) {
        for (const kind of ['arrow', 'knife'] as const) {
          const items = kind === 'arrow' ? this.arrows : this.knives
          const o = sidearm(scene, this.root, kind, i)
          items.push(o)
          for (let j = 1; j < 6; j++) items.push(o.clone(kind, this.root))
        }
        const bullet = spear(scene, this.root, i, h)
        this.spears.push(bullet)
        for (let k = 1; k < 6; k++) this.spears.push(bullet.clone('shaft', this.root))
      }
    })
  }
  // Selection and the match share the same viewing ray. Moving the
  // orthographic camera to the actor changes framing without foreshortening.
  private lookSide(x: number, y: number) {
    const c = this.cam
    c.position.set(x, y + 2.18, -21)
    c.setTarget(c.position.add(V(0, -2.18, 21)))
    c.rotation.z = 0
  }
  preview(
    p: Fighter,
    t: number,
    m: Arena,
    speech = sound.mouth(p.id),
    side = this.battleAngle,
    blend = 0,
    flight = -1
  ) {
    this.configure('preview' + p.d + p.id, m, [actor(p.id)], true, p.d < 0 ? 1 : 0)
    this.actors[0].update(
      p,
      t,
      0,
      0,
      undefined,
      speech,
      undefined,
      undefined,
      side && p.weapon !== 'spear' ? 0 : 1 - blend
    )
    this.actors[0].drape(t)
    this.root.rotation.y =
      (this.studio ? 1 : 1 - blend) * this.rotation + (side ? 0 : p.d * mix(Math.PI / 2 - 0.33, 0.31, blend))
    this.sun.intensity = 1.34
    this.rim.intensity = 1.68
    const c = this.cam,
      aspect = this.width / this.height
    c.mode = Camera.ORTHOGRAPHIC_CAMERA
    const actionHeight = p.weapon === 'saber' ? 3.06 : p.weapon === 'spear' ? 2.77 : 2.52
    const idleHeight = p.weapon === 'spear' ? 2.41 : p.weapon === 'bow' ? (side ? 2.34 : 2.23) : 2.13
    const tune = gearOf(p)
    const cameraKey = sampleCamera(tune.keys, this.focusFrame)
    this.root.rotation.y += p.d * blend * (cameraKey?.yaw ?? 0)
    const delta = this.focusFrame - tune.focus
    const detail = blend * smooth((delta + 23) / 18) * (1 - smooth((delta - 4) / 21))
    this.root.rotation.y +=
      p.d *
      detail *
      ((p.weapon === 'saber' ? -0.65 : 0) + tune.orbit * (0.55 + 0.45 * clamp(delta / 18, -1, 1)))
    const socket = this.actors[0].sockets.hands[0].computeWorldMatrix(true).getTranslation()
    const target = Vector3.Lerp(socket, this.actors[0].eyes(), p.weapon === 'bow' ? 0.26 : 0.14)
    if (p.weapon === 'bow') {
      const fore = this.actors[0].sockets.hands[1].computeWorldMatrix(true).getTranslation()
      target.x = mix(target.x, fore.x, 0.25)
    }
    const full = mix(
      this.close ? 0.96 : idleHeight,
      Math.max(actionHeight, (this.studio ? 2.35 : 4.9) / aspect),
      blend
    )
    const h =
      mix(full, tune.zoom * (p.weapon === 'bow' ? 1.31 : 1), detail) *
      this.zoomScale *
      mix(1, cameraKey?.scale ?? 1, blend)
    c.orthoTop = h / 2
    c.orthoBottom = -h / 2
    c.orthoLeft = -h * aspect * 0.5
    c.orthoRight = h * aspect * 0.5
    const x =
        (this.studio ? 0 : aspect < 1.4 ? 0.286 : 0.264) * h * aspect +
        mix(p.d * 0.32 * blend, target.x, detail),
      y = mix(
        mix(this.close ? 1.594 : idleHeight * 0.5 - 0.082, actionHeight * 0.5 - 0.099, blend),
        target.y,
        detail
      )
    if (side) this.lookSide(x, y)
    else {
      c.position.set(x, y, -10)
      c.setTarget(c.position.add(V(0, 0, 10)))
      c.rotation.z = 0
    }
    for (const list of [this.spears, this.arrows, this.knives]) list[0].setEnabled(false)
    let released: Shot | undefined
    if (flight >= 0 && flight < 8 && p.weapon !== 'saber') {
      const bullet = (p.weapon === 'spear' ? this.spears : p.weapon === 'bow' ? this.arrows : this.knives)[0]
      const shot = release({ ...p, charge: p.lastDraw }, 0, 0, 0)
      released = shot
      const [x, y] = path(shot, flight / 60)
      bullet.setEnabled(true)
      bullet.position.set(
        x,
        y,
        p.weapon === 'bow' ? -0.235 : p.weapon === 'spear' ? flightDepth(flight, shot, 0) : -0.29
      )
      bullet.rotation.z = Math.atan2(shot.vy - (G * flight) / 60, shot.vx)
      if (p.weapon === 'spear') this.actors[0].shaftClearance(bullet)
    }
    if (this.loadingCast || !this.scene.isReady()) return
    this.scene.render()
    this.fx.clearRect(0, 0, this.width, this.height)
    if (blend) {
      this.drawEdge(p, 0)
      if (released) {
        const shot = released
        const matrix = this.root.getWorldMatrix()
        wake(
          this.fx,
          p.weapon,
          flight,
          (dt) => {
            const t = flight + dt * 60
            const depth = p.weapon === 'bow' ? -0.235 : p.weapon === 'spear' ? flightDepth(t, shot, 0) : -0.29
            return this.project(Vector3.TransformCoordinates(V(...trailPoint(shot, t / 60), depth), matrix))
          },
          this.level,
          this.intensity
        )
      }
    }
    const key = tileKey(p.id, p.d, side)
    if (
      (this.actors[0].sockets.drive || !castFiles.has(p.id)) &&
      !castPortraits.has(key) &&
      !blend &&
      this.rotation === 0 &&
      !p.charge &&
      !p.cd
    ) {
      // Use the just-rendered frame before WebGL discards its drawing buffer.
      const tile = document.createElement('canvas')
      tile.width = tile.height = 256
      const ctx = tile.getContext('2d')
      if (ctx) {
        const eyes = this.actors[0].eyes()
        const point = Vector3.Project(
          eyes,
          Matrix.Identity(),
          this.scene.getTransformMatrix(),
          this.cam.viewport.toGlobal(this.canvas.width, this.canvas.height)
        )
        const span = ((side ? 0.59 : 0.48) * this.canvas.height) / h
        const halo = ctx.createRadialGradient(124, 139, 5, 125, 130, 175)
        halo.addColorStop(0, p.d > 0 ? '#766054' : '#516679')
        halo.addColorStop(1, '#171e29')
        ctx.fillStyle = halo
        ctx.fillRect(0, 0, 256, 256)
        ctx.drawImage(
          this.canvas,
          point.x - (0.5 + (side ? p.d * 0.12 : 0)) * span,
          point.y - (side ? 0.4 : 0.44) * span,
          span,
          span,
          0,
          0,
          256,
          256
        )
        castPortraits.set(key, tile.toDataURL('image/jpeg', 0.94))
      }
    }
  }
  side(s: Match) {
    const dx = Math.abs(s.p[0].x - s.p[1].x)
    const high = Math.max(...s.p.map((f) => f.y + 2.6)),
      aspect = this.width / this.height
    // Only the scripted local duel has a bounded approach. Pull in
    // while they trade blows and keep the full arena for normal play.
    const close = this.studio || (this.demonstration && s.p[0].weapon === 'saber')
    const desired = close
      ? Math.max(6.45, dx + 3.3, Math.max(3.83, high + 0.68) * aspect)
      : Math.max(9.4, dx + 3.51, Math.max(5.75, high + 1.75) * aspect)
    if (s.phase === 'count' && s.wait > 110) this.span = desired
    this.span = Math.max(dx + 2.75, mix(this.span, desired, desired > this.span ? 0.2 : 0.065))
    if (this.studio) this.span = desired
    const beat = cameraBeat(s.events, s.t, this.intensity)
    const e = beat.event
    const lens = e?.gear ? lensAt(equipment[e.gear]?.lens, s.t - e.t) : undefined
    const span = Math.max(
      dx + 2.2,
      aspect * 2.72,
      (this.span * (this.studio ? this.zoomScale : 1)) / (lens?.zoom ?? 1) / beat.zoom
    )
    this.size = this.width / span
    const pan = (s.p[0].x + s.p[1].x) * 0.5
    const margin = Math.max(0, (span - dx) / 2 - 1.22)
    this.focusX = clamp(this.studio ? pan : mix(this.focusX, pan, 0.077), pan - margin, pan + margin)
    const c = this.cam,
      H = this.height / this.size
    this.middle = Math.max(Math.min(2.238, H * 0.255), high - H * 0.4)
    c.mode = Camera.ORTHOGRAPHIC_CAMERA
    c.orthoTop = H / 2
    c.orthoBottom = -H / 2
    c.orthoLeft = -span / 2
    c.orthoRight = span / 2
    const x = clamp(this.focusX + (lens?.pan ?? 0) + beat.x, pan - margin, pan + margin)
    this.offsetY = beat.y + clamp(lens?.lift ?? 0, -0.6, Math.max(0, H * 0.5 - this.middle - 0.08))
    if (this.studio && this.studioYaw) {
      const yaw = this.studioYaw
      const y = this.middle + this.offsetY
      c.position.set(x + Math.sin(yaw) * 21, y + 2.18 + Math.abs(yaw) * 4, -21 * Math.cos(yaw))
      c.setTarget(V(x, y, 0))
      c.rotation.z = 0
    } else this.lookSide(x, this.middle + this.offsetY)
    this.backdrop.style.transform = 'scale(1.13) translateX(' + -this.focusX * 0.46 + '%)'
  }
  xy(x: number, y: number, z = 0): Point {
    if (this.cam.mode === Camera.ORTHOGRAPHIC_CAMERA && !(this.studio && this.studioYaw))
      return [
        this.width / 2 + (x - this.cam.position.x) * this.size,
        this.height / 2 - (y - this.middle - this.offsetY) * this.size * 0.99466,
      ]
    return this.project(V(x, y, z))
  }
  private project(point: Vector3): Point {
    const w = this.engine.getRenderWidth(),
      h = this.engine.getRenderHeight()
    const pt = Vector3.Project(
      point,
      Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      this.cam.viewport.toGlobal(w, h)
    )
    return [(pt.x * this.width) / w, (pt.y * this.height) / h]
  }
  private drawEdge(p: Fighter, i: number) {
    if ((!p.action && !p.guard) || p.weapon === 'bow') return
    const bind = this.actors[i].binding(p)
    if (!bind) return
    const tip = this.project(bind.mesh.getWorldMatrix().getTranslation())
    const hand = this.project(bind.hand.computeWorldMatrix(true).getTranslation())
    edgeLight(this.fx, p, tip, hand, this.level, this.intensity)
  }
  hit(e: Cue, m: Arena, s: Match, now: number, replay = false) {
    if (
      e.k in dmg ||
      e.k === 'block' ||
      e.k === 'evade' ||
      e.k === 'break' ||
      e.k === 'earth' ||
      e.k === 'prop' ||
      e.k === 'land' ||
      e.k === 'roll' ||
      e.k === 'step' ||
      e.k === 'throw'
    ) {
      // A simultaneous fan has several hits but needs only one flash.
      if (e.series && e.loss && !e.move)
        this.effects = this.effects.filter((f) => !(f.e.series === e.series && f.e.loss && f.e.t === e.t))
      this.effects.push({ e, born: now })
      if (e.k in dmg || e.k === 'earth' || e.k === 'prop' || e.broken || e.k === 'break') {
        const profile = feedback(e)
        const fx = e.gear ? equipment[e.gear]?.impact : undefined
        this.flash.position.set(e.x, e.y + 0.067, -0.43)
        this.flash.diffuse = tint(fx?.color || profile.tint || (m.theme === 'city' ? '#7effff' : '#ffb15a'))
        this.flash.intensity =
          (replay ? 1.64 : 1.02 + profile.force * 1.96) *
          (e.gear ? (equipment[e.gear]?.flash ?? 1) : 1) *
          (this.intensity ? 1 : 0.35)
      }
    }
    if (!this.studio) sound.cue(e, m, s, replay)
  }
  movie(s: Match, frames: Frame[], now: number) {
    const hit = s.last!,
      map = arena(s.map)
    const { u, start, t, t0 } = replayClock(s, frames)
    this.progress = u
    const f = replayFrame(s, frames, u, t, t0)

    // Render the final approach in 3D without touching the event, hit box or saved tape.
    if (u > (hit.move ? 0.44 : 0.58) && hit.k in dmg) {
      if (!this.contactPoint) {
        const target = this.actors[1 - hit.i]
        target.update({ ...s.p[1 - hit.i], hit: 0 }, s.t, 0, 0, map, 0, s.p[hit.i])
        const incoming = frames.at(-2)?.shots.find((b) => b.id === hit.shot)
        let approach: Vector3 | undefined
        if (hit.weapon === 'saber' && hit.k === 'head' && target.sockets.skin.length) {
          const actor = this.actors[hit.i],
            attacker = s.p[hit.i]
          actor.update(attacker, s.t, 0, 0, map, 0, s.p[1 - hit.i])
          approach = actor.binding(attacker)?.hand.computeWorldMatrix(true).getTranslation()
        }
        this.contactPoint = target.contactSurface(
          hit.k as keyof typeof dmg,
          hit.x,
          hit.y,
          incoming?.vx ?? hit.direction ?? s.p[hit.i].d,
          incoming?.vy ?? 0,
          approach
        )
      }
      const spear = f.shots.find((b) => b.id === hit.shot)
      if (spear) {
        const approach = smooth((u - 0.58) / (contact - 0.58))
        spear.x += approach * (this.contactPoint.x - hit.x)
        spear.y += approach * (this.contactPoint.y - hit.y)
        this.depth = mix(-0.04, this.contactPoint.z, approach)
      }
    }
    if (this.studio || s.phase === 'over') return f
    if (this.replayT === 0) {
      sound.stop()
      this.effects = []
      this.replayT = start
      if (u < 0.2) sound.prepare(f.p[hit.i].x)
    }
    for (const e of s.events)
      if (e.t > this.replayT && e.t <= t && e.id > this.replayed) {
        this.hit(e, map, s, now, true)
        this.replayed = e.id
      }
    this.replayT = t
    return f
  }
  spearDepth(t: number, shot: Shot, last: boolean) {
    const u = smooth((t - shot.t) / 4)
    const start = this.actors[shot.i].root.position.z
    const cruising =
      shot.weapon === 'bow' ? mix(start - 0.235, -0.04, u) : flightDepth(t, shot, -0.04) + start * (1 - u)
    return last ? mix(cruising, this.depth, smooth((this.progress - 0.5) / 0.08)) : cruising
  }
  render(s: Match, tape: Frame[], me: number, now: number, skip = false, seconds = 0) {
    const m = arena(s.map)
    this.configure(
      [s.map, s.round, s.sd, ...s.p.map((p) => p.id)].join('/'),
      m,
      s.p.map((p) => actor(p.id))
    )
    if (this.loadingCast && s.phase === 'count') return
    const ending = hasFinalShot(s)
    const beat = ending
      ? celebration(
          gestureFor(s),
          seconds,
          distantFinish(s),
          s.p[s.winner].weapon,
          s.last?.move && s.last.i === 0 ? 1 : -1
        )
      : undefined
    const movie =
      ending || (s.phase === 'replay' && !!s.last && !skip && (this.studio || s.wait < REPLAY - 15))
    const field = this.field!
    // Keep spectator rails and the backdrop behind the performers
    // for the whole reverse-angle shot. The physical floor is symmetric.
    const reverse = !!(movie && s.last?.move && s.last.i === 0)
    field.root.scaling.z = reverse ? -1 : 1
    this.sun.direction.z = reverse ? -0.55 : 0.55
    this.rim.direction.z = reverse ? 0.9 : -0.9
    this.sun.position.z = reverse ? 4 : -4
    field.animate(now, !movie && this.level > 1)
    const light = s.sd ? 0.67 : 1
    this.sun.intensity = (movie ? 1.17 : 1.23) * light
    this.rim.intensity = movie ? 1.58 : 1.04
    this.flash.intensity *= movie ? 0.88 : 0.78
    this.damage *= 0.914
    this.backdrop.style.filter = 'brightness(' + (movie ? 0.71 : light) + ')' + (movie ? ' blur(5px)' : '')
    if (ending || (s.ring && s.phase === 'over')) {
      this.effects = []
      this.flash.intensity = 0
    } else if (this.studio) {
      this.effects = []
      this.flash.intensity = 0
      const clock = movie ? replayClock(s, tape) : undefined
      const cueTime = clock ? clock.t + Math.max(0, clock.u - contact) * REPLAY : s.t
      for (const e of s.events) {
        const age = cueTime - e.t
        if (age > 81 || age < 0) continue
        this.hit(e, m, s, now - (age * 1000) / 60, movie)
        if (e.k in dmg || e.k === 'prop' || e.k === 'earth' || e.broken || e.k === 'break')
          this.flash.intensity *= 0.78 ** age
      }
    } else
      for (const e of s.events)
        if (e.id > this.seen) {
          this.seen = e.id
          if (s.t - e.t < 9 && !movie) {
            this.hit(e, m, s, now - ((s.t - e.t) * 1000) / 60)
            if (e.k in dmg && e.i !== me) this.damage = 1
          }
        }
    this.depth = -0.04
    let frame: Frame = s
    if (movie) frame = this.movie(s, tape, now)
    else {
      if (s.phase === 'fight') frame = impactPose(s, s.events, this.intensity)
      this.side(s)
      this.progress = -1
      this.replayT = 0
    }
    const drop = this.studio && !movie ? this.studioFall : reaction(this.progress)
    const aftermath = movie ? Math.max(0, this.progress - contact) * REPLAY * 0.48 : 0
    this.ruins!.update(s.scars, frame.t, this.actors, aftermath, s.dents)
    // Reuse the surface sampled for the mark. A second skinning pass would
    // both cost a frame and follow the victim after knockback has begun.
    for (const effect of this.effects) {
      if (effect.point || !(effect.e.k in dmg)) continue
      effect.point =
        movie && effect.e.id === s.last?.id ? this.contactPoint : this.ruins!.contacts.get(effect.e.id)
      if (effect.point && now - effect.born < 90) this.flash.position.copyFrom(effect.point)
    }
    const finishWeight =
      smooth((this.progress - 0.44) / 0.294) * (1 - smooth((this.progress - contact) / 0.065))
    frame.p.forEach((p, i) => {
      this.actors[i].update(
        p,
        frame.t + aftermath,
        !s.p[i].hp ? drop : 0,
        s.winner === i ? drop : 0,
        m,
        beat && i === s.winner ? sound.mouth(p.id) : 0,
        frame.p[1 - i],
        movie && s.last?.move && s.last.i === i && this.contactPoint
          ? { part: s.last.k, point: this.contactPoint, weight: finishWeight }
          : undefined,
        false,
        i === s.winner ? beat : undefined
      )
      const sh = field.shadows[i]
      sh.position.set(p.x, ground(m, p.x) + 0.018, field.root.scaling.z * this.actors[i].root.position.z)
      sh.rotation.y = Math.atan2(ground(m, p.x + 0.06) - ground(m, p.x - 0.06), 0.12)
      sh.visibility = p.air ? 0.32 : 1
    })
    {
      const bind = fitContact(this.actors, frame, s, movie, finishWeight, this.contactPoint)
      if (bind) {
        const parry = this.effects.find(
          (f) => f.e.k === 'block' && f.e.move && !f.point && now - f.born < 110
        )
        if (parry && (bind.gap < 0.14 || parry.e.defense)) {
          parry.point = bind.point
          this.flash.position.copyFrom(bind.point)
          this.flash.intensity = (this.intensity ? 1.84 : 0.62) * (1 + feedback(parry.e).force * 0.5)
          this.flash.diffuse = tint(feedback(parry.e).tint || '#fff3bf')
        }
      }
    }
    this.actors.forEach((a, i) =>
      a.drape(
        frame.t + aftermath,
        m,
        Math.abs(frame.p[0].x - frame.p[1].x) < 2.51
          ? this.actors[1 - i].binding(frame.p[1 - i])?.mesh
          : undefined
      )
    )
    if (movie) {
      // The animation and IK determine the skull in world space. Use that
      // frame, including the terrain correction, for the rack to the face.
      const focus = this.actors[1 - s.last!.i]
      direct(this.cam, s, frame, this.progress, focus.eyes())
      const settle = smooth((this.progress - 0.65) / 0.096) * (1 - smooth((this.progress - contact) / 0.12))
      this.cam.fov *= 1 - 0.062 * settle
      if (focus.sockets.gaze && s.last!.move) {
        const hold = smooth((this.progress - 0.713) / 0.077) * (1 - smooth((this.progress - 0.835) / 0.096))
        this.cam.fov *= 1 - 0.23 * hold
        // Sweep toward the open cheek only after the tip clears the face.
        if (s.last!.weapon === 'saber') {
          const orbit = smooth((this.progress - 0.746) / 0.057) * (1 - smooth((this.progress - 0.82) / 0.103))
          const eye = focus.eyes(),
            side = s.last!.i === 0 ? 1 : -1
          const target = eye.add(V(0, -0.055, 0))
          const seat = eye.add(V(-frame.p[s.last!.i].d * 1.32, 0.145, 0.855 * side))
          // getTarget reads the last computed view. Refresh the new shot
          // first so seeking, slow playback and fast playback aim identically.
          this.cam.getViewMatrix(true)
          const look = Vector3.Lerp(this.cam.getTarget(), target, orbit)
          const roll = this.cam.rotation.z
          Vector3.LerpToRef(this.cam.position, seat, orbit, this.cam.position)
          this.cam.setTarget(look)
          this.cam.rotation.z = roll * (1 - orbit)
          this.cam.fov = mix(this.cam.fov, 0.361, orbit)
        }
      }
      if (this.inspection !== 'movie') {
        const i = s.last!.i,
          p = frame.p[i],
          attacker = this.actors[i],
          actor = frame.p[1 - i]
        const face = this.inspection === 'face'
        const eye = face ? focus.eyes() : attacker.eyes()
        const handle = attacker.sockets.hands[p.weapon === 'bow' ? 1 : 0]
          .computeWorldMatrix(true)
          .getTranslation()
        const aim = face ? eye.add(V(0, -0.048, 0)) : Vector3.Lerp(eye, handle, 0.58)
        const distance = face
          ? V(actor.d * 1.245, 0.116, i === 0 ? 0.84 : -0.84)
          : V(p.d * (p.weapon === 'bow' ? 0.73 : 0.95), 0.14, -1.55)
        this.cam.position.copyFrom(aim.add(distance))
        this.cam.setTarget(aim)
        this.cam.fov = (face ? 0.336 : 0.556) * Math.max(1, Math.min(1.65, (1.25 * this.height) / this.width))
        this.cam.rotation.z = 0
        this.sun.direction.z = face && i === 0 ? -0.47 : 0.47
        this.rim.direction.z = face && i === 0 ? 0.94 : -0.94
        this.sun.intensity = 1.16
        this.rim.intensity = 1.43
        this.flash.intensity = 0
      }
      if (beat)
        closeIn(
          this.cam,
          s,
          beat.phase,
          this.width / this.height,
          this.actors[s.winner].root.position,
          focus.root.position,
          this.actors[s.winner].eyes()
        )
      this.backdrop.style.transform =
        'scale(1.16) translate(' +
        Math.sin(this.cam.rotation.y) * 5 +
        '%,' +
        Math.min(4, Math.max(-4, this.cam.rotation.x * 10)) +
        '%)'
    }
    if (this.studio && !movie && this.studioFocus) {
      const { slot, group } = this.studioFocus
      const rig = this.actors[slot].sockets
      const focus = group === 3 ? rig.skull : rig.hands[group - 1]
      const at = focus.computeWorldMatrix(true).getTranslation()
      const h = (group === 3 ? 0.46 : 0.34) * this.zoomScale
      this.size = this.height / h
      this.cam.orthoLeft = (-this.width / this.size) * 0.5
      this.cam.orthoRight = -this.cam.orthoLeft
      this.cam.orthoTop = h * 0.5
      this.cam.orthoBottom = -h * 0.5
      const angle = this.studioYaw + (group === 3 ? frame.p[slot].d * 0.58 : 0)
      this.cam.position.copyFrom(at.add(V(4 * Math.sin(angle), 0.44, -4 * Math.cos(angle))))
      this.cam.setTarget(at)
      this.cam.rotation.z = 0
    }
    const counts = [0, 0]
    for (const list of [this.spears, this.knives, this.arrows])
      for (const mesh of list) mesh.setEnabled(false)
    for (const b of frame.shots) {
      const list = b.weapon === 'bow' ? this.arrows : b.weapon === 'knife' ? this.knives : this.spears
      const n = counts[b.i]++
      if (n >= 6) continue
      const o = list[b.i * 6 + n]
      if (!o) continue
      o.setEnabled(true)
      o.position.set(b.x, b.y, this.spearDepth(frame.t, b, movie && s.last?.shot === b.id))
      if (movie && this.progress >= contact && s.last?.shot === b.id) o.setEnabled(false)
      o.rotation.z =
        Math.atan2(b.vy, b.vx) + (b.weapon === 'knife' ? 0.33 * Math.sin((frame.t - b.t) * 0.76) : 0)
      // A released javelin still sweeps past the cuff. Use the rendered
      // projectile transform, including interpolated time and flight depth.
      if (list === this.spears && o.isEnabled() && Math.abs(b.x - frame.p[b.i].x) < 3.4)
        this.actors[b.i].shaftClearance(o)
    }
    // Imported meshes can finish before the head and weapon materials.
    // Keep the last complete image while the new round warms up.
    if (s.phase === 'count' && !this.scene.isReady()) return
    this.scene.render()
    if (ending) this.endingReady = seconds >= endingSeconds && !this.loadingCast && this.scene.isReady()
    else if (s.ring && s.phase === 'over') this.endingReady = !this.loadingCast && this.scene.isReady()
    if (ending || (this.studioFocus && !movie)) this.fx.clearRect(0, 0, this.width, this.height)
    else this.draw(s, frame, m, me, now, movie)
  }
  draw(s: Match, f: Frame, m: Arena, me: number, now: number, movie: boolean) {
    const c = this.fx,
      w = this.width,
      h = this.height,
      sz = this.size
    c.clearRect(0, 0, w, h)
    if (movie && this.inspection !== 'movie') return
    c.save()
    const rain = m.material === 'metal'
    const faces = movie
      ? this.actors.map((a) => {
          const p = a.eyes()
          return this.xy(p.x, p.y, p.z)
        })
      : []
    weather(c, m, w, h, sz, now, this.level, (x, y) => this.xy(x, y), movie, faces)
    if (s.ring && !movie) {
      const elapsed = Math.max(0, Math.ceil(f.t) - COUNT)
      const site = siteAt(elapsed)
      const owner = occupation(f.p, site.x)
      const zone = { x: site.x, t: 0, direction: 0, cover: 0 }
      drawField(
        c,
        m,
        zone,
        elapsed,
        sz,
        (x, y) => this.xy(x, y),
        this.level,
        this.intensity,
        typeof owner === 'number' ? teams[owner] : '#ffda75'
      )
    }
    if (s.fields)
      for (const zone of s.fields)
        drawField(c, m, zone, f.t, sz, (x, y) => this.xy(x, y), this.level, this.intensity)
    if (this.level === 3 && !rain) {
      const rays = c.createLinearGradient(0, 0, 0, h * 0.65)
      rays.addColorStop(0, '#fff1a813')
      rays.addColorStop(1, '#fff2c900')
      c.fillStyle = rays
      for (let i = 0; i < 4; i++) {
        const x = w * (0.28 + i * 0.102 + 0.016 * Math.sin(now / 2800 + i))
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x - 0.26 * w, h * 0.8)
        c.lineTo(x - 0.16 * w, h * 0.8)
        c.lineTo(x + w * 0.014, 0)
        c.fill()
      }
    }
    if (this.level === 3 && rain && !movie) {
      c.save()
      for (let i = 0; i < 22; i++) {
        const X = ((i * 47.91) % 16) - 8,
          Y = ground(m, X),
          [x, y] = this.xy(X, Y)
        const a = Math.atan2(ground(m, X + 0.05) - ground(m, X - 0.05), 0.1)
        c.save()
        c.translate(x, y)
        c.rotate(-a)
        c.globalAlpha = 0.18 + 0.09 * Math.sin(i + now * 0.006)
        c.strokeStyle = i % 2 ? m.edge : '#fff'
        c.lineWidth = 1.3
        c.beginPath()
        c.ellipse(0, 2, sz * (0.07 + 0.09 * Math.sin(now * 0.003 + i) ** 2), 1.82, 0, 0, Math.PI * 2)
        c.stroke()
        c.restore()
      }
      c.restore()
    }
    if (s.sd && s.t % 162 < 5) {
      c.fillStyle = '#e6e4ff34'
      c.fillRect(0, 0, w, h)
    }
    for (const b of f.shots) {
      if (movie && (this.progress >= contact || b.id !== s.last?.shot)) continue
      const z = this.spearDepth(f.t, b, movie && s.last?.shot === b.id)
      const [x, y] = this.xy(b.x, b.y, z)
      if (!movie && y < 0) {
        c.save()
        c.translate(x, Math.max(20, h * 0.17))
        c.fillStyle = teams[b.i]
        c.shadowColor = 'black'
        c.shadowBlur = 5
        c.beginPath()
        c.moveTo(0, -10)
        c.lineTo(8, 5)
        c.lineTo(0, 2)
        c.lineTo(-8, 5)
        c.fill()
        c.restore()
      }
      wake(
        c,
        b.weapon ?? 'spear',
        f.t - b.t,
        (dt) =>
          this.xy(...trailPoint(b, dt), this.spearDepth(f.t + dt * 60, b, movie && s.last?.shot === b.id)),
        this.level,
        this.intensity,
        b.ultimate ? schoolOf(f.p[b.i].id).color : undefined
      )
    }
    if (!movie || this.progress < contact) f.p.forEach((p, i) => this.drawEdge(p, i))
    const p = f.p[me]
    if (!movie && s.phase === 'fight') {
      const callout = s.events.some((e) => e.ultimate && e.loss && s.t - e.t < 32)
      for (const e of s.events)
        if (e.ultimate && (e.k === 'pull' || e.k === 'swing') && f.t - e.t < 26)
          flourish(
            c,
            ...this.xy(e.x, e.y),
            sz,
            f.t - e.t,
            e.direction ?? 1,
            schoolOf(f.p[e.i].id).color,
            this.intensity
          )
      for (const [i, v] of f.p.entries()) {
        const [x, y] = this.xy(v.x, v.y + 2.4)
        c.save()
        c.translate(x + (Math.abs(f.p[0].x - f.p[1].x) < 0.62 ? (i ? 16 : -16) : 0), y)
        c.fillStyle = teams[i]
        c.shadowColor = '#000'
        c.shadowBlur = 4
        c.beginPath()
        c.moveTo(-7, -7)
        c.lineTo(7, -7)
        c.lineTo(0, 1)
        c.fill()
        if (i === me && !callout) {
          c.font = 'bold ' + clamp(sz * 0.18, 10, 17) + 'px system-ui'
          c.textAlign = 'center'
          c.fillStyle = 'white'
          c.fillText('你', 0, -12)
        }
        c.restore()
      }
      if ((p.charge || p.aim) && p.weapon !== 'saber') {
        if (p.charge >= arms[p.weapon].charge - 2) {
          const [x, y] = this.xy(...launchPoint(p))
          halo(c, x, y, sz * 0.54, '#ffba55', 0.14 + 0.06 * Math.sin(now / 65))
        }
        const b = release(
          p.aim ? { ...p, charge: Math.max(p.aim, Math.round(arms[p.weapon].charge * 0.55)) } : p,
          0,
          me,
          s.t
        )
        for (let j = 0; j <= 14; j++) {
          const [X, Y] = path(b, j * 0.019)
          const gate = nearest(m, s.dents, X)
          if (
            Y < ground(m, X) ||
            (gate.height && Math.abs(X - gate.x) < gate.width / 2 && Y <= gate.base + gate.height)
          )
            break
          const [x, y] = this.xy(X, Y)
          c.globalAlpha = 1 - j * 0.054
          c.beginPath()
          c.arc(x, y, clamp(sz * 0.06, 2, 4.5) * (1 - j * 0.032), 0, 7)
          c.strokeStyle = '#180e0bc9'
          c.lineWidth = 2
          c.stroke()
          c.fillStyle = '#fffac7'
          c.fill()
        }
        c.globalAlpha = 1
      }
    }
    this.effects = this.effects.filter(({ e, born, point }) => {
      const life =
        (s.phase === 'fight' && !movie ? ((s.t - e.t) * 1000) / 60 : now - born) /
        (e.k === 'throw' ? (movie ? 640 : 256) : movie ? 1180 : 667) /
        (e.gear && (e.loss || e.k === 'block' || e.k === 'prop' || e.k === 'earth')
          ? (equipment[e.gear]?.impact?.duration ?? 1)
          : 1)
      if (life < 0 || life > 1) return false
      const pt = movie && s.last?.id === e.id ? this.contactPoint : point
      const [x, y] = pt ? this.xy(pt.x, pt.y, pt.z) : this.xy(e.x, e.y),
        part = e.k in dmg,
        hard = part || e.k === 'block' || e.k === 'earth' || e.k === 'prop'
      if (!Number.isFinite(x + y) || x < -w || x > w * 2 || y < -h || y > 2 * h) return true
      const r =
        (e.gear ? (equipment[e.gear]?.flash ?? 1) : 1) *
        (e.tech ? 1.12 : 1) *
        (movie ? h * 0.426 : sz * 1.29) *
        (hard ? 1 : 0.48)
      collision(
        c,
        e,
        x,
        y,
        life,
        e.k === 'block' && !e.defense ? r * 0.64 : r,
        m,
        actor(s.p[1 - e.i].id),
        e.direction ?? s.p[e.i].d,
        this.level,
        movie,
        this.intensity
      )
      c.save()
      c.translate(x, y)
      c.globalAlpha = (1 - life) ** 0.64
      if (e.k === 'block' || e.broken || e.k === 'break' || e.k === 'evade') {
        const broken = e.broken || e.k === 'break'
        const cool = e.defense === 'parry' || e.k === 'evade'
        const label = broken
          ? '破防'
          : e.k === 'evade'
            ? '极限闪避'
            : e.defense === 'parry'
              ? '弹反'
              : e.defense === 'clash'
                ? '拼招'
                : e.defense === 'overpower'
                  ? '压制'
                  : '格挡'
        c.fillStyle = broken ? '#ffb080' : cool ? '#b8f6ff' : '#fff3ca'
        if (e.k !== 'evade') glint(c, 0, 0, r * (e.defense ? 0.5 : 0.3) * (1 - life) ** 4, life, c.fillStyle)
        c.font = '900 ' + clamp(sz * 0.4, 16, 30) + 'px system-ui'
        c.textAlign = 'center'
        c.shadowColor = '#121828'
        c.shadowBlur = 6
        c.fillText(label, 0, -(part ? 72 : 32) - life * sz)
      }
      const latest =
        !e.series || movie || !s.events.some((hit) => hit.series === e.series && hit.loss && hit.id > e.id)
      const count = e.strikes ?? 1
      const labelSize = clamp(sz * 0.35, 15, 27)
      // Lift the two-line callout clear of both faces on a low sweep.
      const labelY =
        e.ultimate && !movie ? clamp(y - 27 - life * sz, h * 0.32, h * 0.36) - y : -27 - life * sz
      if ((e.tech || e.release || e.aerial) && !e.broken && part && latest) {
        glint(c, 0, 0, r * 0.26 * (1 - life) ** 4, life, '#ffe1ab')
        c.font = `bold ${clamp(labelSize * 0.74, 12, 19)}px system-ui`
        c.textAlign = 'center'
        c.fillStyle = e.release
          ? '#a7f6ff'
          : e.ultimate
            ? schoolOf(f.p[e.i].id).color
            : e.aerial
              ? '#afffea'
              : '#ffdd9d'
        c.shadowColor = '#171009'
        c.shadowBlur = 6
        c.fillText(
          e.release ? '脱身保护' : (e.aerial ? '追击 · ' : e.launch ? '挑空 · ' : '') + (e.tech || ''),
          0,
          movie ? -38 - life * sz : labelY - labelSize * 1.15
        )
      }
      if (part && !movie && latest) {
        const k = e.k as keyof typeof dmg
        c.fillStyle = 'white'
        c.shadowBlur = 7
        c.shadowColor = 'black'
        c.font = '900 ' + labelSize + 'px system-ui'
        c.textAlign = 'center'
        c.fillText(
          count > 1 ? `${count} 连击  −${e.total}` : partNames[k] + ' −' + (e.loss ?? dmg[k]),
          0,
          labelY
        )
      }
      c.restore()
      return true
    })
    lens(c, w, h, this.progress, this.damage, now, this.level)
    c.restore()
  }
}
