import React, { useLayoutEffect, useRef } from 'react'
import './unbox.css'

// All four side panels stay attached to each half when the lid flips over.
function Parcel({ lid = false }) {
  return (
    <span className={lid ? 'parcel-lid' : 'parcel-base'}>
      {[0, 90, 180, 270].map((a) => (
        <i key={a} className="parcel-side" style={{ '--angle': a + 'deg' }} />
      ))}
      <i className="parcel-top" />
      {lid && (
        <svg className="parcel-bow" viewBox="0 0 190 87">
          <defs>
            <linearGradient id="satin" x1=".12" y1="0" x2=".86" y2=".86">
              <stop stopColor="#fff7b1" />
              <stop offset=".22" stopColor="#ca7418" />
              <stop offset=".51" stopColor="#ffda68" />
              <stop offset=".7" stopColor="#ffed9d" />
              <stop offset="1" stopColor="#9d420a" />
            </linearGradient>
          </defs>
          {[false, true].map((flip) => (
            <g key={String(flip)} transform={flip ? 'translate(190) scale(-1 1)' : undefined}>
              <path fill="url(#satin)" d="M95 53Q51 47 17 65L34 70L29 86Q61 64 93 63Z" />
              <path fill="#87380a" d="M92 57Q9 58 10 39Q15 10 37 13Q60 9 92 57" />
              <path
                d="M91 57C42 64 -5 55 12 25S54 -4 93 49L88 57C60 16 28 38 12 40Q18 53 91 57Z"
                fill="url(#satin)"
                stroke="#ffdb70"
                strokeWidth="1.1"
              />
            </g>
          ))}
          <rect x="80" y="39" width="30" height="25" rx="7" fill="url(#satin)" stroke="#f4b743" />
        </svg>
      )}
    </span>
  )
}

function Biscuits() {
  return (
    <svg className="parcel-prize" viewBox="0 0 190 110">
      <defs>
        <radialGradient id="shortbread" cx="45%" cy="36%" r="69%">
          <stop stopColor="#fff3a6" />
          <stop offset=".68" stopColor="#f3b046" />
          <stop offset="1" stopColor="#bd530d" />
        </radialGradient>
        <path
          id="biscuit"
          d="M4 33Q30 -13 79 23L101 6Q111 3 106 16L100 33L106 50Q111 62 101 60L79 43Q31 79 4 33Z"
        />
      </defs>
      {['translate(2 7) rotate(-15 54 33)', 'translate(81 31) rotate(21 54 33)'].map((transform) => (
        <g key={transform} transform={transform}>
          <use href="#biscuit" y="5" fill="#853209" stroke="#8b3305" strokeWidth="4" />
          <use href="#biscuit" fill="url(#shortbread)" stroke="#ffe295" strokeWidth="3" />
          <g stroke="#bf6a1d" strokeWidth="3.5" fill="none" strokeLinecap="round">
            <path d="M39 18Q50 32 39 47 M57 24q6 5 0 10 M56 38q6 4 0 7 M67 29q6 5 0 10" />
          </g>
          <circle cx="25" cy="30" r="4.4" fill="#672a0c" />
          <circle cx="24" cy="29" r="1.4" fill="#ffd58c" />
        </g>
      ))}
    </svg>
  )
}

function Starlight() {
  return (
    <svg className="parcel-prize parcel-star" viewBox="-50 -50 100 100">
      {Array.from({ length: 5 }, (_, i) => (
        <g key={i} transform={'rotate(' + i * 72 + ')'}>
          <path d="M0 -47L-13 -17L0 0Z" fill="#fff3b2" />
          <path d="M0 -47L13 -17L0 0Z" fill="url(#satin)" />
        </g>
      ))}
    </svg>
  )
}

const embers = Array.from({ length: 30 }, (_, i) => {
  const phase = i * 2.4
  const r = 26 + ((i * 29) % 31)
  return {
    '--dx': Math.sin(phase) * r + 'em',
    '--dy': Math.cos(phase) * r * 0.65 - 13 + 'em',
    '--delay': ((i * 29) % 320) + 460 + 'ms',
    '--radius': (i % 4 === 0 ? 2.6 : 0.95) + 'em',
  }
})

export function Unbox({ kind, count = 1, onDone }) {
  const modal = useRef(null)
  const finish = useRef(onDone)
  finish.current = onDone
  const done = () => {
    if (!modal.current?.open) return
    modal.current.close()
    finish.current()
  }
  useLayoutEffect(() => {
    const dialog = modal.current
    dialog.showModal()
    const timer = window.setTimeout(done, 2100)
    return () => {
      window.clearTimeout(timer)
      dialog.close()
    }
  }, [kind, count])

  return (
    <dialog
      ref={modal}
      className="unbox"
      aria-label="开启礼盒"
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault()
        done()
      }}
      onClick={(e) => {
        e.stopPropagation()
        done()
      }}
    >
      <button type="button" aria-label="跳过开箱动画">
        <span className="parcel-scene" aria-hidden="true">
          <i className="parcel-rays" />
          <span className="parcel">
            <Parcel />
            <Parcel lid />
          </span>
          <i className="parcel-flash" />
          {embers.map((style, index) => (
            <i className="parcel-dust" key={index} style={style} />
          ))}
          {kind === 'fish' ? <Biscuits /> : <Starlight />}
        </span>
        <span role="status" className="parcel-caption">
          {kind === 'fish' ? `获得小鱼饼 × ${count * 2}` : '礼盒已收入背包'}
        </span>
      </button>
    </dialog>
  )
}
