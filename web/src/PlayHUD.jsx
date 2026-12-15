import React, { useEffect, useState } from 'react'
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
  Star,
  SkipForward,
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

// Keep the tally on a separate clock from the finished game. Skipping it
// never mutates the actual score, inventory or delivery state.
function FlightResult({ game, run }) {
  const { score, stars, phase, rings, lives, stock } = run
  const [skip, setSkip] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [elapsed, setElapsed] = useState(0)
  const duration = 1560
  useEffect(() => {
    if (skip) return
    const start = performance.now()
    let frame
    let chimed = 0
    function tick(now) {
      const ms = Math.max(0, now - start)
      setElapsed(ms)
      if (chimed < stars && ms >= 310 + chimed * 340) {
        game.audio.play('bell')
        chimed++
      }
      if (ms < duration) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [game, skip, stars])
  const done = skip || elapsed >= duration
  const progress = done ? 1 : elapsed / duration
  const display = Math.floor(score * (1 - (1 - progress) ** 2))
  return (
    <div className="result-shade">
      <section className={'run-summary wood flight-result' + (skip ? ' instant' : '')} aria-label="飞行结算">
        <h2>{phase === 'won' ? '礼物已送达' : '雪橇着陆'}</h2>
        {!done && (
          <button className="skip-tally" aria-label="跳过结算动画" onClick={() => setSkip(true)}>
            跳过 <SkipForward size={14} />
          </button>
        )}
        <svg className="seal-palette" aria-hidden="true">
          <defs>
            <linearGradient id="flight-gold" x2="0.25" y2="1">
              <stop offset="0" stopColor="#fffacb" />
              <stop offset=".45" stopColor="#ffdc58" />
              <stop offset=".5" stopColor="#ffbe25" />
              <stop offset="1" stopColor="#f58213" />
            </linearGradient>
          </defs>
        </svg>
        <div
          className="flight-stars"
          role="img"
          aria-label={`飞行评价 ${stars}/3 星`}
          aria-description="送达一次得一星，送达三次得两星，全程无伤且满 500 分得三星。"
        >
          {['送达 1 次', '送达 3 次', '无伤满 500 分'].map((label, i) => {
            const earned = i < stars && (done || elapsed >= 310 + i * 340)
            return (
              <span key={label} className={earned ? 'earned' : ''}>
                <Star strokeWidth={1.4} />
                {label}
              </span>
            )
          })}
        </div>
        <p className="tally" aria-label={`本次得分 ${score} 分`}>
          <strong aria-hidden="true">{display}</strong> 分
        </p>
        <p className="flight-stats">
          <Circle className="hoop" /> {rings}/3
          <Heart fill="#eb5647" /> {lives}/3
          <Trophy /> 最高 {game.bag.best} 分
        </p>
        <div className="earned-loot">
          <small>{run.prize ? '星币 +' + run.prize : '已入背包'}</small>
          <Loot stock={stock} />
        </div>
        <div className="summary-actions">
          <button onClick={() => game.leaveMode()}>返回庭院</button>
          <button className="primary" onClick={() => run.command('start')}>
            <RotateCcw />
            再飞一次
          </button>
        </div>
      </section>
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
  if (phase === 'won' || phase === 'lost') return <FlightResult run={mini} game={game} />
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
      {phase === 'paused' && (
        <div className="run-summary wood">
          <h2>飞行暂停</h2>
          <p>
            <Trophy />
            {score} 分　·　最高 {game.bag.best} 分
          </p>
          <Loot stock={stock} />
          <small>拾取的物品已存入背包</small>
          <div>
            <button onClick={() => game.leaveMode()}>返回庭院</button>
            <button className="primary" onClick={() => mini.command('start')}>
              <Play />
              继续飞行
            </button>
          </div>
        </div>
      )}
      {!!mini.hit && phase === 'running' && <div className="ice-hit" />}
    </>
  )
}
