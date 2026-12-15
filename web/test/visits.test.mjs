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
      bag: { gift: 0, coins: 0 },
      action(id) {
        this.last = id
      },
      changeBag(delta) {
        this.bag.gift += delta.gift
        this.bag.coins += delta.coins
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
  assert.equal(t.letter, undefined)
  assert.equal(t.game.scene, 'post')
  visit(t, { id: 'desk' })
  choose(t)
  assert.equal(t.game.scene, 'snow')
  assert.equal(t.letter, 'out')
  assert.equal(t.events.at(-1), 'bakery')
  visit(t, { id: 'bakery' })
  assert.equal(t.game.scene, 'bakery')
  visit(t, { id: 'counter' })
  choose(t)
  assert.equal(t.letter, 'done')
  assert.deepEqual(t.game.bag, { gift: 1, coins: 8 })
  visit(t, { id: 'counter' })
  choose(t)
  assert.deepEqual(t.game.bag, { gift: 1, coins: 8 })
  visit(t, { id: 'desk' })
  assert.notEqual(t.prompt.story[2], 'letter')
})

test('Arriving at doors, train, tree or globe skips redundant prompts', () => {
  const t = tour()
  t.anchor = () => [10, 20]
  for (const id of ['door', 'window', 'train', 'glass', 'pine']) {
    visit(t, { id })
    assert.equal(t.game.last, id)
    assert(!t.prompt)
  }
  visit(t, { id: 'sleigh' })
  assert.equal(t.prompt.id, 'sleigh')
  choose(t)
  assert.equal(t.game.last, 'sleigh')
})
