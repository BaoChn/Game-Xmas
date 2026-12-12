export const W = 1672,
  H = 941
export const scenes = { snow: '雪夜小屋', room: '暖炉客厅', globe: '水晶之梦' }
export const items = [
  '礼物',
  '圣诞彩球',
  '许愿星',
  '姜饼人',
  '金铃铛',
  '拐杖糖',
  '圣诞袜',
  '冰晶雪花',
  '丝绒蝴蝶结',
]
export const goals = [
  '',
  '点亮夜空中的烟花',
  '完成三次礼物派送',
  '向雪人打招呼',
  '给树挂上新装饰',
  '拾取壁炉的礼物',
  '为相框选一张照片',
  '拧动水晶球发条',
  '点燃桌上的蜡烛',
]
export const defaults = {
  music: 0.48,
  effects: 0.7,
  ambient: 0.52,
  muted: false,
  quality: 1,
  brightness: 100,
  snow: 65,
  hints: true,
}
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export const hotspots = {
  snow: [
    ['door', 991, 551, '进入小屋'],
    ['man', 195, 627, '问候雪人'],
    ['pine', 416, 365, '点亮树灯'],
    ['sky', 524, 122, '点放烟花'],
  ],
  room: [
    ['glass', 1118, 587, '查看水晶球'],
    ['tree', 302, 353, '装扮圣诞树'],
    ['fire', 806, 468, '壁炉礼物'],
    ['cat', 1387, 423, '陪猫咪玩'],
    ['frame', 870, 665, '更换照片'],
    ['window', 1490, 268, '回到室外'],
  ],
  globe: [
    ['wind', 1147, 683, '拧动发条'],
    ['spin', 836, 394, '转动水晶球'],
    ['photo', 248, 454, '更换照片'],
    ['flame', 1348, 406, '点燃蜡烛'],
  ],
}
export const onTree = (x, y) => y > 111 && y < 545 && Math.abs(x - 305) < (y - 82) * 0.43 + 13
export const read = (name, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('xmas.' + name)) ?? fallback
  } catch {
    return fallback
  }
}
export const save = (name, value) => {
  try {
    localStorage.setItem('xmas.' + name, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export const spriteBoxes = [
  [18, 0, 400, 404],
  [438, 0, 370, 402],
  [824, 0, 424, 399],
  [34, 410, 362, 405],
  [413, 404, 420, 403],
  [846, 402, 400, 415],
  [3, 819, 381, 433],
  [398, 813, 405, 440],
  [803, 820, 450, 428],
]
