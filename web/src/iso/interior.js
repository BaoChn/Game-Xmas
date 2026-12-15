import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeCat } from '../cat'
import { parquet, winterPane, wallSilk, tapestry, print, haloTexture } from './interiorFabric'

const { sin, cos, PI } = Math,
  tau = 2 * PI
const pine = 0x176857,
  dark = 0x113e39,
  gold = 0xf6bd54,
  brass = 0xbf7838,
  walnut = 0x77372b,
  mahogany = 0x492126,
  ivory = 0xffe3a8,
  cherry = 0xdc2435,
  mulberry = 0x891928,
  mint = 0x47b59d
const group = (parent, x = 0, y = 0, z = 0, yaw = 0, id) => {
  const o = new T.Group()
  o.position.set(x, y, z)
  o.rotation.y = yaw
  if (id) o.userData.action = id
  parent.add(o)
  return o
}

function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const el = new T.Mesh(geo, material)
  el.position.set(x, y, z)
  el.castShadow = el.receiveShadow = !material.isMeshBasicMaterial
  parent.add(el)
  return el
}

// Bake each furniture item in its own local space so a ray hit retains
// the identity of the item. Matte and self-lit parts have separate batches.
function craft(parent, x, y, z, yaw, id) {
  const root = group(parent, x, y, z, yaw, id)
  const solid = [],
    shine = []
  function add(geo, c, x, y, z, rx = 0, ry = 0, rz = 0, lit = false) {
    geo.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z)
    const n = geo.attributes.position.count
    geo.deleteAttribute('uv')
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i))
    const color = new T.Color(c)
    const rgb = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) color.toArray(rgb, 3 * i)
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    if (lit) shine.push(geo)
    else solid.push(geo)
  }
  const box = (c, x, y, z, w, h, d, r = 0, rx = 0, ry = 0, rz = 0, lit = false) =>
    add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, lit)
  const ball = (c, x, y, z, r, h = r, d = r, lit = false, rz = 0) =>
    add(new T.SphereGeometry(1, 10, 7).scale(r, h, d), c, x, y, z, 0, 0, rz, lit)
  const cone = (c, x, y, z, top, bottom, h, n = 16, rx = 0, rz = 0) =>
    add(new T.CylinderGeometry(top, bottom, h, n), c, x, y, z, rx, 0, rz)
  const ring = (c, x, y, z, r, b, rx = 0, ry = 0, rz = 0, arc = tau) =>
    add(new T.TorusGeometry(r, b, 6, 32, arc), c, x, y, z, rx, ry, rz)
  const rod = (c, a, b, r, lit = false) => {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      axis = B.clone().sub(A)
    const geo = new T.CylinderGeometry(r, r, axis.length(), 8)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    add(geo, c, ...A.lerp(B, 0.5).toArray(), 0, 0, 0, lit)
  }
  function done() {
    for (const parts of [solid, shine]) {
      if (!parts.length) continue
      const mat =
        parts === solid
          ? new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 })
          : new T.MeshBasicMaterial({ vertexColors: true })
      mesh(root, mergeGeometries(parts), mat)
      for (const g of parts) g.dispose()
      parts.length = 0
    }
    return root
  }
  return { root, add, box, ball, cone, ring, rod, done }
}

function cover(parent, map, x, y, z, w, h, horizontal = false, lit = false) {
  const mat = lit ? new T.MeshBasicMaterial({ map }) : new T.MeshStandardMaterial({ map, roughness: 0.93 })
  const surface = mesh(parent, new T.PlaneGeometry(w, h), mat, x, y, z)
  surface.castShadow = false
  if (horizontal) surface.rotation.x = -PI / 2
  return surface
}

function bow(b, x, y, z, s) {
  for (const sign of [-1, 1]) {
    b.ball(cherry, x + sign * 0.24 * s, y + 0.09 * s, z, 0.27 * s, 0.2 * s, 0.17 * s, false, sign * 0.34)
    b.box(
      cherry,
      x + sign * 0.21 * s,
      y - 0.22 * s,
      z - 0.07 * s,
      0.2 * s,
      0.54 * s,
      0.12 * s,
      0.05,
      0,
      0,
      sign * 0.53,
    )
  }
  b.ball(0xff4b3a, x, y, z + 0.08 * s, 0.14 * s, 0.15 * s, 0.16 * s)
}
function wreath(b, x, y, z, s) {
  b.ring(dark, x, y, z, 0.63 * s, 0.23 * s)
  for (let k = 0; k < 28; k++) {
    const a = (tau * k) / 28,
      u = x + 0.62 * s * cos(a),
      v = y + 0.62 * s * sin(a)
    b.ball(k % 2 ? pine : 0x238359, u, v, z + 0.09, 0.16 * s, 0.26 * s, 0.17 * s, false, a - 0.55)
    if (k % 3 === 0) b.ball(k % 2 ? gold : cherry, u, v, z + 0.16 * s + 0.13, 0.095 * s)
  }
  bow(b, x, y + 0.55 * s, z + 0.31 * s, 1.05 * s)
}
function parcel(b, x, y, z, w, h, d, color, tie) {
  b.box(color, x, y + h * 0.5, z, w, h, d, 0.07)
  b.box(color, x, y + h * 0.91, z, w + 0.065, h * 0.22, d + 0.065, 0.05)
  b.box(tie, x, y + h * 0.54, z, w + 0.086, h, 0.18 * d, 0.025)
  b.box(tie, x, y + h * 0.54, z, 0.18 * w, h, d + 0.086, 0.025)
  for (const s of [-1, 1])
    b.ball(tie, x + s * 0.16 * w, y + h + 0.094 * w, z, 0.205 * w, 0.1 * w, 0.145 * w, false, s * 0.44)
  b.ball(tie, x, y + h + 0.12 * w, z, w * 0.099)
}
function star(b, x, y, z, r, yaw) {
  const outline = new T.Shape()
  for (let i = 0; i <= 10; i++) {
    const a = (i * PI) / 5,
      h = r * (i % 2 ? 0.51 : 1)
    if (i === 0) outline.moveTo(0, h)
    else outline.lineTo(h * sin(a), h * cos(a))
  }
  const geo = new T.ExtrudeGeometry(outline, {
    depth: r * 0.25,
    bevelThickness: r * 0.1,
    bevelSize: r * 0.07,
    bevelSegments: 1,
  })
  b.add(geo, gold, x, y, z, -0.63, yaw)
  b.add(
    new T.ShapeGeometry(outline).scale(0.93, 0.93, 1),
    0xffefa2,
    x + sin(yaw) * r * 0.3,
    y + r * 0.215,
    z + cos(yaw) * r * 0.3,
    -0.63,
    yaw,
    0,
    true,
  )
}

function room(scene, glow) {
  const b = craft(scene),
    fl = craft(scene)
  const { box } = b
  for (const [sy, w, h, c, r] of [
    [-0.97, 18.63, 0.49, 0x381628, 0.13],
    [-0.73, 18.91, 0.16, brass, 0.07],
    [-0.43, 18.77, 0.52, mahogany, 0.11],
    [-0.18, 18.92, 0.16, brass, 0.05],
    [-0.093, 18.86, 0.17, walnut, 0.06],
  ]) {
    fl.box(c, 0, sy, 0, w, h, w, r)
  }
  fl.done()
  cover(scene, parquet(), 0, 0, 0, 18.09, 18.09, true)
  const silk = wallSilk()
  for (const left of [false, true]) {
    const wall = craft(scene, left ? -9 : 0, 0, left ? 0 : -9, left ? PI / 2 : 0)
    wall.box(walnut, 0, 2.82, -0.18, 18.57, 5.72, 0.43, 0.055)
    cover(wall.root, silk, 0, 3.45, 0.042, 18.02, 3.94)
    wall.box(mahogany, 0, 0.79, 0.085, 18.1, 1.58, 0.2)
    for (let j = -7; j <= 7; j++) {
      wall.box(0x934327, j * 1.16, 0.78, 0.19, 1.04, 1.1, 0.09, 0.035)
      wall.box(walnut, j * 1.16, 0.78, 0.23, 0.88, 0.9, 0.07, 0.032)
    }
    for (const [hy, w, h, d, c] of [
      [0.12, 18.2, 0.24, 0.58, walnut],
      [0.26, 18.2, 0.046, 0.54, brass],
      [1.41, 18.15, 0.13, 0.46, walnut],
      [1.54, 18.25, 0.14, 0.58, brass],
      [5.26, 18.3, 0.11, 0.4, gold],
      [5.41, 18.5, 0.21, 0.46, walnut],
      [5.6, 18.7, 0.14, 0.79, brass],
      [5.77, 18.86, 0.24, 0.89, mahogany],
      [5.91, 18.89, 0.085, 0.77, walnut],
    ])
      wall.box(c, 0, hy, -0.035, w, h, d, 0.03)
    for (const side of [-1, 1]) {
      wall.box(walnut, side * 9, 2.7, -0.02, 0.72, 5.44, 0.74, 0.068)
      wall.box(brass, side * 9, 2.7, 0.301, 0.14, 5.44, 0.19, 0.046)
      for (const y of [0.39, 5.1]) wall.box(gold, side * 9, y, 0, 0.82, 0.17, 0.81, 0.052)
    }
    wall.box(gold, 0, 5.965, -0.037, 18.74, 0.036, 0.09, 0.016)
    wall.done()
    snowyWindow(wall.root, left ? -0.25 : -0.63, glow)
    sconce(wall.root, left ? -3.55 : 2.5, glow)
    if (!left) sconce(wall.root, 8.04, glow)
  }
  // Exposed edges of the miniature floor.
  for (const h of [0, PI / 2]) {
    const side = craft(scene, 0, 0, 0, h)
    side.box(brass, 0, 0.008, 9.21, 18.7, 0.05, 0.088)
    for (let j = -9; j <= 9; j++) side.ball(gold, j, -0.43, 9.393, 0.049)
    side.done()
  }
  // A swirling snowflake carpet inlaid with golden edging.
  const rug = mesh(
    scene,
    new T.CylinderGeometry(4.54, 4.53, 0.037, 80),
    new T.MeshStandardMaterial({ map: tapestry(), roughness: 1 }),
    1.05,
    0.019,
    0.55,
  )
  rug.castShadow = false
  box(mulberry, -7.14, 0.021, 5.74, 2.65, 0.04, 3.94, 0.08)
  for (const sign of [-1, 1]) {
    box(gold, -7.14 + sign * 1.19, 0.044, 5.74, 0.054, 0.008, 3.72)
    box(gold, -7.14, 0.044, 5.74 + sign * 1.82, 2.39, 0.008, 0.054)
    for (let i = -11; i <= 11; i++)
      box(ivory, -7.14 + sign * 1.38, 0.013, 5.74 + i * 0.158, 0.19, 0.024, 0.055)
  }
  b.done()
  const stamp = craft(scene, -7.15, 0.05, 5.74)
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    const point = (r, d = 0) => [cos(a) * r + sin(a) * d, 0.018, sin(a) * r - cos(a) * d]
    stamp.rod(gold, point(0), point(0.81), 0.028)
    for (const side of [-1, 1]) stamp.rod(gold, point(0.4), point(0.599, side * 0.205), 0.031)
  }
  stamp.done()
  const door = craft(scene, -8.87, 0, 5.74, PI / 2, 'window')
  door.box(mahogany, 0, 2.23, 0.147, 3.6, 4.58, 0.39, 0.076)
  door.box(dark, 0, 2.135, 0.363, 3.17, 4.24, 0.15, 0.044)
  for (const side of [-1, 1]) {
    door.box(0x388170, side * 0.711, 1.019, 0.46, 1.248, 1.628, 0.062, 0.042)
    door.box(pine, side * 0.711, 1.019, 0.5, 1.061, 1.418, 0.075, 0.042)
    door.box(0x388170, side * 0.711, 2.996, 0.46, 1.248, 1.932, 0.062, 0.042)
    door.box(pine, side * 0.711, 2.996, 0.5, 1.061, 1.743, 0.075, 0.042)
    door.box(brass, side * 1.684, 2.22, 0.405, 0.094, 4.46, 0.085)
  }
  door.box(walnut, 0, 4.492, 0.267, 3.88, 0.22, 0.64, 0.055)
  door.box(gold, 0, 4.59, 0.268, 3.86, 0.1, 0.62)
  door.box(brass, -1.15, 1.63, 0.55, 0.25, 0.59, 0.09, 0.064)
  door.ball(gold, -1.15, 1.702, 0.67, 0.148)
  wreath(door, 0, 2.91, 0.576, 1.046)
  door.done()
}

function snowyWindow(parent, x, glow) {
  const w = craft(parent, x, 0, 0.053)
  const spring = 3.48,
    r = 1.61
  const pane = new T.Shape()
  pane.moveTo(-r, 1.458)
  pane.lineTo(r, 1.458)
  pane.absarc(0, spring, r, 0, PI, false)
  pane.closePath()
  const geo = new T.ShapeGeometry(pane)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * r) + 0.5, (uv.getY(i) - 1.458) / 3.632)
  mesh(w.root, geo, new T.MeshBasicMaterial({ map: winterPane() }), 0, 0, 0.06)
  for (const i of [-1, 0, 1]) {
    const y = spring + Math.sqrt(r * r - (i * 0.78) ** 2)
    w.box(0xffdc92, i * 0.78, (y + 1.47) / 2, 0.144, 0.075, y - 1.47, 0.143, 0.02)
  }
  for (const y of [2.41, 3.48]) w.box(0xffdc92, 0, y, 0.17, 3.21, 0.083, 0.138)
  for (const [radius, depth, c] of [
    [1.67, 0.14, walnut],
    [1.59, 0.059, ivory],
    [1.803, 0.047, gold],
  ]) {
    w.ring(c, 0, spring, 0.142, radius, depth, 0, 0, 0, PI)
    for (const s of [-1, 1]) w.box(c, s * radius, 2.51, 0.142, 2 * depth, 1.99, depth * 2)
  }
  w.box(ivory, 0, 1.54, 0.21, 3.87, 0.18, 0.64, 0.045)
  for (const s of [-1, 1]) {
    // Tied-back velvet curtains, shaped in rings so folds carry through the tails.
    const profile = [
      [1.35, 1.74, 0.55],
      [1.6, 1.86, 0.49],
      [2.25, 1.96, 0.235],
      [3.24, 1.84, 0.37],
      [4.46, 1.49, 0.61],
      [5.26, 1.33, 0.81],
    ]
    const geo = new T.CylinderGeometry(1, 1, 1, 40, profile.length - 1, true)
    const p = geo.attributes.position
    for (let j = 0; j < p.count; j++) {
      const [hy, dx, radius] = profile[profile.length - 1 - Math.floor(j / 41)]
      const th = (tau * (j % 41)) / 40
      const corrugation = 1 + sin(th * 7) * 0.217
      p.setXYZ(j, s * dx + sin(th) * radius, hy, 0.451 + cos(th) * 0.289 * corrugation)
    }
    geo.computeVertexNormals()
    w.add(geo, mulberry, 0, 0, 0)
    w.cone(gold, s * 1.96, 2.25, 0.462, 0.341, 0.35, 0.168)
    w.ball(gold, s * 1.96, 2.064, 0.771, 0.084, 0.14, 0.084)
  }
  w.done()
  glow(w.root, 0, 2.966, 0.813, 4.16, 0x6899ff, 0.21)
}

function sconce(parent, x, glow) {
  const b = craft(parent, x, 3.21, 0.17)
  b.ball(gold, 0, 0, 0, 0.17, 0.31, 0.12)
  b.rod(brass, [0, -0.11, 0.06], [0, -0.11, 0.551], 0.068)
  b.cone(brass, 0, 0.052, 0.53, 0.106, 0.093, 0.33, 12)
  b.cone(0xffc373, 0, 0.49, 0.53, 0.245, 0.393, 0.53, 10)
  b.ball(0xffffac, 0, 0.285, 0.55, 0.36, 0.146, 0.362, true)
  b.ball(gold, 0, 0.83, 0.53, 0.085)
  b.done()
  glow(b.root, 0, 0.564, 0.97, 2.78, 0xff9a3a, 0.57)
}
function hearth(scene, glow) {
  // The fire faces the camera, built across the north-west corner.
  const b = craft(scene, -6.64, 0, -6.64, PI / 4, 'fire')
  const { box, ball, rod } = b
  const cap = new T.Shape()
  cap.moveTo(-2.67, 0.743)
  cap.lineTo(0, 3.407)
  cap.lineTo(2.67, 0.743)
  cap.closePath()
  const wedge = new T.ExtrudeGeometry(cap, { depth: 0.29, bevelEnabled: false })
  wedge.rotateX(-PI / 2)
  b.add(wedge, mahogany, 0, 6.424, 0)
  box(mahogany, 0, 3.41, -0.22, 4.95, 6.82, 1.04, 0.091)
  box(0xb24c34, 0, 4.94, 0.203, 4.71, 3.43, 0.34, 0.05)
  for (let j = 0; j < 10; j++) {
    for (let i = -3; i <= 3; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * 0.77
      if (Math.abs(x) > 2.3) continue
      const w = Math.min(2.36 - Math.abs(x), 0.365)
      box(
        [0xb3543d, 0xc85e41, 0xc06545][(i + 6 + j) % 3],
        x,
        3.32 + j * 0.34,
        0.401,
        2 * w,
        0.31,
        0.118,
        0.029,
      )
    }
  }
  for (const [y, w, h, d, c] of [
    [0.166, 5.86, 0.33, 2.19, 0xb7724a],
    [0.37, 5.28, 0.12, 1.61, gold],
    [2.52, 5.32, 0.54, 1.36, 0xffc794],
    [2.847, 5.52, 0.151, 1.51, gold],
    [3.02, 5.94, 0.249, 1.74, walnut],
    [3.19, 6.01, 0.139, 1.77, ivory],
    [6.49, 5.03, 0.29, 1.15, gold],
    [6.76, 5.44, 0.32, 1.36, walnut],
    [6.973, 5.53, 0.111, 1.48, walnut],
  ]) {
    box(c, 0, y, 0.827, w, h, d, 0.063)
  }
  for (const z of [0.25, 1.41]) box(gold, 0, 7.029, z, 5.417, 0.021, 0.058)
  for (const x of [-2.579, 2.579]) box(gold, x, 7.029, 0.83, 0.058, 0.021, 1.221)
  box(0x240f1a, 0, 1.32, 0.29, 3.73, 2.34, 0.29, 0.049)
  for (const s of [-1, 1]) {
    box(0xb87045, s * 2.18, 1.51, 0.813, 0.67, 2.18, 1.19, 0.091)
    for (let j = 0; j < 5; j++)
      box(j % 2 ? 0xffce94 : 0xffdeae, s * 2.18, 0.583 + j * 0.376, 0.84, 0.722, 0.343, 1.337, 0.058)
    for (const y of [0.53, 2.16]) box(0xd49965, s * 2.18, y, 0.846, 0.847, 0.243, 1.453, 0.051)
    box(gold, s * 1.733, 1.347, 0.68, 0.117, 1.89, 0.25, 0.039)
  }
  box(0xffdd96, 0, 2.477, 1.51, 3.83, 0.298, 0.119, 0.05)
  box(walnut, 0, 6.062, 0.54, 4.96, 0.12, 0.26, 0.062)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 15; j++) {
      const u = j / 14
      const x = side * (2.86 * u),
        y = 3.14 - 0.361 * sin(u * PI)
      ball(j % 2 ? pine : dark, x, y, 1.663, 0.199, 0.196, 0.21)
      if (j % 2 === 1) ball(j % 4 === 1 ? cherry : gold, x, y, 1.827, 0.103)
    }
    bow(b, side * 2.49, 2.816, 1.92, 0.834)
    // Stockings over the hearth.
    const x = side * 1.86
    box(cherry, x, 2.077, 1.694, 0.434, 0.712, 0.195, 0.099, 0, 0, -side * 0.16)
    ball(cherry, x - 0.15 * side, 1.718, 1.7, 0.31, 0.178, 0.167)
    ball(ivory, x - 0.339 * side, 1.719, 1.7, 0.171, 0.179, 0.171)
    box(ivory, x, 2.481, 1.684, 0.559, 0.264, 0.321, 0.086)
    for (const k of [0, 1]) {
      const x = side * (2.32 - k * 0.436)
      const h = 0.463 + 0.31 * k
      b.cone(brass, x, 3.39, 1.23, 0.128, 0.235, 0.257, 12)
      b.cone(ivory, x, 3.46 + h / 2, 1.23, 0.111, 0.111, h, 12)
      ball(0xffec80, x, 3.564 + h, 1.23, 0.061, 0.14, 0.082, true)
    }
    glow(b.root, side * 2.1, 4.11, 1.35, 1.89, 0xff8d20, 0.79)
  }
  bow(b, 0, 3.024, 1.919, 0.828)
  wreath(b, 0, 4.586, 0.679, 1.286)
  for (let j = 0; j < 3; j++)
    rod(
      j === 2 ? 0x653323 : 0x371e17,
      [-1.259, 0.562 + 0.192 * j, 0.821 + (j % 2) * 0.399],
      [1.259, 0.583 + 0.171 * j, 1.36 - (j % 2) * 0.55],
      0.171,
    )
  b.done()
  const flames = []
  for (let i = 0; i < 8; i++) {
    const f = craft(b.root, (i - 3.5) * 0.341, 0.626, 1.271 + (i % 2) * 0.157)
    for (const [w, h, c, d] of [
      [0.381, 1, 0xff6e12, 0],
      [0.273, 0.79, 0xffcc1e, 0.105],
      [0.169, 0.61, 0xfffca2, 0.214],
    ]) {
      const geo = new T.SphereGeometry(1, 7, 7)
      const p = geo.attributes.position
      for (let j = 0; j < p.count; j++) {
        const v = (p.getY(j) + 1) * 0.5
        p.setXYZ(j, p.getX(j) * w * (1 - 0.71 * v) + v ** 3 * 0.158, v * h, p.getZ(j) * w * (1 - 0.55 * v))
      }
      f.add(geo, c, 0, 0, d, 0, 0, 0, true)
    }
    flames.push(f.done())
  }
  const light = new T.PointLight(0xff8125, 18, 8, 1.7)
  light.position.set(0, 1.33, 2.31)
  b.root.add(light)
  glow(b.root, 0, 1.43, 1.889, 5.62, 0xff6310, 0.67)
  // Keep a dropped parcel clear of the character standing in front of the grate.
  const drop = craft(b.root, -1.54, 0, 2.706)
  parcel(drop, 0, 0.046, 0, 1.34, 1.12, 1.12, cherry, gold)
  drop.done()
  drop.root.traverse((o) => {
    o.castShadow = false
  })
  return (game) => {
    const t = game.t
    for (let j = 0; j < flames.length; j++) {
      const scale = 0.93 + 0.24 * cos(j * 2.17 + 8 * t) + 0.13 * sin(5 * t + j * 1.83)
      flames[j].scale.y = scale * (1.274 - 0.103 * Math.abs(j - 3.5))
      flames[j].rotation.z = 0.189 * sin(t * 3.4 + j * 0.963)
    }
    light.intensity = 14 + 2.19 * sin(t * 9) + 1.36 * sin(t * 17.49)
    drop.root.visible = !!game.gift
    if (game.gift) {
      drop.root.position.y = 1.25 * Math.max(0, 1 - (game.gift.age || 0) * 1.7) + 0.065 + 0.062 * sin(3 * t)
      drop.root.rotation.y = 0.21 * sin(1.7 * t)
    }
  }
}

function evergreen(scene, glow) {
  const b = craft(scene, -5.41, 0, 0.39, 0.24, 'tree')
  b.cone(walnut, 0, 0.827, 0, 0.35, 0.55, 1.62)
  b.cone(cherry, 0, 0.388, 0, 0.939, 0.74, 0.776)
  b.cone(gold, 0, 0.681, 0, 0.96, 0.921, 0.11)
  const colors = [0x197359, 0x208967, 0x1e7450, 0x239268, 0x247a4f]
  const lights = [0xffe080, 0xff5658, 0xfffae1, 0x68ddff, 0xffbc57]
  const twinkles = []
  for (let j = 0; j < 5; j++) {
    const r = 2.163 - 0.332 * j,
      y = 0.918 + j * 0.884
    const h = 2.345 - 0.1 * j
    // A skirt of drooping lobes around each cone.
    const edges = 80
    const shape = [0.91, 1, 0.978, 0.766, 0.529, 0.224, 0.024]
    const geo = new T.CylinderGeometry(1, 1, 1, edges, 6, true)
    const points = geo.attributes.position
    for (let k = 0; k < points.count; k++) {
      const idx = 6 - Math.floor(k / (edges + 1))
      const a = ((k % (edges + 1)) / edges) * tau
      const fold = cos(a * 10)
      const radius = r * shape[idx] * (1 + 0.06 * fold)
      points.setXYZ(
        k,
        radius * sin(a),
        h * [0.04, 0.014, 0.109, 0.29, 0.51, 0.816, 1][idx] - 0.149 * fold * (1 - idx / 6),
        radius * cos(a),
      )
    }
    geo.computeVertexNormals()
    b.add(geo, colors[j], 0, y, 0, 0, j * 0.31)
    b.cone(0x0f5537, 0, y + 0.117, 0, 0.995 * r, r * 0.4, 0.291, 20)
    const n = 26 - 3 * j,
      wire = []
    for (let k = 0; k < n; k++) {
      const a = (k / n) * tau + j * 0.27,
        rad = r * 0.975 + 0.043
      const x = rad * sin(a),
        z = rad * cos(a)
      const v = y + 0.298 + 0.123 * cos(4 * a)
      const color = lights[(k + j) % lights.length]
      wire.push([x, v, z])
      b.ball(color, x, v, z, 0.085, 0.085, 0.085, true)
      if (k % 2 === 0) twinkles.push(glow(b.root, x * 1.025, v, z * 1.025, 0.728, color, 0.79))
      if (k % 3 === 1) {
        b.ball(k % 2 ? cherry : gold, x, v - 0.21, z, 0.151, 0.174, 0.151)
        b.ball(ivory, x + 0.036, v - 0.155, z + 0.127, 0.035)
      }
    }
    for (let i = 0; i < n; i++) b.rod(gold, wire[i], wire[(i + 1) % n], 0.028)
  }
  star(b, 0, 6.762, 0, 0.727, PI / 4 - 0.24)
  glow(b.root, 0, 6.89, 0.37, 3.216, 0xffb645, 0.84)
  b.done()
  const light = new T.PointLight(0xffb344, 10, 7, 1.8)
  light.position.set(2.23, 3.315, 2.012)
  b.root.add(light)
  const pile = craft(scene, -4.12, 0, 3.08, -0.38, 'boxes')
  parcel(pile, -0.51, 0, -0.23, 1.359, 1.25, 1.23, cherry, ivory)
  parcel(pile, 0.635, 0, -0.22, 0.882, 0.96, 0.878, 0x40b1ae, gold)
  parcel(pile, 0.139, 0, 0.648, 1.14, 0.63, 0.759, ivory, cherry)
  parcel(pile, -1.013, 0, 0.512, 0.667, 0.72, 0.666, gold, pine)
  pile.done()
  // Preserve the order in which ornaments were hung on the close-up tree.
  const dots = new T.InstancedMesh(new T.SphereGeometry(0.181, 10, 7), new T.MeshStandardMaterial(), 48)
  dots.frustumCulled = false
  b.root.add(dots)
  const palette = [cherry, mint, gold, brass, gold, cherry, 0xdf4251, 0xd1eaff, 0xf173a0]
  let last
  return (game) => {
    const list = game.decorations || []
    const key = [game.treeRevision, list.length].join(':')
    if (last !== key) {
      last = key
      dots.count = Math.min(48, list.length)
      for (let i = 0; i < dots.count; i++) {
        const { x, y, i: style } = list[i]
        const height = T.MathUtils.clamp(5.955 - (y - 98) * 0.0107, 1.016, 5.9)
        const r = 2.18 - (height - 0.952) * 0.358
        const a = 0.547 + T.MathUtils.clamp((x - 305) / (r * 94), -1, 1) * 1.23
        dots.setMatrixAt(i, new T.Matrix4().makeTranslation(r * sin(a), height, r * cos(a)))
        dots.setColorAt(i, new T.Color(palette[style] || cherry))
      }
      dots.instanceMatrix.needsUpdate = true
      if (dots.instanceColor) dots.instanceColor.needsUpdate = true
      dots.computeBoundingSphere()
    }
    twinkles.forEach((s, i) => (s.material.opacity = 0.6 + 0.33 * sin(i * 2.86 + game.t * 3.7)))
  }
}

// Keep the approach and the sitting pose on the same axis as each cushion.
function seatSpot(root, name, offset, height, depth, approach) {
  const { x, y, z } = root.localToWorld(new T.Vector3(offset, height, depth))
  const front = root.localToWorld(new T.Vector3(offset, 0, approach))
  return {
    id: root.userData.action,
    name,
    at: [x, z],
    height: y,
    stand: [front.x, front.z],
    seat: { x, y, z, yaw: root.rotation.y },
  }
}

function library(scene, glow, spots) {
  const b = craft(scene, 5.7, 0, -8)
  const { box, ball, cone } = b
  box(mahogany, 0, 2.32, -0.111, 4.642, 4.64, 0.971, 0.1)
  for (const [h, w, d, c] of [
    [0.161, 4.923, 1.631, walnut],
    [1.42, 4.911, 1.678, brass],
    [2.372, 4.515, 1.362, walnut],
    [3.428, 4.515, 1.362, walnut],
    [4.48, 4.742, 1.41, brass],
    [4.668, 4.93, 1.63, walnut],
  ])
    box(c, 0, h, 0, w, 0.166, d, 0.047)
  for (const s of [-1, 1]) {
    box(walnut, s * 2.203, 2.29, 0, 0.248, 4.45, 1.34, 0.051)
    box(brass, s * 2.203, 2.29, 0.682, 0.068, 4.26, 0.074)
    box(walnut, s * 1.024, 0.741, 0.49, 1.988, 1.067, 0.354, 0.064)
    box(0xa85429, s * 1.024, 0.741, 0.688, 1.751, 0.825, 0.088, 0.046)
    ball(gold, s * 0.37, 0.79, 0.802, 0.1)
  }
  box(walnut, 0, 3.02, 0.095, 0.187, 2.958, 1.203)
  const colors = [0x286956, 0xda5743, 0x2d6c98, 0xde9a42, 0x466c76, 0xb94a2b, ivory]
  for (let j = 0; j < 3; j++)
    for (const side of [-1, 1]) {
      const center = side * 1.073,
        shelf = [1.51, 2.455, 3.511][j]
      if (j === 1 && side === 1) {
        box(gold, center, shelf + 0.421, 0.538, 1.032, 0.794, 0.123, 0.06)
        cover(b.root, print(), center, shelf + 0.421, 0.607, 0.903, 0.668)
        continue
      }
      if (j === 2 && side === -1) {
        cone(0x83c7bd, center, shelf + 0.259, 0.415, 0.228, 0.276, 0.505, 16)
        cone(gold, center, shelf + 0.492, 0.416, 0.146, 0.281, 0.194, 16)
        for (let k = -2; k <= 2; k++) {
          b.rod(dark, [center, shelf + 0.28, 0.413], [center + k * 0.206, shelf + 0.818, 0.417], 0.038)
          ball(k % 2 ? ivory : cherry, center + k * 0.179, shelf + 0.736, 0.506, 0.111)
        }
        continue
      }
      for (let k = 0; k < 7; k++) {
        const height = 0.57 + 0.116 * sin(3.516 * k + j) + j * 0.057,
          x = center + (k - 3) * 0.223
        box(colors[(k + 2 * j + side + 1) % 7], x, shelf + height / 2, 0.43, 0.205, height, 0.401, 0.019)
        for (const f of [0.19, 0.77]) box(gold, x, shelf + height * f, 0.636, 0.173, 0.046, 0.021)
      }
    }
  b.done()
  const arm = craft(scene, 6.639, 0, -4.611, -0.688, 'seatArmchair')
  spots.push(seatSpot(arm.root, '坐上扶手椅', 0, 1.3615, 0.816, 2.56))
  arm.box(dark, 0, 0.8, 0, 2.531, 0.716, 2.33, 0.215)
  arm.box(pine, 0, 1.47, -0.906, 2.457, 2.29, 0.736, 0.34, -0.127)
  arm.box(0x569579, 0, 1.125, 0.212, 1.879, 0.473, 1.695, 0.177)
  for (const s of [-1, 1]) {
    arm.box(pine, s * 1.057, 1.23, 0.144, 0.553, 0.982, 2.183, 0.25)
    for (const e of [-1, 1]) arm.cone(walnut, s * 1.016, 0.243, 0.893 * e, 0.157, 0.116, 0.502)
  }
  arm.box(0xeb9c3c, 0.085, 1.774, -0.148, 1.114, 0.915, 0.417, 0.177, -0.416, 0.17, 0.131)
  arm.ball(gold, 0.115, 1.754, 0.083, 0.086)
  arm.done()
  // A reading light with a pleated lampshade.
  const lamp = craft(scene, 4.572, 0, -5.68)
  lamp.cone(brass, 0, 0.11, 0, 0.41, 0.536, 0.185)
  lamp.cone(gold, 0, 1.589, 0, 0.07, 0.082, 3.1)
  lamp.ball(brass, 0, 2.713, 0, 0.17, 0.31, 0.17)
  lamp.cone(0xffce73, 0, 3.311, 0, 0.518, 0.816, 0.87, 16)
  for (const [h, r] of [
    [2.888, 0.789],
    [3.746, 0.51],
  ])
    lamp.ring(brass, 0, h, 0, r, 0.053, PI / 2)
  lamp.ball(gold, 0, 3.887, 0, 0.139)
  lamp.done()
  glow(lamp.root, 0.087, 3.385, 0.546, 3.214, 0xffaf46, 0.729)
  const bulb = new T.PointLight(0xffb954, 11, 6, 1.689)
  bulb.position.set(0, 2.698, 0.281)
  lamp.root.add(bulb)
}

function sofa(scene, spots) {
  const s = craft(scene, 0.543, 0, -5.61, 0, 'seatSofa')
  // The middle cushion stays free for the cat, and the left holds the throw.
  spots.push(seatSpot(s.root, '坐上沙发', 1.45, 1.3675, 1.008, 2.24))
  const { box, ball, rod } = s
  for (const side of [-1, 1])
    for (const leg of [-1, 1]) {
      s.cone(walnut, side * 2.899, 0.259, leg * 1.063, 0.194, 0.127, 0.531, 10)
      s.cone(gold, side * 2.899, 0.092, leg * 1.063, 0.136, 0.139, 0.087, 10)
    }
  box(walnut, 0, 0.504, 0, 6.468, 0.277, 2.695, 0.138)
  box(mulberry, 0, 0.803, 0, 6.502, 0.524, 2.782, 0.207)
  box(mulberry, 0, 1.468, -1.073, 6.642, 2.131, 0.918, 0.36, -0.13)
  for (let j = -1; j <= 1; j++) {
    box(0xc53c39, j * 1.74, 1.124, 0.19, 1.74, 0.487, 2.14, 0.198)
    box(0xc1363b, j * 1.74, 1.933, -0.791, 1.764, 1.526, 0.652, 0.236, -0.16)
    for (const side of [-1, 1]) ball(0x822127, j * 1.74 + side * 0.334, 2.15, -0.458, 0.058)
  }
  for (const side of [-1, 1]) {
    box(0xaa2333, side * 2.917, 1.246, -0.054, 0.695, 1.477, 2.602, 0.277)
    rod(cherry, [side * 2.963, 1.944, -1.071], [side * 2.963, 1.944, 1.197], 0.42)
    ball(cherry, side * 2.963, 1.944, 1.164, 0.42, 0.42, 0.229)
    s.ring(0xffbb64, side * 2.963, 1.944, 1.302, 0.286, 0.027)
    for (let i = 0; i < 7; i++) ball(gold, side * 2.91, 0.804 + i * 0.133, 1.282, 0.044)
  }
  for (const side of [-1, 1]) {
    box(
      side === -1 ? 0x257065 : 0xe7aa59,
      side * 1.975,
      1.891,
      0.104,
      1.056,
      1.044,
      0.489,
      0.168,
      -0.39,
      -side * 0.259,
      -side * 0.119,
    )
    ball(ivory, side * 1.941, 1.924, 0.349, 0.097)
  }
  // A woven throw with a stepped fold over the front of the seat.
  const fabric = [
    [-0.39, 1.436],
    [1.014, 1.436],
    [1.234, 1.375],
    [1.357, 1.243],
    [1.434, 0.471],
  ]
  for (let i = 1; i < fabric.length; i++) {
    const [z, y] = fabric[i - 1],
      [nz, ny] = fabric[i],
      angle = -Math.atan2(ny - y, nz - z)
    const d = Math.hypot(ny - y, nz - z) + 0.061
    box(dark, -1.694, (y + ny) / 2, (z + nz) / 2, 1.221, 0.079, d, 0.019, angle)
    for (const dx of [-0.44, 0.051, 0.43])
      box(ivory, -1.694 + dx, (y + ny) / 2 + 0.021, (z + nz) / 2 + 0.017, 0.061, 0.073, d, 0.015, angle)
  }
  for (let i = -5; i <= 5; i++)
    rod(ivory, [-1.694 + i * 0.109, 0.494, 1.437], [-1.678 + i * 0.109, 0.316, 1.466], 0.027)
  s.done()
  const cats = new Map()
  // Keep the moving cat and yarn together, separate from the cached sofa.
  const pets = group(scene, s.root.position.x, 0, s.root.position.z, 0, 'cat')
  const yarn = craft(pets, 0.3, 0, 2.911)
  yarn.ball(cherry, 0, 0.27, 0, 0.24)
  for (const a of [0, 0.671, 1.67]) yarn.ring(0xed7c5b, 0, 0.27, 0, 0.239, 0.017, a, 0.29)
  yarn.done()
  return (game) => {
    const breed = game.breed || game.cat?.breed || 'siamese'
    if (!cats.has(breed)) {
      const cat = makeCat(breed)
      cats.set(breed, cat)
      pets.add(cat.object)
    }
    const cat = cats.get(breed)
    for (const value of cats.values()) value.object.visible = value === cat
    const t = game.t
    // Use the main cat's activity cycle, mapping its jump to the smaller sofa.
    const pose = game.cat?.pose || {}
    const p = T.MathUtils.clamp((1319 - (pose.x ?? 1319)) / 690, 0, 1)
    const hop = pose.bound || 0
    cat.object.position.set(
      0.146 - 1.062 * p,
      1.373 - 1.338 * Math.min(1, p * 1.94) + 0.716 * hop,
      0.39 + 2.17 * p,
    )
    cat.object.scale.setScalar(1.05 - 0.08 * p)
    cat.object.rotation.y = 0.557 - 0.246 * p
    cat.update(t, { ...pose, look: 0.47 * sin(0.877 * t) })
    cat.object.rotation.x = -0.137 * (1 - (pose.sleep || 0))
    yarn.root.visible = (pose.play || 0) + (pose.sleep || 0) > 0
    yarn.root.position.x = -0.263 + 0.33 * sin(3 * t) * (pose.play || 0)
    yarn.root.rotation.z = sin(3 * t) * (pose.play || 0)
    return cat.object
  }
}

function teaTable(scene, glow) {
  const table = group(scene, 1.023, 0, 0.628, 0.073)
  const b = craft(table, 0, 0, 0, 0, 'glass')
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      b.cone(walnut, s * 1.74, 0.523, t * 0.818, 0.179, 0.083, 0.947)
      b.ball(gold, s * 1.74, 0.793, t * 0.818, 0.141, 0.16, 0.141)
      b.cone(brass, s * 1.74, 0.111, t * 0.818, 0.105, 0.131, 0.128)
    }
  b.box(mahogany, 0, 0.853, 0, 3.776, 0.274, 1.83, 0.136)
  b.box(brass, 0, 0.974, 0, 4.389, 0.108, 2.356, 0.109)
  b.box(walnut, 0, 1.109, 0, 4.494, 0.213, 2.451, 0.103)
  b.box(0xc88752, 0, 1.224, 0, 4.124, 0.041, 2.148, 0.019)
  b.box(mulberry, 0, 1.254, 0, 1.469, 0.046, 2.269, 0.023)
  b.cone(walnut, 0, 1.379, 0, 0.661, 0.772, 0.281, 24)
  b.cone(gold, 0, 1.539, 0, 0.648, 0.711, 0.102, 24)
  b.cone(ivory, 0, 1.623, 0, 0.559, 0.653, 0.094, 24)
  b.cone(pine, -0.163, 1.996, -0.163, 0.032, 0.322, 0.786, 10)
  b.ball(gold, -0.163, 2.411, -0.163, 0.104)
  b.ball(0xffffff, 0.189, 1.826, 0.129, 0.191)
  b.ball(0xffffff, 0.189, 2.066, 0.129, 0.165)
  b.cone(cherry, 0.189, 1.974, 0.129, 0.147, 0.179, 0.071, 10)
  b.ball(0xf57536, 0.248, 2.08, 0.279, 0.041)
  for (let j = 0; j < 17; j++) {
    const h = 1.79 + 0.831 * (0.5 + 0.5 * sin(j * 11))
    b.ball(0xfffdd7, 0.462 * sin(j * 2.426), h, 0.462 * cos(j * 2.426), 0.019, 0.02, 0.02, true)
  }
  b.done()
  const orb = mesh(
    b.root,
    new T.SphereGeometry(0.756, 28, 18),
    new T.MeshPhongMaterial({
      transparent: true,
      opacity: 0.283,
      color: 0xa0eaff,
      shininess: 56,
      specular: 0xffffff,
      depthWrite: false,
    }),
    0,
    2.112,
    0,
  )
  orb.castShadow = false
  glow(table, 0.059, 2.124, 0.66, 1.921, 0x96efff, 0.34)
  const f = craft(table, -1.36, 1.243, -0.08, 0.883, 'frame')
  f.box(gold, 0, 0.659, 0, 0.986, 1.344, 0.143, 0.063, -0.26)
  f.box(mahogany, 0, 0.655, 0.084, 0.849, 1.199, 0.127, 0.031, -0.26)
  f.rod(brass, [0, 0.071, -0.42], [0, 0.931, -0.127], 0.068)
  const painting = print()
  const surface = cover(f.root, painting, 0, 0.689, 0.152, 0.764, 1.042, false, true)
  surface.rotation.x = -0.26
  f.done()
  const candle = craft(table, 1.495, 1.249, 0.023, 0.146, 'flame')
  candle.cone(brass, 0, 0.077, 0, 0.461, 0.407, 0.143, 22)
  for (const s of [-1, 1]) {
    candle.rod(gold, [0, 0.397, 0], [s * 0.339, 0.518, 0], 0.067)
    candle.rod(gold, [s * 0.339, 0.518, 0], [s * 0.339, 0.696, 0], 0.063)
  }
  candle.cone(gold, 0, 0.464, 0, 0.069, 0.083, 0.761)
  candle.ball(brass, 0, 0.371, 0, 0.141)
  const flame = craft(candle.root)
  const halos = []
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.339,
      h = i === 0 ? 0.872 : 0.699
    candle.cone(gold, x, h, 0, 0.154, 0.099, 0.165)
    candle.cone(ivory, x, h + 0.336, 0, 0.098, 0.11, 0.552, 12)
    candle.cone(mahogany, x, h + 0.654, 0, 0.017, 0.018, 0.118, 6)
    flame.ball(0xfff998, x, h + 0.747, 0, 0.069, 0.164, 0.068, true)
    halos.push(glow(flame.root, x, h + 0.767, 0.082, 1.841, 0xff9c28, 0.59))
  }
  candle.done()
  flame.done()
  const light = new T.PointLight(0xff9542, 3.8, 4.42, 1.62)
  light.position.set(0, 1.404, 0.041)
  flame.root.add(light)
  const loader = new T.TextureLoader()
  let photo = ''
  return (game) => {
    flame.root.visible = !!game.lit
    light.intensity = 3.66 + 0.591 * sin(9 * game.t)
    halos.forEach((s, i) => (s.material.opacity = 0.57 + 0.12 * cos(11 * game.t + 3 * i)))
    if (photo === game.photo) return
    photo = game.photo
    if (surface.material.map !== painting) surface.material.map.dispose()
    if (!photo) {
      surface.material.map = painting
      return
    }
    const image = loader.load(photo)
    image.colorSpace = T.SRGBColorSpace
    surface.material.map = image
  }
}

export function makeInterior(scene) {
  const halo = haloTexture()
  function glow(parent, x, y, z, size, color, opacity) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(size)
    sprite.raycast = () => {}
    parent.add(sprite)
    return sprite
  }
  const key = new T.DirectionalLight(0xffdfba, 1.948)
  key.position.set(-4.1, 14.2, 11.39)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.bias = -0.0003
  key.shadow.normalBias = 0.025
  Object.assign(key.shadow.camera, { left: -16, right: 16, bottom: -16, top: 16, near: 0.1, far: 39 })
  key.shadow.camera.updateProjectionMatrix()
  const rim = new T.DirectionalLight(0x84c2fe, 0.733)
  rim.position.set(-6, 7, -9)
  scene.add(key, new T.HemisphereLight(0xffe9cf, 0xc48b9a, 1.136), rim)

  const fill = new T.PointLight(0x8acbff, 9.109, 7, 1.84)
  fill.position.set(-0.645, 3.626, -7.83)
  scene.add(fill)
  const fill2 = fill.clone()
  fill2.color.setHex(0xffad52)
  fill2.position.set(-7.36, 3.336, 4.277)
  scene.add(fill2)
  room(scene, glow)
  const seats = []
  library(scene, glow, seats)
  const animate = [hearth(scene, glow), evergreen(scene, glow), teaTable(scene, glow)]
  const animateCat = sofa(scene, seats)
  const material = new T.MeshBasicMaterial({
    color: 0x32101e,
    map: halo,
    transparent: true,
    opacity: 0.786,
    depthWrite: false,
  })
  for (const [x, z, w, d] of [
    [1.02, 0.6, 7.54, 4.671],
    [-5.42, 0.29, 6.87, 6.374],
    [6.66, -4.546, 4.72, 4.13],
    [0.43, -5.691, 10.619, 5.4],
    [5.395, -7.63, 7.693, 3.398],
    [-4.167, 3.023, 4.991, 3.838],
  ]) {
    const plane = mesh(scene, new T.PlaneGeometry(w, d), material, x, 0.044, z)
    plane.rotation.x = -PI / 2
    plane.raycast = () => {}
  }
  const spots = [
    { id: 'window', height: 2.21, at: [-8.46, 5.74], stand: [-6.97, 5.74], name: '走出小屋' },
    { id: 'tree', height: 3.6, at: [-5.41, 0.39], stand: [-2.55, 0.46], name: '装扮圣诞树' },
    { id: 'boxes', height: 0.87, at: [-4.12, 3.08], stand: [-3.76, 4.97], name: '拆开礼盒' },
    { id: 'fire', height: 1.47, at: [-5.62, -5.62], stand: [-3.98, -3.82], name: '壁炉礼物' },
    { id: 'cat', height: 2.13, at: [0.54, -5.22], stand: [0.55, -2.61], name: '陪猫咪玩' },
    { id: 'glass', height: 2.13, at: [1.02, 0.63], stand: [1.15, 2.91], name: '查看水晶球' },
    { id: 'frame', height: 1.89, at: [-0.34, 0.65], stand: [-1.982, 1.18], name: '更换照片' },
    { id: 'flame', height: 2.27, at: [2.52, 0.545], stand: [4.058, 0.747], name: '开关蜡烛' },
    ...seats,
  ]
  const blocks = [
    [-9, -9, -8.316, 9],
    [-9, -9, 9, -8.316],
    [-7.3, -4.9, -5.08, -3.32],
    [-9, -9, -4.69, -4.69],
    [-9, -8.976, -6.286, -3.116],
    [-8.976, -9, -3.116, -6.286],
    [3.114, -9, 8.335, -7.128],
    [5.229, -6.318, 8.141, -3.013],
    [4.03, -6.314, 5.153, -5.15],
    [-2.865, -7.137, 3.947, -4.162],
    [-7.425, -1.595, -3.39, 2.419],
    [-5.649, 1.876, -2.814, 4.312],
    [-1.311, -0.702, 3.354, 1.976],
  ]
  return {
    spots,
    blocks,
    update(game) {
      for (const fn of animate) fn(game)
      this.pet = animateCat(game)
    },
  }
}
