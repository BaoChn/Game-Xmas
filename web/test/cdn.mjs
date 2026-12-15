// Test the production HTML and TOML bundles in an isolated browser. All HTTP
// requests are intercepted, including the proxy and the subdirectory fallback.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const endpoint = 'https://v4.gh-proxy.org/https://raw.githubusercontent.com/BaoChn/Game-Xmas/main/outs/'
const dist = new URL('../dist/', import.meta.url)
const outs = new URL('../../outs/', import.meta.url)
const html = await readFile(new URL('index.html', dist), 'utf8')
const generated = /^(common|iso|three)-([A-Za-z]{12})\.toml$/
const files = (await readdir(outs)).filter((name) => generated.test(name)).sort()
assert.deepEqual(
  files.map((name) => name.match(generated)[1]),
  ['common', 'iso', 'three'],
)
assert.deepEqual(
  (await readdir(new URL('assets/', dist))).filter((name) => generated.test(name)).sort(),
  files,
)
assert.equal(new Set(files.map((name) => name.match(generated)[2])).size, 1)
assert(html.includes(endpoint))

const packs = {}
for (const name of files) {
  const key = name.match(generated)[1]
  const cdn = await readFile(new URL(name, outs))
  const local = await readFile(new URL('assets/' + name, dist))
  assert(cdn.equals(local), 'Local copy differs from ' + name)
  assert(html.includes(name) && html.includes(createHash('sha384').update(cdn).digest('base64')))
  const entries = Array.from(cdn.toString().matchAll(/^"([^"]+)" = "/gm), (m) => m[1])
  assert.equal(entries.includes('game.js'), key !== 'common', name + ' game.js')
  for (const member of ['common.js', 'game.css'])
    assert.equal(entries.includes(member), key === 'common', name + ' ' + member)
  for (const member of ['town.webp', 'lodge.webp', 'bakery.webp', 'post.webp', 'arch.webp'])
    assert.equal(entries.includes(member), key === 'iso', name + ' ' + member)
  assert.equal(entries.includes('transit.webp'), key === 'common')
  for (const member of ['town', 'lodge', 'bakery', 'post', 'arch'])
    assert.equal(entries.includes('three-' + member + '.webp'), key === 'three')
  // Change a single base64 character. Syntax and byte length remain valid, so
  // only integrity checking can distinguish this response from the real file.
  const corrupt = Buffer.from(cdn)
  const offset = cdn.indexOf(' = "') + 4
  assert(offset > 3)
  corrupt[offset] = corrupt[offset] === 65 ? 66 : 65
  packs[key] = { name, cdn, local, corrupt }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})

async function exercise(scenario, run, scheme = 'https') {
  const base = scheme + '://winter.invalid/subdirectory/'
  const page = await browser.newPage({ viewport: { width: 1024, height: 720 } })
  const requests = [],
    errors = []
  const button = (name) => page.getByRole('button', { name, exact: true })
  const stored = () => page.evaluate(() => localStorage.getItem('xmas.style'))
  const faults = {}
  function hold(id) {
    let release
    faults[id] = new Promise((resolve) => {
      release = resolve
    })
    return release
  }
  async function checkGuide() {
    await button('互动引导').click()
    const src = await page
      .locator('.guide img')
      .first()
      .evaluate(async (img) => {
        await img.decode()
        return img.currentSrc
      })
    await page.keyboard.press('Escape')
    return src
  }
  function expectRequests(...wanted) {
    assert.deepEqual(requests.splice(0).sort(), wanted.sort(), scenario)
    assert.deepEqual(errors, [])
  }
  async function ready(style) {
    await page.locator('main.ready[data-style="' + style + '"]').waitFor()
    assert.equal(await stored(), style)
    assert.equal(await page.locator('main').count(), 1)
  }
  async function choose(style) {
    await button(style === 'iso' ? '选择 2.5D 风格' : '选择 3D 风格').click()
  }
  async function change(confirm) {
    await button('切换风格').click()
    const dialog = page.getByRole('dialog', { name: '切换风格' })
    await dialog.getByRole('button', { name: confirm ? '确认切换' : '取消', exact: true }).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (/multiple instances of three\.js/i.test(message.text())) errors.push(message.text())
  })
  await page.route(/^https?:/, async (route) => {
    const url = route.request().url()
    if (url === base) return route.fulfill({ body: html, contentType: 'text/html' })
    const key = Object.keys(packs).find(
      (k) => url === endpoint + packs[k].name || url === base + 'assets/' + packs[k].name,
    )
    if (!key) {
      errors.push('Unexpected request: ' + url)
      return route.abort()
    }
    const source = url.startsWith(endpoint) ? 'cdn' : 'local'
    const id = source + '-' + key
    if (source === 'local' && !requests.includes('cdn-' + key)) errors.push('Premature fallback: ' + key)
    requests.push(id)
    const fault = await faults[id]
    const headers = { 'Access-Control-Allow-Origin': '*' }
    if (fault === 'missing') return route.fulfill({ status: 404, headers })
    if (fault === 'timeout') return
    return route.fulfill({ headers, contentType: 'text/plain', body: packs[key][fault || source] })
  })
  try {
    await page.goto(base)
    await button('选择 2.5D 风格').waitFor()
    await button('选择 3D 风格').waitFor()
    await page
      .locator('.launch-options img')
      .evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
    expectRequests()
    await run({
      page,
      button,
      stored,
      choose,
      change,
      ready,
      faults,
      expectRequests,
      hold,
      checkGuide,
    })
    assert.deepEqual(errors, [])
    console.log('CDN ' + scenario + ' OK')
  } finally {
    await page.close()
  }
}

try {
  await exercise(
    'on-demand styles',
    async ({ page, button, choose, change, ready, expectRequests, hold, checkGuide }) => {
      // Delay one response so the partial percentage can be checked by byte count.
      const release = hold('cdn-iso')
      const partial = Math.floor(
        (100 * packs.common.cdn.length) / (packs.common.cdn.length + packs.iso.cdn.length),
      )
      try {
        await choose('iso')
        await page.locator('[role=progressbar][aria-valuenow="' + partial + '"]').waitFor()
        assert.equal(await page.locator('main').count(), 0)
      } finally {
        release()
      }
      await ready('iso')
      const townImage = await checkGuide()
      expectRequests('cdn-common', 'cdn-iso')
      await change(false)
      await ready('iso')
      expectRequests()
      await change(true)
      await ready('three')
      assert.notEqual(await checkGuide(), townImage)
      expectRequests('cdn-three')
      await change(true)
      await ready('iso')
      expectRequests()
      await page.reload()
      await ready('iso')
      assert.equal(await button('选择 2.5D 风格').count(), 0)
      expectRequests('cdn-common', 'cdn-iso')
    },
  )

  await exercise('missing and corrupt', async ({ page, choose, ready, faults, expectRequests, hold }) => {
    faults['cdn-common'] = 'missing'
    faults['cdn-three'] = 'corrupt'
    const release = hold('local-common')
    try {
      await choose('three')
      await page.getByText('正在从本地加载', { exact: true }).waitFor()
    } finally {
      release()
    }
    await ready('three')
    expectRequests('cdn-common', 'local-common', 'cdn-three', 'local-three')
  })

  // HTTP origins use fetch integrity rather than crypto.subtle.
  await exercise(
    'timeout and failed switch',
    async ({ page, button, change, choose, ready, faults, expectRequests }) => {
      faults['cdn-iso'] = 'timeout'
      await choose('iso')
      await ready('iso')
      expectRequests('cdn-common', 'cdn-iso', 'local-iso')
      faults['cdn-three'] = 'corrupt'
      faults['local-three'] = 'missing'
      await change(true)
      await page.getByRole('alert').waitFor()
      await button('返回游戏').click()
      await ready('iso')
      expectRequests('cdn-three', 'local-three')
      // The previous scene is still active after backing out.
      await change(false)
      expectRequests()
    },
    'http',
  )

  await exercise(
    'cancel and retry',
    async ({ page, button, stored, choose, ready, faults, expectRequests }) => {
      for (const key of Object.keys(packs)) {
        faults['cdn-' + key] = 'missing'
        faults['local-' + key] = 'missing'
      }
      await choose('iso')
      await page.getByRole('alert').waitFor()
      await button('返回选择').click()
      await button('选择 3D 风格').waitFor()
      assert.equal(await stored(), null)
      expectRequests('cdn-common', 'local-common', 'cdn-iso', 'local-iso')
      for (const key of ['common', 'three']) faults['local-' + key] = 'corrupt'
      await choose('three')
      await page.getByRole('alert').waitFor()
      expectRequests('cdn-common', 'local-common', 'cdn-three', 'local-three')
      for (const key of Object.keys(faults)) delete faults[key]
      await button('重试').click()
      await ready('three')
      expectRequests('cdn-common', 'cdn-three')
    },
  )
} finally {
  await browser.close()
}
