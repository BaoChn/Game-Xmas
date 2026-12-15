// Coin rewards and paid outfits share one saved bag. A purchase is one
// transaction so re-selecting a style or double-clicking cannot charge twice.
export const prices = { 6: 10, 7: 16, 8: 22 }
export const mentors = {
  1: { id: 'elf', name: '精灵米娅', outfit: '森林精灵' },
  3: { id: 'baker', name: '面包师安娜', outfit: '面包师' },
  5: { id: 'skier', name: '滑雪少年诺尔', outfit: '滑雪夹克' },
}
export const owns = (bag, id) => (id < 6 && !mentors[id]) || Boolean(bag.owned & (1 << id))
export function meet(game, id) {
  const outfit = Number(Object.keys(mentors).find((k) => mentors[k].id === id))
  if (!outfit || owns(game.bag, outfit)) return
  if (game.changeBag({ owned: 1 << outfit })) {
    game.audio.play('success')
    game.ui({ message: '解锁服饰 · ' + mentors[outfit].outfit })
  }
}

export function exchange(game, id, count) {
  if (!Number.isSafeInteger(count) || count < 1 || (id !== 'gift' && id !== 'stocking')) return false
  const cost = count * (id === 'gift' ? 1 : 3)
  if (cost > game.bag[id]) return false
  return game.changeBag({ [id]: -cost, fish: count * (id === 'gift' ? 2 : 5) })
}

export function buy(game, id) {
  const price = prices[id]
  if (!price || owns(game.bag, id) || game.bag.coins < price) return false
  return game.changeBag({ coins: -price, owned: 1 << id })
}

export function day() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('.')
}
