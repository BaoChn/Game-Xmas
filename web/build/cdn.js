import { createHash, randomInt } from 'node:crypto'
import { mkdir, readdir, writeFile, unlink, readFile } from 'node:fs/promises'
import { resolve, basename } from 'node:path'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const root = resolve(import.meta.dirname, '..')
const endpoint = 'https://v4.gh-proxy.org/https://raw.githubusercontent.com/BaoChn/Game-Xmas/main/outs/'
const styles = ['iso', 'three']
const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
const suffix = Array.from({ length: 12 }, () => alphabet[randomInt(alphabet.length)]).join('')
const out = resolve(root, '../outs')
const dist = resolve(root, 'dist')
const shared = {
  root,
  configFile: false,
  base: './',
  logLevel: 'warn',
  plugins: [react()],
}

// Rollup shares the engine and common game code between both entries.
// The bootstrap binds each verified module to its dependencies via blob URLs.
async function compile() {
  const bundle = await build({
    ...shared,
    experimental: {
      renderBuiltUrl(name, { hostType }) {
        if (hostType === 'js' && name.endsWith('.webp'))
          return { runtime: 'window.__xmasAssets[' + JSON.stringify(basename(name)) + ']' }
      },
    },
    build: {
      write: false,
      assetsInlineLimit: 0,
      cssCodeSplit: false,
      modulePreload: false,
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        input: Object.fromEntries(styles.map((id) => [id, resolve(root, 'src/' + id + '-entry.js')])),
        preserveEntrySignatures: 'strict',
        output: {
          chunkFileNames: 'common.js',
          entryFileNames: '[name].js',
          assetFileNames: '[name][extname]',
        },
      },
    },
  })
  const files = { common: {}, iso: {}, three: {} }
  for (const file of bundle.output) {
    const name = basename(file.fileName)
    if (file.type === 'chunk') {
      if (file.dynamicImports.length) throw Error('Unexpected dynamic game imports')
      if (file.isEntry) {
        if (file.imports.join() !== 'common.js' || !file.code.includes('"./common.js"'))
          throw Error('Unexpected game dependencies: ' + file.imports.join())
        files[file.name]['game.js'] = Buffer.from(file.code)
      } else {
        if (name !== 'common.js' || file.imports.length) throw Error('Expected a single shared module')
        files.common[name] = Buffer.from(file.code)
      }
    } else if (name.endsWith('.css')) {
      files.common['game.css'] = Buffer.from(file.source)
    } else {
      const group = name.startsWith('three-')
        ? 'three'
        : ['town.webp', 'lodge.webp', 'bakery.webp', 'post.webp', 'arch.webp'].includes(name)
          ? 'iso'
          : 'common'
      files[group][name] = Buffer.from(file.source)
    }
  }
  if (!files.common['common.js'] || !files.common['game.css'] || styles.some((k) => !files[k]['game.js']))
    throw Error('Incomplete game bundle')
  return files
}

async function pack(group, files) {
  // Real UTF-8 TOML, one base64 value per member. This also keeps the bytes
  // independent of MIME sniffing and file-extension handling by the proxy.
  const name = group + '-' + suffix + '.toml'
  let data = 'version = 1\n[files]\n'
  for (const [key, bytes] of Object.entries(files)) {
    if (!/^[\w-]+\.(webp|js|css)$/.test(key)) throw Error('Unexpected packed file: ' + key)
    data += JSON.stringify(key) + ' = "' + bytes.toString('base64') + '"\n'
  }
  const bytes = Buffer.from(data)
  await writeFile(resolve(out, name), bytes)
  await writeFile(resolve(dist, 'assets', name), bytes)
  console.log(name, Math.round(bytes.length / 1024) + ' KiB', Object.keys(files).join(', '))
  return { name, bytes: bytes.length, hash: createHash('sha384').update(bytes).digest('base64') }
}
const groups = await compile()
await mkdir(out, { recursive: true })
await mkdir(resolve(dist, 'assets'), { recursive: true })
// Only replace generated artifacts. Keep unrelated files in the repository.
const generated = /^(common|iso|three)-[a-zA-Z]{12}\.toml$/
const stale = (await readdir(out)).filter((file) => generated.test(file))
const manifest = { format: 1, revision: Date.now() }
for (const [key, files] of Object.entries(groups)) manifest[key] = await pack(key, files)
await writeFile(resolve(out, 'release.json'), JSON.stringify(manifest, null, 2) + '\n')
await build({
  ...shared,
  plugins: [react(), viteSingleFile()],
  define: { __RELEASE__: true, __XMAS_PACKS__: JSON.stringify({ endpoint, ...manifest }) },
  build: { outDir: dist, emptyOutDir: false, copyPublicDir: false, modulePreload: false },
})
const entry = await readFile(resolve(dist, 'index.html'), 'utf8')
if (!entry.includes(endpoint) || entry.length > 550000)
  throw Error('Unexpected bootstrap size or missing manifest')
// This standalone page is also downloadable from the repository. It
// skips local probes when no adjacent assets directory is being deployed.
const single = entry.replace('<html ', '<html data-cdn-only ')
if (single === entry) throw Error('Missing HTML root')
await writeFile(resolve(out, 'index.html'), single)
for (const file of stale) await unlink(resolve(out, file))
for (const file of await readdir(resolve(dist, 'assets'))) {
  const old = generated.test(file) && !styles.concat('common').some((group) => manifest[group].name === file)
  if (old || /^(?:\w+-[a-zA-Z]{12}\.(?:js|webp)|index-[\w-]+\.css)$/.test(file))
    await unlink(resolve(dist, 'assets', file))
}
console.log('Launch page', Math.round(Buffer.byteLength(entry) / 1024) + ' KiB')
