import { showPicker, showProgress } from './launcher'
import './launcher.css'
import iso from './art/cover-iso.webp?inline'
import three from './art/cover-three.webp?inline'

const images = { iso, three }
const embedded = __XMAS_PACKS__
const raw = 'https://raw.githubusercontent.com/BaoChn/Game-Xmas/main/outs/'
let packs = embedded
const inflight = new Map()
let localFallback = false
let direct = false
const transferred = {}
const groups = ['common', 'iso', 'three']

// Only the repository itself may publish new executable hashes. Fetch a
// complete, versioned snapshot once per page, never across a style change.
async function checkRelease() {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 4200)
  try {
    const r = await fetch(raw + 'release.json?t=' + Date.now(), {
      cache: 'no-store',
      credentials: 'omit',
      signal: abort.signal,
    })
    if (!r.ok) return
    const next = await r.json()
    if (
      next.format !== embedded.format ||
      !Number.isSafeInteger(next.revision) ||
      next.revision <= embedded.revision
    )
      return
    const suffix = next.common.name.slice(7)
    if (!/^[a-zA-Z]{12}\.toml$/.test(suffix)) return
    if (
      groups.every((k) => {
        const m = next[k]
        return (
          m.name === k + '-' + suffix &&
          /^[A-Za-z0-9+/]{64}$/.test(m.hash) &&
          Number.isSafeInteger(m.bytes) &&
          m.bytes > 0 &&
          m.bytes < 50 * 1024 * 1024
        )
      })
    )
      packs = next
  } catch {
    // A site with local assets must be able to boot without internet.
  } finally {
    clearTimeout(timer)
  }
}
const cache = new Map()
const host = document.createElement('div')
host.id = 'launch'
const sheet = document.createElement('style')
document.head.append(sheet)
const root = document.getElementById('root')
let shutdown
let busy = false

// The generator writes a small, fixed TOML subset. Never evaluate text received
// over the network. Validate the entire archive before creating any blob URLs.
function unpack(buffer) {
  const text = new TextDecoder().decode(buffer)
  const lines = text.trimEnd().split('\n')
  if (lines.shift() !== 'version = 1' || lines.shift() !== '[files]') throw Error('Invalid pack')
  const assets = {}
  const pack = { assets }
  for (const line of lines) {
    const i = line.indexOf(' = ')
    const name = JSON.parse(line.slice(0, i))
    const data = atob(JSON.parse(line.slice(i + 3)))
    const bytes = new Uint8Array(data.length)
    for (let j = 0; j < data.length; j++) bytes[j] = data.charCodeAt(j)
    if (name === 'common.js') pack.entry = moduleUrl(bytes)
    else if (name === 'game.js') pack.code = new TextDecoder().decode(bytes)
    else if (name === 'game.css') pack.css = new TextDecoder().decode(bytes)
    else assets[name] = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
  }
  return pack
}

async function download(meta, base, report) {
  const abort = new AbortController()
  let timer
  const watch = () => {
    clearTimeout(timer)
    timer = setTimeout(() => abort.abort(), base === './assets/' ? 15000 : 6500)
  }
  try {
    const url = base + meta.name
    const options = { signal: abort.signal, credentials: 'omit' }
    // On non-secure origins without Web Crypto, ask fetch to enforce SRI.
    if (!crypto.subtle) {
      if (!('integrity' in Request.prototype)) throw Error('Browser lacks integrity checks')
      options.integrity = 'sha384-' + meta.hash
    }
    watch()
    const response = await fetch(url, options)
    if (!response.ok || !response.body) throw Error('HTTP ' + response.status)
    const reader = response.body.getReader()
    const buffer = new Uint8Array(meta.bytes)
    let offset = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      watch()
      if (offset + value.length > buffer.length) throw Error('Oversize archive')
      buffer.set(value, offset)
      offset += value.length
      report(offset)
    }
    if (offset !== meta.bytes) throw Error('Incomplete archive')
    if (crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-384', buffer)
      if (btoa(String.fromCharCode(...new Uint8Array(digest))) !== meta.hash) throw Error('Checksum mismatch')
    }
    return unpack(buffer)
  } finally {
    clearTimeout(timer)
    abort.abort()
  }
}

function moduleUrl(bytes) {
  return URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }))
}

let meter
let watching = []
function report() {
  const size = watching.reduce((n, k) => n + packs[k].bytes, 0)
  const loaded = watching.reduce((n, k) => n + (transferred[k] || 0), 0)
  meter.update(loaded, size, localFallback, loaded === size)
  if (direct && loaded < size) meter.status('正在从 GitHub 加载')
}

function fetchPack(key) {
  if (cache.has(key)) return Promise.resolve()
  if (inflight.has(key)) return inflight.get(key)
  const meta = packs[key]
  const sources = [embedded.endpoint]
  // A new remote version has no matching local files in an older deployment.
  if (
    packs === embedded &&
    location.protocol !== 'file:' &&
    !document.documentElement.hasAttribute('data-cdn-only')
  )
    sources.push('./assets/')
  sources.push(raw)
  const promise = (async () => {
    for (const base of sources) {
      if (base === './assets/') localFallback = true
      if (base === raw) direct = true
      const track = (n) => {
        transferred[key] = n
        report()
      }
      track(0)
      try {
        const pack = await download(meta, base, track)
        cache.set(key, pack)
        return
      } catch (error) {
        if (base === raw) throw error
      }
    }
  })().finally(() => inflight.delete(key))
  inflight.set(key, promise)
  return promise
}

async function prepare(style) {
  if (!__RELEASE__) {
    const game = style === 'iso' ? await import('./iso-entry') : await import('./three-entry')
    meter.ready()
    return game
  }
  await checked
  watching = shutdown ? [style] : ['common', style]
  report()
  const jobs = await Promise.allSettled(watching.map(fetchPack))
  const failure = jobs.find((j) => j.status === 'rejected')
  if (failure) {
    // If publishing is incomplete, start a coherent bundled release. Never
    // combine a new runtime with old style code or replace an active game.
    if (!shutdown && packs !== embedded) {
      for (const pack of cache.values()) {
        for (const url of Object.values(pack.assets)) URL.revokeObjectURL(url)
        if (pack.entry) URL.revokeObjectURL(pack.entry)
      }
      packs = embedded
      cache.clear()
      for (const k of groups) transferred[k] = 0
      return prepare(style)
    }
    throw failure.reason
  }
  const selected = cache.get(style)
  const common = cache.get('common')
  window.__xmasAssets = { ...common.assets, ...selected.assets }
  // A blob module has no base directory. Link both style entries to the
  // same verified React, Three.js and gameplay module in this document.
  if (!selected.entry) {
    const code = selected.code.replaceAll('"./common.js"', JSON.stringify(common.entry))
    selected.entry = moduleUrl(code)
    delete selected.code
  }
  const game = await import(/* @vite-ignore */ selected.entry)
  meter.ready()
  return { mount: game.mount, css: common.css }
}

let checked
function pick(saved) {
  document.body.append(host)
  let auto
  meter = showPicker(
    host,
    images,
    (style) => {
      clearTimeout(auto)
      request(style)
    },
    saved,
  )
  // Start the shared download immediately. Only the chosen style incurs a
  // second download. A returning player may override their saved selection.
  if (__RELEASE__) {
    meter.status('正在检查更新')
    checked ??= checkRelease()
    checked.then(async () => {
      if (busy || shutdown) return
      watching = ['common']
      try {
        await fetchPack('common')
        if (!busy && !shutdown) meter.ready('公共资源已就绪，选择风格进入')
      } catch {
        if (!busy && !shutdown) meter.status('公共资源未就绪，选择风格重试')
      }
    })
  } else meter.ready('资源已就绪')
  if (saved) auto = setTimeout(() => request(saved), 950)
}

async function request(style) {
  if (busy) return
  busy = true
  root.inert = true
  if (shutdown) {
    document.body.append(host)
    direct = localFallback = false
    meter = showProgress(host, images, style)
  } else {
    for (const button of host.querySelectorAll('.launch-card')) {
      button.disabled = true
      button.classList.toggle('selected', button.dataset.style === style)
    }
  }
  try {
    while (true) {
      let game
      try {
        game = await prepare(style)
      } catch (error) {
        console.warn('资源包加载失败', error)
        const retry = await new Promise((resolve) =>
          meter.error(
            () => resolve(true),
            () => resolve(false),
            !!shutdown,
          ),
        )
        if (retry) continue
        if (!shutdown) return pick()
        return
      }
      // Keep the original game paused and mounted until all downloads and
      // verification have succeeded, including the user's first transition.
      await new Promise((resolve) => setTimeout(resolve, 220))
      shutdown?.()
      sheet.textContent = game.css || ''
      shutdown = game.mount(request)
      try {
        localStorage.setItem('xmas.style', style)
      } catch {
        /* private browsing */
      }
      return
    }
  } finally {
    busy = false
    root.inert = false
    if (shutdown) host.remove()
  }
}

let saved
try {
  saved = localStorage.getItem('xmas.style')
} catch {
  /* storage disabled */
}
pick(Object.hasOwn(images, saved) ? saved : null)

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    shutdown?.()
    host.remove()
    sheet.remove()
  })
