import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeSleigh } from '../sleigh'
import { makeSnowman } from '../snowman'
import { makeLittleSnow } from '../littleSnow'
import { makeTreeMagic } from './treeMagic'

const { PI, sin, cos } = Math
const tau = 2 * PI
const snow = 0xedf5ff,
  gold = 0xffb532,
  berry = 0xe71936,
  ivory = 0xffecbd
const v = (x, y, z) => new T.Vector3(x, y, z)

function group(scene, id, x, y, z) {
  const root = new T.Group()
  root.position.set(x, y, z)
  if (id) root.userData.action = id
  scene.add(root)
  return root
}

function solid(mesh) {
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

// Bake rigid details once. Moving pieces such as the lantern glass remain
// separate so switching off a light also removes its reflection on the snow.
function batch() {
  const pieces = []
  function add(geometry, color) {
    const n = geometry.attributes.position.count
    if (!geometry.index) geometry.setIndex(Array.from({ length: n }, (_, i) => i))
    geometry.deleteAttribute('uv')
    const c = new T.Color(color)
    const rgb = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(rgb, i * 3)
    geometry.setAttribute('color', new T.BufferAttribute(rgb, 3))
    pieces.push(geometry)
  }
  function ball(color, x, y, z, r, h = r, d = r, segments = r < 0.09 ? 6 : 10) {
    add(
      new T.SphereGeometry(1, segments, Math.floor(segments * 0.6)).scale(r, h, d).translate(x, y, z),
      color,
    )
  }
  function cylinder(color, x, y, z, base, tip, length, sides = 12) {
    add(new T.CylinderGeometry(tip, base, length, sides).translate(x, y, z), color)
  }
  function finish(parent, light = false) {
    const geometry = mergeGeometries(pieces)
    const material = light
      ? new T.MeshBasicMaterial({ vertexColors: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.67 })
    const mesh = new T.Mesh(geometry, material)
    if (!light) solid(mesh)
    parent.add(mesh)
    return mesh
  }
  return { add, ball, cylinder, finish }
}

// A single transparent mesh draws all the soft lights, independent of the
// camera's zoom. The solid, individually colored bulbs also work in daylight.
function garlandGlow(parent, points, tree = false) {
  const center = [],
    offsets = [],
    colors = [],
    phases = [],
    indices = []
  for (const { x, y, z, r, color, phase } of points) {
    const n = center.length / 3
    for (const [u, w] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      center.push(x, y, z)
      offsets.push(u * r, w * r)
      colors.push(...new T.Color(color).toArray())
      phases.push(phase)
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(center, 3))
  g.setAttribute('offset', new T.Float32BufferAttribute(offsets, 2))
  g.setAttribute('tint', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('phase', new T.Float32BufferAttribute(phases, 1))
  g.setIndex(indices)
  const uniforms = { time: { value: 0 }, magic: { value: 0 } }
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms,
      vertexShader: `attribute vec2 offset;
      attribute vec3 tint;
      attribute float phase;
      uniform float time, magic;
      varying vec3 hue;
      varying vec2 p;
      varying float strength;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        p = sign(offset);
        hue = tint;
        float wave = .5 + .5 * sin(time * 2.8 + phase);
        float pulse = magic * (.5 + .5 * cos(time * 6. - position.y * 2.));
        strength = .57 + .35 * wave + .64 * pulse;
        view.xy += offset * (.92 + wave*.13 + pulse*.66);
        view.z += .25;
        gl_Position = projectionMatrix * view;
      }`,
      fragmentShader: `varying vec3 hue;
      varying vec2 p;
      varying float strength;
      void main() {
        float a = max(0., 1. - length(p));
        gl_FragColor = vec4(hue, a*a*a*strength);
        #include <colorspace_fragment>
      }`,
    }),
  )
  mesh.raycast = () => {}
  parent.add(mesh)
  return (game) => {
    uniforms.time.value = game.t
    uniforms.magic.value = tree ? treePulse(game) : 0
  }
}

// Sweep a cross section around the trunk. The lobes alternate between tiers
// and the frosting droops a little farther at the tips of individual boughs.
function tier(b, x, y, z, radius, height, twist, shade, snowy, lobes) {
  const n = lobes * (snowy ? 4 : 6)
  function lathe(profile, color) {
    const points = [],
      idx = []
    for (const [row, [r, h, ripple, sag]] of profile.entries()) {
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n
        const lobe = 0.5 + 0.5 * cos(a * lobes + twist)
        const tip = lobe * (0.78 + 0.16 * sin(3 * a + twist) + 0.1 * cos(7 * a))
        const distance = radius * (r + ripple * (lobe - 0.5))
        points.push(x + distance * sin(a), y + height * (h - sag * tip), z + distance * cos(a))
        if (row > 0) {
          const j = (row - 1) * n + i
          const k = (row - 1) * n + ((i + 1) % n)
          idx.push(j, k, j + n, j + n, k, k + n)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    b.add(g, color)
  }
  if (snowy) {
    // The smaller trees on the perimeter only expose the lower lip of
    // each branch tier, so the green mesh stops inside the snow cap.
    lathe(
      [
        [0, 0.052, 0, 0],
        [0.94, 0.062, 0.071, 0.073],
        [0.98, 0.099, 0.077, 0.077],
        [0.964, 0.136, 0.075, 0.071],
        [0.806, 0.296, 0.05, 0.045],
      ],
      shade,
    )
    lathe(
      [
        [0.8, 0.18, 0.034, 0.066],
        [0.93, 0.245, 0.069, 0.108],
        [0.89, 0.32, 0.056, 0.094],
        [0.57, 0.565, 0.044, 0.073],
        [0.096, 0.99, 0, 0],
        [0, 1.022, 0, 0],
      ],
      snow,
    )
  } else {
    lathe(
      [
        [0, 0.052, 0, 0],
        [0.75, 0.04, 0.035, 0.047],
        [0.94, 0.062, 0.071, 0.073],
        [0.98, 0.099, 0.077, 0.077],
        [0.964, 0.136, 0.075, 0.071],
        [0.715, 0.37, 0.05, 0.045],
        [0.37, 0.68, 0.02, 0.026],
        [0, 0.99, 0, 0],
      ],
      shade,
    )
    lathe(
      [
        [0.627, 0.29, 0.06, 0.068],
        [0.755, 0.32, 0.11, 0.117],
        [0.78, 0.359, 0.1, 0.13],
        [0.737, 0.406, 0.086, 0.101],
        [0.43, 0.654, 0.038, 0.056],
        [0.13, 0.928, 0.01, 0],
        [0, 1.02, 0, 0],
      ],
      snow,
    )
  }
}

function evergreen(b, x, z, r, h, spin) {
  b.cylinder(0x73402b, x, 0.35, z, 0.18 * r, 0.13 * r, 0.7)
  b.ball(snow, x, 0.09, z, 0.74 * r, 0.21, 0.76 * r)
  for (let j = 0; j < 3; j++) {
    tier(
      b,
      x,
      h * (0.12 + 0.22 * j),
      z,
      r * (1 - 0.174 * j),
      h * 0.44,
      spin + j * 2.9,
      [0x115053, 0x136357, 0x16725e][j],
      true,
      6,
    )
  }
}

function grove(scene) {
  const b = batch()
  for (const [x, z, rot, h] of [
    [-3.6, 10, 0, 4.6],
    [10, -3.6, 1.5, 4.1],
    [10, 10, 0.52, 3.4],
  ]) {
    const offset = rot > 1 ? -1 : 1
    evergreen(b, x - 0.34 * offset, z - 0.34, 1.07, h, rot)
    evergreen(b, x + 0.72 * offset, z + 0.61, 0.63, h * 0.59, rot + 1)
    evergreen(b, x - 0.57 * offset, z + 0.82, 0.46, h * 0.42, rot + 2)
  }
  b.finish(scene)
  const high = batch()
  evergreen(high, -10.47, 10.23, 0.94, 2.82, 0.27)
  evergreen(high, 10.53, -9.5, 0.91, 2.55, 0.37)
  high.finish(scene).position.y = 1.5
}

function present(b, x, y, z, w, h, yaw, paper, ribbon) {
  const d = 0.86 * w
  function place(shape, tint) {
    b.add(shape.rotateY(yaw).translate(x, y, z), tint)
  }
  function box(c, u, l, v, y) {
    place(
      (c === ribbon ? new T.BoxGeometry(u, l, v) : new RoundedBoxGeometry(u, l, v, 1, 0.036)).translate(
        0,
        y,
        0,
      ),
      c,
    )
  }
  box(paper, w * 0.96, h * 0.83, d * 0.96, h * 0.415)
  box(paper, w, h * 0.22, d, h * 0.89)
  box(ribbon, w * 0.18, h + 0.025, d + 0.014, h * 0.5)
  box(ribbon, w + 0.014, h + 0.034, d * 0.18, h * 0.5)
  for (const side of [-1, 1]) {
    place(
      new T.TorusGeometry(0.115 * w, 0.04 * w, 5, 9)
        .scale(1.18, 0.68, 1)
        .rotateZ(0.53 * side)
        .translate(0.129 * w * side, h + 0.114 * w, 0),
      ribbon,
    )
  }
  b.ball(ribbon, x, y + h + 0.069 * w, z, 0.084 * w)
}

function topper(parent, b, lights) {
  const star = group(parent, null, 0, 8.3, 0)
  star.rotation.order = 'YXZ'
  star.rotation.y = PI * 0.25
  star.rotation.x = -0.64
  b.cylinder(gold, 0, 7.8, 0, 0.085, 0.059, 0.85)
  const points = [],
    colors = []
  const edge = []
  for (let i = 0; i < 10; i++) {
    const a = (PI * i) / 5
    const r = i % 2 ? 0.528 : 1.1
    edge.push(v(sin(a) * r, cos(a) * r, 0))
  }
  function tri(a, b, c, color) {
    points.push(...a.toArray(), ...b.toArray(), ...c.toArray())
    const tint = new T.Color(color).toArray()
    colors.push(...tint, ...tint, ...tint)
  }
  for (let i = 0; i < 10; i++) {
    const a = edge[i],
      b = edge[(i + 1) % 10]
    const c = a.clone().multiplyScalar(0.85),
      d = b.clone().multiplyScalar(0.85)
    c.z = d.z = 0.054
    tri(a, b, c, 0xff9900)
    tri(b, c, d, 0xffca16)
    tri(c, d, v(0, 0, 0.295), i % 2 ? 0xffef68 : 0xffbe09)
    tri(a, b, v(0, 0, -0.28), 0xeebe22)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  star.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
  lights.push({ x: 0.26, y: 8.55, z: 0.26, r: 2.65, color: 0xffa211, phase: 4 })
  return star
}

function treePulse(game) {
  const show = game.treeFx === 'particles' || game.treeFx === 'snowflakes'
  return Math.min(1, game.magic || 0) * (show ? 0.25 : 1)
}

function centerpiece(scene) {
  const pine = group(scene, 'pine', 0, 0, 0)
  const b = batch(),
    bulbs = batch(),
    lights = []
  const baubles = [0xff213c, 0xffc728, 0x2db8ff, 0xff4050, 0xec459a, 0xffcb34]
  const palette = [0xffed8b, 0xff4324, 0xffc645, 0x2ddcff, 0xffcb44, 0xff82bf]
  b.cylinder(0x79351c, 0, 0.72, 0, 0.35, 0.29, 1.43)
  b.cylinder(0x9b1432, 0, 0.15, 0, 2.1, 2.05, 0.28, 40)
  b.cylinder(gold, 0, 0.21, 0, 2.1, 2.07, 0.052, 40)
  for (let j = 0; j < 5; j++) {
    const r = 2.4 - 0.339 * j
    const y = 1.41 + 1.185 * j
    const h = j === 4 ? 1.94 : 2.42
    const twist = j * 2.2
    const lobes = 11 - j
    tier(b, 0, y, 0, r, h, twist, [0x026242, 0x00834e, 0x008654, 0x078656, 0x0b9360][j], false, lobes)
    const count = 24 - 4 * j
    const garlandPoint = (a) => {
      const lobe = 0.5 + 0.5 * cos(a * lobes + twist)
      const depth = 0.204 + 0.035 * sin(a * 5 + j * 2) + 0.016 * sin(a * 2 - j)
      const radius = r * (0.96 - 1.025 * (depth - 0.136) + 0.085 * (lobe - 0.5)) + 0.106
      return v(radius * sin(a), y + h * (depth - 0.06 * lobe), radius * cos(a))
    }
    const cord = new T.CatmullRomCurve3(
      Array.from({ length: 80 }, (_, i) => garlandPoint((tau * i) / 80)),
      true,
    )
    b.add(new T.TubeGeometry(cord, 88, 0.027, 4, true), gold)
    for (let i = 0; i < count; i++) {
      const angle = (tau * (i + 0.25 * j)) / count
      const p = garlandPoint(angle)
      const c = palette[(i + j) % palette.length]
      const px = p.x + 0.04 * sin(angle),
        pz = p.z + 0.04 * cos(angle)
      bulbs.ball(c, px, p.y, pz, 0.096, 0.103, 0.096, 8)
      lights.push({ x: px, y: p.y, z: pz, color: c, phase: angle * 3 + j, r: 0.59 })
      if (i % 2) continue
      const a = angle + PI / count
      const x = (r + 0.014) * sin(a),
        z = (r + 0.014) * cos(a)
      const rad = 0.205 - 0.009 * j
      const by = y + 0.075 + 0.055 * sin(6 * a + j)
      b.cylinder(gold, x, by + rad, z, 0.047, 0.05, 0.11, 8)
      b.ball(baubles[(i / 2 + j) % baubles.length], x, by, z, rad)
      bulbs.ball(ivory, x + 0.056, by + rad * 0.82, z + 0.02, rad * 0.19)
    }
  }
  const wrappings = [
    [berry, ivory],
    [0x06b99b, gold],
    [0xffc547, berry],
    [0x1184d9, ivory],
    [0xbd1545, gold],
    [0xff854a, 0xb41d41],
  ]
  for (let j = 0; j < 14; j++) {
    const a = (tau * j) / 14 + 0.125
    const offset = 1.72 + 0.056 * sin(5 * a)
    const width = 0.72 + 0.11 * cos(a * 3)
    const h = 0.568 + 0.171 * sin(a * 5)
    present(
      b,
      offset * sin(a),
      0.28,
      offset * cos(a),
      width,
      h,
      a + 0.33 * cos(j),
      ...wrappings[j % wrappings.length],
    )
    if (j % 3 === 1)
      present(b, 1.02 * sin(a), 0.28, 1.02 * cos(a), 0.69, 0.78, a, ...wrappings[(j + 3) % wrappings.length])
  }
  const star = topper(pine, b, lights)
  b.finish(pine)
  const garland = bulbs.finish(pine, true)
  const glow = garlandGlow(pine, lights, true)
  const animate = makeTreeMagic(pine)
  return (game) => {
    glow(game)
    animate(game)
    const magic = treePulse(game)
    star.scale.setScalar(1 + (0.017 + 0.076 * magic) * sin(game.t * (2 + magic * 3)))
    garland.material.color.setScalar(1 + magic * (1 + 0.6 * cos(game.t * 5)))
  }
}

function lampDesign() {
  const b = batch()
  const iron = 0x17334a
  const brass = 0xb47a38
  b.cylinder(iron, 0, 0.12, 0, 0.284, 0.252, 0.24, 8)
  b.cylinder(brass, 0, 0.25, 0, 0.226, 0.226, 0.07, 8)
  b.cylinder(iron, 0, 0.42, 0, 0.206, 0.166, 0.29, 8)
  b.cylinder(gold, 0, 0.59, 0, 0.149, 0.137, 0.07, 8)
  b.cylinder(iron, 0, 1.3, 0, 0.108, 0.08, 1.48)
  b.cylinder(brass, 0, 1.93, 0, 0.143, 0.123, 0.15)
  b.cylinder(iron, 0, 2.05, 0, 0.136, 0.328, 0.128, 8)
  b.cylinder(gold, 0, 2.134, 0, 0.32, 0.32, 0.063, 8)
  b.cylinder(iron, 0, 2.774, 0, 0.43, 0.41, 0.12, 8)
  for (let i = 0; i < 4; i++) {
    const a = (tau * (i + 0.5)) / 4
    b.add(
      new T.CylinderGeometry(0.031, 0.027, 0.63, 6).rotateX(0.18).translate(0, 2.435, 0.335).rotateY(a),
      brass,
    )
  }
  b.cylinder(iron, 0, 2.95, 0, 0.427, 0.115, 0.3, 8)
  b.cylinder(snow, 0, 2.998, 0, 0.448, 0.128, 0.306, 8)
  b.ball(gold, 0, 3.181, 0, 0.094)
  b.cylinder(berry, 0, 1.68, 0, 0.12, 0.12, 0.2)
  for (const side of [-1, 1]) {
    b.add(
      new T.SphereGeometry(1, 9, 6)
        .scale(0.141, 0.094, 0.071)
        .rotateZ(0.37 * side)
        .translate(0.107 * side, 1.716, 0.114),
      berry,
    )
    b.add(
      new T.BoxGeometry(0.091, 0.24, 0.04).rotateZ(0.46 * side).translate(0.088 * side, 1.597, 0.1),
      berry,
    )
  }
  b.ball(gold, 0, 1.695, 0.173, 0.077)
  return b.finish(new T.Group())
}

function lanterns(scene) {
  const shade = lampDesign()
  const glass = new T.CylinderGeometry(0.363, 0.285, 0.561, 8)
  const dark = 0x31405c,
    bright = 0xfff9ae
  const pool = new T.Mesh(
    new T.PlaneGeometry(4.7, 4.7),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;
      void main(){float a=max(0., 1.-length(p)); gl_FragColor=vec4(1.,.79,.515,.71*a*a);}`,
    }),
  )
  pool.rotation.x = -PI * 0.5
  pool.position.y = 0.045
  pool.raycast = () => {}
  const lamps = [
    ['leftLamp', 2.9, 0, 7.4],
    ['rightLamp', 7.4, 0, 2.9],
    ['leftWall', -6.72, 1.5, -4.1],
    ['rightWall', -6.72, 1.5, 0],
  ].map(([id, x, y, z]) => {
    const root = group(scene, id, x, y, z)
    root.rotation.y = PI * 0.25
    const bulb = new T.Mesh(glass, new T.MeshBasicMaterial({ color: bright }))
    bulb.position.y = 2.434
    const light = group(root, null, 0, 0, 0)
    const spread = pool.clone()
    spread.raycast = () => {}
    light.add(spread)
    const glow = garlandGlow(light, [{ x: 0, y: 2.61, z: 0.33, r: 1.59, color: 0xff9714, phase: x * 0.15 }])
    root.add(shade.clone(), bulb)
    return (game) => {
      const lit = game.lamps?.[id] !== false
      bulb.material.color.setHex(lit ? bright : dark)
      light.visible = lit
      if (lit) glow(game)
    }
  })
  return (game) => lamps.forEach((update) => update(game))
}

// Soft contact shading remains underneath each prop at low shadow settings.
function contactShadows(scene, positions) {
  const data = [],
    rgba = [],
    index = []
  const tint = new T.Color(0x183475)
  const n = 18
  for (const [x, y, z, r, a = 0.53] of positions) {
    const base = data.length / 3
    for (let j = 0; j < 4; j++) {
      const width = r * [0, 0.33, 0.65, 1][j]
      const alpha = a * [1, 0.87, 0.34, 0][j]
      for (let i = 0; i < n; i++) {
        const angle = (tau * i) / n
        data.push(x + width * cos(angle), y + 0.032, z + width * sin(angle))
        rgba.push(tint.r, tint.g, tint.b, alpha)
        if (j > 0) {
          const start = base + n * (j - 1)
          const p = start + i,
            q = start + ((i + 1) % n)
          index.push(p, q, p + n, q, q + n, p + n)
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  g.setIndex(index)
  const mat = new T.MeshBasicMaterial({ transparent: true, vertexColors: true, depthWrite: false })
  const mesh = new T.Mesh(g, mat)
  mesh.raycast = () => {}
  scene.add(mesh)
}

function friends(scene) {
  const man = makeSnowman()
  // Both snowmen nod around a local head joint. Adjust their gaze after
  // each idle animation to make eye contact under the steeper camera.
  const head = man.object.children[0]
  man.object.scale.setScalar(0.0137)
  man.object.position.set(-0.7, 0.016, 8.3)
  man.object.rotation.y = PI * 0.29
  man.object.traverse((o) => {
    if (o.isMesh) solid(o)
  })
  scene.add(man.object)
  const child = group(scene, 'little', 1.5, 0, 8.3)
  child.rotation.y = 0.58
  child.visible = false
  contactShadows(child, [[0, 0, 0, 0.86]])
  let little, childHead
  return (game) => {
    man.update(game)
    head.rotation.x -= 0.248
    child.visible = !!game.snowy
    if (!child.visible) return
    if (!little) {
      little = makeLittleSnow()
      childHead = little.object.children[2]
      little.object.scale.setScalar(0.826)
      little.object.traverse((o) => {
        if (o.isMesh) solid(o)
      })
      child.add(little.object)
    }
    little.update(game.t, game.snowy, undefined, Math.min(1, (game.wave || 0) / 1.2))
    childHead.rotation.x -= 0.212
  }
}

function flight(scene) {
  const sleigh = makeSleigh()
  const carrier = group(scene, 'sleigh', 0, 0, 0)
  carrier.add(sleigh.object)
  carrier.rotation.y = PI * 0.25
  sleigh.object.rotation.order = 'YXZ'
  sleigh.object.scale.setScalar(8.3)
  // A banking turn at each end keeps the team facing along its path. The
  // gentle climb in the middle takes them clear of the clock tower.
  function update(game) {
    const a = 0.194 * game.t - 0.84
    const u = 12.15 * sin(a),
      d = -8.32 - 1.58 * cos(a)
    // Screen height is (y - d) / sqrt(2) for the 45-degree camera.
    const height = 14.34 + 3.38 * (1 - sin(a) ** 4)
    const x = (u + d) * Math.SQRT1_2,
      z = (d - u) * Math.SQRT1_2
    carrier.position.set(x, d + height * Math.SQRT2 + 0.14 * sin(game.t * 2), z)
    sleigh.object.rotation.y = Math.atan2(-1.58 * sin(a), 12.15 * cos(a))
    sleigh.object.rotation.x = -0.565 * Math.tanh(4 * cos(a))
    sleigh.object.rotation.z = -0.386 * sin(2 * a)
    sleigh.update(game.t)
  }
  update({ t: 0 })
  return { object: carrier, update }
}

export function makeSquare(scene) {
  const tree = centerpiece(scene)
  const lights = lanterns(scene)
  const snowmen = friends(scene)
  const santa = flight(scene)
  grove(scene)
  contactShadows(scene, [
    [0, 0, 0, 2.96],
    [-0.7, 0, 8.3, 1.45],
    [-3.6, 0, 10, 1.85, 0.32],
    [10, 0, -3.6, 1.85, 0.32],
    [10, 0, 10, 1.85, 0.32],
    [-10.47, 1.5, 10.23, 1.13],
    [10.53, 1.5, -9.5, 1.13],
  ])
  function update(game) {
    tree(game)
    lights(game)
    snowmen(game)
    santa.update(game)
  }
  update.sleigh = santa.object
  return update
}
