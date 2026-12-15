import React, { useLayoutEffect, useState } from 'react'
import { Copy, Download, Share2 } from 'lucide-react'
import { art } from './art'
import './share.css'

// Only the software renderer uses a DOM photo. Match its object-fit crop,
// the room frame's tilt and the four corners of the tabletop print.
function drawPortrait(c, photo, game) {
  const box = photo.getBoundingClientRect()
  const w = photo.clientWidth * game.scale
  const h = photo.clientHeight * game.scale
  const fit = Math.max(w / photo.naturalWidth, h / photo.naturalHeight)
  const pw = photo.naturalWidth * fit
  const ph = photo.naturalHeight * fit
  c.save()
  c.translate(box.left + box.width / 2, box.top + box.height / 2)
  if (game.scene === 'room') c.rotate((-3.5 * Math.PI) / 180)
  c.translate(-w / 2, -h / 2)
  c.beginPath()
  if (game.scene === 'room') c.rect(0, 0, w, h)
  else {
    c.moveTo(0.02 * w, 0)
    c.lineTo(w, 0.02 * h)
    c.lineTo(w, 0.96 * h)
    c.lineTo(0, h)
  }
  c.clip()
  c.filter = getComputedStyle(photo).filter
  c.drawImage(photo, (w - pw) / 2, (h - ph) / 2, pw, ph)
  c.restore()
}

async function capture(game, signal) {
  const { objects, root, world } = game
  const backdrop = !objects.renderer && !game.mini && !game.isometric
  const portrait = backdrop && world.querySelector('.portrait')
  if (backdrop) {
    const image = new Image()
    image.src = art[game.scene]
    await image.decode()
    if (portrait && !portrait.naturalWidth) await portrait.decode()
    if (signal.aborted) return
    return compose(image)
  }
  return compose()

  function compose(image) {
    // Nothing asynchronous may intervene between rendering and copying the
    // WebGL back buffer, which is discarded once the browser presents it.
    objects.draw(game, game.photo || '')
    const viewport = root.getBoundingClientRect()
    const output = document.createElement('canvas')
    const density = backdrop
      ? Math.min(devicePixelRatio, 2400 / Math.max(viewport.width, viewport.height))
      : objects.canvas.width / viewport.width
    output.width = Math.round(viewport.width * density)
    output.height = Math.round(viewport.height * density)
    const c = output.getContext('2d', { alpha: false })
    c.scale(output.width / viewport.width, output.height / viewport.height)
    c.translate(-viewport.left, -viewport.top)
    function layer(source, node = source) {
      const box = node.getBoundingClientRect()
      if (box.width && box.height && getComputedStyle(node).visibility !== 'hidden') {
        c.drawImage(source, box.left, box.top, box.width, box.height)
      }
    }
    if (image) layer(image, world)
    if (portrait) drawPortrait(c, portrait, game)
    layer(objects.canvas)
    layer(world.querySelector('.fx'))

    // The CSS filter is applied to the entire world after compositing.
    const gain = game.config.brightness / 100
    if (gain !== 1) {
      const pixels = c.getImageData(0, 0, output.width, output.height)
      for (let i = 0; i < pixels.data.length; i += 4) {
        pixels.data[i] *= gain
        pixels.data[i + 1] *= gain
        pixels.data[i + 2] *= gain
      }
      c.putImageData(pixels, 0, 0)
    }
    return new Promise((resolve, reject) => {
      output.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG'))), 'image/png')
    })
  }
}

export function Share({ game }) {
  const [shot, setShot] = useState(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  useLayoutEffect(() => {
    const task = new AbortController()
    let url
    capture(game, task.signal)
      .then((blob) => {
        if (task.signal.aborted) return
        const file = new File([blob], `Christmas-${game.mini?.id || game.scene}-${Date.now()}.png`, {
          type: 'image/png',
        })
        url = URL.createObjectURL(file)
        const canShare = !!navigator.share && navigator.canShare?.({ files: [file] })
        setShot({ file, url, canShare })
      })
      .catch(() => {
        if (!task.signal.aborted) setNotice('未能生成截图，请关闭窗口后重试。')
      })
    return () => {
      task.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [game])

  function save() {
    const link = document.createElement('a')
    link.href = shot.url
    link.download = shot.file.name
    link.click()
  }

  async function send() {
    setBusy(true)
    setNotice('')
    try {
      if (shot.canShare) {
        await navigator.share({ files: [shot.file], title: '圣诞奇遇夜' })
      } else {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': shot.file })])
        setNotice('图片已复制，可以粘贴到聊天中。')
      }
    } catch (error) {
      if (error.name !== 'AbortError') setNotice('请先保存 PNG，再从设备中分享图片。')
    } finally {
      setBusy(false)
    }
  }

  if (!shot)
    return (
      <p role="status" className="privacy">
        {notice || '正在生成截图…'}
      </p>
    )
  const copy = !!window.ClipboardItem && !!navigator.clipboard?.write
  return (
    <>
      <img className="share-preview" src={shot.url} alt="游戏截图预览" />
      <div className="share-actions">
        <button className="primary" onClick={save}>
          <Download size={17} />
          保存 PNG
        </button>
        {(shot.canShare || copy) && (
          <button className="primary" onClick={send} disabled={busy}>
            {shot.canShare ? <Share2 size={17} /> : <Copy size={17} />}
            {shot.canShare ? '分享图片' : '复制图片'}
          </button>
        )}
      </div>
      <small className="privacy" role="status">
        {notice ||
          (shot.canShare || copy
            ? '截图在本机生成，分享前请检查画面中的照片。'
            : '保存图片后，即可从设备中分享。')}
      </small>
    </>
  )
}
