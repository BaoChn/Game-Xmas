// Exercise the production loader without making a request to the real CDN.
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const endpoint = 'http://cdn.baow.cn/app/xmas/'
const dist = new URL('../dist/', import.meta.url)
const cdn = new URL('../dist-cdn/', import.meta.url)
const files = await readdir(cdn)
const entry = files.find((f) => f.endsWith('.js'))
const snow = files.find((f) => f.startsWith('snow-'))
assert(entry && snow)
for (const file of files) {
  assert.match(file, /-[a-zA-Z]{12}\.(js|webp)$/)
  assert.deepEqual(await readFile(new URL(file, cdn)), await readFile(new URL('assets/' + file, dist)))
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})
try {
  for (const scenario of ['success', 'missing', 'corrupt', 'timeout', 'mixed-content']) {
    // HTTPS pages block HTTP fetches before they reach the route handler.
    const mixed = scenario === 'mixed-content'
    const base = (mixed ? 'https' : 'http') + '://winter.invalid/subdirectory/'
    const page = await browser.newPage()
    const attempts = new Set()
    const local = new Set()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', async (route) => {
      const url = route.request().url()
      const name = url.split('/').pop()
      if (url.startsWith(endpoint)) {
        assert(files.includes(name))
        attempts.add(name)
        const headers = { 'Access-Control-Allow-Origin': '*' }
        if (scenario === 'timeout') return
        if (scenario === 'missing' && name === snow) return route.fulfill({ status: 404, headers })
        if (scenario === 'corrupt' && name === entry)
          return route.fulfill({ body: 'throw new Error("Unverified")', headers })
        return route.fulfill({ headers, body: await readFile(new URL(name, cdn)) })
      }
      assert(url.startsWith(base), url)
      const path = url.slice(base.length) || 'index.html'
      if (files.includes(name)) {
        if (!mixed) assert(attempts.has(name), 'Local request before CDN ' + name)
        local.add(name)
      }
      const contentType = path.endsWith('.js')
        ? 'application/javascript'
        : path.endsWith('.css')
          ? 'text/css'
          : path.endsWith('.webp')
            ? 'image/webp'
            : 'text/html'
      return route.fulfill({ contentType, body: await readFile(new URL(path, dist)) })
    })
    await page.goto(base)
    await page.locator('main.ready').waitFor()
    await page.getByRole('button', { name: '互动引导' }).click()
    await page
      .locator('.guide img')
      .first()
      .evaluate((img) => img.decode())
    assert.deepEqual(attempts, new Set(mixed ? [] : files))
    const fallbackFiles = files.filter((name) => !name.startsWith('miniature-'))
    const expected = {
      success: [],
      missing: [snow],
      corrupt: [entry],
      timeout: fallbackFiles,
      'mixed-content': fallbackFiles,
    }
    assert.deepEqual(local, new Set(expected[scenario]))
    assert.deepEqual(errors, [])
    await page.close()
    console.log('CDN ' + scenario + ' OK')
  }
} finally {
  await browser.close()
}
