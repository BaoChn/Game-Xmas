import { test } from 'node:test'
import assert from 'node:assert/strict'
import { visit, choose } from '../src/iso/visits.js'

function tour() {
  return {
    events: [],
    game: {
      audio: { play() {} },
      sync() {},
      ui(event) {
        if (event.travel) this.scene = event.travel
      },
      bag: { gift: 0 },
      action(id) {
        this.last = id
      },
      changeBag(delta) {
        this.bag.gift += delta.gift
      },
    },
    close() {
      this.prompt = null
    },
    travel(id) {
      this.events.push(id)
    },
  }
}
test('A shop visit can be cancelled and a letter pays out only once', () => {
  const t = tour()
  visit(t, { id: 'courier' })
  assert.deepEqual(t.events, [])
  choose(t)
  assert.deepEqual(t.events, ['post'])
  visit(t, { id: 'post' })
  t.close()
  assert.equal(t.letter, undefined)
  visit(t, { id: 'post' })
  choose(t)
  assert.equal(t.game.scene, 'post')
  visit(t, { id: 'desk' })
  choose(t)
  assert.equal(t.game.scene, 'snow')
  assert.equal(t.letter, 'out')
  assert.equal(t.events.at(-1), 'bakery')
  visit(t, { id: 'bakery' })
  choose(t)
  assert.equal(t.game.scene, 'bakery')
  visit(t, { id: 'counter' })
  choose(t)
  assert.equal(t.letter, 'done')
  assert.equal(t.game.bag.gift, 1)
  visit(t, { id: 'counter' })
  choose(t)
  assert.equal(t.game.bag.gift, 1)
  visit(t, { id: 'desk' })
  assert.notEqual(t.prompt.story[2], 'letter')
})

test('Doors, flight and the globe wait for confirmation after arrival', () => {
  const t = tour()
  for (const id of ['door', 'window', 'sleigh', 'glass']) {
    t.game.last = null
    visit(t, { id })
    assert.equal(t.game.last, null)
    assert.equal(t.prompt.id, id)
    choose(t)
    assert.equal(t.game.last, id)
    assert.equal(t.prompt, null)
  }
})
