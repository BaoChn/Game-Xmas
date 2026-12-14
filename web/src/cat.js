import { catCoat } from './catCoats.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { cos, sin, exp, PI, abs } = Math
const v = (x, y, z) => new T.Vector3(x, y, z)
const clamp = (x) => Math.max(0, Math.min(1, x))
const bell = (x, w) => exp(-(x * x) / (w * w))
const ginger = new T.Color(0xffab58)
const stripe = new T.Color(0xb94b1b)
const ivory = new T.Color(0xfff4db)
const peach = new T.Color(0xff9d89)
const ink = 0x371623

function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  o.position.set(x, y, z)
  parent.add(o)
  return o
}

// One draw per rigid region and finish. Coat markings live on the curved surface.
function batch(parent, material) {
  const parts = []
  function add(geo, paint) {
    const p = geo.attributes.position
    const rgb = new Float32Array(p.count * 3)
    const tint = typeof paint === 'function' ? null : new T.Color(paint)
    const sample = tint ? () => tint : paint
    for (let i = 0; i < p.count; i++) sample(p.getX(i), p.getY(i), p.getZ(i), i).toArray(rgb, 3 * i)
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(geo)
    return geo
  }
  function oval(paint, x, y, z, w, h = w, d = w, segments = 16, rot = 0) {
    return add(
      new T.SphereGeometry(1, segments, Math.round(0.66 * segments))
        .scale(w, h, d)
        .rotateZ(rot)
        .translate(x, y, z),
      paint,
    )
  }
  function line(paint, r, ...pts) {
    const path = new T.CatmullRomCurve3(pts.map((p) => v(...p)))
    const strand = new T.TubeGeometry(path, (pts.length - 1) * 6, r, 6)
    const { position, normal, uv } = strand.attributes
    // Taper the ends of each whisker or curved expression line.
    for (let i = 0; i < position.count; i++) {
      const x = uv.getX(i)
      const taper = r < 0.25 ? x * x * 0.7 : Math.pow(2 * x - 1, 6) * 0.62
      position.setXYZ(
        i,
        position.getX(i) - r * taper * normal.getX(i),
        position.getY(i) - r * taper * normal.getY(i),
        position.getZ(i) - r * taper * normal.getZ(i),
      )
    }
    return add(strand, paint)
  }
  function finish() {
    const o = new T.Mesh(mergeGeometries(parts), material)
    parent.add(o)
    parts.forEach((p) => p.dispose())
    return o
  }
  return { add, oval, line, finish }
}

function coat(style) {
  const bytes = new Uint8Array(128 * 128 * 4)
  let n = 4778
  for (let i = 0; i < bytes.length; i += 4) {
    n = (n * 16807) % 2147483647
    const x = (i / 4) % 128,
      y = Math.floor(i / 512)
    const c =
      style.name === 'devon'
        ? 105 + 76 * cos(((y + 4 * sin((x * PI) / 16)) * PI) / 9) + (66 * n) / 2147483647
        : 80 + 175 * (n / 2147483647)
    bytes.set([c, c, c, 255], i)
  }
  const grain = new T.DataTexture(bytes, 128, 128)
  grain.magFilter = T.LinearFilter
  grain.minFilter = T.LinearMipmapLinearFilter
  grain.generateMipmaps = true
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.set(3, 2)
  grain.needsUpdate = true
  return new T.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: grain,
    bumpScale: style.name === 'devon' ? 0.33 : 0.19,
    roughness: 0.93,
    emissive: 0x452113,
    emissiveIntensity: 0.23,
  })
}

function tabby(x, y, z) {
  const a = abs(x)
  const base = ginger.clone()
  // Three brush-shaped forehead markings and two darker marks at each temple.
  const tuft = Math.max(
    bell(x, 2.55) * clamp((y - 8) * 0.4),
    bell(a - 8 - y * 0.14, 2.2) * clamp((y - 10) * 0.4),
  )
  const temple = clamp((a - 20) / 10) * (bell(y - 0.3 * a + 6, 2.1) + bell(y - 0.16 * a + 9, 1.8))
  base.lerp(stripe, clamp(tuft * 1.8 + temple * 1.42))
  const chin = -8 - 0.13 * a + 0.78 * sin(0.32 * a)
  const blaze = 1.5 + 10 * exp((-a * a) / 29) - a * 0.78
  base.lerp(ivory, clamp((Math.max(chin, blaze) - y) * 0.63) * clamp(z / 12))
  base.lerp(peach, 0.81 * bell(a - 22, 4) * bell(y + 9.2, 3.6) * clamp(z / 8))
  const cheek = bell(a - 13.9, 7.2) * bell(y + 1, 8)
  return base.multiplyScalar(0.76 + 0.24 * clamp((y + 23) / 11) - 0.36 * cheek * clamp(z / 15))
}

// Bake a fine coat pattern in spherical UVs so the markings follow the
// cheeks smoothly even at feeding distance. The mesh can stay quite light.
function headCoat(fur, style) {
  const sampleFur = style.pattern || tabby
  const width = 512,
    height = 256
  const pixels = new Uint8Array(width * height * 4)
  let seed = 2397
  function noise() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647 - 0.5
  }
  for (let j = 0; j < height; j++) {
    const latitude = PI * (1 - (j + 0.5) / height)
    const ny = cos(latitude)
    const r = sin(latitude)
    for (let i = 0; i < width; i++) {
      const t = (2 * PI * (i + 0.5)) / width
      const x = -cos(t) * r * (32 + 3.5 * bell(ny + 0.28, 0.48))
      const y = ny * 26
      const z = sin(t) * r * (26 - ny * 1.3)
      const sample = sampleFur(x + 0.25 * noise(), y + 1.1 * noise(), z).multiplyScalar(
        0.963 + 0.074 * noise(),
      )
      pixels.set([sample.r * 255, sample.g * 255, sample.b * 255, 255], (j * width + i) * 4)
    }
  }
  const map = new T.DataTexture(pixels, width, height)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  const plush = fur.clone()
  plush.vertexColors = false
  plush.map = map
  return plush
}

function ear(parent, fur, side, style) {
  const wide = style.name === 'devon'
  const [width, height] = style.earSize
  const pivot = group(parent, side * (wide ? 21 : 19), wide ? 9 : 13, -2)
  const base = new T.Color(style.ear),
    rim = new T.Color(style.rim),
    innerEar = new T.Color(style.inner)
  const b = batch(pivot, fur)
  const shell = new T.SphereGeometry(1, 38, 24)
  const p = shell.attributes.position
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      t = (p.getY(i) + 1) * 0.5
    const w = 1.42 - t * (style.name === 'siamese' ? 1.18 : 1)
    p.setXYZ(i, x * width * w + side * ((wide ? 11 : 9) * t), t * height - 5, z * 7 * w - t)
    const a = abs(x) / Math.max(0.001, Math.sqrt(4 * t * (1 - t)))
    const inner = clamp(((wide ? 0.8 : 0.73) - a) * 10) * clamp((0.86 - t) * 20) * clamp((t - 0.26) * 20)
    colors.push(
      base
        .clone()
        .lerp(rim, inner)
        .lerp(innerEar, clamp(inner * 2 - 1) * clamp((0.58 - a) * 9) * clamp((0.77 - t) * 17)),
    )
    if (z < 0) colors[i].copy(base)
    else if (wide) p.setZ(i, p.getZ(i) - 4.8 * inner * bell(t - 0.55, 0.26))
  }
  shell.computeVertexNormals()
  b.add(shell, (x, y, z, i) => colors[i])
  b.finish()
  return pivot
}

function eye(parent, side, shiny, glint, style) {
  const pivot = group(parent, side * 14, -1.28, 23.9)
  pivot.rotation.y = side * 0.29
  pivot.rotation.z = side * style.tilt
  pivot.scale.set(...style.eyeSize, 1)
  const lid = group(pivot)
  const eye = batch(lid, shiny)
  const sea = new T.Color(style.iris),
    deep = new T.Color(style.irisDeep)
  const colored = style.name !== 'orange'
  eye.oval(ink, 0, 0.35, -0.23, 7, 7.94, 3.48, 28)
  eye.oval(
    (x, y) => sea.clone().lerp(deep, clamp((y + 6) / (colored ? 10 : 6))),
    0,
    -0.36,
    0.13,
    6.55,
    7.17,
    3.47,
    28,
  )
  eye.oval(0x151226, -side * 0.24, 0.66, 1.39, colored ? 4.26 : 5.47, colored ? 5.47 : 6.08, 3, 26)
  eye.finish()
  const sparks = batch(lid, glint)
  sparks.oval(0xfff9dd, -1.82, 3.38, 3.72, 1.64)
  sparks.oval(0xc1f5ff, 2.36, -2.06, 3.78, 0.72)
  sparks.finish()
  const arch = batch(pivot, shiny)
  arch.line(ink, 0.75, [-6, -1.2, 1], [0, 0.92, 1.48], [6, -1.2, 1])
  const closed = arch.finish()
  return (s, sleep) => {
    closed.rotation.z = sleep > 0.48 ? PI : 0
    closed.visible = s > 0.78
    lid.visible = !closed.visible
    lid.scale.y = 1 - s
  }
}

function face(head, fur, shiny, glint, style) {
  const ragdoll = style.name === 'ragdoll',
    devon = style.name === 'devon'
  const wedge = style.name === 'siamese' || devon
  const b = batch(head, fur)
  const skull = new T.SphereGeometry(1, 48, 32)
  const p = skull.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const r = wedge ? 32 + 2.1 * bell(y, 0.45) + y * 4 : 32 + 3.5 * bell(y + 0.28, 0.48)
    p.setXYZ(i, x * r, y * 26, z * (26 - y * 1.3))
  }
  skull.computeVertexNormals()
  head.add(new T.Mesh(skull, headCoat(fur, style)))
  for (const s of [-1, 1]) {
    b.oval(style.muzzle, 4.2 * s, -9.2, 23.6, 7.4, 5.54, 5.7, 28, s * 0.19)
    // Tapered cheek tufts blending into each side of the face.
    if (ragdoll) {
      for (let j = 0; j < 5; j++) {
        const tilt = 0.19 - 0.21 * j
        b.oval(
          j < 2 ? 0x837e92 : style.bib,
          (27 - j * 1.75) * s,
          -4.8 - j * 3.4,
          2,
          11.5,
          5,
          7.8,
          16,
          s * tilt,
        )
      }
    } else if (!wedge) {
      b.oval(0xffab58, 30 * s, -5.5, 0, 6.3, 2.08, 3.65, 14, s * 0.24)
      b.oval(0xffdca7, 28 * s, -11, 0, 6.7, 2.14, 3, 14, -s * 0.14)
    }
  }
  b.finish()
  const features = batch(head, shiny)
  for (const s of [-1, 1]) {
    features.line(style.brow, 0.62, [s * 10, 8, 23.8], [s * 13, 9.6, 22.8], [s * 16, 9.4, 21.1])
    features.line(
      ink,
      0.46,
      [0, -10.2, 28.13],
      [2 * s, -11.7, 28.6],
      [4.6 * s, -11.5, 28.95],
      [6.3 * s, -10.1, 29.08],
    )
    for (const [x, y] of [
      [7, -7.9],
      [8.3, -9.2],
      [9.3, -7.5],
    ])
      features.oval(0xba7356, x * s, y, 28.92 - 0.32 * (x - 7), 0.35)
  }
  features.line(ink, 0.46, [0, -8.4, 28.9], [0, -10.3, 28.26])
  const nose = new T.SphereGeometry(1, 24, 18)
  const np = nose.attributes.position
  for (let i = 0; i < np.count; i++) {
    const y = np.getY(i)
    np.setXYZ(i, np.getX(i) * (2.67 + y * 1.1), y * 1.83 - 7.2, np.getZ(i) * 1.86 + 28.84)
  }
  nose.computeVertexNormals()
  features.add(nose, style.nose)
  features.finish()
  const whiskers = batch(head, fur)
  for (const s of [-1, 1])
    for (const angle of [-1, 0, 1]) {
      whiskers.line(
        0xfff2d7,
        0.19,
        [s * 11, -11 + angle * 1.55, 25],
        [s * (devon ? 21 : 27), -10.6 + angle * 2.2, 27],
        [s * ((devon ? 30 : 41) - angle * 1.3), (devon ? -13.5 : -12) + angle * 5.5, 25],
      )
    }
  whiskers.finish()
  const mouth = batch(head, shiny)
  mouth.oval(ink, 0, -13, 27, 3.4, 2.25, 1.55)
  mouth.oval(0xff8591, 0, -14.3, 28.2, 2.44, 2.57, 1.24)
  const tongue = mouth.finish()
  const ears = [-1, 1].map((s) => ear(head, fur, s, style))
  const eyes = [-1, 1].map((s) => eye(head, s, shiny, glint, style))
  return (t, pet, eat, sleep) => {
    const blink = bell(((t + 1.23) % 4.43) - 2.21, 0.091)
    const close = clamp(Math.max(blink, pet * 1.38, eat * 1.6, sleep * 1.6))
    eyes.forEach((fn) => fn(close, sleep))
    tongue.visible = eat > 0.12
    tongue.position.y = 1.5 * cos(17 * t)
    ears[0].rotation.z =
      style.earAngle + 0.17 * sleep + 0.15 * pet + 0.17 * bell((t % 5) - 3, 0.26) * sin(t * 18)
    ears[1].rotation.z =
      -style.earAngle - 0.15 * sleep - 0.16 * pet + 0.12 * bell((t % 5) - 1, 0.2) * sin(t * 17)
  }
}

function body(object, fur, style) {
  const torso = group(object)
  const b = batch(torso, fur)
  const tabby = style.name === 'orange',
    fluffy = style.name === 'ragdoll'
  const base = new T.Color(style.torso),
    bib = new T.Color(style.bib),
    pawColor = new T.Color(style.paw)
  b.oval(
    (x, y, z) => {
      const c = base.clone().lerp(bib, clamp(z / 7) * clamp((14 + 4 * cos(y * 0.17) - abs(x)) * 0.3))
      return c.multiplyScalar(
        0.97 - 0.52 * bell(y - 38, 10) - 0.27 * bell(y, 12) - 0.26 * bell(abs(x) - 11, 8) * bell(y - 15, 12),
      )
    },
    0,
    25,
    -4,
    24.9,
    27,
    22.6,
    36,
  )
  for (const s of [-1, 1]) {
    b.oval(
      (x, y) =>
        tabby
          ? ginger
              .clone()
              .lerp(stripe, clamp(0.9 * bell(y - 17, 1.4) + bell(y - 23, 1.8)) * clamp((abs(x) - 23) / 6))
          : base.clone().lerp(pawColor, clamp((17 - y) / 16)),
      s * 22.6,
      15,
      -4,
      11,
      15,
      17,
      28,
      -s * 0.18,
    )
    b.oval(style.paw, s * 23, 5, 6, 8.8, 5.9, 10.2)
  }
  if (fluffy) {
    b.oval(style.bib, 0, 39, 0, 27, 16.5, 22, 28)
    for (let j = -3; j <= 3; j++) {
      b.oval(style.bib, 6.8 * j, 34 + abs(j) * 1.5, 16 - j * j * 0.99, 8.7, 10.9, 7, 16, -0.25 * j)
    }
  }
  b.finish()
  const paws = [-1, 1].map((s) => {
    const joint = group(object, s * 10, 30, 8)
    joint.scale.x = style.bodyWidth
    const paw = batch(joint, fur)
    paw.oval(
      (x, y) =>
        tabby
          ? ginger
              .clone()
              .lerp(stripe, 0.75 * bell(y + 10 + x * 0.17, 1.83))
              .lerp(ivory, clamp((-y - 15) * 0.55))
          : base.clone().lerp(pawColor, clamp((-y - 4) / 15)),
      0,
      -10,
      4,
      7.8,
      16,
      8,
      26,
    )
    paw.oval(style.paw, 0, -23.3, 9, 8.45, 6.8, 10.8, 24)
    for (const dx of [-1, 0, 1]) paw.oval(style.paw, 4.5 * dx, -25, 15, 3.08, 4.17, 5.83)
    // Pads on the underside of the raised paw.
    if (s < 0) {
      paw.oval(peach, 0, -30, 10, 3.55, 0.69, 3, 14)
      for (const dx of [-1, 0, 1]) paw.oval(peach, 4.5 * dx, -29, 16.1, 1.73, 0.72, 1.97, 12)
    }
    paw.finish()
    return joint
  })
  return { paws, torso }
}

function tail(object, fur, style) {
  const b = batch(object, fur)
  const r = style.tailSize
  const standing = [
    [10, 13, -18],
    [29, 11, -31],
    [43, 15, -22],
    [49, 29, -16],
    [48, 43, -13],
    [42, 49, -10],
  ]
  const curled = [
    [26, 18, -11],
    [40, 13, -9],
    [42, r, 14],
    [28, r, 32],
    [10, r, 39],
    [-4, r * 0.82, 41],
  ]
  const curve = new T.CatmullRomCurve3(standing.map((p) => v(...p)))
  const rings = 44,
    sides = 14
  const path = new T.TubeGeometry(curve, rings, r, sides)
  const uv = path.attributes.uv
  const tip = style.name === 'orange' ? ivory : new T.Color(style.name === 'ragdoll' ? 0x746976 : style.ear)
  const base = new T.Color(style.torso)
  b.add(path, (x, y, z, i) => {
    const t = uv.getX(i)
    if (style.name === 'orange')
      return ginger
        .clone()
        .lerp(stripe, clamp(0.57 + 1.3 * sin(31 * t)))
        .lerp(ivory, clamp((t - 0.84) * 32))
    return base.clone().lerp(tip, 0.42 + 0.58 * clamp(t * 1.63))
  })
  const cap = b.oval(tip, 0, 0, 0, r * 0.99)
  const o = b.finish()
  // Transport an orthonormal frame down the changing spine, keeping the
  // stripes attached to the same part of the tail throughout the curl.
  const p = o.geometry.attributes.position,
    n = o.geometry.attributes.normal
  const axis = v(0, 1, 0),
    tangent = v(0, 0, 0),
    up = v(0, 0, 0),
    across = v(0, 0, 0),
    point = v(0, 0, 0)
  const shaftCount = path.attributes.position.count,
    offsets = cap.attributes.position.array
  o.frustumCulled = false
  return (t, pet, sleep, play) => {
    const swing = (1 - sleep) * (1 + 0.8 * pet + 0.7 * play)
    const timing = t * (1.85 + play)
    const radius = r * (1 - sleep * 0.18)
    curve.points.forEach((p, i) => {
      const s = i / 5,
        [x, y, z] = standing[i],
        [x2, y2, z2] = curled[i]
      p.set(
        x + (x2 - x) * sleep + 4 * s * swing * sin(timing + s),
        y + (y2 - y) * sleep,
        z + (z2 - z) * sleep + 12 * s * s * swing * cos(timing * 0.9),
      )
    })
    up.copy(axis)
    for (let i = 0; i <= rings; i++) {
      const u = i / rings
      curve.getPoint(u, point)
      curve.getTangent(u, tangent)
      across.crossVectors(tangent, up).normalize()
      up.crossVectors(across, tangent).normalize()
      for (let j = 0; j <= sides; j++) {
        const idx = i * (sides + 1) + j
        const c = -cos((2 * PI * j) / sides),
          s = sin((2 * PI * j) / sides)
        const nx = c * up.x + s * across.x,
          ny = c * up.y + s * across.y,
          nz = c * up.z + s * across.z
        p.setXYZ(idx, point.x + radius * nx, point.y + radius * ny, point.z + radius * nz)
        n.setXYZ(idx, nx, ny, nz)
      }
    }
    for (let j = 0; j < offsets.length; j += 3) {
      p.setXYZ(
        shaftCount + j / 3,
        point.x + (offsets[j] * radius) / r,
        point.y + (offsets[j + 1] * radius) / r,
        point.z + (offsets[j + 2] * radius) / r,
      )
    }
    p.needsUpdate = n.needsUpdate = true
  }
}

function contactShadow(parent) {
  const alpha = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 64 * 64; i++) {
    const r2 = (((i % 64) - 32) ** 2 + ((i >> 6) - 32) ** 2) / 1024
    alpha.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r2) ** 1.5)], i * 4)
  }
  const map = new T.DataTexture(alpha, 64, 64)
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  const material = new T.MeshBasicMaterial({
    color: 0x251006,
    map,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  })
  const plane = new T.Mesh(new T.PlaneGeometry(100, 90), material)
  parent.add(plane)
  plane.rotation.x = -PI / 2
  plane.position.y = 1.25
  plane.raycast = () => {}
  return plane
}

export function makeCat(breed = 'orange') {
  const style = catCoat(breed)
  const object = new T.Group()
  object.userData.action = 'cat'
  const model = group(object)
  model.scale.setScalar(0.01)
  const fur = coat(style)
  const shiny = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.035, roughness: 0.32 })
  const glint = new T.MeshBasicMaterial({ vertexColors: true })
  const head = group(model, 0, 63.5, 6.8)
  head.scale.set(...style.faceScale)
  const animateFace = face(head, fur, shiny, glint, style)
  const { paws, torso } = body(model, fur, style)
  const animateTail = tail(model, fur, style)
  const shadow = contactShadow(model)

  function update(t, state = {}) {
    const { look = 0, pet = 0, eat = 0, sleep = 0, play = 0, bound = 0 } = state
    const awake = 1 - sleep,
      breath = sin(t * (2.53 - sleep * 0.49))
    const bat = 0.5 + 0.5 * sin(t * 9)
    shadow.visible = bound < 0.04
    torso.rotation.x = 0.58 * bound
    torso.rotation.y = -0.46 * sleep
    torso.position.set(10 * sleep, 0, -sleep * 10)
    torso.scale.set(
      style.bodyWidth * awake + 1.21 * sleep,
      1 + 0.011 * breath - 0.23 * sleep,
      1 + 0.11 * sleep,
    )
    head.position.set(
      -16 * sleep,
      63.5 + 0.56 * breath + 1.2 * pet - 3 * eat - 32 * sleep - play * 3 - 13 * bound,
      6.8 + 7 * sleep + 24 * bound,
    )
    head.rotation.y = (look * 0.39 + 0.037 * sin(0.73 * t) + play * 0.097) * awake + 0.23 * sleep
    head.rotation.z =
      0.045 * sin(1.35 * t) * awake + 0.19 * pet + 0.035 * sin(18 * t) * eat + 0.29 * sleep + play * 0.076
    head.rotation.x = -0.035 + (0.19 + 0.09 * sin(t * 17)) * eat - 0.1 * pet + 0.16 * play + 0.12 * sleep
    animateFace(t, pet, eat, sleep)
    animateTail(t, pet, sleep, play)
    paws.forEach((paw, i) => {
      const sign = i * 2 - 1
      paw.position.set(sign * 10 - 12 * sleep, 30 - 10.5 * sleep, 8 + 2 * sleep)
      paw.rotation.x = -0.55 * sleep - bound * (0.9 + sign * 0.12)
      paw.position.z += bound * 12
    })
    paws[0].rotation.x -= 0.83 * pet
    paws[1].rotation.x -= 0.27 * eat + play * (0.41 + 0.38 * bat)
    paws[1].rotation.z = play * (0.22 + 0.21 * bat)
    paws[1].position.z += play * 6
  }
  update(0)
  return { object, update }
}
