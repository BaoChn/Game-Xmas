import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeGlobe } from './globe'

const { sin, cos, PI } = Math
const tau = 2 * PI
const top = -780
const frameRatio = 366 / 490

function put(parent, node, x = 0, y = 0, z = 0) {
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

function group(parent, ...args) {
  return put(parent, new T.Group(), ...args)
}

function mesh(parent, geometry, material, ...args) {
  return put(parent, new T.Mesh(geometry, material), ...args)
}

function box(parent, mat, w, h, d, x, y, z, radius = 0) {
  const g = radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new T.BoxGeometry(w, h, d)
  return mesh(parent, g, mat, x, y, z)
}

function lathe(parent, mat, points, n = 64) {
  return mesh(
    parent,
    new T.LatheGeometry(
      points.map((p) => new T.Vector2(...p)),
      n,
    ),
    mat,
  )
}

const finish = (color, roughness = 0.5, metalness = 0, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })

function paint(w, h, draw) {
  const source = document.createElement('canvas')
  source.width = w
  source.height = h
  draw(source.getContext('2d'), w, h)
  const texture = new T.CanvasTexture(source)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function rng(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// Long interleaving walnut fibres bend around natural knots. Generate once for
// the whole surface, preserving continuity in the grain and across camera moves.
function walnut(ctx, w, h) {
  const random = rng(34)
  const pixels = ctx.createImageData(w, h)
  const grain = Array.from({ length: 8192 }, () => random() - 0.5)
  const noise = (i) => grain[~~i & 8191]
  for (let j = 0; j < h; j++) {
    const y = j * 2
    const panel = Math.floor(y / 330)
    const joint = Math.min(y % 330, 330 - (y % 330))
    for (let i = 0; i < w; i++) {
      const x = i / 118
      const wave =
        10 * sin(x * 1.5 + y * 0.013) + 9 * sin(x * 0.55 + y * 0.023) + 3.1 * sin(x * 3.8 + y * 0.029)
      const knot =
        Math.exp(-((i / 104 - 5.4) ** 2 + (j / 67 - 5.3) ** 2)) +
        0.8 * Math.exp(-((i / 106 - 9.9) ** 2 + (j / 51 - 3.7) ** 2))
      const v = 1050 + y + wave * 0.74 + 66 * knot + 87 * panel
      const tone =
        87 +
        24 * noise(panel) +
        8 * sin(v * 0.19) +
        10 * sin(v * 0.093 + x * 0.2) +
        8 * sin(v * 0.033 + 0.7 * sin(x)) +
        noise(v * 0.81) * 27 +
        noise(v * 4.4) * 24 +
        5 * sin(v * 0.51) +
        noise(v * 0.14) * 14 +
        15 * random() -
        33 * knot
      const value = tone * (joint === 0 ? 0.51 : joint === 2 ? 1.12 : 1)
      const k = (j * w + i) * 4
      pixels.data[k] = value
      pixels.data[k + 1] = value * 0.467
      pixels.data[k + 2] = value * 0.244
      pixels.data[k + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
}

let grainTexture
export function makeWalnut() {
  grainTexture ??= paint(1280, 888, walnut)
  const wood = grainTexture.clone()
  return finish(0xbdb0a2, 0.55, 0.09, { map: wood, bumpMap: wood, bumpScale: 1.4, envMapIntensity: 0.09 })
}

function bench(scene) {
  const mat = makeWalnut()
  mat.roughness = 0.37
  mat.metalness = 0.78
  mat.color.set(0xffcead)
  const board = mesh(scene, new T.PlaneGeometry(4450, 2580), mat, 836, top, -635)
  board.rotation.x = -PI / 2
  box(scene, finish(0x3b150a), 4450, 86, 2580, 836, top - 44, -635, 9)
}

function haloTexture(stops) {
  return paint(192, 192, (ctx) => {
    const gradient = ctx.createRadialGradient(96, 96, 0, 96, 96, 96)
    for (const [r, c] of stops) gradient.addColorStop(r, c)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 192, 192)
  })
}

function shadows() {
  const map = haloTexture([
    [0, '#100502'],
    [0.5, '#100502ee'],
    [0.67, '#170603b0'],
    [0.84, '#16040232'],
    [1, '#17030100'],
  ])
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  return (parent, w, h, x, z, angle = 0) => {
    const shadow = mesh(parent, new T.PlaneGeometry(w, h), material, x, top + 0.5, z)
    shadow.rotation.set(-PI / 2, angle, 0, 'YXZ')
    shadow.renderOrder = -2
    shadow.raycast = () => {}
    return shadow
  }
}

// The default print is a miniature alpine woodcut. A chosen photograph
// replaces only the print, leaving the brass and glazing in place.
function postcard(ctx, w, h) {
  const random = rng(203)
  const palette = ctx.createLinearGradient(0, 0, 0, h)
  palette.addColorStop(0, '#142442')
  palette.addColorStop(0.25, '#ac7282')
  palette.addColorStop(0.47, '#ffb677')
  palette.addColorStop(0.56, '#ffd890')
  palette.addColorStop(1, '#516098')
  ctx.fillStyle = palette
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#fff7d4'
  for (let i = 0; i < 91; i++) ctx.fillRect(w * random(), h * 0.34 * random(), 1 + random() * 2, 2)
  ctx.beginPath()
  ctx.arc(0.67 * w, 0.39 * h, 39, 0, tau)
  ctx.fill()
  const ridge = (y, color, a) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let i = 0; i <= w; i += 2) {
      ctx.lineTo(
        i,
        h * y + sin(i * 0.015 + a) * 29 + cos(i * 0.037 - a) * 13 + sin(i * 0.005) * 38 + random() * 8,
      )
    }
    ctx.lineTo(w, h)
    ctx.fill()
  }
  ridge(0.47, '#aa6670', 0)
  ridge(0.53, '#62567a', 2.7)
  ridge(0.6, '#334261', 4.3)
  const pine = (x, y, size, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x - size * 0.008, y - size, size * 0.016, size)
    for (let j = 1; j < 29; j++) {
      const t = j / 29,
        y1 = y - size + size * t * 0.91,
        r = size * (0.034 + t * 0.13)
      ctx.beginPath()
      ctx.moveTo(x, y1 - size * 0.065)
      ctx.lineTo(x + r * (0.75 + random() * 0.45), y1 + size * 0.078)
      ctx.lineTo(x, y1 + size * 0.04)
      ctx.lineTo(x - r * (0.8 + random() * 0.45), y1 + size * 0.078)
      ctx.fill()
    }
  }
  for (let i = 0; i < 102; i++) {
    const x = random() * w
    pine(x, h * 0.75 + 40 * sin(x / 180), 90 + random() * 110, '#273a52')
  }
  const snow = ctx.createLinearGradient(0, h * 0.68, 0, h)
  snow.addColorStop(0, '#ffdfc5')
  snow.addColorStop(1, '#8daadc')
  ridge(0.735, snow, 4)
  for (let i = 0; i < 18; i++) {
    const x = random() * w
    if (x > w * 0.43 && x < w * 0.71) continue
    pine(x, h * 0.87 + random() * 100, 170 + random() * 220, '#172841')
  }
  pine(52, h, 565, '#10192a')
  pine(w - 50, h, 407, '#10192a')
}

function gild() {
  return finish(0xe7a446, 0.25, 0.84, { envMapIntensity: 0.69 })
}

export function makeFrame(brass = gild()) {
  const object = new T.Group()
  const frame = group(object, 0, 306, 0)
  object.userData.action = 'photo'
  const patina = paint(460, 576, (ctx, w, h) => {
    const random = rng(75)
    const pixels = ctx.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      const x = i % w,
        y = Math.floor(i / w)
      const l = 165 + 65 * random() + 21 * sin(x / 25 + y / 77) + 14 * cos(x / 37 - y / 23) + 7 * cos(y * 0.8)
      pixels.data[i * 4] = pixels.data[i * 4 + 1] = pixels.data[i * 4 + 2] = l
      pixels.data[i * 4 + 3] = 255
    }
    ctx.putImageData(pixels, 0, 0)
  })
  const aged = finish(0x805020, 0.45, 0.76, { map: patina, bumpMap: patina, bumpScale: 0.28 })
  box(frame, finish(0x411d13), 484, 608, 33, 0, 0, 0, 8)
  box(frame, aged, 475, 600, 26, 0, 0, 17, 7)
  box(frame, finish(0xd7b782), 400, 524, 4, 0, 0, 32, 2)
  const holder = box(frame, aged, 44, 318, 31, 0, -138, -110, 4)
  holder.rotation.x = 0.55
  // Stepped lips inside and outside the patinated brass inset.
  for (const [width, height, depth, radius] of [
    [475, 600, 28, 8],
    [454, 578, 31, 4],
    [403, 527, 33, 7],
    [370, 494, 36, 3],
  ]) {
    // An extruded frame keeps clean bevel joins at all four corners.
    const rect = (w, h) => new T.Shape().moveTo(-w, -h).lineTo(w, -h).lineTo(w, h).lineTo(-w, h).closePath()
    const rim = rect(width / 2 + radius, height / 2 + radius)
    rim.holes.push(rect(width / 2 - radius, height / 2 - radius))
    mesh(
      frame,
      new T.ExtrudeGeometry(rim, {
        depth: 2,
        bevelSize: radius * 0.52,
        bevelThickness: radius * 0.78,
        bevelSegments: 4,
      }),
      brass,
      0,
      0,
      depth,
    )
  }
  const map = paint(549, 735, postcard)
  const print = new T.MeshBasicMaterial({ map, color: 0xe7d7bd })
  mesh(frame, new T.PlaneGeometry(366, 490), print, 0, 0, 36)
  const glazing = paint(128, 128, (ctx, w, h) => {
    const sheen = ctx.createLinearGradient(0, 0, w, h)
    sheen.addColorStop(0, '#fff4c938')
    sheen.addColorStop(0.38, '#ffefbb02')
    sheen.addColorStop(0.57, '#deeeff1c')
    sheen.addColorStop(0.64, '#ffeccc00')
    sheen.addColorStop(1, '#ffecce18')
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, w, h)
  })
  mesh(
    frame,
    new T.PlaneGeometry(366, 490),
    new T.MeshBasicMaterial({ map: glazing, transparent: true, depthWrite: false }),
    0,
    0,
    37,
  )
  const corners = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), brass, 40)
  const unit = new T.Object3D()
  let j = 0
  for (const x of [-214, 214])
    for (const y of [-276, 276]) {
      for (let i = 0; i < 10; i++) {
        const a = (tau * i) / 10
        unit.position.set(x + 12 * sin(a), y + 12 * cos(a), 33)
        unit.scale.set(3.2, 10, 4)
        unit.rotation.z = -a
        unit.updateMatrix()
        corners.setMatrixAt(j++, unit.matrix)
      }
    }
  frame.add(corners)
  let current = '',
    chosen
  const loader = new T.TextureLoader()
  print.addEventListener('dispose', () => {
    if (chosen) {
      chosen.dispose()
      chosen = null
      map.dispose()
    }
  })
  return {
    object,
    get texture() {
      return print.map
    },
    anchor: group(frame, 0, 0, 36),
    update(photo) {
      if (photo === current) return
      current = photo
      chosen?.dispose()
      chosen = null
      print.map = map
      if (!photo) return
      chosen = loader.load(photo, (texture) => {
        if (chosen !== texture) return
        texture.colorSpace = T.SRGBColorSpace
        const ratio = texture.image.width / texture.image.height
        texture.repeat.set(Math.min(1, frameRatio / ratio), Math.min(1, ratio / frameRatio))
        texture.offset.set((1 - texture.repeat.x) * 0.5, (1 - texture.repeat.y) * 0.5)
        print.map = texture
      })
    },
  }
}

export function makeCandle(brass = gild()) {
  const tray = new T.Group()
  tray.userData.action = 'flame'
  const bronze = finish(0x9e5b20, 0.23, 0.81)
  lathe(tray, bronze, [
    [0, 0],
    [113, 0],
    [118, 5],
    [118, 12],
    [145, 15],
    [173, 29],
    [175, 36],
    [170, 38],
    [138, 23],
    [0, 23],
  ])
  for (const [r, y, width] of [
    [175, 36, 5],
    [114, 11, 4],
    [124, 24, 2],
    [138, 25, 2],
  ]) {
    mesh(tray, new T.TorusGeometry(r, width, 10, 72), brass, 0, y).rotation.x = PI / 2
  }

  const candle = group(tray, 0, 24, 0)
  const waxMaterial = finish(0xffdfa4, 0.54, 0.05, { vertexColors: true, envMapIntensity: 0.25 })
  const wax = lathe(
    candle,
    waxMaterial,
    [
      [0, 0],
      [92, 0],
      [98, 2],
      [102, 8],
      [102, 269],
      [102.5, 323],
      [102, 341],
      [101, 347],
      [99, 350],
      [94, 353],
      [83, 353],
      [73, 349],
      [69, 344],
      [61, 333],
      [59, 331],
      [0, 330],
    ],
    112,
  )
  const attr = wax.geometry.attributes.position,
    colors = []
  const shadeWax = new T.Color()
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i),
      y = attr.getY(i),
      z = attr.getZ(i)
    const a = Math.atan2(z, x)
    const rim = Math.max(0, 1 - Math.abs(y - 350) / 28)
    const distortion = sin(6 * a) + 0.73 * sin(14 * a) + 0.4 * sin(23 * a)
    const drip = Math.max(0, sin(5 * a)) ** 14 + Math.max(0, sin(7 * a + 0.8)) ** 30
    const r = 1 + rim * 0.006 * distortion
    attr.setXYZ(
      i,
      x * r,
      y + rim * (distortion * 2 + 1.3 * sin(3 * a)) - drip * (y === 323 ? 38 : y === 341 ? 13 : 0),
      z * r,
    )
    shadeWax.setRGB(0.54 + y * 0.001, 0.48 + y * 0.0011, 0.35 + y * 0.0012)
    colors.push(shadeWax.r, shadeWax.g, shadeWax.b)
  }
  wax.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  wax.geometry.computeVertexNormals()
  const melt = finish(0xffe5bf, 0.33, 0, { envMapIntensity: 0.3 })
  lathe(candle, melt, [
    [0, 330],
    [58, 330],
    [58, 332],
    [0, 333],
  ])
  for (const [a, len] of [
    [0.64, 35],
    [1.38, 76],
    [1.59, 41],
    [2.9, 62],
    [3.03, 14],
    [4.6, 30],
  ]) {
    const drop = group(candle, sin(a) * 101, 345, cos(a) * 101)
    drop.rotation.y = a
    lathe(
      drop,
      melt,
      [
        [0, -len],
        [3, -len + 0.8],
        [5, -len + 3],
        [5.5, -len + 6],
        [4, -len + 13],
        [5.4, -10],
        [10, -3],
        [8, 0],
        [2, 2],
      ],
      12,
    )
  }
  const wick = new T.CatmullRomCurve3([
    new T.Vector3(0, 330, 0),
    new T.Vector3(1, 356, 0),
    new T.Vector3(-4, 368, 1),
  ])
  mesh(candle, new T.TubeGeometry(wick, 9, 3.6, 7), finish(0x201307, 0.77))

  const light = group(candle, -3, 354, 0)
  const plume = lathe(
    light,
    new T.ShaderMaterial({
      vertexShader: `
      varying float y;
      varying vec3 n;
      void main(){
        y=position.y/94.;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying float y;
      varying vec3 n;
      void main(){
        float edge=1.-abs(normalize(n).z);
        vec3 c=mix(vec3(1.,1.,.91),vec3(1.,.62,.07),smoothstep(.41,1.,edge+y*.53));
        c=mix(vec3(.54,.67,1.),c,smoothstep(-.02,.15,y));
        gl_FragColor=vec4(c,.90);
      }`,
      transparent: true,
    }),
    [
      [0, 0],
      [8, 3],
      [14, 12],
      [15, 22],
      [13, 35],
      [7, 56],
      [4, 72],
      [0, 94],
    ],
    28,
  )
  const glowMap = haloTexture([
    [0, '#ffffcd'],
    [0.1, '#ffb836bb'],
    [0.28, '#ff720654'],
    [0.57, '#ff610012'],
    [1, '#dd530000'],
  ])
  const glow = put(
    light,
    new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ),
    0,
    38,
    1,
  )
  glow.renderOrder = 1
  const flame = put(light, new T.PointLight(0xff8d24, 180000, 1790, 2), 0, 69, 0)
  return {
    object: tray,
    anchor: group(candle, 0, 351, 0),
    update(t, lit) {
      light.visible = lit
      const heat = 0.94 + 0.064 * sin(10.5 * t) + 0.052 * sin(18 * t) + 0.053 * cos(5 * t)
      flame.intensity = lit ? 180000 * heat : 0
      glow.scale.setScalar(414 * heat)
      plume.rotation.z = 0.07 * sin(5 * t) + 0.045 * sin(8 * t)
      plume.scale.set(1.03, heat, 1)
      waxMaterial.emissive.setRGB(0.13, 0.058, 0.01).multiplyScalar(lit ? heat : 0)
      melt.emissive.setRGB(0.8, 0.33, 0.055).multiplyScalar(lit ? heat : 0)
    },
  }
}

// Distant light sources have a diffuse disk and a larger, softer halo, both
// at the actual depth of the bulb so they track the mullions during a pan.
function room(scene) {
  const random = rng(104)
  scene.background = new T.Color(0x18182b)
  const wall = finish(0x2a1005, 0.83)
  const oak = finish(0x381506, 0.54)
  const mullion = finish(0x1b1011, 0.4)
  const outside = group(scene, 836, -535, -5300)
  const sill = group(scene, 836, -620, -4050)
  const sky = paint(128, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    for (const [k, c] of [
      [0, '#0e1730'],
      [0.5, '#274b7d'],
      [0.83, '#8babc7'],
      [1, '#b9c8d0'],
    ])
      g.addColorStop(k, c)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
  box(outside, new T.MeshBasicMaterial({ map: sky }), 8000, 6300, 50, 0, 860, -860)
  const mist = [0x345484, 0x284264, 0x162742].map((color) => new T.MeshBasicMaterial({ color }))
  for (let layer = 0; layer < 3; layer++) {
    const pines = new T.InstancedMesh(new T.ConeGeometry(1, 1, 12), mist[layer], 24)
    const tree = new T.Object3D()
    for (let j = 0; j < 24; j++) {
      const r = 140 + random() * 159
      const h = 950 + random() * 1130
      tree.scale.set(r, h, r)
      tree.position.set(230 * (j - 12), h / 2 - 832 - layer * 296, -610 + layer * 270)
      tree.updateMatrix()
      pines.setMatrixAt(j, tree.matrix)
    }
    outside.add(pines)
  }
  const w = 1375
  box(sill, wall, 14800, 4200, 125, 0, -2198, 0)
  box(sill, wall, 14800, 2300, 125, 0, 3390, 0)
  for (const s of [-1, 1]) {
    box(sill, wall, 4800, 4850, 140, s * (2400 + w), 860, 0)
    box(sill, oak, 168, 2750, 165, s * w, 1050, 65, 20)
    for (let i = 1; i < 7; i++) box(sill, oak, 57, 4200, 105, s * (w + i * 457), 995, 70, 12)
  }
  for (const x of [-726, 0, 726]) box(sill, mullion, 73, 2710, 113, x, 1050, 66, 11)
  for (const y of [730, 1610]) box(sill, mullion, 2800, 72, 120, 0, y, 66, 10)
  box(sill, oak, 2940, 194, 406, 0, -112, 85, 24)

  // Deep pleats of the velvet curtains, gathered below the window.
  const velvet = finish(0x4e0d10, 0.84, 0, { side: T.DoubleSide, envMapIntensity: 0.22 })
  for (const side of [-1, 1]) {
    const cloth = new T.PlaneGeometry(1180, 4810, 96, 18)
    const pos = cloth.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i)
      const gather = Math.exp(-((y + 475) ** 2) / 1400000)
      pos.setXYZ(
        i,
        side * (x + 1540 + 290 * gather - x * 0.29 * gather),
        y,
        124 * cos(x * 0.026) + 24 * sin(x * 0.054) - gather * 45,
      )
    }
    cloth.computeVertexNormals()
    mesh(sill, cloth, velvet, 0, 525, 422)
  }
  const embers = haloTexture([
    [0, '#ffffc6'],
    [0.18, '#ffc448ee'],
    [0.23, '#ffa409ad'],
    [0.3, '#ff870a43'],
    [0.62, '#ff600018'],
    [1, '#f1600000'],
  ])
  const bokehMaterial = new T.MeshBasicMaterial({
    map: embers,
    opacity: 0.73,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const glowInstances = []
  function bulb(parent, x, y, z, size) {
    const pos = parent.localToWorld(new T.Vector3(x, y, z))
    glowInstances.push(new T.Matrix4().makeScale(size, size, 1).setPosition(pos))
  }
  // A distant fir and a pair of sconces frame the view through the window.
  const fir = group(scene, 2990, -2310, -2520)
  const greens = finish(0x0e281b, 0.81)
  for (let i = 0; i < 8; i++) {
    const r = 940 - i * 87
    const y = 380 + i * 425
    mesh(fir, new T.ConeGeometry(r, 1450, 16), greens, 0, y, 0)
    for (let j = 0; j < 15; j++) {
      const a = (j / 15 + random() * 0.04) * tau
      const radius = r * (0.74 + 0.16 * random())
      bulb(fir, radius * sin(a), y - 580 + random() * 376, radius * cos(a) + 101, 265 + random() * 495)
    }
  }
  const hearth = group(scene, -1500, -390, -2870)
  const copper = finish(0xb4531a, 0.34, 0.83)
  box(hearth, wall, 1490, 2170, 332, 0, 15, 0, 30)
  box(hearth, oak, 1760, 132, 545, 0, 694, 0, 23)
  box(hearth, mullion, 1100, 1310, 44, 0, -121, 180)
  put(hearth, new T.PointLight(0xff6610, 1860000, 2540), 180, -95, 586)
  for (let i = 0; i < 5; i++) {
    const c = group(hearth, i * 320 - 664, 794, 191)
    const h = 96 + random() * 288
    mesh(c, new T.CylinderGeometry(44, 47, h, 14), copper, 0, h / 2, 0)
    bulb(c, 0, h + 12, 30, 871)
  }
  const bulbs = new T.InstancedMesh(new T.PlaneGeometry(1, 1), bokehMaterial, glowInstances.length)
  glowInstances.forEach((matrix, i) => bulbs.setMatrixAt(i, matrix))
  bulbs.renderOrder = -5
  scene.add(bulbs)
  put(sill, new T.PointLight(0xff871c, 1590000, 2690), 1814, 591, 991)
  put(sill, new T.PointLight(0xff7319, 1680000, 3210), -2114, 1016, 1091)
}

// Render the distant geometry at a reduced sampling rate to model focal blur.
// It uses the same camera, and moves with every pan or zoom. The cached pass
// is independent of foreground animations such as the rotating music box.
function depthOfField(scene) {
  const far = new T.Scene()
  room(far)
  put(far, new T.DirectionalLight(0xffc375, 0.42), -2, 3, 3)
  far.add(new T.HemisphereLight(0xffb665, 0x7a4040, 0.61))
  const focus = new T.WebGLRenderTarget(272, 153)
  const blurred = new T.WebGLRenderTarget(272, 153, { depthBuffer: false })
  focus.texture.colorSpace = blurred.texture.colorSpace = T.SRGBColorSpace
  const filter = new T.Scene()
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 3)
  lens.position.z = 1
  const shader = new T.ShaderMaterial({
    uniforms: { source: { value: focus.texture }, px: { value: new T.Vector2(1 / 272, 1 / 153) } },
    vertexShader: `
      varying vec2 coords;
      void main(){coords=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      uniform sampler2D source;
      uniform vec2 px;
      varying vec2 coords;
      void main(){
        vec3 sum=texture2D(source,coords).rgb;
        for (int i=0;i<16;i++) {
          float a=float(i)*2.399963;
          vec2 shift=px*sqrt(0.29*float(i+1))*vec2(cos(a),sin(a));
          sum+=texture2D(source,coords+shift).rgb;
        }
        gl_FragColor=vec4(sum/17.,1.);
      }
    `,
  })
  const screen = mesh(filter, new T.PlaneGeometry(2, 2), shader)
  const oldView = new T.Matrix4()
  const oldProjection = new T.Matrix4()
  scene.background = blurred.texture
  scene.onBeforeRender = (renderer, _, camera) => {
    if (oldView.equals(camera.matrixWorld) && oldProjection.equals(camera.projectionMatrix)) return
    oldView.copy(camera.matrixWorld)
    oldProjection.copy(camera.projectionMatrix)
    const aspect = renderer.domElement.width / renderer.domElement.height
    const width = Math.max(64, Math.round(Math.min(272, 272 * aspect)))
    const height = Math.max(64, Math.round(Math.min(272, 272 / aspect)))
    focus.setSize(width, height)
    blurred.setSize(width, height)
    shader.uniforms.px.value.set(1 / width, 1 / height)
    const prev = renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(focus)
      renderer.render(far, camera)
      renderer.setRenderTarget(blurred)
      renderer.render(filter, lens)
    } finally {
      renderer.setRenderTarget(prev)
    }
  }
  return () => {
    scene.onBeforeRender = () => {}
    scene.background = null
    far.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
      o.geometry?.dispose()
      o.material?.map?.dispose()
      o.material?.dispose()
    })
    screen.geometry.dispose()
    shader.dispose()
    focus.dispose()
    blurred.dispose()
  }
}

export function makeTable(scene) {
  const brass = gild()
  const shade = shadows()
  bench(scene)
  const dispose = depthOfField(scene)
  const frame = makeFrame(brass)
  const candle = makeCandle(brass)
  put(scene, frame.object, -8, top, -615).rotation.set(-0.105, 0.32, 0, 'YXZ')
  put(scene, candle.object, 1546, top, -553)
  shade(scene, 780, 275, -33, -636, 0.32)
  shade(scene, 696, 77, -38, -595, 0.32)
  shade(scene, 488, 455, 1546, -553)
  shade(scene, 440, 364, 1546, -540)
  put(scene, new T.DirectionalLight(0xffe2b9, 1.89), -2, 3, 3)
  put(scene, new T.DirectionalLight(0xaeceff, 1.69), 0.7, 3.6, -2)
  scene.add(new T.HemisphereLight(0xffecd4, 0x847595, 1.02))
  put(scene, new T.PointLight(0xff9c38, 550000, 3130, 2), -517, -516, -1399)
  const globe = makeGlobe({ tabletop: true })
  const base = group(scene, 836, top, -54)
  put(base, globe.object, 0, 0.451, 0)
  globe.object.userData.action = 'spin'
  const soft = shade(scene, 812, 769, 836, -31)
  const hard = shade(scene, 698, 684, 836, -54)
  // Pools of reflected light fall off along the grain of the polished top.
  const reflected = haloTexture([
    [0, '#fff5d4bd'],
    [0.28, '#ffe4b578'],
    [0.61, '#ffc57818'],
    [1, '#ffad6500'],
  ])
  const pool = (color, x, z, w, h, opacity) => {
    const material = new T.MeshBasicMaterial({
      map: reflected,
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity,
    })
    const glow = mesh(scene, new T.PlaneGeometry(w, h), material, x, top + 0.3, z)
    glow.rotation.x = -PI / 2
    glow.renderOrder = -3
    glow.raycast = () => {}
    return material
  }
  pool(0xff912d, -206, -988, 742, 2520, 0.24)
  pool(0xffa739, -56, -1265, 102, 1150, 0.25)
  pool(0xff7010, 1950, -641, 339, 1912, 0.16)
  const reflection = pool(0xff921e, 1498, -512, 560, 1710, 0)
  const anchors = {
    photo: frame.anchor,
    flame: candle.anchor,
    wind: group(globe.object, 0.449, -0.35, 0),
    spin: group(globe.object, 0, 0.07, 0),
  }
  // Include the open loops of the key in its touch area, even edge-on.
  const hit = mesh(
    anchors.wind,
    new T.SphereGeometry(0.092, 12, 8),
    new T.MeshBasicMaterial({ visible: false }),
  )
  hit.userData.action = 'wind'
  anchors.wind.userData.action = 'wind'
  return {
    anchors,
    dispose,
    update(game, photo = '', scale = 1) {
      base.scale.setScalar(720 * scale)
      hard.scale.setScalar(scale)
      soft.scale.setScalar(scale)
      frame.update(photo)
      candle.update(game.t, game.lit)
      reflection.opacity = game.lit ? 0.49 + 0.029 * sin(10.5 * game.t) : 0
      globe.update(game.t, game.energy, game.angle)
    },
  }
}
