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
  await page.route('https://v4.gh-proxy.org/**', (route) => route.abort())
  await page.addInitScript(() => localStorage.setItem('xmas.style', 'classic'))
  await page.route('**/render', (r) => r.fulfill({ body: '<!doctype html>', contentType: 'text/html' }))
  await page.goto(server.resolvedUrls.local[0] + 'render')
  await page.evaluate(async () => {
    const { Objects } = await import('/src/objects.js')
    const { W, H, defaults } = await import('/src/data.js')
    const { breeds } = await import('/src/houseCat.js')
    const { makeCat } = await import('/src/cat.js')
    const T = await import('/node_modules/three/build/three.module.js')
    window.renderCats = () => {
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
      const size = 420
      renderer.setSize(size, size)
      const sheet = document.createElement('canvas')
      sheet.width = size * 6
      sheet.height = size * Object.keys(breeds).length
      const c = sheet.getContext('2d')
      const camera = new T.OrthographicCamera(-0.72, 0.72, 0.72, -0.72, 0.1, 10)
      camera.position.set(0, 1.06, 7)
      camera.lookAt(0, 0.5, 0)
      const scene = new T.Scene()
      const key = new T.DirectionalLight(0xffeee2, 2.2)
      key.position.set(-1, 1, 2)
      const rim = new T.DirectionalLight(0xbedeff, 2)
      rim.position.set(2, 1, -2)
      scene.add(key, rim, new T.HemisphereLight(0xffedd8, 0xa89e9b, 1.1))
      const poses = [{}, { sleep: 1 }, { play: 1 }, { play: 1 }, { pet: 1 }, { eat: 1 }]
      Object.keys(breeds).forEach((breed, row) => {
        const cat = makeCat(breed)
        scene.add(cat.object)
        poses.forEach((pose, col) => {
          cat.update(col === 3 ? 0.52 : 0.17, pose)
          renderer.render(scene, camera)
          c.drawImage(renderer.domElement, col * size, row * size)
        })
        scene.remove(cat.object)
      })
      renderer.dispose()
      return sheet.toDataURL('image/webp', 0.93).split(',')[1]
    }
    const engine = new Objects(document.body)
    if (!engine.renderer) throw new Error('WebGL 2 is required to render the model previews')
    function frame(id, thumbnail, lamps) {
      const game = {
        // These plates always use the classic perspective camera.
        style: 'classic',
        exploring: false,
        scene: id,
        lamps,
        t: 0.77,
        config: { ...defaults, quality: 2, snow: 0 },
        sleigh: { active: false },
        hideCat: true,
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
      return engine.canvas
    }
    const encode = (canvas) => canvas.toDataURL('image/webp', 0.94).split(',')[1]
    window.render = (id, thumbnail) => encode(frame(id, thumbnail))
    window.renderLamps = () => {
      // The snow background is lit. Capture only the pixels changed by each switch.
      // Both wall lights reach the steps, so a separate row handles both being off.
      const states = [
        { leftLamp: false, rightLamp: false },
        { leftWall: false },
        { rightWall: false },
        { leftWall: false, rightWall: false },
      ]
      const source = frame('snow', false)
      const { width, height } = source
      const top = Math.floor(height / 3)
      const rows = height - top
      const scratch = document.createElement('canvas')
      scratch.width = width
      scratch.height = rows
      const ctx = scratch.getContext('2d', { willReadFrequently: true })
      function capture(canvas) {
        ctx.drawImage(canvas, 0, -top)
        return ctx.getImageData(0, 0, width, rows)
      }
      const lit = capture(source).data
      const sheet = document.createElement('canvas')
      sheet.width = width
      sheet.height = rows * states.length
      const out = sheet.getContext('2d')
      states.forEach((lamps, row) => {
        const image = capture(frame('snow', false, lamps))
        const p = image.data
        for (let i = 0; i < p.length; i += 4) {
          const delta = Math.max(
            Math.abs(lit[i] - p[i]),
            Math.abs(lit[i + 1] - p[i + 1]),
            Math.abs(lit[i + 2] - p[i + 2]),
          )
          // Feather small lighting differences at the edges of each pool.
          p[i + 3] = (delta - 2) * 32
        }
        out.putImageData(image, 0, row * rows)
      })
      return encode(sheet)
    }
  })
  for (const name of ['cats', 'room', 'globe', 'miniature', 'cat', 'snow', 'lamps']) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
    const image = await page.evaluate(
      (name) => {
        if (name === 'cats') return window.renderCats()
        if (name === 'lamps') return window.renderLamps()
        if (name === 'miniature') return window.render('globe', true)
        return window.render(name, false)
      },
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
