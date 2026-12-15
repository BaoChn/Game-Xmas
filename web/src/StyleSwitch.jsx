import React, { useRef } from 'react'
import { ArrowRightLeft } from 'lucide-react'
import './styleSwitch.css'

const names = { iso: '2.5D 等轴小镇', classic: '3D 沉浸雪夜' }

export function StyleSwitch({ style, request, pause }) {
  const dialog = useRef(null)
  const target = style === 'iso' ? 'classic' : 'iso'

  function open() {
    dialog.current.showModal()
    pause(true)
  }

  function cancel() {
    dialog.current.close()
    pause(false)
  }

  async function confirm() {
    // Let the loading screen take over the viewport immediately.
    dialog.current.close()
    try {
      await request(target)
    } finally {
      pause(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="style-switch sign"
        aria-label="切换风格"
        aria-haspopup="dialog"
        title={'切换到' + names[target]}
        onClick={open}
      >
        <ArrowRightLeft aria-hidden="true" size={16} />
        {style === 'iso' ? '2.5D' : '3D'}
      </button>
      <dialog
        ref={dialog}
        className="style-dialog"
        aria-label="切换风格"
        aria-describedby="style-explanation"
        onKeyDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        onCancel={(e) => {
          e.preventDefault()
          cancel()
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) cancel()
        }}
      >
        <section className="panel style-confirm">
          <h2>切换到 {names[target]}？</h2>
          <p id="style-explanation">切换后会回到起点，服饰和收藏都会保留。</p>
          <footer>
            <button type="button" aria-label="取消" onClick={cancel}>
              取消
            </button>
            <button type="button" className="primary" aria-label="确认切换" onClick={confirm}>
              确认切换
            </button>
          </footer>
        </section>
      </dialog>
    </>
  )
}
