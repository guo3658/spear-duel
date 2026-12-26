import { performerLight } from './performerLight'
import '@babylonjs/loaders/glTF'
import {
  AssetContainer,
  Bone,
  Scene,
  LoadAssetContainerAsync,
  Matrix,
  Vector3 as V,
  Quaternion as Q,
  AbstractMesh,
  TransformNode,
} from '@babylonjs/core'
import type { model } from './models'
import { heroes, clamp } from './catalog'

type Rig = ReturnType<typeof model>['sockets']
export const castPortraits = new Map<string, string>()
export const tileKey = (id: string, d: number, side: boolean) => id + '/' + d + '/' + Number(side)
type Skin = Pick<File, 'arrayBuffer'>
export const castFiles = new Map<string, Skin>()
const bundled = new Map(
  heroes.map(({ id }) => {
    let data: Promise<ArrayBuffer> | undefined
    return [
      id,
      {
        arrayBuffer: () =>
          (data ??= fetch('/performers/' + id + '.glb')
            .then((r) => {
              if (!r.ok) throw Error('缺少角色文件 ' + id)
              return r.arrayBuffer()
            })
            .catch((err) => {
              data = undefined
              throw err
            })),
      },
    ]
  })
)
export let modern = false
const defaultSkin = (id: string) => bundled.get(heroes.find((h) => h.id === id)?.baseId || id)
export const custom = (id: string) => castFiles.has(id) && castFiles.get(id) !== defaultSkin(id)
export function restoreSkin(id: string) {
  const source = defaultSkin(id)
  if (modern && source) castFiles.set(id, source)
  else castFiles.delete(id)
}
export function setRoster(enabled: boolean) {
  modern = enabled
  for (const { id } of heroes) if (!custom(id)) restoreSkin(id)
  castPortraits.clear()
}
const sides = ['right', 'left']
const digits = ['thumb', 'index', 'middle', 'ring', 'pinky']
// Evaluate aliases with the same rules in the file check and retargeter.
// Strip namespaces, but keep helper and twist bones distinct from drivers.
export function jointKey(name: string) {
  const short = (name.split(/[|:]/).pop() ?? '')
    .toLowerCase()
    .replace(/^(?:mixamorig\d*|bip\d+|def)[_. -]*/, '')
  const plain = short.replace(/[_. -]/g, '')
  if (plain === 'pelvis') return 'hips'
  if (plain === 'neck01') return 'neck'
  if (/^spine0?1$/.test(plain) && /spine[_ .-]01/.test(short)) return 'spine'
  const sideMark = short.match(/[_. -]([lr])$/)
  const leading = /^(left|right|l|r)(.+)$/.exec(plain)
  if (!sideMark && !leading) return plain
  const side = (sideMark?.[1] ?? leading![1]).startsWith('l') ? 'left' : 'right'
  const limb = sideMark ? plain.slice(0, -1) : leading![2]
  const terms: Record<string, string> = {
    clavicle: 'shoulder',
    upperarm: 'arm',
    lowerarm: 'forearm',
    forearm: 'forearm',
    wrist: 'hand',
    thigh: 'upleg',
    upperleg: 'upleg',
    shin: 'leg',
    calf: 'leg',
    lowerleg: 'leg',
    ankle: 'foot',
    toe: 'toebase',
    toe0: 'toebase',
    ball: 'toebase',
    eye: 'eye',
  }
  if (terms[limb]) return side + terms[limb]
  const finger = limb.match(/^(?:hand)?(thumb|index|middle|ring|pinky|little)0?([123])$/)
  if (finger) return side + 'hand' + (finger[1] === 'little' ? 'pinky' : finger[1]) + finger[2]
  const digit = limb.match(/^finger([0-4])([12]?)$/)
  if (digit) return side + 'hand' + digits[+digit[1]] + (1 + Number(digit[2]))
  return /^(arm|leg|hand|upleg|foot|shoulder|toebase)$/.test(limb) ? side + limb : plain
}
const key = jointKey
const required = [
  'hips',
  'spine',
  'neck',
  'head',
  ...sides.flatMap((side) => ['arm', 'forearm', 'hand', 'upleg', 'leg', 'foot'].map((k) => side + k)),
]
export function castId(name: string) {
  const id = name.toLowerCase().replace(/\.glb$/, '')
  return heroes.find((h) => h.id === id || h.name === id)?.id
}
// Local files only. Refuse references to sidecars, scripts, codecs or URLs.
// This also prevents the glTF loader from requesting a remote decoder.
export function inspectGLB(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const word = (k: number) => view.getUint32(k, true)
  if (
    bytes.length < 28 ||
    word(0) !== 0x46546c67 ||
    word(4) !== 2 ||
    word(8) !== bytes.length ||
    word(16) !== 0x4e4f534a ||
    word(12) > bytes.length - 20
  )
    throw Error('需要 GLB 2.0 文件')
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + word(12))), (name, v) => {
    if (name === 'uri') throw Error('请将材质与几何体内嵌到 GLB')
    if (
      name === 'extensions' &&
      Object.keys(v).some(
        (k) =>
          ![
            'KHR_materials_specular',
            'KHR_materials_unlit',
            'KHR_materials_sheen',
            'KHR_materials_ior',
            'KHR_texture_transform',
            'KHR_materials_clearcoat',
          ].includes(k)
      )
    )
      throw Error('请导出不含压缩和附加组件的 GLB')
    return v
  })
  if (
    json.skins?.length !== 1 ||
    json.buffers?.length !== 1 ||
    !json.meshes?.length ||
    json.cameras?.length ||
    json.animations?.length
  )
    throw Error('请导出单骨架人物，移除相机和动画')
  const skin = json.skins[0]
  const labels = new Set<string>(skin.joints.map((i: number) => key(json.nodes[i].name || '')))
  if (!Number.isInteger(skin.inverseBindMatrices) || !required.every((k) => labels.has(k)))
    throw Error('缺少全身骨骼或绑定矩阵，请检查髋部、脊柱和四肢')
  if (json.nodes.some((v: { mesh?: number; skin?: number }) => v.mesh !== undefined && v.skin !== 0))
    throw Error('所有服饰和头发都需绑定同一骨架')
}
const rotate = (node: TransformNode) => node.rotationQuaternion || Q.FromEulerVector(node.rotation)
function prepare(container: AssetContainer) {
  const skeleton = container.skeletons[0]
  const visible = container.meshes.filter((m) => m.getTotalVertices() > 0)
  if (
    !skeleton ||
    !visible.length ||
    visible.some((m) => m.skeleton !== skeleton || !m.isVerticesDataPresent('matricesWeights'))
  )
    throw Error('未找到完整蒙皮')
  // Bone order in the glTF skin is arbitrary. Always visit ancestors first.
  const sequence: Bone[] = [],
    rest = new Map<Bone, Matrix>(),
    names = new Map<string, Bone>()
  function visit(b: Bone) {
    if (rest.has(b)) return
    const parent = b.getParent()
    if (parent) visit(parent)
    const matrix = b.getAbsoluteInverseBindMatrix().clone().invert()
    if (!matrix.m.every(Number.isFinite) || !(matrix.determinant() > 1e-12)) throw Error('骨骼变换异常')
    rest.set(b, matrix)
    names.set(key(b.name), b)
    sequence.push(b)
  }
  skeleton.bones.forEach(visit)
  const origin = (k: string) => rest.get(names.get(k)!)!.getTranslation()
  if (!required.every((k) => names.has(k))) throw Error('缺少必要骨骼')
  const hip = origin('hips'),
    top = origin('neck')
  const height = hip.y - (origin('leftfoot').y + origin('rightfoot').y) * 0.5
  const scale = 0.91 / height
  if (
    !Number.isFinite(scale) ||
    scale <= 0 ||
    top.y <= hip.y ||
    origin('head').y <= top.y ||
    origin('leftarm').x <= origin('rightarm').x
  )
    throw Error('需要 Y 轴向上，人物面向 +Z 的站姿')
  if (Math.abs((top.y - hip.y) * scale - 0.58) > 0.25) throw Error('请先应用模型变换并检查骨架比例')
  const bind = sequence.map((b) => {
    const full = rest.get(b)!,
      parent = b.getParent()
    const local = parent ? full.multiply(rest.get(parent)!.clone().invert()) : full.clone()
    return { b, parent, name: key(b.name), full, local }
  })
  const morphs = visible.flatMap((m) => {
    const manager = m.morphTargetManager
    return manager ? Array.from({ length: manager.numTargets }, (_, i) => manager.getTarget(i)) : []
  })
  return { skeleton, visible, origin, scale, hip, top, bind, morphs }
}
export async function readCast(scene: Scene, bytes: Uint8Array) {
  inspectGLB(bytes)
  const container = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: '.glb' })
  try {
    const rig = prepare(container)
    return { container, rig }
  } catch (err) {
    container.dispose()
    throw err
  }
}
export async function validateCast(scene: Scene, file: File) {
  if (file.size > 128 * 1024 * 1024) throw Error('单个模型需小于 128 MB')
  const { container } = await readCast(scene, new Uint8Array(await file.arrayBuffer()))
  container.dispose()
}
// The glove and the bare hand do not have the same thickness. Correct
// the pads in socket space after skinning, then map only the affected
// vertices back through the blended bone matrix. Never accumulate offsets.
function padContact(mesh: AbstractMesh, pivot: TransformNode, s: Rig) {
  const skeleton = mesh.skeleton!
  const joints = mesh.getVerticesData('matricesIndices')!,
    weights = mesh.getVerticesData('matricesWeights')!
  const source = Float32Array.from(mesh.getVerticesData('position')!)
  const positions = source.slice()
  const sets = sides.map((side) => {
    const ids = new Set(
      skeleton.bones.filter((b) => key(b.name).startsWith(side + 'hand')).map((b) => b.getIndex())
    )
    const rows: number[] = []
    for (let i = 0; i < source.length / 3; i++)
      for (let j = i * 4; j < i * 4 + 4; j++)
        if (weights[j] > 0.001 && ids.has(joints[j])) {
          rows.push(i)
          break
        }
    return rows
  })
  mesh.setVerticesData('position', positions, true)
  const sum = new Float32Array(16),
    blend = Matrix.Identity(),
    local = Matrix.Identity(),
    v = new V()
  let active = false
  return () => {
    const palette = skeleton.getTransformMatrices(mesh)!
    let changed = false
    if (active) positions.set(source)
    for (let hand = 0; hand < 2; hand++) {
      const weapon = s.held[hand]
      if (weapon === 'loose' || (weapon === 'draw' && s.curl[hand][2] > 28)) continue
      const shaft = pivot
        .computeWorldMatrix(true)
        .multiply(s.hands[hand].computeWorldMatrix(true).clone().invert())
      const bow = weapon === 'bow',
        draw = weapon === 'draw',
        spear = weapon === 'spear'
      // Preserve the fighting grip. The tilted bow and blades need extra
      // clearance between knuckles only during the fall and salute.
      const radius = draw ? 0.0038 : bow ? 0.0355 : spear ? 0.027 : 0.023
      const clearance = draw || spear ? 0 : s.finishGrip * (bow ? 0.0065 : 0.006)
      for (const i of sets[hand]) {
        sum.fill(0)
        for (let k = i * 4; k < i * 4 + 4; k++) {
          const w = weights[k]
          if (!w) continue
          const off = joints[k] * 16
          for (let j = 0; j < 16; j++) sum[j] += palette[off + j] * w
        }
        Matrix.FromArrayToRef(sum, 0, blend)
        blend.multiplyToRef(shaft, local)
        V.TransformCoordinatesFromFloatsToRef(source[i * 3], source[i * 3 + 1], source[i * 3 + 2], local, v)
        const x = Math.abs(v.x)
        const blade = !draw && !bow && !spear
        if (x > (blade ? 0.145 : 0.097)) continue
        const width = radius + clearance + (blade && v.x > 0.04 ? 0.0035 : 0)
        const distance = Math.hypot(v.y, v.z)
        if (distance > width + 0.003 || distance < 1e-7) continue
        const edge = clamp(((blade ? 0.145 : 0.097) - x) / 0.025)
        const pad = distance < width - 0.003 ? width - distance : (width + 0.003 - distance) ** 2 / 0.012
        const ratio = 1 + (pad * edge) / distance
        v.y *= ratio
        v.z *= ratio
        local.invert()
        V.TransformCoordinatesToRef(v, local, v)
        v.toArray(positions, 3 * i)
        changed = true
      }
    }
    if (active || changed) mesh.updateVerticesData('position', positions)
    active = changed
  }
}
export async function attachCast(s: Rig, bytes: Uint8Array, shadow?: (m: AbstractMesh) => void) {
  const scene = s.root.getScene()
  const { container, rig } = await readCast(scene, bytes)
  if (s.root.isDisposed() || s.drive) {
    container.dispose()
    return
  }
  const { skeleton, visible, origin, scale, hip, top, bind, morphs } = rig
  const pivot = new TransformNode('performer', scene)
  pivot.parent = s.root
  pivot.rotationQuaternion = Q.Identity()
  // In game coordinates forward is +X and the right shoulder is -Z.
  Matrix.FromValues(0, 0, scale, 0, 0, scale, 0, 0, scale, 0, 0, 0, 0, 0, 0, 1).decompose(
    pivot.scaling,
    pivot.rotationQuaternion,
    pivot.position
  )
  const point = (v: V) => new V(v.z / scale, v.y / scale, v.x / scale)
  const orientation = (q: Q) => new Q(-q.z, -q.y, -q.x, q.w)
  const absolute = new Map<Bone, Matrix>()
  const labels = new Set(bind.map((t) => t.name))
  const capture = labels.has('righteye') && labels.has('mmiddleeyebrow')
  const up = new V(0, 1, 0)
  const across = new V(1, 0, 0)
  const delta = (a: string, b: string) => origin(a).subtract(origin(b))
  const eyeCenter =
    labels.has('righteye') && labels.has('lefteye')
      ? V.Lerp(origin('righteye'), origin('lefteye'), 0.5).subtract(origin('head')).scale(scale)
      : new V(0, 0.085, 0.075)
  const saved = sides.map((k) =>
    labels.has(k + 'handmiddle1') ? delta(k + 'handmiddle1', k + 'hand').length() * scale : 0
  )
  for (const { b } of bind) b.linkTransformNode(null)
  const pads: (() => void)[] = []
  function drive() {
    const targets = new Map<string, { pos: V; q: Q }>()
    const put = (k: string, pos: V, q: Q) => targets.set(k, { pos: point(pos), q: orientation(q) })
    const line = (k: string, end: string, start: V, tip: V) => {
      const from = origin(end).subtract(origin(k)).normalize()
      const to = point(tip.subtract(start)).normalize()
      targets.set(k, { pos: point(start), q: Q.FromUnitVectorsToRef(from, to, Q.Identity()) })
    }
    const trunk = rotate(s.body)
    put('hips', s.body.position, Q.Slerp(Q.Identity(), trunk, 0.43))
    const neck = capture ? V.Lerp(s.nape.position, s.skull.position, 0.16) : s.nape.position
    put('neck', neck, Q.Slerp(trunk, rotate(s.skull), 0.54))
    // The source head pivots at the upper neck, below the eye-line.
    const skull = rotate(s.skull)
    const head = s.skull.position.add(new V(-0.016, -0.075, 0).applyRotationQuaternion(skull))
    if (capture) {
      const toHead = head.subtract(neck)
      const length = delta('head', 'neck').length() * scale
      head.copyFrom(neck).addInPlace(toHead.normalize().scale(length * 1.1))
    }
    put('head', head, skull)
    if (eyeCenter)
      s.gaze = head.add(new V(eyeCenter.z, eyeCenter.y, eyeCenter.x).applyRotationQuaternion(skull))
    for (const { name, full } of bind)
      if (/^spine\d*$/.test(name)) {
        const f = clamp((full.getTranslation().y - hip.y) / (top.y - hip.y))
        put(name, V.Lerp(s.body.position, neck, f), Q.Slerp(Q.Identity(), trunk, 0.48 + f * 0.52))
      }
    sides.forEach((side, i) => {
      const [thigh, shin, upper, lower] = s.bones.slice(i * 4, i * 4 + 4)
      const foot = s.boots[i],
        hand = s.hands[i]
      const wrist = lower.position.add(
        new V(0, -0.345 * lower.scaling.y, 0).applyRotationQuaternion(rotate(lower))
      )
      line(side + 'upleg', side + 'leg', thigh.position, shin.position)
      line(side + 'leg', side + 'foot', shin.position, foot.position)
      put(side + 'foot', foot.position, rotate(foot))
      line(side + 'arm', side + 'forearm', upper.position, lower.position)
      const axis = up.applyRotationQuaternion(rotate(hand))
      // The bow socket is rotated by +90° to put its local X along the riser.
      // Its local Y points back down the arrow, from the grip to the archer.
      if (s.held[i] === 'bow') axis.negateInPlace()
      const forward = hand.position.subtract(lower.position).normalize()
      const held = s.held[i]
      const blade = held === 'saber' || held === 'knife'
      const close = held === 'loose' ? 0 : clamp(1 - (s.curl[i][2] ?? 44) / 48)
      const around = new V(0, 0, 1).applyRotationQuaternion(rotate(hand))
      // Roll from the ready pose into the lateral cut as the blade
      // traverses the depth lanes. The knuckles stay normal to the hilt.
      const turn = clamp((across.applyRotationQuaternion(rotate(hand)).z - 0.03) / 0.79)
      const pronate = turn * turn * (3 - 2 * turn) * 2.34 - 0.06
      const gripAxis = around.scale(Math.cos(pronate)).add(axis.scale(Math.sin(pronate)))
      const direction = blade
        ? V.Lerp(forward, gripAxis, 0.96 * close).normalize()
        : V.Lerp(forward, axis, held === 'loose' ? 0.055 : 0.21 + 0.76 * close).normalize()
      const draw = held === 'draw'
      const shaft = across.applyRotationQuaternion(rotate(hand)).scale(draw ? -1 : 1)
      const outward = V.Cross(direction, shaft)
        .normalize()
        .scale(i ? 1 : -1)
      const fit = capture && held !== 'loose' && close > 0
      if (saved[i] > 0.025 && saved[i] < 0.17) {
        // The solver targets the grip, not the base of the hand. Place the
        // knuckles over the shaft and derive the wrist from the actual bind length.
        wrist.copyFrom(hand.position)
        if (fit) {
          const radius = draw ? 0.024 : held === 'bow' ? 0.045 : blade ? 0.036 : 0.037
          wrist.addInPlace(outward.scale(close * radius))
          wrist.subtractInPlace(direction.scale(saved[i] + close * (draw ? 0.031 : 0.004)))
        } else {
          if (blade) {
            const along = across.applyRotationQuaternion(rotate(hand))
            const palm = V.Cross(direction, along).normalize()
            wrist.subtractInPlace(palm.scale(0.029 * close))
          } else wrist.z += (i ? 1 : -1) * 0.027 * close
          wrist.subtractInPlace(direction.scale(saved[i] - 0.016 * close))
        }
      }
      line(side + 'forearm', side + 'hand', lower.position, wrist)
      const handTip = wrist.add(direction.scale(0.08))
      const middle = side + 'handmiddle1'
      if (labels.has(middle)) {
        line(side + 'hand', middle, wrist, handTip)
        if (labels.has(side + 'handindex1') && labels.has(side + 'handpinky1') && close > 0.01) {
          const goal = targets.get(side + 'hand')!
          const unit = point(direction).normalize()
          const project = (v: V) => v.subtract(unit.scale(V.Dot(v, unit))).normalize()
          const restSpan = project(
            delta(side + 'handindex1', side + 'handpinky1').applyRotationQuaternion(goal.q)
          )
          const span = project(point(shaft))
          const twist = Math.atan2(V.Dot(unit, V.Cross(restSpan, span)), V.Dot(restSpan, span))
          goal.q = Q.RotationAxis(unit, twist * (draw ? Math.sqrt(close) : close)).multiply(goal.q)
          if (fit) {
            // Pin the wrist to the grip frame, preserve individual phalanx
            // lengths and roll the pads around the shaft, not a fixed world axis.
            const normal = point(outward).normalize(),
              along = point(shaft).normalize()
            const at = point(hand.position)
            for (let f = 0; f < 5; f++) {
              const name = side + 'hand' + digits[f]
              if (![1, 2, 3].every((n) => labels.has(name + n))) continue
              let start = goal.pos.add(delta(name + '1', side + 'hand').applyRotationQuaternion(goal.q))
              if (f && !draw) {
                const offset = start.subtract(at)
                const depth = V.Dot(normal, offset) * scale
                const pad = (held === 'bow' ? 0.047 : 0.037) - 0.002 * s.pressure
                start.addInPlace(normal.scale((Math.max(0, pad - depth) * close) / scale))
                start.subtractInPlace(unit.scale((V.Dot(unit, offset) + 0.004 / scale) * 0.53 * close))
              }
              const strength = clamp(1 - (s.curl[i][f] ?? 48) / 96)
              const squeeze = s.pressure * [0.13, 0.08, 0.11, 0.15, 0.18][f]
              for (let row = 1; row <= 3; row++) {
                const rest = row < 3 ? delta(name + (row + 1), name + row) : delta(name + 3, name + 2)
                const base = rest.applyRotationQuaternion(goal.q).normalize()
                let desired: V
                if (!f) {
                  const r = held === 'bow' ? 0.051 : 0.039
                  const target = at
                    .add(along.scale([0, 0.044, 0.047, 0.028][row] / scale))
                    .add(
                      unit.scale(
                        (draw ? [-0.05, -0.063, -0.047, -0.041] : [0, -0.029, 0.001, 0.027])[row] / scale
                      )
                    )
                    .subtract(normal.scale((draw ? 0.002 : r * [0, 0.72, 1.15, 1.1][row]) / scale))
                  desired = target.subtract(start).normalize()
                } else {
                  const short = f === 4 ? 0.16 : f === 1 ? -0.07 : 0
                  const bend =
                    (draw
                      ? [0, 0.16, 1.19, 2.48]
                      : held === 'bow'
                        ? [0, 0.29, 1.15, 1.93]
                        : [0, 0.41, 1.53, 2.37])[row] +
                    short +
                    squeeze
                  let angle = bend * strength
                  if (!draw) {
                    // Tangent to the grip plus a finger pad. Stop an individual
                    // joint before its segment crosses the cylinder.
                    const offset = start.subtract(at)
                    const x = V.Dot(offset, unit) * scale,
                      y = V.Dot(offset, normal) * scale
                    const r =
                      (held === 'bow' ? 0.035 : held === 'spear' ? 0.023 : 0.022) +
                      (f === 4 ? 0.007 : 0.01) -
                      0.001 * s.pressure
                    const tangent = Math.atan2(x, y) + Math.acos(clamp(r / Math.max(0.001, Math.hypot(x, y))))
                    angle = Math.min(angle, tangent + 0.015)
                  }
                  const drift = draw ? (f === 1 ? 0.09 : f === 2 ? -0.17 : -0.04) : (f - 2.3) * 0.035
                  desired = unit
                    .scale(Math.cos(angle))
                    .subtract(normal.scale(Math.sin(angle)))
                    .add(along.scale(drift))
                    .normalize()
                }
                const q = Q.FromUnitVectorsToRef(base, desired, Q.Identity()).multiply(goal.q)
                targets.set(name + row, { pos: start, q: Q.Slerp(goal.q, q, close) })
                start = start.add(rest.applyRotationQuaternion(targets.get(name + row)!.q))
              }
            }
          }
          // Distribute pronation down the forearm instead of twisting
          // only the last ring of vertices at the glove or wrist.
          if (blade || held === 'bow' || draw) {
            const forearm = targets.get(side + 'forearm')!
            const line = point(wrist.subtract(lower.position)).normalize()
            const diff = goal.q.multiply(forearm.q.conjugate())
            const projected = V.Dot(line, new V(diff.x, diff.y, diff.z))
            const angle = 2 * Math.atan2(projected * (diff.w < 0 ? -1 : 1), Math.abs(diff.w))
            forearm.q = Q.RotationAxis(line, clamp(angle, -1.74, 1.74) * 0.66 * close).multiply(forearm.q)
          }
        }
      } else targets.set(side + 'hand', { pos: point(wrist), q: targets.get(side + 'forearm')!.q })
    })
    // Keep the base retarget calculation independent from authored FK.
    // Local deltas propagate once, even when repeatedly seeking one pose.
    const edited = s.edits && new Map<Bone, Matrix>()
    for (const { b, name, parent, full, local } of bind) {
      const prev = parent ? absolute.get(parent)! : undefined
      const goal = targets.get(name)
      let rel = local
      if (goal) {
        const desired = full.multiply(Matrix.FromQuaternionToRef(goal.q, Matrix.Identity()))
        desired.setTranslation(goal.pos)
        rel = prev ? desired.multiply(prev.clone().invert()) : desired
        absolute.set(b, desired)
      } else {
        const joint = /^(right|left)hand(thumb|index|middle|ring|pinky)([123])$/.exec(name)
        if (joint) {
          const side = Number(joint[1] === 'left'),
            digit = digits.indexOf(joint[2])
          const bend = 1 - (s.curl[side][digit] ?? 48) / 96
          // Close the empty fingers into the palm, keeping the thumb outside.
          const jointIndex = +joint[3] - 1
          const flex =
            [0.59, 1.04, 0.73][jointIndex] + (digit ? s.fist[side] * [0.61, 0.43, 0.24][jointIndex] : 0)
          const angle = (side ? 1 : -1) * bend * flex
          const rot = digit ? Matrix.RotationZ(-angle) : Matrix.RotationY(angle * 0.51)
          rel = rot.multiply(local)
        }
        absolute.set(b, prev ? rel.multiply(prev) : rel)
      }
      const v = new V(),
        q = new Q(),
        size = new V()
      rel.decompose(size, q, v)
      if (edited) {
        const ancestor = parent ? edited.get(parent) : undefined
        const d = s.edits![name]
        const wrist = name === 'righthand' || name === 'lefthand'
        const anchored = wrist || name === 'leftfoot' || name === 'rightfoot'
        if (anchored && ancestor) {
          // The wrist carries the weapon. Keep a planted ankle or grip fixed
          // when the pelvis or elbow is moved, unless selected directly.
          v.copyFrom(V.TransformCoordinates(absolute.get(b)!.getTranslation(), ancestor.clone().invert()))
        }
        if (d) {
          if (!wrist) {
            const shift = point(new V(d[0], d[1], d[2]))
            v.addInPlace(ancestor ? V.TransformNormal(shift, ancestor.clone().invert()) : shift)
          }
          q.multiplyInPlace(Q.FromEulerAngles(d[3], d[4], d[5])).normalize()
        }
        const relative = Matrix.Compose(size, q, v)
        const world = ancestor ? relative.multiply(ancestor) : relative
        edited.set(b, world)
        if (name === 'head' && s.gaze) {
          const rest = absolute.get(b)!
          const g = V.TransformCoordinates(point(s.gaze), rest.clone().invert().multiply(world))
          s.gaze.set(g.z * scale, g.y * scale, g.x * scale)
        }
      }
      b.position = v
      b.rotationQuaternion = q
      b.scaling = size
    }
    for (const m of morphs) {
      const value = s.morphs[m.name]
      if (value !== undefined)
        m.influence = clamp(value, 0, capture && m.name.startsWith('mouthSmile') ? 1.49 : 1)
    }
    skeleton.computeAbsoluteMatrices(true)
    if (pads.length) {
      skeleton.prepare(true)
      for (const correct of pads) correct()
    }
  }
  try {
    drive()
    container.addAllToScene()
    for (const m of visible) {
      m.parent = pivot
      m.position.setAll(0)
      m.rotationQuaternion = Q.Identity()
      m.scaling.setAll(1)
      m.alwaysSelectAsActiveMesh = true
      if (!m.isVerticesDataPresent('color'))
        m.setVerticesData('color', new Float32Array(m.getTotalVertices() * 4).fill(1))
      m.useVertexColors = true
      s.skin.push(m)
      if (capture) performerLight(m)
      if (capture && m.material?.name.endsWith('_body')) pads.push(padContact(m, pivot, s))
      m.receiveShadows = true
      shadow?.(m)
    }
    for (const m of s.bodyMeshes) m.isVisible = false
    s.drive = drive
    s.root.onDisposeObservable.addOnce(() => {
      s.skin.length = 0
      s.gaze = undefined
      s.drive = undefined
      container.dispose()
    })
    return { skeleton, visible, pivot }
  } catch (err) {
    container.dispose()
    s.skin.length = 0
    s.gaze = undefined
    pivot.dispose()
    throw err
  }
}
