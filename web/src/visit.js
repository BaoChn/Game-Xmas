import * as T from 'three'
import { mouth } from './play'
import { moving } from './lighting'
import { makeCat } from './cat'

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

export function makeVisit(scene) {
  const cat = makeCat()
  cat.object.position.set(1319, -501, 141)
  cat.object.rotation.y = -0.51
  cat.object.scale.setScalar(148)
  const anchor = new T.Object3D()
  anchor.position.set(0, 0.53, 0.36)
  cat.object.add(anchor)
  const fish = fishBiscuit()
  scene.add(cat.object, fish)
  moving(cat.object)
  moving(fish)
  const camera = new T.PerspectiveCamera(42, 1, 3, 4500)
  const center = new T.Vector3()
  const offset = new T.Vector3(-0.485, 0.15, 0.875).normalize()
  return {
    anchor,
    camera,
    update(game) {
      const visit = game.mini?.id === 'cat' ? game.mini : undefined
      cat.update(game.t, visit)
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
