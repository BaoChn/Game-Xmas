import { makeVisit } from './visit'
import { moving } from './lighting'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeGlobe } from './globe'
import { makeFrame, makeCandle, makeWalnut } from './table'
import { makeRoom } from './room'
import { makeFir } from './fir'

function place(parent, object, x, y, z) {
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
function box(parent, material, x, y, z, w, h, d, radius = 1) {
  return place(parent, new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, radius), material), x, y, z)
}

export function parcel(size) {
  const group = new T.Group()
  const paper = new T.MeshStandardMaterial({ color: 0xb4180c, roughness: 0.38 })
  const silk = new T.MeshStandardMaterial({ color: 0xffbc46, roughness: 0.25, metalness: 0.42 })
  box(group, paper, 0, 0, 0, 1, 0.87, 1, 0.035)
  box(group, paper, 0, 0.36, 0, 1.04, 0.19, 1.04, 0.025)
  box(group, silk, 0, 0.01, 0, 1.06, 0.925, 0.145, 0.025)
  box(group, silk, 0, 0.01, 0, 0.145, 0.925, 1.06, 0.025)
  for (const sign of [-1, 1]) {
    const knot = place(
      group,
      new T.Mesh(new T.TorusGeometry(0.138, 0.032, 6, 16), silk),
      sign * 0.144,
      0.57,
      0,
    )
    knot.scale.set(1.2, 0.58, 1.5)
    knot.rotation.z = sign * 0.46
  }
  group.scale.setScalar(size)
  return group
}

function shade(parent, x, y, z, w, d, opacity) {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const g = c.getContext('2d')
  const gradient = g.createRadialGradient(48, 48, 6, 48, 48, 48)
  gradient.addColorStop(0, 'rgba(27,5,0,1)')
  gradient.addColorStop(0.55, 'rgba(27,5,0,.62)')
  gradient.addColorStop(1, 'rgba(27,5,0,0)')
  g.fillStyle = gradient
  g.fillRect(0, 0, 96, 96)
  const shadow = place(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity, depthWrite: false }),
    ),
    x,
    y,
    z,
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.raycast = () => {}
}

function coffeeTable(scene) {
  const table = place(scene, new T.Group(), 970, -546, 625)
  const walnut = makeWalnut()
  const bronze = new T.MeshStandardMaterial({ color: 0xa76f28, metalness: 0.5, roughness: 0.41 })
  box(table, walnut, 0, -7, 0, 394, 15, 203, 5)
  box(table, bronze, 0, -16, 0, 385, 3, 195, 0.8)
  box(table, walnut, 0, -26, 0, 379, 19, 188, 4)
  for (const x of [-162, 162]) {
    for (const z of [-72, 72]) {
      const leg = new T.LatheGeometry(
        [
          [9, -114],
          [10, -111],
          [8, -104],
          [9, -81],
          [13, -66],
          [10, -52],
          [14, -44],
          [14, -30],
        ].map(([w, h]) => new T.Vector2(w, h)),
        12,
      )
      place(table, new T.Mesh(leg, walnut), x, 0, z)
    }
  }
  shade(table, 0, -107, 0, 575, 360, 0.71)
  const frame = makeFrame()
  place(table, frame.object, -115, 1, -26).scale.setScalar(0.101)
  frame.object.rotation.set(-0.24, 0.27, 0, 'YXZ')
  frame.object.userData.action = 'frame'
  const candle = makeCandle()
  place(table, candle.object, 114, 1, 1).scale.setScalar(0.136)
  candle.object.userData.action = 'glass'
  let flame
  candle.object.traverse((o) => {
    if (o.isPointLight) flame = o
  })
  const globe = makeGlobe({ tabletop: true })
  place(table, globe.object, 0, 48, 2).scale.setScalar(105)
  globe.object.traverse((o) => {
    o.userData.action = 'glass'
  })
  shade(table, -115, 1, -27, 92, 35, 0.76)
  shade(table, 114, 1, 1, 72, 72, 0.87)
  shade(table, 0, 1, 2, 122, 121, 0.93)
  const glass = place(globe.object, new T.Object3D(), 0, 0.22, 0)
  let revision = 0
  let lit = false
  let lastMap
  return {
    revision: () => revision,
    anchors: { frame: frame.anchor, glass },
    update(game, photo) {
      frame.update(photo)
      if (frame.texture !== lastMap || game.lit !== lit) {
        lastMap = frame.texture
        lit = game.lit
        revision++
      }
      candle.update(game.t, game.lit)
      if (flame) {
        flame.intensity *= 0.017
        flame.distance = 174
      }
      globe.update(game.t, game.energy, game.angle)
    },
  }
}

export function makeParlor(scene) {
  const room = makeRoom(scene)
  const visit = makeVisit(scene)
  const fir = makeFir()
  place(scene, fir.object, 310, -660, 0)
  const tree = place(fir.object, new T.Object3D(), 0, 276, 70)
  const table = coffeeTable(scene)
  const gift = parcel(66)
  gift.userData.action = 'gift'
  scene.add(gift)
  moving(gift)
  let ornaments
  return {
    revision: () => table.revision(),
    visit,
    anchors: { cat: visit.anchor, ...room.anchors, ...table.anchors, tree, gift },
    update(game, photo) {
      room.update(game)
      visit.update(game)
      fir.update(game)
      if (ornaments !== game.treeRevision) {
        fir.setOrnaments(game.decorations)
        ornaments = game.treeRevision
      }
      table.update(game, photo)
      gift.visible = !!game.gift && !game.edit && !game.mini
      if (gift.visible) {
        const { age, end } = game.gift
        const t = Math.min(1, age / 0.83)
        gift.position.set(800 + (end - 800) * t, -535 - 83 * t + 156 * Math.sin(Math.PI * t), -350 + 502 * t)
        gift.rotation.set(0.025, t * 2, 0.2 * Math.sin(Math.PI * t))
      }
    },
  }
}
