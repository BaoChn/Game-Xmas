import { showPicker, showProgress } from './launcher'
import './launcher.css'
import iso from './art/cover-iso.webp?inline'
import classic from './art/cover-classic.webp?inline'

const images = { iso, classic }
const packs = __XMAS_PACKS__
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

async function download(meta, local, report) {
  const abort = new AbortController()
  let timer
  const watch = () => {
    clearTimeout(timer)
    timer = setTimeout(() => abort.abort(), local ? 15000 : 6500)
  }
  try {
    const url = (local ? './assets/' : packs.endpoint) + meta.name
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
      report(offset, local)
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

async function prepare(style, progress) {
  if (!__RELEASE__) {
    const game = style === 'iso' ? await import('./iso-entry') : await import('./classic-entry')
    progress.ready()
    return game
  }
  const needed = ['common', style].filter((key) => !cache.has(key))
  const total = needed.reduce((n, key) => n + packs[key].bytes, 0)
  const received = { common: 0, [style]: 0 }
  let fallback = false
  const report = (key, n, local) => {
    received[key] = n
    fallback ||= local
    const loaded = received.common + received[style]
    progress.update(loaded, total, fallback, loaded === total)
  }
  if (total) progress.update(0, total)
  // Settle both requests before offering retry so any successful pack can be reused.
  const jobs = await Promise.allSettled(
    needed.map(async (key) => {
      const onBytes = (n, local) => report(key, n, local)
      let result
      try {
        result = await download(packs[key], false, onBytes)
      } catch {
        onBytes(0, true)
        result = await download(packs[key], true, onBytes)
      }
      cache.set(key, result)
    }),
  )
  const failed = jobs.find((job) => job.status === 'rejected')
  if (failed) throw failed.reason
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
  if (total) progress.update(total, total, fallback)
  else progress.ready()
  return { mount: game.mount, css: common.css }
}

function pick() {
  document.body.append(host)
  showPicker(host, images, request)
}

async function request(style) {
  if (busy) return
  busy = true
  root.inert = true
  document.body.append(host)
  const progress = showProgress(host, images, style)
  try {
    while (true) {
      let game
      try {
        game = await prepare(style, progress)
      } catch (error) {
        console.warn('资源包加载失败', error)
        const retry = await new Promise((resolve) =>
          progress.error(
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
if (Object.hasOwn(images, saved)) request(saved)
else pick()

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    shutdown?.()
    host.remove()
    sheet.remove()
  })
