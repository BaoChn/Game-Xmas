import React from 'react'
import {
  Heart,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Circle,
  Trophy,
  Fish,
  PawPrint,
} from 'lucide-react'
import { breeds } from './houseCat'
import { supplies } from './play'
import { Icon } from './panels'

function Hearts({ n, total }) {
  return (
    <span className="hearts" aria-label={(total === 3 ? '体力' : '亲密度') + n + '/' + total}>
      {Array.from({ length: total }, (_, i) => (
        <Heart key={i} fill={i < n ? '#f2574a' : 'transparent'} stroke={i < n ? '#ffa588' : '#bf9d74'} />
      ))}
    </span>
  )
}
function Loot({ stock }) {
  return (
    <div className="loot">
      {Object.entries(stock).map(([id, n]) => (
        <span key={id} aria-label={supplies[id] + ' ' + n}>
          {id === 'fish' ? <Fish /> : <Icon i={id === 'gift' ? 0 : 6} />}
          {n}
        </span>
      ))}
    </div>
  )
}

export function PlayHUD({ game }) {
  const mini = game.mini
  if (!mini) return null
  const { phase, stock, rings, lives, feedback, score } = mini
  if (mini.id === 'cat')
    return (
      <>
        <div className="status-panel wood">
          <Hearts n={mini.hearts} total={5} />
          <span aria-label={'小鱼饼 ' + game.bag.fish}>
            <Fish />
            {game.bag.fish}
          </span>
          <span>已喂 {game.bag.fed}</span>
        </div>
        <div className="breeds wood" role="group" aria-label="选择猫咪">
          {Object.entries(breeds).map(([id, name]) => (
            <button
              key={id}
              aria-pressed={game.cat.breed === id}
              onClick={() => {
                game.cat.select(id)
                game.audio.play('pet')
                game.sync()
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="play-dock cat-dock">
          <p role="status">{feedback || '轻抚猫咪，或向左下拉动小鱼饼，松手投喂'}</p>
          <div>
            <button className="wood" onClick={() => mini.command('pet')}>
              <PawPrint />
              摸摸它
            </button>
            <button
              disabled={!!mini.shot || !game.bag.fish}
              className="primary"
              onClick={() => mini.command('throw')}
            >
              <Fish />
              投喂
            </button>
          </div>
        </div>
      </>
    )
  const direction = ['左', '中', '右'][mini.nextLane + 1]
  const over = phase === 'won' || phase === 'lost'
  const ready = phase === 'ready'
  return (
    <>
      <div className="status-panel wood">
        <Hearts n={lives} total={3} />
        <span aria-label={'送达 ' + rings + '/3'}>
          <Circle className="hoop" />
          {rings} / 3
        </span>
        <span>{score} 分</span>
        {phase === 'running' && (
          <button aria-label="暂停飞行" onClick={() => mini.command('pause')}>
            <Pause />
          </button>
        )}
      </div>
      {phase === 'running' && (
        <>
          <div className="flight-loot wood" aria-label={'下一道金环在' + direction + '道'}>
            <Loot stock={stock} />
          </div>
          <div className="play-dock">
            {feedback && <p role="status">{feedback}</p>}
            <div>
              <button className="wood" aria-label="向左换道" onClick={() => mini.command('left')}>
                <ChevronLeft />
              </button>
              <button className="primary" onClick={() => mini.command('jump')}>
                <ArrowUp />
                飞跃
              </button>
              <button className="wood" aria-label="向右换道" onClick={() => mini.command('right')}>
                <ChevronRight />
              </button>
            </div>
          </div>
        </>
      )}
      {ready && (
        <div className="play-dock takeoff">
          <button className="primary" onClick={() => mini.command('start')}>
            <Play />
            开始飞行
          </button>
          <p>左右换道，飞跃冰晶，穿过 3 道金环送礼</p>
        </div>
      )}
      {(over || phase === 'paused') && (
        <div className="run-summary wood">
          <h2>{over ? (phase === 'won' ? '礼物已送达' : '雪橇着陆') : '飞行暂停'}</h2>
          <p>
            <Trophy />
            {score} 分　·　最高 {game.bag.best} 分
          </p>
          <Loot stock={stock} />
          <small>拾取的物品已存入背包</small>
          <div>
            <button onClick={() => game.leaveMode()}>返回庭院</button>
            <button className="primary" onClick={() => mini.command('start')}>
              {over ? <RotateCcw /> : <Play />}
              {over ? '再飞一次' : '继续飞行'}
            </button>
          </div>
        </div>
      )}
      {!!mini.hit && phase === 'running' && <div className="ice-hit" />}
    </>
  )
}
