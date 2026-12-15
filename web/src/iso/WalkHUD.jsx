import React, { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Footprints,
  Gamepad2,
  Hand,
  MoveUp,
  X,
  Sparkles,
  LocateFixed,
} from 'lucide-react'
import { lanterns } from '../snowPlay'
import { choose } from './visits'

export function WalkMarks({ game, state }) {
  const tour = game.tour
  return tour.spots.map((spot) => {
    const { id } = spot
    const lamp = lanterns[id]
    const label = lamp
      ? (state.lamps[id] ? '熄灭' : '点亮') + lamp
      : id === 'fire' && state.hasGift
        ? '拾取礼物'
        : id === 'flame'
          ? (state.lit ? '吹灭' : '点燃') + '蜡烛'
          : spot.name
    return (
      <button
        key={id}
        aria-label={label}
        data-action={id}
        onFocus={(e) => {
          if (e.target.matches(':focus-visible') && game.zoom) game.setZoom(0)
        }}
        onClick={(e) => {
          if (e.detail === 0) tour.click(id)
        }}
        className={'mark iso-hit ' + id}
      >
        <span className="mark-name">{label}</span>
      </button>
    )
  })
}

export function Conversation({ game, prompt }) {
  const {
    title,
    story: [text, label],
  } = prompt
  return (
    <aside className="talk wood" role="dialog" aria-label={title + '的互动'}>
      <header>
        <Sparkles size={17} />
        {title}
        <button aria-label="结束互动" onClick={() => game.tour.close()}>
          <X size={20} />
        </button>
      </header>
      <p>{text}</p>
      <footer>
        <button onClick={() => game.tour.close()}>稍后再来</button>
        <button className="primary" onClick={() => choose(game.tour)}>
          {label}
          <ChevronRight size={16} />
        </button>
      </footer>
    </aside>
  )
}

function Stick({ tour }) {
  const knob = useRef()
  const active = useRef(null)
  function drag(e) {
    if (active.current !== e.pointerId) return
    const r = e.currentTarget.getBoundingClientRect()
    let x = (2 * (e.clientX - r.left)) / r.width - 1,
      y = (2 * (e.clientY - r.top)) / r.height - 1
    const length = Math.hypot(x, y)
    const f = length < 0.105 ? 0 : Math.min(1, (length - 0.105) / 0.53) / length
    tour.stick = [x * f, y * f]
    knob.current.style.transform =
      'translate(' + x * f * r.width * 0.31 + 'px,' + y * f * r.height * 0.31 + 'px)'
  }
  function release(e) {
    if (active.current !== e.pointerId) return
    active.current = null
    tour.stick = [0, 0]
    knob.current.style.transform = ''
  }
  useEffect(
    () => () => {
      tour.stick = [0, 0]
    },
    [tour],
  )
  return (
    <div
      className="stick"
      role="group"
      aria-label="虚拟摇杆"
      onPointerDown={(e) => {
        if (active.current !== null) return
        active.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        drag(e)
      }}
      onPointerMove={drag}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <i ref={knob} />
    </div>
  )
}

export function WalkHUD({ game, destination }) {
  const [active, toggle] = useState(false)
  const tour = game.tour
  const focus = () => {
    tour.follow = true
    game.setZoom(game.zoom ? 0 : innerWidth < innerHeight ? 64 : 46)
  }
  return (
    <>
      {destination && (
        <button className="destination wood" aria-label="停止前往" onClick={() => tour.close()}>
          <Footprints size={17} />
          前往{destination}
          <X size={15} />
        </button>
      )}
      <div className="keys">
        <span>
          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd>移动
        </span>
        {tour.view.orbit && (
          <span>
            <kbd>Q</kbd>
            <kbd>R</kbd>旋转
          </span>
        )}
        <span>
          <kbd>E</kbd>互动
        </span>
        <span>
          <kbd>空格</kbd>跳跃
        </span>
      </div>
      <button
        aria-label="控制栏"
        aria-expanded={active}
        className="wood control-toggle"
        onClick={() => {
          game.audio.play('tap')
          if (!active && !game.zoom && innerWidth < 800) {
            tour.follow = true
            game.setZoom(innerWidth < innerHeight ? 63 : 35)
          }
          toggle(!active)
        }}
      >
        <Gamepad2 size={19} />
        控制栏
        <ChevronDown size={14} />
      </button>
      {active && (
        <div className="walk-pad">
          <Stick tour={tour} />
          <div className="game-buttons">
            <button
              className="round"
              onClick={focus}
              aria-label={game.zoom ? '全景' : '跟随角色'}
              title={game.zoom ? '全景' : '跟随角色'}
            >
              <LocateFixed size={18} />
            </button>
            <button
              className="round"
              aria-label="跳跃"
              onPointerDown={() => tour.jump()}
              onClick={(e) => {
                if (!e.detail) tour.jump()
              }}
            >
              <MoveUp size={20} />
              跳跃
            </button>
            <button
              className="round"
              aria-label="互动"
              onPointerDown={() => tour.interact()}
              onClick={(e) => {
                if (!e.detail) tour.interact()
              }}
            >
              <Hand size={22} />
              互动
            </button>
          </div>
        </div>
      )}
    </>
  )
}
