import * as T from 'three'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
const el = (s: string) => document.querySelector<HTMLElement>(s)!
const canvas = document.querySelector('canvas')!
const screen = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(25, 1, 1, 3000)
const notice = el('#notice'),
  photo = document.querySelector('img')!
scene.add(new T.HemisphereLight(0xfff7ef, 0xe3eaf6, 1.65))
for (const [x, y, z, color, intensity] of [
  [-2, 3, 4, 0xffebdc, 1.85],
  [4, 1, 2, 0xdde7ff, 0.62],
  [3, 2, -4, 0xffe2c1, 2.25],
]) {
  const l = new T.DirectionalLight(color, intensity)
  l.position.set(x, y, z)
  scene.add(l)
}
let who = 0,
  model: T.Group | undefined,
  progress = 0,
  yaw = 0,
  offset = 0,
  frame = 1,
  start = 0,
  token = 0
const shots = [...document.querySelectorAll<HTMLButtonElement>('nav button')]
const cast = [...document.querySelectorAll<HTMLButtonElement>('section button')]
const focus = [
  [0, 169, 15, 184],
  [-11, 171, 9, 201],
  [-5, 147, 5, 161],
]
function draw() {
  if (!model) return
  const [x, y, z, height] = focus[who]
  const t = Math.min(1, frame)
  const radius =
    Math.max(515, 470 / camera.aspect) * Math.pow(0.41, t) * Math.pow(0.36, Math.max(0, frame - 1))
  const target = new T.Vector3(
    x * t,
    y - (y - height * 0.49) * Math.pow(1 - frame * 0.489, 2) + offset,
    z * t
  )
  camera.position.set(
    target.x + radius * Math.sin(yaw),
    target.y + radius * 0.027,
    target.z + radius * Math.cos(yaw)
  )
  camera.lookAt(target)
  screen.render(scene, camera)
}
function resize() {
  screen.setPixelRatio(Math.min(2, window.devicePixelRatio))
  screen.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  draw()
}
resize()
window.onresize = resize
function stop() {
  cancelAnimationFrame(progress)
  el('#bar').style.width = '0'
}
function shot(i: number) {
  stop()
  offset = 0
  shots.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)))
  if (i < 3) {
    frame = i
    yaw = [0.32, -0.25, 0.16][i]
    draw()
    return
  }
  start = performance.now()
  const animate = (time: number) => {
    const t = Math.min(1, Math.max(0, (time - start) / 5700)),
      p = t * t * (3 - 2 * t)
    frame = 2 * p
    yaw = -0.59 + 0.76 * p
    draw()
    el('#bar').style.width = t * 100 + '%'
    if (t < 1) progress = requestAnimationFrame(animate)
    else shot(2)
  }
  progress = requestAnimationFrame(animate)
}
const materials = (obj: T.Object3D, fn: (m: T.MeshPhongMaterial) => void) =>
  obj.traverse((n) => {
    if (n instanceof T.Mesh) for (const m of [n.material].flat()) fn(m)
  })
function dispose(obj: T.Group) {
  materials(obj, (m) => {
    m.map?.dispose()
    m.normalMap?.dispose()
    m.dispose()
  })
  obj.traverse((n) => {
    if (n instanceof T.Mesh) n.geometry.dispose()
  })
}
async function show(i: number) {
  const key = ++token
  stop()
  if (model) {
    scene.remove(model)
    dispose(model)
    model = undefined
  }
  screen.clear()
  if (photo.src) URL.revokeObjectURL(photo.src)
  photo.hidden = true
  who = i
  el('nav').style.display = i === 3 ? 'none' : 'flex'
  cast.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)))
  const name = cast[i].textContent!
  el('h1').textContent = name
  el('#index').textContent = '0' + (i + 1) + '　/　04'
  el('#details').textContent = i === 3 ? '官方预览图　·　Alembic 原件已归档' : 'FBX　 /　8K 贴图'
  notice.textContent = '正在从本机读取…'
  async function get(code: string) {
    const r = await fetch('/' + name.toLowerCase() + '/' + code, { headers: { 'x-studio': 'screen' } })
    if (!r.ok) throw Error('素材不可用')
    return r
  }
  try {
    if (i === 3) {
      const blob = await (await get('photo')).blob()
      if (token !== key) return
      photo.src = URL.createObjectURL(blob)
      photo.hidden = false
    } else {
      const texture = async (code: string) => {
        const url = URL.createObjectURL(await (await get(code)).blob())
        try {
          return await new T.TextureLoader().loadAsync(url)
        } finally {
          URL.revokeObjectURL(url)
        }
      }
      const [bytes, color, normal] = await Promise.all([
        get('mesh').then((r) => r.arrayBuffer()),
        texture('color'),
        texture('normal'),
      ])
      if (key !== token) {
        color.dispose()
        normal.dispose()
        return
      }
      color.colorSpace = T.SRGBColorSpace
      const loader = new T.LoadingManager()
      // Ignore any absolute texture paths from the artist workstation.
      loader.setURLModifier(() => 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=')
      model = new FBXLoader(loader).parse(bytes, '')
      materials(model, (m) => {
        m.map?.dispose()
        m.normalMap?.dispose()
        // Camilo's companion MTL defines the corneal shell as 77% transmitting.
        if (i === 1 && m.name === 'eye1') {
          m.map = null
          m.normalMap = null
          m.transparent = true
          m.opacity = 0.23
          m.depthWrite = false
          m.needsUpdate = true
          return
        }
        m.map = color
        m.normalMap = normal
        m.color.set(0xffffff)
        m.specular?.set(0x1d1d1d)
        m.needsUpdate = true
      })
      scene.add(model)
      shot(i === 0 ? 2 : 1)
    }
    notice.textContent = ''
  } catch (err) {
    if (token === key) notice.textContent = '未能读取原模，请检查移动硬盘和素材目录。'
    console.error(err)
  }
}
cast.forEach((b, i) => (b.onclick = () => void show(i)))
shots.forEach((b, i) => (b.onclick = () => shot(i)))
canvas.onpointerdown = (e) => {
  stop()
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return
  yaw -= e.movementX * 0.009
  offset = T.MathUtils.clamp(offset + e.movementY * (0.24 - frame * 0.08), -170, 36)
  draw()
}
canvas.onwheel = (e) => {
  stop()
  frame = T.MathUtils.clamp(frame - e.deltaY * 0.0018, 0, 2.6)
  draw()
}
void show(0)
