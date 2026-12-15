import * as T from 'three'
import { carol } from '../carol.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { haloTexture, parquet } from './interiorFabric'

const { PI, sin, cos } = Math
const tau = 2 * PI
const night = 0x142647,
  blue = 0x23477f,
  enamel = 0x3476a9,
  indigo = 0x25345c,
  mist = 0x99d1e3
const gold = 0xffc557,
  honey = 0xffe39b,
  brass = 0xb66a2a,
  plum = 0x47213b,
  mahogany = 0x732e36
const scarlet = 0xd82a4e,
  wine = 0x951f45,
  cream = 0xffedbc,
  pine = 0x116957,
  teal = 0x17967a

// One pair of meshes for each furnishing. Colour the glass independently
// of the room lights, and keep the pickable roots separate from the walls.
function batch(scene, x = 0, y = 0, z = 0, yaw = 0, id) {
  const root = new T.Group()
  root.position.set(x, y, z)
  root.rotation.y = yaw
  if (id) root.userData.action = id
  scene.add(root)
  const parts = [[], []]
  function add(g, c, x, y, z, lit = false, rx = 0, ry = 0, rz = 0) {
    if (rx) g.rotateX(rx)
    if (rz) g.rotateZ(rz)
    if (ry) g.rotateY(ry)
    g.translate(x, y, z)
    const n = g.attributes.position.count
    const colors = new Float32Array(3 * n),
      color = new T.Color(c)
    for (let i = 0; i < n; i++) color.toArray(colors, 3 * i)
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i))
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    parts[lit ? 1 : 0].push(g)
  }
  const box = (c, x, y, z, w, h, d, r = 0, rz = 0, lit = false) =>
    add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z, lit, 0, 0, rz)
  const bead = (c, x, y, z, r, h = r, d = r, lit = false, rz = 0) =>
    add(new T.SphereGeometry(1, 9, 6).scale(r, h, d), c, x, y, z, lit, 0, 0, rz)
  const drum = (c, x, y, z, r, h, top = r, n = 12) => add(new T.CylinderGeometry(top, r, h, n), c, x, y, z)
  const ring = (c, x, y, z, r, b, rx = 0, arc = tau) =>
    add(new T.TorusGeometry(r, b, 5, 28, arc), c, x, y, z, false, rx)
  function line(c, a, b, r) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b)
    const axis = q.clone().sub(p)
    const stick = new T.CylinderGeometry(r, r, axis.length(), 7)
    stick.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    add(stick, c, ...p.lerp(q, 0.5).toArray())
  }
  function finish() {
    for (const [i, list] of parts.entries()) {
      if (!list.length) continue
      const material = i
        ? new T.MeshBasicMaterial({ vertexColors: true })
        : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.71 })
      const mesh = new T.Mesh(mergeGeometries(list), material)
      mesh.castShadow = mesh.receiveShadow = !i
      root.add(mesh)
      for (const g of list) g.dispose()
      list.length = 0
    }
  }
  return { root, add, box, bead, drum, ring, line, finish }
}

function star(r, n = 5, ratio = 0.49) {
  const shape = new T.Shape()
  for (let i = 0; i < 2 * n; i++) {
    const a = (i * PI) / n,
      p = i % 2 === 0 ? r : r * ratio
    if (!i) shape.moveTo(0, r)
    else shape.lineTo(p * sin(a), p * cos(a))
  }
  shape.closePath()
  return shape
}
function raised(shape, depth = 0.095) {
  return new T.ExtrudeGeometry(shape, {
    depth,
    bevelSegments: 1,
    bevelSize: 0.016,
    bevelThickness: 0.014,
    curveSegments: 14,
  })
}

function arch(b, x, y, z, r, foot, c, lit = false) {
  const path = new T.Shape()
  path.moveTo(-r, foot - y)
  path.lineTo(r, foot - y)
  path.absarc(0, 0, r, 0, PI, false)
  path.closePath()
  b.add(lit ? new T.ShapeGeometry(path, 18) : raised(path), c, x, y, z, lit)
}

function glass(b, x) {
  // Cut the fanlight into jewel-coloured rays. Dark tracery separates
  // the panes and contrasts with the warm eight-pointed star at the hub.
  const y = 4.06
  arch(b, x, y, 0.125, 1.436, 0.91, night)
  arch(b, x, y, 0.232, 1.18, 1.03, 0x20356b, true)
  for (const [r, z, w, c] of [
    [1.41, 0.203, 0.098, enamel],
    [1.27, 0.252, 0.063, gold],
    [1.16, 0.268, 0.039, mist],
  ]) {
    b.ring(c, x, y, z, r, w, 0, PI)
    for (const side of [-1, 1]) b.box(c, x + side * r, 2.55, z, 2 * w, 3.02, 2 * w)
  }
  const colors = [0xe58291, 0xfab96e, 0x6de6fc, 0x479ee9, 0x7d75d4, 0xee8fcf]
  for (let j = 0; j < 12; j++) {
    const a = (j * PI) / 12
    for (let k = 0; k < 2; k++) {
      const g = new T.RingGeometry(k ? 0.756 : 0.41, k ? 1.13 : 0.717, 5, 1, a + 0.017, PI / 12 - 0.034)
      b.add(g, colors[(j + 3 * k) % 6], x, y, 0.25, true)
    }
  }
  const panes = [0x318dde, 0x42b4d1, 0x4183df, 0x9d74d2, 0x3b81d3]
  for (let j = -2; j <= 2; j++) {
    const cx = x + j * 0.449
    b.box(panes[j + 2], cx, 2.551, 0.258, 0.397, 2.923, 0.027, 0, 0, true)
    for (let k = 0; k < 4; k++) {
      const h = 1.53 + k * 0.695
      const panel = new T.Shape([
        new T.Vector2(0, 0.303),
        new T.Vector2(0.174, 0),
        new T.Vector2(0, -0.303),
        new T.Vector2(-0.174, 0),
      ])
      b.add(
        new T.ShapeGeometry(panel),
        k === 0 ? 0x9d73c7 : (k + j) % 2 === 0 ? 0x7ddaea : 0x4775b9,
        cx,
        h,
        0.28,
        true,
      )
    }
  }
  b.box(gold, x, y, 0.312, 2.28, 0.075, 0.112)
  b.add(new T.CircleGeometry(0.493, 24), night, x, y, 0.388)
  b.ring(brass, x, y, 0.394, 0.49, 0.043)
  b.add(new T.ShapeGeometry(star(0.485, 8, 0.366)), 0xffea9e, x, y, 0.415, true)
  b.box(gold, x, 1.09, 0.32, 2.95, 0.122, 0.612, 0.036)
  b.box(enamel, x, 0.979, 0.274, 2.771, 0.153, 0.443, 0.029)
}

function walls(scene) {
  const plinth = batch(scene)
  for (const [y, w, h, c] of [
    [-1.02, 18.57, 0.364, night],
    [-0.803, 18.92, 0.134, brass],
    [-0.533, 18.655, 0.431, blue],
    [-0.339, 18.791, 0.093, gold],
    [-0.19, 18.88, 0.235, night],
    [-0.068, 18.78, 0.118, mahogany],
  ])
    plinth.box(c, 0, y, 0, w, h, w, 0.056)
  plinth.finish()
  const floor = new T.Mesh(
    new T.PlaneGeometry(18.2, 18.2),
    new T.MeshStandardMaterial({ map: parquet(), roughness: 0.68 }),
  )
  floor.rotation.x = -PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  for (const left of [false, true]) {
    const b = batch(scene, left ? -9 : 0, 0, left ? 0 : -9, left ? PI / 2 : 0)
    const sign = left ? -1 : 1
    b.box(blue, 0, 3.066, -0.163, 18.55, 6.195, 0.49, 0.068)
    b.box(indigo, 0, 0.512, 0.124, 18.1, 1.015, 0.233)
    for (let i = -7; i <= 7; i++) b.box(enamel, i * 1.15, 0.566, 0.25, 1.045, 0.62, 0.098, 0.031)
    for (const [h, w, d, c] of [
      [0.093, 0.18, 0.813, night],
      [0.18, 0.073, 0.768, brass],
      [0.951, 0.117, 0.72, gold],
      [5.73, 0.077, 0.459, gold],
      [5.897, 0.233, 0.68, indigo],
      [6.081, 0.123, 0.752, brass],
      [6.239, 0.245, 0.897, night],
      [6.38, 0.079, 0.82, blue],
      [6.426, 0.045, 0.227, gold],
    ])
      b.box(c, 0, h, -0.032, 18.85, w, d, 0.033)
    for (const j of [-8.94, -4.27, -1.04, 2.242, 8.94]) {
      const x = j * sign
      b.drum(indigo, x, 2.908, 0.21, 0.228, 5.718, 0.195)
      for (const h of [0.293, 0.664, 5.232, 5.56]) b.drum(gold, x, h, 0.21, 0.304, 0.093)
      b.drum(enamel, x, 5.724, 0.21, 0.294, 0.265, 0.377)
      b.drum(night, x, 0.32, 0.21, 0.435, 0.604, 0.311)
    }
    for (const x of [-2.65, 0.58]) glass(b, x * sign)
    // A slim border around the laid parquet, continuous along the cutaway.
    b.box(brass, 0, 0.01, 17.95, 18.38, 0.034, 0.097)
    b.box(night, 0, 0.01, 18.213, 18.6, 0.032, 0.409)
    b.box(gold, 0, 0.008, 18.294, 18.76, 0.043, 0.045)
    b.finish()
  }
}

function bow(b, x, y, z, scale) {
  for (const s of [-1, 1]) {
    b.bead(
      scarlet,
      x + 0.174 * s * scale,
      y + 0.049 * scale,
      z,
      0.225 * scale,
      0.146 * scale,
      0.116 * scale,
      false,
      s * 0.39,
    )
    b.box(
      wine,
      x + 0.116 * s * scale,
      y - 0.161 * scale,
      z - 0.041,
      0.111 * scale,
      0.356 * scale,
      0.057,
      0.02,
      s * 0.37,
    )
  }
  b.bead(0xff4944, x, y, z + 0.09, 0.103 * scale)
}

function doorway(scene) {
  const b = batch(scene, -9, 0, 5.74, PI / 2, 'window')
  arch(b, 0, 2.884, 0.241, 1.945, 0, night)
  arch(b, 0, 2.884, 0.359, 1.776, 0, enamel)
  arch(b, 0, 2.884, 0.477, 1.553, 0, mahogany)
  b.ring(gold, 0, 2.884, 0.508, 1.664, 0.097, 0, PI)
  for (const s of [-1, 1]) {
    b.box(gold, s * 1.664, 1.45, 0.508, 0.162, 2.9, 0.178)
    b.box(wine, s * 0.755, 1.711, 0.608, 1.399, 2.06, 0.159, 0.072)
    b.box(0xb33249, s * 0.753, 1.696, 0.704, 1.237, 1.904, 0.086, 0.037)
    b.box(brass, s * 0.167, 1.356, 0.781, 0.194, 0.446, 0.111, 0.039)
    b.bead(gold, s * 0.167, 1.362, 0.866, 0.094)
  }
  b.box(brass, 0, 1.69, 0.594, 0.055, 3.39, 0.091)
  for (let i = 0; i < 9; i++)
    b.add(
      new T.RingGeometry(0.863, 1.375, 5, 1, (i * PI) / 9 + 0.015, PI / 9 - 0.03),
      i % 2 ? 0xffce6f : cream,
      0,
      2.884,
      0.641,
      true,
    )
  b.ring(pine, 0, 2.626, 0.784, 0.588, 0.153)
  for (let j = 0; j < 16; j++) {
    const a = (tau * j) / 16
    b.bead(
      j % 2 ? pine : teal,
      0.588 * cos(a),
      2.626 + 0.588 * sin(a),
      0.829,
      0.16,
      0.25,
      0.178,
      false,
      a - 0.37,
    )
    if (j % 3 === 0) b.bead(gold, 0.586 * cos(a), 2.626 + 0.586 * sin(a), 1.007, 0.075)
  }
  bow(b, 0, 3.21, 1.055, 1.28)
  // Pin one spruce swag across the doorway.
  for (let i = -9; i <= 9; i++) {
    const a = i / 9,
      y = 4.747 + 0.644 * a * a
    b.bead(i % 2 ? pine : teal, a * 2.51, y, 0.53, 0.266, 0.184, 0.176, false, 0.52 * a)
    if (i % 3 === 0) b.bead(i % 2 ? gold : scarlet, a * 2.51, y - 0.057, 0.707, 0.103)
  }
  bow(b, 0, 4.835, 0.707, 1.24)
  b.box(night, 0, 0.027, 1.67, 3.34, 0.044, 1.593, 0.022)
  b.box(gold, 0, 0.047, 1.67, 3.188, 0.019, 1.448)
  b.box(blue, 0, 0.058, 1.67, 3.125, 0.019, 1.379)
  for (const s of [-1, 0, 1])
    b.add(
      new T.ShapeGeometry(star(s ? 0.197 : 0.421, 8, 0.39)),
      honey,
      s * 0.935,
      0.073,
      1.691,
      false,
      -PI / 2,
    )
  b.finish()
}

function pipeOrgan(scene) {
  const b = batch(scene, -5.818, 0, -5.818, PI / 4, 'organ')
  // Side towers frame a descending row of tuned pipes. The real openings,
  // lips and windchest remain legible when the perspective view turns.
  b.box(plum, 0, 2.56, -0.73, 5.969, 5.16, 0.548, 0.124)
  b.box(night, 0, 3.808, -0.432, 5.28, 4.73, 0.243, 0.091)
  b.box(mahogany, 0, 0.97, 0.048, 6.18, 1.84, 2.12, 0.111)
  for (const [y, h, w, d, c] of [
    [0.14, 0.275, 6.29, 2.36, plum],
    [0.309, 0.111, 6.31, 2.29, gold],
    [1.573, 0.104, 6.206, 2.22, brass],
    [1.746, 0.232, 6.422, 2.279, plum],
    [1.867, 0.082, 6.403, 2.308, gold],
  ])
    b.box(c, 0, y, 0.054, w, h, d, 0.041)
  for (let j = -9; j <= 9; j++) {
    const x = j * 0.284,
      a = Math.abs(j)
    const h = 4.325 + 0.197 * a + (a < 3 ? 1.28 - 0.593 * a : 0)
    const z = 0.034 + 0.233 * cos(j * 0.72)
    b.drum(a % 2 ? 0xf2ac4b : 0xffdb89, x, (h + 2.17) / 2, z, 0.132, h - 2.17)
    b.drum(brass, x, 2.052, z, 0.044, 0.369, 0.132)
    b.drum(brass, x, h, z, 0.146, 0.093)
    b.drum(night, x, h + 0.052, z, 0.105, 0.016)
    b.box(brass, x, 2.706, z + 0.136, 0.186, 0.193, 0.049)
    b.box(plum, x, 2.752, z + 0.168, 0.163, 0.084, 0.027)
  }
  for (const s of [-1, 1]) {
    const x = s * 2.956
    b.drum(mahogany, x, 3.597, 0.155, 0.294, 4.31)
    for (const y of [1.87, 2.11, 5.23, 5.647]) b.drum(gold, x, y, 0.155, 0.353, 0.119)
    b.drum(plum, x, 5.464, 0.155, 0.288, 0.331, 0.393)
    b.bead(gold, x, 5.904, 0.155, 0.164, 0.281, 0.16)
    b.box(night, 2.401 * s, 0.921, 1.15, 0.992, 0.985, 0.145, 0.052)
    b.add(raised(star(0.322)), gold, 2.401 * s, 0.93, 1.214)
    b.box(plum, s * 1.961, 1.393, 1.458, 0.212, 0.372, 0.783, 0.063)
  }
  b.box(mahogany, 0, 6.173, -0.52, 5.564, 0.175, 0.795, 0.046)
  b.box(gold, 0, 6.284, -0.518, 5.664, 0.079, 0.864, 0.035)
  for (const side of [-1, 1]) {
    b.bead(gold, side * 2.512, 6.426, -0.514, 0.127)
    b.line(brass, [side * 0.32, 6.432, -0.41], [side * 1.713, 6.282, -0.41], 0.055)
  }
  b.add(raised(star(0.821)), gold, 0, 6.046, -0.04)
  b.add(new T.ShapeGeometry(star(0.635)), 0xffef97, 0, 6.046, 0.104, true)
  b.box(plum, 0, 1.219, 1.373, 4.18, 0.184, 1.103, 0.051)
  b.box(gold, 0, 1.257, 1.91, 4.125, 0.059, 0.047)
  for (let j = -5; j <= 5; j++)
    b.box(j % 2 ? brass : 0xd98839, j * 0.21, 0.181, 1.371, 0.113, 0.108, 0.536, 0.027)
  const naturals = new T.InstancedMesh(
    new T.BoxGeometry(0.182, 0.126, 0.789),
    new T.MeshStandardMaterial({ roughness: 0.65 }),
    19,
  )
  const trills = new T.InstancedMesh(new T.SphereGeometry(0.094, 9, 6), new T.MeshBasicMaterial(), 19)
  naturals.castShadow = naturals.receiveShadow = true
  naturals.frustumCulled = trills.frustumCulled = false
  b.root.add(naturals, trills)
  for (let j = 0; j < 19; j++) {
    if (j < 18 && j % 7 !== 2 && j % 7 !== 6)
      b.box(night, (j - 8.5) * 0.194, 1.467, 1.268, 0.115, 0.149, 0.477, 0.018)
    trills.setMatrixAt(j, new T.Matrix4().makeTranslation((j - 9) * 0.283, 2.053, 0.657))
  }
  b.finish()
  const matrix = new T.Matrix4()
  const normal = new T.Color(cream),
    bright = new T.Color(0xff9c29),
    idle = new T.Color(0x87512d)
  // The natural keys span middle C through G6. Read the audio beat, so
  // lightly loaded and slow devices both depress the currently sounding key.
  const notes = carol.map(
    (midi) => 7 * Math.floor((midi - 60) / 12) + [0, 2, 4, 5, 7, 9, 11].indexOf(midi % 12),
  )
  let last
  return (game) => {
    const time = game.tour?.melody || 0
    const beat = game.tour?.lastBeat ?? Math.floor((8 - time) * 3)
    const hit = time > 0 ? notes[beat % notes.length] : -1
    if (last === hit) return
    last = hit
    for (let i = 0; i < 19; i++) {
      const down = i === hit
      matrix.makeRotationX(down ? 0.127 : 0).setPosition((i - 9) * 0.194, down ? 1.321 : 1.372, 1.475)
      naturals.setMatrixAt(i, matrix)
      naturals.setColorAt(i, down ? bright : normal)
      trills.setColorAt(i, down ? normal : idle)
    }
    naturals.instanceColor.needsUpdate =
      naturals.instanceMatrix.needsUpdate =
      trills.instanceColor.needsUpdate =
        true
  }
}

function dressingRoom(scene) {
  const b = batch(scene, 5.69, 0, -7.638, 0, 'costume')
  // Brass wardrobe rail and fluted theatre valance above two velvet gowns.
  b.box(plum, 0, 2.46, -0.589, 5.569, 4.712, 0.389, 0.104)
  b.box(mahogany, 0, 2.56, -0.309, 5.138, 4.176, 0.219, 0.052)
  for (const [c, y, w, h] of [
    [plum, 0.17, 5.422, 0.336],
    [brass, 0.39, 5.547, 0.119],
    [gold, 4.461, 5.579, 0.139],
    [plum, 4.69, 5.772, 0.379],
  ]) {
    b.box(c, 0, y, 0, w, h, 1.932, 0.056)
  }
  for (const x of [-2.56, 0.505, 2.56]) {
    b.box(plum, x, 2.45, 0.053, 0.212, 4.382, 1.669, 0.073)
    b.box(gold, x, 2.464, 0.886, 0.067, 4.192, 0.069, 0.027)
  }
  b.line(gold, [-2.574, 3.898, 0.254], [0.485, 3.898, 0.254], 0.064)
  for (const [x, c, accent] of [
    [-1.719, scarlet, cream],
    [-0.381, 0x039c89, gold],
  ]) {
    b.ring(brass, x, 3.839, 0.268, 0.125, 0.035)
    b.line(brass, [x, 3.718, 0.268], [x, 3.491, 0.268], 0.026)
    b.drum(c, x, 2.849, 0.268, 0.224, 0.881, 0.424)
    b.drum(c, x, 1.808, 0.268, 0.627, 1.365, 0.235)
    b.drum(accent, x, 1.186, 0.268, 0.659, 0.194, 0.621)
    b.drum(gold, x, 2.447, 0.268, 0.267, 0.139, 0.233)
    for (const a of [-1, 1]) {
      b.bead(c, x + a * 0.394, 3.064, 0.27, 0.196, 0.294, 0.18, false, a * 0.29)
      b.bead(accent, x + a * 0.161, 3.261, 0.472, 0.171, 0.118, 0.107, false, a * 0.488)
    }
    b.bead(gold, x, 3.168, 0.546, 0.068)
  }
  for (const s of [-1, 1]) {
    b.bead(s === 1 ? wine : scarlet, -1.075 + s * 0.684, 4.329, 0.897, 0.834, 0.294, 0.189)
  }
  bow(b, -1.03, 4.292, 1.032, 1.248)
  b.box(gold, 0, 4.891, 0.038, 5.681, 0.067, 1.826, 0.021)
  b.box(mahogany, 0, 4.932, 0.023, 5.471, 0.061, 1.677, 0.022)
  // Curved mirror, dressing bulbs, perfume bottles and a padded stool.
  const m = 1.527
  b.bead(gold, m, 2.927, 0.318, 0.846, 1.288, 0.108)
  b.bead(0x4b769b, m, 2.927, 0.402, 0.769, 1.193, 0.111)
  b.bead(0x9bd7eb, m, 2.984, 0.429, 0.708, 1.096, 0.108)
  for (const [i, w] of [
    [0, 0.139],
    [1, 0.052],
  ])
    b.box(0xd9f6ff, m - 0.218 + i * 0.165, 3.057 - 0.17 * i, 0.546, w, 1.157, 0.025, 0, -0.441)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    b.bead(0xffed9d, m + 0.82 * sin(a), 2.927 + 1.251 * cos(a), 0.474, 0.083, 0.083, 0.083, true)
  }
  b.box(0x5a2941, m, 0.947, 0.427, 1.848, 1.125, 1.144, 0.051)
  b.box(gold, m, 1.515, 0.496, 1.942, 0.128, 1.329, 0.035)
  for (const x of [m - 0.572, m + 0.624]) {
    b.bead(x < m ? 0xef7a99 : mist, x, 1.75, 0.817, 0.114, 0.182, 0.113)
    b.drum(gold, x, 1.971, 0.817, 0.086, 0.154)
  }
  b.drum(brass, m, 0.119, 1.872, 0.483, 0.187, 0.232)
  b.drum(gold, m, 0.457, 1.872, 0.114, 0.587)
  b.drum(plum, m, 0.759, 1.872, 0.471, 0.132)
  b.bead(scarlet, m, 0.862, 1.872, 0.574, 0.175, 0.574)
  b.finish()
}

function bench(b) {
  for (const x of [-1.77, 1.77]) {
    for (const z of [-0.47, 0.47]) b.drum(brass, x, 0.231, z, 0.102, 0.522, 0.166)
    b.bead(gold, x, 0.946, 0.044, 0.126, 0.144, 0.657)
    b.box(wine, x, 0.833, 0.024, 0.237, 0.377, 1.462, 0.098)
  }
  b.box(plum, 0, 0.476, 0, 3.879, 0.26, 1.493, 0.125)
  b.box(gold, 0, 0.627, 0, 3.791, 0.063, 1.432, 0.029)
  b.box(wine, 0, 1.18, -0.564, 3.669, 1.217, 0.38, 0.19)
  b.box(scarlet, 0, 1.244, -0.39, 3.182, 0.913, 0.276, 0.137)
  for (let j = -2; j <= 2; j++) b.bead(gold, 0.548 * j, 1.21, -0.257, 0.065)
  b.box(0xe13755, 0, 0.799, 0.133, 3.296, 0.398, 1.19, 0.194)
  b.finish()
}

function chandelier(b) {
  // A curved bracket carries the cluster, so the cutaway needs no ceiling.
  const h = 4.642,
    z = 2.289
  b.box(night, 0, 5.563, 0.318, 0.427, 1.303, 0.432, 0.067)
  b.line(brass, [0, 5.352, 0.408], [0, 6.122, 1.311], 0.057)
  b.line(gold, [0, 6.122, 0.318], [0, 6.122, z], 0.074)
  b.bead(gold, 0, 6.122, z, 0.104)
  b.line(brass, [0, 6.122, z], [0, h, z], 0.068)
  b.drum(gold, 0, h + 0.865, z, 0.327, 0.315, 0.106)
  b.drum(brass, 0, h - 0.094, z, 0.116, 0.447, 0.581)
  b.ring(gold, 0, h, z, 0.978, 0.079, PI / 2)
  b.ring(brass, 0, h - 0.133, z, 0.959, 0.047, PI / 2)
  b.bead(0xffc04c, 0, h - 0.322, z, 0.145, 0.192, 0.145)
  b.bead(0xffefaa, 0, h - 0.599, z, 0.142, 0.214, 0.142, true)
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4
    const x = 0.974 * cos(a),
      u = 0.974 * sin(a)
    if (j % 2 === 0) {
      b.line(brass, [0, h + 0.83, z], [x, h, z + u], 0.038)
      b.line(gold, [0, h, z], [x, h, z + u], 0.046)
    }
    b.drum(brass, x, h + 0.094, z + u, 0.097, 0.166, 0.197)
    b.bead(0xffdf77, x, h + 0.368, z + u, 0.139, 0.214, 0.139, true)
    b.bead(0xffffcc, x + 0.013, h + 0.412, z + u + 0.021, 0.108, 0.171, 0.115, true)
    b.line(gold, [x, h - 0.093, z + u], [x, h - 0.326, z + u], 0.022)
    b.add(new T.OctahedronGeometry(1).scale(0.113, 0.227, 0.113), cream, x, h - 0.411, z + u)
  }
  b.finish()
}

function danceFloor(scene, halo) {
  const b = batch(scene, 0.6, 0, 0.6)
  const disk = (c, r, y) => b.drum(c, 0, y * 0.5, 0, r, y, r, 80)
  disk(brass, 4.658, 0.012)
  disk(night, 4.563, 0.017)
  disk(gold, 4.215, 0.023)
  disk(indigo, 4.168, 0.03)
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24
    b.add(
      new T.RingGeometry(1.529, 4.114, 4, 1, a + 0.004, tau / 24 - 0.008),
      i % 2 ? 0x386396 : 0x396daa,
      0,
      0.037,
      0,
      false,
      -PI / 2,
    )
    b.add(
      new T.RingGeometry(4.273, 4.485, 4, 1, a + 0.041, tau / 24 - 0.041),
      i % 2 ? gold : mist,
      0,
      0.036,
      0,
      false,
      -PI / 2,
    )
  }
  for (const [r, ratio, c, y, angle] of [
    [3.971, 0.431, mist, 0.042, PI / 8],
    [3.526, 0.427, blue, 0.048, PI / 8],
    [3.975, 0.456, gold, 0.053, 0],
    [3.681, 0.442, night, 0.058, 0],
    [3.469, 0.442, enamel, 0.062, 0],
  ]) {
    b.add(new T.ShapeGeometry(star(r, 8, ratio)), c, 0, y, 0, false, -PI / 2, angle)
  }
  b.finish()
  const center = batch(scene, 0.6, 0, 0.6, 0, 'dance')
  center.drum(brass, 0, 0.035, 0, 1.493, 0.071, 1.493, 48)
  center.drum(night, 0, 0.041, 0, 1.399, 0.081, 1.399, 48)
  center.add(new T.ShapeGeometry(star(1.321, 8, 0.514)), gold, 0, 0.087, 0, false, -PI / 2)
  center.add(new T.ShapeGeometry(star(0.986, 8, 0.438)), honey, 0, 0.094, 0, true, -PI / 2)
  center.finish()

  // Moving reflected spots follow the dance rhythm. Keep the rays off the
  // character picker so a dancer in front of the lens is always clickable.
  const lights = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    16,
  )
  lights.raycast = () => {}
  lights.frustumCulled = false
  center.root.add(lights)
  const matrix = new T.Matrix4()
  const colors = [0xffb228, 0x35d6ff, 0xff5a91, 0x6ffbd7]
  for (let i = 0; i < 16; i++) lights.setColorAt(i, new T.Color(colors[i % 4]))
  const band = new T.InstancedMesh(new T.SphereGeometry(0.064, 6, 4), new T.MeshBasicMaterial(), 24)
  band.raycast = () => {}
  band.frustumCulled = false
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24 + 0.022
    band.setMatrixAt(i, matrix.makeTranslation(4.38 * cos(a), 0.052, -4.38 * sin(a)))
  }
  center.root.add(band)
  const tint = new T.Color()
  let last
  return (game) => {
    const dance = !!game.tour?.dancing
    if (!dance && last === false) return
    last = dance
    lights.visible = dance
    const t = game.t
    if (dance) {
      for (let i = 0; i < 16; i++) {
        const a = (i * PI) / 4 + (i < 8 ? 0.851 : -0.742) * t
        const r = 3.435 + 0.514 * sin(a * 3 + 1.231 * t) - (i < 8 ? 1.54 : 0)
        const w = 2.5 + 0.733 * cos(i + 6 * t)
        lights.setMatrixAt(i, matrix.makeScale(w, 1, w).setPosition(r * sin(a), 0.124, r * cos(a)))
      }
      lights.instanceMatrix.needsUpdate = true
    }
    for (let j = 0; j < 24; j++) {
      tint.setHex(dance ? colors[(j + Math.floor(t * 2)) % 4] : honey)
      if (dance) tint.multiplyScalar(1.196 + 0.682 * sin(4.6 * t + j))
      band.setColorAt(j, tint)
    }
    band.instanceColor.needsUpdate = true
  }
}

function lighting(scene, halo) {
  const key = new T.DirectionalLight(0xffe2c3, 1.771)
  key.position.set(5, 16, 9)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.bias = -0.00026
  key.shadow.normalBias = 0.031
  Object.assign(key.shadow.camera, { left: -16, right: 16, bottom: -16, top: 16, near: 0.1, far: 48 })
  key.shadow.camera.updateProjectionMatrix()
  const rim = new T.DirectionalLight(0x98c4fc, 0.961)
  rim.position.set(-5, 7, -7)
  scene.add(key, rim, new T.HemisphereLight(0xfff1db, 0xa785b9, 1.146))
  const glow = new T.SpriteMaterial({
    map: halo,
    color: 0xffb039,
    opacity: 0.576,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  for (const left of [true, false]) {
    const x = left ? -6.72 : 2.242,
      z = left ? 2.242 : -6.72
    const spill = new T.PointLight(0xffb24a, 16, 7.4, 1.69)
    spill.position.set(x, 4.192, z)
    const sprite = new T.Sprite(glow)
    sprite.position.set(x, 4.795, z)
    sprite.scale.setScalar(4.26)
    sprite.raycast = () => {}
    scene.add(spill, sprite)
  }
  const glassSpill = new T.MeshBasicMaterial({
    map: halo,
    color: 0x64baff,
    opacity: 0.53,
    depthWrite: false,
    blending: T.AdditiveBlending,
    transparent: true,
  })
  for (const side of [true, false]) {
    const spill = new T.Mesh(new T.PlaneGeometry(5.44, 4.25), glassSpill)
    spill.rotation.set(-PI / 2, side ? PI / 2 : 0, 0, 'YXZ')
    spill.position.set(side ? -7.184 : -1.124, 0.033, side ? -1.124 : -7.184)
    spill.raycast = () => {}
    scene.add(spill)
  }
  const shadows = new T.MeshBasicMaterial({
    map: halo,
    color: 0x180e2c,
    opacity: 0.86,
    transparent: true,
    depthWrite: false,
  })
  for (const [x, z, w, h, yaw] of [
    [-5.52, -5.52, 10, 5.937, PI / 4],
    [5.689, -7.193, 8.199, 4.611, 0],
    [-7.36, 0.125, 3.833, 6.44, 0],
    [7.38, 1.408, 3.784, 6.53, 0],
    [7.21, -5.72, 1.947, 1.947, 0],
  ]) {
    const shadow = new T.Mesh(new T.PlaneGeometry(w, h), shadows)
    shadow.rotation.set(-PI / 2, yaw, 0, 'YXZ')
    shadow.position.set(x, 0.027, z)
    shadow.raycast = () => {}
    scene.add(shadow)
  }
}

export function makeHall(scene) {
  const halo = haloTexture()
  lighting(scene, halo)
  walls(scene)
  doorway(scene)
  dressingRoom(scene)
  bench(batch(scene, -7.357, 0, 0.125, PI / 2))
  bench(batch(scene, 7.383, 0, 1.408, -PI / 2))
  chandelier(batch(scene, -9, 0, 2.242, PI / 2))
  chandelier(batch(scene, 2.242, 0, -9))
  const organ = pipeOrgan(scene)
  const dance = danceFloor(scene, halo)
  const spots = [
    { id: 'window', name: '走出礼堂', at: [-8.46, 5.74], stand: [-6.94, 5.74], height: 2.21 },
    { id: 'costume', name: '试穿礼服', at: [5.8, -7.1], stand: [5.8, -4.55], height: 2.33 },
    { id: 'organ', name: '演奏风琴', at: [-5.5, -5.5], stand: [-3.77, -3.77], height: 3.3 },
    { id: 'dance', name: '开启舞会', at: [0.6, 0.6], stand: [1.04, 1.04], height: 0.14 },
  ]
  const blocks = [
    [-9, -9, -8.313, 9],
    [-9, -9, 9, -8.313],
    [-9, 3.87, -8.045, 7.576],
    [-8.156, -1.84, -6.561, 2.085],
    [6.602, -0.587, 8.152, 3.411],
    [2.879, -8.821, 8.516, -6.571],
    [6.601, -6.475, 7.821, -5.125],
    [-9, -9, -4.512, -4.512],
    [-8.381, -5.349, -5.046, -3.285],
    [-5.349, -8.381, -3.285, -5.046],
    [-7.849, -4.117, -6.14, -2.756],
    [-4.117, -7.849, -2.756, -6.14],
    [-6.574, -6.574, -4.368, -4.368],
  ]
  return {
    spots,
    blocks,
    update(game) {
      organ(game)
      dance(game)
    },
  }
}
