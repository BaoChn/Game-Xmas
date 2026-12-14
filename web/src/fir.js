import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const { sin, cos, PI } = Math
const V = (x, y, z) => new T.Vector3(x, y, z)
const gold = 0xffba44,
  ruby = 0xb4071e,
  green = 0x0d5745,
  cream = 0xffebbf

// A repeatable tree keeps saved ornaments on their original boughs.
function randomSequence() {
  let seed = 18591224
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Crossed, tapered foliage strips carry a procedural texture of individual needles.
function needleMap() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const g = canvas.getContext('2d')
  const random = randomSequence()
  const stroke = (x, y, x1, y1, w, c) => {
    g.strokeStyle = c
    g.lineWidth = w
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x1, y1)
    g.stroke()
  }
  const sprig = (x, y, angle, len, span, count) => {
    const dx = cos(angle),
      dy = sin(angle)
    stroke(x, y, x + dx * len, y + dy * len, 7, '#81997b')
    for (let j = 0; j < count; j++) {
      const t = random()
      const side = (j % 2 ? -1 : 1) * (0.37 + random() * 0.95)
      const length = span * (1 - t * 0.46) * (0.48 + random() * 0.6)
      const tx = x + dx * len * t,
        ty = y + dy * len * t
      const val = 125 + Math.floor(t * 57 + random() * 70)
      stroke(
        tx,
        ty,
        tx + length * cos(angle + side),
        ty + length * sin(angle + side),
        2.1 + 3 * random(),
        'rgb(' + val + ',' + val + ',' + val + ')',
      )
    }
  }
  for (let side of [-1, 1]) {
    for (let j = 0; j < 7; j++)
      sprig(j * 56 + random() * 17, 128, side * (0.85 - j * 0.048), 110 - j * 6, 41, 49)
  }
  sprig(0, 128, 0, 466, 56, 450)
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 2
  return map
}

function crown(parent, outside, random) {
  const pos = [],
    colors = [],
    uv = [],
    indices = [],
    caps = [],
    shades = []
  const tint = new T.Color()
  const addStrip = (a, b, w, axis, shade) => {
    const start = pos.length / 3
    for (const [t, sign] of [
      [0, -1],
      [0, 1],
      [1, -1],
      [1, 1],
    ]) {
      const pt = a
        .clone()
        .lerp(b, t)
        .addScaledVector(axis, sign * w * (1 - 0.24 * t))
      pos.push(pt.x, pt.y, pt.z)
      uv.push(t, sign * 0.5 + 0.5)
      const c = tint.clone().multiplyScalar((0.35 + t * 1.15) * shade)
      colors.push(c.r, c.g, c.b)
    }
    indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2)
  }
  // Snow hangs down at the edges of the upper surface, showing the dark needles below.
  function snow(a, b, w, slope, heading) {
    const middle = a.clone().lerp(b, 0.5)
    const geo = new T.SphereGeometry(1, 10, 6)
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      p.setXYZ(
        i,
        x * w * (1 + 0.09 * z),
        y * w * 0.53 + 0.09 * w * sin(z * 6 + x * 4),
        z * a.distanceTo(b) * 0.57,
      )
      const color = new T.Color(0xe7efff).multiplyScalar((0.71 + 0.29 * y) * (0.9 + 0.1 * z))
      shades.push(color.r, color.g, color.b)
    }
    geo
      .rotateX(slope)
      .rotateY(heading)
      .translate(middle.x, middle.y + 9, middle.z)
    caps.push(geo)
  }
  for (let level = 0; level <= 13; level++) {
    const h = level / 13
    const r = 18 + 168 * (1 - h) ** 0.94
    const count = Math.round(6 + r * 0.09)
    const phase = random() * 2 * PI
    for (let j = 0; j < count; j++) {
      const angle = phase + ((j + random() * 0.28) * 2 * PI) / count
      const radius = r * (0.9 + random() * 0.16)
      const rootY = 169 + 315 * h + random() * 16
      const snowLoad = outside ? Math.max(0, 35 - 19 * level) : 0
      const drop = (1 - h) * 76 + random() * 17 - 14 * h + snowLoad
      const direction = V(sin(angle), 0, cos(angle)),
        right = V(cos(angle), 0, -sin(angle))
      const bend = (random() - 0.5) * 0.18 * radius
      const at = (t) =>
        V(0, rootY - drop * (t + 0.31 * sin(PI * t)) + 3 * t ** 6, 0)
          .addScaledVector(direction, radius * t)
          .addScaledVector(right, bend * t)
      tint.set(outside ? 0x326355 : 0x337852).lerp(new T.Color(0x73a05b), random() * 0.4)
      const width = 13 + radius * 0.065
      const number = 3 + Math.floor(radius / 30)
      const light = 0.77 + 0.53 * random()
      for (let k = 0; k < number; k++) {
        const t = k / number
        const s = Math.min(1, (k + 1.8) / number)
        const a = at(t),
          b = at(s)
        const value = (0.31 + 1.13 * t) * light
        addStrip(a, b, width, right, value)
        addStrip(a, b, width * 0.95, V(0, 1, 0), value * 0.79)
        for (const side of [-1, 1]) {
          const axis = right
            .clone()
            .multiplyScalar(0.55 * side)
            .add(V(0, 0.8, 0))
          const tip = b
            .clone()
            .addScaledVector(right, (1 - t * 0.65) * side * width * (0.74 + random() * 0.65))
          tip.y += width * (0.22 + random() * 0.96)
          addStrip(a, tip, width * 0.76, axis, value * 0.94)
        }
      }
      for (const side of [-1, 1]) {
        const axis = right
          .clone()
          .multiplyScalar(0.76 * side)
          .add(V(0, 0.48, 0))
        const sprig = at(0.64).addScaledVector(right, width * 0.3 * side)
        const tip = at(1)
          .addScaledVector(right, width * 0.43 * side)
          .addScaledVector(direction, width * 0.22)
        tip.y += 6 + 5 * sin(angle * 3)
        addStrip(sprig, tip, width * 0.45, axis, light * 1.35)
        addStrip(sprig, tip, width * 0.46, V(0, 1, 0), light)
      }
      if (outside && random() < 0.92 && level < 13) {
        const a = at(0.31),
          b = at(1.0)
        snow(a, b, width * 0.95, Math.atan2(a.y - b.y, radius * 0.62), angle)
      }
    }
  }
  const foliage = new T.BufferGeometry()
  foliage.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  foliage.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  foliage.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  foliage.setIndex(indices)
  foliage.computeVertexNormals()
  const mat = new T.MeshLambertMaterial({
    map: needleMap(),
    alphaTest: 0.5,
    side: T.DoubleSide,
    vertexColors: true,
    emissive: outside ? 0x031311 : 0x051709,
  })
  parent.add(new T.Mesh(foliage, mat))
  if (caps.length) {
    const geo = mergeGeometries(caps)
    geo.computeVertexNormals()
    geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
    parent.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true })))
    caps.forEach((g) => g.dispose())
  }
}

// Small sculpted items share a vertex-colored material and one draw per batch.
function sculpt(parent, material) {
  const pieces = []
  function add(geo, color) {
    const n = geo.attributes.position.count
    const c = new T.Color(color)
    const rgb = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(rgb, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    geo.deleteAttribute('uv')
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i))
    pieces.push(geo)
    return geo
  }
  const ball = (color, x, y, z, w, h = w, d = w) =>
    add(new T.SphereGeometry(1, 16, 12).scale(w, h, d).translate(x, y, z), color)
  const box = (color, x, y, z, w, h, d, rad = 0) =>
    add(
      (rad ? new RoundedBoxGeometry(w, h, d, 1, rad) : new T.BoxGeometry(w, h, d)).translate(x, y, z),
      color,
    )
  const pipe = (color, w, coords) =>
    add(
      new T.TubeGeometry(new T.CatmullRomCurve3(coords.map((p) => V(...p))), coords.length * 4, w, 6),
      color,
    )
  function finish() {
    const combined = mergeGeometries(pieces)
    pieces.forEach((p) => p.dispose())
    if (!parent) return combined
    const mesh = new T.Mesh(combined, material)
    parent.add(mesh)
    return mesh
  }
  return { add, ball, box, pipe, finish }
}

function star(form, x, y, z, r) {
  const p = []
  for (let i = 0; i < 10; i++) {
    const d = r * (i % 2 ? 0.44 : 1)
    p.push([d * sin((PI * i) / 5), d * cos((PI * i) / 5), 0])
  }
  for (let j = 0; j < 10; j++) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([0, 0, r * 0.31, ...p[(j + 1) % 10], ...p[j]], 3))
    g.computeVertexNormals()
    form.add(g.translate(x, y, z), j % 2 ? gold : cream)
  }
}

function parcels(form, parent) {
  const shadows = []
  for (const [x, z, w, h, color, ribbon, angle] of [
    [-68, 118, 85, 66, green, gold, -0.4],
    [85, 129, 65, 39, cream, ruby, -0.2],
    [20, 170, 87, 81, ruby, gold, 0.1],
    [131, 93, 53, 57, green, ruby, 0.36],
    [-50, 188, 52, 36, ruby, cream, 0.44],
  ]) {
    const length = w * 0.82
    shadows.push(new T.PlaneGeometry(w * 2.7, w * 2.2).rotateX(-PI / 2).translate(x, 4.7, z))
    const piece = (tint, px, py, pz, sx, sy, sz) => {
      const g = new RoundedBoxGeometry(sx, sy, sz, 1, 0.94)
      form.add(g.translate(px, py, pz).rotateY(angle).translate(x, 0, z), tint)
      // Gentle self-shadowing under the lid and where the boxes rest on the floor.
      const { position, color } = g.attributes
      for (let i = 0; i < position.count; i++) {
        const t = Math.max(0, Math.min(1, position.getY(i) / h))
        const shade = 0.45 + 0.83 * t
        color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade)
      }
    }
    piece(color, 0, h / 2, 0, w, h, length)
    piece(color, 0, h - 5, 0, w + 2, 11, length + 2)
    piece(ribbon, 0, h / 2, 0, w + 4, h + 2, 8)
    piece(ribbon, 0, h / 2, 0, 9, h + 3, length + 4)
    for (const side of [-1, 1]) {
      const loop = new T.TorusGeometry(1, 0.135, 5, 15)
      loop
        .scale(w * 0.122, w * 0.055, w * 0.32)
        .rotateZ(side * 0.45)
        .translate(w * 0.1 * side, h + w * 0.065, 0)
        .rotateY(angle)
        .translate(x, 0, z)
      form.add(loop, ribbon)
    }
  }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
    void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 coord;
    void main(){gl_FragColor=vec4(.035,.02,.05,.74*(1.-smoothstep(.15,1.,length(coord))));}`,
  })
  const shadow = new T.Mesh(mergeGeometries(shadows), mat)
  shadows.forEach((g) => g.dispose())
  shadow.raycast = () => {}
  shadow.renderOrder = -5
  parent.add(shadow)
}

function garland(parent, random) {
  const centers = [],
    corners = [],
    values = [],
    indices = []
  const add = (x, y, z, scale) => {
    const phase = random() * PI * 2,
      start = centers.length / 3
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      centers.push(x, y, z)
      corners.push(u, v)
      values.push(scale, phase)
    }
    indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2)
  }
  for (let j = 0; j < 204; j++) {
    const t = j / 204,
      a = t * PI * 2 * 7.5
    const r = 175 - 151 * t + random() * 4
    add(r * sin(a), 109 + 382 * t + 4 * sin(5 * a), r * cos(a), 14 + random() * 10)
  }
  add(0, 540, 8, 65)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(centers, 3))
  g.setAttribute('corner', new T.Float32BufferAttribute(corners, 2))
  g.setAttribute('bulb', new T.Float32BufferAttribute(values, 2))
  g.setIndex(indices)
  const material = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, energy: { value: 0 } },
    vertexShader: `attribute vec2 corner;
      attribute vec2 bulb;
      uniform float energy;
      varying vec2 uvLight;
      varying float phase;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xy+=corner*bulb.x*(1.+energy*.5);
        p.z+=2.;
        uvLight=corner;phase=bulb.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `uniform float time,energy;
      varying vec2 uvLight;
      varying float phase;
      void main(){
        float b=.82+.18*cos(phase+time*2.7)+energy*.36;
        float r=length(uvLight);
        float light=b*(.68*exp(-4.8*r)+.85*(1.-smoothstep(.055,.115,r)));
        gl_FragColor=vec4(vec3(1.48,.79,.26)*light+vec3(.19,.22,.61)*(1.-smoothstep(.045,.093,r)),1.);
      }`,
  })
  const bulbs = new T.Mesh(g, material)
  bulbs.raycast = () => {}
  parent.add(bulbs)
  bulbs.layers.set(1)
  return (game) => {
    material.uniforms.time.value = game.t
    material.uniforms.energy.value = Math.min(1, (game.magic || 0) * 0.42)
  }
}

// The eight selectable designs have real relief. The meshes are cached so all
// instances of the same design reuse their position, normal and color buffers.
function ornamentGeometry(i) {
  const form = sculpt()
  const { box, ball, add, pipe } = form
  function cut(color, vertices) {
    const shape = new T.Shape(vertices.map(([x, y]) => new T.Vector2(x, y)))
    const settings = { depth: 4, bevelThickness: 1, bevelSize: 1, bevelSegments: 2 }
    add(new T.ExtrudeGeometry(shape, settings).translate(0, 0, -2), color)
  }
  if (i === 1) {
    ball(ruby, 0, -2, 0, 16.5)
    add(new T.CylinderGeometry(4, 4.6, 5, 10).translate(0, 15, 0), gold)
    add(new T.TorusGeometry(16.45, 0.81, 6, 32).rotateX(PI * 0.5).translate(0, -2, 0), gold)
  } else if (i === 2) {
    star(form, 0, 0, 0, 21)
  } else if (i === 3) {
    const dough = 0xc67932
    ball(dough, 0, 10, 0, 8, 8, 3.4)
    box(dough, 0, -3, 0, 14, 16, 7, 3)
    for (const s of [-1, 1]) {
      add(new RoundedBoxGeometry(16, 7, 6, 2, 3).rotateZ(s * 0.24).translate(s * 8, 0, 0), dough)
      add(new RoundedBoxGeometry(8, 14, 6, 2, 3).rotateZ(s * 0.45).translate(s * 6, -12, 0), dough)
      ball(cream, 3 * s, 11, 3.3, 1.2)
      ball(ruby, 0, -3 + s * 2.4, 3.5, 1.4)
    }
    pipe(cream, 0.73, [
      [-3, 9, 3],
      [0, 7, 3],
      [3, 9, 3],
    ])
  } else if (i === 4) {
    const profile = [
      [0, 12],
      [4, 11],
      [8, 8],
      [10, 3],
      [12, -8],
      [16, -12],
      [16, -14],
      [0, -14],
    ]
    add(
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        20,
      ),
      gold,
    )
    ball(gold, 0, -14, 0, 3.4)
    for (const s of [-1, 1]) ball(ruby, s * 4, 11, 3, 5.8, 3.1, 3)
    ball(ruby, 0, 10, 5, 3)
  } else if (i === 5) {
    const cane = [
      [-7, 7, 0],
      [-6, 13, 0],
      [0, 16, 0],
      [7, 13, 0],
      [6, 1, 0],
      [1, -17, 0],
    ]
    pipe(cream, 3, cane)
    const path = new T.CatmullRomCurve3(cane.map((p) => V(...p)))
    const spiral = []
    for (let k = 0; k <= 70; k++) {
      const t = k / 70,
        center = path.getPointAt(t),
        tangent = path.getTangentAt(t)
      const a = 14 * PI * t
      center.addScaledVector(V(-tangent.y, tangent.x, 0), cos(a) * 2.74)
      center.z += sin(a) * 2.74
      spiral.push(center)
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3(spiral), 85, 1.1, 6), ruby)
  } else if (i === 6) {
    cut(green, [
      [-5, 14],
      [10, 14],
      [6, -12],
      [-1, -16],
      [-14, -15],
      [-17, -11],
      [-14, -6],
      [-7, -6],
    ])
    box(cream, 2, 13, 0, 20, 8, 10, 2)
    ball(ruby, -12, -11, 0, 6, 5, 3.6)
    ball(gold, 2, 1, 3, 2.5)
  } else if (i === 7) {
    for (let k = 0; k < 6; k++) {
      const a = (PI * k) / 3
      const ray = (x, y, thickness, length, angle) => {
        add(new T.BoxGeometry(thickness, length, 2.8).rotateZ(angle).translate(x, y, 0).rotateZ(a), 0xadf1ff)
      }
      ray(0, 9, 3, 19, 0)
      for (const s of [-1, 1]) ray(2.5 * s, 11, 2.3, 8, -s * 0.78)
    }
    ball(cream, 0, 0, 0, 3.6)
  } else {
    for (const s of [-1, 1]) {
      cut(ruby, [
        [0, 4],
        [15 * s, 13],
        [18 * s, 10],
        [18 * s, 0],
        [14 * s, -3],
      ])
      cut(ruby, [
        [0, 3],
        [8 * s, 0],
        [14 * s, -15],
        [8 * s, -13],
        [4 * s, -16],
      ])
    }
    box(0xf2302c, 0, 4, 2, 8, 10, 9, 2)
  }
  return form.finish()
}

// User placements are authored against the reference framing so old saves keep
// working. Walk the camera ray to the front envelope of the tree's tapered crown.
function dressTree(parent) {
  const ornaments = new T.Group()
  parent.add(ornaments)
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.13,
    roughness: 0.28,
    side: T.DoubleSide,
  })
  const templates = new Map()
  material.addEventListener('dispose', () => templates.forEach((g) => g.dispose()))
  let previous = []
  return (data = []) => {
    if (data.length === previous.length && data.every((v, i) => previous[i] === v)) return
    previous = data.slice()
    ornaments.clear()
    for (const [index, o] of data.entries()) {
      if (!templates.has(o.i)) templates.set(o.i, ornamentGeometry(o.i))
      const model = new T.Mesh(templates.get(o.i), material)
      const sx = (836 - o.x) / 1200,
        sy = (o.y - 360) / 1200
      let z = 234
      for (; z > 28; z -= 3) {
        const width = 232 - (550 - o.y - sy * z) * 0.42
        if (Math.hypot(o.x - 310 + sx * z, z) <= width) break
      }
      model.position.set(o.x - 310 + sx * z, 660 - o.y + sy * z, z)
      model.scale.setScalar((o.size / 40) * (1 - z / 1200))
      model.rotation.set(0, Math.atan(sx), -o.rot, 'YXZ')
      model.userData.ornament = index
      ornaments.add(model)
      model.layers.set(1)
    }
  }
}

export function makeFir(outside = false) {
  const object = new T.Group()
  object.userData.action = outside ? 'pine' : 'tree'
  const random = randomSequence()
  const shine = new T.MeshStandardMaterial({ roughness: 0.22, metalness: 0.29, vertexColors: true })
  const wood = new T.MeshLambertMaterial({ vertexColors: true })
  const trunk = sculpt(object, wood)
  trunk.add(new T.CylinderGeometry(6, 14, 525, 12).translate(0, 242, 0), 0x69452b)
  if (!outside) {
    const gifts = sculpt(
      object,
      new T.MeshStandardMaterial({ roughness: 0.49, metalness: 0.08, vertexColors: true }),
    )
    parcels(gifts, object)
    const pile = gifts.finish()
    pile.position.y = 3.5
    pile.userData.action = 'parcel'
  }
  trunk.finish()
  crown(object, outside, random)
  const form = sculpt(object, shine)
  form.add(new T.CylinderGeometry(1, 3, 30, 8).translate(0, 514, 0), gold)
  for (let j = 0; j < 19; j++) {
    const h = (j + random() * 0.5) / 19
    const a = (j * 2.4) % (2 * PI)
    const d = 190 - 155 * h
    const x = d * sin(a),
      z = d * cos(a),
      y = 116 + 342 * h
    const r = (1 - 0.24 * h) * (12 + random() * 4)
    form.ball(j % 3 === 0 ? gold : ruby, x, y, z, r)
    form.add(new T.CylinderGeometry(3, 4, 5, 8).translate(x, y + r, z), gold)
  }
  form.finish()
  const topper = sculpt(object, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  star(topper, 0, 540, 0, 30)
  topper.finish().rotation.y = 0.32
  const update = garland(object, random)
  return { object, update, setOrnaments: dressTree(object) }
}
