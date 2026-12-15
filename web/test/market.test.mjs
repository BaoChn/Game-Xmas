import assert from 'node:assert/strict'
import test from 'node:test'
import { buy, owns, prices, meet, mentors, exchange } from '../src/market.js'
import { initialBag } from '../src/play.js'

test('Free outfits and purchases survive changing clothes without repeated charges', () => {
  const game = {
    bag: { ...initialBag, coins: 48 },
    changeBag(change) {
      for (const k in change) this.bag[k] += change[k]
      return true
    },
  }
  for (let id = 0; id < 6; id++) {
    assert.equal(owns(game.bag, id), !mentors[id])
    assert(!buy(game, id))
  }
  for (const id of [8, 6, 7]) {
    const before = game.bag.coins
    assert(!owns(game.bag, id))
    assert(buy(game, id))
    assert(owns(game.bag, id))
    assert(!buy(game, id))
    assert.equal(game.bag.coins, before - prices[id])
  }
  assert.equal(game.bag.coins, 0)
  assert.deepEqual(
    [6, 7, 8].map((id) => owns(game.bag, id)),
    [true, true, true],
  )
})

test('Unaffordable and unknown outfits do not debit the wallet', () => {
  const game = { bag: { ...initialBag, coins: 9 }, changeBag: () => assert.fail('unexpected debit') }
  assert(!buy(game, 6))
  assert(!buy(game, 42))
})

test('Talking to the right resident unlocks the matching costume once', () => {
  const game = {
    bag: { ...initialBag },
    audio: { play() {} },
    ui() {},
    changeBag(d) {
      this.bag.owned += d.owned
      return true
    },
  }
  meet(game, 'violet')
  assert.equal(game.bag.owned, 0)
  for (const [id, mentor] of Object.entries(mentors)) {
    meet(game, mentor.id)
    const owned = game.bag.owned
    assert(owns(game.bag, id))
    meet(game, mentor.id)
    assert.equal(game.bag.owned, owned)
  }
})

test('Batch exchanges reject invalid amounts and leave a partial stocking group', () => {
  const game = {
    bag: { gift: 9, stocking: 11, fish: 0 },
    changeBag(d) {
      for (const k in d) this.bag[k] += d[k]
      return true
    },
  }
  for (const n of [-1, 0, 3.6, 10, Infinity]) assert(!exchange(game, 'gift', n))
  assert(!exchange(game, 'stocking', 4))
  assert(exchange(game, 'stocking', 3))
  assert(exchange(game, 'gift', 9))
  assert.deepEqual(game.bag, { gift: 0, stocking: 2, fish: 33 })
})
