// Test the production HTML and TOML bundles in an isolated browser. All HTTP
// requests are intercepted, including the proxy and the subdirectory fallback.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const raw = 'https://raw.githubusercontent.com/BaoChn/Game-Xmas/main/outs/'
const endpoint = 'https://v4.gh-proxy.org/' + raw
const sha384 = (bytes) => createHash('sha384').update(bytes).digest('base64')
const dist = new URL('../dist/', import.meta.url)
const outs = new URL('../../outs/', import.meta.url)
const html = await readFile(new URL('index.html', dist), 'utf8')
const published = JSON.parse(await readFile(new URL('release.json', outs), 'utf8'))
assert.equal(published.format, 1)
assert(Number.isSafeInteger(published.revision) && published.revision > 0)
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
  assert.deepEqual(published[key], { name, bytes: cdn.length, hash: sha384(cdn) })
  assert(html.includes(name) && html.includes(published[key].hash))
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
  packs[key] = { name, body: cdn, corrupt }
}

// Distinct, tiny modules make a stale common.js incompatible with the new
// entrypoints. Mounting either style proves both files came from this batch.
const next = {
  format: published.format,
  revision: published.revision + 1,
  endpoint: 'https://untrusted.invalid/',
}
for (const key of Object.keys(packs)) {
  const name = key + '-NextRevision.toml'
  const member = key === 'common' ? 'common.js' : 'game.js'
  const code =
    key === 'common'
      ? 'export const version="next"'
      : `
    import { version } from "./common.js"
    export function mount(change) {
      const node=document.createElement('main')
      node.className='ready'
      node.dataset.style='${key}'
      node.dataset.release=version
      const button=document.createElement('button')
      button.textContent='切换风格'
      button.onclick=()=>change('${key === 'iso' ? 'three' : 'iso'}')
      node.append(button)
      document.getElementById('root').append(node)
      return ()=>node.remove()
    }`
  const body = Buffer.from(
    'version = 1\n[files]\n"' + member + '" = "' + Buffer.from(code).toString('base64') + '"\n',
  )
  next[key] = { name, bytes: body.length, hash: sha384(body) }
  packs['next-' + key] = { name, body }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})

async function exercise(scenario, run, { scheme = 'https', release = published, faults = {} } = {}) {
  const base = scheme + '://winter.invalid/subdirectory/'
  const page = await browser.newPage({ viewport: { width: 1024, height: 720 } })
  const requests = [],
    errors = []
  const button = (name) => page.getByRole('button', { name, exact: true })
  const stored = () => page.evaluate(() => localStorage.getItem('xmas.style'))
  // Keep the initial version check pending until the picker is visible.
  const start = hold('release')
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
    // The two packs can download concurrently. Compare each source chain
    // in order, including duplicates and any rollback to bundled files.
    const chains = (list) => Object.groupBy(list, (id) => id.split('-').at(-1))
    assert.deepEqual(chains(requests.splice(0)), chains(wanted), scenario)
    assert.deepEqual(errors, [])
  }
  const commonReady = () => page.getByText('公共资源已就绪，选择风格进入', { exact: true }).waitFor()
  async function ready(style, version = null) {
    await page.locator('main.ready[data-style="' + style + '"]').waitFor()
    assert.equal(await stored(), style)
    assert.equal(await page.locator('main').count(), 1)
    assert.equal(await page.locator('main').getAttribute('data-release'), version)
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
    const headers = { 'Access-Control-Allow-Origin': '*' }
    if (url.startsWith(raw + 'release.json?t=') && /^\d+$/.test(url.split('?t=')[1])) {
      requests.push('release')
      await faults.release
      if (release === 'missing') return route.fulfill({ headers, status: 404 })
      return route.fulfill({ headers, json: release })
    }
    const sources = { cdn: endpoint, local: base + 'assets/', raw }
    const source = Object.keys(sources).find((k) => url.startsWith(sources[k]))
    const key = source && Object.keys(packs).find((k) => url === sources[source] + packs[k].name)
    if (!key) {
      errors.push('Unexpected request: ' + url)
      return route.abort()
    }
    const id = source + '-' + key
    requests.push(id)
    const fault = await faults[id]
    if (fault === 'missing') return route.fulfill({ status: 404, headers })
    if (fault === 'timeout') return
    return route.fulfill({ headers, contentType: 'text/plain', body: packs[key][fault || 'body'] })
  })
  try {
    if (faults['cdn-iso'] === 'timeout') await page.clock.install()
    const manifestRequest = page.waitForRequest((request) =>
      request.url().startsWith(raw + 'release.json?t='),
    )
    await page.goto(base)
    await manifestRequest
    await button('选择 2.5D 风格').waitFor()
    await button('选择 3D 风格').waitFor()
    const meter = page.locator('.launch-options + .launch-download [role=progressbar]')
    await meter.waitFor()
    await page.getByText('正在检查更新', { exact: true }).waitFor()
    expectRequests('release')
    start()
    await run({
      commonReady,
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
    expectRequests()
    console.log('CDN ' + scenario + ' OK')
  } finally {
    start()
    await page.close()
  }
}

try {
  await exercise(
    'on-demand styles',
    async ({ page, button, choose, change, ready, expectRequests, hold, checkGuide, commonReady }) => {
      await page
        .locator('.launch-options img')
        .evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
      await commonReady()
      expectRequests('cdn-common')
      assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '100')
      // Delay one response so the partial percentage can be checked by byte count.
      const release = hold('cdn-iso')
      const partial = Math.floor(
        (100 * packs.common.body.length) / (packs.common.body.length + packs.iso.body.length),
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
      expectRequests('cdn-iso')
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
      expectRequests('release', 'cdn-common', 'cdn-iso')
    },
  )

  await exercise(
    'corrupt CDN, missing local, raw fallback',
    async ({ page, choose, ready, expectRequests, hold, commonReady }) => {
      const resume = hold('local-three')
      await commonReady()
      expectRequests('cdn-common', 'local-common')
      try {
        await choose('three')
        await page.getByText('正在从本地加载', { exact: true }).waitFor()
      } finally {
        resume('missing')
      }
      await ready('three')
      expectRequests('cdn-three', 'local-three', 'raw-three')
    },
    {
      release: { ...next, revision: published.revision - 1 },
      faults: { 'cdn-common': 'missing', 'cdn-three': 'corrupt' },
    },
  )

  // HTTP origins use fetch integrity rather than crypto.subtle. Advance the
  // browser's clock after the pending request rather than sleeping 6.5s.
  await exercise(
    'timeout and failed switch',
    async ({ page, button, change, choose, ready, commonReady, expectRequests }) => {
      await commonReady()
      const stalled = page.waitForRequest(endpoint + packs.iso.name)
      await choose('iso')
      await stalled
      await page.clock.fastForward(7000)
      await ready('iso')
      expectRequests('cdn-common', 'cdn-iso', 'local-iso')
      await change(true)
      await page.getByRole('alert').waitFor()
      await button('返回游戏').click()
      await ready('iso')
      expectRequests('cdn-three', 'local-three', 'raw-three')
      await change(false)
    },
    {
      scheme: 'http',
      release: 'missing',
      faults: {
        'cdn-iso': 'timeout',
        'cdn-three': 'corrupt',
        'local-three': 'missing',
        'raw-three': 'corrupt',
      },
    },
  )

  await exercise(
    'reject a mixed manifest, cancel and retry',
    async ({ page, button, stored, choose, ready, commonReady, faults, expectRequests }) => {
      await page.getByText('公共资源未就绪，选择风格重试', { exact: true }).waitFor()
      expectRequests('cdn-common', 'local-common', 'raw-common')
      delete faults['cdn-common']
      await choose('iso')
      await page.getByRole('alert').waitFor()
      await button('返回选择').click()
      await commonReady()
      assert.equal(await stored(), null)
      expectRequests('cdn-common', 'cdn-iso', 'local-iso', 'raw-iso')
      await choose('three')
      await page.getByRole('alert').waitFor()
      expectRequests('cdn-three', 'local-three', 'raw-three')
      delete faults['cdn-three']
      await button('重试').click()
      await ready('three')
      expectRequests('cdn-three')
    },
    {
      release: { ...next, three: published.three },
      faults: {
        'cdn-common': 'missing',
        'local-common': 'missing',
        'raw-common': 'missing',
        'cdn-iso': 'missing',
        'local-iso': 'missing',
        'raw-iso': 'missing',
        'cdn-three': 'missing',
        'local-three': 'corrupt',
        'raw-three': 'missing',
      },
    },
  )

  await exercise(
    'new release, single snapshot across switches',
    async ({ page, button, choose, ready, commonReady, faults, expectRequests }) => {
      await commonReady()
      expectRequests('cdn-next-common', 'raw-next-common')
      await choose('iso')
      await ready('iso', 'next')
      expectRequests('cdn-next-iso')
      await button('切换风格').click()
      await page.getByRole('alert').waitFor()
      await button('返回游戏').click()
      await ready('iso', 'next')
      expectRequests('cdn-next-three', 'raw-next-three')
      delete faults['raw-next-three']
      await button('切换风格').click()
      await ready('three', 'next')
      expectRequests('cdn-next-three', 'raw-next-three')
      await button('切换风格').click()
      await ready('iso', 'next')
    },
    {
      release: next,
      faults: { 'cdn-next-common': 'missing', 'cdn-next-three': 'missing', 'raw-next-three': 'missing' },
    },
  )

  await exercise(
    'incomplete update rolls back both packs',
    async ({ choose, ready, commonReady, expectRequests }) => {
      await commonReady()
      expectRequests('cdn-next-common')
      await choose('iso')
      await ready('iso')
      expectRequests('cdn-next-iso', 'raw-next-iso', 'cdn-common', 'cdn-iso')
    },
    { release: next, faults: { 'cdn-next-iso': 'missing', 'raw-next-iso': 'missing' } },
  )
} finally {
  await browser.close()
}
