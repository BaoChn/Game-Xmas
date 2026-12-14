import { lightSpill } from './porch'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const { sin, cos, PI, hypot } = Math
const TAU = PI * 2
function texture(size, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d'), size)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

function surfaces(rand) {
  // Fine, meandering growth rings, plus a rougher variation for the stonework.
  const grain = (stone) =>
    texture(256, (c, n) => {
      const pixels = c.createImageData(n, n)
      for (let i = 0; i < n * n; i++) {
        const x = ((i % n) * TAU) / n,
          y = (Math.floor(i / n) * TAU) / n
        const a = y * 27 + 2.3 * sin(x * 2 + y) + sin(3 * y + 5 * x) + 0.6 * sin(7 * y + 2 * x)
        const value = stone
          ? 207 + rand() * 32 + 10 * sin(x * 9 + 5 * y) * sin(y * 16 - x * 3) + 7 * sin(y * 28) * sin(x * 31)
          : 209 +
            rand() * 20 +
            15 * sin(a) +
            7 * sin(a * 4) +
            13 * sin(y * 6 + sin(x * 3)) -
            24 * Math.pow(Math.max(0, cos(a * 3)), 9)
        pixels.data.set([value, value, value, 255], i * 4)
      }
      c.putImageData(pixels, 0, 0)
    })
  const frost = texture(256, (c, n) => {
    const pixel = c.createImageData(n, n)
    for (let i = 0; i < n * n; i++) {
      const v = 239 + rand() * 15
      pixel.data.set([v, v, v, 255], i * 4)
    }
    c.putImageData(pixel, 0, 0)
  })
  const panes = texture(256, (c, n) => {
    const fire = c.createRadialGradient(126, 175, 8, 125, 150, 189)
    fire.addColorStop(0, '#fffbdc')
    fire.addColorStop(0.42, '#ffcb65')
    fire.addColorStop(0.83, '#f77d26')
    fire.addColorStop(1, '#8e2b16')
    c.fillStyle = fire
    c.fillRect(0, 0, n, n)
    for (const d of [0, 1]) {
      c.save()
      if (d) {
        c.translate(n, 0)
        c.scale(-1, 1)
      }
      for (let j = 0; j < 6; j++) {
        c.fillStyle = j % 2 ? '#5b0b08a8' : '#972213b8'
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(72 - j * 9, 0)
        c.quadraticCurveTo(24 - j * 6, 100, 31 - j * 5, 145)
        c.lineTo(47 - j * 6, n)
        c.lineTo(0, n)
        c.fill()
      }
      c.restore()
    }
    for (let k = 0; k < 45; k++) {
      c.fillStyle = k % 2 ? '#fffbe095' : '#ffb54870'
      c.beginPath()
      c.arc(rand() * n, rand() * n, 1 + 4 * rand(), 0, TAU)
      c.fill()
    }
    for (let i = 0; i < 14; i++) {
      c.fillStyle = '#88230468'
      c.fillRect(i * 20, 235 - rand() * 15, 18, 40)
    }
  })
  const halo = texture(128, (c, n) => {
    const a = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    a.addColorStop(0, '#fffcdc')
    a.addColorStop(0.15, '#ffbd4eae')
    a.addColorStop(0.52, '#ff84083b')
    a.addColorStop(1, '#ff6b0000')
    c.fillStyle = a
    c.fillRect(0, 0, n, n)
  })
  return Object.fromEntries(
    Object.entries({
      frost: { map: frost },
      timber: { map: grain(false) },
      rock: { map: grain(true) },
      plain: {},
      glass: { map: panes },
      halo: { map: halo, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false },
    }).map(([name, settings]) => [name, new T.MeshBasicMaterial({ vertexColors: true, ...settings })]),
  )
}

export function makeChalet(scene) {
  let seed = 18227
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const materials = surfaces(rand)
  const cabin = new T.Group(),
    entrance = new T.Group()
  entrance.userData.action = 'door'
  cabin.add(entrance)
  scene.add(cabin)
  function anchor(x, y, z) {
    const p = new T.Object3D()
    p.position.set(x, y, z)
    cabin.add(p)
    return p
  }
  const anchors = { door: anchor(990, -545, 29), chimney: anchor(1454, -63, -175) }
  const logs = 0x985331,
    bark = 0x54291e,
    oak = 0xbb7444,
    gold = 0xffcc5e
  const ice = 0xdae9ff,
    granite = 0xb2a198
  const batches = new Map()
  let target = cabin

  // Window light is permanent. The two lanterns add independent warm highlights.
  const lamps = []
  const wallSpill = []
  const lightSources = []
  const warm = (x, y, z, r, power, type) => lightSources.push({ x, y, z, r, power, type })
  warm(872, -528, 67, 170, 1.66, 'left')
  warm(1108, -528, 67, 170, 1.66, 'right')
  warm(990, -588, 125, 231, 0.67, 'stairs')
  warm(981, -579, 206, 204, 0.62, 'stairs')
  for (const x of [666, 1364]) warm(x, -538, -18, 205, 1.05)
  warm(990, -322, 47, 186, 0.94)
  warm(673, -311, -92, 116, 0.85)
  function piece(g, color, kind = 'plain', unlit = false) {
    const key = kind + (target.userData.action || '')
    if (!batches.has(key)) batches.set(key, { list: [], kind, target, spill: lightSpill(), count: 0 })
    const batch = batches.get(key)
    if (g.index) g = g.toNonIndexed()
    const base = new T.Color(color)
    const { position: p, normal: n } = g.attributes
    const rgb = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      if (unlit) {
        base.toArray(rgb, i * 3)
        continue
      }
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const nx = n.getX(i),
        ny = n.getY(i),
        nz = n.getZ(i)
      const moon = Math.max(0, -0.42 * nx + 0.74 * ny + 0.5 * nz)
      let amber = 0,
        left = 0,
        right = 0
      for (const l of lightSources) {
        const dx = l.x - x,
          dy = l.y - y,
          dz = l.z - z
        const q = (dx * dx + dy * dy + dz * dz) / (l.r * l.r)
        if (q >= 1) continue
        const factor = Math.max(0, (dx * nx + dy * ny + dz * nz) / (Math.sqrt(q) * l.r + 1))
        const bounce = l.power * (1 - q) ** 2 * (0.41 + factor)
        if (l.type === 'left') left += bounce
        else if (l.type === 'right') right += bounce
        else if (l.type === 'stairs') {
          const fraction = T.MathUtils.clamp((x - 872) / 236, 0, 1)
          left += (1 - fraction) * bounce
          right += fraction * bounce
        } else amber += bounce
      }
      const a = color === ice ? 0.05 : 0.185
      // Dim the snow in the shadow of the dormer and chimney.
      let shade = 1
      if (color === ice && y > -450 && z < 27) {
        shade = 0.86 + 0.085 * sin(x / 143 + z / 31) + 0.045 * cos(x / 48 - z / 20)
        for (const [cx, cz, w] of [
          [675, -50, 153],
          [1464, -114, 123],
          [1030, -83, 272],
        ]) {
          shade *= 1 - 0.62 * Math.max(0, 1 - hypot(x - cx, z - cz) / (w * 1.5))
        }
        shade += Math.max(0, 1 - shade) * Math.max(0, (z + 37) / 64)
      }
      if (left || right) {
        batch.spill.add(
          batch.count + i,
          base.r * shade * 1.32,
          base.g * shade * 0.6,
          base.b * shade * 0.185,
          left,
          right,
        )
      }
      rgb[3 * i] = base.r * shade * (a + 0.39 * moon + amber * 1.32)
      rgb[3 * i + 1] = base.g * shade * (0.13 + 0.53 * moon + amber * 0.6)
      rgb[3 * i + 2] = base.b * shade * (0.27 + 0.84 * moon + amber * 0.185)
    }
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    batch.list.push(g)
    batch.count += p.count
  }
  function box(c, x, y, z, w, h, d, angle = 0, kind = 'timber', bevel = 0, tilt = 0) {
    const b = bevel
      ? new RoundedBoxGeometry(w, h, d, 1, bevel)
      : new T.BoxGeometry(w, h, d, Math.ceil(w / 51), Math.ceil(h / 50), Math.ceil(d / 120))
    const uv = b.attributes.uv,
      vertical = h > w
    const u0 = rand(),
      v0 = rand()
    for (let j = 0; j < uv.count; j++) {
      const u = (uv.getX(j) * w) / 180,
        v = (uv.getY(j) * h) / 180
      uv.setXY(j, u0 + (vertical ? v : u), v0 + (vertical ? u : v))
    }
    piece(b.rotateX(tilt).rotateZ(angle).translate(x, y, z), c, kind)
  }
  const stone = (c, x, y, z, w, h, d, b = 2, a = 0) => box(c, x, y, z, w, h, d, a, 'rock', b)
  function oval(c, x, y, z, w, h = w, d = w, rot = 0, lit = false) {
    piece(new T.SphereGeometry(1, 9, 6).scale(w, h, d).rotateZ(rot).translate(x, y, z), c, 'plain', lit)
  }
  function glow(x, y, z, w, h = w, c = 0xffffff) {
    piece(new T.PlaneGeometry(w, h).translate(x, y, z), c, 'halo', true)
  }
  function bulb(x, y, z, r = 2.3) {
    oval(0xfff6bc, x, y, z, r, r * 1.33, r, 0, true)
    glow(x, y, z + 3, r * 16, r * 16, 0xffdba5)
  }
  function garland(x1, y1, x2, y2, z, sag = 0) {
    const count = Math.round(hypot(x2 - x1, y2 - y1) / 24)
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        x = x1 + (x2 - x1) * u,
        y = y1 + (y2 - y1) * u - sag * sin(PI * u)
      box(bark, x, y + 5, z, 2, 8, 2)
      bulb(x, y, z, 2 + rand() * 0.87)
    }
  }
  function masonry(x, y, z, w, h, cols, rows) {
    stone(0x584544, x, y, z - 7, w, h, 15, 0)
    for (let j = 0; j < rows; j++) {
      let edge = x - w / 2
      for (let i = 0; i < cols + (j % 2); i++) {
        const right =
          i === cols - 1 + (j % 2)
            ? x + w / 2
            : x - w / 2 + ((i + 1 - (j % 2) * 0.5 + rand() * 0.19 - 0.09) * w) / cols
        const c = [0xcdafa0, 0xad9490, granite, 0xcbb8aa, 0x958b87][Math.floor(rand() * 5)]
        stone(
          c,
          (edge + right) / 2,
          y - h / 2 + ((j + 0.5) * h) / rows,
          z + rand() * 2,
          right - edge - 0.5,
          h / rows - 0.4,
          14,
          3,
        )
        edge = right
      }
    }
  }
  function windowAt(x, y, z, w, h, columns) {
    box(bark, x, y, z, w + 19, h + 20, 17)
    piece(new T.PlaneGeometry(w, h).translate(x, y, z + 9), 0xffffff, 'glass', true)
    for (let i = 0; i <= columns; i++) {
      const main = i === 0 || i === columns || i * 2 === columns
      box(main ? logs : bark, x - w / 2 + (i * w) / columns, y, z + 13, main ? 10 : 3, h + 11, 9)
    }
    for (let i = 1; i <= 2; i++) box(bark, x, y - h / 2 + (i * h) / 3, z + 13, w, 4, 7)
    for (const s of [-1, 1]) box(oak, x, y + s * (h / 2 + 9), z + 14, w + 31, 10, 28)
    glow(x, y, z + 18, w * 1.55, h * 1.59, 0x725228)
  }
  function baluster(x, y, z, w, n) {
    box(logs, x, y + 30, z, w, 11, 15)
    box(ice, x, y + 38, z, w + 2, 10, 16, 0, 'plain', 4)
    box(bark, x, y - 29, z, w, 9, 13)
    for (let i = 0; i <= n; i++) {
      const px = x - w / 2 + (i * w) / n
      const end = !i || i === n
      box(oak, px, y, z, end ? 16 : 8, 65, end ? 16 : 9)
      box(logs, px, y - 6, z, end ? 20 : 12, 26, end ? 20 : 12)
      if (end) {
        box(logs, px, y + 37, z, 26, 12, 25)
        oval(ice, px, y + 45, z, 15, 7, 15)
      }
    }
  }
  function snowyBeam(x, y, z, w, d, rot, thick, tilt = 0) {
    box(ice, x, y, z, w, thick, d, rot, 'plain', thick * 0.45, tilt)
    if (tilt && d > 210) {
      // A rippled skin on the broad roof catches blue moonlight. Its edges
      // feather into the rounded eaves of the underlying slab.
      const l = w - 2 * thick * 0.46,
        b = d - 2 * thick * 0.46
      const top = new T.PlaneGeometry(l, b, Math.ceil(l / 12), Math.ceil(b / 12)).rotateX(-PI / 2)
      const { position, uv } = top.attributes
      for (let i = 0; i < position.count; i++) {
        const u = position.getX(i),
          v = position.getZ(i)
        const fade = Math.min(1, (l / 2 - Math.abs(u)) / 48, (b / 2 - Math.abs(v)) / 48)
        const ripple =
          5 + 2.25 * sin(u / 36 + v / 14) + 1.73 * cos(v / 37 - u / 22) + 0.54 * sin(u / 6 + v / 10)
        const drift =
          tilt > 0
            ? 24 * Math.exp(-(((x + u - 1454) / 78) ** 2 + ((v - 67) / 38) ** 2)) +
              20 * Math.exp(-(((x + u - 674) / 105) ** 2 + ((v - 174) / 43) ** 2))
            : 0
        position.setY(i, thick / 2 + 0.15 + (ripple + drift) * fade)
        uv.setXY(i, u / 175, v / 175)
      }
      top.computeVertexNormals()
      piece(top.rotateX(tilt).translate(x, y, z), ice, 'frost')
    }
    const count = Math.ceil(w / 33)
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5 - count / 2) * w) / count,
        h = thick * (0.33 + 0.12 * rand())
      const fx = x + u * cos(rot),
        fy = y + u * sin(rot) - (sin(tilt) * d) / 2,
        fz = z + (cos(tilt) * d) / 2
      oval(ice, fx, fy, fz - 10, (w / count) * 0.92, h, h, rot)
      if (rand() < 0.28) {
        piece(
          new T.ConeGeometry(2 + rand() * 2, 15 + rand() * 20, 5)
            .rotateZ(PI)
            .translate(fx, fy - h * 0.95, fz),
          ice,
        )
      }
    }
  }
  function gable(x, y, z, w, h, d) {
    const angle = Math.atan2(h, w),
      len = hypot(w, h)
    const face = new T.Shape()
    face.moveTo(-w, -h)
    face.lineTo(0, 0)
    face.lineTo(w, -h)
    const g = new T.ExtrudeGeometry(face, { depth: d - 53, bevelEnabled: false })
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 115, uv.getY(i) / 115)
    piece(g.translate(x, y, z - d), 0xdfab79, 'rock')
    box(logs, x, y - h / 2, z - 49, 18, h, 16)
    box(bark, x, y - h, z - 49, w * 2, 20, 21)
    box(logs, x, y - h * 0.51, z - 48, w * 0.97, 13, 16)
    for (const s of [-1, 1]) {
      const a = -s * angle
      box(logs, x + s * w * 0.22, y - h * 0.72, z - 48, len * 0.55, 13, 19, -a)
      box(bark, x + (s * w) / 2, y - h / 2, z - d / 2, len + 25, 28, d, a)
      box(oak, x + (s * w) / 2, y - h / 2, z + 1, len + 26, 12, 9, a)
      snowyBeam(x + s * (w / 2 + 13), y - h / 2 + 17, z - d / 2, len + 31, d + 24, a, w > 150 ? 29 : 22)
      for (let i = 0; i < 3; i++) {
        const u = (i + 0.7) / 3
        box(logs, x + s * w * u, y - h * u - 22, z - 24, 17, 18, 75)
      }
      garland(x + s * 7, y - 23, x + s * (w - 8), y - h - 7, z + 4)
    }
    oval(ice, x, y + 17, z + 6, 24, 13, 18)
  }
  // Recessed long wing and its snow-covered roof.
  box(bark, 1055, -546, -349, 961, 328, 530)
  masonry(1055, -548, -78, 963, 316, 24, 12)
  box(logs, 1055, -263, -434, 964, 185, 185)
  box(bark, 1055, -314, -581, 1050, 25, 534, 0, 'timber', 0, -0.662)
  snowyBeam(1055, -295, -587, 1062, 544, 0, 33, -0.662)
  snowyBeam(990, -217, -272, 460, 283, 0, 32, 0.662)
  for (const [x, w] of [
    [647, 240],
    [1388, 384],
  ]) {
    box(bark, x, -314, -179, w, 25, 534, 0, 'timber', 0, 0.662)
    snowyBeam(x, -295, -173, w + 12, 544, 0, 33, 0.662)
    box(logs, x, -472, 40, w, 30, 23)
    box(oak, x, -459, 52, w + 4, 8, 8)
    box(bark, x, -462, -22, w, 12, 131)
  }
  for (const [x, w] of [
    [665, 142],
    [1357, 203],
  ]) {
    windowAt(x, -547, -63, w, 136, w > 180 ? 6 : 4)
    garland(x - w * 0.72, -475, x + w * 0.72, -475, 55, 8)
  }
  for (const x of [572, 762, 1205, 1518]) {
    box(logs, x, -550, 27, 23, 187, 27)
    box(oak, x, -616, 27, 33, 46, 33)
    box(oak, x, -487, 27, 34, 13, 33)
    for (const s of [-1, 1]) box(logs, x + s * 29, -505, 28, 11, 78, 15, -s * 0.77)
  }
  // Dormer and chimney.
  box(0xae6740, 670, -344, -120, 148, 133, 206)
  box(bark, 670, -380, -35, 162, 12, 64)
  gable(670, -210, 19, 110, 94, 283)
  windowAt(670, -335, -21, 95, 76, 4)
  box(0x8a7872, 1454, -247, -175, 88, 275, 78, 0, 'rock')
  masonry(1454, -233, -135, 91, 248, 3, 11)
  stone(granite, 1454, -119, -175, 106, 15, 100)
  for (const x of [1420, 1488]) stone(0xa08b7a, x, -100, -175, 17, 34, 80)
  stone(granite, 1454, -83, -175, 105, 14, 101)
  snowyBeam(1454, -72, -176, 109, 103, 0, 21)
  box(0x796965, 1454, -318, -175, 99, 58, 93, 0, 'rock', 3)

  // Entrance wing with a deep overhang and a carved wooden balcony.
  box(logs, 990, -505, -109, 429, 354, 229)
  masonry(990, -541, 7, 431, 261, 11, 10)
  gable(990, -157, 115, 265, 268, 425)
  windowAt(990, -331, 72, 156, 123, 4)
  for (const s of [-1, 1]) {
    box(logs, 990 + 203 * s, -525, 26, 21, 240, 23)
    box(logs, 990 + 179 * s, -456, 30, 15, 85, 22, -s * 0.67)
    box(bark, 990 + 117 * s, -431, 75, 17, 84, 17, 0, 'timber', 0, 0.99)
    box(oak, 990 + 117 * s, -420, 79, 23, 26, 126)
  }
  box(bark, 990, -403, 87, 325, 20, 126)
  box(oak, 990, -397, 150, 329, 8, 8)
  baluster(990, -365, 145, 311, 16)
  garland(838, -338, 1142, -338, 155, 25)
  // Porch, handrail and broad front stairs.
  target = entrance
  box(bark, 1055, -667, -14, 968, 72, 201)
  stone(granite, 1055, -644, 41, 970, 14, 124)
  for (let i = 0; i < 5; i++) {
    const y = -650 - 13 * i,
      z = 115 + 28 * i,
      w = 309 + 14 * i
    const n = 6 + (i % 2)
    for (let j = 0; j < n; j++) {
      const x = 990 + ((j - (n - 1) / 2) * w) / n
      stone(j % 2 ? 0xa78a77 : 0xbba898, x, y - 8, z, w / n, 17, 35, 1.5)
      const end = j === 0 || j === n - 1
      box(ice, x, y, z, w / n - 0.5, 2 + rand() * 2, 30, 0, 'frost', 1.3)
      if (end) oval(ice, x + (j ? 9 : -9), y - 1, z, (w / n) * 0.54, 7, 19)
    }
  }
  for (const x of [684, 1360]) {
    const w = x < 900 ? 264 : 396
    masonry(x, -679, 88, w, 56, Math.round(w / 53), 2)
  }
  for (const [x, w] of [
    [684, 219],
    [1360, 320],
  ])
    baluster(x, -603, 74, w, Math.round(w / 21))
  // Arched red plank door set into a cut stone surround.
  box(bark, 990, -579, 22, 150, 124, 20)
  piece(new T.CircleGeometry(75, 28, 0, PI).translate(990, -517, 33), bark)
  for (let i = -5; i <= 5; i++) {
    const x = i * 11.7,
      h = 118 + Math.sqrt(67 * 67 - x * x)
    box(i % 2 ? 0xc00e22 : 0xac101d, 990 + x, -636 + h / 2, 35, 11.4, h, 8, 0, 'timber', 1)
  }
  piece(new T.RingGeometry(61, 75, 56, 1, 0, PI).translate(990, -518, 42), 0x641622)
  piece(new T.TorusGeometry(62, 2, 6, 36, PI).translate(990, -518, 42), 0xb73121)
  for (const s of [-1, 1]) {
    box(0x641622, 990 + s * 68, -577, 42, 12, 119, 5)
    box(0xb73121, 990 + s * 62, -577, 44, 3, 121, 3)
  }
  box(0x74101c, 990, -625, 42, 132, 15, 7, 0, 'timber', 2)
  for (let i = 0; i < 15; i++) {
    const a = (PI * (i + 0.5)) / 15
    stone(0xd9bd9c, 990 + 86 * cos(a), -518 + 86 * sin(a), 29, 22, 17, 27, 2, a)
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      stone(0xd4b995, 990 + 86 * s, -531 - i * 24, 29, 23, 23, 27)
    }
  box(0x593121, 940, -576, 42, 9, 37, 5)
  oval(gold, 940, -572, 49, 6)
  for (const x of [872, 1108]) {
    const name = x < 990 ? 'leftWall' : 'rightWall'
    target = new T.Group()
    target.userData.action = name
    cabin.add(target)
    anchors[name] = anchor(x, -524, 65)
    const glass = new T.Mesh(new T.CylinderGeometry(19, 14, 27, 4).rotateY(PI / 4), new T.MeshBasicMaterial())
    glass.position.set(x, -524, 65)
    target.add(glass)
    lamps.push({ name, target, glass })
    box(bark, x, -510, 41, 10, 8, 58)
    box(bark, x, -536, 65, 29, 6, 29)
    piece(new T.CylinderGeometry(4, 22, 15, 4).rotateY(PI / 4).translate(x, -506, 65), 0x714026)
    for (const s of [-1, 1]) box(bark, x + s * 11, -524, 77, 2, 28, 2, -s * 0.124)
    glow(x, -523, 82, 152, 161)
    glow(x, -523, 84, 62, 77)
  }
  target = entrance
  // Fir wreath, berry clusters, and a ribbon.
  for (let i = 0; i < 40; i++) {
    const a = (i * TAU) / 40,
      x = 990 + 33 * cos(a),
      y = -512 + 33 * sin(a)
    oval(i % 2 ? 0x267145 : 0x114729, x, y, 47, 9, 14, 9, a + 0.42)
    if (i % 3 === 0) oval(i % 2 ? gold : 0xfb1831, x, y, 57, 3.7)
  }
  for (const s of [-1, 1]) {
    oval(0xe80e2b, 990 + 10 * s, -480, 63, 13, 8, 6, s * 0.37)
    box(0xdb152a, 990 + 8 * s, -492, 61, 8, 22, 5, s * 0.48)
  }
  oval(gold, 990, -481, 67, 5)

  for (const { target, kind, list, spill } of batches.values()) {
    const mesh = new T.Mesh(mergeGeometries(list), materials[kind])
    wallSpill.push(spill.bind(mesh.geometry.attributes.color))
    if (kind === 'halo') {
      mesh.raycast = () => {}
      mesh.renderOrder = 1
    }
    target.add(mesh)
    list.forEach((g) => g.dispose())
  }
  batches.clear()
  function switchWalls(left, right) {
    for (const patch of wallSpill) patch(left, right)
    for (const light of lamps) {
      const lit = light.name === 'leftWall' ? left : right
      light.glass.material.color.setHex(lit ? 0xffe995 : 0x334668)
      for (const part of light.target.children) {
        if (part.material === materials.halo) part.visible = lit
      }
    }
  }
  return {
    switchWalls,
    anchors,
    update(game) {
      materials.halo.opacity = 0.92 + 0.046 * sin(game.t * 2.5) + 0.035 * sin(game.t * 5.1)
    },
  }
}
