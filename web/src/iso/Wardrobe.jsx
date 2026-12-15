import React, { useLayoutEffect, useRef, useState } from 'react'
import * as T from 'three'
import { Check, LockKeyhole, Store, RotateCcw, Rotate3D, ZoomIn, ZoomOut } from 'lucide-react'
import { owns, mentors } from '../market'
import { wardrobe, makePerson } from './people'
import { drawAvatar } from './avatar2d'
import './wardrobe.css'

const original = { gender: 1, hair: 0, outfit: 0 }
const labels = { gender: '性别', hair: '发型', outfit: '服装' }
const swatches = {
  hair: ['#fff9ef', '#963c1c', '#302435', '#ffbc4d'],
  outfit: ['#cd1d35', '#008560', '#2054ad', '#af5926', '#9e2e82', '#23a9c0', '#4a3378', '#16745e', '#76ccff'],
}

// The town is paused while the bag is open. Give the dressing mirror a
// small independent camera, and release the context when the tab is closed.
function createMirror(host, hasRenderer) {
  const canvas = document.createElement('canvas')
  const options = { alpha: true, antialias: true }
  const gl = hasRenderer && canvas.getContext('webgl2', options)
  const renderer = gl ? new T.WebGLRenderer({ canvas, context: gl, ...options }) : null
  const c = !gl && canvas.getContext('2d')
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  const scene = new T.Scene()
  const sun = new T.DirectionalLight(0xffeed3, 2.4)
  sun.position.set(-3, 5, 4)
  const rim = new T.DirectionalLight(0xbedaff, 2.35)
  rim.position.set(2, 3, -3)
  scene.add(sun, rim, new T.HemisphereLight(0xfff7ee, 0xcab4bf, 1.6))
  camera.position.set(0, 2.08, 6)
  camera.lookAt(0, 0.94, 0)
  host.append(canvas)
  let dirty = true,
    targetZoom = 0,
    zoom = 0,
    ratio = 1
  const resize = () => {
    dirty = true
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!h || !w) return
    ratio = w / h
    // Supersample to keep the rim and tiny features smooth on desktop too.
    if (renderer) renderer.setSize(w * 2, h * 2, false)
    else {
      canvas.width = w * 2
      canvas.height = h * 2
    }
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  let toy,
    look,
    frame,
    previous = 0,
    yaw = 0,
    target = 0,
    press
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function render(ms) {
    frame = requestAnimationFrame(render)
    if (!look || ms - previous < 30 || (!dirty && (!gl || reduced))) return
    dirty = false
    const dt = Math.min(0.1, (ms - previous) / 1000)
    previous = ms
    const t = ms / 1000
    yaw += (target - yaw) * (reduced ? 1 : 1 - Math.exp(-dt * 9))
    zoom += (targetZoom - zoom) * (reduced ? 1 : 1 - Math.exp(-dt * 12))
    dirty = Math.abs(targetZoom - zoom) > 0.002
    const span = Math.max(1.122, 0.625 / ratio) * (1 - zoom) + Math.max(0.64, 0.52 / ratio) * zoom
    if (renderer) {
      camera.top = span
      camera.bottom = -span
      camera.right = span * ratio
      camera.left = -camera.right
      camera.position.y = 2.08 + 0.445 * zoom
      camera.updateProjectionMatrix()
      toy.object.rotation.y = yaw + (reduced ? 0 : 0.13 * Math.sin(1.4 * t))
      toy.update(reduced ? 0 : t, {})
      renderer.render(scene, camera)
    } else {
      dirty ||= Math.abs(target - yaw) > 0.01
      c.clearRect(0, 0, canvas.width, canvas.height)
      const height = (canvas.height * 0.966) / span
      drawAvatar(c, canvas.width * 0.5, canvas.height * 0.5 + height * (0.47 + zoom * 0.218), height, look, {
        yaw: yaw + Math.PI / 4,
        stride: 0,
        speed: 0,
        wave: 0,
        air: false,
        vy: 0,
      })
    }
  }
  frame = requestAnimationFrame(render)
  function turn() {
    if (!press) target += Math.PI / 2
    dirty = true
  }
  return {
    turn,
    focus(close) {
      targetZoom = +close
      dirty = true
    },
    down(e) {
      if (!e.isPrimary) return
      e.currentTarget.setPointerCapture(e.pointerId)
      press = { x: e.clientX, angle: target, dragging: false }
    },
    move(e) {
      if (!press || !e.isPrimary) return
      const delta = e.clientX - press.x
      if (Math.abs(delta) > 4) press.dragging = true
      if (press.dragging) {
        yaw = target = press.angle + delta * 0.035
        dirty = true
      }
    },
    up(e) {
      if (!press || !e.isPrimary) return
      const tap = !press.dragging && e.type === 'pointerup'
      press = null
      if (tap) turn()
    },
    show(next) {
      if (look && Object.keys(wardrobe).every((key) => look[key] === next[key])) return
      look = next
      dirty = true
      if (!renderer) return
      if (toy) {
        scene.remove(toy.object)
        toy.dispose()
      }
      toy = makePerson(next, false, true)
      scene.add(toy.object)
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      toy?.dispose()
      renderer?.dispose()
      renderer?.forceContextLoss()
      canvas.remove()
    },
  }
}

export function OutfitMirror({ game, look }) {
  const host = useRef(null)
  const [close, setClose] = useState(false)
  const device = useRef(null)
  const three = !!game.objects.renderer
  useLayoutEffect(() => {
    const mirror = createMirror(host.current, three)
    device.current = mirror
    return () => mirror.dispose()
  }, [three])
  useLayoutEffect(() => device.current.show(look), [look, three])
  useLayoutEffect(() => device.current.focus(close), [close, three])
  const description = Object.keys(wardrobe)
    .map((id) => wardrobe[id][look[id]])
    .join('，')
  return (
    <div className={'wardrobe-mirror' + (close ? ' detail' : '')}>
      <div ref={host} role="img" aria-label={'角色预览，' + description} />
      <button
        aria-label="旋转角色"
        type="button"
        onPointerDown={(e) => device.current.down(e)}
        onPointerMove={(e) => device.current.move(e)}
        onPointerUp={(e) => device.current.up(e)}
        onPointerCancel={(e) => device.current.up(e)}
        onClick={(e) => {
          if (e.detail === 0) device.current.turn()
        }}
      >
        <Rotate3D size={17} />
        转一转
      </button>
      <button
        type="button"
        className="wardrobe-zoom"
        title={close ? '查看全身' : '查看近景'}
        aria-label={close ? '查看角色全身' : '查看角色近景'}
        onClick={() => setClose(!close)}
      >
        {close ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
      </button>
    </div>
  )
}

export function Wardrobe({ game }) {
  const [look, change] = useState(() => game.tour.look)
  const [saved, markSaved] = useState(true)
  const owned = (id) => owns(game.bag, id)
  const trying = !owned(look.outfit)
  const mentor = mentors[look.outfit]
  function select(next) {
    if (Object.keys(wardrobe).every((key) => look[key] === next[key])) return
    change(next)
    if (owned(next.outfit)) markSaved(game.tour.dress(next) !== false)
  }
  return (
    <div className="wardrobe">
      <OutfitMirror game={game} look={look} />
      {Object.entries(wardrobe).map(([key, choices]) => (
        <div className={'wardrobe-options ' + key} role="group" aria-label={labels[key]} key={key}>
          <strong>{labels[key]}</strong>
          {choices.map((name, i) => (
            <button
              key={name}
              title={key === 'outfit' && !owned(i) ? '试穿' + name : undefined}
              aria-pressed={look[key] === i}
              onClick={() => select({ ...look, [key]: i })}
            >
              {key === 'outfit' && !owned(i) ? (
                <LockKeyhole size={13} aria-hidden />
              ) : (
                swatches[key] && <i style={{ background: swatches[key][i] }} />
              )}
              {name}
            </button>
          ))}
        </div>
      ))}
      <div className="wardrobe-actions">
        <span role="status">
          {trying ? (
            '试穿中 · 未装备'
          ) : saved ? (
            <>
              <Check size={15} />
              自动保存
            </>
          ) : (
            '仅本次生效'
          )}
        </span>
        {trying && mentor ? (
          <button
            className="outfit-shop"
            disabled={!!game.mini}
            onClick={() => game.ui({ findResident: mentor.id })}
          >
            去找{mentor.name}
          </button>
        ) : trying ? (
          <button
            key="shop"
            className="outfit-shop"
            onClick={() => {
              game.previewOutfit = look.outfit
              game.ui({ popup: 'outfits' })
            }}
          >
            <Store size={15} />
            前往服饰店
          </button>
        ) : (
          <button
            onClick={() => select({ ...original })}
            disabled={Object.keys(original).every((key) => look[key] === original[key])}
          >
            <RotateCcw size={14} />
            恢复初始形象
          </button>
        )}
      </div>
    </div>
  )
}
