import { meet } from '../market.js'
import { save } from '../data.js'

// Dialogue actions run only once the character has arrived. The letter is
// stored independently so a delivery can be finished after closing the game.
const neighbors = {
  host: ['今晚演出《星雪之夜》。看完首次演出，还能领 6 枚星币！', '去看演出', 'dance'],
  guest: ['剧场的礼服都在衣柜里，换一件试试吧。', '去换装', 'costume'],
  player: ['听见钟声了吗？我把它写进了这首曲子。', '去风琴边', 'organ'],
  elf: ['你也看见雪人阿松了吗？他想要一个戴围巾的小伙伴。', '去找阿松', 'man'],
  courier: ['邮局里有封印着金星的信，要送到街对面的姜饼商店。愿意帮我跑一趟吗？', '前往邮局', 'post'],
  baker: ['刚出炉的姜饼闻起来有橙皮和肉桂的香味。跟我来，到店门口看看吧。', '前往姜饼商店', 'bakery'],
  skier: ['从空中能看见整个小镇！对准金环飞过去，记得跳过蓝色冰晶。', '去坐雪橇', 'sleigh'],
  violet: ['我把钟塔的发条拧好啦。去试一试，钟声响起的时候要抬头看哦。', '走到钟楼', 'clock'],
  guard: ['今天有 20 位乘客要回家，每接一位就加一节车厢。你愿意当车长吗？', '走到站台', 'train'],
  junior: ['想穿得和我一样吗？去找米娅聊聊天，就能解锁绿色精灵装。', '打开衣柜', 'wardrobe'],
}
export function visit(tour, spot) {
  const { name } = spot
  const game = tour.game
  if (spot.person) meet(game, spot.id === 'clerk' && game.scene === 'bakery' ? 'baker' : spot.id)
  if (spot.seat) return tour.sit(spot)
  const id = spot.id === 'clerk' ? (game.scene === 'post' ? 'desk' : 'counter') : spot.id
  let story = neighbors[id]
  const parcel = tour.letter
  switch (id) {
    case 'clock':
      story = ['午夜的钟声会唤醒藏在星空里的烟花。', '敲响钟声', 'chime']
      break
    case 'arch':
    case 'post':
    case 'bakery':
      return game.ui({ travel: id })
    case 'desk':
      story =
        parcel === 'out'
          ? ['请把金星邀请信交给姜饼商店柜台的安娜。', '去姜饼商店', 'toBakery']
          : parcel === 'done'
            ? ['邀请信已送达。可以到墙边的邮筒寄一张明信片给自己。', '去寄明信片', 'mailbox']
            : ['安娜还在忙着烤姜饼。能帮我把大剧场的邀请信送到姜饼商店柜台吗？', '接下信件', 'letter']
      break
    case 'counter':
      if (parcel !== 'out') return game.ui({ popup: 'counter' })
      story = ['是大剧场的邀请信！谢谢你把它带来。请收下礼盒和 8 枚星币！', '交付信件', 'deliver']
      break
    case 'sweets':
    case 'oven':
    case 'mailbox':
    case 'stamps':
      return game.ui({ popup: id })
    case 'costume':
      return game.ui({ popup: 'wardrobe' })
    case 'dance':
      return tour.startShow()
    case 'organ':
      tour.melody = 8
      tour.lastBeat = -1
      return game.ui({ message: '正在演奏 · 冬日钟声' })
    case 'stall':
      return game.ui({ popup: 'outfits' })
    case 'train':
    case 'glass':
    case 'door':
    case 'window':
      return game.action(id)
    case 'sleigh':
      story = ['收集礼盒与圣诞袜，穿过三道金环送出礼物。', '登上雪橇', 'fly']
      break
    case 'hero':
      story = ['衣柜里的每套服装都可以自由搭配发型。', '打开衣柜', 'wardrobe']
      break
    case 'boxes':
      return game.action('parcel')
    case 'frame':
      return game.action('photo')
    default:
      if (!story) return game.action(id, ...tour.anchor(spot))
  }
  game.audio.play('open')
  tour.prompt = { id, title: name, story }
  game.sync()
}

export function choose(tour) {
  const { game, prompt } = tour
  const action = prompt?.story[2]
  tour.close()
  if (!action) return
  switch (action) {
    case 'fly':
      return game.action('sleigh')
    case 'wardrobe':
    case 'bag':
      return game.ui({ popup: action })
    case 'chime': {
      game.audio.play('bell')
      const { left, top, visibleWidth: w, visibleHeight: h } = game
      for (const side of [0.19, 0.81]) game.fx.burst(left + w * side, top + h * 0.26, true)
      game.treeFx = 'lights'
      game.magic = 5
      game.ui({ reward: 1 })
      return
    }
    case 'letter':
      tour.letter = 'out'
      save('letter', tour.letter)
      game.audio.play('gift')
      game.ui({ message: '已接取邀请信 · 前往姜饼商店' })
      return toBakery(tour)
    case 'toBakery':
      return toBakery(tour)
    case 'deliver':
      if (tour.letter !== 'out') return
      tour.letter = 'done'
      save('letter', tour.letter)
      game.changeBag({ gift: 1, coins: 8 })
      game.audio.play('success')
      return game.ui({ unbox: 'gift' })
    default:
      tour.travel(action)
  }
}

function toBakery(tour) {
  tour.game.ui({ travel: 'snow' })
  tour.travel('bakery')
}
