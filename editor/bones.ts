import { Matrix, Vector3 } from '@babylonjs/core'
import { jointKey } from '../src/cast'
import { bodyBone, fingerBone } from '../src/choreography'
import type { View } from '../src/view'

const bodyNames: Record<string, string> = {
  hips: '骨盆',
  spine: '腰椎',
  spine1: '胸椎',
  spine2: '上胸',
  neck: '颈部',
  head: '头部',
  shoulder: '锁骨',
  arm: '肩',
  forearm: '肘',
  hand: '腕',
  upleg: '髋',
  leg: '膝',
  foot: '踝',
  toebase: '脚趾',
  thumb: '拇指',
  index: '食指',
  middle: '中指',
  ring: '无名指',
  pinky: '小指',
  eye: '眼球',
  jaw: '下颌',
  masseter: '咬肌',
  upperlip: '上唇',
  caninus: '提唇肌',
  eyeblinkbottom: '下眼睑',
  mouthcorner: '嘴角',
  cheek: '面颊',
  eyeblinktop: '上眼睑',
  innereyebrow: '内眉',
  middleeyebrow: '眉心',
  outereyebrow: '外眉',
  nose: '鼻尖',
  bottomlip: '下唇',
  tongue: '舌头',
  mouthbottom: '下唇侧',
}
export function boneName(id: string) {
  if (bodyNames[id]) return bodyNames[id]
  const side = id.match(/^(right|left|l|r|m)/)?.[0] ?? ''
  const word = id.slice(side.length)
  const f = /^hand([a-z]+)([123])$/.exec(word)
  return (
    (side.startsWith('r') ? '右' : side.startsWith('l') ? '左' : '') +
    (f ? (bodyNames[f[1]] ?? f[1]) + f[2] : (bodyNames[word] ?? word))
  )
}
export const groups = ['全身', '右手', '左手', '面部']
export const groupOf = (id: string) =>
  bodyBone(id) ? 0 : fingerBone(id) ? (id.startsWith('right') ? 1 : 2) : 3

export function boneList(view: View, slot: number) {
  const mesh = view.actors[slot]?.sockets.skin[0]
  return (mesh?.skeleton?.bones ?? [])
    .map((bone) => ({ bone, id: jointKey(bone.name), mesh }))
    .filter((v) => v.bone.getIndex() >= 0 && /^[a-z0-9]{1,64}$/.test(v.id))
}
export type Control = { x: number; y: number; select?: () => void; drag: (dx: number, dy: number) => void }
// Project actual skin bones. Inverse projection at the selected joint's
// depth keeps drags in the screen plane under mirrored and cinema cameras.
export function overlay(
  view: View,
  ctx: CanvasRenderingContext2D,
  slot: number,
  group: number,
  active: string,
  controls: Control[],
  select: (id: string) => void,
  move: (id: string, delta: Vector3) => void
) {
  const { width: w, height: h } = ctx.canvas
  const model = view.actors[slot],
    cam = view.cam
  const viewMatrix = cam.getViewMatrix().clone(),
    proj = cam.getProjectionMatrix().clone()
  const combined = viewMatrix.multiply(proj),
    viewport = cam.viewport.toGlobal(w, h)
  const world = model.root.computeWorldMatrix(true).clone()
  const nodes = boneList(view, slot).filter((n) => groupOf(n.id) === group)
  const points = new Map(
    nodes.map(({ id, bone, mesh }) => [
      id,
      Vector3.Project(bone.getAbsolutePosition(mesh), Matrix.IdentityReadOnly, combined, viewport),
    ])
  )
  const tint = slot ? '#ffb570' : '#6df4d7'
  ctx.save()
  ctx.shadowColor = '#050c19'
  ctx.shadowBlur = 3
  for (const { bone, id } of nodes) {
    const parent = bone.getParent(),
      a = points.get(id)!,
      b = parent && points.get(jointKey(parent.name))
    if (!b || !a) continue
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineWidth = 2
    ctx.strokeStyle = tint + 'ad'
    ctx.stroke()
  }
  for (const { id } of nodes.sort((a, b) => +(a.id === active) - +(b.id === active))) {
    const pt = points.get(id)!
    if (pt.z < 0 || pt.z > 1 || pt.x < 0 || pt.x > w || pt.y < 0 || pt.y > h) continue
    const selected = active === id
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, selected ? 6 : group ? 3.2 : 4.5, 0, 2 * Math.PI)
    ctx.fillStyle = selected ? '#fff8df' : '#101b29'
    ctx.fill()
    ctx.strokeStyle = selected ? '#ffb550' : tint
    ctx.lineWidth = 1.8
    ctx.stroke()
    if (selected) {
      ctx.fillStyle = '#fff6da'
      ctx.font = 'bold 12px system-ui'
      ctx.fillText(boneName(id), pt.x + 10, pt.y - 6)
    }
    controls.push({
      x: pt.x,
      y: pt.y,
      select: () => select(id),
      drag: (dx, dy) => {
        const unproject = (x: number, y: number) =>
          Vector3.Unproject(new Vector3(x, y, pt.z), w, h, world, viewMatrix, proj)
        move(id, unproject(pt.x + dx, pt.y + dy).subtract(unproject(pt.x, pt.y)))
      },
    })
  }
  ctx.restore()
}
