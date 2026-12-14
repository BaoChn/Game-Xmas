import * as T from 'three'
import { mouth } from './play'
import { moving } from './lighting'
import { makeCat } from './cat'
import { seat, breeds } from './houseCat'
import { art } from './art'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function fishBiscuit() {
  const dough = new T.Shape()
  dough.moveTo(-0.25, 0.055)
  dough.bezierCurveTo(0.015, 0.39, 0.45, 0.19, 0.51, 0)
  dough.bezierCurveTo(0.45, -0.19, 0.015, -0.39, -0.25, -0.055)
  dough.lineTo(-0.46, -0.18)
  dough.quadraticCurveTo(-0.4, 0, -0.46, 0.18)
  dough.closePath()
  const geometry = new T.ExtrudeGeometry(dough, {
    depth: 0.084,
    bevelSize: 0.027,
    bevelThickness: 0.026,
    bevelSegments: 3,
  })
  const fish = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color: 0xe78928, emissive: 0x572309, roughness: 0.58 }),
  )
  const eye = new T.Mesh(new T.SphereGeometry(0.036, 12, 8), new T.MeshStandardMaterial({ color: 0x431706 }))
  eye.position.set(0.3, 0.049, 0.11)
  fish.add(eye)
  const icing = new T.MeshStandardMaterial({ color: 0xffe1a0 })
  for (const x of [-0.09, 0.027, 0.14]) {
    const line = new T.Mesh(new T.TorusGeometry(0.09, 0.015, 6, 12, Math.PI * 0.65), icing)
    line.position.set(x + 0.025, 0, 0.114)
    line.rotation.z = Math.PI * 0.675
    fish.add(line)
  }
  return fish
}

// A coiled wool ball with a loose tail lying across the carpet.
function yarn() {
  const group = new T.Group()
  const cord = new T.MeshStandardMaterial({ color: 0xff7584, roughness: 0.94 })
  const ball = new T.Mesh(
    new T.SphereGeometry(0.111, 22, 14),
    new T.MeshStandardMaterial({ color: 0xa41e34 }),
  )
  const coils = []
  for (let i = 0; i < 4; i++) {
    for (let j = -3; j <= 3; j++) {
      const z = j * 0.014
      const coil = new T.TorusGeometry(Math.sqrt(0.112 ** 2 - z * z), 0.0058, 4, 26)
      coils.push(
        coil
          .translate(0, 0, z)
          .rotateX(0.64 * i)
          .rotateY(1.8 * i),
      )
    }
  }
  ball.add(new T.Mesh(mergeGeometries(coils), cord))
  const path = new T.CatmullRomCurve3(
    [
      [0.22, 0.012, 0.45],
      [0.4, 0.012, 0.57],
      [0.68, 0.012, 0.51],
      [0.57, 0.012, 0.42],
      [0.58, 0.012, 0.56],
      [0.91, 0.012, 0.6],
    ].map((p) => new T.Vector3(...p)),
  )
  const strand = new T.Mesh(new T.TubeGeometry(path, 40, 0.009, 6, false), cord)
  group.add(ball, strand)
  return {
    group,
    update(t, play) {
      group.visible = play > 0.01
      if (!group.visible) return
      const roll = rollAt(t)
      ball.position.set(0.207 + roll, 0.12, 0.423 + roll * 0.41)
      ball.rotation.set(roll * 3, 0, -roll * 8)
      group.scale.setScalar(play)
      group.position.set(0.25 * (1 - play), 0, 0.43 * (1 - play))
    },
  }
}
function rollAt(t) {
  return 0.084 * (1 - Math.sin(t * 4.5)) + 0.013 * Math.cos(t * 9)
}

export function makeVisit(scene) {
  const cats = new Map()
  const body = new T.Group()
  body.userData.action = 'cat'
  const wool = yarn()
  const anchor = new T.Object3D()
  body.add(anchor, wool.group)
  const fish = fishBiscuit()
  scene.add(body, fish)
  moving(body)
  moving(fish)
  const camera = new T.PerspectiveCamera(42, 1, 3, 4500)
  const center = new T.Vector3()
  const offset = new T.Vector3(-0.485, 0.15, 0.875).normalize()
  return {
    anchor,
    camera,
    update(game) {
      const visit = game.mini?.id === 'cat' ? game.mini : undefined
      const pose = visit || !game.cat ? seat : game.cat.pose
      body.visible = !game.hideCat
      body.position.set(pose.x, pose.y, pose.z)
      body.rotation.y = pose.yaw
      body.scale.setScalar(pose.scale)
      anchor.position.set(-0.12 * (pose.sleep || 0), 0.53 - 0.27 * (pose.sleep || 0), 0.36)
      if (body.visible) {
        const breed = game.cat?.breed || 'siamese'
        if (!cats.has(breed)) {
          const model = makeCat(breed)
          moving(model.object)
          body.add(model.object)
          cats.set(breed, model)
        }
        for (const [id, cat] of cats) cat.object.visible = id === breed
        cats.get(breed).update(game.t, visit || pose)
        wool.update(game.t, pose.play || 0)
      }
      fish.visible = !!visit && game.bag.fish > 0
      if (!visit) return
      // Keep the projected muzzle in the same place at every aspect ratio.
      const w = game.lastW,
        h = game.lastH
      const span = 370 * Math.max(h / w, 1)
      anchor.getWorldPosition(center)
      camera.position.copy(center).addScaledVector(offset, 414)
      camera.lookAt(center)
      camera.fov = (2 * Math.atan(span / (2 * 414)) * 180) / Math.PI
      camera.setViewOffset(w, h, w * (0.5 - mouth.x), h * (0.5 - mouth.y), w, h)
      camera.updateMatrixWorld()
      if (fish.visible) {
        const { x, y } = visit.biscuit
        const t = visit.shot?.t || 0
        const distance = 226 + Math.min(1, t) * 134
        fish.position
          .set(x * 2 - 1, 1 - y * 2, 0.5)
          .unproject(camera)
          .sub(camera.position)
        fish.position.multiplyScalar(distance / -fish.position.dot(offset)).add(camera.position)
        fish.quaternion.copy(camera.quaternion)
        fish.rotateZ(t * 6.28 + 0.12)
        fish.rotateY(0.31 * Math.sin(5 * t + 0.49))
        fish.scale.setScalar(((0.123 - 0.054 * Math.min(t, 1)) * 370 * distance) / 414)
      }
    },
  }
}

export function drawVisit(c, visit, w, h, fallback) {
  const r = Math.min(w, h)
  const { x, y } = visit.biscuit
  const cookie = visit.game.bag.fish > 0
  if (!visit.shot && cookie) {
    const ox = visit.from.x * w,
      oy = visit.from.y * h
    const grad = c.createRadialGradient(ox, oy, 0, ox, oy, r * 0.116)
    grad.addColorStop(0, '#f59b3673')
    grad.addColorStop(1, '#ff952900')
    c.fillStyle = grad
    c.fillRect(ox - r * 0.12, oy - r * 0.12, r * 0.24, r * 0.24)
    c.strokeStyle = '#ffe2a7cc'
    c.lineWidth = 2
    c.beginPath()
    c.arc(ox, oy, 0.083 * r, 0, 2 * Math.PI)
    c.stroke()
    if (visit.aiming) {
      c.beginPath()
      c.moveTo(ox, oy)
      c.lineTo(x * w, y * h)
      c.stroke()
      for (let t = 0.07; t < 1.8; t += 0.061) {
        const p = visit.point(t)
        if (p.x > 1 || p.y > 1) break
        c.fillStyle = visit.hits(p) ? '#80ffbe' : '#fff1b7'
        c.beginPath()
        const hit = visit.hits(p)
        c.arc(
          hit ? mouth.x * w : p.x * w,
          hit ? mouth.y * h : p.y * h,
          hit ? 0.008 * r : Math.max(r * 0.004, 2.1),
          0,
          Math.PI * 2,
        )
        c.fill()
        if (hit) break
      }
    } else {
      c.lineCap = 'round'
      c.lineJoin = 'round'
      c.beginPath()
      const dx = ox - 0.114 * r,
        dy = oy + 0.101 * r
      c.moveTo(ox - 0.073 * r, oy + 0.066 * r)
      c.lineTo(dx, dy)
      c.lineTo(dx + r * 0.014, dy)
      c.moveTo(dx, dy)
      c.lineTo(dx, dy - r * 0.014)
      c.stroke()
    }
  }
  if (fallback && cookie) {
    c.save()
    c.translate(x * w, y * h)
    c.rotate(0.13 + (visit.shot?.t || 0) * 6)
    c.scale(r * 0.055, r * 0.055)
    c.fillStyle = '#f7aa4f'
    c.strokeStyle = '#fff3af'
    c.lineWidth = 0.044
    const path = new Path2D('M-.52 0Q.3 -1 1 0Q.3 1 -.52 .08L-1 .39L-1 -.4Z')
    c.fill(path)
    c.stroke(path)
    c.fillStyle = '#451d12'
    c.beginPath()
    c.arc(0.55, -0.065, 0.086, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  const pulse = Math.max(visit.pet, visit.eat)
  if (pulse > 0) {
    c.fillStyle = '#ff785d'
    c.shadowColor = '#7f2824'
    c.shadowBlur = 6
    c.globalAlpha = Math.min(1, pulse * 2)
    c.font = 'bold ' + Math.round(0.055 * r) + 'px sans-serif'
    c.fillText('♥', mouth.x * w + 0.15 * r, mouth.y * h - r * (0.18 + (1 - pulse) * 0.16))
  }
}

// The compatibility renderer uses transparent portraits baked from the same
// animated models. Keep the muzzle aligned to the physics in portrait mode too.
let portraits
export function drawHouseCat(c, game) {
  const visit = game.mini
  const pose = visit || game.cat.pose
  if (!portraits) {
    portraits = new Image()
    portraits.src = art.cats
  }
  if (!portraits.naturalWidth) return
  const [x, y, size] = visit
    ? [game.lastW * mouth.x, game.lastH * mouth.y, 0.4 * Math.min(game.lastW, game.lastH)]
    : game.cat.projected
  const row = Object.keys(breeds).indexOf(game.cat.breed)
  const col =
    pose.sleep > 0.48
      ? 1
      : pose.play > 0.1
        ? Math.sin(game.t * 9) > 0
          ? 2
          : 3
        : pose.pet > 0.18
          ? 4
          : pose.eat > 0.2
            ? 5
            : 0
  const cell = portraits.naturalHeight / 4
  const breath = 1 + Math.sin(game.t * 2.5) * 0.009
  c.save()
  c.globalAlpha = 1
  c.translate(x, y + size * (0.53 - (pose.sleep || 0) * 0.27))
  c.scale(size, size)
  c.fillStyle = '#20091172'
  c.beginPath()
  c.ellipse(0, 0.015, 0.37, 0.055, 0, 0, Math.PI * 2)
  c.fill()
  c.drawImage(portraits, col * cell, row * cell, cell, cell, -0.72, -1.22 * breath, 1.44, 1.44 * breath)
  if (pose.play > 0.01) {
    c.translate(0.25 + rollAt(game.t), 0.014)
    c.scale(pose.play, pose.play)
    c.fillStyle = '#b51c46'
    c.strokeStyle = '#ff858b'
    c.lineWidth = 0.008
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(0.3, 0.16, 0.21, -0.11, 0.41, 0.04)
    c.stroke()
    c.translate(0, -0.104)
    c.rotate(rollAt(game.t) * 6)
    c.beginPath()
    c.arc(0, 0, 0.12, 0, Math.PI * 2)
    c.fill()
    c.clip()
    for (let i = -3; i <= 3; i++) {
      c.beginPath()
      c.ellipse(i * 0.04, 0, 0.09, 0.122, 0.55, 0, Math.PI * 2)
      c.stroke()
    }
  }
  c.restore()
}
