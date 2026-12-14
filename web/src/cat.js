import { catCoat } from './catCoats.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { cos, sin, exp, PI, abs } = Math
const v = (x, y, z) => new T.Vector3(x, y, z)
const clamp = (x) => Math.max(0, Math.min(1, x))
const bell = (x, w) => exp(-(x * x) / (w * w))
const ginger = new T.Color(0xffaa4e)
const stripe = new T.Color(0xce561d)
const ivory = new T.Color(0xfff4db)
const peach = new T.Color(0xff9d89)
const ink = 0x301721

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
  function stroke(paint, r, whisker, pts) {
    const path = new T.CatmullRomCurve3(pts.map((p) => v(...p)))
    const strand = new T.TubeGeometry(path, (pts.length - 1) * 6, r, 6)
    const { position, normal, uv } = strand.attributes
    // Taper the ends of each whisker or curved expression line.
    for (let i = 0; i < position.count; i++) {
      const x = uv.getX(i)
      const taper = whisker ? x * 0.27 : Math.pow(2 * x - 1, 6) * 0.62
      position.setXYZ(
        i,
        position.getX(i) - r * taper * normal.getX(i),
        position.getY(i) - r * taper * normal.getY(i),
        position.getZ(i) - r * taper * normal.getZ(i),
      )
    }
    if (whisker) {
      oval(paint, ...pts[0], r, r, r, 10)
      const tip = r * 0.73
      oval(paint, ...pts[pts.length - 1], tip, tip, tip, 10)
    }
    return add(strand, paint)
  }
  function finish() {
    const o = new T.Mesh(mergeGeometries(parts), material)
    parent.add(o)
    parts.forEach((p) => p.dispose())
    return o
  }
  return {
    add,
    oval,
    finish,
    line: (paint, r, ...pts) => stroke(paint, r, false, pts),
    whisker: (paint, r, ...pts) => stroke(paint, r, true, pts),
  }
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
    bumpScale: style.name === 'devon' ? 0.05 : 0.06,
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
  const chin = -8.5 + 0.05 * a
  const blaze = 11 - 1.35 * a + 0.012 * a * a
  return base.lerp(ivory, clamp((Math.max(chin, blaze) - y) * 0.94) * clamp(z / 7))
}

// The cheeks and little round muzzle are part of one continuous surface.
// Depth is shared by the coat baker, the mesh and each stroke of the smile.
function faceRadius(y) {
  return 34.9 + 2.6 * bell(y + 0.39, 0.54) - 1.95 * y
}

function faceDepth(x, y) {
  const h = y / 27
  const z = Math.sqrt(Math.max(0, 1 - h * h - (x / faceRadius(h)) ** 2))
  return z * (27 - 1.6 * h + 4.1 * bell(x, 12) * bell(y + 10, 7.6))
}

const blush = new T.Color(0xff898e)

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
      const x = -cos(t) * r * faceRadius(ny)
      const y = ny * 27
      const z = sin(t) * r * 27
      const sample = sampleFur(x, y, z)
      const patch = ((abs(x) - 23.65) / 5.25) ** 2 + ((y + 9.15) / 4.05) ** 2
      const pink = clamp((1.13 - patch) * 3.2) * clamp(z / 10)
      sample.lerp(blush, 0.82 * pink).multiplyScalar(0.988 + 0.022 * noise())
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
  const pivot = group(parent, side * (wide ? 20 : 17.45), wide ? 10 : 13, 0)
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
    const w = 1.43 - t * 1.14
    p.setXYZ(i, x * width * w + side * ((wide ? 11 : 9.15) * t), t * height - 5, z * 9.5 * w + 1)
    const a = abs(x) / Math.max(0.001, Math.sqrt(4 * t * (1 - t)))
    const inner = clamp(((wide ? 0.8 : 0.73) - a) * 10) * clamp((0.89 - t) * 20) * clamp((t - 0.26) * 20)
    colors.push(
      base
        .clone()
        .lerp(rim, inner)
        .lerp(innerEar, clamp(inner * 2 - 1) * clamp((0.58 - a) * 9) * clamp((0.825 - t) * 17)),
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
  const pivot = group(parent, side * 14.6, -1.85, faceDepth(14.6, -1.85) - 0.55)
  pivot.rotation.y = side * 0.35
  pivot.rotation.z = side * style.tilt
  pivot.scale.set(...style.eyeSize, 1)
  const lid = group(pivot)
  const eye = batch(lid, shiny)
  const sea = new T.Color(style.iris),
    deep = new T.Color(style.irisDeep)
  const pupil = new T.Color(0x211324),
    rim = new T.Color(ink)
  // Concentric iris rings on one smooth dome avoid intersecting spheres
  // and keep the eye perfectly round from the sides.
  const iris = new T.SphereGeometry(1, 40, 32).rotateX(PI / 2).scale(7.12, 6.95, 3.85)
  const width = style.name === 'orange' ? 5.15 : 4.26
  eye.add(iris, (x, y, z) => {
    const d = Math.hypot(x, y)
    if (z < 0) return rim
    const hue = sea.clone().lerp(deep, clamp((y + 5.8) / 10.6))
    const center = Math.hypot(x + 0.19 * side, y - 0.62)
    return hue.lerp(pupil, clamp((width + 0.29 - center) * 2)).lerp(rim, clamp((d + 0.07 * y - 6.05) * 2.5))
  })
  eye.finish()
  const sparks = batch(lid, glint)
  sparks.oval(0xfff9dd, -1.89, 2.75, 3.27, 1.71)
  sparks.oval(0xc1f5ff, 2.56, -2.16, 3.48, 0.8)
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
  const skull = new T.SphereGeometry(1, 80, 56)
  const p = skull.attributes.position
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i),
      x = p.getX(i) * faceRadius(h),
      y = h * 27
    p.setXYZ(i, x, y, p.getZ(i) > 0 ? faceDepth(x, y) : p.getZ(i) * 27)
  }
  skull.computeVertexNormals()
  head.add(new T.Mesh(skull, headCoat(fur, style)))
  const features = batch(head, shiny)
  for (const s of [-1, 1]) {
    const smile = [
      [0, -10.4],
      [2.3, -12],
      [4.6, -11.8],
      [6.2, -10.1],
    ]
    features.line(ink, 0.62, ...smile.map(([x, y]) => [s * x, y, faceDepth(x, y) + 0.27]))
  }
  features.line(ink, 0.49, [0, -8.4, faceDepth(0, -8.4) + 0.27], [0, -10.5, faceDepth(0, -10.5) + 0.27])
  const nose = new T.SphereGeometry(1, 24, 18)
  const np = nose.attributes.position
  for (let i = 0; i < np.count; i++) {
    const y = np.getY(i)
    np.setXYZ(i, np.getX(i) * (2.48 + y * 1.25), y * 1.67 - 7.5, np.getZ(i) * 1.43 + 29.73)
  }
  nose.computeVertexNormals()
  features.add(nose, style.nose)
  features.finish()
  const whiskers = batch(head, fur)
  for (const s of [-1, 1])
    for (const angle of [-1, 0, 1]) {
      whiskers.whisker(
        style.name === 'siamese' ? 0xfff1d4 : 0x583232,
        0.415,
        [s * 12, -11.6 + angle * 1.5, 25.7],
        [s * 26, -11 + angle * 3.7, 24.2],
        [s * ((style.name === 'devon' ? 37 : 41) - 0.7 * angle), -12.8 + angle * 7, 21],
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

// Smooth elliptical sections from shoulder to toes. A single skin keeps
// the profile soft even when the cat presents the undersides of its paws.
function loft(profile, shape) {
  const curve = new T.CatmullRomCurve3(profile.map((p) => v(...p)))
  const mesh = new T.SphereGeometry(1, 48, 40)
  const { position: p, uv } = mesh.attributes
  const ring = v(0, 0, 0)
  for (let i = 0; i < p.count; i++) {
    const angle = uv.getX(i) * 2 * PI
    curve.getPoint(1 - uv.getY(i), ring)
    const { x: w, y, z: d } = ring
    const point = shape(-cos(angle) * w, y, sin(angle) * d)
    p.setXYZ(i, ...point)
  }
  mesh.computeVertexNormals()
  return mesh
}

function body(object, fur, style) {
  const torso = group(object)
  const b = batch(torso, fur)
  const tabby = style.name === 'orange',
    fluffy = style.name === 'ragdoll',
    pointed = style.name === 'siamese'
  const base = new T.Color(style.torso),
    bib = new T.Color(style.bib),
    pawColor = new T.Color(style.paw)
  const haunch = loft(
    [
      [0, 57, 0],
      [15, 51, 14],
      [21, 42, 19],
      [25, 33, 22],
      [31, 23, 24],
      [33, 15, 24],
      [31, 6, 21],
      [24, 1, 16],
      [0, -0.3, 0],
    ],
    (x, y, z) => {
      const ruff = fluffy ? bell(y - 35, 10) : 0
      return [
        x * (1 + 0.064 * ruff),
        y,
        z - 6 + ruff * 0.87 + 4 * bell(y - 39, 13) + 4 * bell(abs(x) - 23, 8) * bell(y - 10, 10),
      ]
    },
  )
  b.add(haunch, (x, y, z) => {
    const a = abs(x)
    const breast = 13 + 5 * bell(y - 33, 11)
    const c = base.clone().lerp(bib, clamp(z / 6) * clamp((breast - a) * 0.4))
    if (tabby)
      c.lerp(
        stripe,
        clamp((a - 22) * 0.12) *
          clamp(1.26 * bell(y - 16 - 0.26 * (a - 28), 1.8) + 1.3 * bell(y - 22 - 0.19 * (a - 28), 1.8)),
      )
    return c.multiplyScalar(
      1 - 0.44 * bell(y - 38, 9) - 0.31 * bell(y, 7) - 0.25 * bell(a - 11, 8) * bell(y - 15, 12),
    )
  })
  for (const side of [-1, 1]) {
    b.oval(
      (x, y) => pawColor.clone().lerp(base, clamp((y - (pointed ? 7.5 : 6)) * 0.36)),
      side * 22,
      5.35,
      8.4,
      9,
      5.66,
      10.4,
      28,
    )
  }
  b.finish()
  let pads
  const paws = [-1, 1].map((s) => {
    const joint = group(object, s * 10, 30, 8)
    joint.scale.x = style.bodyWidth
    const paw = batch(joint, fur)
    const sleeve = loft(
      [
        [0, 12, 0],
        [7, 8, 6],
        [9, 1, 9],
        [8.5, -9, 9],
        [8.1, -16, 8.6],
        [9.1, -21, 10.5],
        [9.1, -25, 11],
        [7, -29, 9],
        [0, -30, 0],
      ],
      (x, y, z) => {
        const tips = clamp((z - 4) * 0.15) * clamp((-y - 18) * 0.13)
        const toes = bell(abs(x) - 2.55, 0.8)
        return [x + s * (1.7 - 2.4 * clamp((-y - 2) * 0.05)), y, z + 4.1 - 0.24 * y - 1.34 * toes * tips]
      },
    )
    paw.add(sleeve, (x, y, z) => {
      const c = base.clone()
      if (tabby) c.lerp(stripe, 0.87 * bell(y + 9.7 + s * x * 0.22, 1.72) * clamp(s * x * 0.13 + 0.51))
      c.lerp(pawColor, pointed ? clamp((-y - 5) * 0.071) : clamp((-y - 15 + 0.12 * s * x) * 0.5))
      if (fluffy) c.lerp(bib, clamp((y + 15) / 14) * clamp((4 - x * s) / 6))
      const groove = bell(abs(x + s * 0.7) - 2.55, 0.85) * clamp((z - 15) * 0.22) * clamp((-y - 18) * 0.22)
      return c.multiplyScalar(1 - 0.27 * groove - 0.23 * bell(y + 30, 3) - 0.28 * bell(y - 9, 8))
    })
    if (s < 0) {
      const beans = batch(joint, fur)
      beans.oval(peach, 0, -29.9, 10, 3.55, 0.88, 3, 18)
      for (const dx of [-1, 0, 1]) beans.oval(peach, 4.5 * dx, -29.21, 16.1, 1.76, 1.01, 1.96, 16)
      pads = beans.finish()
    }
    paw.finish()
    return joint
  })
  return { paws, torso, pads }
}

function tail(object, fur, style) {
  const b = batch(object, fur)
  const r = style.tailSize
  const standing = [
    [10, 13, -18],
    [29, 11, -31],
    [43, 16, -22],
    [49, 29, -17],
    [49, 43, -14],
    [43, 53, -11],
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
    sides = 20
  const path = new T.TubeGeometry(curve, rings, r, sides)
  const uv = path.attributes.uv
  const tip = style.name === 'orange' ? ivory : new T.Color(style.name === 'ragdoll' ? 0x65748d : style.ear)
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
  const cap = b.oval(tip, 0, 0, 0, r, r, r, 24)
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
  const { paws, torso, pads } = body(model, fur, style)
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
      paw.position.set(sign * 10.25 - 12 * sleep, 30 - 11.7 * sleep, 8 - 1 * sleep)
      paw.rotation.x = -0.62 * sleep - bound * (0.9 + sign * 0.12)
      paw.position.z += bound * 12
    })
    paws[0].rotation.x -= 0.83 * pet
    pads.visible = paws[0].rotation.x < -0.24
    paws[1].rotation.x -= 0.27 * eat + play * (0.41 + 0.38 * bat)
    paws[1].rotation.z = play * (0.22 + 0.21 * bat)
    paws[1].position.z += play * 6
  }
  update(0)
  return { object, update }
}
