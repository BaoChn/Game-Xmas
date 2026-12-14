import * as T from 'three'
import { makeLittleSnow } from './littleSnow'
import { moving } from './lighting'
import { drawGarden, makeSnowGarden } from './snowGarden'
import { drawLittleSnow } from './snowFallback'

function shadow() {
  const disk = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;
      void main(){
        float r=length(vUv-.5)*2.;
        gl_FragColor=vec4(.075,.14,.29,.58*(1.-smoothstep(.0,1.,r)));
      }`,
    }),
  )
  disk.raycast = () => {}
  return disk
}

export function makeCompanion(scene) {
  const root = new T.Group()
  const anchor = new T.Object3D()
  root.userData.action = 'little'
  root.position.set(592, -702, 580)
  root.rotation.y = 0.24
  root.scale.setScalar(51.5)
  anchor.position.y = 1.32
  root.add(anchor)
  scene.add(root)
  let model
  return {
    anchor,
    update(game) {
      anchor.visible = root.visible = !!game.snowy
      if (!root.visible) return
      if (!model) {
        model = makeLittleSnow()
        const contact = shadow()
        contact.rotation.x = -Math.PI / 2
        contact.scale.set(2, 1.5, 1)
        contact.position.y = 0.05
        root.add(model.object, contact)
        moving(root)
      }
      model.update(game.t, game.snowy, undefined, Math.min(1, game.wave / 1.2))
    },
  }
}

function snowball() {
  const sphere = new T.SphereGeometry(1, 64, 48)
  const { position: p } = sphere.attributes
  const point = new T.Vector3()
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const { x, y, z } = point.fromBufferAttribute(p, i)
    const lumps = Math.sin(13 * x + z) * Math.sin(7 * y - x) * Math.cos(11 * z)
    const grain = Math.sin(152 * x + 33 * y) * Math.sin(251 * y - 147 * z)
    const ice = 0.85 + 0.08 * lumps + 0.065 * grain
    colors.push(ice * 0.91, ice, 1)
    point.multiplyScalar(1 + 0.016 * lumps + 0.004 * grain)
    p.setXYZ(i, point.x, point.y, point.z)
  }
  sphere.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  sphere.computeVertexNormals()
  return new T.Mesh(sphere, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }))
}

export function makeWorkshop(scene) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 35)
  camera.position.z = 12
  const garden = makeSnowGarden(scene)
  const model = makeLittleSnow()
  const ball = snowball()
  const under = shadow(),
    trail = shadow()
  const key = new T.DirectionalLight(0xffe4c6, 2.05)
  const rim = new T.DirectionalLight(0xa7d4ff, 2.25)
  key.position.set(4, 6, 5)
  rim.position.set(-3, 3, -2)
  scene.add(key, rim, new T.HemisphereLight(0xe2f0ff, 0x9aaadd, 1.35), model.object, ball, under, trail)
  return {
    camera,
    update(game) {
      const mini = game.mini
      const { w, h, x, base, scale } = mini.layout
      camera.right = w / (2 * scale)
      camera.left = -camera.right
      camera.top = h / (2 * scale)
      camera.bottom = -camera.top
      camera.updateProjectionMatrix()
      garden(game, camera)
      const floor = (h / 2 - base) / scale
      model.object.position.set((x - w / 2) / scale, floor, 0)
      model.object.rotation.y = mini.yaw + 0.085 * Math.sin(game.t * 0.7)
      model.update(game.t, mini.style, mini.heights, mini.wave)
      under.visible = mini.count > 0
      under.position.set(model.object.position.x, floor, -0.68)
      under.scale.set(1.82, 0.24, 1)
      const b = mini.ball
      ball.visible = trail.visible = !!b
      if (!b) return
      const r = b.r / scale
      ball.position.set((b.x - w / 2) / scale, (h / 2 - b.y) / scale, 1.32)
      ball.rotation.z = -mini.angle
      ball.scale.setScalar(r)
      trail.position.set(ball.position.x, floor, -0.68)
      trail.scale.set(3 * r, 0.53 * r, 1)
      trail.visible = ball.position.y - floor < r + 0.22
    },
  }
}

export function drawWorkshop(canvas, game) {
  const c = canvas.getContext('2d')
  const mini = game.mini
  const { w, h, base, scale, x } = mini.layout
  c.save()
  c.scale(canvas.width / w, canvas.height / h)
  drawGarden(c, w, h, base, game.t, game.config)
  drawLittleSnow(c, x, base, scale, game.t, mini.style, mini.heights, mini.wave)
  const b = mini.ball
  if (b) {
    const { x, y, r } = b
    if (base - y < r + 0.22 * scale) {
      c.fillStyle = '#24447959'
      c.beginPath()
      c.ellipse(x, base, r, 0.16 * r, 0, 0, Math.PI * 2)
      c.fill()
    }
    const color = c.createRadialGradient(x + r * 0.31, y - r * 0.43, r * 0.2, x, y, r)
    color.addColorStop(0, '#fffdfb')
    color.addColorStop(0.61, '#ddecff')
    color.addColorStop(1, '#98b4df')
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
    c.translate(x, y)
    c.rotate(mini.angle)
    c.fillStyle = '#6888bf42'
    for (let j = 0; j < 110; j++) {
      c.beginPath()
      const d = r * 0.087 * Math.sqrt(j)
      c.arc(d * Math.cos(j * 1.72), d * Math.sin(j * 1.72), r * (0.007 + 0.006 * (j % 3)), 0, Math.PI * 2)
      c.fill()
    }
  }
  c.restore()
}
