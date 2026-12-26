// Run this module inside the Ego browser task from scripts/cast.mjs.
// All pixels of the actor come from the game's render pass. Only the
// gradient behind the transparent scene is added at card export.
export async function exportCast(p, project, base = 'http://localhost:4173') {
  const fs = await import('node:fs/promises')
  const url = base + '/?debug'
  await p.cdp('Emulation.setDeviceMetricsOverride', {
    width: 1740,
    height: 1220,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await p.goto(url)
  await p.click('#solo')
  await p.click('#pick')
  await p.waitForFunction(() => window.duel?.view?.scene?.getFrameId() > 5)
  const entries = await p.evaluate(() =>
    [...document.querySelectorAll('.portrait')].map((el) => [el.id, el.innerText])
  )
  const cards = []
  for (const d of [1, -1]) {
    if (d < 0) await p.click('#lock')
    for (const [i, [id, name]] of entries.entries()) {
      await p.click('#' + id)
      await p.evaluate(
        () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))
      )
      await p.waitForFunction(() => duel.view.scene.isReady())
      for (const side of [false, true]) {
        const result = await p.evaluate(
          ([i, d, side]) => {
            const v = duel.view,
              [key, title] = duel.renderCard(i, d, 0, 0, side)
            if (!v.scene.isReady()) throw Error('Render not ready for ' + key)
            const canvas = document.createElement('canvas')
            canvas.width = 384
            canvas.height = 480
            const g = canvas.getContext('2d')
            const palette = [
              '#8d513f',
              '#a96b40',
              '#ae8945',
              '#674587',
              '#905842',
              '#336868',
              '#41755c',
              '#88623f',
              '#41658b',
              '#866038',
            ]
            const corona = g.createRadialGradient(72, 191, 0, 103, 203, 337)
            corona.addColorStop(0, palette[i] || '#695074')
            corona.addColorStop(0.88, '#15272e')
            corona.addColorStop(1, '#0f1b23')
            g.fillStyle = corona
            g.fillRect(0, 0, 384, 480)
            const { width: w, height: h } = v.canvas
            const crop = 0.518 * h
            const x = 0.31 * w + d * 0.061 * h - crop / 2
            g.imageSmoothingQuality = 'high'
            g.drawImage(v.canvas, x, 0.086 * h, crop, crop * 1.25, 0, 0, 384, 480)
            const skin = v.actors[0].root.getChildMeshes().find((m) => m.name === 'skin')
            return {
              key,
              title,
              material: skin.material.diffuseTexture.url,
              verts: skin.getTotalVertices(),
              jpg: canvas.toDataURL('image/jpeg', 0.975).split(',')[1],
            }
          },
          [i, d, side]
        )
        const { key, title, jpg, ...data } = result
        if (
          title !== name ||
          !key.match(/^[a-z]+$/) ||
          cards.some((c) => c.key === key && c.d === d && c.side === side)
        )
          throw Error('Roster mismatch ' + name + ' ' + key)
        cards.push({ key, d, title, side, ...data, jpg })
      }
    }
  }
  const dir = project + '/public/art/cast'
  await fs.mkdir(dir + '/side', { recursive: true })
  for (const c of cards)
    await fs.writeFile(
      dir + (c.side ? '/side/' : '/') + c.key + (c.d < 0 ? '-blue' : '') + '.jpg',
      Buffer.from(c.jpg, 'base64')
    )
  return cards.map(({ jpg, ...v }) => v)
}
