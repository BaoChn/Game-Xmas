import { Wardrobe } from './iso/Wardrobe'
import { Coins, Shirt, Mail } from 'lucide-react'
import { art, previews } from './art'
import React, { useState, useRef } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Upload,
  Music,
  Snowflake,
  X,
  RotateCcw,
  Star,
  Sparkles,
  Fish,
  Backpack,
  Gift,
  Trophy,
} from 'lucide-react'
import { Share } from './Share'
import { supplies } from './play'
import { items, spriteBoxes, scenes, goals, defaults } from './data'

export function Icon({ i }) {
  const [x, y, w, h] = spriteBoxes[i]
  return (
    <i
      className={'item item-' + i}
      style={{
        backgroundSize: 125400 / w + '% ' + 125400 / h + '%',
        backgroundPosition: (x / (1254 - w)) * 100 + '% ' + (y / (1254 - h)) * 100 + '%',
      }}
    />
  )
}
export function Slider({ label, value, min = 0, max = 100, onChange }) {
  return (
    <input
      aria-label={label}
      type="range"
      min={min}
      max={max}
      value={value}
      style={{ '--pct': ((value - min) / (max - min)) * 100 + '%' }}
      onChange={(e) => onChange(+e.target.value)}
    />
  )
}

function Settings({ config, update }) {
  const [tab, setTab] = useState('picture')
  function row(label, id, min = 0, max = 100) {
    const level = ['music', 'effects', 'ambient'].includes(id) ? 100 : 1
    const value = Math.round(config[id] * level)
    return (
      <label className="row">
        <span>{label}</span>
        <Slider
          label={label}
          min={min}
          max={max}
          value={value}
          onChange={(v) => update({ [id]: v / level })}
        />
        <output>{value}%</output>
      </label>
    )
  }
  function toggle(label, id) {
    return (
      <label className="row">
        <span>{label}</span>
        <button
          role="switch"
          aria-checked={config[id]}
          aria-label={label}
          className="switch"
          onClick={() => update({ [id]: !config[id] })}
        >
          <i />
        </button>
      </label>
    )
  }
  return (
    <>
      <h2>游戏设置</h2>
      <nav className="tabs">
        <button aria-pressed={tab === 'picture'} onClick={() => setTab('picture')}>
          <Snowflake />
          画面
        </button>
        <button aria-pressed={tab === 'sound'} onClick={() => setTab('sound')}>
          <Music />
          声音
        </button>
      </nav>
      <div className="rows">
        {tab === 'picture' ? (
          <>
            <div className="row">
              画面质量
              <div className="segment">
                {['流畅', '均衡', '精细'].map((q, i) => (
                  <button key={q} aria-pressed={config.quality === i} onClick={() => update({ quality: i })}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
            {row('画面亮度', 'brightness', 60, 140)}
            {row('飘雪密度', 'snow')}
            {toggle('互动提示', 'hints')}
          </>
        ) : (
          <>
            {row('背景音乐', 'music')}
            {row('互动音效', 'effects')}
            {row('环境声音', 'ambient')}
            {toggle('全部静音', 'muted')}
          </>
        )}
      </div>
      <button className="subtle" onClick={() => update(defaults)}>
        <RotateCcw size={15} />
        恢复默认设置
      </button>
    </>
  )
}

const chapters = [
  {
    title: '小镇奇遇',
    img: 'snow',
    caption: '初雪降临，循着灯火来敲门吧。',
    tips: [
      ['在夜空作画', '点夜空放烟花，点路灯开关灯光。走到广场圣诞树前，轮流点亮星尘、雪花和彩灯。'],
      [
        '当一回圣诞老人',
        '按 F 送礼，滑动换道、上滑跳跃。按 T 驾驶列车，滑动转向，每接一人加一节车厢，接满 20 人得 20 星币。',
      ],
      ['给阿松找个伴', '点雪人或按 N 聊天。滚圆三个雪球，依次拖进光圈。给小雪选好装扮，带她回庭院吧。'],
    ],
  },
  {
    title: '壁炉旁的惊喜',
    img: 'room',
    caption: '松枝上，还缺一枚你喜欢的挂饰。',
    tips: [
      ['装扮圣诞树', '点圣诞树，挑一件挂饰，再点树枝挂上。点已有挂饰就能取下。'],
      ['收下礼物', '背包里的礼盒和圣诞袜可以批量换成鱼饼。点茶几上的水晶球，走近就能进入。'],
      ['陪伴小猫', '点沙发或扶手椅坐下。点猫咪或按 C 靠近，向左下拉鱼饼后松手，也能用方向键瞄准、空格投喂。'],
    ],
  },
  {
    title: '水晶里的冬天',
    img: 'globe',
    caption: '拨动金钥匙，听见小小的雪。',
    tips: [
      ['拧紧发条', '点或拖动金钥匙，树枝会散成旋转的光粒。多拧几次，光粒会向外绽放。'],
      ['转一转，看一看', '左右拖动水晶球看另一面。轻触桌上的蜡烛，能点燃或吹灭火苗。'],
      ['珍藏这一夜', '点相框，选一张喜欢的照片。上传的图片只保存在你的浏览器中。'],
    ],
  },
  {
    title: '沿街拜访',
    img: 'bakery',
    caption: '循着肉桂香，走进姜饼商店。',
    tips: [
      ['姜饼商店 · 4', '到柜台用星币买新衣。在金色区域让姜饼出炉，别忘了领糖果罐里的每日礼物。'],
      ['雪松邮局 · 5', '帮邮差把金星邀请信送到姜饼商店柜台，也可以制作自己的明信片，盖上纪念邮戳。'],
      ['星光大剧场 · 6', '挑个座位坐下，点舞台观看《星雪之夜》。每天首次看完可获 6 星币。'],
    ],
  },
  {
    title: '漫游手记',
    img: 'snow',
    caption: '收集八件纪念品，点亮你的圣诞夜。',
    tips: [
      ['走近细节', '滚轮、双指或下方滑杆缩放。2.5D 放大后拖动平移，3D 拖动转动镜头，Q / R 左右环视。'],
      ['自由漫步', '长按主角或居民，拎到空地上松手。WASD 移动，空格跳跃，E 互动。手机点底部控制栏开启摇杆。'],
      [
        '随时查看',
        '按 B 打开背包，选「角色」试穿新衣。找米娅、安娜和诺尔聊天可解锁服饰。数字键 1 至 6 切换场景。',
      ],
    ],
  },
]
function Guide({ page, turn, game }) {
  const ch = chapters[page]
  return (
    <div className="spread">
      <div className="page left-page">
        <div key={'art' + page} className="plate">
          <Snowflake className="crest" />
          <h2>{ch.title}</h2>
          <div className="print">
            <img src={previews[ch.img]} alt={scenes[ch.img]} />
          </div>
          <em>{ch.caption}</em>
        </div>
      </div>
      <div className="page right-page">
        <article key={page}>
          <div className="chapter">圣 诞 手 记　·　0{page + 1}</div>
          <h2>{ch.title}</h2>
          {ch.tips.map(([title, text], i) => (
            <section key={i}>
              <h3>
                <Star fill="currentColor" size={14} />
                {title}
              </h3>
              <p>{text}</p>
            </section>
          ))}
        </article>
        <div className="turn">
          <button aria-label="上一页" disabled={!page} onClick={() => turn(-1)}>
            <ChevronLeft />
          </button>
          <span>
            {page + 1}　/　{chapters.length}
          </span>
          <button aria-label="下一页" disabled={page === chapters.length - 1} onClick={() => turn(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    </div>
  )
}

function Bag({ bag, collected, close, useItem, flying, game, closet }) {
  const [tab, switchTab] = useState(closet ? 'wardrobe' : 'bag')
  const [quantities, setQuantities] = useState({ gift: 1, stocking: 1 })
  return (
    <>
      <h2>圣诞背包</h2>
      <nav className="tabs">
        <button aria-pressed={tab === 'bag'} onClick={() => switchTab('bag')}>
          <Backpack />
          物品
        </button>
        <button aria-pressed={tab === 'collection'} onClick={() => switchTab('collection')}>
          <Gift />
          收藏 {collected.length}/8
        </button>
        <button aria-pressed={tab === 'wardrobe'} onClick={() => switchTab('wardrobe')}>
          <Shirt />
          角色
        </button>
      </nav>
      {tab === 'wardrobe' ? (
        <Wardrobe game={game} />
      ) : tab === 'collection' ? (
        <Collection collected={collected} close={close} />
      ) : (
        <>
          <button
            className="coin-purse"
            onClick={() => game.ui({ popup: 'outfits' })}
            aria-label="前往服饰商店"
          >
            <Coins size={19} /> 星币 <b>{bag.coins}</b>
            <span>服饰商店</span>
            <ChevronRight size={16} />
          </button>
          <div className="stock-list">
            {Object.entries(supplies).map(([id, name]) => {
              const gift = id === 'gift'
              const fish = id === 'fish'
              const max = fish ? 0 : Math.floor(bag[id] / (gift ? 1 : 3))
              const count = max ? Math.min(quantities[id], max) : 1
              const select = (value) => setQuantities((prev) => ({ ...prev, [id]: value }))
              const consume = (amount) => {
                useItem(id, amount)
                if (!fish) select(1)
              }
              return (
                <div key={id} className={'stock-row' + (max > 1 ? ' batch' : '')}>
                  {fish ? (
                    <Fish />
                  ) : gift ? (
                    <button
                      className="parcel-icon"
                      disabled={!bag.gift}
                      aria-label="打开圣诞礼盒"
                      title="拆开一个礼盒"
                      onClick={() => consume(1)}
                    >
                      <Icon i={0} />
                    </button>
                  ) : (
                    <Icon i={6} />
                  )}
                  <div className="stock-description">
                    <strong>
                      {name} × {bag[id]}
                    </strong>
                    <small aria-live="polite">
                      {fish
                        ? flying
                          ? '结束本局后可喂猫'
                          : '喂小猫，摸摸它也能获得'
                        : gift
                          ? `${count} 盒得 ${count * 2} 块小鱼饼`
                          : `${count * 3} 只换 ${count * 5} 块小鱼饼`}
                    </small>
                  </div>
                  {max > 1 && (
                    <div className="stock-quantity" role="group" aria-label={name + '数量'}>
                      <button
                        aria-label={'减少' + name + '数量'}
                        disabled={count === 1}
                        onClick={() => select(count - 1)}
                      >
                        −
                      </button>
                      <span>
                        {count}
                        {gift ? '盒' : '组'}
                      </span>
                      <button
                        aria-label={'增加' + name + '数量'}
                        disabled={count === max}
                        onClick={() => select(count + 1)}
                      >
                        ＋
                      </button>
                      <button
                        aria-label={'选择全部' + name}
                        disabled={count === max}
                        onClick={() => select(max)}
                      >
                        全部
                      </button>
                    </div>
                  )}
                  <button className="primary" disabled={fish ? flying : !max} onClick={() => consume(count)}>
                    {{ gift: '拆开', stocking: '兑换', fish: '去喂猫' }[id]}
                  </button>
                </div>
              )
            })}
          </div>
          <small className="best">
            <Trophy size={17} />
            飞行最高分 {bag.best}　·　已投喂 {bag.fed} 次
          </small>
          {game.tour.letter === 'out' && game.exploring && game.scene === 'snow' ? (
            <button
              className="letter-task"
              onClick={() => {
                close()
                game.tour.travel('bakery')
              }}
            >
              <Mail size={18} />
              金星邀请信 · 送往姜饼商店
              <ChevronRight size={16} />
            </button>
          ) : (
            <p className="privacy">收集纪念品、接送乘客、投喂小猫都能赚星币。</p>
          )}
        </>
      )}
    </>
  )
}

function Collection({ collected, close }) {
  const [selected, select] = useState(() => goals.findIndex((_, i) => i > 0 && !collected.includes(i)))
  const full = collected.length === 8
  return (
    <>
      <p className="intro">{full ? '这场圣诞奇遇，因为你而完整。' : '探索三个场景，集齐八件圣诞纪念品。'}</p>
      <div className="treasures">
        {items.slice(1).map((name, j) => (
          <button
            key={name}
            className={collected.includes(j + 1) ? 'found' : ''}
            aria-pressed={selected === j + 1}
            onClick={() => select(j + 1)}
          >
            <Icon i={j + 1} />
            <small>{name}</small>
            {collected.includes(j + 1) && <Check size={15} />}
          </button>
        ))}
      </div>
      <div className="clue">
        <Sparkles size={18} />
        {selected > 0 ? goals[selected] : '圣诞快乐，愿每个心愿都能实现！'}
      </div>
      <button className="primary" onClick={close}>
        {full ? '继续漫游' : '继续探索'}　{collected.length} / 8
      </button>
    </>
  )
}

const presets = [
  ['夕阳雪松', ''],
  ['雪夜小屋', 'snow'],
  ['暖炉客厅', 'room'],
]
function Photos({ photo, choose }) {
  const [error, showError] = useState('')
  const file = useRef()
  async function upload(e) {
    const f = e.target.files?.[0]
    if (!f) return
    e.target.value = ''
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return showError('请选择 JPG、PNG、WebP 或 GIF 图片')
    if (f.size > 20 * 1024 * 1024) return showError('请选择不超过 20 MB 的照片')
    try {
      const bitmap = await createImageBitmap(f)
      const canvas = document.createElement('canvas')
      canvas.width = 600
      canvas.height = 780
      const s = Math.max(600 / bitmap.width, 780 / bitmap.height),
        w = bitmap.width * s,
        h = bitmap.height * s
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#381c0d'
      ctx.fillRect(0, 0, 600, 780)
      ctx.drawImage(bitmap, (600 - w) / 2, (780 - h) / 2, w, h)
      bitmap.close()
      if (file.current) choose(canvas.toDataURL('image/jpeg', 0.9))
    } catch {
      showError('未能读取这张照片，请换一张试试')
    }
  }
  return (
    <>
      <h2>相框里的回忆</h2>
      <p className="intro">挑选一幅风景，或放入自己的照片。</p>
      <div className="photos">
        {presets.map(([name, url]) => (
          <button key={name} aria-pressed={photo === url} onClick={() => choose(url)}>
            {url ? <img src={art[url]} alt="" /> : <i />}
            <span>{name}</span>
          </button>
        ))}
      </div>
      <input
        hidden
        type="file"
        ref={file}
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={upload}
      />
      <button className="primary" onClick={() => file.current.click()}>
        <Upload size={18} />
        上传本地图片
      </button>
      <small className="privacy">{error || '仅保存在本机浏览器中，照片会居中裁切。'}</small>
    </>
  )
}

export function Popup({ type, close, ...props }) {
  const ref = useRef()
  React.useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={
        {
          settings: '游戏设置',
          guide: '圣诞手记',
          bag: '圣诞背包',
          photo: '相框里的回忆',
          share: '截图分享',
        }[type]
      }
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className={'panel ' + type}>
        {type === 'share' && (
          <>
            <h2>截图分享</h2>
            <Share game={props.game} />
          </>
        )}
        {type === 'settings' && <Settings {...props} />}
        {type === 'guide' && <Guide {...props} />}
        {type === 'bag' && <Bag close={close} {...props} />}
        {type === 'photo' && <Photos {...props} />}
        <button className="close" aria-label="关闭" onClick={close}>
          <X size={20} />
        </button>
      </div>
    </dialog>
  )
}
