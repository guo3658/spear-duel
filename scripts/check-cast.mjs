// Execute with the task page in Ego. This captures both combatants from
// an actual game scene, leaving the simulation state and the tape intact.
export async function auditCast(p, project, base = 'http://localhost:4173') {
  const fs = await import('node:fs/promises')
  const dir = project + '/docs/投掷测量/'
  for (const side of [true, false]) {
    const checks = []
    const label = side ? '实战角度' : ''
    await p.cdp('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 840,
      deviceScaleFactor: 1,
      mobile: false,
    })
    const panel = async (group) => {
      const cells = []
      for (let i = group * 5; i < group * 5 + 5; i++) {
        await p.goto(base + '/?debug')
        await p.click('#solo')
        await p.click('#map' + (i % 5))
        await p.click('#pick')
        await p.click(side ? '#battleAngle' : '#portraitAngle')
        for (const d of [1, -1]) {
          await p.click('#hero' + i)
          await p.evaluate(
            () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))
          )
          await p.waitForFunction(() => duel.view?.scene?.isReady() && duel.view.scene.getFrameId() > 2)
          await p.evaluate(
            async ([i, d, side]) => {
              const e = document.querySelector('#hero' + i + ' img')
              await e.decode()
              const v = duel.view
              if (
                v.actors[0].root.scaling.x !== d ||
                Math.abs(v.root.rotation.y - (side ? 0 : d * 0.62)) > 1e-6
              )
                throw Error('Live preview facing mismatch ' + i)
              const card = duel.renderCard(i, d)
              const actor = duel.view.actors[0]
              const skin = actor.root.getChildMeshes().find((m) => m.name === 'skin')
              if (
                e.naturalWidth !== 384 ||
                e.naturalHeight !== 480 ||
                !e.src.endsWith((side ? '/cast/side/' : '/cast/') + card[0] + (d < 0 ? '-blue' : '') + '.jpg')
              )
                throw Error('card file ' + card[0])
              window.reference ??= {}
              window.reference[d] = {
                depth: skin.parent.scaling.z,
                rotation: v.cam.rotation.asArray(),
                mode: v.cam.mode,
                card,
                e,
                channels: ['position', 'uv', 'uv3', 'color', 'indices', 'normal'].map((k) =>
                  (k === 'indices' ? skin.getIndices() : skin.getVerticesData(k)).slice()
                ),
                texture: skin.material.diffuseTexture.url,
                normal: skin.material.bumpTexture.url,
              }
            },
            [i, d, side]
          )
          await p.click('#lock')
        }
        await p.waitForFunction(
          () => duel.state?.p?.length === 2 && duel.view.actors.length === 2 && duel.view.scene.isReady()
        )
        const proof = await p.evaluate(
          ([i, side]) => {
            const ref = window.reference[1],
              v = duel.view,
              s = duel.state
            const cameraRotation = v.cam.rotation.asArray()
            const cameraMode = v.cam.mode
            const sheet = document.createElement('canvas')
            sheet.width = 336
            sheet.height = 1632
            const g = sheet.getContext('2d')
            g.fillStyle = '#101419'
            g.fillRect(0, 0, 336, 1632)
            g.imageSmoothingQuality = 'high'
            g.drawImage(ref.e, 0, 0, 336, 420)
            g.drawImage(window.reference[-1].e, 0, 844, 336, 420)
            g.fillStyle = '#ffe0ad'
            g.font = 'bold 30px serif'
            g.textAlign = 'center'
            g.fillText(ref.card[1], 168, 459)
            const check = {
              index: i,
              id: ref.card[0],
              name: ref.card[1],
              map: s.map,
              texture: ref.texture,
              sides: [],
            }
            for (let k = 0; k < 2; k++) {
              const player = s.p[k],
                a = v.actors[k],
                d = player.d,
                ref = window.reference[d]
              if (player.id !== ref.card[0] || d !== 1 - 2 * k) throw Error('lineup')
              const neutral = { ...player, charge: 0, angle: 11, wind: 0, cd: 0, stride: 0, run: 0 }
              a.update(neutral, 1)
              const skin = a.root.getChildMeshes().find((m) => m.name === 'skin')
              if (skin.parent.scaling.z !== ref.depth || a.root.scaling.x !== d)
                throw Error('head orientation')
              if (
                ref.texture !== skin.material.diffuseTexture.url ||
                ref.normal !== skin.material.bumpTexture.url
              )
                throw Error('material ' + player.id)
              const channels = ['position', 'uv', 'uv3', 'color', 'indices', 'normal'].map((t) =>
                t === 'indices' ? skin.getIndices() : skin.getVerticesData(t)
              )
              if (
                !channels.every(
                  (ch, n) =>
                    ch.length === ref.channels[n].length && ch.every((val, j) => val === ref.channels[n][j])
                )
              )
                throw Error(
                  'head ' +
                    player.id +
                    ' direction ' +
                    d +
                    ' mismatch at ' +
                    JSON.stringify(channels.map((ch, n) => ch.findIndex((v, j) => v !== ref.channels[n][j])))
                )
              const det = skin.computeWorldMatrix(true).determinant()
              if (det < 0) throw Error('mirrored ' + player.id)
              if (
                side &&
                (v.root.rotation.y !== 0 ||
                  ref.mode !== cameraMode ||
                  cameraRotation.some((angle, j) => Math.abs(angle - ref.rotation[j]) > 1e-6))
              )
                throw Error('Different battle camera ' + player.id)
              check.sides.push({
                selection: ref.rotation,
                battle: cameraRotation,
                d,
                image: new URL(ref.e.src).pathname,
                vertices: skin.getTotalVertices(),
                determinant: det,
                matched: channels.map((ch) => ch.length),
              })
              // Compare both sides at rest. Add a windup on the portrait sheet.
              if (!side && k) a.update({ ...neutral, charge: 46, angle: 23 }, 1)
              skin.computeWorldMatrix(true)
              const c = v.cam
              if (side) {
                const h = 0.93 * 0.518 * 1.25
                c.mode = cameraMode
                c.orthoTop = h / 2
                c.orthoBottom = -h / 2
                c.orthoLeft = (-h * v.width) / v.height / 2
                c.orthoRight = -c.orthoLeft
                v.lookSide(
                  player.x + d * 0.061 * 0.93,
                  player.y + 1.656 + 0.93 * (0.5 - 0.086 - (0.518 * 1.25) / 2)
                )
              } else {
                const pivot = skin.parent.getAbsolutePosition().clone()
                c.mode = 0
                c.position.set(pivot.x + d * (k ? 1.07 : 0.84), pivot.y - 0.037, pivot.z - 0.82)
                pivot.x += d * 0.037
                pivot.y -= 0.045
                c.setTarget(pivot)
                c.fov = k ? 0.553 : 0.574
              }
              v.scene.render()
              const { width: w, height: h } = v.canvas
              g.fillStyle = '#353942'
              g.fillRect(0, 475 + 789 * k, 336, 364)
              g.drawImage(
                v.canvas,
                (w - (h * 336) / 364) / 2,
                0,
                (h * 336) / 364,
                h,
                0,
                475 + 789 * k,
                336,
                364
              )
            }
            window.cell = sheet.toDataURL('image/jpeg', 0.97)
            return check
          },
          [i, side]
        )
        cells.push(await p.evaluate(() => window.cell))
        checks.push(proof)
        console.log(
          proof.name,
          proof.map,
          proof.sides.map((z) => z.vertices)
        )
      }
      await p.evaluate(async (cells) => {
        const canvas = document.createElement('canvas')
        canvas.width = 1716
        canvas.height = 1644
        const g = canvas.getContext('2d')
        g.fillStyle = '#111619'
        g.fillRect(0, 0, canvas.width, canvas.height)
        for (let i = 0; i < cells.length; i++) {
          const img = new Image()
          img.src = cells[i]
          await img.decode()
          g.drawImage(img, 6 + 342 * i, 6)
        }
        window.board = canvas.toDataURL('image/jpeg', 0.973).split(',')[1]
      }, cells)
      const bytes = await p.evaluate(() => window.board.length),
        pieces = []
      for (let start = 0; start < bytes; start += 300000)
        pieces.push(await p.evaluate((start) => window.board.slice(start, start + 300000), start))
      await fs.writeFile(
        dir + label + (group ? '男角色' : '女角色') + '头像与战斗.jpg',
        Buffer.from(pieces.join(''), 'base64')
      )
    }
    await panel(0)
    await panel(1)
    await fs.writeFile(dir + label + '头像与战斗核对.json', JSON.stringify(checks, null, 2))
  }
}
