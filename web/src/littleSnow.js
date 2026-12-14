import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { PI, cos, sin, exp, sqrt } = Math
const coal = 0x241825
const ivory = 0xfff1d8
const colors = [0x00866c, 0xd71d3c, 0x3175ca]
const centers = [0.405, 1.05, 1.737]
const radii = [
  [0.61, 0.49],
  [0.477, 0.42],
  [0.47, 0.413],
]

function joint(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  o.position.set(x, y, z)
  parent.add(o)
  return o
}

// A repeatable snowy surface and alternating chevrons of spun wool.
function fabric(knit) {
  const size = 128
  const data = new Uint8Array(size * size * 4)
  let seed = 1892
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      seed = (seed * 16807) % 2147483647
      const tuft = seed / 2147483647
      const twist = cos(((y + Math.abs((x % 16) - 8) * 1.47) * PI) / 8)
      const height = knit ? 212 + 30 * twist + 13 * tuft : 167 + 88 * tuft
      const i = 4 * (y * size + x)
      data[i] = data[i + 1] = data[i + 2] = height
      data[i + 3] = 255
    }
  const tex = new T.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: knit ? 0.94 : 0.86,
    map: tex,
    bumpMap: tex,
    bumpScale: knit ? 0.27 : 0.13,
  })
}

// Merge the individual stitches, fibres, buttons and details of each joint.
// All source primitives are indexed and have normals and UVs.
function part(parent, material) {
  const pieces = []
  function add(geo, color, shade, repeatX = 1, repeatY = 1) {
    const { position, uv } = geo.attributes
    const rgb = new Float32Array(position.count * 3)
    const base = new T.Color(color)
    const c = new T.Color()
    for (let i = 0; i < position.count; i++) {
      c.copy(base)
      if (shade) shade(c, position.getX(i), position.getY(i), position.getZ(i))
      c.toArray(rgb, i * 3)
      uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY)
    }
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    pieces.push(geo)
  }
  function bead(color, x, y, z, r, h = r, d = r, tilt = 0) {
    const n = r > 0.06 ? 20 : r > 0.036 ? 12 : 8
    const g = new T.SphereGeometry(1, n, (n * 0.68) | 0).scale(r, h, d).rotateZ(tilt).translate(x, y, z)
    add(g, color)
  }
  function turn(color, profile, repeats = 1, rows = 1, shade) {
    const g = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      repeats > 1 ? 52 : 22,
    )
    add(g, color, shade, repeats, rows)
  }
  function pipe(color, ps, r, n = 12) {
    const path = new T.CatmullRomCurve3(ps.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(path, n, r, 8), color)
    for (const p of [ps[0], ps[ps.length - 1]]) bead(color, ...p, r)
  }
  function done() {
    const result = new T.Mesh(mergeGeometries(pieces), material)
    parent.add(result)
    for (const geo of pieces) geo.dispose()
    return result
  }
  return { add, bead, turn, pipe, done }
}

function ball(parent, snow, index) {
  const body = part(parent, snow)
  const [r, h] = radii[index]
  const geo = new T.SphereGeometry(1, index === 2 ? 64 : 36, index === 2 ? 44 : 24)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const lump = 1 + sin(9 * y + 8 * x) * sin(7 * z + 5 * y) * 0.007 + sin(17 * z - 13 * x) * 0.003
    const height = index === 0 ? Math.max(-centers[0], y * h * lump) : y * h * lump
    pos.setXYZ(i, x * r * lump, height, z * r * lump)
  }
  geo.computeVertexNormals()
  // Share normals on both sides of the UV seam without welding texture coordinates.
  const stride = geo.parameters.widthSegments + 1,
    normals = geo.attributes.normal
  const n = new T.Vector3(),
    other = new T.Vector3()
  for (let i = 0; i < pos.count; i += stride) {
    const j = i + stride - 1
    n.fromBufferAttribute(normals, i).add(other.fromBufferAttribute(normals, j)).normalize()
    normals.setXYZ(i, n.x, n.y, n.z)
    normals.setXYZ(j, n.x, n.y, n.z)
  }
  const falloff = (n, s) => exp(-((n / s) ** 2))
  const rose = new T.Color(0xff776f)
  body.add(
    geo,
    0xf8fcff,
    (c, x, y, z) => {
      // Soft bounce shading at the snowball seams, scarf and hat brim.
      const contact = falloff(y + h - 0.07, 0.09)
      const under = falloff(y - h + 0.05, 0.115)
      c.multiplyScalar(1 - 0.39 * contact - 0.36 * under)
      if (z < 0.18) return
      if (index === 2) {
        c.lerp(rose, 0.89 * falloff(Math.abs(x) - 0.278, 0.098) * falloff(y + 0.066, 0.063))
        c.multiplyScalar(1 - 0.25 * falloff(x, 0.07) * falloff(y + 0.07, 0.048))
      } else {
        c.multiplyScalar(1 - 0.22 * falloff(x - 0.239, 0.099) * falloff(y + centers[index] - 1, 0.33))
      }
    },
    6,
    3,
  )
  body.done()
}

function arm(parent, wood, s) {
  const shoulder = joint(parent, s * 0.39, 0.03, 0)
  const twig = part(shoulder, wood)
  const stem = (points, r) =>
    twig.pipe(
      0x613521,
      points.map(([x, y, z]) => [s * x, y, z]),
      r,
      7,
    )
  stem(
    [
      [0, 0, 0],
      [0.19, 0.087, 0],
      [0.34, 0.218, 0.025],
    ],
    0.031,
  )
  stem(
    [
      [0.34, 0.218, 0.025],
      [0.438, 0.268, 0.044],
      [0.523, 0.377, 0.044],
    ],
    0.022,
  )
  stem(
    [
      [0.342, 0.219, 0.025],
      [0.355, 0.309, 0.024],
      [0.391, 0.408, 0.006],
    ],
    0.017,
  )
  stem(
    [
      [0.34, 0.218, 0.025],
      [0.463, 0.214, 0.077],
      [0.552, 0.259, 0.057],
    ],
    0.018,
  )
  stem(
    [
      [0.187, 0.082, 0],
      [0.21, 0.144, -0.01],
      [0.208, 0.195, -0.024],
    ],
    0.014,
  )
  twig.bead(0xebf3ff, 0.19 * s, 0.109, 0.01, 0.047, 0.018, 0.024, 0.39 * s)
  twig.done()
  return shoulder
}

function makeScarf(layer, wool, index) {
  const scarf = joint(layer, 0, -0.357)
  const thread = part(scarf, wool)
  const color = colors[index],
    trim = index === 0 ? 0xffc555 : ivory
  const bands = [
    [0.2, -0.128],
    [0.407, -0.128],
    [0.433, -0.114],
    [0.444, -0.089],
    [0.443, -0.036],
    [0.437, 0.002],
    [0.44, 0.05],
    [0.428, 0.092],
    [0.397, 0.117],
    [0.19, 0.116],
    [0.2, -0.128],
  ]
  const fold = new T.LatheGeometry(
    bands.map((a) => new T.Vector2(...a)),
    60,
  )
  const pos = fold.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    pos.setY(i, pos.getY(i) - 0.04 * x + 0.026 * x * z)
  }
  fold.computeVertexNormals()
  thread.add(fold, color, (c, x, y) => c.multiplyScalar(0.87 + 0.12 * cos(y * PI * 14)), 11, 2)
  for (const [r, y] of [
    [0.441, -0.079],
    [0.435, 0.051],
  ]) {
    thread.add(
      new T.TorusGeometry(r, 0.01, 7, 56)
        .rotateX(PI / 2)
        .rotateZ(-0.04)
        .translate(0, y, 0),
      trim,
      null,
      10,
      1,
    )
  }
  thread.bead(color, 0.239, -0.02, 0.373, 0.123, 0.117, 0.105)
  thread.done()

  const fringe = joint(scarf, 0.235, -0.033, 0.352)
  const tails = part(fringe, wool)
  function end(length, sweep, offset) {
    // Shape the wool against the union of the two lower snowballs.
    function drape(t, u, v) {
      const y = 1.347 - length * t
      const x = 0.235 + sweep * t + u * 0.088
      const chest = 0.477 ** 2 - ((0.477 * (y - 1.05)) / 0.42) ** 2
      const belly = 0.61 ** 2 - ((0.61 * (y - 0.405)) / 0.49) ** 2
      const r2 = 0.5 * (chest + belly + Math.hypot(chest - belly, 0.058))
      const z = sqrt(Math.max(0.006, r2 - x * x)) + 0.068 + offset + v * 0.039
      return [x - 0.235, y - 1.347 + u * 0.017, z - 0.352]
    }
    const tail = new T.CylinderGeometry(1, 1, 1, 22, 30, false)
    const { position } = tail.attributes
    for (let i = 0; i < position.count; i++) {
      const p = drape(0.5 - position.getY(i), position.getX(i), position.getZ(i))
      position.setXYZ(i, ...p)
    }
    tail.computeVertexNormals()
    const stripe = new T.Color(trim)
    tails.add(
      tail,
      color,
      (c, x, y) => {
        const d = (length + y - (0.017 * (x - sweep)) / 0.088) / length
        if ((d > 0.101 && d < 0.192) || (d > 0.226 && d < 0.268)) c.copy(stripe)
      },
      2,
      3,
    )
    for (let i = -3; i <= 3; i++) {
      const [x, y, z] = drape(1, i * 0.275, 0)
      tails.pipe(
        color,
        [
          [x, y, z],
          [x + sweep * 0.056, y - 0.034, z + 0.012],
          [x + sweep * 0.12, y - 0.072 + 0.008 * cos(i * 3), z + 0.027],
        ],
        0.011,
        4,
      )
    }
  }
  end(0.42, 0.168, 0)
  end(0.576, -0.017, 0.037)
  tails.done()
  return { scarf, fringe }
}

function hat(head, wool, index) {
  const pivot = joint(head, 0, index === 2 ? 0.269 : 0.238)
  pivot.rotation.z = index === 2 ? 0.083 : -0.095
  const cap = part(pivot, wool)
  if (index === 2) {
    const navy = 0x222441
    cap.turn(
      navy,
      [
        [0, -0.021],
        [0.488, -0.021],
        [0.521, -0.009],
        [0.525, 0.011],
        [0.515, 0.027],
        [0.378, 0.034],
        [0.357, 0.057],
        [0.383, 0.442],
        [0.375, 0.47],
        [0.341, 0.483],
        [0, 0.483],
      ],
      9,
      3,
    )
    cap.turn(
      0xc61837,
      [
        [0.34, 0.054],
        [0.371, 0.058],
        [0.375, 0.176],
        [0.345, 0.179],
      ],
      9,
      1,
    )
    for (const a of [0.94, 0.35, -0.32])
      cap.bead(0x0c7847, -0.235 - 0.06 * sin(a), 0.124 + 0.064 * cos(a), 0.295, 0.039, 0.084, 0.022, a)
    for (const [x, h] of [
      [-0.227, 0.106],
      [-0.258, 0.137],
      [-0.269, 0.084],
    ])
      cap.bead(0xf83536, x, h, 0.328, 0.032)
  } else {
    const main = index === 0 ? 0xe62239 : 0xbb713d
    const band = index === 0 ? ivory : 0xffd394
    cap.turn(
      main,
      [
        [0, 0.001],
        [0.418, 0.01],
        [0.44, 0.09],
        [0.417, 0.214],
        [0.376, 0.301],
        [0.303, 0.373],
        [0.225, 0.418],
        [0.138, 0.444],
        [0.052, 0.449],
        [0, 0.448],
      ],
      10,
      3,
    )
    cap.turn(
      band,
      [
        [0.264, -0.041],
        [0.418, -0.047],
        [0.45, -0.037],
        [0.466, -0.014],
        [0.468, 0.061],
        [0.457, 0.094],
        [0.426, 0.102],
        [0.361, 0.093],
      ],
      11,
      1,
    )
    for (let i = 0; i < 40; i++) {
      const a = (i * PI) / 20
      cap.bead(band, 0.456 * sin(a), 0.023, 0.456 * cos(a), 0.019, 0.064, 0.019)
    }
    if (index === 0) {
      cap.turn(
        ivory,
        [
          [0.39, 0.173],
          [0.43, 0.176],
          [0.418, 0.208],
          [0.39, 0.211],
        ],
        10,
        1,
      )
      cap.bead(ivory, -0.021, 0.498, 0.003, 0.134, 0.128, 0.134)
      for (let i = 0; i < 32; i++) {
        const y = (i - 15.5) / 16,
          a = i * 2.4,
          r = 0.114 * sqrt(1 - y * y)
        cap.bead(ivory, -0.021 + r * sin(a), 0.497 + y * 0.11, r * cos(a), 0.036)
      }
    } else {
      for (const side of [-1, 1]) {
        cap.bead(main, 0.303 * side, 0.33, 0.006, 0.162, 0.155, 0.127)
        cap.bead(0xffd094, 0.307 * side, 0.331, 0.082, 0.107, 0.106, 0.066)
        cap.bead(0x9c502a, 0.307 * side, 0.326, 0.105, 0.075, 0.069, 0.05)
      }
      // Stitched muzzle and nose of a teddy on the woollen hat.
      cap.bead(band, 0, 0.21, 0.413, 0.089, 0.066, 0.029)
      cap.bead(coal, 0, 0.226, 0.438, 0.039, 0.024, 0.017)
      for (const s of [-1, 1]) cap.bead(coal, 0.114 * s, 0.253, 0.389, 0.022)
    }
  }
  cap.done()
  return pivot
}

function expression(parent, porcelain, index) {
  const smile = joint(parent)
  const features = part(smile, porcelain)
  const eyes = joint(smile, 0, 0.039)
  const pupils = part(eyes, porcelain)
  const surface = (x, y) => 0.47 * sqrt(1 - (x / 0.47) ** 2 - (y / 0.413) ** 2) + 0.006
  for (const s of [-1, 1]) {
    const x = 0.173 * s
    if (index === 2 || (s > 0 && index === 1)) {
      const arc = [-0.065, 0, 0.065].map((d) => {
        const y = 0.022 + 0.036 * cos(d * 23)
        return [x + d, y, surface(x + d, y)]
      })
      features.pipe(coal, arc, 0.016)
    } else {
      pupils.bead(coal, x, 0, 0.431, 0.051, 0.061, 0.039)
      pupils.bead(0xffffff, x - 0.011, 0.019, 0.467, 0.014)
      pupils.bead(0xd0ecff, x + 0.017, -0.021, 0.465, 0.006)
    }
  }
  if (index !== 2) pupils.done()
  if (index === 0) {
    const points = []
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.039,
        y = -0.157 + 0.006 * i * i
      points.push([x, y, surface(x, y)])
    }
    features.pipe(coal, points, 0.012)
  } else if (index === 1) {
    features.pipe(
      coal,
      [
        [-0.084, -0.117, 0.451],
        [0.001, -0.151, 0.445],
        [0.096, -0.135, 0.449],
        [0.143, -0.092, 0.445],
      ],
      0.015,
    )
  } else {
    features.bead(0x4e1922, 0, -0.152, 0.43, 0.111, 0.062, 0.032)
    features.bead(0xf45c65, 0, -0.178, 0.453, 0.063, 0.025, 0.011)
  }
  features.done()
  return { smile, eyes }
}

function carrot(head, porcelain) {
  const nose = joint(head, 0, -0.03, 0.452)
  nose.rotation.set(1.61, 0.235, 0, 'YXZ')
  const carrot = part(nose, porcelain)
  carrot.turn(
    0xff7c14,
    [
      [0, -0.011],
      [0.048, -0.006],
      [0.065, 0.013],
      [0.068, 0.031],
      [0.057, 0.068],
      [0.053, 0.071],
      [0.056, 0.079],
      [0.043, 0.129],
      [0.04, 0.135],
      [0.041, 0.142],
      [0.019, 0.216],
      [0.011, 0.226],
      [0, 0.23],
    ],
    1,
    1,
    (c, x, y) => c.multiplyScalar(0.91 + 0.087 * cos(y * 98)),
  )
  carrot.done()
  return nose
}

const built = [1, 1, 1]
export function makeLittleSnow() {
  const object = new T.Group()
  const snow = fabric(false),
    wool = fabric(true)
  const porcelain = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 })
  const layers = centers.map((y, i) => {
    const layer = joint(object, 0, y)
    ball(layer, snow, i)
    const buttons = part(layer, porcelain)
    if (i === 0) buttons.bead(coal, 0, 0.275, 0.503, 0.046, 0.048, 0.037)
    if (i === 1) {
      buttons.bead(coal, 0, 0.1, 0.462, 0.046, 0.047, 0.037)
      buttons.bead(coal, 0, -0.105, 0.46, 0.046, 0.047, 0.037)
    }
    if (i < 2) buttons.done()
    return layer
  })
  const [, chest, head] = layers
  const left = arm(chest, snow, -1),
    right = arm(chest, snow, 1)
  const nose = carrot(head, porcelain)
  const hats = [0, 1, 2].map((i) => hat(head, wool, i))
  const faces = [0, 1, 2].map((i) => expression(head, porcelain, i))
  // The collar follows the falling head, but stays still while she nods.
  const neck = joint(object)
  const scarves = [0, 1, 2].map((i) => makeScarf(neck, wool, i))
  function update(t, style = {}, heights = built, wave = 0) {
    layers.forEach((layer, i) => {
      const p = T.MathUtils.clamp(heights[i] ?? 0, 0, 1)
      layer.visible = p > 0
      const q = Math.max(0, (p - 0.7) / 0.3)
      const compression = p < 0.7 ? 0 : cos(2 * PI * q) * (1 - q)
      const size = 0.18 + 0.82 * Math.min(1, p / 0.47)
      const width = size * (1 + 0.07 * compression)
      layer.scale.set(width, size * (1 - 0.14 * compression), width)
      layer.position.y = centers[i] + (p < 0.7 ? 0.91 * (1 - (p / 0.7) ** 2) : 0.075 * sin(PI * q))
    })
    neck.visible = head.visible
    neck.position.copy(head.position)
    neck.scale.copy(head.scale)
    head.rotation.z = 0.032 * sin(t * 1.63) + wave * 0.115 * cos(t * 3.21)
    head.rotation.x = 0.012 + 0.037 * sin(1.31 * t) + wave * 0.067 * sin(t * 4.6)
    head.rotation.y = 0.079 * sin(0.97 * t)
    right.rotation.z = 0.065 * sin(2.06 * t) + wave * (0.225 + 0.42 * sin(9.2 * t))
    left.rotation.z = 0.11 + 0.055 * sin(1.61 * t) + 0.12 * wave
    const blink = 1 - 0.96 * Math.max(0, 1 - Math.abs((t % 3.9) - 2.36) * 10)
    nose.visible = (style.face ?? 0) >= 0
    for (let i = 0; i < 3; i++) {
      hats[i].visible = i === (style.hat ?? 0)
      faces[i].smile.visible = i === (style.face ?? 0)
      faces[i].eyes.scale.y = blink
      scarves[i].scarf.visible = i === (style.scarf ?? 0)
      scarves[i].fringe.rotation.z = 0.021 * sin(t * 2.45) + wave * 0.047 * sin(t * 4.3)
    }
  }
  update(0)
  return { object, update }
}
