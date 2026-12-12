import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const red = 0xcf1327,
  velvet = 0x8e0b20,
  gold = 0xffbe38,
  lightGold = 0xffe08b
const fur = 0xfff4df,
  pine = 0x04745b,
  coal = 0x22141e
const v = (x, y, z) => new THREE.Vector3(x, y, z)

// Bake the small sculpted parts of each joint into a single vertex-colored mesh.
function sculpt(parent, material) {
  const pieces = []
  function add(shape, color) {
    const tint = new THREE.Color(color)
    const count = shape.attributes.position.count
    const rgb = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) tint.toArray(rgb, i * 3)
    shape.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
    shape.deleteAttribute('uv')
    if (!shape.index) shape.setIndex(Array.from({ length: count }, (_, i) => i))
    pieces.push(shape)
  }
  function ball(c, x, y, z, w, h = w, d = w, angle = 0) {
    const sides = Math.max(w, h, d) > 0.26 ? 16 : 9
    add(
      new THREE.SphereGeometry(1, sides, Math.ceil(sides / 2))
        .scale(w, h, d)
        .rotateZ(angle)
        .translate(x, y, z),
      c,
    )
  }
  function box(c, x, y, z, w, h, d) {
    add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c)
  }
  function line(c, radius, ...points) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => v(...p)))
    add(new THREE.TubeGeometry(path, (points.length - 1) * 5, radius, 6), c)
  }
  function rod(c, bottom, top, start, end) {
    const a = v(...start),
      b = v(...end),
      center = a.clone().lerp(b, 0.5)
    const rotation = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize())
    add(
      new THREE.CylinderGeometry(top, bottom, a.distanceTo(b), 8)
        .applyQuaternion(rotation)
        .translate(...center.toArray()),
      c,
    )
  }
  function finish() {
    const mesh = new THREE.Mesh(mergeGeometries(pieces), material)
    pieces.forEach((p) => p.dispose())
    pieces.length = 0
    parent.add(mesh)
    return mesh
  }
  return { add, ball, box, rod, line, finish }
}

function carriage(parent, material) {
  const { add, ball, box, line, finish } = sculpt(parent, material)
  const body = new THREE.Shape()
  body.moveTo(-5.67, 0.56)
  body.bezierCurveTo(-4.42, 0.59, -4.37, -0.05, -3.04, -0.09)
  body.bezierCurveTo(-2.4, -0.12, -2.18, 0.09, -2.02, 0.34)
  body.bezierCurveTo(-1.83, 0.56, -1.57, 0.4, -1.66, 0.15)
  body.bezierCurveTo(-1.76, -0.49, -2, -0.77, -2.7, -0.77)
  body.lineTo(-4.5, -0.77)
  body.bezierCurveTo(-5.25, -0.77, -5.26, 0.26, -5.67, 0.56)
  const settings = { depth: 0.92, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 2 }
  add(new THREE.ExtrudeGeometry(body, settings).translate(0, 0, -0.46), red)
  // Side filigree, gilded runners and their curved supports.
  for (const side of [-1, 1]) {
    const z = 0.534 * side
    line(
      gold,
      0.052,
      [-5.7, 0.56, z],
      [-5.18, 0.52, z],
      [-4.05, 0.05, z],
      [-3.05, -0.08, z],
      [-2.35, 0.04, z],
      [-1.92, 0.42, z],
      [-1.68, 0.36, z],
      [-1.7, 0.2, z],
      [-1.8, 0.25, z],
    )
    line(
      gold,
      0.035,
      [-5.64, 0.54, z],
      [-5.27, 0.04, z],
      [-4.89, -0.59, z],
      [-4.39, -0.77, z],
      [-2.6, -0.77, z],
      [-1.94, -0.52, z],
      [-1.62, 0.24, z],
    )
    line(
      lightGold,
      0.02,
      [-4.73, -0.25, z],
      [-4.61, -0.16, z],
      [-4.79, -0.054, z],
      [-4.91, -0.2, z],
      [-4.64, -0.43, z],
      [-4.04, -0.39, z],
      [-3.7, -0.54, z],
    )
    line(
      lightGold,
      0.02,
      [-2.35, -0.236, z],
      [-2.256, -0.17, z],
      [-2.153, -0.26, z],
      [-2.257, -0.416, z],
      [-2.72, -0.407, z],
      [-2.97, -0.54, z],
    )
    for (let i = 0; i < 4; i++) {
      const dx = Math.cos((i * Math.PI) / 4) * 0.21,
        dy = Math.sin((i * Math.PI) / 4) * 0.21
      line(lightGold, 0.018, [-3.33 - dx, -0.405 - dy, z], [-3.33 + dx, -0.405 + dy, z])
      for (const sign of [-1, 1]) ball(lightGold, -3.33 + dx * sign, -0.405 + dy * sign, z, 0.03)
    }
    for (const x of [-4.4, -2.57]) {
      line(gold, 0.043, [x, -0.73, z], [x - 0.04, -0.96, z], [x - 0.33, -1.19, z])
      line(gold, 0.04, [x - 0.03, -0.96, z], [x + 0.21, -1.1, z], [x + 0.48, -1.19, z])
    }
    line(
      gold,
      0.057,
      [-5.27, -1.06, z],
      [-5, -1.19, z],
      [-4.34, -1.21, z],
      [-2.31, -1.21, z],
      [-1.65, -1.04, z],
      [-1.43, -0.7, z],
      [-1.58, -0.6, z],
      [-1.64, -0.7, z],
    )
    for (const x of [-5.66, -1.76]) ball(lightGold, x, x < -3 ? 0.56 : 0.24, z, 0.087)
  }
  // The cinched sack and three ribboned parcels.
  ball(velvet, -4.54, 0.51, -0.13, 0.69, 0.69, 0.56, -0.2)
  ball(velvet, -4.82, 1.27, -0.1, 0.25, 0.21, 0.26, 0.34)
  ball(gold, -4.75, 1.11, -0.11, 0.22, 0.06, 0.23, 0.34)
  function present(x, y, z, w, h, c, ribbon) {
    box(c, x, y, z, w, h, w)
    box(ribbon, x, y, z, w * 0.19, h + 0.02, w + 0.02)
    box(ribbon, x, y, z, w + 0.02, h * 0.16, w + 0.02)
    for (const s of [-1, 1])
      ball(ribbon, x + s * w * 0.14, y + h / 2 + 0.04, z, w * 0.195, 0.061, 0.065, s * 0.49)
  }
  present(-4.12, 0.38, 0.21, 0.51, 0.6, pine, gold)
  present(-4.07, 0.92, 0.17, 0.38, 0.34, gold, red)
  present(-4.69, 0.57, 0.24, 0.46, 0.38, 0x1879ae, fur)
  finish()
}

function santa(parent, material) {
  const { add, ball, line, finish } = sculpt(parent, material)
  const skin = 0xffaf7b
  ball(red, -3.28, 0.37, 0, 0.62, 0.63, 0.5)
  ball(coal, -3.24, 0.16, 0.01, 0.64, 0.139, 0.51)
  ball(gold, -2.95, 0.16, 0.445, 0.14, 0.116, 0.04)
  line(red, 0.18, [-2.99, 0.54, -0.16], [-2.69, 0.34, -0.23], [-2.36, 0.46, -0.16])
  ball(fur, -2.39, 0.45, -0.16, 0.119, 0.193, 0.193, 0.35)
  ball(pine, -2.24, 0.49, -0.17, 0.165, 0.14, 0.143)
  ball(skin, -3.12, 1.19, 0, 0.426, 0.41, 0.415)
  ball(fur, -3.34, 1, -0.11, 0.35, 0.37, 0.4)
  ball(fur, -2.98, 0.89, 0.245, 0.47, 0.35, 0.295)
  ball(fur, -3.04, 0.695, 0.25, 0.34, 0.268, 0.263)
  for (let i = 0; i < 6; i++) {
    const a = 0.25 + i * 0.486
    ball(
      fur,
      -3.13 + 0.375 * Math.cos(a),
      0.96 + Math.sin(a) * 0.075,
      0.36 * Math.sin(a),
      0.144,
      0.192,
      0.135,
    )
  }
  ball(skin, -3.46, 1.165, 0.19, 0.108)
  for (const a of [0.35, 1.35]) {
    const x = -3.12 + 0.428 * Math.cos(a),
      z = 0.42 * Math.sin(a)
    ball(coal, x, 1.24, z, 0.048, 0.065, 0.042)
    add(
      new THREE.TorusGeometry(0.098, 0.011, 5, 18)
        .rotateY(Math.PI / 2 - a)
        .translate(x + 0.058 * Math.cos(a), 1.204, z + 0.067 * Math.sin(a)),
      gold,
    )
    ball(fur, x + 0.016, 1.266, z + 0.035, 0.015)
    ball(fur, x - 0.019, 1.338, z - 0.012, 0.076, 0.032, 0.065, 0.15)
  }
  line(gold, 0.011, [-2.914, 1.199, 0.463], [-2.791, 1.246, 0.382], [-2.693, 1.199, 0.255])
  ball(0xf57b60, -3.185, 1.136, 0.394, 0.101, 0.063, 0.04)
  ball(coal, -2.828, 0.951, 0.454, 0.084, 0.08, 0.048)
  ball(fur, -2.839, 1.024, 0.47, 0.181, 0.084, 0.072, 0.22)
  ball(fur, -2.678, 1.039, 0.295, 0.09, 0.085, 0.14, -0.18)
  ball(0xff8860, -2.786, 1.119, 0.366, 0.119, 0.109, 0.132)
  ball(red, -3.26, 1.57, -0.017, 0.444, 0.321, 0.397, 0.23)
  line(red, 0.116, [-3.36, 1.733, 0], [-3.625, 1.79, 0], [-3.77, 1.508, 0])
  ball(fur, -3.169, 1.444, 0, 0.503, 0.134, 0.457, 0.067)
  ball(fur, -3.79, 1.45, 0.01, 0.148)
  finish()
  const arm = new THREE.Group()
  arm.position.set(-3.52, 0.52, 0.394)
  const wave = sculpt(arm, material)
  wave.line(red, 0.169, [0.045, -0.055, -0.02], [-0.16, 0.131, 0.066], [-0.15, 0.334, 0.066])
  wave.ball(fur, -0.15, 0.354, 0.05, 0.198, 0.106, 0.192)
  wave.ball(pine, -0.145, 0.577, 0.07, 0.148, 0.194, 0.131)
  wave.ball(pine, -0.016, 0.536, 0.088, 0.082, 0.092, 0.073)
  wave.finish()
  parent.add(arm)
  return (t) => {
    arm.rotation.z = 0.18 + 0.415 * Math.sin(t * 5)
  }
}

function reindeer(parent, material, lead) {
  const deer = new THREE.Group()
  deer.position.set(lead ? 3.74 : 0.29, lead ? 0.15 : 0, 0)
  parent.add(deer)
  const { ball, rod, line, finish } = sculpt(deer, material)
  const coat = lead ? 0xb55827 : 0x98502c,
    biscuit = 0xf1a553,
    ivory = 0xffdfaa
  const dark = 0x572a18,
    antler = 0xd2914b
  ball(coat, -0.04, -0.15, 0, 0.819, 0.404, 0.354, 0.036)
  ball(biscuit, -0.06, -0.331, 0, 0.629, 0.245, 0.328)
  ball(coat, 0.41, -0.039, 0, 0.377, 0.47, 0.355, -0.376)
  ball(coat, 0.609, 0.353, 0, 0.299, 0.596, 0.284, -0.43)
  ball(ivory, 0.747, 0.265, 0, 0.242, 0.541, 0.247, -0.35)
  ball(ivory, -0.895, 0.095, 0, 0.216, 0.095, 0.108, -0.739)
  ball(coat, -0.871, 0.137, 0, 0.216, 0.071, 0.097, -0.658)
  ball(coat, 0.926, 0.788, 0, 0.431, 0.391, 0.364)
  ball(biscuit, 1.103, 0.743, 0, 0.335, 0.268, 0.322)
  ball(ivory, 1.282, 0.653, 0, 0.283, 0.197, 0.262)
  ball(lead ? 0xff180e : coal, 1.521, 0.749, 0, 0.152, 0.134, 0.159)
  ball(fur, 1.554, 0.818, 0.118, 0.032)
  ball(red, 0.567, 0.246, 0, 0.36, 0.101, 0.329, -0.412)
  ball(gold, 0.91, 0.073, 0.02, 0.114)
  for (const s of [-1, 1]) {
    const z = 0.215 * s
    ball(coat, 0.544, 1.003, z, 0.263, 0.108, 0.126, -0.531)
    ball(biscuit, 0.543, 1.021, 0.29 * s, 0.182, 0.064, 0.063, -0.531)
    ball(coal, 1.128, 0.858, 0.31 * s, 0.072, 0.089, 0.059)
    ball(fur, 1.153, 0.891, 0.361 * s, 0.025)
    ball(0xe67951, 1.066, 0.718, 0.345 * s, 0.08, 0.047, 0.026)
    line(dark, 0.014, [1.25, 0.6, 0.26 * s], [1.317, 0.562, 0.229 * s], [1.444, 0.586, 0.19 * s])
    // Branching antlers swept back into the wind.
    const offset = s === 1 ? 0.055 : -0.166
    const crown = (x, y) => [x + offset, y, z * 1.15]
    line(antler, 0.049, [0.786, 1.03, z], crown(0.584, 1.37), crown(0.274, 1.503), crown(0.098, 1.707))
    rod(antler, 0.05, 0.014, crown(0.103, 1.697), crown(0.063, 1.907))
    rod(antler, 0.047, 0.011, crown(0.31, 1.478), crown(0.334, 1.811))
    rod(antler, 0.043, 0.012, crown(0.584, 1.356), crown(0.652, 1.65))
    line(antler, 0.04, crown(0.147, 1.63), crown(-0.09, 1.697), crown(-0.182, 1.805))
    line(
      red,
      0.061,
      [-0.15, 0.249, 0],
      [-0.159, 0.166, 0.25 * s],
      [-0.204, -0.128, 0.351 * s],
      [-0.231, -0.419, 0.234 * s],
      [-0.246, -0.523, 0],
    )
    ball(gold, -0.202, -0.109, 0.379 * s, 0.084)
    ball(gold, 0.61, 0.212, 0.325 * s, 0.066)
    for (let i = 0; i < 3; i++) {
      ball(ivory, -0.573 + 0.116 * i, 0.008 + (i % 2) * 0.063, (0.24 + 0.027 * i) * s, 0.035)
    }
  }
  finish()
  const legs = []
  for (const side of [-1, 1]) {
    for (const front of [false, true]) {
      const thigh = new THREE.Group(),
        shin = new THREE.Group()
      thigh.position.set(front ? 0.439 : -0.539, -0.273, side * 0.211)
      shin.position.set(0, -0.475, 0)
      thigh.add(shin)
      deer.add(thigh)
      const upper = sculpt(thigh, material)
      upper.ball(coat, 0, -0.049, 0, front ? 0.145 : 0.223, 0.282, 0.152)
      upper.rod(coat, 0.133, 0.08, [0, -0.055, 0], [0, -0.482, 0])
      upper.ball(coat, 0, -0.477, 0, 0.085)
      upper.finish()
      const lower = sculpt(shin, material)
      lower.rod(biscuit, 0.08, 0.059, [0, 0, 0], [0, -0.365, 0])
      lower.rod(ivory, 0.071, 0.077, [0, -0.356, 0], [0, -0.436, 0])
      lower.ball(coal, 0.029, -0.475, 0, 0.109, 0.106, 0.089, 0.518)
      lower.finish()
      legs.push({ thigh, shin, front, side })
    }
  }
  if (lead) {
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.147, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xff3722 }),
    )
    nose.position.set(1.538, 0.757, 0)
    deer.add(nose)
    // A radial falloff makes the nose legible against the starry sky even at distance.
    const pixels = new Uint8Array(32 * 32 * 4)
    for (let i = 0; i < 32 * 32; i++) {
      const r = Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 16
      pixels.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 2], i * 4)
    }
    const map = new THREE.DataTexture(pixels, 32, 32)
    map.magFilter = THREE.LinearFilter
    map.needsUpdate = true
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color: 0xff3517,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    )
    glow.position.set(1.538, 0.757, 0.17)
    glow.scale.setScalar(1.05)
    deer.add(glow)
  }
  return (t) => {
    const phase = 6.9 * t + (lead ? 0 : 1.12)
    deer.position.y = (lead ? 0.15 : 0) + 0.066 * Math.sin(phase)
    deer.rotation.z = 0.033 * Math.cos(phase)
    for (const { thigh, shin, front, side } of legs) {
      const swing = phase + side * 0.746
      thigh.rotation.z = front ? 0.859 + 0.549 * Math.sin(swing) : -0.715 - 0.529 * Math.sin(swing)
      shin.rotation.z = front ? -0.786 + 0.82 * Math.cos(swing) : -0.263 + 0.519 * Math.cos(swing)
    }
  }
}

export function makeSleigh() {
  const object = new THREE.Group(),
    model = new THREE.Group()
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.575 })
  carriage(model, material)
  const animate = [santa(model, material), reindeer(model, material, false), reindeer(model, material, true)]
  const reins = sculpt(model, material)
  for (const s of [-1, 1]) {
    const z = 0.399 * s
    reins.line(
      gold,
      0.027,
      [-2.276, 0.505, -0.13],
      [-1.08, -0.018, z],
      [0.075, -0.103, z],
      [0.885, 0.209, z],
      [2.19, -0.198, z],
      [3.52, 0.038, z],
      [4.352, 0.359, z],
    )
    reins.line(red, 0.027, [-1.842, 0.245, z], [-1.15, -0.331, z], [-0.564, -0.429, z], [0.073, -0.121, z])
  }
  reins.finish()
  // Keep scaling the public root independent from the motion of the rig.
  const width = 5.425 + 5.747
  model.scale.setScalar(1 / width)
  model.position.set(0.161 / width, -0.35 / width, 0)
  object.add(model)
  function update(t) {
    for (const tick of animate) tick(t)
  }
  update(0)
  return { object, update }
}
