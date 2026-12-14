import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const { sin, cos, PI } = Math
const tau = PI * 2

function paint(size, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d'), size)
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function weave(c, n) {
  c.fillStyle = '#922229'
  c.fillRect(0, 0, n, n)
  function snowflake(x, y, r) {
    c.save()
    c.translate(x, y)
    c.beginPath()
    for (let j = 0; j < 6; j++) {
      c.rotate(PI / 3)
      c.moveTo(0, 0)
      c.lineTo(0, r)
      for (const a of [-1, 1])
        for (const d of [0.36, 0.62]) {
          c.moveTo(0, r * d)
          c.lineTo(r * 0.22 * a, r * (d + 0.2))
        }
    }
    c.stroke()
    c.restore()
  }
  c.lineWidth = 3
  c.strokeStyle = '#dba972'
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      snowflake(128 * i, 128 * j, 50)
      snowflake(128 * i + 64, 128 * j + 64, 22)
    }
  }
  c.strokeStyle = '#662027'
  c.lineWidth = 82
  c.strokeRect(42, 42, n - 84, n - 84)
  c.lineWidth = 4
  c.strokeStyle = '#f8c589'
  for (const m of [6, 18, 62, 75]) c.strokeRect(m, m, n - 2 * m, n - 2 * m)
  for (let i = 0; i < 4; i++) {
    for (let j = 1; j < 27; j++) {
      c.beginPath()
      c.moveTo(j * 36, 40)
      c.lineTo(j * 36 + 18, 24)
      c.lineTo(j * 36 + 36, 40)
      c.lineTo(j * 36 + 18, 56)
      c.closePath()
      c.stroke()
    }
    c.translate(n, 0)
    c.rotate(PI / 2)
  }
  c.fillStyle = '#17000528'
  for (let i = 0; i < n; i += 3) {
    c.fillRect(i, 0, 1, n)
    c.fillRect(0, i, n, 1)
  }
}

function fabric(c, n) {
  c.fillStyle = '#a31512'
  c.fillRect(0, 0, n, n)
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < n; i += 128) {
      c.fillStyle = '#012d27aa'
      c.fillRect(i, 0, 59, n)
      c.fillStyle = '#271414bb'
      c.fillRect(i + 21, 0, 16, n)
      c.fillRect(i + 77, 0, 6, n)
      c.fillStyle = '#ffcc8177'
      c.fillRect(i + 64, 0, 3, n)
      c.fillRect(i + 93, 0, 2, n)
    }
    c.translate(n, 0)
    c.rotate(PI / 2)
  }
  c.fillStyle = '#17000543'
  for (let i = 0; i < n; i += 2) c.fillRect(i, 0, 1, n)
}

// The fire volume samples several overlapping strata, each with an advected noise field.
function hearthFire() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      uniform float time;
      float hash(vec2 a){
        vec3 p3=fract(a.xyx*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 a){
        vec2 f=fract(a),v=floor(a);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(v),hash(v+vec2(1,0)),f.x),mix(hash(v+vec2(0,1)),hash(v+1.),f.x),f.y);
      }
      void main(){
        float h=p.y+.5;
        float column=0.;
        for(int i=0;i<5;i++){
          vec2 a=vec2(p.x*6.+float(i)*7.,h*2.4-time*2.1);
          a.x+=.8*noise(a*.8+time*.38);
          float f=noise(a)+noise(a*2.3)*.46+noise(a*5.)*.18;
          float power=1.-h-abs(p.x+.06*sin(h*6.+time*2.))*1.35+f*.92-1.04;
          column+=smoothstep(.01,.52,power)*.54;
        }
        vec3 color=vec3(column*1.9,column*.68,pow(column,2.)*.13);
        gl_FragColor=vec4(color, smoothstep(.0,.11,h)*(1.-smoothstep(.86,1.,h))*(1.-smoothstep(.38,.49,abs(p.x))));
      }`,
  })
}

export function makeRoom(scene) {
  let seed = 28317
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const grain = paint(512, (c, n) => {
    c.fillStyle = '#d9d5cd'
    c.fillRect(0, 0, n, n)
    for (let i = 0; i < 3600; i++) {
      const y = rand() * n,
        x = rand() * n,
        s = rand() * 210
      c.strokeStyle = rand() > 0.5 ? '#35180030' : '#fff8e128'
      c.lineWidth = rand() * 1.7
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + s * 0.5, y + sin(y * 0.033) * 5, x + s, y + sin(y * 0.07) * 4)
      c.stroke()
    }
  })
  const stoneMap = paint(256, (c, n) => {
    c.fillStyle = '#b8b2a9'
    c.fillRect(0, 0, n, n)
    for (let i = 0; i < 34000; i++) {
      c.fillStyle = rand() > 0.46 ? '#4d362528' : '#ffffff4c'
      const r = rand() ** 6 * 4 + 0.55
      c.fillRect(rand() * n, rand() * n, r, r)
    }
  })
  const soft = paint(128, (c, n) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.28, '#ffffffa6')
    g.addColorStop(0.68, '#ffffff28')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, n, n)
  })
  const standard = (options) => new T.MeshStandardMaterial(options)
  const plain = standard({ roughness: 0.77 }),
    timber = standard({ map: grain, roughness: 0.49 })
  const plaster = standard({
    map: paint(512, (c, n) => {
      c.fillStyle = '#c6ac90'
      c.fillRect(0, 0, n, n)
      for (let i = 0; i < 90000; i++) {
        c.fillStyle = rand() > 0.46 ? '#51321719' : '#fff9eb19'
        c.fillRect(rand() * n, rand() * n, 1, 1)
      }
      for (const x of [0, 70, 202, 338, 404, 492]) {
        const g = c.createLinearGradient(x - 20, 0, x + 20, 0)
        g.addColorStop(0, '#19060000')
        g.addColorStop(0.5, '#19060093')
        g.addColorStop(1, '#19060000')
        c.fillStyle = g
        c.fillRect(x - 20, 0, 40, n)
      }
    }),
  })
  const stone = standard({ map: stoneMap, bumpMap: stoneMap, bumpScale: 0.75, roughness: 0.9 })
  const brass = standard({ metalness: 0.63, roughness: 0.32 })
  const leather = standard({ roughness: 0.42, bumpMap: stoneMap, bumpScale: 0.3 })
  const tartan = standard({ map: paint(512, fabric), roughness: 0.96 })
  const rug = standard({ map: paint(1024, weave), roughness: 0.96 })
  const bright = new T.MeshBasicMaterial()
  const glow = new T.MeshBasicMaterial({
    map: soft,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const shadow = new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0.89 })
  const cube = new T.BoxGeometry(1, 1, 1),
    rounded = new RoundedBoxGeometry(1, 1, 1, 1, 0.075)
  const cushion = new RoundedBoxGeometry(1, 1, 1, 3, 0.19)
  const ball = new T.SphereGeometry(0.5, 12, 8)
  const glint = new T.IcosahedronGeometry(0.5, 0)
  const leaf = new T.ConeGeometry(0.5, 1, 5)
  const disk = new T.CylinderGeometry(0.5, 0.5, 1, 16)
  const quad = new T.PlaneGeometry(1, 1)
  const dark = '#482216',
    oak = '#844520',
    gilt = '#f5bc60',
    ivory = '#ffe6b6'
  const fire = new T.Group(),
    window = new T.Group(),
    room = new T.Group()
  fire.userData.action = 'fire'
  window.userData.action = 'window'
  fire.position.set(805, -505, -395)
  window.position.set(1570, -258, -196)
  scene.add(room, fire, window)
  const groups = new Map()
  let owner = room
  // Bake transform and tint into instances. Keep interactive batches parented
  // to their respective target so ray hits work at any zoom.
  function put(geometry, material, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const key = geometry.id + '/' + material.id + '/' + owner.id
    if (!groups.has(key)) groups.set(key, { geometry, material, owner, parts: [] })
    const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    matrix.scale(new T.Vector3(w, h, d))
    matrix.setPosition(x - owner.position.x, y - owner.position.y, z - owner.position.z)
    groups.get(key).parts.push([matrix, new T.Color(color)])
  }
  const box = (...a) => put(cube, ...a),
    bevel = (...a) => put(rounded, ...a),
    orb = (...a) => put(ball, ...a)
  const floorShade = (x, z, w, h) => put(quad, shadow, 0x130700, x, -654, z, w, h, 1, -PI / 2)
  const halo = (x, y, z, r, color = 0xff871a) => put(quad, glow, color, x, y, z, r, r, 1)
  function lamp(x, y, z, size) {
    orb(bright, 0xffedb7, x, y, z, size, size, size)
    halo(x, y, z + size, size * 7, 0xffaa3f)
  }
  function point(color, x, y, z, power, distance) {
    const l = new T.PointLight(color, power, distance, 2)
    l.position.set(x, y, z)
    room.add(l)
    return l
  }
  room.add(new T.HemisphereLight(0xffe2bd, 0x9e6346, 0.62))
  point(0xffc27d, 558, -160, 265, 381000, 1650)
  point(0xffa64b, 275, -308, 183, 149000, 850)
  point(0xffc589, 1215, -243, 470, 160000, 1000)
  point(0x79baff, 1450, -230, -110, 194000, 860)
  const flameLight = point(0xff8c29, 806, -511, -295, 142000, 880)

  // Plaster, timber framing, inlaid parquet and structured ceiling.
  box(plaster, 0xffd0a0, 550, -238, -594, 1990, 845, 44)
  box(timber, dark, 518, 168, 127, 2220, 30, 1480)
  for (let i = 0; i < 7; i++) box(timber, i % 2 ? oak : dark, 570, 147, -420 + 165 * i, 2208, 18, 164)
  box(timber, dark, 570, -670, 162, 2240, 18, 1730)
  for (let i = 0; i < 27; i++) {
    const z = -530 + i * 58
    for (let j = 0; j < 5; j++)
      box(
        timber,
        pick(['#a36136', '#97492b', '#b76533', '#ad653b']),
        -430 + j * 483 + (i % 2) * 241,
        -664,
        z,
        481,
        8,
        57,
      )
  }
  put(quad, rug, 0xffffff, 780, -656, 360, 1000, 774, 1, -PI / 2)
  floorShade(305, 8, 652, 423)
  floorShade(291, 113, 494, 257)
  floorShade(828, -355, 860, 357)
  floorShade(805, -294, 733, 159)
  floorShade(1360, 148, 690, 616)
  put(quad, shadow, 0x110500, 1340, -654, 98, 788, 383, 1, -PI / 2, -0.83)
  put(quad, glow, 0xf36508, 805, -655, -167, 450, 510, 1, -PI / 2)
  floorShade(965, 627, 557, 337)
  for (const x of [-60, 415, 513, 1097, 1200, 1550]) {
    box(timber, dark, x, -265, -532, 55, 796, 65)
    for (const y of [-624, -112, 68]) bevel(timber, oak, x, y, -526, 75, 38, 82)
    box(timber, dark, x, 112, 183, 67, 77, 1424)
    box(timber, oak, x, -11, -455, 42, 42, 350, -0.82)
  }
  for (const y of [-641, -451, -96, 95]) box(timber, dark, 584, y, -539, 1960, y === 95 ? 98 : 36, 61)
  for (let i = 0; i < 38; i++) box(timber, i % 2 ? oak : dark, -340 + 51 * i, -541, -546, 49, 175, 34)

  // The hearth recess is lined in smoke-blackened brick and framed by travertine.
  owner = fire
  box(stone, 0xc59975, 805, -224, -523, 486, 722, 57)
  for (const s of [-1, 1]) {
    bevel(stone, 0xeac19b, 805 + 232 * s, -76, -466, 29, 436, 45)
    bevel(stone, 0xffdfb1, 805 + 232 * s, 19, -458, 46, 25, 58)
  }
  for (let i = 0; i < 15; i++)
    for (let j = 0; j < 4; j++) {
      bevel(stone, pick([0xf9d7ae, 0xf2cfa5, 0xecc194]), 624 + j * 121, -242 + i * 27, -484, 120, 26, 32)
    }
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 7; j++) {
      box(
        stone,
        pick([0x512624, 0x3c1c14, 0x6a2f18]),
        622 + j * 58 + (i % 2) * 29,
        -634 + i * 29,
        -497,
        56,
        27,
        38,
      )
    }
  for (const sign of [-1, 1]) {
    const x = 805 + sign * 191
    bevel(stone, 0xeec29b, x, -490, -423, 104, 303, 158)
    for (let i = 0; i < 7; i++)
      bevel(stone, pick([0xffdfaf, 0xf6d5aa, 0xe8c29e]), x, -606 + 41 * i, -406, 105, 40, 144)
    for (const y of [-614, -389, -363]) bevel(stone, 0xffd19a, x, y, -401, 124, 26, 167)
    for (let i = 0; i < 3; i++) bevel(stone, 0xf1c794, x - 19 + i * 19, -493, -329, 9, 192, 12)
  }
  for (const [y, w, h, d, color] of [
    [-644, 558, 29, 278, 0xfbd9b5],
    [-349, 481, 67, 167, 0xefca9e],
    [-322, 510, 17, 184, 0xffdbaa],
    [-305, 539, 22, 205, 0xffdaab],
  ]) {
    bevel(stone, color, 805, y, -416, w, h, d)
  }
  for (let j = 0; j < 15; j++) {
    const a = (j - 7) * 0.142
    bevel(stone, 0xffd9a8, 805 + 145 * sin(a), -451 + 79 * cos(a), -349, 24, 53, 41, 0, 0, -a * 0.7)
  }
  bevel(stone, ivory, 805, -363, -330, 35, 56, 48)
  for (let i = 0; i < 6; i++) box(brass, 0x98612e, 805, -362, -305, 2, 22, 3, 0, 0, (i * PI) / 6)
  for (const y of [-605, -576]) box(brass, 0x291c13, 805, y, -369, 243, 8, 11)
  for (let i = -4; i <= 4; i++) box(brass, 0x211a12, 805 + i * 27, -584, -369, 7, 67, 11)
  for (let i = 0; i < 12; i++)
    orb(bright, pick([0xed4d00, 0xffad19, 0xff7619]), 699 + i * 19, -606 + rand() * 10, -402, 27, 14, 53)
  for (const s of [-1, 1])
    put(disk, timber, 0x401609, 805 + s * 42, -573, -411, 25, 136, 25, 0.1, 0, 1.56 + s * 0.33)
  const fireMat = hearthFire()
  const flames = new T.Mesh(cube, fireMat)
  flames.scale.set(254, 222, 80)
  flames.position.set(0, 4, -34)
  fire.add(flames)
  flames.layers.set(1)
  halo(805, -526, -346, 352, 0xad3000)
  for (let i = 0; i < 18; i++) {
    put(
      quad,
      shadow,
      0x1b0700,
      805 + 113 * cos((i * tau) / 18),
      -145 + 113 * sin((i * tau) / 18),
      -455,
      109,
      89,
      1,
    )
  }
  put(quad, shadow, 0x210d06, 805, -320, -445, 826, 126, 1)
  for (const s of [-1, 1]) {
    put(quad, shadow, 0x210d06, 805 + s * 175, -402, -318, 123, 219, 1)
  }

  // Ribboned pine wreath, matched stockings and mantel candles.
  function branch(x, y, z, a, len) {
    put(
      leaf,
      plain,
      pick([0x26522d, 0x214528, 0x36572d, 0x123217]),
      x,
      y,
      z,
      len * 0.19,
      len,
      len * 0.25,
      rand() * 0.8 - 0.3,
      0,
      a,
    )
  }
  for (let i = 0; i < 660; i++) {
    const a = (i * tau) / 360,
      r = 98 + rand() * 37
    branch(805 + r * cos(a), -136 + r * sin(a), -425 + rand() * 18, a + rand() * 1.65 - 0.8, 31 + rand() * 32)
  }
  function berries(x, y, z, i) {
    if (i % 3 === 0) lamp(x, y, z, 5)
    else orb(i % 2 ? brass : leather, i % 2 ? gilt : 0xb31216, x, y, z, 15, 15, 15)
  }
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36,
      r = 105 + rand() * 19
    berries(805 + r * cos(a), -136 + r * sin(a), -389, i)
  }
  for (let i = 0; i < 210; i++) {
    const x = 544 + (522 * i) / 210
    branch(
      x,
      -284 + rand() * 19,
      -336 + rand() * 14,
      (i % 2 ? 1 : -1) * (0.75 + rand() * 1.2),
      33 + rand() * 16,
    )
    if (i % 8 === 0) berries(x, -281 + rand() * 8, -302, i / 8)
  }
  for (const s of [-1, 1]) {
    const x = 805 + s * 174
    bevel(leather, 0xab0818, 805 + 23 * s, -51, -377, 46, 39, 28, 0, 0, s * 0.21)
    bevel(leather, 0xa00819, 805 + 17 * s, -90, -380, 20, 88, 14, 0, 0, s * 0.33)
    put(disk, brass, gilt, x - s * 11, -324, -307, 4, 48, 4)
    orb(brass, gilt, x - s * 11, -303, -298, 14, 14, 15)
    bevel(leather, 0xb51925, x, -401, -300, 51, 94, 30, 0, 0, s * 0.27)
    bevel(plain, ivory, x - s * 11, -359, -297, 58, 25, 36, 0, 0, s * 0.27)
    orb(leather, 0xb51925, x + s * 22, -443, -298, 73, 39, 34, 0, 0, s * 0.24)
    for (let i = 0; i < 3; i++) box(brass, gilt, x, -401, -284, 2, 26, 2, 0, 0, (i * PI) / 3)
    for (let i = 0; i < 3; i++) {
      const xx = 805 + s * (162 + 31 * i),
        h = [49, 86, 59][i]
      put(disk, plain, ivory, xx, -292 + h / 2, -400, 16, h, 16)
      lamp(xx, -286 + h, -400, 9)
    }
  }
  bevel(leather, 0xd01c23, 805, -52, -362, 23, 31, 28)

  owner = room
  // Matching Empire-style pendants. Faceted drops and the warm reflections
  // on the timber share the static scene cache and need no extra lights.
  const prism = new T.LatheGeometry(
    [[0, -0.5], [0.46, -0.2], [0.5, -0.08], [0.16, 0.4], [0, 0.5]].map(([r, y]) => new T.Vector2(r, y)),
    6,
  )
  const crystal = standard({
    flatShading: true,
    roughness: 0.11,
    metalness: 0.32,
    emissive: 0x93572c,
    envMapIntensity: 1.5,
  })
  for (const x of [458, 1150]) {
    const z = -436
    box(brass, gilt, x, -97, -469, 8, 10, 80)
    put(disk, brass, gilt, x, -130, z, 5, 68, 5)
    put(disk, brass, gilt, x, -130, z, 29, 9, 29)
    put(disk, brass, gilt, x, -176, z, 80, 7, 80)
    put(disk, brass, gilt, x, -218, z, 41, 5, 41)
    orb(bright, 0xffefa9, x, -182, z, 52, 56, 52)
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16
      const dx = cos(a), dz = sin(a)
      for (let j = 1; j < 6; j++) {
        const r = 12 + 26 * (j / 6) ** 2
        put(glint, brass, ivory, x + dx * r, -130 - j * 7.5, z + dz * r, 6, 9, 6)
      }
      put(prism, crystal, i % 2 ? 0xfff2c5 : 0xd6efff, x + dx * 34, -198, z + dz * 34, 12, 42, 12, 0, a)
      if (i % 2 === 0) {
        put(prism, crystal, ivory, x + dx * 18, -231, z + dz * 18, 11, 26, 11, 0, a)
        orb(bright, ivory, x + dx * 40, -176, z + dz * 40, 5, 5, 5)
      }
    }
    put(prism, crystal, 0xfff5df, x, -249, z, 18, 39, 18)
    halo(x, -185, z + 42, 160, 0x9c5b20)
    put(quad, glow, 0xea8426, x, -198, -492, 297, 482, 1)
    for (const side of [-1, 1]) {
      put(quad, glow, 0x813c12, x + 61 * side, -150, -491, 18, 146, 1, 0, 0, -side * 0.98)
      put(quad, glow, 0x6f340f, x + 49 * side, -239, -491, 18, 121, 1, 0, 0, side * 0.7)
      const px = x + side * 24, py = -191 + side * 10
      halo(px, py, z + 40, 28, 0xffbc58)
      for (const a of [0, PI / 2]) put(quad, glow, ivory, px, py, z + 41, 4, 35, 1, 0, 0, a + 0.15)
    }
  }
  // Fitted bookshelf in the alcove.
  box(timber, dark, 1378, -352, -523, 277, 532, 74)
  for (let j = 0; j < 5; j++) {
    const y = -583 + 100 * j
    box(timber, oak, 1378, y, -470, 274, 15, 99)
    for (let i = 0; i < 12; i++) {
      const x = 1256 + i * 22,
        h = 48 + rand() * 34
      bevel(
        leather,
        pick([0x711e13, 0x73362a, 0x294237, 0x623616, 0x37211c]),
        x,
        y + 8 + h / 2,
        -460,
        21,
        h,
        51,
      )
      for (const dy of [15, h - 4]) box(brass, gilt, x, y + dy, -433, 17, 2, 2)
    }
  }

  owner = window
  // Paned bay window. Moonlit hillside and trees stand beyond the actual opening.
  box(timber, dark, 1580, -587, 11, 68, 145, 1130)
  box(timber, dark, 1580, 74, 11, 68, 141, 1130)
  for (const z of [-483, -219, 45, 309, 573]) {
    box(timber, oak, 1581, -252, z, 21, 609, 27)
    box(timber, dark, 1581, -252, z + 132, 9, 545, 10)
  }
  for (let i = 0; i < 5; i++) {
    box(timber, dark, 1577, -506 + i * 127, 16, 15, i === 0 ? 44 : 10, 1115)
  }
  box(timber, oak, 1544, -514, 14, 132, 23, 1105)
  box(bright, 0x14397a, 3140, -99, 57, 81, 2820, 9084)
  box(bright, 0x8eb7e5, 2310, -734, 65, 1750, 132, 4950)
  orb(bright, 0xe4f6ff, 2140, -52, -1163, 71, 71, 71)
  halo(2119, -55, -1128, 306, 0x7599df)
  for (let i = 0; i < 115; i++) {
    const x = 1770 + rand() * 590
    const size = rand() * 4 + 1
    put(glint, bright, 0xc2ddff, x, -rand() * 472, -1910 + rand() * 1570, size, size, size)
  }
  for (let i = 0; i < 16; i++) {
    const x = 1830 + rand() * 585,
      z = -1950 + i * 110,
      h = 313 + rand() * 440
    for (let j = 0; j < 6; j++) {
      const w = h * (0.49 - 0.052 * j),
        y = -635 + (j + 1) * h * 0.135
      put(leaf, bright, 0x0a2451, x, y, z, w, h * 0.31, w)
      put(leaf, bright, 0x759eca, x, y + h * 0.045, z, w * 0.95, h * 0.31, w * 0.95)
      for (let k = 0; k < 8; k++) {
        const a = (k * tau) / 8 + j
        const bx = x + cos(a) * w * 0.32,
          bz = z + sin(a) * w * 0.32
        put(leaf, bright, 0x0e2c57, bx, y - h * 0.084, bz, w * 0.17, w * 0.39, w * 0.13, 0, -a, 1.1)
        put(leaf, bright, 0xa7cdff, bx, y - h * 0.061, bz, w * 0.14, w * 0.32, w * 0.11, 0, -a, 1.12)
      }
    }
  }

  // Velvet drape gathered by a gilt tie beside the window.
  for (let i = 0; i < 13; i++) {
    const x = 1530 + cos(2 * i) * 9,
      z = -476 + 9 * i
    const tint = i % 3 ? 0x862435 : 0x56091c
    put(disk, plain, tint, x, -121, z, 29, 368, 17, -0.12 - i * 0.018)
    put(disk, plain, tint, x, -413, z - 32, 26, 273, 18, 0.1 + i * 0.01)
  }
  bevel(brass, gilt, 1522, -286, -442, 65, 21, 152)

  // Leather sofa angled towards the fire. All seat coordinates are local.
  owner = room
  const angle = -0.83
  function sofa(geo, mat, color, x, y, z, w, h, d, rx = 0, rz = 0) {
    put(
      geo,
      mat,
      color,
      1337 + x * cos(angle) + z * sin(angle),
      y,
      77 - x * sin(angle) + z * cos(angle),
      w,
      h,
      d,
      rx,
      angle,
      rz,
    )
  }
  for (const x of [-243, 243]) for (const z of [-81, 81]) sofa(disk, timber, dark, x, -632, z, 29, 52, 29)
  sofa(rounded, leather, 0x542213, 0, -586, 0, 569, 83, 229)
  sofa(cushion, leather, 0x77341a, 0, -479, -79, 536, 205, 75, -0.12)
  for (let i = 0; i < 3; i++) sofa(cushion, leather, 0x823f22, (i - 1) * 157, -529, 38, 159, 58, 178)
  // Press diamond-shaped gathers into the front face of the leather rather
  // than placing the upholstery buttons on a flat backrest.
  const tuft = new T.PlaneGeometry(470, 116, 120, 36)
  const pos = tuft.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i)
    const a = x / 45,
      b = y / 36
    const pull = Math.abs(sin(PI * (a + b * 0.5)) * sin(PI * (a - b * 0.5)))
    pos.setZ(i, 17 * Math.pow(pull, 0.31))
  }
  tuft.computeVertexNormals()
  sofa(tuft, leather, 0x703319, 0, -441, -43, 1, 1, 1, -0.12)
  for (let j = -1; j <= 1; j++)
    for (let i = -5; i <= 5; i++) {
      const x = (i + Math.abs(j) * 0.5) * 45
      if (x < 234) sofa(glint, brass, 0x5b2413, x, -441 + j * 36, -43 - j * 4, 9, 9, 9)
    }
  for (let i = 0; i < 46; i++) sofa(glint, brass, gilt, -247 + i * 11, -574, 115, 3, 3, 3)
  for (const sign of [-1, 1]) {
    const x = sign * 262
    sofa(cushion, leather, 0x742f19, x, -505, 4, 79, 164, 247)
    for (let j = -3; j <= 3; j++) sofa(glint, brass, gilt, x + j * 8, -463 + 17 * cos(j * 0.49), 128, 4, 4, 4)
    sofa(cushion, tartan, 0xffffff, sign * 180, -454, 7, 111, 114, 55, -0.32, sign * -0.19)
  }
  sofa(cushion, stone, 0xffddb1, -97, -457, 26, 104, 108, 51, -0.2, 0.15)
  for (let j = 0; j < 6; j++) {
    const a = (j * PI) / 3
    sofa(cube, brass, 0xe2b471, -97, -457, 53, 2, 57, 2, -0.2, a)
    for (const side of [-1, 1]) {
      sofa(
        cube,
        brass,
        0xb08848,
        -97 - sin(a) * 17 + side * 4 * cos(a),
        -457 + cos(a) * 17 + side * 4 * sin(a),
        53 - cos(a) * 3.4,
        2,
        11,
        2,
        -0.2,
        a - 0.87 * side,
      )
    }
  }
  for (const x of [-180, -97, 180]) {
    put(
      quad,
      shadow,
      0x170700,
      1337 + x * cos(angle) + 35 * sin(angle),
      -501,
      77 - x * sin(angle) + 35 * cos(angle),
      180,
      120,
      1,
      -PI / 2,
      angle,
    )
  }

  for (const { geometry, material, owner, parts } of groups.values()) {
    const mesh = new T.InstancedMesh(geometry, material, parts.length)
    parts.forEach(([m, color], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, color)
    })
    if (material.transparent) mesh.raycast = () => {}
    owner.add(mesh)
  }
  return {
    anchors: { fire, window },
    update({ t }) {
      fireMat.uniforms.time.value = t
      flameLight.intensity = 133000 + sin(t * 6) * 11200 + sin(t * 12.7) * 6300 + sin(t * 2.6) * 5500
    },
  }
}
