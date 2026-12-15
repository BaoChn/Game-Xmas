import React, { useEffect, useRef, useState } from 'react'
import { OutfitMirror } from './Wardrobe'
import { wardrobe } from './people'
import { day, buy, owns, prices } from '../market'
import { Coins, Shirt, Check, ChevronLeft, ChevronRight, Fish, Mail, Stamp, X } from 'lucide-react'
import { Icon } from '../panels'
import { read, save } from '../data'
import { art, previews } from '../art'
import { supplies } from '../play'
import './shop.css'

// These rates also account for opening a gift (2 fish) and trading socks
// (3 for 5 fish) in the backpack. A round trip can never grow the balance.
const offers = [
  ['gift', 1, 'coins', 2],
  ['fish', 5, 'stocking', 3],
  ['stocking', 1, 'fish', 2],
]

function Counter({ game }) {
  const [message, say] = useState('三只圣诞袜可以换五块鱼饼。')
  function trade(item, n, cost, price) {
    if (!game.changeBag({ [cost]: -price, [item]: n }))
      return say('背包里的' + (cost === 'coins' ? '星币' : supplies[cost]) + '不够了。')
    game.audio.play('gift')
    say('已装进背包 · ' + supplies[item] + ' × ' + n)
  }
  return (
    <>
      <button className="coin-purse" onClick={() => game.ui({ popup: 'outfits' })}>
        <Shirt size={18} />
        服饰商店
        <span>
          <Coins size={17} /> {game.bag.coins} 星币
        </span>
        <ChevronRight size={16} />
      </button>
      <div className="shop-stock">
        {offers.map(([id]) => (
          <span key={id}>
            {supplies[id]} <b>{game.bag[id]}</b>
          </span>
        ))}
      </div>
      <div className="shop-shelf">
        {offers.map(([item, n, cost, price]) => (
          <div key={item}>
            {item === 'fish' ? <Fish size={40} /> : <Icon i={item === 'gift' ? 0 : 6} />}
            <div>
              <strong>
                {supplies[item]} × {n}
              </strong>
              <small>
                需要 {price} {cost === 'fish' ? '块' : cost === 'coins' ? '枚' : '只'}
                {cost === 'coins' ? '星币' : supplies[cost]}
              </small>
            </div>
            <button
              className="primary"
              aria-label={'兑换' + supplies[item]}
              disabled={game.bag[cost] < price}
              onClick={() => trade(item, n, cost, price)}
            >
              兑换
            </button>
          </div>
        ))}
      </div>
      <small role="status">{message}</small>
    </>
  )
}

const bakeTime = 2600
const zones = {
  early: '还软软的，下次再烤一会儿。',
  good: '金黄酥脆！圣诞礼盒 × 1 · 星币 +2',
  late: '边缘烤焦了，下次早点出炉吧。',
}

function Oven({ game }) {
  const [phase, setPhase] = useState('ready')
  const start = useRef(null)
  const dial = useRef(null)
  const baking = phase === 'baking'
  // The click and the last animation frame can coincide. Settle the
  // batch exactly once, using elapsed time even on slow devices.
  function tick(stop) {
    if (start.current === null) return
    const heat = Math.min(100, ((performance.now() - start.current) * 100) / bakeTime)
    dial.current.style.setProperty('--heat', heat + '%')
    if (!stop && heat < 100) return
    start.current = null
    const outcome = heat < 60 ? 'early' : heat > 82 ? 'late' : 'good'
    setPhase(outcome)
    if (outcome === 'good') game.changeBag({ gift: 1, coins: 2 })
    game.audio.play(outcome === 'good' ? 'success' : 'tap')
  }
  useEffect(() => {
    if (!baking) return
    let frame
    function step() {
      tick(false)
      if (start.current !== null) frame = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(frame)
  }, [baking])
  function press() {
    if (baking) return tick(true)
    start.current = performance.now()
    setPhase('baking')
    game.audio.play('open')
  }
  return (
    <>
      <div className={'shop-oven ' + phase} aria-hidden="true">
        <Icon i={3} />
      </div>
      <div className="oven-gauge" ref={dial}>
        <i />
      </div>
      <p role="status">{zones[phase] || '在金色区出炉可获礼盒和 2 枚星币。'}</p>
      <button className="primary" onClick={press}>
        {baking ? '出炉' : phase === 'ready' ? '开始烘烤' : '再烤一盘'}
      </button>
    </>
  )
}

function Sweets({ game }) {
  const [claimed, setClaimed] = useState(() => read('sweets', '') === day())
  const [message, say] = useState('')
  function collect() {
    const today = day()
    if (read('sweets', '') === today) return setClaimed(true)
    if (!save('sweets', today)) return say('请先允许浏览器保存领取记录。')
    game.changeBag({ gift: 1, coins: 2 })
    game.audio.play('gift')
    setClaimed(true)
    say('已领取糖果礼盒 × 1 · 星币 +2')
  }
  return (
    <>
      <div className="sweet-display" aria-hidden="true">
        <Icon i={5} />
        <Icon i={0} />
      </div>
      <p role="status">
        {message || (claimed ? '明天也来领一盒吧。' : '薄荷拐杖糖装好啦。每天送一盒和 2 枚星币！')}
      </p>
      <button className="primary" disabled={claimed} onClick={collect}>
        {claimed ? (
          <>
            <Check size={17} />
            今日已领取
          </>
        ) : (
          '领取糖果'
        )}
      </button>
    </>
  )
}

const scenes = ['雪夜小屋', '暖炉客厅', '水晶之梦']
const notes = [
  '愿你每个冬天，都有灯火可归。',
  '把初雪装进信封，祝你圣诞快乐！',
  '来年再见时，一起数夜空的星星。',
]
const welcome = { scene: 0, note: '欢迎来到雪松邮局，愿这封信带给你冬日的暖意。', date: '雪松邮局' }
const archive = () => {
  const list = read('postcards', [])
  const valid = Array.isArray(list)
    ? list
        .filter(
          (c) =>
            Number.isInteger(c?.scene) &&
            scenes[c.scene] &&
            typeof c.note === 'string' &&
            typeof c.date === 'string' &&
            (c.stamp == null || typeof c.stamp === 'string'),
        )
        .slice(0, 12)
    : []
  return valid.length ? valid : [welcome]
}

function Postcard({ card }) {
  return (
    <div className="postcard">
      <img
        src={[art.snow, art.room, previews.globe][card.scene]}
        alt={scenes[card.scene]}
        draggable="false"
      />
      <div>
        <p>{card.note}</p>
        <small>{card.date}</small>
      </div>
      {card.stamp && (
        <div className="postmark">
          <b>雪松邮局</b>
          <Icon i={7} />
          <span>{card.stamp}</span>
        </div>
      )}
    </div>
  )
}

function Mailbox({ game }) {
  const [scene, setScene] = useState(0)
  const [note, setNote] = useState(notes[0])
  const [status, setStatus] = useState('')
  const sent = status === 'sent'
  const card = { scene, note: note.trim(), date: day() }
  function send() {
    if (sent || !card.note) return
    if (!save('postcards', [card, ...archive()].slice(0, 12)))
      return setStatus('请允许本地存储或腾出空间后重试。')
    setStatus('sent')
    game.audio.play('bell')
  }
  return (
    <>
      <Postcard card={card} />
      {sent ? (
        <>
          <p role="status">已投递到本地信箱，去邮戳台盖个章吧。</p>
          <button className="primary" onClick={() => setStatus('')}>
            再写一张
          </button>
        </>
      ) : (
        <>
          <div className="segment card-picks" role="group" aria-label="选择插图">
            {scenes.map((name, i) => (
              <button key={name} aria-pressed={scene === i} onClick={() => setScene(i)}>
                {name}
              </button>
            ))}
          </div>
          <div className="card-write">
            <input
              type="text"
              aria-label="祝福语"
              placeholder="写下祝福，最多 32 字"
              maxLength={32}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button onClick={() => setNote(notes[(notes.indexOf(note) + 1) % notes.length])}>换一句</button>
          </div>
          <button className="primary" disabled={!card.note} onClick={send}>
            <Mail size={17} />
            寄给自己
          </button>
          <small role="status">{status || '仅在本机保存最近 12 张明信片，不会对外发送。'}</small>
        </>
      )}
    </>
  )
}

function Stamps({ game }) {
  const [cards, setCards] = useState(archive)
  const [index, setIndex] = useState(0)
  const [error, say] = useState('')
  const card = cards[index]
  function stamp() {
    const next = cards.map((entry, i) => (i === index ? { ...entry, stamp: day() } : entry))
    if (!save('postcards', next)) return say('无法保存邮戳，请检查浏览器存储空间。')
    setCards(next)
    say('')
    game.audio.play('pack')
  }
  return (
    <>
      <Postcard card={card} />
      <div className="card-pager">
        <button aria-label="上一张" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <ChevronLeft />
        </button>
        收件箱　{index + 1} / {cards.length}
        <button aria-label="下一张" disabled={index + 1 === cards.length} onClick={() => setIndex(index + 1)}>
          <ChevronRight />
        </button>
      </div>
      <button className="primary" disabled={!!card.stamp} onClick={stamp}>
        <Stamp size={18} />
        {card.stamp ? '已盖邮戳' : '盖纪念邮戳'}
      </button>
      {error && <small role="alert">{error}</small>}
    </>
  )
}

function Outfits({ game }) {
  const [id, setId] = useState(() => game.previewOutfit || 6)
  const [result, say] = useState('')
  const price = prices[id],
    owned = owns(game.bag, id)
  const name = wardrobe.outfit[id]
  const worn = game.tour.look.outfit === id
  const enough = game.bag.coins >= price
  function select(value) {
    game.previewOutfit = value
    setId(value)
    say('')
  }
  function wear() {
    if (!owned && !buy(game, id)) return
    const saved = game.tour.dress({ ...game.tour.look, outfit: id })
    game.audio.play('success')
    say(saved ? (owned ? '已换上' : '已购入并换上') + name : '本次已穿戴，浏览器未能保存')
  }
  return (
    <>
      <div className="tailor">
        <OutfitMirror game={game} look={{ ...game.tour.look, outfit: id }} />
        <div className="tailor-options">
          <b>
            <Coins size={18} />
            {game.bag.coins} 星币
          </b>
          {Object.keys(prices)
            .map(Number)
            .map((value) => (
              <button key={value} aria-pressed={value === id} onClick={() => select(value)}>
                <strong>{wardrobe.outfit[value]}</strong>
                <small>{owns(game.bag, value) ? '已拥有' : prices[value] + ' 星币'}</small>
              </button>
            ))}
        </div>
      </div>
      <small role="status">{result || '接满一车乘客得 20 星币，成功投喂得 1 星币。'}</small>
      <div className="tailor-actions">
        <button onClick={() => game.ui({ popup: 'counter' })}>物品兑换</button>
        <button className="primary" disabled={worn || (!owned && !enough)} onClick={wear}>
          {worn
            ? '已穿戴'
            : owned
              ? '换上这套'
              : enough
                ? '购买并穿戴 · ' + price
                : '还差 ' + (price - game.bag.coins) + ' 星币'}
        </button>
      </div>
    </>
  )
}

const shops = {
  outfits: ['服饰商店', Outfits],
  counter: ['圣诞商店', Counter],
  oven: ['烤姜饼', Oven],
  sweets: ['糖果屋', Sweets],
  mailbox: ['寄明信片', Mailbox],
  stamps: ['纪念邮戳', Stamps],
}
export function ShopPanel({ type, game, close }) {
  const ref = useRef(null)
  const [title, Content] = shops[type]
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="shop-dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.repeat && ['Space', 'Enter'].includes(e.code)) e.preventDefault()
      }}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="panel shop-sheet">
        <h2>{title}</h2>
        <Content game={game} />
        <button className="close" aria-label="关闭" onClick={close}>
          <X size={20} />
        </button>
      </div>
    </dialog>
  )
}
