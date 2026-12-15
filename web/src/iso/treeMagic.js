import * as T from 'three'

const { sin, cos, PI } = Math
const tau = 2 * PI
const clamp = (n) => Math.min(1, Math.max(0, n))
const tile = 192
let sheet

// Both renderers sample the same two translucent sprites. Leave a soft halo
// around the crystals and a darker edge so they read against the snowy roofs.
function sprites() {
  if (sheet) return sheet
  sheet = document.createElement('canvas')
  sheet.width = tile * 2
  sheet.height = tile
  const c = sheet.getContext('2d')
  c.translate(tile / 2, tile / 2)
  function halo(center, mid, rim) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 94)
    g.addColorStop(0, center)
    g.addColorStop(0.32, mid)
    g.addColorStop(1, rim)
    c.fillStyle = g
    c.fillRect(-94, -94, 188, 188)
  }
  halo('#fffacf', '#ffad1dcd', '#ff8a0000')
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 13 : i % 4 ? 52 : 74
    c.lineTo(r * sin((i * PI) / 4), r * cos((i * PI) / 4))
  }
  c.closePath()
  c.lineWidth = 5
  c.strokeStyle = '#ffbe29'
  c.stroke()
  c.fillStyle = '#ffffe1'
  c.fill()

  c.translate(tile, 0)
  halo('#e1ffff', '#60e9ff99', '#288cfd00')
  c.beginPath()
  for (let i = 0; i < 6; i++) {
    c.moveTo(0, 0)
    c.lineTo(0, -73)
    c.moveTo(-19, -57)
    c.lineTo(0, -40)
    c.lineTo(19, -57)
    c.moveTo(-12, -21)
    c.lineTo(12, -21)
    c.rotate(PI / 3)
  }
  c.lineCap = c.lineJoin = 'round'
  for (const [color, width] of [
    ['#1675c5db', 18],
    ['#33ddff', 13],
    ['#ffffff', 8],
  ]) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  return sheet
}

// The countdown drives all positions, so pausing, replay and switching the
// camera never introduce a jump in a trail. Maximum count is 2*100 + 14*10.
function animate(game, emit) {
  const t = 5 - game.magic
  if (game.treeFx === 'particles') {
    // A pair of opposite comet tails climb the boughs and meet at the star.
    for (let i = 0; i < 200; i++) {
      const k = (i % 100) / 100
      const u = (t - 1.45 * k) / 2.35
      if (u < 0 || u > 1) continue
      const a = tau * (u * 1.94 + 0.12) + (i >= 100 ? PI : 0)
      const r = (3.86 - 2.5 * u + k * 0.3 * sin(i * 7)) * clamp((1 - u) * 8)
      const y = 0.54 + 7.84 * u + k * 0.48 * cos(i * 19)
      const size = i % 100 === 0 ? 0.93 : (0.26 + 0.12 * cos(i * 17 + t * 4)) * (1 - 0.36 * k)
      emit(r * sin(a), y, r * cos(a), size, t * 1.8 + i, (1 - k * k) * clamp((1 - u) * 10), 0)
    }
    // Open into a crown of warm, arching sparks.
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14
      for (let j = 0; j < 10; j++) {
        const u = (t - 2.24 - 0.13 * (i % 2) - j * 0.034) / 2.56
        if (u <= 0 || u >= 1) continue
        const r = (4.8 + 0.56 * cos(17 * i)) * (1 - (1 - u) ** 3)
        const y = 8.3 + (i % 2 ? 9.3 : 3.6) * u - 10.5 * u * u
        emit(
          r * sin(a),
          y,
          r * cos(a),
          j ? 0.22 : 0.55 + 0.16 * sin(i + 12 * t),
          a + t,
          (1 - j / 10) * clamp((1 - u) * 3) * clamp(game.magic * 3),
          0,
        )
      }
    }
  } else if (game.treeFx === 'snowflakes') {
    // Sixfold rings unfold in staggered waves, then drift to the ground.
    for (let i = 0; i < 12; i++) {
      const ring = Math.floor(i / 6)
      const u = (t - 1.1 * ring) / 3.9
      if (u <= 0 || u >= 1) continue
      const open = 1 - (1 - u) ** 5
      const a = (i * PI) / 3 + ring * 0.95 + 0.13 + u * 1.4
      const r = (4.3 - 0.84 * ring + 0.36 * sin(7 * u + i)) * open
      const y =
        8.36 +
        (1.15 + 1.7 * ring + 1.02 * cos(i * PI)) * sin(u * PI) -
        7.25 * u +
        0.23 * open * sin(i * 9 + t * 2)
      const alpha = clamp(8 * u) * clamp(4 * (1 - u))
      const size = (0.73 + 0.1 * cos(i * 3 + t * 3)) * Math.sqrt(alpha)
      const x = r * sin(a),
        z = r * cos(a)
      emit(x, y, z, size, i + t * (i % 2 ? 0.66 : -0.58), alpha, 1)
      emit(x + 0.31 * cos(a), y + 0.44, z - 0.31 * sin(a), 0.19 + (i % 3) * 0.033, t * 2, alpha * 0.85, 0)
    }
  }
}

function active(game) {
  return game.magic > 0 && (game.treeFx === 'particles' || game.treeFx === 'snowflakes')
}

function createSwirl(parent) {
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2))
  const centers = new T.InstancedBufferAttribute(new Float32Array(340 * 3), 3).setUsage(T.DynamicDrawUsage)
  const styles = new T.InstancedBufferAttribute(new Float32Array(340 * 4), 4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('center', centers)
  geometry.setAttribute('style', styles)
  const map = new T.CanvasTexture(sprites())
  map.colorSpace = T.SRGBColorSpace
  const material = new T.ShaderMaterial({
    uniforms: { atlas: { value: map } },
    depthWrite: false,
    transparent: true,
    vertexShader: `attribute vec3 center;
      attribute vec4 style;
      varying vec2 coord;
      varying float opacity;
      void main(){
        vec4 p=modelViewMatrix*vec4(center,1.);
        float c=cos(style.y), s=sin(style.y);
        vec2 axis=position.xy;
        axis.x*=1.-style.w*.18*(1.+sin(style.y*3.));
        p.xy+=mat2(c,-s,s,c)*axis*style.x;
        gl_Position=projectionMatrix*p;
        coord=vec2((uv.x+style.w)*.5,uv.y);
        opacity=style.z;
      }`,
    fragmentShader: `uniform sampler2D atlas;
      varying vec2 coord;
      varying float opacity;
      void main(){
        gl_FragColor=texture2D(atlas,coord);
        gl_FragColor.a*=opacity;
        #include <colorspace_fragment>
      }`,
  })
  material.map = map
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  mesh.visible = false
  parent.add(mesh)
  let count
  function add(x, y, z, size, angle, alpha, type) {
    centers.setXYZ(count, x, y, z)
    styles.setXYZW(count++, size, angle, alpha, type)
  }
  return (game) => {
    mesh.visible = active(game)
    if (!mesh.visible) return
    count = 0
    animate(game, add)
    geometry.instanceCount = count
    centers.needsUpdate = styles.needsUpdate = true
  }
}

// Delay creating the GPU buffers until the first activation. The software
// renderer uses animate() directly and never needs a mesh.
export function makeTreeMagic(parent) {
  let update
  return (game) => {
    if (!update && active(game) && game.objects?.renderer) update = createSwirl(parent)
    update?.(game)
  }
}

export function drawTreeMagic(c, project, scale, game) {
  if (!active(game)) return
  const atlas = sprites()
  animate(game, (x, y, z, size, angle, alpha, type) => {
    const [sx, sy] = project(x, y, z)
    const r = scale * size
    c.save()
    c.translate(sx, sy)
    c.rotate(angle)
    if (type) c.scale(0.82 - 0.18 * sin(angle * 3), 1)
    c.globalAlpha = alpha
    c.drawImage(atlas, type * tile, 0, tile, tile, -r, -r, 2 * r, 2 * r)
    c.restore()
  })
}
