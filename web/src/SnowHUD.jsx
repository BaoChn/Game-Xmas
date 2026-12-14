import React, { useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Snowflake,
  Check,
  MessageCircle,
  X,
  ArrowUp,
  RotateCw,
} from 'lucide-react'
import { costumes } from './snowPlay'
import './snow.css'

export function SnowChat({ game }) {
  const [line, next] = useState(0)
  const little = game.chat === 'little'
  const lines = little
    ? [
        game.sawFireworks
          ? '刚才那朵烟花，像一朵开在天上的雪花！阿松也看见啦。'
          : '我叫小雪！你给我挑的这条围巾，连北风都钻不进来。',
        '我想换顶帽子拍张照。你来选，拍照时我会站得直直的！',
        '我和阿松约好啦。他数天上的星星，我数路过的雪橇。',
      ]
    : [
        game.sawFireworks
          ? '你看见了吗？刚才烟花一亮，小雪就高兴得直挥手。'
          : game.snowy
            ? '小雪刚刚告诉我，今晚她想看一场烟花。点点夜空，给她个惊喜吧！'
            : '能陪我堆个小伙伴吗？我把右边这块最松软的雪留给她了。',
        '雪球要在地上来回滚，滚得圆圆的，再把它们一个一个摞起来。',
        '听，雪橇铃响了！把门前的灯点亮，圣诞老人就能找到这儿。',
      ]
  return (
    <aside role="dialog" aria-label={little ? '小雪的对话' : '雪人的对话'} className="snow-chat wood">
      <div className="chat-heading">
        <Snowflake size={19} />
        {little ? '小雪' : '雪人阿松'}
      </div>
      <button aria-label="结束对话" className="bye" onClick={() => game.closeChat()}>
        <X size={19} />
      </button>
      <p aria-live="polite" key={line}>
        {lines[line]}
      </p>
      <div className="chat-actions">
        <button
          onClick={() => {
            next((line + 1) % lines.length)
            if (little) game.wave = 2.1
            else game.greeting = 3
            game.audio.play('snowman')
          }}
        >
          <MessageCircle size={16} />
          再聊一句
        </button>
        <button className="primary" onClick={() => game.enter('snowman', little)}>
          {little ? '给小雪换装' : game.snowy ? '重新堆雪人' : '一起堆雪人'}
          <ChevronRight size={17} />
        </button>
      </div>
    </aside>
  )
}

const names = { hat: '帽子', scarf: '围巾', face: '表情' }
export function SnowHUD({ game }) {
  const build = game.mini
  if (build?.id !== 'snowman') return null
  const { stage, progress, style, count, rolling } = build
  const dress = stage === 'dress'
  const place = stage === 'place'
  return (
    <>
      <div className="snow-step wood">
        <Snowflake size={21} />
        {dress ? '给小雪换装' : '堆雪人'}
        {!dress && <span aria-label={'雪球进度 ' + count + '/3'}>{count + 1} / 3</span>}
      </div>
      <div className={'workshop ' + (dress ? 'customize' : 'gather')}>
        {dress ? (
          <>
            <div className="snow-options wood" role="group" aria-label="小雪的装扮">
              {Object.entries(costumes).map(([key, choices], i) => (
                <div className={i === build.focus ? 'active' : ''} key={key}>
                  <button aria-label={'上一款' + names[key]} onClick={() => build.change(key, -1)}>
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label={names[key] + '，' + choices[style[key]]}
                    onClick={() => build.change(key, 1)}
                  >
                    <small>{names[key]}</small>
                    {choices[style[key]]}
                  </button>
                  <button aria-label={'下一款' + names[key]} onClick={() => build.change(key, 1)}>
                    <ChevronRight />
                  </button>
                </div>
              ))}
            </div>
            <button className="primary" onClick={() => build.command('throw')}>
              <Check size={19} />
              放到庭院
            </button>
          </>
        ) : (
          <>
            <p role="status">
              {stage === 'stack'
                ? '轻轻放好…'
                : place
                  ? '拖到左边的光圈，松手叠放'
                  : '左右拖动雪球，或点按钮把雪滚圆'}
            </p>
            <div className="snow-controls">
              <button
                disabled={!!rolling || stage === 'stack'}
                className="primary"
                onClick={() => build.command('throw')}
              >
                {place || stage === 'stack' ? <ArrowUp size={18} /> : <RotateCw size={17} />}
                {place || stage === 'stack' ? '放上去' : '滚雪球'}
              </button>
              <div
                role="progressbar"
                aria-label="雪球大小"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={Math.round(progress * 100)}
              >
                <i style={{ width: progress * 100 + '%' }} />
              </div>
            </div>
          </>
        )}
      </div>
    </>
  )
}
