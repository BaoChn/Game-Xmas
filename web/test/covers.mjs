// Create the two 16:9 style-picker covers from the game scenes, without HUD.
// From web/: node test/covers.mjs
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
  page.on('pageerror', (e) => console.error(e))
  await page.route('**/covers', (route) =>
    route.fulfill({ body: '<!doctype html>', contentType: 'text/html' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'covers')
  await page.evaluate(async () => {
    const { Orbit } = await import('/src/iso/orbit.js')
    const { makeMap, residents } = await import('/src/iso/map.js')
    const { placeCamera } = await import('/src/iso/view.js')
    const { nightSky } = await import('/src/iso/sky.js')
    const { makePerson } = await import('/src/iso/people.js')
    const T = await import('/node_modules/three/build/three.module.js')
    const card = document.createElement('canvas')
    card.width = 800
    card.height = 450
    const c = card.getContext('2d')
    c.imageSmoothingQuality = 'high'
    function encode(source) {
      c.drawImage(source, 0, 0, card.width, card.height)
      for (let quality = 0.92; quality > 0.45; quality -= 0.025) {
        const bytes = card.toDataURL('image/webp', quality).split(',')[1]
        if (bytes.length * 0.75 < 85 * 1024) return bytes
      }
      throw new Error('Cannot encode cover within size target')
    }
    window.drawTown = (style) => {
      const map = makeMap('snow')
      const aspect = card.width / card.height
      let camera
      if (style === 'three') {
        const game = {
          objects: { renderer: true },
          root: { clientWidth: 800, clientHeight: 450 },
          zoom: 41,
          keys: new Set(),
        }
        const view = new Orbit({ game, map, walker: { x: 4.2, z: 4.2, groundAt: () => 0 } })
        view.reset()
        view.update(0)
        camera = view.camera
      } else {
        camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 160)
        placeCamera(camera, 0, -1, 33 * aspect, 33)
      }
      const renderer = new T.WebGLRenderer({ antialias: true })
      renderer.setSize(card.width * 2.5, card.height * 2.5)
      renderer.shadowMap.type = T.PCFShadowMap
      renderer.shadowMap.enabled = true
      const sky = new T.CanvasTexture(nightSky(false, aspect))
      sky.colorSpace = T.SRGBColorSpace
      map.scene.background = sky
      const hero = ['hero', '', [4.26, 4.26], [], 0, 0, 0]
      const t = 1.06
      for (const [id, , [x, z], , gender, hair, outfit] of [...residents, hero]) {
        const actor = makePerson({ gender, hair, outfit }, id === 'hero')
        if (id === 'hero') actor.object.scale.setScalar(1.12)
        actor.object.position.set(x, x < -5 || z < -5 ? 1.52 : 0.02, z)
        actor.object.rotation.y = 0.785 + 0.24 * Math.cos(x)
        actor.update(t, { speed: 0, stride: 0, air: false, wave: id === 'hero' ? 1 : 0, vy: 0 })
        map.scene.add(actor.object)
      }
      map.update({ t, magic: 0.6, lamps: {}, wave: 0, greeting: 2.3 })
      // Leave the clock tower clear in the narrower crop.
      map.sleigh.position.set(-21 * Math.SQRT1_2, 12.6 * Math.SQRT2 - 8, 5 * Math.SQRT1_2)
      if (style === 'three') {
        map.sleigh.position.set(-12, 8.7, 2.2)
        map.sleigh.scale.setScalar(0.75)
      } else map.sleigh.scale.setScalar(1.17)
      camera.layers.enable(1)
      renderer.render(map.scene, camera)
      const image = encode(renderer.domElement)
      renderer.dispose()
      return image
    }
  })
  for (const style of ['iso', 'three']) {
    const data = await page.evaluate((style) => window.drawTown(style), style)
    const bytes = Buffer.from(data, 'base64')
    await writeFile(new URL('../src/art/cover-' + style + '.webp', import.meta.url), bytes)
    console.log(style, Math.ceil(bytes.length / 1024) + ' KiB')
  }
} finally {
  await browser?.close()
  await server.close()
}
