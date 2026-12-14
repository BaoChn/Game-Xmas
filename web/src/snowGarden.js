import * as T from 'three'

const { min, max, sin, cos, PI } = Math
function stream(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function gradient(c, top, bottom, colors) {
  const g = c.createLinearGradient(0, top, 0, bottom)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function bloom(c, x, y, rx, ry, color) {
  c.save()
  c.translate(x, y)
  c.scale(rx, ry)
  const light = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  light.addColorStop(0, color)
  light.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = light
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
function dot(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, 2 * PI)
  c.fill()
}
function stroke(c, color, weight, ...points) {
  c.strokeStyle = color
  c.lineWidth = weight
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.stroke()
}
function silhouette(c, color, points) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fill()
}

// The sky, ridges and trees are painted once per viewport. Units are thousandths
// of screen height, keeping the moon round and the windows square on phones.
function mountains(c, w, horizon, random) {
  c.fillStyle = gradient(c, 0, horizon, ['#041538', '#0c3473', '#316aa8', '#78abd4'])
  c.fillRect(0, 0, w, 1000)
  const mx = w * 0.206,
    my = 207,
    mr = min(w * 0.055, 44)
  for (let i = 0; i < w * 0.28; i++) {
    const x = random() * w,
      y = random() * horizon * 0.72
    const r = 0.35 + 1.36 * random() ** 4
    dot(c, x, y, r, '#dae9ffae')
    if (r > 1.29) bloom(c, x, y, 8, 8, '#97c6ffb0')
  }
  bloom(c, mx, my, mr * 9, mr * 9, '#9ad2ff91')
  bloom(c, mx, my, mr * 3, mr * 3, '#b1e3ff97')
  dot(c, mx, my, mr, '#e6f5fe')
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4,
      d = random() * mr * 0.76
    bloom(c, mx + d * sin(a), my + d * cos(a), mr * 0.34, mr * 0.39, '#679bd044')
  }
  bloom(c, mx, my, mr * 1.47, mr * 1.47, '#fffefdd2')
  for (let i = 0; i < 90; i++) {
    const x = w * random()
    bloom(
      c,
      x,
      my + 77 + 19 * sin(x * 0.012) + random() * 18,
      50 + 130 * random(),
      4 + random() * 9,
      '#bfdaff18',
    )
  }
  for (let row = 0; row < 3; row++) {
    const base = horizon - 194 + row * 61
    const color = ['#447ab1', '#275991', '#173d70'][row]
    const pts = [0, horizon + 20]
    let prev = 0
    for (let x = 0; x < w + 9; x += 9) {
      const a = x * 0.014 + row * 3.6
      const y = base + 29 * sin(a) + 23 * cos(a * 0.58) + 16 * sin(a * 2.2) + 7 * cos(a * 6.7) + random() * 6
      pts.push(x, y)
      if (row < 2 && x) {
        const slope = prev - y
        silhouette(c, slope > 0 ? '#a7caeaba' : '#6a9dccd8', [
          x - 9,
          prev,
          x,
          y,
          x - 19,
          y + 28 + random() * 22,
          x - 33,
          prev + 22,
        ])
      }
      prev = y
    }
    pts.push(w + 10, horizon + 30)
    // Keep the upper snowcap and shade only its lower slopes.
    const shade = gradient(c, base - 32, base + 51, [color + '42', color])
    silhouette(c, shade, pts)
  }
}

function spruce(c, x, foot, height, color, ice, random) {
  c.save()
  c.translate(x, foot)
  c.scale(height / 100, height / 100)
  // A single notched outline suffices for the small, defocused trees.
  if (height < 124) {
    silhouette(
      c,
      color,
      [
        0, -104, 8, -76, 5, -76, 13, -55, 9, -55, 17, -35, 12, -35, 21, -8, -21, -8, -12, -35, -17, -35, -9,
        -55, -13, -55, -5, -76, -8, -76,
      ],
    )
    c.restore()
    return
  }
  c.fillStyle = color
  c.fillRect(-1, -98, 2, 98)
  for (let j = 0; j < 13; j++) {
    const p = j / 12
    const y = -103 + p * 76
    const radius = (3 + 17 * p) * (0.83 + 0.3 * random())
    for (let s of [-1, 1]) {
      const d = s * radius,
        h = 6 + random() * 5 + 7 * p
      silhouette(c, color, [
        0,
        y,
        d * 0.42,
        y + h * 0.53,
        d,
        y + h * 0.82,
        d * 0.74,
        y + h,
        d * 0.78,
        y + h * 1.18,
        d * 0.19,
        y + h * 0.95,
        0,
        y + h * 1.27,
      ])
      if (ice) {
        stroke(c, ice, 1.2 + p * 1.9, 0, y + 1, d * 0.38, y + h * 0.56, d * 0.89, y + h * 0.79)
        stroke(
          c,
          ice,
          0.58 + p * 0.95,
          d * 0.22,
          y + h * 0.56,
          d * 0.35,
          y + h * 0.82,
          d * 0.54,
          y + h * 0.91,
        )
      }
    }
  }
  c.restore()
}

function lantern(c, x, y, r) {
  bloom(c, x, y, r * 8, r * 8, '#ff7c1d83')
  dot(c, x, y, r * 1.42, '#ffb640bf')
  dot(c, x, y, r, '#fff3af')
}

// Receding eaves, timber beams and warm tungsten lights at the right edge.
function chalet(c, w, horizon) {
  const scale = min(1, w / 1120 + 0.12)
  c.save()
  c.translate(w - min(w * 0.106, 204), horizon + 12)
  c.scale(scale, scale)
  c.fillStyle = '#281f29'
  c.fillRect(108, -394, 47, 152)
  c.fillStyle = '#d4dcf6'
  c.fillRect(101, -401, 61, 19)
  silhouette(c, '#362531', [0, -386, 265, -236, 265, 34, -261, 34, -261, -217])
  silhouette(c, '#201c27', [-510, -177, -222, -215, 0, -379, -258, -288])
  stroke(c, '#241929', 49, -512, -172, -207, -236)
  stroke(c, '#abc9eb', 32, -514, -195, -215, -252)
  silhouette(c, '#43303a', [-481, -153, -220, -218, -220, 21, -481, 12])
  for (let y = -202; y < 0; y += 23) stroke(c, '#221d29aa', 6, -256, y, 247, y)
  for (const x of [-236, -116, 122, 229]) stroke(c, '#170f1e', 23, x, 0, x, -217)
  stroke(c, '#251a26', 42, -296, -191, 0, -403, 295, -193)
  stroke(c, '#ccdef1', 31, -310, -207, 0, -423, 302, -216)
  stroke(c, '#fff6e4bf', 7, -310, -221, 0, -436, 302, -230)
  function windowAt(x, y, r) {
    bloom(c, x, y, r * 3.2, r * 3, '#ff883d96')
    c.fillStyle = '#261422'
    c.fillRect(x - r - 8, y - r * 1.16 - 8, 2 * r + 16, r * 2.32 + 16)
    c.fillStyle = gradient(c, y - r, y + r, ['#ffb447', '#fff4bd', '#f99736'])
    c.fillRect(x - r, y - r * 1.16, 2 * r, r * 2.32)
    stroke(c, '#7d3212', 7, x, y - r * 1.18, x, y + r * 1.18)
    stroke(c, '#7d3212', 7, x - r, y - r * 0.24, x + r, y - r * 0.24)
    stroke(c, '#b9c6df', 9, x - r - 7, y + r * 1.22, x + r + 7, y + r * 1.22)
    bloom(c, x, y, r * 1.85, r * 1.89, '#ffb23984')
  }
  windowAt(-373, -78, 41)
  windowAt(-172, -110, 39)
  windowAt(-12, -256, 37)
  windowAt(-9, -98, 57)
  windowAt(168, -109, 37)
  for (let i = -10; i <= 10; i++) {
    const x = i * 26,
      y = -355 + Math.abs(i) * 18.5
    lantern(c, x, y, 4.4)
  }
  for (let x = -469; x < -286; x += 31) lantern(c, x, -146 - (x + 469) * 0.22, 4)
  c.restore()
}

function clearing(c, w, horizon, foot, random) {
  const shade = gradient(c, horizon - 14, 1000, ['#547fb9', '#98c3f2', '#bddbfa', '#789dda', '#44619d'])
  c.fillStyle = shade
  c.beginPath()
  c.moveTo(0, horizon - 41)
  c.bezierCurveTo(0.16 * w, horizon - 69, 0.22 * w, horizon + 4, 0.48 * w, horizon)
  c.bezierCurveTo(0.73 * w, horizon - 2, 0.94 * w, horizon - 23, w, horizon - 54)
  c.lineTo(w, 1000)
  c.lineTo(0, 1000)
  c.fill()
  bloom(c, w * 0.44, foot - 8, w * 0.39, 155, '#e4f5ffd0')
  bloom(c, w * 0.87, horizon + 31, w * 0.23, 103, '#ffac509c')
  // Broad shadow bands from spruces beyond the frame.
  for (let s of [-1, 1]) {
    c.save()
    if (s === 1) {
      c.translate(w, 0)
      c.scale(-1, 1)
    }
    for (let i = 0; i < 9; i++) {
      const y = horizon + 24 + i * 29 + random() * 20
      const x = w * (0.09 + random() * 0.22)
      c.save()
      c.translate(x * 0.51, y)
      c.rotate(i * 0.026 + 0.11)
      bloom(c, 0, 0, x, y * 0.047, '#234a9972')
      c.restore()
    }
    for (let i = 0; i < 4; i++) {
      const y = horizon + 48 * i + random() * 42
      const x = w * (0.09 + i * 0.043)
      c.fillStyle = gradient(c, y - 32, y + 33, ['#d5ecffab', '#93bcf36b', '#5c84bf00'])
      c.beginPath()
      c.moveTo(-5, y - 27)
      c.bezierCurveTo(x * 0.49, y - 27, x * 0.78, y + 25, x * 1.65, y + 40)
      c.lineTo(-5, y + 43)
      c.fill()
    }
    c.restore()
  }
  // Sparse crystalline highlights grow in size toward the viewer.
  for (let i = 0; i < w * 3.8; i++) {
    const x = w * random(),
      k = random()
    const y = horizon + 8 + k * (1000 - horizon - 8)
    const size = 0.33 + random() * k * 1.6
    c.fillStyle = i % 3 === 0 ? '#37639a2e' : '#ffffff50'
    c.fillRect(x, y, size * 1.4, size * 0.89)
    if (i % 81 === 0) {
      bloom(c, x, y, size * 8, size * 6, '#eafaff9e')
      dot(c, x, y, size * 1.25, '#fff')
    }
  }
}

function paint(w, h, base) {
  const random = stream(4521),
    canvas = document.createElement('canvas')
  const scale = min(1740 / max(w, h), 1.5)
  // Defocused scenery only needs a fraction of the foreground resolution.
  canvas.width = Math.ceil(w * scale * 0.5)
  canvas.height = Math.ceil(h * scale * 0.5)
  const c = canvas.getContext('2d')
  const width = (w / h) * 1000,
    foot = (base / h) * 1000,
    horizon = foot - 222
  c.scale(canvas.width / width, canvas.height / 1000)
  c.lineJoin = c.lineCap = 'round'
  mountains(c, width, horizon, random)
  for (let layer = 0; layer < 3; layer++) {
    const height = 55 + 52 * layer
    for (let x = -40; x < width + 90; x += 8 + layer * 14) {
      const floor = horizon - 36 + layer * 27
      const y = floor + 15 * sin(x * 0.02)
      const d = Math.abs(x / width - 0.53)
      const length = (height + random() * height) * (0.45 + 1.25 * d)
      spruce(c, x, y, length, ['#224676', '#163362', '#091f45'][layer], layer ? '#5e87b5a8' : null, random)
    }
  }
  chalet(c, width, horizon)
  for (let i = 0; i < 6; i++) {
    const x = width * (i === 5 ? 1.03 : 0.024 + 0.065 * (4 - i))
    const length = min(570, width * 0.69) * (i === 5 ? 1 : (0.49 + 0.13 * i) * (0.85 + 0.14 * random()))
    spruce(c, x, horizon + 26, length, '#081935', '#719ad0', random)
  }
  bloom(c, width * 0.45, horizon - 27, width * 0.47, 212, '#438ee868')
  // A short timber rail and warm guide lights trace the edge of the clearing.
  const span = min(width * 0.32, 530)
  for (const y of [horizon - 46, horizon - 7]) {
    stroke(c, '#161b33', 13, -10, y - 19, span, y)
    stroke(c, '#bdddf5', 9, -10, y - 28, span, y - 9)
  }
  for (let i = 0; i < 4; i++) {
    const x = span * (1 - i / 3),
      y = horizon - 76 - 6 * i
    stroke(c, '#301d32', 23, x, y, x, horizon + 18)
    stroke(c, '#c9e7fa', 11, x - 12, y, x + 12, y)
  }
  const lamps = max(6, Math.floor(span / 25))
  for (let i = 0; i <= lamps; i++) {
    const x = (i / lamps) * span
    lantern(c, x, horizon - 45 + sin(((PI * i) / lamps) * 3) * 14 - 16 * (1 - x / span), 3 + (i % 3))
  }
  // Shallow focus is baked into the distant layer, never applied to the character.
  const dest = document.createElement('canvas')
  dest.width = Math.ceil(w * scale)
  dest.height = Math.ceil(h * scale)
  const out = dest.getContext('2d')
  const blur = max(1.8, dest.height / 241)
  out.filter = 'blur(' + blur + 'px)'
  out.drawImage(canvas, -3 * blur, -3 * blur, dest.width + 6 * blur, dest.height + 6 * blur)
  out.filter = 'none'
  out.scale(dest.width / width, dest.height / 1000)
  clearing(out, width, horizon, foot, random)
  return dest
}

const random = stream(1231)
const flakes = Array.from({ length: 450 }, () => [random(), random(), random(), random()])
function count(w, h, config) {
  return Math.round((config?.snow ?? 65) * min(4.5, (2.2 * w) / h + 0.65))
}
let bg, lastKey

export function drawGarden(ctx, w, h, base, t, config) {
  const key = w + '_' + h + '_' + Math.round(base)
  if (key !== lastKey) {
    bg = paint(w, h, base)
    lastKey = key
  }
  ctx.drawImage(bg, 0, 0, w, h)
  const n = count(w, h, config)
  for (let i = 0; i < n; i++) {
    const [u, v, k, j] = flakes[i]
    const x = (((u + t * 0.013 + 0.009 * sin(t * 1.5 + 12 * j) + 1) % 1) * 1.08 - 0.04) * w
    const y = (((v + t * (0.03 + 0.075 * k)) % 1) * 1.07 - 0.04) * h
    const r = (0.84 + 2.6 * k * k) * h * 0.0012
    if (j > 0.88) bloom(ctx, x, y, r * 3.2, r * 3.2, '#f4fbff9a')
    else dot(ctx, x, y, r * 0.77, '#eaf8ffab')
  }
}

export function makeSnowGarden(scene) {
  const ground = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ toneMapped: false, fog: false }),
  )
  ground.renderOrder = -10
  ground.position.z = -4
  scene.add(ground)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(flakes.length * 3), 3))
  geometry.setAttribute('drift', new T.Float32BufferAttribute(flakes.flat(), 4))
  const uniforms = { time: { value: 0 }, height: { value: 1 } }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float time,height;
      attribute vec4 drift;
      varying float softness;
      void main(){
        float x=fract(drift.x+.013*time+.009*sin(time*1.5+drift.w*12.))*1.08-.04;
        float y=fract(drift.y+time*(.03+.075*drift.z))*1.07-.04;
        vec4 p=projectionMatrix*modelViewMatrix*vec4(0.,0.,drift.z*2.5-3.5,1.);
        p.xy=vec2(2.*x-1.,1.-2.*y);
        gl_Position=p;
        softness=step(.88,drift.w);
        gl_PointSize=max(1.5,(.84+2.6*drift.z*drift.z)*.0012*height*mix(1.54,6.4,softness));
      }`,
    fragmentShader: `varying float softness;
      void main(){
        float r=length(gl_PointCoord-.5);
        float a=1.-smoothstep(mix(.27,.0,softness),.50,r);
        gl_FragColor=vec4(.92,.97,1.,a*.69);
      }`,
  })
  const snow = new T.Points(geometry, material)
  snow.frustumCulled = false
  snow.onBeforeRender = (renderer) => {
    uniforms.height.value = renderer.domElement.height
  }
  scene.add(snow)
  let key
  return (game, camera) => {
    const { lastW: w, lastH: h, t, config } = game
    const { base } = game.mini.layout
    const id = w + '_' + h + '_' + Math.round(base)
    if (id !== key) {
      key = id
      const map = new T.CanvasTexture(paint(w, h, base))
      map.colorSpace = T.SRGBColorSpace
      map.generateMipmaps = false
      map.minFilter = T.LinearFilter
      ground.material.map?.dispose()
      ground.material.map = map
      ground.material.needsUpdate = true
    }
    ground.scale.set(camera.right - camera.left, camera.top - camera.bottom, 1)
    uniforms.time.value = t
    geometry.setDrawRange(0, count(w, h, config))
  }
}
