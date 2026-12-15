// This entry is visible before the game modules or the selected scene load.
const worlds = {
  iso: { mode: '2.5D', name: '等轴小镇', hint: '穿上新装，俯瞰街巷，寻访邻居' },
  three: { mode: '3D', name: '漫游小镇', hint: '转动镜头，穿过雪街，走进商店' },
}

// Two layers of evergreens frame the pictures without fetching background art.
function forest() {
  function row(trees, fill) {
    return trees
      .map(
        ([x, h]) =>
          `<use href="#launch-fir" fill="${fill}" transform="translate(${x} 230) scale(${h / 100})"/>`,
      )
      .join('')
  }
  const far = [
    [-6, 155],
    [40, 183],
    [93, 117],
    [145, 137],
    [192, 86],
    [230, 101],
    [276, 73],
    [316, 101],
    [369, 64],
    [422, 54],
    [456, 76],
    [516, 50],
    [613, 41],
    [649, 52],
    [722, 44],
    [801, 43],
    [873, 66],
    [928, 49],
    [987, 88],
    [1052, 73],
    [1098, 103],
    [1157, 78],
    [1200, 104],
    [1250, 128],
    [1312, 119],
    [1370, 161],
    [1435, 128],
  ]
  const near = [
    [-9, 142],
    [43, 89],
    [70, 153],
    [122, 77],
    [160, 94],
    [216, 65],
    [247, 55],
    [293, 62],
    [367, 49],
    [403, 32],
    [492, 35],
    [950, 40],
    [1043, 45],
    [1126, 43],
    [1184, 58],
    [1249, 78],
    [1310, 88],
    [1352, 70],
    [1400, 157],
    [1452, 201],
  ]
  return `<svg class="launch-forest" aria-hidden="true" viewBox="0 0 1440 230" preserveAspectRatio="none">
    <defs><path id="launch-fir" d="M0 -100L-10 -74 -6 -75 -18 -54 -11 -56 -24 -36 -17 -37 -30 -17 -4 -20 -4 0 4 0 4 -20 30 -17 17 -37 24 -36 11 -56 18 -54 6 -75 10 -74Z"/></defs>
    ${row(far, '#11294a')}
    <path fill="#11294a" d="M0 156Q700 259 1440 166V230H0Z"/>
    ${row(near, '#081a36')}
    <path fill="#081a36" d="M0 177Q384 231 721 220T1440 158V230H0Z"/>
  </svg>`
}

function mount(host) {
  host.innerHTML = `<div class="launch-night" aria-hidden="true">${forest()}</div>
    <div class="launch-stage">
      <header>
        <div class="launch-crest" aria-hidden="true">
          <svg viewBox="0 0 96 26" fill="currentColor">
            <path d="M48 0Q50 11 60 13Q50 15 48 26Q46 15 36 13Q46 11 48 0"/>
            <path d="m22 8 2 4 4 1-4 1-2 4-2-4-4-1 4-1zm52 0 2 4 4 1-4 1-2 4-2-4-4-1 4-1z"/>
          </svg>
        </div>
        <h1>圣诞奇遇夜</h1>
      </header>
    </div>`
  return host.querySelector('.launch-stage')
}

function postcard(style, images, choice) {
  const { mode, name, hint } = worlds[style]
  const frame = document.createElement(choice ? 'button' : 'section')
  frame.className = 'launch-card'
  frame.innerHTML = `<span class="launch-view"><img alt="" draggable="false"></span>
    <span class="launch-caption">
      <strong><b>${mode}</b> ${name}</strong>
      ${choice ? `<span>${hint}</span><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></i>` : ''}
    </span>`
  frame.querySelector('img').src = images[style]
  if (choice) {
    frame.type = 'button'
    frame.setAttribute('aria-label', `选择 ${mode} 风格`)
  }
  return frame
}

export function showPicker(host, images, choose, saved) {
  const stage = mount(host)
  const prompt = document.createElement('p')
  prompt.textContent = '游玩风格'
  stage.querySelector('header').append(prompt)
  const options = document.createElement('div')
  options.className = 'launch-options'
  let selected = false
  for (const style of Object.keys(worlds)) {
    const card = postcard(style, images, true)
    card.dataset.style = style
    if (style === saved) {
      const badge = document.createElement('span')
      badge.className = 'last-played'
      badge.textContent = '上次游玩'
      card.append(badge)
    }
    card.onclick = () => {
      if (selected) return
      selected = true
      choose(style)
    }
    options.append(card)
  }
  stage.append(options)
  const bar = document.createElement('div')
  bar.className = 'launch-download'
  stage.append(bar)
  return progressBar(bar)
}

function bytes(n) {
  if (n < 1024) return n + ' B'
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
  return (n / 1048576).toFixed(2) + ' MB'
}

export function showProgress(host, images, style) {
  const stage = mount(host)
  const card = postcard(style, images, false)
  stage.append(card)
  return progressBar(card)
}

function progressBar(card) {
  const panel = document.createElement('div')
  panel.className = 'launch-progress'
  panel.innerHTML = `<div class="launch-meter" role="progressbar" aria-label="加载进度" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <div class="launch-readout">
      <span role="status"></span><span class="launch-bytes"></span><strong></strong>
    </div>`
  const meter = panel.querySelector('.launch-meter')
  const fill = meter.firstElementChild
  const msg = panel.querySelector('[role=status]')
  const amount = panel.querySelector('.launch-bytes')
  const percent = panel.querySelector('strong')
  card.append(panel)
  let failure
  function update(loaded, total, local = false, verifying = false) {
    if (failure) {
      failure.remove()
      failure = null
      panel.hidden = false
    }
    total = Math.max(0, Math.round(total) || 0)
    loaded = Math.max(0, Math.round(loaded) || 0)
    const pct = total ? Math.min(verifying ? 99 : 100, Math.floor((loaded / total) * 100)) : 0
    const status = verifying ? '正在校验资源包' : local ? '正在从本地加载' : '正在加载'
    if (msg.textContent !== status) msg.textContent = status
    const count = total ? `${bytes(loaded)} / ${bytes(total)}` : bytes(loaded)
    if (amount.textContent !== count) amount.textContent = count
    if (meter.getAttribute('aria-valuenow') !== String(pct)) {
      meter.setAttribute('aria-valuenow', pct)
      fill.style.width = pct + '%'
      percent.textContent = pct + '%'
    }
  }
  function ready(text = '场景已就绪') {
    update(1, 1)
    msg.textContent = text
    amount.textContent = ''
  }
  function error(retry, cancel, switching) {
    panel.hidden = true
    failure?.remove()
    failure = document.createElement('div')
    failure.className = 'launch-error'
    failure.innerHTML = `<p role="alert">加载失败，请检查网络后重试。</p>
      <button type="button">返回选择</button><button type="button">重试</button>`
    const [back, again] = failure.querySelectorAll('button')
    if (switching) back.textContent = '返回游戏'
    back.onclick = cancel
    again.onclick = () => {
      update(0, 0)
      retry()
    }
    card.append(failure)
    again.focus({ preventScroll: true })
  }
  update(0, 0)
  return {
    update,
    ready,
    error,
    status: (text) => {
      msg.textContent = text
    },
  }
}
