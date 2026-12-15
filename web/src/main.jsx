import { exchange } from './market'
import { TrainHUD } from './TrainHUD'
import { WalkMarks, WalkHUD, Conversation } from './iso/WalkHUD'
import { art, previews, applyArt } from './art'
import { ShopPanel } from './iso/ShopPanel'
import { StyleSwitch } from './StyleSwitch'
import { flushSync } from 'react-dom'
import React, { useRef, useState, useLayoutEffect, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Minus,
  Plus,
  RotateCcw,
  X,
  Backpack,
  ArrowLeft,
  Star,
  BookOpen,
  Settings,
  Volume2,
  VolumeX,
  Snowflake,
  Undo2,
  Sparkles,
} from 'lucide-react'
import { Adventure } from './adventure'
import { ChristmasAudio } from './audio'
import { defaults, read, save, scenes, items, clamp } from './data'
import { Popup, Slider, Icon } from './panels'
import { SnowHUD, SnowChat } from './SnowHUD'
import { Unbox } from './Unbox'
import { PlayHUD } from './PlayHUD'
import './style.css'
import './play.css'
import './iso/walk.css'

const detailMarks = [
  ['wind', 1146, 691, '拧动发条'],
  ['photo', 253, 472, '更换照片'],
  ['flame', 1346, 472, '点燃蜡烛'],
]

function SceneMarks({ g, state }) {
  if (state.edit || state.mini || state.chat || state.prompt) return null
  if (state.exploring) return <WalkMarks game={g.current} state={state} />
  if (state.scene !== 'globe') return null
  return detailMarks.map(([id, x, y, name]) => {
    const label = state.lit && id === 'flame' ? '吹灭蜡烛' : name
    const Symbol = id === 'wind' ? RotateCcw : Star
    return (
      <button
        key={id}
        aria-label={label}
        className={'mark ' + (id === 'wind' ? 'main-mark ' : '') + id}
        data-action={id}
        style={id === 'wind' ? { left: 'var(--key-x)', top: 'var(--key-y)' } : { left: x, top: y }}
        onFocus={() => {
          const game = g.current
          game.center = game.objects.anchors[id] || (id === 'wind' ? [game.key.x, game.key.y] : [x, y])
        }}
        onClick={(e) => {
          if (e.detail === 0) g.current.action(id)
        }}
      >
        <span className="mark-name">
          <Symbol size={17} />
          {label}
        </span>
        <span className="beacon" />
      </button>
    )
  })
}

function PlaceMenu({ scene, open, toggle, travel }) {
  return (
    <div className="places">
      <button
        aria-expanded={open}
        aria-label={'切换场景，当前' + scenes[scene]}
        className="sign"
        onClick={toggle}
      >
        <Snowflake size={20} strokeWidth={1.65} />
        <span>{scenes[scene]}</span>
        <ChevronDown size={19} strokeWidth={2.8} />
      </button>
      {open && (
        <div className="map" role="navigation" aria-label="切换场景">
          {Object.entries(scenes).map(([id, name], i) => (
            <button key={id} aria-current={scene === id} onClick={() => travel(id)}>
              <img src={previews[id]} alt="" />
              <span>{name}</span>
              {scene === id ? <Check size={17} /> : <kbd>{i + 1}</kbd>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Editor({ game, count }) {
  const [index, select] = useState(game.selected || 1)
  const [confirm, setConfirm] = useState(false)
  return (
    <aside className="editor wood">
      <h3>装扮圣诞树</h3>
      <p>选好挂饰，点树枝挂上，再点取下</p>
      <div className="choices">
        {items.slice(1).map((name, n) => (
          <button
            key={n}
            aria-label={name}
            title={name}
            aria-pressed={index === n + 1}
            onClick={() => {
              select(n + 1)
              game.selected = n + 1
              setConfirm(false)
            }}
          >
            <Icon i={n + 1} />
          </button>
        ))}
      </div>
      <div className="edit-tools">
        <button
          disabled={!count}
          onClick={() => {
            game.decorations.pop()
            game.saveTree()
            setConfirm(false)
          }}
        >
          <Undo2 size={16} />
          撤销
        </button>
        <button
          disabled={!count}
          onClick={() => {
            if (confirm) {
              game.decorations = []
              game.saveTree()
            }
            setConfirm(!confirm)
          }}
        >
          {confirm ? '确认清空' : '清空'}
        </button>
        <button className="primary" onClick={() => game.leaveMode()}>
          <Check size={17} />
          完成
        </button>
      </div>
    </aside>
  )
}

function App({ style, request, View }) {
  const [switching, setSwitching] = useState(false)
  const [state, setState] = useState({ scene: 'snow', zoom: 0, lit: false })
  const [config, setConfig] = useState(() => ({ ...defaults, ...read('settings', {}) }))
  const [collected, setCollected] = useState(() => read('collection', []))
  const [photo, setPhoto] = useState(() => read('photo', ''))
  const [popup, setPopup] = useState(null)
  const [unbox, setUnbox] = useState(null)
  const [menu, setMenu] = useState(false)
  const [page, setPage] = useState(0)
  const [toast, setToast] = useState(null)
  const [selected, setSelected] = useState(-1)
  const [transition, setTransition] = useState(0)
  const [ready, loaded] = useState(false)
  const g = useRef(),
    stage = useRef(),
    audio = useRef(),
    timer = useRef(),
    actions = useRef()
  const { scene, mini, edit, zoom, bag, chat, exploring, prompt } = state
  const mode = mini || edit
  const sound = (name) => audio.current?.play(name)
  function notice(message, reward) {
    clearTimeout(timer.current)
    setToast({ message, reward })
    timer.current = setTimeout(() => setToast(null), 2600)
  }
  function dispatch({ findResident, reward, message, popup, unbox, travel: to, photo: frame, ...data }) {
    if (findResident) {
      open(null)
      if (scene !== 'snow') travel('snow')
      g.current.tour.travel(findResident)
      return
    }
    if (unbox) {
      setUnbox({ kind: unbox, count: 1 })
      sound('unbox')
    }
    if (Object.keys(data).length) setState((s) => ({ ...s, ...data }))
    if ('mini' in data && data.mini !== mini) setToast(null)
    if (to) travel(to, frame)
    if (popup) open(popup)
    if (reward && !collected.includes(reward)) {
      const list = [...collected, reward]
      setCollected(list)
      save('collection', list)
      const coins = list.length === 8 ? 11 : 3
      g.current.changeBag({ coins })
      sound(list.length === 8 ? 'success' : 'star')
      notice(
        (list.length === 8 ? '集齐八件纪念品！' : '获得纪念品 · ' + items[reward]) + '　星币 +' + coins,
        reward,
      )
    } else if (message) notice(message)
  }
  function open(id) {
    sound(id ? 'open' : 'tap')
    setMenu(false)
    setToast(null)
    if (id === 'guide') setPage(Math.min(3, Object.keys(scenes).indexOf(scene)))
    setPopup(id)
  }
  function travel(to, frame = false) {
    setMenu(false)
    setSelected(-1)
    setToast(null)
    sound('open')
    setTransition((i) => i + 1)
    g.current.go(to)
    if (frame) open('photo')
  }
  function update(changes) {
    const next = { ...config, ...changes }
    setConfig(next)
    save('settings', next)
    g.current.configure(next)
    if (!changes.muted) sound('tap')
  }
  function choose(src) {
    const saved = save('photo', src)
    setPhoto(src)
    open(null)
    dispatch({ reward: 6 })
    if (!saved) notice('浏览器存储空间不足，照片仅本次有效')
  }
  function useItem(id, count = 1) {
    if (id === 'fish') {
      open(null)
      setSelected(-1)
      if (mini !== 'cat') g.current.enter('cat')
      return
    }
    if (exchange(g.current, id, count)) {
      if (id === 'gift') {
        setUnbox({ kind: 'fish', count })
        sound('unbox')
      } else sound('gift')
    }
  }
  function turn(by) {
    const n = clamp(page + by, 0, 4)
    if (n !== page) {
      setPage(n)
      sound('page')
    }
  }
  function back() {
    if (popup) open(null)
    else if (menu) setMenu(false)
    else if (state.watching) g.current.tour.stopShow()
    else if (state.seated) g.current.tour.rise()
    else if (chat) g.current.closeChat()
    else if (prompt || state.destination) g.current.tour.close()
    else if (mode) g.current.leaveMode()
    else if (zoom > 0) g.current.setZoom(0)
    else if (scene !== 'snow') travel(scene === 'globe' ? 'room' : 'snow')
    else g.current.resetInputs()
  }
  function focusBy(n) {
    const list = g.current.points(),
      index = selected < 0 ? (n > 0 ? 0 : list.length - 1) : (selected + n + list.length) % list.length
    const [, x, y] = list[index]
    setSelected(index)
    g.current.center = [x, y]
    g.current.cursor = { x, y }
  }
  function keydown(e) {
    if (switching || unbox || e.ctrlKey || e.altKey || e.metaKey) return
    audio.current.unlock()
    const game = g.current,
      k = e.code
    if (k === 'Escape') {
      e.preventDefault()
      back()
      return
    }
    if (k === 'KeyB' && !e.repeat && (!popup || popup === 'bag')) {
      open(popup ? null : 'bag')
      return
    }
    if (popup) {
      if (popup === 'guide' && ['ArrowLeft', 'ArrowRight'].includes(k)) {
        e.preventDefault()
        turn(k === 'ArrowRight' ? 1 : -1)
      }
      return
    }
    if (state.watching) return
    if (menu && !/^Digit[1-6]$/.test(k)) return
    if (
      (k === 'Space' || k === 'Enter') &&
      e.target.tagName === 'BUTTON' &&
      e.target.matches(':focus-visible')
    )
      return
    if (k.startsWith('Arrow') && e.target.type === 'range' && e.target.matches(':focus-visible')) return
    if (chat && ['Enter', 'Space', 'KeyE'].includes(k)) {
      e.preventDefault()
      if (!e.repeat) game.enter('snowman', chat === 'little')
      return
    }
    if (exploring && ['Space', 'KeyE', 'Enter'].includes(k)) {
      e.preventDefault()
      if (!e.repeat) {
        if (k === 'Space' && !prompt) game.tour.jump()
        else game.interact()
      }
      return
    }
    if (mini) {
      const flight = mini === 'flight'
      const action = {
        ArrowLeft: 'left',
        KeyA: 'left',
        ArrowRight: 'right',
        KeyD: 'right',
        ArrowUp: 'up',
        KeyW: 'up',
        ArrowDown: 'down',
        KeyS: 'down',
        KeyP: 'pause',
        Space: 'throw',
        KeyE: 'throw',
        Enter: 'throw',
      }[k]
      if (action) {
        e.preventDefault()
        if (mini === 'train') {
          if (!e.repeat)
            game.mini.command(
              action === 'throw' ? (game.mini.phase === 'running' ? 'pause' : 'start') : action,
            )
          return
        }
        if (e.repeat && (flight || action === 'throw' || action === 'pause')) return
        if (flight)
          game.mini.command(
            action === 'throw'
              ? game.mini.phase === 'running'
                ? 'jump'
                : 'start'
              : action === 'up'
                ? 'jump'
                : action === 'down'
                  ? 'pause'
                  : action,
          )
        else game.mini.command(action === 'pause' ? 'pet' : action)
        return
      }
    }
    if (/^Arrow|^Key[WASD]$/.test(k) || (exploring && game.tour.view.orbit && /^Key[QR]$/.test(k))) {
      e.preventDefault()
      game.keys.add(k)
      return
    }
    if (e.repeat) return
    switch (k) {
      case 'KeyE':
      case 'Space':
        e.preventDefault()
        game.interact()
        break
      case 'KeyH':
        open('guide')
        break
      case 'KeyM':
        update({ muted: !config.muted })
        break
      case 'KeyC':
        if (!mode && scene === 'room') game.tour.travel('cat')
        break
      case 'KeyN':
        if (!mode && scene === 'snow') game.tour.travel('man')
        break
      case 'KeyT':
        if (!mode && scene === 'snow') game.tour.travel('train')
        break
      case 'KeyF':
        if (!mode && scene === 'snow') game.tour.travel('sleigh')
        break
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
      case 'Digit5':
      case 'Digit6':
        travel(Object.keys(scenes)[Number(k.slice(-1)) - 1])
        break
      case 'Equal':
      case 'NumpadAdd':
        game.setZoom(zoom + 10)
        break
      case 'Minus':
      case 'NumpadSubtract':
        game.setZoom(zoom - 10)
        break
    }
  }
  actions.current = { dispatch, keydown }
  useLayoutEffect(() => {
    audio.current = new ChristmasAudio()
    const game = (g.current = new Adventure(
      stage.current,
      config,
      audio.current,
      (data) => actions.current.dispatch(data),
      View,
    ))
    const down = (e) => actions.current.keydown(e),
      up = (e) => game.keys.delete(e.code),
      blur = () => {
        game.resetInputs()
        if (game.mini?.phase === 'running') game.mini.command('pause')
      }
    const unlock = () => audio.current.unlock()
    const wheel = (e) => {
      if (game.paused || e.ctrlKey) return
      e.preventDefault()
      game.setZoom(game.zoom - clamp(e.deltaY * (e.deltaMode ? 3 : 0.078), -14, 14), game.point(e))
    }
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    window.addEventListener('wheel', wheel, { passive: false })
    if (game.objects.renderer) loaded(true)
    for (const id of game.objects.renderer ? ['items', 'hud'] : Object.keys(art)) {
      if (!art[id]) continue
      const img = new Image()
      if (id === 'town' && !game.objects.renderer) img.onload = img.onerror = () => loaded(true)
      img.src = art[id]
    }
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      window.removeEventListener('wheel', wheel)
      game.destroy()
      audio.current.dispose()
    }
  }, [])
  useLayoutEffect(() => {
    g.current.photo = art[photo] || photo
  }, [photo])
  useEffect(() => {
    const game = g.current
    game.paused = !!(popup || menu || unbox || switching)
    if (game.paused) game.resetInputs()
  }, [popup, menu, unbox, switching])
  return (
    <main
      data-style={style}
      className={(ready ? 'ready' : 'loading') + (exploring ? ' roaming' : '')}
      onPointerDown={(e) => {
        if (menu && !e.target.closest('.places')) setMenu(false)
        if (e.target.closest('button')) e.preventDefault()
      }}
    >
      <div
        ref={stage}
        className="stage"
        aria-label={scenes[scene]}
        onPointerDown={(e) => g.current.pointerDown(e)}
        onPointerMove={(e) => g.current.pointerMove(e)}
        onPointerLeave={() => {
          g.current.hover = null
        }}
        onPointerUp={(e) => g.current.pointerEnd(e)}
        onPointerCancel={(e) => g.current.pointerEnd(e)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className={'world ' + scene}>
          {!exploring && !mini && photo && scene !== 'snow' && (
            <img className="portrait" src={art[photo] || photo} alt="相框照片" draggable={false} />
          )}
          <canvas className="fx" />
          {exploring && (
            <div className="iso-hero">
              <ChevronDown strokeWidth={4} size={17} />
            </div>
          )}
          {config.hints && !state.watching && <SceneMarks g={g} state={state} />}
          <div className="cursor" hidden />
        </div>
      </div>
      <div className="vignette" />
      {transition > 0 && <div className="fade" key={transition} />}
      <div className="tools">
        <button
          aria-label={config.muted ? '取消静音' : '静音'}
          title={config.muted ? '取消静音 (M)' : '静音 (M)'}
          className="round music"
          onClick={() => update({ muted: !config.muted })}
        >
          {config.muted ? <VolumeX /> : <Volume2 />}
        </button>
        <button aria-label="设置" title="设置" className="round gear" onClick={() => open('settings')}>
          <Settings />
        </button>
        <button
          aria-label="互动引导"
          title="互动引导 (H)"
          className="round guide"
          onClick={() => open('guide')}
        >
          <BookOpen />
        </button>
      </div>
      {mini ? (
        <button className="back wood exit-game" onClick={back}>
          <ArrowLeft size={17} />
          {mini === 'cat'
            ? '返回客厅'
            : mini === 'snowman'
              ? '返回庭院'
              : mini === 'train'
                ? '退出列车'
                : '退出飞行'}
        </button>
      ) : (
        <PlaceMenu
          scene={scene}
          open={menu}
          toggle={() => {
            sound('tap')
            setMenu(!menu)
          }}
          travel={travel}
        />
      )}
      {!mode && <StyleSwitch style={style} request={request} pause={setSwitching} />}
      {!mini &&
        (mode ? (
          <button className="back wood" onClick={back}>
            <X size={17} />
            退出装扮
          </button>
        ) : (
          scene !== 'snow' && (
            <button
              className="back wood"
              onClick={() => (scene === 'globe' ? travel('room') : g.current.tour.travel('window'))}
            >
              <ArrowLeft size={16} />
              返回{scene === 'globe' ? '客厅' : '小镇'}
            </button>
          )
        ))}
      {state.seated && !state.watching && exploring && (
        <button className="rise wood" onClick={() => g.current.tour.rise()}>
          起身
        </button>
      )}
      {state.watching ? (
        <button className="curtain-call wood" onClick={() => g.current.tour.stopShow()} aria-label="结束观看">
          星雪之夜　·　结束观看 <X size={16} />
        </button>
      ) : prompt ? (
        <Conversation game={g.current} prompt={prompt} />
      ) : chat ? (
        <SnowChat key={chat} game={g.current} />
      ) : mini === 'train' ? (
        <TrainHUD game={g.current} state={state} />
      ) : mini === 'snowman' ? (
        <SnowHUD game={g.current} />
      ) : mini ? (
        <PlayHUD game={g.current} />
      ) : edit ? (
        <Editor game={g.current} count={state.count} />
      ) : (
        <>
          {exploring ? (
            <WalkHUD game={g.current} destination={state.destination} />
          ) : (
            <>
              <div className="keys">
                <span>
                  <kbd>W</kbd>
                  <kbd>A</kbd>
                  <kbd>S</kbd>
                  <kbd>D</kbd>移动
                </span>
                <span>
                  <kbd>E</kbd>互动
                </span>
              </div>
              <div className="mobile-nav">
                <button aria-label="上一个互动点" onClick={() => focusBy(-1)}>
                  <ChevronLeft />
                </button>
                <button aria-label="下一个互动点" onClick={() => focusBy(1)}>
                  <ChevronRight />
                </button>
              </div>
            </>
          )}
          <div className="zoom wood">
            <button aria-label="缩小" onClick={() => g.current.setZoom(zoom - 10)}>
              <Minus />
            </button>
            <Slider label="缩放" value={zoom} onChange={(v) => g.current.setZoom(v)} />
            <button aria-label="放大" onClick={() => g.current.setZoom(zoom + 10)}>
              <Plus />
            </button>
          </div>
        </>
      )}
      <button className="round camera" title="截图分享" aria-label="截图分享" onClick={() => open('share')}>
        <Camera />
      </button>
      {!edit && (
        <button className="inventory wood" aria-label="打开背包" title="背包 (B)" onClick={() => open('bag')}>
          <Backpack size={20} />
          背包
        </button>
      )}
      {toast && !chat && (
        <output className="toast" key={toast.message}>
          {toast.reward ? <Icon i={toast.reward} /> : <Sparkles size={18} />}
          {toast.message}
        </output>
      )}
      {['counter', 'oven', 'sweets', 'mailbox', 'stamps', 'outfits'].includes(popup) ? (
        <ShopPanel type={popup} game={g.current} close={() => open(null)} />
      ) : (
        popup && (
          <Popup
            type={popup === 'wardrobe' ? 'bag' : popup}
            closet={popup === 'wardrobe'}
            game={g.current}
            close={() => open(null)}
            config={config}
            update={update}
            page={page}
            turn={turn}
            collected={collected}
            bag={bag}
            flying={['flight', 'train'].includes(mini) && !['won', 'lost'].includes(g.current.mini?.phase)}
            useItem={useItem}
            photo={photo}
            choose={choose}
          />
        )
      )}
      {unbox && <Unbox {...unbox} onDone={() => setUnbox(null)} />}
      {!ready && (
        <div className="loader">
          <Sparkles />
          圣诞奇遇夜
        </div>
      )}
    </main>
  )
}
export function mountGame(style, request, View, assets) {
  applyArt(assets)
  const root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(<App style={style} request={request} View={View} />))
  return () => root.unmount()
}
