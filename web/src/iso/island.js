import * as T from 'three'

const { sin, cos, PI, ceil, floor, hypot } = Math
const snow = 0xe9f5ff,
  ice = 0xabc9e8,
  gilt = 0xf5b741,
  brass = 0xa05726,
  navy = 0x173454,
  oak = 0xa34b2c,
  wood = 0x672d23
const red = 0xce2536,
  cherry = 0x841331,
  spruce = 0x087063,
  pine = 0x104549,
  steel = 0x24344b,
  gold = 0xffdb79

// A single bevel around a box, with flat centres and smoothly rounded
// corners. Each corner uses three vertices, one for each face normal.
function bevelBlock(w, h, d, r) {
  const vertex = [],
    normal = [],
    idx = []
  const half = [w / 2, h / 2, d / 2]
  r = Math.min(r, ...half)
  for (let k = 0; k < 8; k++) {
    for (let a = 0; a < 3; a++) {
      for (let j = 0; j < 3; j++) {
        const side = k & (1 << j) ? 1 : -1
        vertex.push(side * (half[j] - (j === a ? 0 : r)))
        normal.push(j === a ? side : 0)
      }
    }
  }
  function triangle(a, b, c) {
    const v = new T.Vector3().fromArray(vertex, a * 3)
    const cross = new T.Vector3()
      .fromArray(vertex, b * 3)
      .sub(v)
      .cross(new T.Vector3().fromArray(vertex, c * 3).sub(v))
    if (cross.dot(v) > 0) idx.push(a, b, c)
    else idx.push(c, b, a)
  }
  function quad(a, b, c, d) {
    triangle(a, b, c)
    triangle(a, c, d)
  }
  for (let k = 0; k < 8; k++) {
    triangle(3 * k, 3 * k + 1, 3 * k + 2)
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3,
        c = (a + 2) % 3
      const va = 1 << a,
        vb = 1 << b,
        vc = 1 << c
      if (!(k & va)) quad(3 * k + b, 3 * k + c, 3 * (k + va) + c, 3 * (k + va) + b)
      if (k === 0 || k === va) quad(3 * k + a, 3 * (k + vb) + a, 3 * (k + vb + vc) + a, 3 * (k + vc) + a)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertex, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  g.setIndex(idx)
  return g
}

// Batch the static geometry once. Shapes share one matte vertex-colour material,
// including the small inlaid details on the edges of the plinth.
class Parts {
  constructor() {
    this.pos = []
    this.norm = []
    this.tint = []
    this.idx = []
    this.shapes = new Map()
    this.colors = new Map()
    this.v = new T.Vector3()
    this.m = new T.Matrix4()
    this.n = new T.Matrix3()
    this.q = new T.Quaternion()
    this.e = new T.Euler()
    this.s = new T.Vector3()
  }
  shape(key, make) {
    if (!this.shapes.has(key)) this.shapes.set(key, make())
    return this.shapes.get(key)
  }
  add(g, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const { pos, norm, tint, idx, v, m, n } = this
    if (!this.colors.has(color)) this.colors.set(color, new T.Color(color))
    const c = this.colors.get(color)
    const start = pos.length / 3
    m.compose(v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ')), this.s.set(w, h, d))
    n.getNormalMatrix(m)
    const p = g.attributes.position,
      b = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m)
      pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(b, i).applyNormalMatrix(n)
      norm.push(v.x, v.y, v.z)
      tint.push(c.r, c.g, c.b)
    }
    if (g.index) {
      for (const k of g.index.array) idx.push(start + k)
    } else for (let j = 0; j < p.count; j++) idx.push(start + j)
  }
  box(c, x, y, z, w, h, d, round = 0, ry = 0, rx = 0) {
    if (!round)
      this.add(
        this.shape('box', () => new T.BoxGeometry()),
        c,
        x,
        y,
        z,
        w,
        h,
        d,
        rx,
        ry,
      )
    else
      this.add(
        this.shape([w, h, d, round].join('/'), () => bevelBlock(w, h, d, round)),
        c,
        x,
        y,
        z,
        1,
        1,
        1,
        rx,
        ry,
      )
  }
  ball(c, x, y, z, w, h, d, ry = 0, rz = 0) {
    this.add(
      this.shape('ball', () => new T.SphereGeometry(0.5, 8, 5)),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      0,
      ry,
      rz,
    )
  }
  cylinder(c, x, y, z, r, h, axis = 'y', top = 1) {
    this.add(
      this.shape('rod' + top, () => new T.CylinderGeometry(top, 1, 1, 12)),
      c,
      x,
      y,
      z,
      r,
      h,
      r,
      axis === 'z' ? PI / 2 : 0,
      0,
      axis === 'x' ? -PI / 2 : 0,
    )
  }
  beam(c, x, y, z, X, Y, Z, w, h) {
    const dx = X - x,
      dy = Y - y,
      dz = Z - z
    this.box(
      c,
      (x + X) / 2,
      (y + Y) / 2,
      (z + Z) / 2,
      w,
      h,
      hypot(dx, dy, dz),
      0,
      Math.atan2(dx, dz),
      -Math.atan2(dy, hypot(dx, dz)),
    )
  }
  mesh(parent, lit = false) {
    const g = new T.BufferGeometry()
    for (const [k, a] of [
      ['position', this.pos],
      ['normal', this.norm],
      ['color', this.tint],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(a, 3))
    g.setIndex(this.idx)
    const m = new T.Mesh(
      g,
      lit
        ? new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
        : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
    )
    m.castShadow = m.receiveShadow = !lit
    parent.add(m)
    return m
  }
}

function deck(p, color, extent, corner, y, h, bevel, upper = false) {
  const a = extent - bevel,
    r = corner - bevel,
    s = new T.Shape()
  s.moveTo(-a + r, -a)
  if (upper) {
    const b = -5 - bevel
    s.lineTo(b - r, -a)
    s.quadraticCurveTo(b, -a, b, -a + r)
    s.lineTo(b, -b)
    s.lineTo(a - r, -b)
    s.quadraticCurveTo(a, -b, a, -b + r)
  } else {
    s.lineTo(a - r, -a)
    s.absarc(a - r, -a + r, r, -PI / 2, 0, false)
  }
  s.lineTo(a, a - r)
  s.absarc(a - r, a - r, r, 0, PI / 2, false)
  s.lineTo(-a + r, a)
  s.absarc(-a + r, a - r, r, PI / 2, PI, false)
  s.lineTo(-a, -a + r)
  s.absarc(-a + r, -a + r, r, PI, 1.5 * PI, false)
  s.closePath()
  const g = new T.ExtrudeGeometry(s, {
    depth: h - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  })
  p.add(g, color, 0, y - h + bevel, 0, 1, 1, 1, -PI / 2)
}

function plinth(p, rnd) {
  // Stack rounded mouldings from bottom to top. The overhanging snow lip
  // follows the same centres of curvature as the two rails.
  deck(p, 0x11193c, 14.45, 4.4, -1.83, 0.29, 0.09)
  deck(p, brass, 14.71, 4.66, -1.7, 0.18, 0.06)
  deck(p, gilt, 14.83, 4.78, -1.58, 0.15, 0.045)
  deck(p, 0x123265, 14.71, 4.66, -0.63, 1, 0.09)
  for (const y of [-1.45, -0.9]) deck(p, 0xc48938, 14.735, 4.685, y, 0.053, 0.018)
  deck(p, oak, 14.88, 4.83, -0.51, 0.27, 0.09)
  deck(p, 0xffc760, 14.9, 4.85, -0.55, 0.092, 0.03)
  deck(p, snow, 15, 4.95, 0, 0.58, 0.19)
  for (let i = 0; i < 79; i++) {
    const { x, z, yaw } = track(((i + 0.4 * rnd()) * loop) / 79, 1.11)
    p.ball(snow, x, -0.41, z, 0.48, 0.26 + 0.26 * rnd(), 0.8 + rnd() * 1.32, yaw)
  }
  deck(p, 0x7f5052, 12, 0.57, 1.21, 1.37, 0.055, true)
  deck(p, 0xc38558, 12.06, 0.63, 0.22, 0.24, 0.048, true)
  deck(p, snow, 12.08, 0.68, 1.5, 0.43, 0.12, true)
  for (const left of [true, false]) {
    // Courses of staggered stone under the snow cap.
    const place = (c, x, y, z, w, h, d, b = 0) =>
      left ? p.box(c, x, y, z, w, h, d, b) : p.box(c, z, y, x, d, h, w, b)
    for (let j = 0; j < 3; j++) {
      for (let z = -4.61 + (j % 2) * 0.5; z < 11.55; z += 1.02) {
        if (z >= 2.45 && z < 4.75) continue
        place(
          [0xb77862, 0xc48666, 0xb16c55, 0xcc8c6c][floor(4 * rnd())],
          -4.99,
          0.36 + 0.306 * j,
          z,
          0.1,
          0.299,
          1.008,
          0.024,
        )
      }
    }
    // The rear face of the terrace is visible from the train and follow camera.
    place(wood, -12, 1.019, 0, 0.126, 0.131, 22.908)
    place(brass, -12.034, 0.933, 0, 0.076, 0.056, 22.916)
    for (let j = -8; j <= 8; j++) {
      const z = j * 1.398
      place(0xa1604f, -12, 0.616, z, 0.102, 0.531, 1.329)
      place(0x82473b, -12.048, 0.616, z, 0.048, 0.424, 1.225)
      place(0xb17055, -12.04, 0.586, z + 0.694, 0.094, 0.711, 0.119)
    }
    place(wood, -4.98, 1.066, 3.27, 0.17, 0.105, 16.53, 0.03)
    for (let z = -4.75; z < 11.55; z += 0.44 + 0.74 * rnd()) {
      if (z > 1.68 && z < 5.46) continue
      const a = 0.55 + 0.7 * rnd(),
        b = 0.43 + 0.58 * rnd(),
        h = 0.23 + 0.51 * rnd()
      p.ball(snow, left ? -4.95 : z, 0, left ? z : -4.95, left ? a : b, h, left ? b : a)
    }
  }
}

function fences(p) {
  function rail(x, z, X, Z, n, base = 1.5, fall = 0, h = 0.83) {
    const pos = (t, y) => [x + (X - x) * t, base - fall * t + y, z + (Z - z) * t]
    for (const [c, y, w, d] of [
      [wood, h * 0.4, 0.108, 0.093],
      [oak, h * 0.88, 0.15, 0.112],
      [snow, h * 0.98, 0.16, 0.074],
    ]) {
      p.beam(c, ...pos(0, y), ...pos(1, y), w, d)
    }
    for (let j = 0; j <= n; j++) {
      const t = j / n
      const end = !j || j === n
      const r = end ? 0.228 : 0.18
      p.box(wood, ...pos(t, h * 0.48), r, h * 1.18, r)
      p.box(oak, ...pos(t, h * 1.06), r + 0.085, 0.095, r + 0.085)
      if (end) p.box(gilt, ...pos(t, h * 0.744), r + 0.015, 0.052, r + 0.015)
      p.ball(snow, ...pos(t, h * 1.125), r + 0.095, 0.153, r + 0.095)
    }
  }
  for (const left of [true, false]) {
    const line = (a, b, c, d, n, ...rest) =>
      left ? rail(a, b, c, d, n, ...rest) : rail(b, a, d, c, n, ...rest)
    line(-5.13, -4.98, -5.13, 1.78, 5)
    line(-5.13, 5.42, -5.13, 11.46, 5)
    line(-5.13, 11.62, -11.54, 11.62, 5)
    line(-11.75, -11.42, -11.75, 11.44, 16, 1.5, 0, 0.65)
    for (const z of [1.85, 5.35]) {
      line(-4.87, z, -2.19, z, 3, 1.47, 1.435, 0.76)
    }
    for (let i = 0; i < 8; i++) {
      const x = -5 + (i + 0.5) * 0.35
      const y = (8 - i) * 0.1875
      const step = (color, height, w, h, d, r) =>
        left ? p.box(color, x, height, 3.6, w, h, d, r) : p.box(color, 3.6, height, x, d, h, w, r)
      step(0x935139, y / 2 - 0.025, 0.35, y - 0.05, 3.65, 0)
      step(i % 2 ? 0xcd8651 : 0xc67a4a, y - 0.053, 0.398, 0.102, 3.78, 0.018)
      const inset = (c, a, b, w, d) =>
        left ? p.box(c, a, y - 0.004, b, w, 0.012, d) : p.box(c, b, y - 0.004, a, d, 0.012, w)
      inset(0xebaa63, x + 0.127, 3.6, 0.031, 3.519)
      for (const z of [2.116, 5.084]) inset(wood, x - 0.026, z, 0.063, 0.063)
      for (const z of [1.89, 5.31]) p.ball(snow, left ? x : z, y, left ? z : x, 0.423, 0.106, 0.423)
    }
  }
}

function paving(p, rnd) {
  const stone = () => [0xa9bbce, 0xbac6d7, 0xb9c5da, 0xbdc6d4, 0xcad2e2, 0xb7bfcb][floor(6 * rnd())]
  const trim = () => [0xd7bdac, 0xdfc7ab, 0xe6cdb0][floor(3 * rnd())]
  p.add(new T.CylinderGeometry(4, 4, 0.009, 56), ice, 0, 0.001, 0)
  // The radial joints of the square are cut as wedge stones so that they
  // stay clean near the trunk, even in a close-up orthographic view.
  let r = 1.4
  for (const width of [0.48, 0.5, 0.46, 0.46, 0.43, 0.27]) {
    const outer = r + width
    const n = ceil((PI * (r + outer)) / 0.67)
    const step = (2 * PI) / n
    const pts = []
    for (const [radius, span] of [
      [r + 0.009, -1],
      [outer - 0.009, -1],
      [outer - 0.009, 1],
      [r + 0.009, 1],
    ]) {
      const a = span * (step / 2 - 0.01 / radius)
      pts.push(new T.Vector2(radius * cos(a), radius * sin(a)))
    }
    const g = new T.ExtrudeGeometry(new T.Shape(pts), { depth: 0.019, bevelEnabled: false })
    for (let i = 0; i < n; i++)
      p.add(g, width < 0.3 ? trim() : stone(), 0, 0.004, 0, 1, 1, 1, -PI / 2, i * step + 0.33)
    r = outer
  }
  for (const left of [false, true]) {
    function tile(a, b, y, size, color) {
      if (left) p.box(color, a, y, b, size, 0.035, size)
      else p.box(color, b, y, a, size, 0.035, size)
    }
    for (let i = 0; i < 21; i++) {
      for (let j = 0; j < 4; j++) {
        const x = -2.195 + 0.61 * i,
          z = 2.685 + j * 0.61
        if (hypot(x, z) < 4.2 || (left && x >= 2.38 && x < 4.82)) continue
        if (i > 16 && rnd() < (i - 16) * 0.22) continue
        if ((j === 0 || j === 3) && rnd() < 0.23) continue
        tile(x, z, 0.001, 0.589, rnd() > 0.24 ? stone() : 0xdce8f4)
      }
    }
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 2; j++) {
        const z = -6.21 + i * 0.61,
          x = -5.59 - j * 0.61
        if ((!left && z < -5.15) || (i > 22 && rnd() > 0.4)) continue
        tile(x, z, 1.5, 0.593, rnd() > 0.29 ? stone() : 0xddeaf9)
      }
  }
}

// Arc-length parametrisation of a rounded square. Keep each carriage on
// the track through curves, independently of frame rate.
const radius = 3.6,
  centre = 10.05,
  straight = 2 * centre,
  quarter = straight + (radius * PI) / 2,
  loop = 4 * quarter
function track(distance, shift = 0) {
  const s = ((distance % loop) + loop) % loop
  const side = floor(s / quarter),
    local = s - side * quarter,
    a = Math.max(0, (local - straight) / radius)
  const x = centre + (radius + shift) * cos(a),
    z = local < straight ? local - centre : centre + (radius + shift) * sin(a)
  const angle = (side * PI) / 2
  return { x: x * cos(angle) - z * sin(angle), z: x * sin(angle) + z * cos(angle), yaw: -angle - a }
}

function tracks(p) {
  const ties = 184
  for (let i = 0; i < ties; i++) {
    const { x, z, yaw } = track((i * loop) / ties)
    p.box(i % 3 ? 0x814531 : 0xa6613c, x, 0.042, z, 1.38, 0.104, 0.26, 0, yaw)
  }
  for (const width of [0.385, -0.385]) {
    for (let i = 0; i < 4; i++) {
      const start = i * quarter
      let prev = track(start, width)
      for (let j = 0; j <= 16; j++) {
        const next = track(start + straight + ((quarter - straight) * j) / 16, width)
        for (const [color, y, w, h] of [
          [0x32435b, 0.134, 0.088, 0.1],
          [0x687791, 0.192, 0.115, 0.035],
        ]) {
          p.beam(color, prev.x, y, prev.z, next.x, y, next.z, w, h)
        }
        prev = next
      }
    }
  }
}

const offsets = [0, 2.8, 5.39, 7.98]
const velocity = 2.82,
  initial = straight + 5.3
const engineStart = 0.88

function locomotive(p, glow) {
  p.cylinder(spruce, 0, 1.1, 0.31, 0.441, 1.63, 'z')
  for (const z of [-0.31, 0.42, 1.08]) {
    p.cylinder(gilt, 0, 1.1, z, 0.454, 0.068, 'z')
  }
  p.cylinder(steel, 0, 1.1, 1.158, 0.424, 0.124, 'z')
  p.cylinder(brass, 0, 1.1, 1.235, 0.341, 0.055, 'z')
  p.cylinder(red, 0, 1.1, 1.28, 0.254, 0.049, 'z')
  p.cylinder(gilt, 0, 1.11, 1.333, 0.139, 0.105, 'z')
  glow.cylinder(0xffeba5, 0, 1.11, 1.399, 0.096, 0.029, 'z')
  p.cylinder(steel, 0, 1.62, engineStart, 0.151, 0.3)
  p.cylinder(navy, 0, 1.856, engineStart, 0.163, 0.261, 'y', 1.52)
  p.cylinder(gilt, 0, 1.98, engineStart, 0.255, 0.089)
  p.cylinder(steel, 0, 2.025, engineStart, 0.178, 0.017)
  p.cylinder(gilt, 0, 1.56, 0.043, 0.135, 0.238)
  p.ball(gilt, 0, 1.68, 0.043, 0.268, 0.196, 0.268)
  // High, bright cab with a rolled enamel roof.
  p.box(cherry, 0, 1, -0.84, 1.16, 0.698, 0.91, 0.064)
  p.box(red, 0, 1.47, -0.84, 1.18, 0.65, 0.93, 0.052)
  p.box(gilt, 0, 1.208, -0.84, 1.194, 0.074, 0.96)
  for (const s of [-1, 1]) {
    p.box(wood, s * 0.585, 1.51, -0.84, 0.04, 0.456, 0.58)
    glow.box(0xffd17a, s * 0.611, 1.51, -0.84, 0.022, 0.373, 0.501)
    p.box(gilt, s * 0.626, 1.51, -0.84, 0.03, 0.401, 0.03)
    for (const z of [-1.305, -0.365]) {
      glow.box(0xffdd85, s * 0.335, 1.51, z, 0.309, 0.34, 0.031)
    }
    p.box(gilt, s * 0.5, 0.735, 1.307, 0.17, 0.17, 0.145, 0.04)
    p.box(red, s * 0.455, 0.903, 0.37, 0.138, 0.118, 1.42, 0.016)
    p.cylinder(brass, s * 0.473, 0.903, 0.37, 0.046, 1.45, 'z')
  }
  p.box(gilt, 0, 1.841, -0.84, 1.363, 0.09, 1.144, 0.043)
  p.box(red, 0, 1.928, -0.84, 1.41, 0.172, 1.19, 0.084)
  p.box(red, 0, 2.014, -0.84, 1.074, 0.069, 1.12, 0.031)
  p.box(cherry, 0, 0.64, 1.229, 1.261, 0.152, 0.16, 0.03)
  p.box(red, 0, 0.293, 1.407, 1.255, 0.08, 0.088, 0.02)
  for (let i = -3; i <= 3; i++) p.beam(red, 0.161 * i, 0.328, 1.394, 0.161 * i, 0.664, 1.247, 0.074, 0.075)
}

function parcels(p, glow, index) {
  const body = index === 1 ? red : spruce
  for (const s of [-1, 1]) {
    p.box(body, s * 0.53, 0.944, 0, 0.113, 0.483, 2.013, 0.035)
    p.box(gilt, s * 0.53, 1.187, 0, 0.147, 0.084, 2.012, 0.026)
    p.box(body, 0, 0.938, s * 0.94, 1.07, 0.461, 0.12, 0.033)
    for (const z of [-0.883, 0.884]) p.box(brass, s * 0.583, 0.94, z, 0.083, 0.57, 0.094, 0.021)
    if (index === 3) glow.ball(0xff482c, s * 0.389, 0.89, -1, 0.145, 0.15, 0.112)
  }
  function present(x, z, w, h, d, c, trim) {
    const base = 1.106
    p.box(c, x, base + h * 0.46, z, w, h * 0.92, d, 0.036)
    p.box(c, x, base + h * 0.901, z, w + 0.036, h * 0.195, d + 0.039, 0.021)
    p.box(trim, x, base + h * 0.5, z, w * 0.18, h + 0.044, d + 0.051)
    p.box(trim, x, base + h * 0.5, z, w + 0.05, h + 0.043, d * 0.18)
    for (const s of [-1, 1])
      p.ball(trim, x + s * 0.082, base + h + 0.049, z, 0.219, 0.105, 0.114, 0, s * 0.54)
  }
  if (index === 1) {
    present(-0.142, 0.455, 0.699, 0.585, 0.727, 0x0a978a, gold)
    present(0.019, -0.378, 0.86, 0.364, 0.664, 0x2a73c6, snow)
    present(0.262, 0.02, 0.44, 0.64, 0.39, gilt, red)
  } else {
    present(0.02, 0.373, 0.81, 0.53, 0.75, red, gilt)
    present(0.2, -0.415, 0.521, 0.36, 0.71, 0xcf5a8d, snow)
    present(-0.27, -0.46, 0.426, 0.559, 0.625, 0x7847ac, gold)
  }
}

function coach(p, glow) {
  p.box(red, 0, 1.186, 0, 1.1, 0.967, 1.985, 0.06)
  p.box(cherry, 0, 0.936, 0, 1.126, 0.4, 1.995, 0.033)
  p.box(gilt, 0, 1.111, 0, 1.155, 0.09, 2.035, 0.027)
  for (const s of [-1, 1]) {
    for (const z of [-0.651, 0, 0.651]) {
      p.box(wood, s * 0.55, 1.429, z, 0.047, 0.439, 0.455, 0.015)
      glow.box(0xffdc89, s * 0.584, 1.429, z, 0.04, 0.383, 0.366, 0.017)
    }
    glow.box(0xffcf70, 0, 1.424, s * 0.999, 0.753, 0.343, 0.032, 0.015)
  }
  p.box(gilt, 0, 1.689, 0, 1.255, 0.079, 2.14, 0.027)
  p.box(spruce, 0, 1.791, 0, 1.291, 0.183, 2.18, 0.07)
  p.box(spruce, 0, 1.876, 0, 0.947, 0.099, 2.14, 0.042)
  for (const z of [-0.62, 0.62]) p.box(gilt, 0, 1.944, z, 0.305, 0.072, 0.217, 0.031)
}

function carriage(scene, index) {
  const group = new T.Group(),
    p = new Parts(),
    glow = new Parts()
  const engine = index === 0
  group.userData.action = 'train'
  const length = engine ? 2.55 : 2.165
  p.box(steel, 0, 0.602, 0, 1.13, 0.146, length, 0.047)
  p.box(brass, 0, 0.711, 0, 1.21, 0.113, length + 0.015, 0.039)
  if (index !== 3) p.box(steel, 0, 0.529, -length / 2 - 0.142, 0.21, 0.12, 0.523, 0.02)
  // Drive wheels, axle caps and the exposed reciprocating connecting rods.
  for (const s of [-1, 1]) {
    for (const z of engine ? [-0.81, -0.025, 0.755] : [-0.661, 0.661]) {
      p.cylinder(steel, s * 0.415, 0.486, z, 0.279, 0.148, 'x')
      p.cylinder(red, s * 0.514, 0.486, z, 0.21, 0.108, 'x')
      p.cylinder(gilt, s * 0.572, 0.486, z, 0.081, 0.046, 'x')
    }
  }
  const rods = new Parts()
  for (const s of [-1, 1]) {
    const a = engine ? -0.81 : -0.661,
      b = engine ? 0.755 : 0.661
    rods.box(gilt, s * 0.602, 0.486, (a + b) / 2, 0.043, 0.057, b - a)
    for (const z of [a, b]) rods.cylinder(brass, s * 0.612, 0.486, z, 0.054, 0.061, 'x')
  }
  const links = rods.mesh(group)
  if (engine) locomotive(p, glow)
  else if (index === 2) coach(p, glow)
  else parcels(p, glow, index)
  p.mesh(group)
  if (glow.pos.length) glow.mesh(group, true)
  scene.add(group)
  return { group, links }
}

function railway(scene) {
  const cars = offsets.map((_, i) => carriage(scene, i))
  const count = 11
  const puffs = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshLambertMaterial({ color: 0xe0e8ff, transparent: true, opacity: 0.71, depthWrite: false }),
    count,
  )
  puffs.frustumCulled = false
  puffs.raycast = () => {}
  scene.add(puffs)
  const temp = new T.Object3D()
  function update(t) {
    const distance = initial + t * velocity
    for (let i = 0; i < cars.length; i++) {
      // The axle centres follow the rail, so the carriage describes a
      // chord, not a tangent, as it rounds a corner.
      const span = i === 0 ? 0.785 : 0.661,
        at = distance - offsets[i]
      const front = track(at + span),
        rear = track(at - span)
      const { group, links } = cars[i]
      group.position.set((front.x + rear.x) * 0.5, 0, (front.z + rear.z) * 0.5)
      group.rotation.y = Math.atan2(front.x - rear.x, front.z - rear.z)
      links.position.set(0, 0.12 * cos(distance / 0.279), 0.12 * sin(distance / 0.279))
    }
    // Puffs rise from the stack at the train's *past* positions on the curve.
    for (let i = 0; i < count; i++) {
      const age = ((((t * 6.5 + i) % count) + count) % count) / count
      const { x, z } = track(distance - age * velocity * 1.33 + engineStart)
      const size = (0.09 + 0.281 * sin(PI * age)) * (1 - age * 0.54)
      temp.position.set(x + 0.16 * sin(i * 3) * age, 2.084 + 1.975 * age, z + 0.16 * cos(i * 4) * age)
      temp.scale.setScalar(size)
      temp.updateMatrix()
      puffs.setMatrixAt(i, temp.matrix)
    }
    puffs.instanceMatrix.needsUpdate = true
  }
  update.cars = cars.map((c) => c.group)
  update.train = update.cars[0]
  update(0)
  return update
}

// A tiny hot-bread stand at the foot of the eastern terrace. Its loaf
// emblem is sculpted on the canopy and counter so it reads from either street.
function bakery(scene) {
  const stall = new T.Group()
  stall.position.set(8.64, 0, 1.03)
  stall.userData.action = 'stall'
  scene.add(stall)
  const p = new Parts(),
    glow = new Parts()
  const cream = 0xffebbb,
    berry = 0xe92539,
    crust = 0xd87a2b,
    dough = 0xffc96a
  p.box(wood, 0, 0.4, 0, 2.58, 0.772, 1.73, 0.065)
  for (let i = 0; i < 9; i++)
    p.box(i % 2 ? 0xbd6537 : 0xad4f27, (i - 4) * 0.277, 0.409, 0.882, 0.269, 0.644, 0.07, 0.012)
  p.box(brass, 0, 0.126, 0, 2.646, 0.133, 1.844, 0.022)
  p.box(gilt, 0, 0.731, 0, 2.716, 0.085, 1.902, 0.022)
  p.box(0xe09e5c, 0, 0.823, 0, 2.772, 0.131, 1.953, 0.055)
  p.box(wood, 0, 1.62, -0.836, 2.55, 1.55, 0.148, 0.039)
  for (const sign of [-1, 1]) {
    const z = -0.836 + sign * 0.159
    glow.box(0xffb953, 0, 1.69, -0.836 + 0.098 * sign, 2.25, 1.019, 0.067, 0.024)
    p.box(brass, 0, 1.74, z, 2.37, 0.091, 0.09)
    for (let i = -1; i < 2; i++) p.box(brass, 0.563 * i, 1.7, z, 0.094, 1.13, 0.095)
  }
  p.box(oak, 0, 1.098, -0.982, 2.448, 0.121, 0.17)
  p.box(snow, 0, 1.186, -0.998, 2.467, 0.095, 0.205, 0.039)
  for (let j = -3; j <= 3; j++) p.box(oak, j * 0.349, 0.423, -0.877, 0.314, 0.478, 0.052)
  for (const s of [-1, 1]) {
    for (const z of [0.74, -0.771]) {
      p.box(oak, s * 1.209, 1.557, z, 0.137, 1.75, 0.159, 0.022)
      p.box(gilt, s * 1.209, 1.134, z, 0.174, 0.096, 0.179, 0.017)
    }
    p.box(oak, s * 1.21, 1.036, 0, 0.14, 0.257, 1.65)
    p.beam(oak, s * 1.21, 1.015, -0.766, s * 1.21, 2.374, 0.768, 0.11, 0.086)
    p.box(wood, s * 1.21, 2.28, 0, 0.191, 0.178, 1.995)
    p.cylinder(brass, s * 1.009, 2.04, 0.95, 0.052, 0.41)
    p.cylinder(gilt, s * 1.009, 1.916, 0.95, 0.156, 0.08, 'y', 0.57)
    glow.ball(0xffeb94, s * 1.009, 1.771, 0.95, 0.258, 0.267, 0.258)
  }
  for (let i = 0; i < 11; i++) {
    const c = i % 2 ? cream : berry,
      x = (i - 5) * 0.286
    for (const s of [-1, 1]) p.box(c, x, 2.606, s * 0.596 - 0.054, 0.287, 0.117, 1.333, 0.022, 0, s * 0.434)
    p.box(c, x, 2.267, 1.152, 0.284, 0.241, 0.081, 0.04)
    p.ball(c, x, 2.155, 1.15, 0.284, 0.203, 0.086)
    if (i % 2) glow.ball(0xffea91, x, 2.12, 1.207, 0.079, 0.079, 0.082)
    p.ball(snow, x, 2.915, -0.098, 0.51, 0.18 + 0.126 * cos(i * 6.95), 0.39 + 0.12 * sin(i * 2.15))
  }
  // Fresh loaves, braided rolls and a tray of iced gingerbread.
  for (let row = -1; row <= 1; row++) {
    const x = row * 0.678
    p.box(0x773c24, x, 0.922, 0.424, 0.659, 0.117, 0.873, 0.045)
    p.box(0xc78043, x, 0.977, 0.424, 0.632, 0.041, 0.832, 0.025)
    for (let j = 0; j < 3; j++) {
      const z = 0.159 + j * 0.247
      if (row === 0) {
        p.ball(j === 1 ? crust : 0xeb9438, x, 1.066, z, 0.561, 0.204, 0.243, 0.05)
        for (let k = -1; k <= 1; k++) p.ball(dough, k * 0.114, 1.151, z, 0.042, 0.048, 0.156, 0.41)
      } else
        for (const s of [-1, 1]) {
          const l = x + s * 0.138
          p.ball(row > 0 ? 0xb05a24 : 0xe39336, l, 1.036, z, 0.25, 0.132, 0.244)
          p.ball(row > 0 ? cream : dough, l, 1.087, z, 0.196, 0.051, 0.192)
          p.ball(row > 0 ? berry : 0xe28c35, l, 1.12, z, 0.096, 0.052, 0.088)
        }
    }
  }
  function emblem(a, b) {
    p.box(brass, 0, a, b, 1.028, 0.54, 0.112, 0.05)
    p.box(gilt, 0, a, b + 0.046, 1.002, 0.511, 0.097, 0.042)
    p.box(pine, 0, a, b + 0.091, 0.944, 0.449, 0.072, 0.034)
    p.ball(0xffbb4b, 0, a, b + 0.141, 0.707, 0.294, 0.081)
    for (const x of [-0.204, 0, 0.204]) p.ball(cream, x, a, b + 0.18, 0.052, 0.175, 0.038, 0, -0.48)
  }
  emblem(2.474, 1.139)
  emblem(0.441, 0.917)
  p.mesh(stall)
  glow.mesh(stall, true)
}

function readingCorner(p, glow) {
  // Bench looking towards the blue arch.
  const x = -8.337,
    z = 10.195
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) p.box(navy, x + s * 0.951, 1.793, z + side * 0.29, 0.111, 0.585, 0.119, 0.017)
    p.box(navy, x + s * 0.951, 2.26, z - 0.344, 0.099, 1.164, 0.111)
    p.box(oak, x + s * 1.015, 2.339, z, 0.118, 0.082, 0.761, 0.023)
    p.box(navy, x + s * 1.015, 2.156, z + 0.28, 0.075, 0.361, 0.072)
  }
  for (let i = -1; i <= 1; i++) {
    p.box(0xb95e33, x, 2.049, z + i * 0.233, 2.255, 0.107, 0.22, 0.024)
    p.box(0xa64a2a, x, 2.543 + 0.193 * i, z - 0.365, 2.255, 0.184, 0.097, 0.022)
  }
  p.box(snow, x, 2.858, z - 0.363, 2.281, 0.092, 0.181, 0.043)
  p.ball(snow, x - 0.692, 2.103, z, 0.716, 0.139, 0.57)
  const a = -6.659,
    b = 10.222
  p.cylinder(navy, a, 1.656, b, 0.24, 0.295, 'y', 0.786)
  p.cylinder(brass, a, 1.815, b, 0.181, 0.091)
  p.cylinder(navy, a, 2.846, b, 0.102, 2.091, 'y', 0.836)
  p.cylinder(gilt, a, 3.706, b, 0.135, 0.108)
  p.cylinder(navy, a, 3.929, b, 0.153, 0.225, 'y', 2.02)
  glow.cylinder(0xffe494, a, 4.297, b, 0.243, 0.581, 'y', 1.27)
  for (let i = 0; i < 4; i++) {
    const c = cos((i * PI) / 2),
      s = sin((i * PI) / 2)
    p.beam(brass, a + 0.26 * c, 3.98, b + 0.26 * s, a + 0.323 * c, 4.6, b + 0.323 * s, 0.041, 0.042)
  }
  p.cylinder(navy, a, 4.609, b, 0.407, 0.091)
  p.cylinder(snow, a, 4.795, b, 0.402, 0.301, 'y', 0.213)
  p.ball(gilt, a, 4.981, b, 0.163, 0.16, 0.163)
  for (const [x, z, w, h, c, r] of [
    [-10.352, 11.056, 0.528, 0.422, red, gilt],
    [-9.832, 11.025, 0.394, 0.323, gilt, red],
    [-9.698, 10.523, 0.337, 0.424, spruce, snow],
  ]) {
    p.box(c, x, 1.5 + h * 0.5, z, w, h, w, 0.034)
    p.box(r, x, 1.5 + h * 0.5, z, 0.117, h + 0.013, w + 0.018)
    p.box(r, x, 1.5 + h * 0.5, z, w + 0.018, h + 0.016, 0.088)
    p.ball(r, x, 1.514 + h, z, 0.217, 0.114, 0.143)
  }
}

// Soft contact and lamplight along the market and station corners. The
// vertex alpha fades to zero at the edges without a texture or extra lights.
function accents(scene) {
  const points = [],
    colors = [],
    indices = []
  const dark = 0x1e3664,
    warm = 0xffb536
  function point(x, y, z, c, a) {
    points.push(x, y, z)
    colors.push(...new T.Color(c).toArray(), a)
  }
  function pool(x, y, z, r, d, c, a) {
    const center = points.length / 3
    point(x, y, z, c, a)
    for (let j = 0; j < 20; j++) {
      const f = (j * PI) / 10
      point(x + r * cos(f), y, z + d * sin(f), c, 0)
      indices.push(center, center + 1 + ((j + 1) % 20), center + 1 + j)
    }
  }
  // Falloff from the high-street windows, painted into the snow in a single pass.
  for (const [x, z, w, d] of [
    [-6.94, -2.1, 1.56, 2.267],
    [-6.582, 4.15, 1.52, 1.663],
    [-2.1, -6.937, 2.073, 1.44],
    [4.792, -6.794, 1.962, 1.479],
  ]) {
    pool(x, 1.527, z, w, d, warm, 0.397)
  }
  pool(8.64, 0.031, 1.03, 2.96, 1.91, dark, 0.54)
  pool(8.64, 0.042, 2.04, 1.81, 1.18, warm, 0.47)
  pool(-8.31, 1.523, 10.26, 1.87, 0.887, dark, 0.51)
  pool(-6.649, 1.536, 10.22, 1.637, 1.518, warm, 0.65)
  for (const flip of [true, false]) {
    for (const [from, to] of [
      [-5, 1.9],
      [5.3, 11.92],
    ]) {
      const start = points.length / 3
      for (const u of [from, to]) {
        for (const v of [-5, -4.09]) {
          point(flip ? u : v, 0.014, flip ? v : u, dark, v === -5 ? 0.34 : 0)
        }
      }
      indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  g.setIndex(indices)
  const fade = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, depthWrite: false, transparent: true, side: T.DoubleSide }),
  )
  fade.raycast = () => {}
  scene.add(fade)
}

export function makeIsland(scene) {
  let seed = 1225
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const p = new Parts()
  plinth(p, rnd)
  fences(p)
  paving(p, rnd)
  tracks(p)
  const glow = new Parts()
  readingCorner(p, glow)
  glow.mesh(scene, true)
  bakery(scene)
  accents(scene)
  p.mesh(scene).raycast = () => {}
  return railway(scene)
}
