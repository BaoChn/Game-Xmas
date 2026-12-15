import { save } from '../data.js'

// Dialogue actions run only once the character has arrived. The letter is
// stored independently so a delivery can be finished after closing the game.
const neighbors = {
  host: ['跟着风琴的节奏，和我一起跳一支冬日圆舞曲吧。', '去舞池', 'dance'],
  guest: ['舞会的礼服都在衣柜里，换一件试试吧。', '去换装', 'costume'],
  player: ['听见钟声了吗？我把它写进了这首曲子。', '去风琴边', 'organ'],
  elf: ['你也看见雪人阿松了吗？他想要一个戴围巾的小伙伴。', '去找阿松', 'man'],
  courier: ['邮局里有封印着金星的信，要送到街对面的面包房。愿意帮我跑一趟吗？', '前往邮局', 'post'],
  baker: ['刚出炉的姜饼闻起来有橙皮和肉桂的香味。跟我来，到店门口看看吧。', '前往面包房', 'bakery'],
  skier: ['从空中能看见整个小镇！对准金环飞过去，记得跳过蓝色冰晶。', '去坐雪橇', 'sleigh'],
  violet: ['我把钟塔的发条拧好啦。去试一试，钟声响起的时候要抬头看哦。', '走到钟楼', 'clock'],
  guard: ['我的列车装满了礼物。去站台等一等，小火车很快就回来。', '走到站台', 'train'],
  junior: ['想穿得和我一样吗？背包里有一套绿色精灵装，还有好多种发型。', '打开衣柜', 'wardrobe'],
}
export function visit(tour, spot) {
  const { name } = spot
  const game = tour.game
  const id = spot.id === 'clerk' ? (game.scene === 'post' ? 'desk' : 'counter') : spot.id
  let story = neighbors[id]
  const parcel = tour.letter
  switch (id) {
    case 'clock':
      story = ['午夜的钟声会唤醒藏在星空里的烟花。', '敲响钟声', 'chime']
      break
    case 'arch':
      story = ['窗里透出彩色的光，乐手正在试音。', '进入礼堂', 'enter']
      break
    case 'post':
      story = ['柜台可以接取送信任务，也能为自己寄一张圣诞明信片。', '进入邮局', 'enter']
      break
    case 'bakery':
      story = ['新一盘姜饼刚刚出炉，安娜在商店柜台等你。', '进入面包房', 'enter']
      break
    case 'desk':
      story =
        parcel === 'out'
          ? ['请把金星邀请信交给面包房柜台的安娜。', '去面包房', 'toBakery']
          : parcel === 'done'
            ? ['邀请信已送达。可以到墙边的邮筒寄一张明信片给自己。', '去寄明信片', 'mailbox']
            : ['安娜还在忙着烤姜饼。能帮我把舞会的邀请信送到面包房柜台吗？', '接下信件', 'letter']
      break
    case 'counter':
      if (parcel !== 'out') return game.ui({ popup: 'counter' })
      story = ['是舞会的邀请信！谢谢你把它带来。这份礼物请收下，祝你圣诞快乐！', '交付信件', 'deliver']
      break
    case 'sweets':
    case 'oven':
    case 'mailbox':
    case 'stamps':
      return game.ui({ popup: id })
    case 'costume':
      return game.ui({ popup: 'wardrobe' })
    case 'dance':
      story = tour.dancing
        ? ['再转一圈，还是歇一会儿？', '结束舞会', 'toggleDance']
        : ['音乐响起，来和大家跳一支圣诞圆舞曲吧。', '一起跳舞', 'toggleDance']
      break
    case 'organ':
      story = ['按下金色琴键，为礼堂奏响一曲冬日钟声。', '开始演奏', 'playOrgan']
      break
    case 'stall':
      story = ['市集的铃声又响了。这里可以用圣诞袜换鱼饼，也能拆开路上捡到的礼物。', '查看背包', 'bag']
      break
    case 'train':
      story = ['小火车载着礼物绕镇一周，下一站是中央广场。', '前往圣诞树', 'pine']
      break
    case 'glass':
      story = ['玻璃里藏着一座会下雪的小森林。', '靠近水晶球', 'openGlobe']
      break
    case 'door':
      story = ['炉火正旺，小猫也在等你。', '进屋', 'inside']
      break
    case 'window':
      story = ['穿好外套，外面又下雪了。', '回到小镇', 'outside']
      break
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
    case 'enter':
      return game.ui({ travel: prompt.id })
    case 'toggleDance':
      tour.dancing = !tour.dancing
      tour.melody = tour.dancing ? 8 : 0
      tour.lastBeat = -1
      game.audio.play(tour.dancing ? 'success' : 'bell')
      return game.ui({
        message: tour.dancing ? '舞会开始！再点舞池可以结束舞会。' : '舞会结束，谢谢你的舞步！',
      })
    case 'playOrgan':
      tour.melody = 8
      tour.lastBeat = -1
      return game.ui({ message: '正在演奏 · 冬日钟声' })
    case 'inside':
      return game.action('door')
    case 'outside':
      return game.action('window')
    case 'openGlobe':
      return game.action('glass')
    case 'fly':
      return game.action('sleigh')
    case 'wardrobe':
    case 'bag':
      return game.ui({ popup: action })
    case 'chime': {
      game.audio.play('bell')
      const { left, top, visibleWidth: w, visibleHeight: h } = game
      for (const side of [0.19, 0.81]) game.fx.burst(left + w * side, top + h * 0.26, true)
      game.magic = 5
      game.ui({ reward: 1 })
      return
    }
    case 'letter':
      tour.letter = 'out'
      save('letter', tour.letter)
      game.audio.play('gift')
      game.ui({ message: '已接取邀请信 · 前往姜饼面包房' })
      return toBakery(tour)
    case 'toBakery':
      return toBakery(tour)
    case 'deliver':
      if (tour.letter !== 'out') return
      tour.letter = 'done'
      save('letter', tour.letter)
      game.changeBag({ gift: 1 })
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
