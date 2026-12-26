import {
  Scene,
  TransformNode,
  StandardMaterial,
  MeshBuilder,
  Color3,
  DynamicTexture,
  Texture,
} from '@babylonjs/core'
import { Arena, ground } from './catalog'
import { Parts, tint } from './models'
export const sourceTile = new Image()
sourceTile.src = '/art/swatches.jpg'
export function stage(scene: Scene, m: Arena) {
  const root = new TransformNode('arena', scene),
    p = new Parts(scene),
    ink = m.theme === 'ink',
    roof = m.theme === 'city',
    dock = m.theme === 'dock',
    sun = m.theme === 'sun'
  const stone = ink || m.theme === 'sky',
    edge = m.edge,
    dark = ink ? '#2e3640' : roof ? '#101531' : '#242932'
  let seed = 119
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const bands = ink
    ? ['#5f6973', '#505965', '#515a64', '#565f69']
    : ['#9b8872', '#a49885', '#b4a990', '#94876f']
  for (let j = 1; j < m.terrain.length; j++) {
    const [a, h] = m.terrain[j - 1],
      [b, k] = m.terrain[j],
      x = (a + b) * 0.5,
      y = (h + k) * 0.5,
      w = Math.hypot(k - h, b - a),
      r = Math.atan2(k - h, b - a)
    const strip = (col: string, v: number, z: number, height: number, d: number) =>
      p.box(col, x, y - v, z, w + 0.011, height, d, r)
    strip(m.floor, 0.113, 0, 0.215, 2.15)
    strip(edge, 0.053, -1.086, 0.055, 0.028)
    strip(dark, 0.247, -1, 0.099, 0.24)
    strip(dark, 0.31, 0, 0.24, 1.97)
    strip(dark, 0.128, 1, 0.12, 0.3)
    if (stone) {
      const cuts = Math.ceil(w / 0.86)
      for (let t = 0; t < cuts; t++) {
        const u = a + ((b - a) * (t + 0.5)) / cuts,
          v = ground(m, u)
        p.box(bands[~~(random() * 4)], u, v - 0.13, -1.074, w / cuts - 0.016, 0.09, 0.075, r)
        p.box(bands[~~(random() * 4)], u, v - 0.024, 0, w / cuts - 0.014, 0.047, 2.1, r)
      }
      strip(edge, 0.226, -1.13, 0.019, 0.025)
    } else if (sun) for (const z of [-0.77, 0, 0.77]) strip('#ffead4', 0.004, z, 0.012, 0.036)
    else {
      strip(dark, 0.33, -1, 0.26, 0.22)
      strip(edge, 0.33, -1.12, 0.028, 0.045)
      for (let j = 0; j < w * 4; j++) {
        const u = a + j * 0.25 * Math.cos(r)
        p.box(dock ? '#eeba54' : '#5cb6e7', u, ground(m, u) - 0.16, -1.11, 0.098, 0.106, 0.016, r + 0.42)
        p.box('#849099', u, ground(m, u), 0, 0.027, 0.008, 2, r)
      }
    }
  }
  for (let i = -41; i <= 41; i++) {
    const x = i * 0.45,
      y = ground(m, x)
    if (stone) {
      const l = ink && Math.abs(x) < 4.95 ? 1 : 6
      for (let k = 0; k < l; k++) {
        const col = bands[~~(random() * 4)]
        p.box(col, x, y - 0.53 - k * 0.395, 0, 0.444, 0.396, 1.982)
        if (l > 1 && k === 0) p.box(bands[1], x, y - 2.3, 0, 0.454, 3.47, 1.95)
      }
    } else {
      p.box(sun ? '#753931' : dock ? '#394650' : '#172341', x, y - 2.17, 0, 0.455, 3.6, 2)
      if (!sun) {
        p.box(dark, x, y - 1.73, -1.05, 0.056, 2.4, 0.13)
        for (let v = 0; v < 4; v++)
          p.box(v === 0 && roof ? '#a54998' : dark, x, y - 0.66 - v * 0.21, -1.028, 0.297, 0.094, 0.06)
      }
    }
  }
  if (ink) {
    for (let j = -20; j <= 20; j++) {
      const x = j * 0.24,
        a = x / 5,
        y = 0.43 - 0.09 * x * x
      p.box(j % 3 ? '#7b8180' : '#636b70', x, y, -0.012, 0.268, 0.49, 2.114, -0.65 * a)
      p.box('#414955', x, y - 0.24, -0.003, 0.265, 0.104, 2.134, -0.65 * a)
      p.box(
        '#555e65',
        x,
        (y + ground(m, x) - 0.33) * 0.5,
        0,
        0.245,
        Math.max(0.01, ground(m, x) - y - 0.33),
        1.96
      )
    }
    for (let j = -8; j <= 8; j++) {
      const x = j * 1.14,
        y = ground(m, x)
      p.box('#787f80', x, y + 0.25, 1.09, 0.131, 0.56, 0.133)
      p.box('#cec5ab', x, y + 0.54, 1.09, 0.195, 0.064, 0.19)
      p.oval('#767570', x, y + 0.627, 1.09, 0.142, 0.161, 0.14)
      for (const k of [0.08, 0.445]) p.box('#b3a58b', x, y + k, 1.09, 0.153, 0.026, 0.15)
      if (j < 8) {
        const k = ground(m, x + 1.14) - y
        for (const gap of [0.22, 0.57, 0.92]) {
          const a = y + (k * gap) / 1.14 + 0.263
          p.box('#847e73', x + gap, a, 1.09, 0.029, 0.205, 0.049)
          if (gap === 0.57) {
            p.box('#b6a98d', x + gap, a, 1.083, 0.155, 0.155, 0.058, 0.785)
            p.box('#505960', x + gap, a, 1.05, 0.099, 0.099, 0.042, 0.785)
            p.oval(edge, x + gap, a, 1.018, 0.064, 0.064, 0.04)
          }
        }
        for (const a of [0.36, 0.165])
          p.box(
            '#7a7771',
            x + 0.57,
            y + a + k * 0.5,
            1.09,
            Math.hypot(k, 1.14),
            0.053,
            0.062,
            Math.atan2(k, 1.14)
          )
      }
    }
  }
  if (sun)
    for (let j = -9; j <= 9; j++) p.box('#ffc392', j, ground(m, j) - 0.5, -1, 0.079, 0.526, 0.054, 0.76)

  if (ink) {
    for (const dir of [-1, 1])
      for (let q = 0; q < 3; q++) {
        const x = dir * (3.92 + q * 1.16),
          y = ground(m, x) - 0.39
        p.box('#353237', x, y, -1.2, 0.12, 0.137, 0.52)
        p.cone('#433028', x, y - 0.16, -1.43, 0.023, 0.023, 0.344)
        p.oval('#d5321b', x, y - 0.5, -1.43, 0.346, 0.413, 0.346)
        for (let k = 0; k < 7; k++) {
          p.cone(
            k === 0 || k === 6 ? '#302627' : '#ff8852',
            x,
            y - 0.5 + (k - 3) * 0.061,
            -1.43,
            0.358 - 0.017 * (k - 3) ** 2,
            0.358 - 0.017 * (k - 3) ** 2,
            k === 0 || k === 6 ? 0.062 : 0.011
          )
        }
        p.cone('#fbc752', x, y - 0.742, -1.43, 0.048, 0.049, 0.13)
        p.cone('#af3823', x, y - 0.87, -1.43, 0.078, 0.038, 0.19)
      }
    for (let j = 0; j < 82; j++) {
      const x = random() * 16 - 8,
        y = ground(m, x) - 0.25
      for (let k = 0; k < 1 + 5 * random(); k++)
        p.oval(
          k % 2 ? '#394232' : '#576241',
          x + k * 0.02,
          y - k * 0.047,
          -1.135,
          0.043,
          0.12,
          0.025,
          (k % 2 ? 1 : -1) * 0.73
        )
    }
  }
  if (sun) {
    for (let j = -12; j < 13; j++) {
      const x = j * 0.75,
        y = ground(m, x)
      p.box('#363546', x, y - 1.4, -1.01, 0.729, 1.16, 0.14)
      for (let k = 0; k < 5; k++) p.box('#252639', x, y - 1.04 - 0.16 * k, -1.103, 0.565, 0.074, 0.05)
      p.box('#deaa89', x, y - 0.791, -1.134, 0.726, 0.053, 0.033)
    }
  }
  if (m.theme === 'sky') {
    for (let j = -8; j <= 8; j++) {
      const x = j * 0.945,
        y = ground(m, x) - 0.577
      const r = Math.atan2(ground(m, x + 0.2) - ground(m, x - 0.2), 0.4)
      p.box('#624535', x, y, -1.031, 0.296, 0.296, 0.06, r + 0.785)
      p.box('#f3b956', x, y, -1.077, 0.229, 0.229, 0.054, r + 0.785)
      p.box('#363448', x, y, -1.115, 0.18, 0.18, 0.042, r + 0.785)
      p.oval('#9fe3e7', x, y, -1.142, 0.129, 0.129, 0.05)
      for (const side of [-1, 1]) {
        const u = x + side * 0.297 * Math.cos(r),
          v = y + side * 0.297 * Math.sin(r)
        p.box('#edbc61', u, v, -1.046, 0.23, 0.029, 0.053, r)
        p.box('#edbc61', u, v - 0.057, -1.046, 0.145, 0.022, 0.053, r)
      }
    }
  }
  if (roof || dock) {
    for (let j = -7; j <= 7; j++) {
      const x = j * 1.203,
        y = ground(m, x)
      p.box('#14192b', x, y - 0.697, -1.107, 0.737, 0.218, 0.085)
      for (let k = -3; k <= 3; k++)
        p.box(
          k === 1 || k === -1 ? '#e1fbff' : edge,
          x + k * 0.089,
          y - 0.694,
          -1.18,
          0.058,
          0.11,
          0.09,
          -0.37
        )
      if (dock) {
        p.box('#42434c', x, y + 0.176, 1, 0.055, 0.48, 0.08)
        p.box('#efcc81', x, y + 0.394, 1, 0.116, 0.098, 0.08)
        if (j < 7) {
          const delta = ground(m, x + 1.203) - y
          p.box(
            '#c7aa77',
            x + 0.6015,
            y + 0.364 + delta * 0.5,
            1,
            Math.hypot(1.203, delta),
            0.027,
            0.046,
            Math.atan2(delta, 1.203)
          )
        }
      }
    }
  }
  const terrain = p.bake(root, roof || dock ? 0.58 : 0.09)
  // World-space UVs keep masonry grain continuous across the bevels.
  const scale = stone ? 0.465 : 0.63
  const pos = terrain.getVerticesData('position')!,
    norm = terrain.getVerticesData('normal')!,
    uv = terrain.getVerticesData('uv')!,
    col = terrain.getVerticesData('color')!
  for (let j = 0; j < pos.length / 3; j++) {
    const x = pos[j * 3],
      y = pos[j * 3 + 1],
      z = pos[j * 3 + 2]
    uv[j * 2] = (Math.abs(norm[3 * j]) > 0.85 ? z : x) * scale
    uv[j * 2 + 1] = (Math.abs(norm[3 * j + 1]) > 0.85 ? z : y) * scale
    const gain = Math.min(1.09, Math.max(0.36, 1.09 + (y - ground(m, x)) * 0.329))
    for (let k = 0; k < 3; k++) col[j * 4 + k] *= gain * (sun ? 1.09 : stone ? 1.68 : 1.96)
  }
  terrain.setVerticesData('uv', uv)
  terrain.setVerticesData('color', col)
  const len = 768,
    texture = new DynamicTexture('surface', { width: len, height: len }, scene, true)
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  texture.anisotropicFilteringLevel = 6
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.fillStyle = sun ? '#e4d8d3' : '#aeadab'
  ctx.fillRect(0, 0, len, len)
  if (!sun && sourceTile.naturalWidth) {
    const w = sourceTile.naturalWidth * 0.5,
      h = sourceTile.naturalHeight * 0.5
    ctx.globalAlpha = 0.88
    ctx.drawImage(sourceTile, stone ? 2 : w + 2, 2, w - 4, h - 4, 0, 0, len, len)
    ctx.globalAlpha = 1
  }
  if (sun) {
    for (let j = 0; j < 27000; j++) {
      ctx.fillStyle = j % 3 ? '#63383344' : '#fff7eb99'
      ctx.fillRect(random() * len, random() * len, 1 + random() * 3, 2 + random() * 3)
    }
    for (let j = 0; j < 17; j++) {
      ctx.fillStyle = '#67463852'
      ctx.fillRect(0, Math.round(random() * len), len, 0.7)
    }
  }
  texture.update()
  ;(terrain.material as StandardMaterial).diffuseTexture = texture

  terrain.receiveShadows = true
  const moving: { mesh: TransformNode; side: number }[] = []
  for (const side of [-1, 1]) {
    const x = side * 7.22,
      y = ground(m, x)
    if (ink) {
      for (let k = 0; k < 7; k++) {
        const u = x + (random() - 0.46) * 1.44,
          z = 3 + random() * 2,
          r = (random() - 0.45) * 0.26
        p.cone('#293c3d', u, 1, z, 0.113, 0.062, 8, r)
        for (let j = 0; j < 10; j++) {
          const v = j * 0.53,
            U = u - (v - 1) * Math.tan(r)
          p.cone('#5a6256', U, v, z, 0.109, 0.103, 0.05, r)
          if (j > 3) {
            const side = random() < 0.5 ? -1 : 1
            p.cone('#354339', U + side * 0.171, v + 0.096, z, 0.024, 0.014, 0.404, -side * 1.064)
            for (let q = 0; q < 5; q++) {
              const turn = side * (-0.61 - 1.85 * random()),
                l = 0.27 + 0.16 * random()
              p.oval(
                q % 2 ? '#30463e' : '#3b5842',
                U + side * (0.071 + q * 0.06) - l * 0.44 * Math.sin(turn),
                v + 0.052 + q * 0.032 + l * 0.44 * Math.cos(turn),
                z,
                0.042,
                l,
                0.034,
                turn,
                0,
                0,
                3
              )
            }
          }
        }
      }
    } else if (stone) {
      for (let j = 0; j < 3; j++) {
        const u = x + side * j * 1.8,
          z = 3 + j
        p.cone('#d6bd9d', u, 1.4, z, 0.59, 0.457, 6)
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6
          p.cone('#b59b77', u + Math.cos(a) * 0.237, 2.42, z + Math.sin(a) * 0.237, 0.074, 0.042, 2.52)
        }
        for (let k = 0; k < 5; k++)
          p.box(k % 2 ? edge : '#814634', u, 3.29 + k * 0.172, z - 0.27, 0.307, 0.313, 0.044)
        p.box(edge, u, 3.47, z - 0.306, 0.145, 0.145, 0.046, 0.785)
        for (const h of [0.98, 1.13, 3.75, 4.2, 4.4])
          p.cone(h === 4.2 ? edge : '#978063', u, h, z, 0.79, 0.755, 0.148)
        p.box('#d7b277', u, 4.56, z, 0.968, 0.23, 0.876)
      }
    } else if (sun) {
      p.cone('#454458', x, 1.43, 2, 0.057, 0.038, 3.62)
      const fabric = new Parts(scene)
      for (let j = 0; j < 5; j++)
        fabric.cone(
          j % 2 ? '#e96323' : '#faf2de',
          j * 0.152 * side,
          0,
          0,
          0.264 - j * 0.03,
          0.23 - j * 0.03,
          0.172,
          -side * Math.PI * 0.5
        )
      const sock = fabric.bake(root, 0.08)
      sock.position.set(x, 3.1, 2)
      moving.push({ mesh: sock, side })
      for (const h of [1.04, 1.45, 2.79]) p.cone('#b39673', x, h, 2, 0.07, 0.078, 0.13)
      p.box('#333243', x, 2.246, 2, 0.8, 0.434, 0.158)
      for (let k = 0; k < 2; k++)
        for (let j = -2; j <= 2; j++)
          p.oval('#fff6cc', x + j * 0.139, 2.17 + 0.157 * k, 1.89, 0.119, 0.119, 0.087)
    } else {
      for (let j = 0; j < 4; j++) {
        const u = x + side * (j % 2) * 2.4,
          v = y - 1 + (j % 2) * 0.56 + Math.floor(j / 2) * 1.21
        p.box(roof ? '#151d32' : j % 2 ? '#875141' : '#1e4559', u, v, 3, 2.36, 1.18, 1.2)
        for (let k = -6; k <= 6; k++)
          p.box(roof ? edge : '#172f3d', u + k * 0.174, v, 2.38, 0.029, 1.07, 0.05)
      }
    }
  }
  if (roof || dock) {
    for (const side of [-1, 1]) {
      const x = side * 7.22,
        y = ground(m, x)
      p.cone('#484254', x, y + 1.3, 2, 0.095, 0.062, 2)
      p.cone('#ff4d36', x, y + 2.3, 2, 0.143, 0.127, 0.19)
      p.cone('#f4dfdf', x, y + 2.38, 2, 0.145, 0.12, 0.034)
      for (let k = 0; k < 6; k++) p.box(edge, x, y + 1.16 + k * 0.136, 2, 0.118, 0.044, 0.122)
    }
  }
  const decor = p.bake(root, 0.15)
  const animate = (now: number, show: boolean) => {
    decor.setEnabled(show)
    for (const { mesh, side } of moving) {
      mesh.setEnabled(show)
      mesh.rotation.z = side * (-0.247 + 0.116 * Math.sin(now * 0.0043) + 0.037 * Math.sin(now * 0.0172))
      mesh.rotation.y = 0.187 * Math.sin(now * 0.0072)
    }
  }
  const shadows = [0, 1].map(() => {
    const blob = MeshBuilder.CreateDisc('contact', { radius: 0.5, tessellation: 24 }, scene),
      mat = new StandardMaterial('contact', scene)
    blob.parent = root
    blob.rotation.x = Math.PI / 2
    blob.scaling.set(1.1, 0.52, 1)
    mat.diffuseColor = Color3.Black()
    mat.backFaceCulling = false
    // Fade out to the rim instead of drawing a hard ellipse under the boots.
    const pos = blob.getVerticesData('position')!
    const colors = new Float32Array(blob.getTotalVertices() * 4).fill(1)
    for (let i = 0; i < blob.getTotalVertices(); i++)
      colors[4 * i + 3] = Math.max(0, 1 - 2 * Math.hypot(pos[3 * i], pos[3 * i + 1]))
    blob.setVerticesData('color', colors)
    blob.hasVertexAlpha = true
    mat.alpha = 0.72
    blob.material = mat
    return blob
  })
  return { root, decor, shadows, animate }
}
