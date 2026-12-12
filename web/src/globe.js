import * as T from 'three'
import { stardust } from './stardust'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const TAU = Math.PI * 2
const { sin, cos } = Math
const vec = (x, y, z) => new T.Vector3(x, y, z)
const group = (parent, x = 0, y = 0, z = 0) => {
  const node = new T.Group()
  node.position.set(x, y, z)
  parent.add(node)
  return node
}
const surface = (color, roughness, metalness = 0, props = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...props })

function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const result = new T.Mesh(geo, mat)
  result.position.set(x, y, z)
  parent.add(result)
  return result
}

function ball(parent, mat, x, y, z, r, sy = r, sz = r) {
  const n = r > 50 ? 32 : r > 9 ? 14 : 7
  const b = mesh(parent, new T.SphereGeometry(1, n, (n * 0.7) | 0), mat, x, y, z)
  b.scale.set(r, sy, sz)
  return b
}

function lathe(parent, mat, profile, n = 96) {
  return mesh(
    parent,
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      n,
    ),
    mat,
  )
}

function hoop(parent, mat, y, r, width) {
  const m = mesh(parent, new T.TorusGeometry(r, width, 7, 72), mat, 0, y)
  m.rotation.x = Math.PI / 2
  return m
}

function pipe(parent, mat, points, r, steps = 14) {
  const curve = new T.CatmullRomCurve3(points.map((p) => vec(...p)))
  return mesh(parent, new T.TubeGeometry(curve, steps, r, 7), mat)
}

// Bake the fixed details on each moving part into one batch per material.
function batch(parent) {
  const sets = new Map()
  parent.children
    .filter((o) => o.isMesh && !o.material.transparent)
    .forEach((o) => {
      if (!sets.has(o.material)) sets.set(o.material, [])
      sets.get(o.material).push(o)
    })
  for (const [mat, list] of sets) {
    if (list.length === 1) continue
    const geometries = list.map((o) => {
      o.updateMatrix()
      parent.remove(o)
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
      return g.applyMatrix4(o.matrix)
    })
    mesh(parent, mergeGeometries(geometries), mat)
  }
}

function grain() {
  const w = 1024,
    h = 384
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(w, h)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (TAU * i) / w,
        y = j + 6 * cos(x * 3 + j * 0.02) + 3 * sin(x * 7 - j * 0.04)
      const value =
        61 +
        7 * sin(y * 0.2) +
        12 * sin(y * 0.06 + x) +
        13 * sin(y * 1.1 + cos(5 * x)) +
        5 * sin(y * 2.3 + cos(13 * x)) +
        8 * sin(i * j)
      const k = (i + j * w) * 4
      pixels.data[k] = value
      pixels.data[k + 1] = value * 0.43
      pixels.data[k + 2] = value * 0.24
      pixels.data[k + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function plinth(parent, gold, red) {
  // A turned walnut case, three applied gilt mouldings, and a band of inlaid stars.
  const wood = surface(0xffffff, 0.35, 0.38, { map: grain(), envMapIntensity: 0.28 })
  const bronze = surface(0x8f4f1d, 0.4, 0.78)
  lathe(parent, wood, [
    [0, -451],
    [310, -451],
    [327, -447],
    [336, -437],
    [337, -424],
    [331, -413],
    [318, -408],
    [313, -400],
    [313, -394],
    [306, -384],
    [304, -310],
    [318, -302],
    [322, -293],
    [333, -284],
    [333, -272],
    [327, -261],
    [312, -252],
    [0, -252],
  ])
  lathe(parent, gold, [
    [310, -402],
    [321, -400],
    [322, -393],
    [317, -390],
    [313, -388],
    [309, -380],
    [298, -378],
  ])
  lathe(parent, gold, [
    [302, -321],
    [310, -317],
    [317, -313],
    [319, -305],
    [309, -300],
  ])
  for (const [y, r, w] of [
    [-439, 334, 4],
    [-415, 331, 2],
    [-386, 314, 2],
    [-374, 307, 2],
    [-325, 305, 2],
    [-293, 324, 3],
    [-258, 320, 3],
    [-251, 295, 7],
  ])
    hoop(parent, gold, y, r, w)
  hoop(parent, bronze, -254, 305, 5)
  for (let i = -9; i <= 9; i++) {
    const a = (i * TAU) / 40
    const x = sin(a),
      z = cos(a)
    const flake = i % 2 === 0
    for (let j = 0; j < (flake ? 3 : 2); j++) {
      const petal = ball(parent, gold, x * 308, -350, z * 308, 3.5, flake ? 21 : 9, 3)
      petal.rotation.set(0, a, (j * Math.PI) / (flake ? 3 : 2), 'YXZ')
    }
    if (flake) {
      ball(parent, red, x * 312, -350, z * 312, 5)
      for (let j = 0; j < 6; j++) {
        const az = a + sin((j * TAU) / 6) * 0.073
        ball(parent, gold, sin(az) * 307, -350 + cos((j * TAU) / 6) * 22, cos(az) * 307, 2.5)
      }
    }
    for (let side of [-1, 1]) {
      const angle = a + 0.076 * side
      ball(parent, gold, sin(angle) * 307, -350, cos(angle) * 307, 3)
    }
  }
  batch(parent)

  const key = group(parent, 0, -350, 0)
  pipe(
    key,
    gold,
    [
      [296, 0, 0],
      [354, 0, 0],
      [431, 0, 0],
    ],
    12,
  )
  for (const [x, r, width] of [
    [310, 28, 18],
    [328, 23, 9],
    [342, 16, 8],
    [399, 17, 7],
    [410, 20, 6],
  ]) {
    mesh(key, new T.CylinderGeometry(r, r, width, 24), gold, x).rotation.z = Math.PI / 2
  }
  for (let sign of [-1, 1]) {
    const loop = mesh(key, new T.TorusGeometry(32, 10, 10, 36), gold, 448, sign * 33)
    loop.scale.x = 1.19
    loop.rotation.y = -0.14
  }
  ball(key, gold, 449, 0, 0, 21)
  ball(key, red, 449, 0, 15, 12)
  ball(key, red, 449, 0, -15, 12)
  batch(key)
  return key
}

function castShadow(parent) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const falloff = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [offset, opacity] of [
    [0, 0.98],
    [0.5, 0.93],
    [0.65, 0.63],
    [0.83, 0.16],
    [1, 0],
  ]) {
    falloff.addColorStop(offset, 'rgba(27,7,1,' + opacity + ')')
  }
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, 256, 256)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const shadow = mesh(
    parent,
    new T.PlaneGeometry(1080, 241),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    0,
    -454,
    -450,
  )
  shadow.renderOrder = -1
}

function snowfield(parent) {
  // Vertex colour under the figures gives a soft contact shadow at every turn angle.
  const g = new T.BufferGeometry()
  const positions = [],
    colors = [],
    indices = []
  const n = 112,
    rings = 39
  const shadow = (x, z, r) => Math.exp(-(x * x + z * z) / (r * r))
  for (let j = 0; j <= rings; j++) {
    const k = j / rings
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        x = sin(a) * 285 * k,
        z = cos(a) * 285 * k
      const drifts =
        26 * shadow(x - 178, z + 9, 72) +
        21 * shadow(x + 109, z + 149, 85) +
        19 * shadow(x + 45, z - 207, 37) +
        22 * shadow(x - 155, z - 160, 43) +
        12 * shadow(x + 90, z - 216, 18)
      const y = -202 - 50 * k ** 3 + k * (5 * sin(x / 19 + z / 22) - 6 * cos(x / 33)) + drifts * (1 - k ** 9)
      positions.push(x, y, z)
      const occlusion = Math.min(
        0.93,
        1.16 * shadow(x - 115, z - 95, 86) +
          1.04 * shadow(x + 88, z + 54, 120) +
          1.22 * shadow(x + 111, z - 123, 84) +
          1.25 * shadow(x - 148, z + 100, 73) +
          0.1 * k ** 3,
      )
      const c = new T.Color(0xaac4eb).lerp(new T.Color(0x151929), occlusion)
      colors.push(c.r, c.g, c.b)
      if (j === rings) continue
      const b = j * n + i,
        d = j * n + ((i + 1) % n)
      indices.push(b, b + n, d + n, b, d + n, d)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  mesh(parent, g, surface(0xffffff, 0.88, 0, { vertexColors: true, envMapIntensity: 0.46 }))
}

function makeSnowman(parent, snow, gold) {
  const figure = group(parent, 119, -217, 94)
  const wool = surface(0x950713, 0.64, 0, { envMapIntensity: 0.53 })
  const hat = surface(0x10111b, 0.43, 0, { envMapIntensity: 0.42 })
  const coal = surface(0x1a1012, 0.27)
  const blush = surface(0xf38983, 0.79)
  const bark = surface(0x572914, 0.86)
  const carrot = surface(0xf86805, 0.6)
  const leaf = surface(0x14823e, 0.5)
  const sparkle = new T.MeshBasicMaterial({ color: 0xffffff })
  const velvetSnow = surface(0xd5e2ee, 0.78, 0, { vertexColors: true, envMapIntensity: 0.55 })
  const shadedSnow = (part, y, r, sy, sz, occlusion) => {
    const sphere = ball(part, velvetSnow, 0, y, 0, r, sy, sz)
    const g = sphere.geometry
    const colors = []
    for (let i = 0; i < g.attributes.position.count; i++) {
      const h = g.attributes.position.getY(i)
      const dark = Math.min(0.95, Math.max(0, occlusion(h)))
      const color = new T.Color(0xffffff).lerp(new T.Color(0x2c355e), dark)
      colors.push(color.r, color.g, color.b)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  }
  shadedSnow(figure, 74, 91, 88, 86, (h) => Math.abs(h) ** 2 * 1.41)
  for (const y of [42, 78, 110]) {
    ball(figure, coal, 0, y, 85 * Math.sqrt(1 - ((y - 74) / 88) ** 2), 8)
  }
  const scarf = group(figure, 0, 145)
  scarf.rotation.z = -0.08
  lathe(
    scarf,
    wool,
    [
      [18, -22],
      [63, -22],
      [75, -19],
      [77, -13],
      [76, 4],
      [73, 11],
      [63, 16],
      [20, 17],
    ],
    48,
  )
  hoop(scarf, wool, -12, 73, 5)
  hoop(scarf, gold, 3, 74, 2)
  const tassel = group(scarf, 44, -6, 60)
  tassel.rotation.x = -0.19
  const box = (mat, x, y, z, w, h, d) => mesh(tassel, new RoundedBoxGeometry(w, h, d, 2, 3), mat, x, y, z)
  box(wool, 0, -47, 0, 33, 94, 16)
  for (const y of [-70, -80]) box(snow, 0, y, 0, 34, 6, 17)
  for (let i = -2; i <= 2; i++) box(wool, i * 6, -97, 0, 5, 18, 10)
  ball(tassel, wool, 0, -4, 0, 24, 20, 19)

  const face = group(figure, 0, 204)
  shadedSnow(face, 0, 79, 71, 73, (h) => Math.abs(h + 0.16) ** 2.4 * 1.36)
  const eyes = []
  for (const side of [-1, 1]) {
    const eye = group(face, 30 * side, 9, 66)
    ball(eye, coal, 0, 0, 0, 9, 11, 7)
    ball(eye, sparkle, -2.3, 3.7, 6, 2.7)
    eyes.push(eye)
    ball(face, blush, 44 * side, -10, 59, 11, 6.3, 2.5).rotation.y = side * 0.67
  }
  for (let i = -3; i <= 3; i++) {
    ball(face, coal, i * 8, -26 + 1.25 * i * i, 68.5 - 0.23 * i * i, 3.3)
  }
  const nose = group(face, 0, -3, 70)
  nose.rotation.set(1.67, 0, -0.2)
  lathe(
    nose,
    carrot,
    [
      [0, -5],
      [10, -4],
      [12, 0],
      [10, 12],
      [6, 32],
      [2, 45],
      [0, 46],
    ],
    20,
  )
  hoop(nose, carrot, 9, 10, 1.2)

  const crown = group(face, -4, 47)
  crown.rotation.z = 0.115
  lathe(
    crown,
    hat,
    [
      [0, -5],
      [88, -5],
      [92, -2],
      [92, 3],
      [88, 6],
      [56, 6],
      [62, 72],
      [60, 77],
      [0, 77],
    ],
    52,
  )
  lathe(
    crown,
    wool,
    [
      [52, 6],
      [58, 7],
      [60, 27],
      [55, 28],
    ],
    52,
  )
  hoop(crown, gold, 26, 59, 1.6)
  const holly = group(crown, 41, 20, 41)
  holly.rotation.y = 0.69
  for (const a of [-0.2, 1.15, -1.7]) {
    ball(holly, leaf, 15 * sin(a), 12 * cos(a), 3, 9, 22, 4).rotation.z = -a
  }
  for (const [x, y] of [
    [-6, 6],
    [5, 2],
    [-4, -6],
  ])
    ball(holly, wool, x, y, 10, 7)
  ball(crown, snow, -12, 77, -4, 53, 6, 50)
  for (const part of [crown, holly, face, tassel, scarf, figure]) batch(part)

  const hands = [-1, 1].map((side) => {
    const arm = group(figure, side * 72, 107, 12)
    pipe(
      arm,
      bark,
      [
        [0, 0, 0],
        [side * 33, 20, 0],
        [side * 55, 52, 4],
        [side * 77, 73, 8],
      ],
      5.3,
    )
    pipe(
      arm,
      bark,
      [
        [side * 39, 29, 0],
        [side * 51, 36, 3],
        [side * 75, 39, 3],
      ],
      4.7,
    )
    pipe(
      arm,
      bark,
      [
        [side * 52, 47, 2],
        [side * 51, 61, 4],
        [side * 56, 84, 5],
      ],
      4,
    )
    batch(arm)
    return arm
  })
  figure.rotation.y = -0.21
  return (t, e) => {
    const s = sin(t * 2.5)
    figure.rotation.z = (0.017 + 0.091 * e) * s
    figure.position.y = -217 + (1 + 4 * e) * sin(t * 4.8)
    face.rotation.z = -0.05 + sin(t * 1.43) * (0.095 + 0.09 * e)
    face.rotation.y = -0.13 + sin(t * 1.27) * (0.18 + 0.23 * e)
    face.rotation.x = -0.11 + sin(t * 2.38) * 0.09
    eyes.forEach((o) => {
      o.scale.y = 1 - 0.92 * Math.max(0, 1 - Math.abs((t % 4) - 2) * 10)
    })
    hands[0].rotation.z = 0.16 + 0.36 * sin(t * 1.7)
    hands[1].rotation.z = 0.32 + (0.16 + 0.51 * e) * sin(t * 4.3)
    tassel.rotation.z = 0.1 + 0.15 * sin(t * 2.81)
  }
}

function parcels(parent, gold, red, ivory) {
  const fir = surface(0x006247, 0.47)
  for (const [x, y, z, size, width, angle, box, ribbon] of [
    [-129, -219, 106, 79, 76, 0.28, red, gold],
    [-191, -228, 80, 48, 61, -0.45, gold, red],
    [-65, -214, 142, 44, 63, -0.12, fir, gold],
    [-132, -229, 162, 44, 41, 0.58, ivory, red],
    [116, -216, -124, 67, 78, 0.36, red, gold],
    [167, -217, -85, 45, 45, 0.76, fir, gold],
  ]) {
    const gift = group(parent, x, y, z)
    gift.rotation.y = angle
    const cuboid = (w, h, d, cy, mat) => mesh(gift, new RoundedBoxGeometry(w, h, d, 1, 2), mat, 0, cy, 0)
    cuboid(width, size, width, size / 2, box)
    cuboid(width + 3, size * 0.22, width + 3, size * 0.9, box)
    cuboid(width + 5, size + 3, width * 0.19, size / 2, ribbon)
    cuboid(width * 0.19, size + 4, width + 5, size / 2, ribbon)
    for (const s of [-1, 1]) {
      const loop = mesh(
        gift,
        new T.TorusGeometry(0.13 * width, 2.9, 6, 16),
        ribbon,
        width * 0.17 * s,
        size + width * 0.13,
        0,
      )
      loop.rotation.z = 0.38 * s
      loop.scale.x = 1.5
    }
    ball(gift, ribbon, 0, size + 5, 0, 0.09 * width)
    batch(gift)
  }
}

function makePine(parent, gold, red) {
  const origin = group(parent, -89, -205, -47)
  const pine = group(origin)
  const lights = []
  const leaves = [],
    hues = []
  const jade = new T.Color(0x054531),
    frost = new T.Color(0xe0f3ff)
  let seed = 94
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function triangle(a, b, c, color) {
    leaves.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) hues.push(color.r, color.g, color.b)
  }
  const treeRadius = (y) => 196 - y * 0.33
  lathe(
    pine,
    surface(0x5e331e, 0.8),
    [
      [22, -24],
      [16, 390],
    ],
    14,
  )
  lathe(
    pine,
    surface(0x021b10, 0.86),
    [
      [0, 71],
      [137, 71],
      [106, 215],
      [74, 327],
      [24, 451],
      [0, 515],
    ],
    30,
  )
  for (let h = 76; h < 515; h += 33) {
    const radius = treeRadius(h)
    const count = 9 + Math.floor(radius / 13)
    for (let j = 0; j < count; j++) {
      const a = ((j + rng() * 0.4) * TAU) / count + h
      const r = radius * (0.89 + 0.15 * rng())
      const s = sin(a),
        c = cos(a),
        tilt = rng() * 17
      const pos = (u, v, w) => [u * s + v * c, h + w, u * c - v * s]
      const width = (r * 2.5) / count
      const snowy = rng() < 0.35
      const ramp = (f) => jade.clone().multiplyScalar((0.2 + 0.74 * rng()) * (0.25 + f))
      const root = pos(r * 0.25, 0, 56)
      const tip = pos(r, 0, tilt)
      for (const side of [-1, 1]) {
        const mid = pos(r * 0.69, side * width, 10)
        triangle(root, mid, tip, ramp(0.32))
        for (let i = 0; i < 8; i++) {
          const f = 0.44 + i * 0.074
          const reach = width * (1.2 - 0.65 * f)
          const y = 50 * (1 - f) + tilt - 8
          const inside = pos(r * (f - 0.12), 0, y + 6)
          const outside = pos(r * f, side * reach, y - 4)
          const end = pos(r * f + 8, 0, y - 6)
          const ridge = pos(r * f, 0, y + 10)
          triangle(inside, outside, ridge, ramp(f))
          triangle(end, outside, ridge, ramp(f))
          for (let k = -1; k <= 2; k++) {
            const near = pos(r * f, side * reach * k * 0.32, y + 9)
            const far = pos(r * f, side * reach * k * 0.32 + 5, y + 9)
            const point = pos(
              r * f + 7 + rng() * 13,
              side * (reach * k * 0.32 + rng() * 13),
              y + rng() * 22 - 7,
            )
            triangle(
              near,
              point,
              far,
              snowy && rng() < 0.44 ? frost.clone().multiplyScalar(0.55 + rng() * 0.4) : ramp(f),
            )
          }
        }
      }
    }
  }
  const needles = new T.BufferGeometry()
  needles.setAttribute('position', new T.Float32BufferAttribute(leaves, 3))
  needles.setAttribute('color', new T.Float32BufferAttribute(hues, 3))
  needles.computeVertexNormals()
  mesh(
    pine,
    needles,
    surface(0xffffff, 0.72, 0, { vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.63 }),
  )
  const pearl = surface(0xfde5b2, 0.22, 0.54)
  const wire = []
  for (let i = 0; i < 140; i++) {
    const y = 86 + i * 3
    const angle = i * 0.24 - 1
    const r = treeRadius(y) + 7
    const pt = [sin(angle) * r, y, cos(angle) * r]
    wire.push(pt)
    lights.push([...pt, 40 + rng() * 32, i * 0.28])
  }
  pipe(pine, gold, wire, 1.7, 200)
  for (let i = 0; i < 52; i++) {
    const y = 69 + i * 8
    const a = i * 2.4
    const r = treeRadius(y) + 1
    const x = sin(a) * r,
      z = cos(a) * r
    const scale = (0.95 + rng() * 0.45) * (17 - 0.016 * y)
    ball(pine, i % 3 === 0 ? gold : i % 5 === 0 ? pearl : red, x, y, z, scale)
    ball(pine, gold, x, y + scale, z, scale * 0.31, 4, scale * 0.31)
  }
  const crown = group(origin, 0, 557)
  const ring = (i) => {
    const r = i % 2 ? 23 : 55
    return [r * sin((i * TAU) / 10), r * cos((i * TAU) / 10), 0]
  }
  const vertices = []
  for (let i = 0; i < 10; i++) {
    vertices.push(0, 0, 16, ...ring(i + 1), ...ring(i), 0, 0, -16, ...ring(i), ...ring(i + 1))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.computeVertexNormals()
  mesh(crown, g, surface(0xffda5a, 0.16, 0.68, { emissive: 0xbc5500 }))
  batch(pine)
  // A single wave moves from the lower branches up to the star. The miniature
  // is untouched above the wave, while individual sparks replace it below.
  const wave = { value: -100 }
  for (const part of pine.children) {
    const mat = part.material
    // The same paints are used on the brass case and parcels outside the tree.
    if (mat === gold || mat === red) part.material = mat.clone()
    part.material.onBeforeCompile = (shader) => {
      shader.uniforms.wave = wave
      shader.vertexShader =
        'varying vec3 branch;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbranch=position;')
      shader.fragmentShader =
        'varying vec3 branch; uniform float wave;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float delta=branch.y-wave+sin(branch.x*.12+branch.z*.2)*9.;
          if(delta<0.) discard;
          outgoingLight+=vec3(.45,.75,.23)*(1.-smoothstep(0.,23.,delta));
          #include <opaque_fragment>
        `,
        )
    }
  }
  const illuminate = makeLights(pine, lights, wave)
  const shine = makeLights(crown, [
    [0, 0, 23, 201, 0],
    [0, 0, -23, 201, 0],
  ])
  const animate = stardust(origin, rng)
  let progress = 0,
    pulse = 0,
    previousEnergy = 0,
    heading = 0
  return (time, energy, dt, angle) => {
    if (energy - previousEnergy > 0.08 || (energy > 0.03 && previousEnergy <= 0.03)) pulse = 0
    previousEnergy = energy
    pulse += dt * (352 + 302 * energy)
    if (pulse > 1640) pulse = -246
    const target = T.MathUtils.smoothstep(energy, 0.03, 0.15)
    progress += T.MathUtils.clamp(target - progress, -dt * 1.4, dt * 1.18)
    wave.value = -65 + 689 * progress
    pine.visible = progress < 1
    // Keep the faceted star legible as the sparkling canopy revolves.
    // Unwrap the angle during each fade so a turn through pi cannot flip it.
    if (progress === 1 || progress <= 0.65) heading = 0
    heading += Math.atan2(sin(angle - heading), cos(angle - heading))
    crown.rotation.y = -heading * T.MathUtils.smoothstep(progress, 0.65, 1)
    illuminate(time, energy)
    shine(time, energy + progress * 0.4)
    animate(time, energy, wave.value, pulse)
  }
}

// Camera-facing light quads are in model units so they zoom with the toy.
function makeLights(parent, lights, wave = { value: -100 }) {
  const centers = [],
    attributes = [],
    uv = []
  for (const [x, y, z, width, phase] of lights) {
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      centers.push(x, y, z)
      attributes.push(width, phase)
      uv.push(u, v)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(centers, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('params', new T.Float32BufferAttribute(attributes, 2))
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, energy: { value: 0 }, wave },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      uniform float energy,wave;
      attribute vec2 params;
      varying vec2 vUv;
      varying float light;
      void main(){
        float pulse = pow(.5+.5*cos(params.y-time*2.),6.);
        light = .62+.13*sin(time+params.y*3.)+pulse*(.53+energy);
        light *= smoothstep(-30.,10.,position.y-wave);
        vUv = uv;
        vec4 p = modelViewMatrix*vec4(position,1.);
        p.xy += uv*params.x*.5*length(modelViewMatrix[0].xyz);
        gl_Position = projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float light;
      void main(){
        float r = length(vUv);
        float glow = pow(max(0.,1.-r),3.);
        float spike = exp(-min(abs(vUv.x),abs(vUv.y))*52.)*pow(max(0.,1.-r),2.);
        float core = min(1.,1.-smoothstep(.081,.16,r) + spike*max(0.,light-.6));
        vec3 col = vec3(1.,.59,.045) + vec3(0.,.36,.63)*core;
        gl_FragColor=vec4(col,min(1.,(1.05*glow+core)*light));
      }`,
  })
  mesh(parent, g, mat).renderOrder = 1
  return (time, energy) => {
    mat.uniforms.time.value = time
    mat.uniforms.energy.value = energy
  }
}

function snowfall(parent) {
  const n = 480
  const pos = [],
    uv = [],
    seed = []
  for (let i = 0; i < n; i++) {
    const r = 0.12 + 0.85 * Math.sqrt(Math.random())
    const a = Math.random() * TAU
    const h = Math.random(),
      size = 2 + Math.random() * 5
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(r, h, a)
      uv.push(u, v)
      seed.push(size, i / n)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('seed', new T.Float32BufferAttribute(seed, 2))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, swirl: { value: 0 }, energy: { value: 0 } },
    vertexShader: `
      attribute vec2 seed;
      uniform float time,swirl,energy;
      varying vec2 vUv;
      varying float opacity;
      void main(){
        float f = fract(position.y-(.024*time+.18*swirl)*(.45+.13*seed.x));
        float y = f*690.-303.;
        float a = position.z + swirl*(1.+.09*seed.x)+.16*sin(time+position.z);
        float r = position.x*sqrt(420.*420.-y*y);
        vec3 center = vec3(r*sin(a),70.+y,r*cos(a));
        vec4 p = modelViewMatrix*vec4(center,1.);
        p.xy += uv*seed.x*length(modelViewMatrix[0].xyz);
        gl_Position = projectionMatrix*p;
        opacity = smoothstep(0.,.06,min(f,1.-f))*(.69+.28*sin(time+position.z*3.))
          *(1.-smoothstep(.23+energy*.7,.33+energy*.7,seed.y));
        vUv = uv;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float opacity;
      void main(){
        float r = length(vUv);
        gl_FragColor=vec4(.9,.96,1.,opacity*(1.-smoothstep(.22,1.,r)));
      }`,
  })
  const snow = mesh(parent, g, mat)
  snow.frustumCulled = false
  snow.renderOrder = 2
  return (time, swirl, energy) => {
    mat.uniforms.time.value = time
    mat.uniforms.swirl.value = swirl
    mat.uniforms.energy.value = energy
  }
}

function crystal(parent) {
  // A transparent, optically thin shell with a cool reflected window, warm
  // candle rims, and a second glint on the inner face of the blown glass.
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 n;
      varying vec3 eye;
      void main() {
        n = normalMatrix * normal;
        eye = isOrthographic ? vec3(0.,0.,1.) : -(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 eye;
      float highlight(vec2 p, vec2 size) {
        return 1.-smoothstep(.77,1.,length(p/size));
      }
      void main() {
        vec3 normal = normalize(n);
        vec2 p = normal.xy;
        float facing = clamp(dot(normalize(eye),normal),0.,1.);
        float f = 1.-facing;
        float radius = sqrt(1.-facing*facing);
        float rim = pow(f,2.)*.81+pow(f,9.)*.59;
        float inner = .41*exp(-abs(radius-.977)*130.);
        float lobe = .5+.5*cos(atan(p.y,p.x)*4.+2.);
        vec3 tint = mix(vec3(.67,.83,1.),vec3(1.,.73,.41),smoothstep(.1,.75,p.x));
        vec3 col = tint*(.35+.65*lobe);
        float alpha = (rim+inner)*(.58+.5*lobe) + .025;
        vec2 uv = reflect(vec3(0.,0.,-1.),normal).xy;
        vec2 rot = vec2(p.x-p.y,p.x+p.y)*.707;
        float arc = highlight(rot+vec2(.903,.018),vec2(.038,.234))*.63;
        arc += highlight(vec2(radius-.975,p.y-.61),vec2(.009,.19))*step(-.1,p.x)*.33;
        arc += highlight(vec2(radius-.997,p.y+.21),vec2(.004,.19))*step(.1,-p.x)*.54;
        arc += highlight(vec2(radius-.993,p.x),vec2(.006,.44))*step(.1,p.y)*.44;
        arc += highlight(rot+vec2(.832,.15),vec2(.017,.054))*.58;
        arc += highlight(rot-vec2(.909,.056),vec2(.021,.152))*.57;
        arc += highlight(vec2(radius-.927,p.y-.19),vec2(.027,.24))*step(0.,p.x)*.55;
        arc += highlight(vec2(radius-.925,p.y-.48),vec2(.018,.052))*step(0.,p.x)*.82;
        vec2 pane = rot+vec2(.763,-.14);
        float grid = smoothstep(.006,.018,abs(pane.x)) * smoothstep(.009,.018,abs(pane.y));
        float window = (1.-smoothstep(.07,.12,abs(pane.x))) * (1.-smoothstep(.17,.23,abs(pane.y)));
        float shine = arc+window*(.09+.17*grid)+highlight(uv+vec2(.53,-.55),vec2(.36,.25))*.12;
        gl_FragColor = vec4(mix(col,vec3(1.),min(1.,shine*1.7)),min(.97,alpha+shine));
      }`,
  })
  const dome = mesh(parent, new T.SphereGeometry(430, 96, 72, 0, TAU, 0, Math.acos(-324 / 430)), mat, 0, 70)
  dome.renderOrder = 3
}

export function makeGlobe({ tabletop = false } = {}) {
  const object = new T.Group()
  const model = group(object)
  model.scale.setScalar(0.001)
  if (!tabletop) castShadow(model)
  const world = group(model)
  if (!tabletop) world.rotation.x = 0.16
  const interior = group(world)
  const gold = surface(0xe59937, 0.21, 0.93, { envMapIntensity: 0.68 })
  const red = surface(0xaa0919, 0.16, 0.58, { envMapIntensity: 0.75 })
  const snow = surface(0xcdd7e5, 0.8)
  const key = plinth(world, gold, red)
  key.userData.action = 'wind'
  snowfield(interior)
  parcels(interior, gold, red, snow)
  const animatePine = makePine(interior, gold, red)
  const animateSnowman = makeSnowman(interior, snow, gold)
  const animateSnow = snowfall(world)
  crystal(world)

  let prev = 0,
    spin = 0,
    turn = 0
  return {
    object,
    update(t, energy, angle) {
      const dt = Math.min(0.1, Math.max(0, t - prev))
      prev = t
      spin += dt * energy
      interior.rotation.y = angle
      // Ease to a readable resting position instead of leaving the key edge-on.
      turn += dt * 4 * energy
      if (energy < 0.1) turn += (Math.round(turn / Math.PI) * Math.PI - turn) * (1 - Math.exp(-5 * dt))
      key.rotation.x = turn + 0.06 * sin(1.3 * t)
      animatePine(t + 2.2 * spin, energy, dt, angle)
      animateSnowman(t + 1.1 * spin, energy)
      animateSnow(t, spin, energy)
    },
  }
}
