import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Walker } from '../src/iso/walk.js'
import { carry, drop, heldHeight, lift } from '../src/iso/handling.js'

function fixture() {
  const walker = new Walker(true, [[-2, -2, 2, 2]], [4, 4])
  const model = (x, z) => ({ object: { position: { x, y: 0, z } } })
  const shopkeeper = {
    actor: model(0, 4),
    x: 0,
    z: 4,
    spot: { id: 'clerk', at: [0, 4], stand: [1, 4] },
  }
  let cursor
  return {
    walker,
    map: { hero: model(4, 4), people: [shopkeeper] },
    close: () => walker.stop(),
    game: { audio: { play() {} }, ui() {}, root: { style: {} } },
    project: (x, y, z) => [x, z],
    norm: (x, y) => [x, y],
    ray: { setFromCamera: ({ x, y }) => (cursor = [x / 2, -y / 2]) },
    ground: () => cursor,
  }
}

test('Dragging preserves the offset from the feet and moves the interaction target', () => {
  const tour = fixture()
  const person = tour.map.people[0]
  lift(tour, 'clerk', 0, 3)
  carry(tour, -4, 1)
  drop(tour, true)
  assert.deepEqual(person.pin, [-4, 2])
  assert.deepEqual(person.spot.at, person.pin)
  assert.equal(person.spot.stand, undefined)
  assert.equal(tour.held, null)
  assert.equal(tour.game.root.style.cursor, 'default')
})

test('Buildings, occupied spots and a cancelled gesture leave the hero in place', () => {
  const tour = fixture()
  for (const [x, z, cancel] of [
    [0, 0, false],
    [0, 4, false],
    [4, -4, true],
  ]) {
    lift(tour, 'hero', 4, 4)
    carry(tour, x, z)
    assert.equal(tour.held.valid, cancel)
    drop(tour, !cancel)
    assert.deepEqual([tour.walker.x, tour.walker.z], [4, 4])
  }
  lift(tour, 'hero', 4, 4)
  carry(tour, 4, -4)
  drop(tour, true)
  assert.deepEqual([tour.walker.x, tour.walker.z], [4, -4])
  assert.equal(tour.follow, true)
})

test('A held figure settles to ground level at both low and high frame rates', () => {
  for (const fps of [10, 30, 120]) {
    const figure = {}
    for (let frame = 0; frame < fps; frame++) heldHeight(figure, true, 1 / fps)
    assert.equal(figure.float, 1)
    for (let frame = 0; frame < fps; frame++) heldHeight(figure, false, 1 / fps)
    assert.equal(figure.float, 0)
  }
})
