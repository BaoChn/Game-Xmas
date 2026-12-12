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

function coat() {
  const bytes = new Uint8Array(128 * 128 * 4)
  let n = 4778
  for (let i = 0; i < bytes.length; i += 4) {
    n = (n * 16807) % 2147483647
    const c = 80 + 175 * (n / 2147483647)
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
    bumpScale: 0.19,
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
function headCoat(fur) {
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
      const sample = tabby(x + 0.25 * noise(), y + 1.1 * noise(), z).multiplyScalar(0.963 + 0.074 * noise())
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

function ear(parent, fur, side) {
  const pivot = group(parent, side * 19, 13, -2)
  const b = batch(pivot, fur)
  const shell = new T.SphereGeometry(1, 38, 24)
  const p = shell.attributes.position
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      t = (p.getY(i) + 1) * 0.5
    const w = 1.42 - t
    p.setXYZ(i, x * 13 * w + side * (9 * t), t * 29 - 5, z * 7 * w - 1 * t)
    const a = abs(x) / Math.max(0.001, Math.sqrt(4 * t * (1 - t)))
    const inner = clamp((0.73 - a) * 10) * clamp((0.86 - t) * 20) * clamp((t - 0.26) * 20)
    colors.push(
      ginger
        .clone()
        .lerp(ivory, inner)
        .lerp(peach, clamp(inner * 2 - 1) * clamp((0.58 - a) * 9) * clamp((0.77 - t) * 17)),
    )
    if (z < 0) colors[i].copy(ginger)
  }
  shell.computeVertexNormals()
  b.add(shell, (x, y, z, i) => colors[i])
  b.finish()
  return pivot
}

function eye(parent, side, shiny, glint) {
  const pivot = group(parent, side * 14, -1.28, 23.9)
  pivot.rotation.y = side * 0.29
  const lid = group(pivot)
  const eye = batch(lid, shiny)
  const sea = new T.Color(0x54c9aa),
    deep = new T.Color(0x103e45)
  eye.oval(ink, 0, 0.35, -0.23, 7, 7.94, 3.48, 28)
  eye.oval((x, y) => sea.clone().lerp(deep, clamp((y + 6) / 6)), 0, -0.36, 0.13, 6.55, 7.17, 3.47, 28)
  eye.oval(0x151226, -side * 0.24, 0.66, 1.39, 5.47, 6.08, 3, 26)
  eye.finish()
  const sparks = batch(lid, glint)
  sparks.oval(0xfff9dd, -1.82, 3.38, 3.72, 1.64)
  sparks.oval(0xc1f5ff, 2.36, -2.06, 3.78, 0.72)
  sparks.finish()
  const arch = batch(pivot, shiny)
  arch.line(ink, 0.75, [-6, -1.2, 1], [0, 0.92, 1.48], [6, -1.2, 1])
  const closed = arch.finish()
  return (s) => {
    closed.visible = s > 0.78
    lid.visible = !closed.visible
    lid.scale.y = 1 - s
  }
}

function face(head, fur, shiny, glint) {
  const b = batch(head, fur)
  const skull = new T.SphereGeometry(1, 48, 32)
  const p = skull.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    p.setXYZ(i, x * (32 + 3.5 * bell(y + 0.28, 0.48)), y * 26, z * (26 - y * 1.3))
  }
  skull.computeVertexNormals()
  head.add(new T.Mesh(skull, headCoat(fur)))
  for (const s of [-1, 1]) {
    b.oval(ivory, 4.2 * s, -9.2, 23.6, 7.4, 5.54, 5.7, 28, s * 0.19)
    // Tapered cheek tufts blending into each side of the face.
    b.oval(0xffab58, 30 * s, -5.5, 0, 6.3, 2.08, 3.65, 14, s * 0.24)
    b.oval(0xffdca7, 28 * s, -11, 0, 6.7, 2.14, 3, 14, -s * 0.14)
  }
  b.finish()
  const features = batch(head, shiny)
  for (const s of [-1, 1]) {
    features.line(0x6f2e1c, 0.62, [s * 10, 8, 23.8], [s * 13, 9.6, 22.8], [s * 16, 9.4, 21.1])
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
  features.add(nose, 0xc95f59)
  features.finish()
  const whiskers = batch(head, fur)
  for (const s of [-1, 1])
    for (const angle of [-1, 0, 1]) {
      whiskers.line(
        0xfff2d7,
        0.19,
        [s * 11, -11 + angle * 1.55, 25],
        [s * 27, -10.6 + angle * 2.2, 27],
        [s * (41 - angle * 1.3), -12 + angle * 5.5, 25],
      )
    }
  whiskers.finish()
  const mouth = batch(head, shiny)
  mouth.oval(ink, 0, -13, 27, 3.4, 2.25, 1.55)
  mouth.oval(0xff8591, 0, -14.3, 28.2, 2.44, 2.57, 1.24)
  const tongue = mouth.finish()
  const ears = [-1, 1].map((s) => ear(head, fur, s))
  const eyes = [-1, 1].map((s) => eye(head, s, shiny, glint))
  return (t, pet, eat) => {
    const blink = bell(((t + 1.23) % 4.43) - 2.21, 0.091)
    const close = clamp(Math.max(blink, pet * 1.38, eat * 1.6))
    eyes.forEach((fn) => fn(close))
    tongue.visible = eat > 0.12
    tongue.position.y = 1.5 * cos(17 * t)
    ears[0].rotation.z = 0.12 + 0.15 * pet + 0.17 * bell((t % 5) - 3, 0.26) * sin(t * 18)
    ears[1].rotation.z = -0.12 - 0.16 * pet + 0.12 * bell((t % 5) - 1, 0.2) * sin(t * 17)
  }
}

function body(object, fur) {
  const b = batch(object, fur)
  b.oval(
    (x, y, z) => {
      const c = ginger.clone().lerp(ivory, clamp(z / 7) * clamp((14 + 4 * cos(y * 0.17) - abs(x)) * 0.3))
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
        ginger
          .clone()
          .lerp(stripe, clamp(0.9 * bell(y - 17, 1.4) + bell(y - 23, 1.8)) * clamp((abs(x) - 23) / 6)),
      s * 22.6,
      15,
      -4,
      11,
      15,
      17,
      28,
      -s * 0.18,
    )
    b.oval(ivory, s * 23, 5, 6, 8.8, 5.9, 10.2)
  }
  b.finish()
  const paws = [-1, 1].map((s) => {
    const joint = group(object, s * 10, 30, 8)
    const paw = batch(joint, fur)
    paw.oval(
      (x, y) =>
        ginger
          .clone()
          .lerp(stripe, 0.75 * bell(y + 10 + x * 0.17, 1.83))
          .lerp(ivory, clamp((-y - 15) * 0.55)),
      0,
      -10,
      4,
      7.8,
      16,
      8,
      26,
    )
    paw.oval(ivory, 0, -23.3, 9, 8.45, 6.8, 10.8, 24)
    for (const dx of [-1, 0, 1]) paw.oval(ivory, 4.5 * dx, -25, 15, 3.08, 4.17, 5.83)
    // Pads on the underside of the raised paw.
    if (s < 0) {
      paw.oval(peach, 0, -30, 10, 3.55, 0.69, 3, 14)
      for (const dx of [-1, 0, 1]) paw.oval(peach, 4.5 * dx, -29, 16.1, 1.73, 0.72, 1.97, 12)
    }
    paw.finish()
    return joint
  })
  return paws
}

function tail(object, fur) {
  const b = batch(object, fur)
  const line = new T.CatmullRomCurve3([
    v(10, 13, -18),
    v(29, 11, -31),
    v(43, 15, -22),
    v(49, 29, -16),
    v(48, 43, -13),
    v(42, 49, -10),
  ])
  const path = new T.TubeGeometry(line, 52, 7.7, 14)
  const uv = path.attributes.uv
  b.add(path, (x, y, z, i) => {
    const t = uv.getX(i)
    return ginger
      .clone()
      .lerp(stripe, clamp(0.57 + 1.3 * sin(31 * t)))
      .lerp(ivory, clamp((t - 0.84) * 32))
  })
  b.oval(ivory, 42, 49, -10, 7.68)
  const o = b.finish()
  const p = o.geometry.attributes.position
  const source = p.array.slice()
  return function (t, pet) {
    for (let i = 0; i < p.count; i++) {
      const x = source[i * 3],
        y = source[i * 3 + 1],
        z = source[i * 3 + 2]
      const sway = bell(y - 54, 26) * (1 + 0.9 * pet)
      p.setXYZ(i, x + 5 * sway * sin(2.18 * t + y * 0.02), y, z + 13 * sway * cos(1.85 * t))
    }
    p.needsUpdate = true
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
}

export function makeCat() {
  const object = new T.Group()
  object.userData.action = 'cat'
  const model = group(object)
  model.scale.setScalar(0.01)
  const fur = coat()
  const shiny = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.035, roughness: 0.32 })
  const glint = new T.MeshBasicMaterial({ vertexColors: true })
  const head = group(model, 0, 63.5, 6.8)
  const animateFace = face(head, fur, shiny, glint)
  const paws = body(model, fur)
  const animateTail = tail(model, fur)
  contactShadow(model)
  return {
    object,
    update(t, state = {}) {
      const { look = 0, pet = 0, eat = 0 } = state
      head.position.y = 63.5 + 0.56 * sin(t * 2.53) + 1.2 * pet - 3 * eat
      head.rotation.y = look * 0.39 + 0.037 * sin(0.73 * t)
      head.rotation.z = 0.045 * sin(1.35 * t) + 0.19 * pet + 0.035 * sin(18 * t) * eat
      head.rotation.x = -0.035 + (0.19 + 0.09 * sin(t * 17)) * eat - 0.1 * pet
      animateFace(t, pet, eat)
      animateTail(t, pet)
      paws[0].rotation.x = -0.83 * pet
      paws[1].rotation.x = -0.27 * eat
    },
  }
}
