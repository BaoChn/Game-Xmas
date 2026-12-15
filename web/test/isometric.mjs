// Rebuild the two transparent compatibility plates from the actual models.
// Run from web/ with node test/isometric.mjs [town|lodge|transit].
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const names = process.argv.length > 2 ? process.argv.slice(2) : ['town', 'transit', 'lodge']
if (names.some((name) => !['town', 'transit', 'lodge'].includes(name)))
  throw new Error('Expected town, lodge or transit')
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  for (const name of names) {
    const page = await browser.newPage()
    await page.route('https://v4.gh-proxy.org/**', (route) => route.abort())
    await page.addInitScript(() => localStorage.setItem('xmas.style', 'iso'))
    await page.route('**/plate', (r) => r.fulfill({ body: '<!doctype html>', contentType: 'text/html' }))
    await page.goto(server.resolvedUrls.local[0] + 'plate')
    const data = await page.evaluate(async (name) => {
      const room = name === 'lodge'
      const { rail, air, mask, isSteam } = await import('/src/iso/transit.js')
      const { makeMap, frameFor, placeCamera } = await import('/src/iso/map.js')
      const T = await import('/node_modules/three/build/three.module.js')
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFShadowMap
      const { width, height, mid } = frameFor(room)
      const density = room ? 60 : 48
      renderer.setSize(Math.round(width * density), Math.round(height * density), false)
      const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 160)
      placeCamera(camera, 0, mid, width, height)
      const map = makeMap(room)
      map.update({ t: 1, decorations: [], lamps: {}, greeting: 0, lit: false, photo: '', snowy: null })
      if (room) {
        // The moving cat and ball are drawn over the seat from the existing sprite sheet.
        map.scene.traverse((o) => {
          if (o.parent?.userData.action === 'cat' && o.isGroup) o.visible = false
        })
      } else {
        for (const node of map.scene.children) {
          if (node.userData.action === 'train' || node === map.sleigh || isSteam(node)) node.visible = false
        }
      }
      function bakeTransport() {
        const sheet = document.createElement('canvas')
        sheet.width = rail.cell * rail.count
        sheet.height = air.y + air.cell * 4
        const c = sheet.getContext('2d')
        const { scene } = map
        const cars = scene.children.filter((o) => o.userData.action === 'train')
        const buildings = ['door', 'clock', 'arch', 'post', 'bakery']
        renderer.shadowMap.enabled = false
        for (const node of scene.children)
          node.visible = buildings.includes(node.userData.action) || !!node.isLight
        // Tiny alpha stencil keeps the rear tracks behind the roofs.
        scene.traverse((o) => {
          if (o.isSprite || o.isPoints) o.visible = false
        })
        scene.overrideMaterial = new T.MeshBasicMaterial()
        renderer.setSize(mask.w, Math.round((mask.w * height) / width), false)
        renderer.render(scene, camera)
        c.drawImage(renderer.domElement, mask.x, mask.y)
        scene.overrideMaterial = null
        for (const node of scene.children) node.visible = !!node.isLight
        function setup(spec) {
          renderer.setSize(spec.cell, spec.cell, false)
          placeCamera(camera, 0, spec.mid ?? 0, spec.span, spec.span)
        }
        function sample(x, y) {
          renderer.render(scene, camera)
          c.drawImage(renderer.domElement, x, y)
        }
        setup(rail)
        cars.forEach((car, index) => {
          car.visible = true
          car.position.set(0, 0, 0)
          for (let i = 0; i < rail.count; i++) {
            car.rotation.y = (2 * Math.PI * i) / rail.count
            sample(i * rail.cell, index * rail.cell)
          }
          car.visible = false
        })
        setup(air)
        map.sleigh.visible = true
        for (let i = 0; i < air.count * 2; i++) {
          map.update({ t: (2 * Math.PI * i) / (air.count * 6.9) })
          map.sleigh.position.set(0, 0, 0)
          const yaw = i < air.count ? 0 : ((i >= 12 ? 11 - i : i - 7) * Math.PI) / 8
          map.sleigh.children[0].rotation.set(-0.565 * Math.cos(yaw), yaw, 0, 'YXZ')
          sample((i % 4) * air.cell, air.y + Math.floor(i / 4) * air.cell)
        }
        return sheet
      }
      let result
      if (name === 'transit') result = bakeTransport()
      else {
        renderer.render(map.scene, camera)
        result = renderer.domElement
      }
      const url = result.toDataURL('image/webp', name === 'transit' ? 0.88 : 0.93)
      if (!url.startsWith('data:image/webp;')) throw new Error('Failed to encode plate')
      renderer.dispose()
      return url.split(',')[1]
    }, name)
    const bytes = Buffer.from(data, 'base64')
    if (bytes.length < 40000) throw new Error('Empty render ' + name)
    await writeFile(new URL('../src/art/' + name + '.webp', import.meta.url), bytes)
    console.log(name, Math.round(bytes.length / 1024), 'KiB')
    await page.close()
  }
} finally {
  await Promise.all([browser?.close(), server.close()])
}
