// Render compatibility backgrounds and guide thumbnails from the game models.
// Nothing from the interactive HUD or local storage is included in the images.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage()
  await page.route('**/render', (r) => r.fulfill({ body: '<!doctype html>', contentType: 'text/html' }))
  await page.goto(server.resolvedUrls.local[0] + 'render')
  await page.evaluate(async () => {
    const { Objects } = await import('/src/objects.js')
    const { W, H, defaults } = await import('/src/data.js')
    const engine = new Objects(document.body)
    if (!engine.renderer) throw new Error('WebGL 2 is required to render the model previews')
    window.render = (id, thumbnail) => {
      const game = {
        scene: id,
        t: 0.77,
        config: { ...defaults, quality: 2, snow: 0 },
        sleigh: { active: false },
        magic: 0,
        greeting: 0,
        orb: { size: 1 },
        decorations: [],
        treeRevision: 0,
        center: [W / 2, H / 2],
        zoom: 0,
        look: 0,
        left: 0,
        top: 0,
        visibleWidth: W,
        visibleHeight: H,
        scale: thumbnail ? 0.29 : 1,
        lastW: W,
        lastH: H,
        angle: 0,
        energy: 0,
        lit: false,
      }
      if (id === 'cat') {
        game.scene = 'room'
        game.mini = { id: 'cat' }
        game.bag = { fish: 0 }
      }
      engine.show(game.scene, 2)
      // Canvas draws an animated globe over the empty table in compatibility mode.
      if (id === 'globe') engine.active.anchors.spin.parent.visible = thumbnail
      engine.draw(game, '')
      return engine.canvas.toDataURL('image/webp', 0.94).split(',')[1]
    }
  })
  for (const name of ['snow', 'room', 'globe', 'miniature', 'cat']) {
    const image = await page.evaluate(
      (name) => (name === 'miniature' ? window.render('globe', true) : window.render(name, false)),
      name,
    )
    const data = Buffer.from(image, 'base64')
    if (data.length < 10000) throw new Error('Empty render for ' + name)
    await writeFile(new URL('../src/art/' + name + '.webp', import.meta.url), data)
    console.log(name, Math.round(data.length / 1024) + ' KiB')
  }
} finally {
  await browser?.close()
  await server.close()
}
