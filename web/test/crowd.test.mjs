import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Walker } from '../src/iso/walk.js'
import { separateCrowd } from '../src/iso/crowd.js'

const person = (x, z) => ({ x, z, baseX: x, baseZ: z })
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const lean = (p) => Math.hypot(p.pushX, p.pushZ)

function step(walker, peers, dt) {
  const before = peers.map((p) => [p.x, p.z])
  separateCrowd(walker, peers, dt)
  const floor = walker.floor
  peers.forEach((p, i) => {
    assert.ok(lean(p) <= 1 + 1e-10)
    assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) <= floor.edge)
    assert.ok(floor.clear(before[i], [p.x, p.z]))
    assert.ok(distance(p, walker) > 0.939)
    for (let j = 0; j < i; j++) assert.ok(distance(p, peers[j]) > 0.93)
  })
}

test('Coincident drops spread out predictably, even against a corner', () => {
  for (const [x, z] of [
    [0, 0],
    [8.5, 8.5],
    [0, 8.6],
  ]) {
    const w = new Walker(true, [], [x, z])
    const a = Array.from({ length: 7 }, () => person(x, z))
    const b = structuredClone(a)
    for (let frame = 0; frame < 36; frame++) {
      step(w, a, 1 / 60)
      step(w, b, 1 / 60)
    }
    assert.deepEqual(a, b)
    assert.deepEqual([w.x, w.z], [x, z])
    for (const p of a) assert.deepEqual([p.baseX, p.baseZ], [x, z])
  }
})

test('The player keeps their original route while a resident steps aside and recovers', () => {
  for (const dt of [1 / 120, 1 / 30, 0.16]) {
    const w = new Walker(true, [], [-3, 0])
    const control = new Walker(true, [], [-3, 0])
    w.walkTo(3, 0)
    control.walkTo(3, 0)
    const p = person(0, 0)
    let strongest = 0,
      side = 0
    for (let t = 0; t < 2.5; t += dt) {
      w.step(dt)
      control.step(dt)
      step(w, [p], dt)
      assert.deepEqual(w, control)
      side = Math.max(side, Math.abs(p.z))
      strongest = Math.max(strongest, lean(p))
    }
    assert.ok(side > 0.35 && strongest > 0.5)
    assert.deepEqual([p.x, p.z], [0, 0])
    assert.ok(lean(p) < 0.001)
  }
})

test('A held contact leans in the direction of the shove then settles', () => {
  const w = new Walker(true, [], [0, 0])
  const p = person(0.33, 0.33)
  step(w, [p], 1 / 60)
  assert.ok(p.pushX > 0 && p.pushZ > 0)
  const first = { ...p }
  step(w, [p], 0)
  assert.deepEqual(p, first)
  for (let i = 0; i < 60; i++) step(w, [p], 1 / 60)
  assert.ok(distance(first, p) < 0.0001 && lean(p) < 0.001)
  w.x = -3
  step(w, [p], 1 / 60)
  assert.ok(p.x > 0.33 && p.x < first.x)
  p.baseZ = 1.2
  for (let i = 0; i < 60; i++) step(w, [p], 1 / 60)
  assert.deepEqual([p.x, p.z], [0.33, 1.2])
})

test('Residents share the displacement and stay on a clear patrol at any frame rate', () => {
  const w = new Walker(true, [], [5, 5])
  const a = person(-0.2, 0),
    b = person(0.2, 0)
  step(w, [a, b], 1 / 60)
  assert.ok(a.pushX < 0 && b.pushX > 0)
  assert.ok(Math.abs(a.x + b.x) < 0.0001)
  const p = person(0, -3)
  for (const dt of [0.16, 1 / 30, 1 / 60, 1 / 120]) {
    p.baseX += 1.18 * dt
    step(w, [p], dt)
    assert.equal(p.x, p.baseX)
  }
})

test('Pressure slides along a shop wall, the stair railing and the edge of the board', () => {
  for (const [w, p] of [
    [new Walker(true, [[0, -2, 2, 2]], [-0.75, 0]), person(-0.38, 0)],
    [new Walker(false, [], [-3.5, 1.19]), person(-3.5, 1.59)],
    [new Walker(true, [], [8.2, 0]), person(8.55, 0)],
  ]) {
    for (let i = 0; i < 60; i++) step(w, [p], 1 / 60)
    assert.ok(distance(w, p) < 1)
    assert.ok(lean(p) < 0.001)
  }
})

test('Recovery follows a clear path around solid corners and cannot cross a closed wall', () => {
  for (const height of [1, 10]) {
    const w = new Walker(true, [[-0.2, -height, 0.2, height]], [5, 5])
    const p = person(-1, 0)
    p.baseX = 1
    for (let i = 0; i < 180; i++) step(w, [p], 1 / 60)
    assert.equal(p.x, height === 1 ? 1 : -1)
  }
})

test('A group dropped against a storefront can make way for the approaching player', () => {
  for (const dt of [1 / 30, 1 / 60, 0.16]) {
    const w = new Walker(true, [[0, -2, 2, 2]], [-3, 0])
    const peers = Array.from({ length: 6 }, () => person(-0.71, 0.12))
    for (let t = 0; t < 1.6; t += dt) {
      w.step(dt, t < 0.9 ? 1 : -1, 0)
      step(w, peers, dt)
    }
  }
})
