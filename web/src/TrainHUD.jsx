import React from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Pause,
  Play,
  RotateCcw,
  TrainFront,
  Users,
} from 'lucide-react'
import './train.css'

const directions = [
  ['left', '向左', ArrowLeft],
  ['up', '向上', ArrowUp],
  ['down', '向下', ArrowDown],
  ['right', '向右', ArrowRight],
]

export function TrainHUD({ game, state }) {
  const run = game.mini
  if (run?.id !== 'train') return null
  const { phase, count, target } = run
  if (phase === 'running')
    return (
      <>
        <div className="train-score wood">
          <span role="status" aria-label={`已接乘客 ${count} / ${target}`}>
            <Users size={18} />
            <strong key={count}>{count}</strong>/{target}
          </span>
          <button onClick={() => run.command('pause')} title="暂停 (P)" aria-label="暂停">
            <Pause size={17} fill="currentColor" />
          </button>
        </div>
        <div className="train-pad" role="group" aria-label="行驶方向">
          {directions.map(([key, label, Icon]) => (
            <button
              className="round"
              key={key}
              aria-label={label}
              onPointerDown={(e) => {
                if (e.button === 0) run.command(key)
              }}
              onClick={(e) => {
                if (!e.detail) run.command(key)
              }}
            >
              <Icon />
            </button>
          ))}
        </div>
      </>
    )

  const ready = phase === 'ready'
  const won = phase === 'won'
  const finished = won || phase === 'lost'
  const title = ready ? '环镇列车' : won ? '全员到齐！' : finished ? '撞到了' + run.collision : '列车暂停'
  return (
    <section className="train-ticket wood" aria-label={title}>
      <h2>
        <TrainFront />
        {title}
      </h2>
      <p>{ready ? `接满 ${target} 位乘客，奖励 20 枚星币` : `已接到 ${count} / ${target} 位乘客`}</p>
      {won ? (
        <p className="train-award">
          <Coins size={18} />
          +20 星币
        </p>
      ) : (
        <p>方向键或滑动转弯，避开边界和车厢</p>
      )}
      <div>
        {finished && <button onClick={() => game.leaveMode()}>返回小镇</button>}
        <button className="primary" onClick={() => run.command(finished ? 'restart' : 'start')}>
          {finished ? <RotateCcw size={17} /> : <Play size={16} fill="currentColor" />}
          {ready ? '开始接客' : finished ? '再玩一次' : '继续行驶'}
        </button>
      </div>
    </section>
  )
}
