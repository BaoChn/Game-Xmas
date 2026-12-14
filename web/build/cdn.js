import { createHash, randomInt } from 'node:crypto'
import { copyFile, mkdir, readdir, unlink } from 'node:fs/promises'
import { basename, join } from 'node:path'

const endpoint = 'http://cdn.baow.cn/app/xmas/'

// Embedded in index.html. Keep this function independent of build-time imports.
async function start(base, files) {
  const urls = {}
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 3500)
  // Start the script first, then fetch images in parallel. Only verified bytes
  // become object URLs. A failed request leaves that file's local URL in use.
  await Promise.all(
    files.map(async ([file, integrity]) => {
      try {
        if (!('integrity' in Request.prototype)) return
        const response = await fetch(base + file.split('/').pop(), {
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          integrity,
        })
        if (!response.ok) return
        const data = await response.arrayBuffer()
        const type = file.endsWith('.js') ? 'text/javascript' : 'image/webp'
        urls[file] = URL.createObjectURL(new Blob([data], { type }))
      } catch {
        // This also handles missing CORS headers, timeouts and SRI failures.
      }
    }),
  )
  clearTimeout(timeout)
  window.__xmasAssets = urls
  const entry = files[0][0]
  const script = document.createElement('script')
  script.type = 'module'
  script.src = urls[entry] || entry
  if (urls[entry]) {
    script.onerror = () => {
      const local = document.createElement('script')
      local.type = 'module'
      local.src = entry
      document.head.append(local)
    }
    script.onload = () => URL.revokeObjectURL(urls[entry])
  }
  document.head.append(script)
}

function splitAssets() {
  let files
  return {
    name: 'christmas-cdn',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const chunks = Object.values(bundle)
        const entry = chunks.find((file) => file.type === 'chunk' && file.isEntry)
        const html = bundle['index.html']
        if (!entry || !html || chunks.filter((file) => file.type === 'chunk').length !== 1)
          this.error('The CDN build requires a single standalone entry module.')
        const images = chunks.filter((file) => file.fileName.endsWith('.webp'))
        files = [entry, ...images].map((file) => {
          const data = file.type === 'chunk' ? file.code : file.source
          return [file.fileName, 'sha384-' + createHash('sha384').update(data).digest('base64')]
        })
        const script = /<script\b[^>]*src="\.\/([^"]+)"[^>]*><\/script>/
        if (html.source.match(script)?.[1] !== entry.fileName)
          this.error('Missing entry script in index.html')
        const bootstrap =
          '(' + start.toString() + ')(' + JSON.stringify(endpoint) + ',' + JSON.stringify(files) + ')'
        html.source = html.source.replace(script, () => '<script type="module">' + bootstrap + '</script>')
      },
    },
    async writeBundle({ dir }) {
      const cdn = dir + '-cdn'
      await mkdir(cdn, { recursive: true })
      // Only replace files managed by this build. Never empty a custom sibling directory.
      for (const file of await readdir(cdn)) {
        if (/-[A-Za-z]{12}\.(js|webp)$/.test(file)) await unlink(join(cdn, file))
      }
      for (const [file] of files) await copyFile(join(dir, file), join(cdn, basename(file)))
    },
  }
}

export function cdnBuild() {
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const suffix = Array.from({ length: 12 }, () => letters[randomInt(letters.length)]).join('')
  return {
    plugins: [splitAssets()],
    experimental: {
      renderBuiltUrl(file, { hostType }) {
        if (hostType === 'js' && file.endsWith('.webp')) {
          // A Blob entry has no relative base for Vite's default import.meta.url.
          const path = JSON.stringify(file)
          return {
            runtime: '(window.__xmasAssets?.[' + path + '] || new URL(' + path + ',document.baseURI).href)',
          }
        }
      },
    },
    build: {
      modulePreload: false,
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
          entryFileNames: 'assets/[name]-' + suffix + '.js',
          assetFileNames({ names }) {
            return names.some((name) => name.endsWith('.webp'))
              ? 'assets/[name]-' + suffix + '[extname]'
              : 'assets/[name]-[hash][extname]'
          },
        },
      },
    },
  }
}
