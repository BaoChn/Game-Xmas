import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const { PI, sin, cos, hypot, atan2 } = Math
const half = PI / 2
const snow = 0xeef7ff,
  cream = 0xffe6b0,
  sugar = 0xfff4db,
  gold = 0xffb12b
const wood = 0x6c2d26,
  spice = 0xac5031,
  cocoa = 0x421d2c,
  navy = 0x153057,
  pine = 0x0d7652
const brass = 0xa35a20,
  red = 0xde2436,
  ice = 0xb3d6fa
const amber = 0xffb037,
  flame = 0xffe188,
  lemon = 0xfff5b1
const signs = [-1, 1]

// A single print sheet is shared by every lit window, dial and shop sign.
// The white swatch in the far corner keeps all the unprinted lamps in that batch.
const prints = {
  window: [4, 4, 248, 248],
  amber: [260, 4, 248, 248],
  crystal: [516, 4, 248, 248],
  clock: [772, 4, 248, 248],
  arch: [4, 268, 672, 142],
  post: [4, 422, 672, 142],
  shop: [4, 576, 672, 142],
}

function shopPrints() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 1024, 1024)

  function ink(name, paint) {
    const [x, y, width, height] = prints[name]
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.rect(0, 0, width, height)
    ctx.clip()
    paint(width, height)
    ctx.restore()
  }
  const polygon = (color, points) => {
    ctx.fillStyle = color
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.fill()
  }

  // Pool the firelight at the bottom. Pale, slanted streaks catch the glass.
  for (const name of ['window', 'amber', 'crystal'])
    ink(name, () => {
      const warm = ctx.createRadialGradient(121, 184, 8, 124, 145, 169)
      warm.addColorStop(0, '#fff9bb')
      warm.addColorStop(0.64, '#ffcf62')
      warm.addColorStop(1, '#e9842e')
      ctx.fillStyle = warm
      ctx.fillRect(0, 0, 248, 248)
      if (name === 'window') {
        for (const mirror of [false, true]) {
          ctx.save()
          if (mirror) {
            ctx.translate(248, 0)
            ctx.scale(-1, 1)
          }
          polygon('#b5422980', [
            [0, 0],
            [65, 0],
            [42, 82],
            [14, 132],
            [35, 248],
            [0, 248],
          ])
          polygon('#f957365c', [
            [4, 0],
            [33, 0],
            [11, 128],
            [19, 248],
            [0, 248],
          ])
          ctx.fillStyle = '#ffcc51'
          ctx.fillRect(0, 130, 22, 7)
          ctx.restore()
        }
      }
      if (name === 'crystal') {
        for (const x of [62, 186]) {
          polygon('#863d47', [
            [x, 14],
            [x + 58, 117],
            [x, 211],
            [x - 58, 117],
          ])
          polygon('#ffc460', [
            [x, 23],
            [x + 53, 117],
            [x, 201],
            [x - 53, 117],
          ])
          polygon('#34aac7', [
            [x, 38],
            [x + 41, 117],
            [x, 189],
            [x - 41, 117],
          ])
          polygon('#a5f7f5', [
            [x, 48],
            [x + 35, 117],
            [x, 181],
            [x - 35, 117],
          ])
          polygon('#ffd967', [
            [x, 81],
            [x + 19, 117],
            [x, 152],
            [x - 19, 117],
          ])
        }
      }
      polygon('#fffce637', [
        [7, 202],
        [193, 0],
        [218, 0],
        [7, 227],
      ])
      polygon('#fffce651', [
        [61, 212],
        [248, 8],
        [248, 14],
        [61, 218],
      ])
    })
  ink('clock', () => {
    const gold = ctx.createRadialGradient(120, 107, 0, 124, 124, 125)
    gold.addColorStop(0, '#fffad7')
    gold.addColorStop(0.85, '#ffe199')
    gold.addColorStop(1, '#f2a555')
    ctx.fillStyle = gold
    ctx.fillRect(0, 0, 248, 248)
    ctx.translate(124, 124)
    ctx.strokeStyle = '#da8e47'
    for (const r of [75, 114]) {
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = '#623921'
    for (let i = 0; i < 60; i++) {
      if (i % 5 !== 0) ctx.fillRect(-1, 106, 2, 6)
      ctx.rotate(PI / 30)
    }
  })
  for (const [key, label, bg] of [
    ['arch', '星光大剧场', '#85152c'],
    ['post', '雪松邮局', '#712039'],
    ['shop', '姜饼商店', '#145441'],
  ]) {
    ink(key, (w, h) => {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      ctx.font = 'bold 109px "Songti SC", "STSong", "Noto Serif CJK SC", serif'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#fff4c3'
      const pitch = label.length === 5 ? 112 : 124
      for (let i = 0; i < label.length; i++)
        ctx.fillText(label[i], w / 2 + pitch * (i - (label.length - 1) / 2), h / 2 + 5)
      for (const x of [43, w - 43]) {
        polygon('#ffd279', [
          [x, 49],
          [x + 14, 71],
          [x, 93],
          [x - 14, 71],
        ])
      }
    })
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function haloTexture() {
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 4096; i++) {
    const d = hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32
    pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - d * d) ** 4)], i * 4)
  }
  const t = new T.DataTexture(pixels, 64, 64)
  t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}

// Decorations, frames, roof layers and masonry share one opaque batch per
// building. Only the panes and their soft spill need separate materials.
function builder(scene) {
  const sheet = shopPrints()
  const finishes = [
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.77 }),
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, map: sheet }),
    new T.MeshBasicMaterial({
      vertexColors: true,
      map: haloTexture(),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: 0.644,
    }),
  ]
  const parts = finishes.map(() => ({ p: [], n: [], c: [], uv: [], indices: [] }))
  const cube = new T.BoxGeometry()
  const bead = new T.SphereGeometry(1, 7, 4)
  const plane = new T.PlaneGeometry()
  const color = new T.Color()
  const frames = new Map()
  let tx = new T.Matrix4()
  const m = new T.Matrix4(),
    normal = new T.Matrix3()
  const v = new T.Vector3(),
    rot = new T.Matrix4()
  function cached(id, make) {
    if (!frames.has(id)) frames.set(id, make())
    return frames.get(id)
  }

  function draw(geometry, c, x, y, z, w = 1, h = 1, d = 1, pass = 0, rotX = 0, rotZ = 0, print) {
    const part = parts[pass],
      attr = geometry.attributes
    const offset = part.p.length / 3
    m.makeScale(w, h, d)
    if (rotX) m.premultiply(rot.makeRotationX(rotX))
    if (rotZ) m.premultiply(rot.makeRotationZ(rotZ))
    m.setPosition(x, y, z).premultiply(tx)
    normal.getNormalMatrix(m)
    color.setHex(c)
    const len = attr.position.count
    for (let i = 0; i < len; i++) {
      v.fromBufferAttribute(attr.position, i).applyMatrix4(m)
      part.p.push(v.x, v.y, v.z)
      const elevation = v.y
      if (pass === 0) {
        v.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normal)
        part.n.push(v.x, v.y, v.z)
      }
      if (pass === 2) part.uv.push(attr.uv.getX(i), attr.uv.getY(i))
      if (pass === 1) {
        if (print) {
          const [u, v, du, dv] = prints[print]
          part.uv.push((u + du * attr.uv.getX(i)) / 1024, 1 - (v + dv * (1 - attr.uv.getY(i))) / 1024)
        } else part.uv.push(0.84, 0.17)
      }
      if (c === snow && pass === 0) {
        // Snow catches sky light along the ridges and cool blue shade under the eaves.
        const light = 1.04 + 0.11 * v.y + 0.067 * T.MathUtils.clamp(elevation - 3.5, -1, 1)
        part.c.push(color.r * light, color.g * light, color.b * (0.35 + 0.72 * light))
      } else part.c.push(color.r, color.g, color.b)
    }
    if (geometry.index) {
      const idx = geometry.index.array
      for (let i = 0; i < idx.length; i++) part.indices.push(idx[i] + offset)
    } else {
      for (let i = 0; i < len; i++) part.indices.push(i + offset)
    }
  }
  function box(c, x, y, z, w, h, d, r = 0, angle = 0, pass = 0) {
    if (!r) draw(cube, c, x, y, z, w, h, d, pass, 0, angle)
    else
      draw(
        cached([w, h, d, r].join(','), () => new RoundedBoxGeometry(w, h, d, 1, r)),
        c,
        x,
        y,
        z,
        1,
        1,
        1,
        pass,
        0,
        angle,
      )
  }
  function ball(c, x, y, z, rx, ry = rx, rz = rx, pass = 0) {
    draw(bead, c, x, y, z, rx, ry, rz, pass)
  }
  function flat(c, x, y, z, r, d, pass = 0) {
    draw(
      cached('dial', () => new T.CylinderGeometry(1, 1, 1, 28)),
      c,
      x,
      y,
      z,
      r,
      d,
      r,
      pass,
      half,
    )
  }
  function cone(c, x, y, z, rTop, rBase, h, sides = 10) {
    draw(
      cached(
        [rTop, rBase, sides].join(','),
        () => new T.CylinderGeometry(rTop, rBase, 1, sides, 1, false, PI / sides),
      ),
      c,
      x,
      y,
      z,
      1,
      h,
      1,
    )
  }
  function arch(c, x, bottom, z, w, h, d, pass = 0) {
    const unit = cached(h + ':' + w, () => {
      const r = w / 2
      const outline = new T.Shape()
      outline.moveTo(-r, 0)
      outline.lineTo(r, 0)
      outline.absarc(0, h - r, r, 0, PI, false)
      outline.closePath()
      return new T.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false, curveSegments: 6 })
    })
    draw(unit, c, x, bottom, z - d * 0.5, 1, 1, d, pass)
  }
  function section(c, coords, z, depth) {
    const shape = new T.Shape(coords.map(([x, y]) => new T.Vector2(x, y)))
    draw(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), c, 0, 0, z - depth / 2)
  }
  function decal(print, x, y, z, w, h) {
    if (sheet) draw(plane, 0xffffff, x, y, z, w, h, 1, 1, 0, 0, print)
  }
  function glow(x, y, z, w, h = w, c = 0xff7313) {
    draw(plane, c, x, y, z, w * 1.11, h * 1.11, 1, 2)
  }
  function place(angle, x, y, z, paint) {
    const prev = tx
    tx = prev.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x, y, z))
    paint()
    tx = prev
  }
  function facade(index, depth, paint) {
    const a = half * index
    place(a, sin(a) * depth * 0.5, 0, cos(a) * depth * 0.5, paint)
  }
  function finish(action, x, z, rot = 0) {
    const root = new T.Group()
    root.userData.action = action
    root.rotation.y = rot
    root.position.set(x, 1.5, z)
    for (let i = 0; i < parts.length; i++) {
      const { p, n, c, uv, indices } = parts[i]
      if (!p.length) continue
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
      if (n.length) g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
      if (uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setIndex(indices)
      const mesh = new T.Mesh(g, finishes[i])
      mesh.castShadow = mesh.receiveShadow = i === 0
      if (i === 2) mesh.raycast = () => {}
      root.add(mesh)
      p.length = n.length = c.length = uv.length = indices.length = 0
    }
    scene.add(root)
    return root
  }
  return { draw, box, decal, ball, flat, cone, arch, section, glow, place, facade, finish }
}

// The local front of a building is +Z. All window frames use the wall as z=0.
function windowPane(b, x, y, w, h, trim = cream, shutter = 0) {
  b.box(wood, x, y, 0.035, w + 0.21, h + 0.19, 0.12)
  b.box(trim, x, y, 0.092, w + 0.15, h + 0.13, 0.1)
  b.box(amber, x, y, 0.15, w, h, 0.07, 0, 0, 1)
  b.box(flame, x, y - 0.095 * h, 0.191, w * 0.93, h * 0.79, 0.025, 0, 0, 1)
  b.decal('window', x, y, 0.205, w * 0.986, h * 0.986)
  b.box(wood, x, y, 0.21, 0.057, h, 0.085)
  b.box(wood, x, y + 0.135 * h, 0.211, w, 0.057, 0.08)
  b.box(wood, x, y - h * 0.5 - 0.058, 0.175, w + 0.31, 0.11, 0.31)
  b.ball(snow, x - 0.04, y - h * 0.5 - 0.016, 0.29, w * 0.63, 0.068, 0.14)
  if (shutter)
    for (const side of signs) {
      const col = x + side * (w * 0.5 + 0.2)
      b.box(shutter, col, y, 0.08, 0.21, h + 0.1, 0.13)
      for (const j of signs) b.box(cream, col, y + j * h * 0.36, 0.158, 0.22, 0.047, 0.06)
      for (let j = -2; j <= 2; j++) b.box(wood, col, y + j * h * 0.118, 0.148, 0.162, 0.026, 0.026)
    }
  b.glow(x, y, 0.27, w * 2.5, h * 2)
}

function lancet(b, x, y, w, h, trim = cream, sash = wood, glass = 'amber') {
  b.arch(sash, x, y - 0.04, 0.032, w + 0.3, h + 0.17, 0.14)
  b.arch(trim, x, y, 0.09, w + 0.2, h + 0.1, 0.15)
  b.arch(amber, x, y + 0.04, 0.17, w, h - 0.05, 0.09, 1)
  b.arch(flame, x, y + 0.06, 0.22, w * 0.86, h - 0.2, 0.026, 1)
  const clear = h - w * 0.5 - 0.05
  b.decal(glass, x, y + 0.05 + clear * 0.5, 0.236, w * 0.973, clear)
  b.box(sash, x, y + h * 0.49, 0.23, 0.06, h, 0.08)
  b.box(sash, x, y + h - w * 0.5, 0.23, w, 0.07, 0.088)
  if (glass !== 'crystal') b.box(sash, x, y + h * 0.35, 0.23, w, 0.052, 0.088)
  b.box(trim, x, y, 0.145, w + 0.36, 0.12, 0.34)
  b.ball(snow, x, y + 0.05, 0.23, w * 0.7, 0.085, 0.17)
  b.glow(x, y + h * 0.5, 0.28, w * 2.5, h * 2)
}

function threshold(b, x, y, w, h, c, trim, outer = wood) {
  b.arch(outer, x, y, 0.05, w + 0.49, h + 0.29, 0.18)
  b.arch(trim, x, y, 0.12, w + 0.33, h + 0.18, 0.16)
  b.arch(outer, x, y, 0.21, w + 0.095, h + 0.058, 0.08)
  b.arch(c, x, y, 0.257, w, h, 0.054)
  for (const sign of signs) {
    b.box(outer, x + sign * w * 0.237, y + 0.46, 0.29, w * 0.4, 0.66, 0.04)
    b.box(c, x + sign * w * 0.237, y + 0.46, 0.316, w * 0.34, 0.57, 0.035)
    b.box(trim, x + sign * (w * 0.5 + 0.12), y + 0.15, 0.16, 0.27, 0.31, 0.28, 0.03)
  }
  // Hinge pins, an inset kickplate and a brass escutcheon.
  for (const h of [0.43, 1.27]) {
    b.box(outer, x - w * 0.484, y + h, 0.322, 0.096, 0.174, 0.044)
    b.box(gold, x - w * 0.484, y + h, 0.346, 0.053, 0.074, 0.02)
  }
  b.box(brass, x + w * 0.34, y + 0.861, 0.303, 0.123, 0.22, 0.025)
  b.flat(cocoa, x + w * 0.34, y + 0.82, 0.317, 0.022, 0.012)
  b.ball(gold, x + w * 0.34, y + 0.95, 0.36, 0.093)
  b.box(gold, x, y + 0.234, 0.343, w * 0.86, 0.081, 0.027)
  b.box(outer, x, y + 0.04, 0.218, w + 0.58, 0.13, 0.47, 0.05)
  b.box(cream, x, y + 0.114, 0.219, w + 0.56, 0.085, 0.46, 0.04)
  if (!y || y < 0.04) {
    b.box(outer, x, 0.042, 0.51, w + 0.77, 0.093, 0.235, 0.024)
    b.box(cream, x, 0.073, 0.506, w + 0.74, 0.051, 0.241, 0.016)
    for (const side of signs) b.ball(snow, x + side * (w * 0.5 + 0.304), 0.112, 0.503, 0.116, 0.069, 0.152)
  }
}

function plaque(b, type, color, y, z, width) {
  const h = width * 0.231
  b.box(wood, 0, y, z, width + 0.14, h + 0.125, 0.13, 0.055)
  b.box(gold, 0, y, z + 0.071, width + 0.084, h + 0.082, 0.094, 0.04)
  b.box(color, 0, y, z + 0.123, width, h, 0.048, 0.022)
  b.decal(type, 0, y, z + 0.153, width * 0.974, h * 0.918)
}

function wreath(b, x, y, z, r) {
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    const u = x + cos(a) * r,
      v = y + sin(a) * r
    b.ball(i % 2 ? 0x1c9d59 : pine, u, v, z, 0.4 * r, 0.4 * r, 0.32 * r)
    if (i % 3 === 1) b.ball(i === 4 ? gold : red, u, v, z + 0.28 * r, 0.19 * r)
  }
  for (const side of signs)
    b.box(0xff3834, x + side * r * 0.42, y + r, z + 0.1, r * 0.83, r * 0.54, 0.096, 0.03, 0.33 * side)
  b.ball(gold, x, y + r, z + 0.176, 0.23 * r)
}

function lights(b, x0, y0, x1, y1, z, n) {
  const w = x1 - x0,
    h = y1 - y0
  b.box(wood, (x0 + x1) * 0.5, (y0 + y1) * 0.5, z, hypot(w, h), 0.039, 0.04, 0, atan2(h, w))
  for (let i = 0; i <= n; i++) {
    const x = x0 + (w * i) / n,
      y = y0 + (h * i) / n
    b.ball(i % 3 === 0 ? amber : lemon, x, y - 0.038, z + 0.042, 0.064, 0.078, 0.064, 1)
    b.glow(x, y, z + 0.108, 0.49)
  }
}

function chimney(b, x, z, y, c) {
  b.box(c, x, y - 0.72, z, 0.59, 1.65, 0.61, 0.035)
  b.box(wood, x, y + 0.066, z, 0.724, 0.17, 0.727, 0.037)
  b.box(snow, x, y + 0.185, z, 0.75, 0.175, 0.75, 0.082)
  b.box(cocoa, x, y + 0.272, z, 0.39, 0.023, 0.4)
  b.box(brass, x, y - 0.029, z, 0.659, 0.062, 0.672)
  for (let i = 0; i < 3; i++) {
    const offset = i % 2 ? 0.12 : -0.08
    const level = y - 0.16 - i * 0.21
    for (const side of signs) {
      b.box(cream, x + side * offset, level, z + side * 0.3, 0.2, 0.1, 0.03)
      b.box(spice, x + side * 0.29, level - 0.095, z + side * offset, 0.034, 0.122, 0.235)
    }
  }
  return new T.Vector3(x, y + 0.23, z)
}

function wall(b, w, d, h, c, pilaster) {
  b.box(c, 0, h * 0.5, 0, w, h, d, 0.054)
  b.box(wood, 0, 0.12, 0, w + 0.12, 0.24, d + 0.12, 0.044)
  b.box(cream, 0, 0.26, 0, w + 0.09, 0.085, d + 0.09)
  for (const x of signs)
    for (const z of signs)
      b.box(
        pilaster,
        x * (w * 0.5 - 0.065),
        h * 0.5 + 0.1,
        z * (d * 0.5 - 0.065),
        0.256,
        h - 0.18,
        0.256,
        0.032,
      )
}

function gable(b, w, d, h, rise, c, trim, roof) {
  const a = atan2(rise, w * 0.5)
  const run = hypot(w * 0.5, rise)
  const peak = h + rise
  b.section(
    c,
    [
      [-w * 0.5, h - 0.015],
      [0, peak],
      [w * 0.5, h - 0.015],
    ],
    0,
    d - 0.012,
  )
  for (const side of signs) {
    const x = side * (w * 0.25 + 0.053)
    const y = h + rise * 0.5 - 0.1
    b.box(wood, x, y, 0, run + 0.59, 0.28, d + 0.62, 0.045, -side * a)
    b.box(roof, x, y + 0.105, 0, run + 0.66, 0.235, d + 0.72, 0.054, -side * a)
    b.box(snow, x, y + 0.286, 0, run + 0.51, 0.32, d + 0.62, 0.145, -side * a)
    for (const s of signs) {
      b.box(trim, x, y - 0.064, s * (d * 0.5 + 0.32), run + 0.5, 0.081, 0.083, 0, -side * a)
      for (let j = 0; j < 3; j++) {
        const length = 0.212 + 0.088 * (j === 1 ? 2 : j === 0 ? 1 : 0)
        b.cone(
          0xc5e3ff,
          side * (w * 0.5 + 0.271),
          h - 0.128 - length * 0.5,
          s * (d * 0.5 - 0.123 - j * 0.169),
          0.061,
          0.01,
          length,
          6,
        )
      }
      for (let i = 0; i < 5; i++) {
        const f = i * 0.186 + 0.093
        b.ball(
          snow,
          side * (f * w * 0.5 + 0.13),
          peak - rise * f + 0.163,
          s * (d * 0.5 + 0.26),
          0.206,
          0.137 + (i % 3) * 0.047,
          0.151,
        )
      }
    }
    for (let i = 0; i < 7; i++)
      b.ball(
        snow,
        side * (w * 0.5 + 0.22),
        h + 0.052,
        (d + 0.22) * (i / 6 - 0.5),
        0.205,
        0.171 + (i % 3) * 0.042,
        0.408,
      )
  }
  b.box(snow, 0, peak + 0.23, 0, 0.56, 0.39, d + 0.57, 0.188)
}

function roundWindow(b, x, y, r, trim) {
  b.flat(wood, x, y, 0.05, r + 0.1, 0.14)
  b.flat(trim, x, y, 0.152, r + 0.048, 0.079)
  b.flat(amber, x, y, 0.2, r - 0.048, 0.08, 1)
  for (const a of [0, half]) b.box(wood, x, y, 0.25, 2 * r - 0.06, 0.056, 0.063, 0, a)
  b.glow(x, y, 0.3, r * 4.3)
}

function cottage(b) {
  const w = 4.04,
    d = 4.02,
    h = 2.62
  wall(b, w, d, h, 0xffc375, wood)
  for (let j = 0; j < 7; j++) b.box(0xe49a61, 0, 0.515 + j * 0.304, 0, w + 0.012, 0.027, d + 0.012)
  b.box(wood, 0, 0.335, 0, w + 0.118, 0.061, d + 0.118)
  b.box(wood, 0, 2.59, 0, w + 0.2, 0.215, d + 0.16)
  b.box(cream, 0, 2.52, 0, w + 0.22, 0.078, d + 0.19)
  gable(b, w, d, h, 2.05, 0xc13933, sugar, 0xc52236)
  for (const side of signs) {
    b.facade(side, w, () => {
      for (const i of signs) windowPane(b, 1.01 * i, 1.43, 0.85, 1.27, sugar, pine)
      b.box(wood, 0, 1.43, 0.036, 0.139, 2.24, 0.12)
    })
  }
  for (const k of [0, 2]) {
    b.facade(k, d, () => {
      for (const side of signs) {
        windowPane(b, 1.343 * side, 1.35, 0.68, 1.054, sugar)
        b.box(sugar, 0.792 * side, 3.047, 0.041, 0.131, 0.776, 0.087)
        b.box(sugar, 1.054 * side, 2.924, 0.047, 0.462, 0.118, 0.084, 0, -side * 0.84)
      }
      roundWindow(b, 0, 3.442, 0.434, sugar)
      if (!k) {
        threshold(b, 0, 0, 1.09, 2.047, 0xe63219, sugar)
        wreath(b, 0, 1.396, 0.389, 0.289)
        for (const i of signs) lights(b, 0.036 * i, 4.493, 1.934 * i, 2.554, 0.382, 6)
      } else windowPane(b, 0, 1.38, 0.77, 1.14)
    })
  }
  b.facade(-1, w, () => {
    b.place(0, -0.16, 2.89, -0.295, () => {
      b.arch(wood, 0, 0.017, 0, 1.266, 0.985, 0.973)
      b.arch(red, 0, 0.097, 0.436, 1.322, 1.043, 0.188)
      b.arch(cream, 0, 0.126, 0.57, 1.073, 0.927, 0.118)
      b.arch(amber, 0, 0.193, 0.641, 0.846, 0.732, 0.101, 1)
      b.box(wood, 0, 0.565, 0.695, 0.055, 0.759, 0.061)
      b.box(wood, 0, 0.519, 0.697, 0.878, 0.056, 0.076)
      b.glow(0, 0.558, 0.753, 1.738)
      b.ball(snow, 0, 1.064, 0.123, 0.714, 0.258, 0.583)
      b.ball(snow, 0, 0.145, 0.629, 0.615, 0.079, 0.118)
    })
  })
  const puff = chimney(b, 0.765, -1.039, 4.954, 0xb95638)
  const root = b.finish('door', -9.25, -2.1, half)
  return root.localToWorld(puff)
}

function dial(b, y) {
  b.flat(navy, 0, y, 0.062, 1.326, 0.155)
  b.flat(brass, 0, y, 0.174, 1.242, 0.142)
  b.flat(gold, 0, y, 0.258, 1.19, 0.079)
  b.flat(cocoa, 0, y, 0.304, 1.048, 0.056)
  b.flat(0xffe19a, 0, y, 0.357, 0.998, 0.07, 1)
  if (typeof document !== 'undefined')
    b.draw(new T.CircleGeometry(0.995, 32), 0xffffff, 0, y, 0.402, 1, 1, 1, 1, 0, 0, 'clock')
  else b.flat(lemon, 0, y, 0.39, 0.767, 0.023, 1)
  // The two hands point to ten past ten, readable even with the camera pulled back.
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    const major = i % 3 === 0
    b.box(
      cocoa,
      0.87 * sin(a),
      y + 0.87 * cos(a),
      0.427,
      major ? 0.11 : 0.075,
      major ? 0.215 : 0.139,
      0.063,
      0,
      -a,
    )
    if (major) b.ball(lemon, 1.128 * sin(a), y + 1.128 * cos(a), 0.33, 0.062, 0.062, 0.062, 1)
  }
  for (const a of [-0.926, 1.093]) {
    const l = a > 0 ? 0.848 : 0.671
    b.box(navy, 0.42 * l * sin(a), y + 0.42 * l * cos(a), 0.463, 0.118, l, 0.084, 0, -a)
  }
  b.flat(brass, 0, y, 0.525, 0.125, 0.099)
  b.flat(gold, 0, y, 0.59, 0.078, 0.057)
}

// Square truncated roofs keep the copper edge visible below the snow.
function hip(b, w, d, slope, y, h, c) {
  const positions = [
    -w / 2,
    y,
    -d / 2,
    w / 2,
    y,
    -d / 2,
    w / 2,
    y,
    d / 2,
    -w / 2,
    y,
    d / 2,
    (-w * slope) / 2,
    y + h,
    (-d * slope) / 2,
    (w * slope) / 2,
    y + h,
    (-d * slope) / 2,
    (w * slope) / 2,
    y + h,
    (d * slope) / 2,
    (-w * slope) / 2,
    y + h,
    (d * slope) / 2,
  ]
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setIndex([
    0, 1, 2, 0, 2, 3, 7, 6, 5, 7, 5, 4, 2, 6, 3, 6, 7, 3, 3, 7, 0, 7, 4, 0, 0, 4, 1, 4, 5, 1, 1, 5, 2, 5, 6,
    2,
  ])
  const shape = g.toNonIndexed()
  shape.computeVertexNormals()
  b.draw(shape, c, 0, 0, 0)
}

function tower(b) {
  const terracotta = 0xc65334
  const celadon = 0x139483
  wall(b, 4.49, 4.49, 2.68, terracotta, 0xf3b665)
  b.box(0x82503c, 0, 0.17, 0, 4.82, 0.34, 4.82, 0.067)
  b.box(cream, 0, 0.36, 0, 4.732, 0.097, 4.732)
  for (let i = 0; i < 4; i++)
    b.facade(i, 4.49, () => {
      b.arch(wood, 0, 0.14, 0.038, 1.88, 2.403, 0.12)
      b.arch(cream, 0, 0.18, 0.145, 1.72, 2.328, 0.163)
      b.arch(cocoa, 0, 0.18, 0.233, 1.46, 2.215, 0.102)
      b.arch(amber, 0, 0.23, 0.319, 1.3, 2.055, 0.099, 1)
      b.box(wood, 0, 1.202, 0.38, 0.092, 2.162, 0.086)
      for (const side of signs) {
        b.box(navy, side * 0.352, 0.829, 0.39, 0.618, 1.29, 0.081)
        b.box(celadon, side * 0.352, 0.893, 0.45, 0.514, 0.99, 0.05)
        b.ball(gold, side * 0.121, 1.03, 0.504, 0.062)
        lancet(b, side * 1.468, 0.897, 0.428, 1.177)
        b.box(cream, side * 2.017, 1.474, 0.073, 0.202, 2.337, 0.17)
        for (let j = 0; j < 4; j++)
          b.box(0xffc978, side * 1.978, 0.625 + 0.484 * j, 0.148, 0.336, 0.22, 0.135)
      }
      b.box(gold, 0, 1.462, 0.399, 1.421, 0.089, 0.064)
      b.box(cream, 0, 0.15, 0.349, 1.827, 0.245, 0.67, 0.047)
      b.glow(0, 1.825, 0.5, 2, 1.64)
    })
  b.box(wood, 0, 2.696, 0, 4.783, 0.24, 4.783, 0.06)
  b.box(gold, 0, 2.809, 0, 4.94, 0.11, 4.94, 0.032)
  hip(b, 5.031, 5.031, 0.716, 2.85, 0.452, 0x095267)
  hip(b, 4.979, 4.979, 0.741, 2.978, 0.477, snow)
  b.box(snow, 0, 3.004, 0, 5.031, 0.218, 5.031, 0.107)
  b.box(0xcc5632, 0, 4.649, 0, 3.427, 3.279, 3.427, 0.135)
  for (const i of signs)
    for (const j of signs) {
      b.box(gold, i * 1.587, 4.74, j * 1.587, 0.384, 2.817, 0.384, 0.052)
      b.box(cream, i * 1.674, 4.74, j * 1.674, 0.203, 2.817, 0.203, 0.042)
    }
  for (let i = 0; i < 4; i++) b.facade(i, 3.426, () => dial(b, 4.745))
  b.box(wood, 0, 6.108, 0, 3.775, 0.179, 3.775, 0.061)
  b.box(gold, 0, 6.252, 0, 3.873, 0.131, 3.873, 0.044)
  b.box(0x153f54, 0, 6.382, 0, 4.18, 0.168, 4.18, 0.072)
  hip(b, 4.24, 4.24, 0.495, 6.43, 0.555, celadon)
  hip(b, 3.75, 3.75, 0.555, 6.718, 0.387, snow)
  b.box(snow, 0, 6.693, 0, 3.842, 0.18, 3.842, 0.09)
  b.box(0x0c6c69, 0, 7.061, 0, 2.232, 0.202, 2.232, 0.041)
  b.box(gold, 0, 7.161, 0, 2.289, 0.091, 2.289, 0.026)
  hip(b, 2.44, 2.44, 0.129, 7.197, 1.147, celadon)
  hip(b, 1.995, 1.995, 0.078, 7.536, 0.96, snow)
  for (let i = 0; i < 4; i++)
    b.facade(i, 4.17, () => {
      lights(b, -1.808, 6.35, 1.808, 6.35, 0.027, 10)
      b.place(0, 0, 6.53, -0.619, () => {
        b.arch(0x094857, 0, 0, 0, 0.658, 0.725, 0.309)
        b.arch(gold, 0, 0.045, 0.159, 0.466, 0.573, 0.12)
        b.arch(amber, 0, 0.084, 0.235, 0.333, 0.439, 0.061, 1)
        b.ball(snow, 0, 0.677, 0.002, 0.391, 0.128, 0.235)
      })
    })
  b.cone(gold, 0, 8.771, 0, 0.045, 0.061, 1.044)
  b.ball(gold, 0, 8.437, 0, 0.195)
  b.place(PI / 4, 0, 9.103, 0, () => {
    b.box(gold, 0, 0, 0, 1.33, 0.069, 0.079)
    b.section(
      gold,
      [
        [0.451, 0.218],
        [0.95, 0],
        [0.451, -0.218],
      ],
      0,
      0.082,
    )
    b.section(
      gold,
      [
        [-0.32, 0.023],
        [-0.523, 0.172],
        [-0.821, 0.172],
        [-0.71, 0],
        [-0.821, -0.178],
        [-0.523, -0.178],
      ],
      0,
      0.104,
    )
    b.ball(lemon, 0, 0.21, 0, 0.074, 0.074, 0.074, 1)
  })
  b.finish('clock', -8.9, -8.9)
}

function rosette(b, y) {
  b.flat(navy, 0, y, 0.237, 0.829, 0.196)
  b.flat(gold, 0, y, 0.355, 0.762, 0.107)
  b.flat(0x183763, 0, y, 0.433, 0.679, 0.092)
  const petal = new T.SphereGeometry(1, 8, 6)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    b.draw(
      petal,
      [0x50e8ff, lemon, 0xff8554, lemon][i % 4],
      0.427 * sin(a),
      y + 0.427 * cos(a),
      0.492,
      0.108,
      0.206,
      0.05,
      1,
      0,
      -a,
    )
  }
  b.flat(amber, 0, y, 0.519, 0.163, 0.098, 1)
  b.glow(0, y, 0.602, 2.42, 2.42, 0xffcc64)
}

function theatreEntrance(b) {
  // A pressed brass star above the two rows of marquee bulbs.
  const star = (radius) =>
    Array.from({ length: 10 }, (_, i) => {
      const a = (i * PI) / 5,
        r = i % 2 ? radius * 0.48 : radius
      return [r * sin(a), 3.78 + r * cos(a)]
    })
  b.section(brass, star(0.74), 0.31, 0.32)
  b.section(gold, star(0.685), 0.472, 0.083)
  const face = new T.Shape(star(0.556).map(([x, y]) => new T.Vector2(x, y)))
  b.draw(new T.ShapeGeometry(face), lemon, 0, 0, 0.52, 1, 1, 1, 1)
  b.glow(0, 3.78, 0.54, 2.62, 2.47, 0xff9920)
  for (const side of signs) {
    for (let j = -1; j <= 1; j++) {
      const y = 3.665 + j * 0.166
      b.box(gold, side * 1.014, y, 0.296, j ? 0.423 : 0.752, 0.083, 0.183, 0.03, j * side * 0.25)
    }
    // Velvet panels with a contrasting fold and a twisted gold tieback.
    const curtain = (points) => points.map(([x, y]) => [side * x, y])
    b.section(
      0x92112d,
      curtain([
        [0.34, 2.284],
        [1.343, 2.284],
        [1.264, 1.07],
        [1.404, 0.183],
        [0.79, 0.183],
        [1.041, 1.07],
        [0.728, 1.432],
      ]),
      0.498,
      0.168,
    )
    b.section(
      0xea1831,
      curtain([
        [0.394, 2.262],
        [0.902, 2.262],
        [1.133, 1.07],
        [1.001, 0.225],
        [0.815, 0.225],
        [1.061, 1.07],
        [0.758, 1.432],
      ]),
      0.593,
      0.058,
    )
    b.box(gold, side * 1.151, 1.055, 0.54, 0.392, 0.124, 0.276, 0.046)
    b.ball(lemon, side * 0.981, 1.04, 0.662, 0.06)
    b.cone(gold, side * 0.981, 0.914, 0.662, 0.028, 0.071, 0.167)
  }
  b.box(0x87122a, 0, 2.661, 0.388, 3.206, 0.819, 0.489, 0.062)
  plaque(b, 'arch', 0x85152c, 2.661, 0.664, 3.176)
  for (const y of [2.265, 3.145]) lights(b, -1.571, y, 1.571, y, 0.755, 12)
}

function blueHall(b) {
  const blue = 0x236ccd,
    azure = 0x174293,
    sky = 0x61bcef
  const w = 4.05,
    d = 4.035
  wall(b, w, d, 3.134, 0x4386d9, ice)
  // The barrel vault is buried into the walls, leaving only the top arc exposed.
  b.arch(azure, 0, 2.847, 0, 4.487, 2.376, 4.605)
  b.arch(blue, 0, 2.991, 0, 4.381, 2.351, 4.793)
  b.arch(snow, 0, 3.27, 0, 4.235, 2.26, 4.727)
  for (const side of signs) {
    b.facade(side, w, () => {
      for (const sign of signs) lancet(b, 0.847 * sign, 0.734, 0.809, 1.784, sugar, azure, 'crystal')
      b.box(ice, 0, 0.274, 0.068, d, 0.16, 0.222)
      b.box(sugar, 0, 2.756, 0.072, d + 0.041, 0.171, 0.225)
      b.box(azure, 0, 2.926, 0.13, d + 0.303, 0.16, 0.253)
      b.box(snow, 0, 3.276, 0.132, d + 0.448, 0.282, 0.341, 0.13)
      b.box(ice, 0, 1.603, 0.067, 0.156, 2.378, 0.205)
    })
  }
  for (const i of [0, 2]) {
    b.facade(i, d, () => {
      b.arch(azure, 0, 0.12, 0.206, 3.912, 4.883, 0.315)
      b.arch(sugar, 0, 0.174, 0.387, 3.69, 4.684, 0.152)
      b.arch(blue, 0, 0.192, 0.471, 3.309, 4.491, 0.119)
      b.place(0, 0, 0, 0.425, () => {
        if (i) {
          rosette(b, 3.638)
          // The apse faces the railway. Three leaded lights replace the entry.
          for (const side of [-1, 0, 1]) {
            b.place(0, 0.951 * side, 0, 0.114, () =>
              lancet(b, 0, 0.528, 0.657, side ? 1.672 : 2.117, sugar, azure, 'crystal'),
            )
          }
          return
        }
        theatreEntrance(b)
        for (const side of signs) {
          const x = side * 1.533
          b.box(navy, x, 1.615, 0.166, 0.165, 0.365, 0.126)
          b.box(gold, x, 1.413, 0.257, 0.055, 0.062, 0.258)
          b.cone(brass, x, 1.468, 0.347, 0.133, 0.067, 0.092, 8)
          b.box(lemon, x, 1.66, 0.347, 0.216, 0.318, 0.22, 0.035, 0, 1)
          b.cone(gold, x, 1.899, 0.347, 0.045, 0.189, 0.174, 8)
          b.ball(gold, x, 2.014, 0.347, 0.068)
          b.glow(x, 1.66, 0.463, 0.965, 1.285)
        }
        threshold(b, 0, 0.043, 1.79, 2.231, 0x1e4395, sugar, navy)
        b.arch(amber, 0, 0.973, 0.301, 1.424, 1.134, 0.038, 1)
        b.arch(flame, 0, 1.032, 0.325, 1.242, 0.984, 0.021, 1)
        for (const sign of signs) b.box(navy, sign * 0.353, 1.427, 0.36, 0.063, 1.021, 0.063)
        b.box(navy, 0, 1.092, 0.375, 0.096, 1.892, 0.069)
        b.box(navy, 0, 1.364, 0.37, 1.455, 0.064, 0.065)
        b.box(gold, 0, 0.962, 0.368, 1.496, 0.068, 0.064)
        b.glow(0, 1.528, 0.47, 2.378, 1.81)
      })
      // Brass edging follows the curve of the entrance.
      for (let j = -6; j <= 6; j++) {
        const a = j * 0.208
        b.ball(j % 2 ? amber : lemon, 1.743 * sin(a), 3.004 + 1.743 * cos(a), 0.485, 0.081, 0.081, 0.081, 1)
      }
      b.box(sugar, 0, 0.144, 0.469, 3.722, 0.23, 0.515, 0.068)
    })
  }
  for (const sign of signs) {
    const x = sign * 2.047,
      z = 2.01
    b.cone(azure, x, 0.241, z, 0.522, 0.535, 0.449)
    b.cone(sky, x, 1.817, z, 0.451, 0.458, 3.086)
    b.cone(sugar, x, 2.915, z, 0.479, 0.48, 0.129)
    b.cone(sugar, x, 3.498, z, 0.501, 0.501, 0.153)
    b.cone(azure, x, 3.36, z, 0.511, 0.55, 0.21)
    b.cone(blue, x, 3.95, z, 0.088, 0.635, 1.039)
    b.cone(snow, x, 4.235, z, 0.024, 0.465, 1.014)
    b.ball(gold, x, 4.789, z, 0.138)
    b.place(0, x, 0, z + 0.419, () => {
      b.arch(azure, 0, 1.741, 0.01, 0.366, 0.849, 0.092)
      b.arch(0xffe5a5, 0, 1.819, 0.076, 0.235, 0.676, 0.114, 1)
      b.glow(0, 2.097, 0.214, 0.745, 1.237)
    })
  }
  for (const j of [-1.36, 1.414]) {
    b.arch(ice, 0, 3.33, j, 4.281, 2.241, 0.183)
    b.arch(snow, 0, 3.345, j, 4.297, 2.284, 0.162)
  }
  b.cone(gold, 0, 5.639, 1.532, 0.036, 0.056, 0.565)
  b.ball(gold, 0, 5.918, 1.532, 0.131)
  b.finish('arch', -9.25, 4.15, half)
}

function letter(b, y, z) {
  b.box(cream, 0, y, z, 0.751, 0.526, 0.066, 0.036)
  for (const sign of signs) {
    b.box(0x9e4660, 0.181 * sign, y + 0.089, z + 0.047, 0.441, 0.053, 0.048, 0, sign * 0.566)
    b.box(0xd29059, 0.252 * sign, y - 0.137, z + 0.038, 0.273, 0.032, 0.028, 0, -sign * 0.662)
  }
  b.flat(0xaa142f, 0, y - 0.033, z + 0.074, 0.092, 0.054)
  b.flat(0xff3842, 0, y - 0.033, z + 0.106, 0.071, 0.023)
  b.box(gold, 0, y - 0.033, z + 0.118, 0.047, 0.047, 0.012, 0, PI / 4)
}

function postOffice(b) {
  const w = 4,
    d = 3.964,
    h = 3.117
  const berry = 0xc02b63,
    wine = 0x842042,
    blush = 0xe85978
  wall(b, w, d, h, blush, sugar)
  for (const sign of signs) {
    b.facade(sign, w, () => {
      for (const x of [-1.145, 0, 1.145]) lancet(b, x, 0.755, 0.604, 1.524, sugar, wine)
      b.box(wine, 0, 2.72, 0, d + 0.085, 0.17, 0.161)
      b.box(gold, 0, 2.583, 0.115, 1.122, 0.752, 0.126, 0.081)
      b.box(wine, 0, 2.583, 0.182, 1.052, 0.694, 0.074, 0.034)
      letter(b, 2.583, 0.242)
    })
  }
  b.box(wine, 0, 0.246, 0, w + 0.17, 0.213, d + 0.186)
  b.box(sugar, 0, 0.396, 0, w + 0.167, 0.116, d + 0.162)
  gable(b, w, d, 3.136, 2.013, berry, sugar, 0x234d78)
  for (const i of [0, 2])
    b.facade(i, d, () => {
      for (const sign of signs) {
        const x = 1.337 * sign
        lancet(b, x, 0.773, 0.633, 1.531, sugar, wine)
        for (let row = 0; row < 4; row++)
          b.box(cream, 1.829 * sign, 0.738 + row * 0.504, 0.086, 0.222, 0.172, 0.088)
        b.box(sugar, 1.33 * sign, 3.227, 0.046, 0.181, 0.642, 0.162)
      }
      b.box(wine, 0, 2.691, 0.093, w + 0.041, 0.245, 0.188)
      b.box(cream, 0, 2.774, 0.202, w + 0.056, 0.107, 0.062)
      b.box(ice, 0, 2.855, 0.127, w + 0.087, 0.086, 0.247)
      if (i === 0) {
        threshold(b, 0, 0.037, 1.102, 2.263, 0x16594e, sugar, wine)
        plaque(b, 'post', wine, 2.645, 0.581, 1.941)
        letter(b, 1.392, 0.307)
        b.box(gold, 0, 1.02, 0.35, 0.372, 0.082, 0.077, 0.023)
        b.box(0xb11132, 1.563, 0.566, 0.391, 0.434, 0.856, 0.459, 0.107)
        b.box(berry, 1.563, 0.985, 0.391, 0.507, 0.203, 0.49, 0.087)
        b.box(snow, 1.563, 1.076, 0.391, 0.497, 0.095, 0.481, 0.047)
        b.box(cocoa, 1.563, 0.881, 0.627, 0.313, 0.073, 0.027)
        b.box(gold, 1.563, 0.623, 0.623, 0.289, 0.166, 0.025)
        b.box(cream, 1.563, 0.623, 0.641, 0.258, 0.137, 0.018)
        for (const y of [0.599, 0.647]) b.box(wine, 1.563, y, 0.652, 0.161, 0.022, 0.013)
        b.flat(brass, 1.563, 0.346, 0.623, 0.043, 0.036)
      } else lancet(b, 0, 0.772, 0.754, 1.529, sugar, wine)
      for (const sign of signs) lancet(b, 0.423 * sign, 3.098, 0.483, 1.041, sugar, wine)
      b.box(cream, 0, 4.537, 0.078, 0.367, 0.367, 0.163, 0.015, PI / 4)
      b.box(berry, 0, 4.538, 0.161, 0.212, 0.211, 0.085, 0.017, PI / 4)
      b.box(wine, 0, 2.834, 0.264, 2.316, 0.157, 0.57, 0.057)
      for (let pole = -4; pole <= 4; pole++) b.box(sugar, pole * 0.25, 3.083, 0.483, 0.059, 0.371, 0.067)
      b.box(wood, 0, 3.261, 0.487, 2.193, 0.071, 0.089)
      b.box(snow, 0, 3.318, 0.487, 2.217, 0.075, 0.117, 0.037)
    })
  b.facade(1, w, () => {
    b.place(0, -0.024, 3.435, -0.312, () => {
      b.box(wine, 0, 0.471, 0.132, 1.374, 0.977, 0.834)
      b.section(
        berry,
        [
          [-0.69, 0.91],
          [0, 1.508],
          [0.69, 0.91],
        ],
        0.136,
        0.834,
      )
      for (const s of signs) {
        b.box(navy, s * 0.428, 1.151, 0.152, 1.183, 0.171, 1.318, 0.061, -s * 0.691)
        b.box(snow, s * 0.399, 1.292, 0.154, 1.216, 0.191, 1.279, 0.078, -s * 0.691)
      }
      b.place(0, 0, 0, 0.558, () => windowPane(b, 0, 0.576, 0.826, 0.707))
    })
  })
  const puff = chimney(b, -0.643, -1.031, 5.229, wine)
  const root = b.finish('post', -2.1, -9.25)
  return root.localToWorld(puff)
}

function awning(b, x, y, z, w, n) {
  const step = w / n,
    stripe = new T.BoxGeometry(step + 0.002, 0.108, 0.823)
  for (let j = 0; j < n; j++) {
    const c = j % 2 ? sugar : 0xea2533
    const pos = x + step * (j - (n - 1) * 0.5)
    b.draw(stripe, c, pos, y, z + 0.349, 1, 1, 1, 0, 0.389)
    b.box(c, pos, y - 0.195, z + 0.713, step, 0.159, 0.108)
    b.ball(c, pos, y - 0.25, z + 0.718, step * 0.496, 0.139, 0.064)
  }
  b.box(wood, x, y + 0.172, z + 0.032, w + 0.107, 0.091, 0.143)
  b.box(snow, x, y + 0.266, z + 0.092, w + 0.159, 0.146, 0.249, 0.072)
}

function outfitWindow(b, umber) {
  b.box(cream, 0.758, 0.693, 0.315, 2.641, 0.156, 0.604, 0.047)
  b.box(umber, 0.785, 1.425, 0.297, 0.062, 1.548, 0.068)
  b.box(gold, 0.758, 2.027, 0.41, 2.349, 0.046, 0.063)
  b.place(0, 0.184, 0, 0.443, () => {
    // Santa's short coat, hung on a wooden hanger.
    b.box(umber, 0, 1.922, 0, 0.056, 0.252, 0.061)
    for (const side of signs) {
      b.box(wood, side * 0.19, 1.787, 0, 0.426, 0.062, 0.09, 0.019, -side * 0.384)
      b.box(red, side * 0.36, 1.449, 0, 0.199, 0.523, 0.194, 0.05, side * 0.409)
      b.box(sugar, side * 0.461, 1.222, 0, 0.211, 0.123, 0.221, 0.034, side * 0.409)
    }
    b.box(red, 0, 1.337, 0, 0.584, 0.782, 0.252, 0.081)
    b.box(sugar, 0, 0.968, 0, 0.635, 0.133, 0.29, 0.044)
    b.box(sugar, 0, 1.332, 0.124, 0.082, 0.688, 0.052, 0.014)
    b.box(navy, 0, 1.193, 0, 0.613, 0.103, 0.326, 0.016)
    b.box(gold, 0, 1.193, 0.167, 0.151, 0.123, 0.043, 0.018)
    for (const side of signs)
      b.box(sugar, side * 0.122, 1.685, 0.105, 0.338, 0.153, 0.131, 0.053, side * 0.41)
  })
  b.box(umber, 1.37, 1.307, 0.402, 1.144, 0.089, 0.459)
  b.box(gold, 1.37, 1.331, 0.627, 1.14, 0.042, 0.032)
  b.cone(navy, 1.332, 1.398, 0.462, 0.426, 0.451, 0.089, 16)
  b.cone(navy, 1.332, 1.658, 0.462, 0.289, 0.258, 0.442, 16)
  b.cone(red, 1.332, 1.512, 0.462, 0.28, 0.269, 0.136, 16)
  b.ball(gold, 1.464, 1.529, 0.712, 0.073)
  for (const x of [1.057, 1.578]) {
    b.ball(spice, x, 0.893, 0.439, 0.235, 0.167, 0.169)
    b.ball(0xffcd75, x, 0.963, 0.461, 0.241, 0.148, 0.166)
    for (const sign of signs) b.box(spice, x + 0.077 * sign, 1.042, 0.557, 0.044, 0.119, 0.066, 0, -0.394)
  }
  b.glow(0.758, 1.617, 0.276, 3.259, 2.531)
}

function bakery(b) {
  const honey = 0xffb326,
    umber = 0x77312d
  const d = 4.372,
    w = 4.72
  wall(b, w, d, 2.918, honey, cream)
  b.box(umber, 0, 0.262, 0, w + 0.2, 0.217, d + 0.209)
  b.box(cream, 0, 0.405, 0, w + 0.17, 0.118, d + 0.175)
  b.box(umber, 0, 2.798, 0, w + 0.228, 0.193, d + 0.212)
  b.box(gold, 0, 2.953, 0, w + 0.381, 0.134, d + 0.36)
  hip(b, w + 0.486, d + 0.486, 0.58, 2.99, 1.172, 0xbc3d2a)
  hip(b, w + 0.357, d + 0.341, 0.565, 3.274, 1.165, snow)
  b.box(snow, 0, 3.286, 0, w + 0.346, 0.214, d + 0.334, 0.097)
  b.box(snow, 0, 4.435, 0, 2.961, 0.195, 2.733, 0.092)
  b.ball(snow, -0.437, 4.468, -0.331, 0.859, 0.139, 0.904)
  b.ball(snow, 0.799, 4.439, 0.327, 0.66, 0.118, 0.741)
  for (const i of [0, 1, 2, 3]) {
    b.facade(i, i % 2 ? w : d, () => {
      if (i === 0) {
        threshold(b, -1.345, 0, 1.015, 2.279, 0xc31e26, cream, umber)
        b.arch(amber, -1.345, 1.13, 0.296, 0.756, 0.994, 0.057, 1)
        b.box(umber, -1.345, 1.6, 0.344, 0.062, 1.003, 0.061)
        b.box(umber, -1.345, 1.685, 0.344, 0.769, 0.062, 0.062)
        b.box(umber, 0.758, 1.395, 0.087, 2.528, 1.935, 0.176)
        b.box(amber, 0.758, 1.491, 0.194, 2.282, 1.437, 0.075, 0, 0, 1)
        b.box(flame, 0.758, 1.431, 0.236, 2.191, 1.101, 0.022, 0, 0, 1)
        b.decal('amber', 0.758, 1.491, 0.254, 2.268, 1.422)
        outfitWindow(b, umber)
        awning(b, 0, 2.491, 0.028, 4.299, 13)
        plaque(b, 'shop', pine, 2.655, 0.711, 3.127)
      } else {
        for (const side of signs) windowPane(b, 0.966 * side, 1.453, 1.067, 1.32, cream, umber)
        for (let j = -3; j <= 3; j++) {
          b.box(umber, j * 0.545, 0.564, 0.073, 0.487, 0.184, 0.099)
          b.box(spice, j * 0.545, 0.563, 0.124, 0.434, 0.132, 0.034)
        }
        if (i === 1) {
          awning(b, 0, 2.429, 0.029, 3.741, 11)
          b.place(0, 0, 2.535, 0.787, () => {
            const biscuit = 0xff922e
            b.flat(gold, 0, 0, 0, 0.796, 0.135)
            b.flat(pine, 0, 0, 0.07, 0.733, 0.087)
            b.flat(biscuit, 0, 0.286, 0.19, 0.303, 0.126)
            b.box(biscuit, 0, -0.136, 0.171, 0.422, 0.393, 0.14, 0.069)
            for (const side of signs) {
              b.box(biscuit, side * 0.336, -0.092, 0.168, 0.47, 0.202, 0.142, 0.069, side * 0.201)
              b.box(biscuit, side * 0.17, -0.39, 0.168, 0.219, 0.361, 0.142, 0.069, side * 0.503)
              b.box(sugar, side * 0.417, -0.069, 0.245, 0.049, 0.191, 0.046, 0.017, side * 0.201)
              b.flat(cocoa, side * 0.111, 0.339, 0.256, 0.041, 0.025)
              b.box(sugar, side * 0.057, 0.18, 0.259, 0.141, 0.043, 0.025, 0.01, side * 0.435)
              b.box(red, side * 0.097, -0.016, 0.253, 0.166, 0.109, 0.061, 0.023, side * 0.344)
            }
            b.ball(lemon, 0, -0.18, 0.237, 0.053)
          })
        }
      }
      b.place(0, 0, 3.039, -0.466, () => {
        b.arch(umber, 0, 0, 0, 1.48, 1.306, 0.975)
        b.arch(cream, 0, 0.113, 0.491, 1.237, 1.093, 0.127)
        b.arch(amber, 0, 0.184, 0.577, 0.951, 0.883, 0.091, 1)
        b.box(wood, 0, 0.619, 0.65, 0.074, 0.894, 0.081)
        b.box(wood, 0, 0.529, 0.65, 0.989, 0.044, 0.081)
        b.glow(0, 0.648, 0.707, 2.02)
        b.ball(snow, 0, 1.198, 0.09, 0.84, 0.295, 0.617)
      })
    })
  }
  const puff = chimney(b, 0.963, -0.877, 4.871, 0xb44e36)
  const root = b.finish('bakery', 4.1, -9.25)
  return root.localToWorld(puff)
}

function smoke(scene, vents) {
  const n = 7
  const geometry = new T.BufferGeometry()
  const p = new T.BufferAttribute(new Float32Array(vents.length * n * 3), 3)
  const size = new T.BufferAttribute(new Float32Array(vents.length * n), 1)
  const alpha = new T.BufferAttribute(new Float32Array(vents.length * n), 1)
  geometry.setAttribute('position', p)
  geometry.setAttribute('size', size)
  geometry.setAttribute('alpha', alpha)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { height: { value: 720 } },
    vertexShader: `
      attribute float size, alpha;
      uniform float height;
      varying float opacity;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=max(1.,size*height*projectionMatrix[1][1]*.5/max(.1,gl_Position.w));
        opacity=alpha;
      }`,
    fragmentShader: `
      varying float opacity;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.84,.92,1.,opacity*(1.-smoothstep(.13,.5,r)));
      }`,
  })
  const trail = new T.Points(geometry, mat)
  trail.frustumCulled = false
  trail.raycast = () => {}
  trail.onBeforeRender = (renderer) => {
    mat.uniforms.height.value = renderer.domElement.height
  }
  scene.add(trail)
  return (t) => {
    vents.forEach(({ x, y, z }, j) => {
      for (let i = 0; i < n; i++) {
        const f = (t * 0.246 + j * 0.353 + i / n) % 1
        const k = j * n + i
        const drift = 0.5 * f * (2 - f)
        const offset = 0.112 * sin(t * 2 - i * 2 + j) * drift
        p.setXYZ(k, x + 0.71 * f * f + offset, y + f * 2.334, z - 0.549 * f * f + 0.5 * offset)
        size.setX(k, 0.46 + f * 0.928)
        alpha.setX(k, 0.463 * (1 - f * f) * Math.min(1, 11 * f))
      }
    })
    p.needsUpdate = size.needsUpdate = alpha.needsUpdate = true
  }
}

export function makeVillage(scene) {
  const b = builder(scene)
  tower(b)
  blueHall(b)
  return smoke(scene, [cottage(b), postOffice(b), bakery(b)])
}
