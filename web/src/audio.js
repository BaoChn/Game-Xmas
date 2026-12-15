import { carol } from './carol'
import { defaults } from './data'

// Original 6/8 waltz. Each bar has a chord and up to six eighth-note pitches
// (MIDI numbers). Zero and omitted beats leave room for the chimes to ring.
const chords = {
  D: [38, 50, 57, 62, 66],
  AC: [37, 52, 57, 61, 64],
  Bm: [35, 54, 59, 62, 66],
  G: [43, 50, 55, 59, 62],
  DF: [42, 50, 57, 62, 66],
  Em: [40, 52, 55, 59, 62],
  A: [45, 52, 57, 61, 64],
  As: [45, 52, 57, 62, 64],
  Fm: [42, 54, 57, 61, 64],
}

const score = [
  ['D', 78, 0, 76, 74, 0, 69],
  ['AC', 73, 0, 74, 76],
  ['Bm', 78, 0, 81, 83, 0, 81],
  ['G', 79, 0, 78, 74],
  ['DF', 69, 0, 74, 78, 76, 74],
  ['Em', 71, 0, 74, 76, 0, 79],
  ['As', 81, 0, 79, 76, 0, 74],
  ['A', 73, 0, 0, 0, 69, 73],

  ['D', 78, 0, 76, 74, 0, 69],
  ['AC', 73, 0, 74, 76, 0, 81],
  ['Bm', 83, 0, 85, 86, 0, 81],
  ['G', 79, 0, 78, 74, 0, 71],
  ['Em', 76, 0, 79, 78, 76, 71],
  ['A', 73, 0, 76, 81, 0, 73],
  ['D', 74, 0, 0, 69],
  ['D', 0, 0, 0, 0, 74, 78],

  ['G', 83, 0, 0, 81, 79, 78],
  ['DF', 81, 0, 78, 74, 0, 69],
  ['Em', 71, 0, 74, 76, 0, 78],
  ['Bm', 74, 0, 0, 71, 0, 78],
  ['G', 83, 0, 0, 81, 79, 78],
  ['DF', 81, 0, 78, 74, 0, 76],
  ['Em', 79, 0, 76, 71, 0, 74],
  ['A', 73, 0, 0, 0, 76, 81],

  ['Bm', 86, 0, 85, 83, 0, 81],
  ['Fm', 78, 0, 81, 73, 0, 76],
  ['G', 79, 0, 81, 83, 0, 79],
  ['DF', 78, 0, 74, 69, 0, 78],
  ['Em', 76, 0, 71, 74, 0, 79],
  ['A', 76, 0, 74, 73, 0, 69],
  ['D', 74, 0, 0, 78, 0, 81],
  ['D', 86],
]

const motifs = {
  bell: [76, 83],
  gift: [74, 78, 81, 86],
  flight: [69, 74, 78, 81, 86, 90],
  success: [74, 78, 81, 86, 90, 93],
  star: [78, 81, 88],
  candle: [81, 86],
}
const pitch = (n) => 440 * 2 ** ((n - 69) / 12)
const eighth = 60 / (66 * 3)
const cooldown = {
  pet: 0.82,
  meow: 0.72,
  pickup: 0.09,
  ice: 0.42,
  jump: 0.24,
  firework: 0.18,
  distant: 1.4,
  wind: 0.3,
  unbox: 0.46,
  whistle: 0.48,
}

export class ChristmasAudio {
  constructor() {
    this.settings = { ...defaults, scene: 'snow' }
    this.lastEffect = new Map()
  }

  unlock() {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    if (!this.ctx) {
      const ctx = (this.ctx = new Context())
      this.master = ctx.createGain()
      this.master.gain.value = 0
      this.master.connect(ctx.destination)
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -14
      limiter.knee.value = 10
      limiter.ratio.value = 5
      limiter.connect(this.master)

      // One compact stereo impulse gives both the bells and the score a soft tail.
      const room = ctx.createConvolver()
      room.buffer = this.buffer(1.45, 2, (t) => (t < 0.023 ? 0 : this.random() * Math.exp(-4 * t)))
      room.connect(limiter)
      for (const key of ['music', 'effects', 'wind', 'fire']) {
        const bus = (this[key] = ctx.createGain())
        bus.gain.value = 0
        bus.connect(limiter)
        if (key === 'music' || key === 'effects') {
          const send = ctx.createGain()
          send.gain.value = key === 'music' ? 0.3 : 0.17
          bus.connect(send).connect(room)
        }
      }

      const wave = (harmonics) => ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics)
      this.felt = wave([0, 1, 0.18, 0.05, 0.01])
      this.bell = wave([0, 1, 0.23, 0.045, 0.03, 0.012])
      this.voices = {}
      this.noise = this.buffer(5.7, 1, () => this.random())
      this.breeze()
      this.set({})
      this.next = ctx.currentTime + 0.07
      this.beat = 0
      this.tick()
      this.timer = window.setInterval(() => this.tick(), 100)
      document.addEventListener('visibilitychange', this.visibility)
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {})
  }

  visibility = () => {
    const ctx = this.ctx
    if (document.hidden) ctx.suspend().catch(() => {})
    else ctx.resume().catch(() => {})
  }

  set(settings) {
    const s = Object.assign(this.settings, settings)
    if (!this.ctx) return
    const fade = (bus, v, speed = 0.05) =>
      bus.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), this.ctx.currentTime, speed)
    fade(this.master, s.muted ? 0 : 0.88, 0.016)
    fade(this.music, s.music)
    fade(this.effects, s.effects)
    fade(this.wind, s.ambient * (s.scene === 'snow' ? 1 : 0.09), 0.45)
    fade(this.fire, s.ambient * (s.scene === 'room' ? 1 : s.scene === 'globe' ? 0.48 : 0), 0.38)
  }

  random() {
    return Math.random() * 2 - 1
  }

  buffer(duration, channels, sample) {
    const sr = this.ctx.sampleRate
    const buf = this.ctx.createBuffer(channels, Math.ceil(duration * sr), sr)
    for (let j = 0; j < channels; j++) {
      const data = buf.getChannelData(j)
      for (let i = 0; i < data.length; i++) data[i] = sample(i / sr)
    }
    return buf
  }

  // Continuous filtered wind and an irregular crackle bed. Only two looping sources.
  breeze() {
    const ctx = this.ctx
    const air = ctx.createBufferSource()
    air.buffer = this.noise
    air.loop = true
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 290
    const drift = ctx.createOscillator()
    drift.frequency.value = 0.085
    const sweep = ctx.createGain()
    sweep.gain.value = 130
    drift.connect(sweep).connect(filter.frequency)
    drift.start()
    const level = ctx.createGain()
    level.gain.value = 0.47
    air.connect(filter).connect(level).connect(this.wind)
    air.start()

    const hearth = ctx.createBufferSource()
    let pop = 0,
      low = 0
    const decay = Math.exp(-1 / (0.008 * ctx.sampleRate))
    hearth.buffer = this.buffer(8.3, 1, () => {
      if (Math.random() < 14 / ctx.sampleRate) pop = Math.random() ** 2 * 0.26
      pop *= decay
      low = low * 0.968 + this.random() * 0.01
      return low + this.random() * (0.004 + pop)
    })
    hearth.loop = true
    hearth.connect(this.fire)
    hearth.start()
  }

  envelope(bus, when, attack, duration, volume) {
    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(0, when)
    gain.gain.linearRampToValueAtTime(volume, when + attack)
    gain.gain.exponentialRampToValueAtTime(0.00001, when + duration)
    gain.connect(bus)
    return gain
  }

  tone(bus, t, hz, vol, length, wave, attack = 0.006, endHz) {
    const osc = this.ctx.createOscillator()
    if (wave) osc.setPeriodicWave(wave)
    osc.frequency.setValueAtTime(hz, t)
    if (endHz) osc.frequency.exponentialRampToValueAtTime(endHz, t + length * 0.7)
    osc.connect(this.envelope(bus, t, attack, length, vol))
    osc.start(t)
    osc.stop(t + length)
  }

  chime(bus, t, n, vol, length) {
    this.tone(bus, t, pitch(n), vol, length, this.bell)
    this.tone(bus, t, pitch(n) * 2.008, vol * 0.31, length * 0.47)
  }

  // A slow, throaty pulse for petting and a rising vowel that rounds off
  // into a soft chirrup. Generate each voice only when the cat is visited.
  cat(name, t) {
    const purr = name === 'pet'
    const length = purr ? 0.82 : 0.6
    const step = (2 * Math.PI) / this.ctx.sampleRate
    let phase = 0,
      breath = 0
    this.voices[name] ??= this.buffer(length, 1, (s) => {
      const u = s / length
      const envelope = Math.sin(Math.PI * u)
      breath = breath * 0.91 + this.random() * 0.09
      if (purr) {
        phase += step * (25 + 1.8 * Math.sin(s * 11) + breath)
        const pulse = (0.5 + 0.5 * Math.sin(phase)) ** 2
        const hum = Math.sin(phase * 4) + 0.42 * Math.sin(phase * 6)
        return 0.095 * envelope * (0.2 + pulse) * (hum + breath * 1.4)
      }
      const open = Math.sin(Math.PI * u ** 0.66)
      phase += step * (415 + 252 * open + 15 * Math.sin(s * 42) + 80 * u ** 6)
      const vowel = Math.sin(phase) + open * (0.65 * Math.sin(2 * phase) + 0.31 * Math.sin(3 * phase))
      return 0.072 * envelope * (vowel + 0.21 * breath)
    })
    this.voice(name, t)
  }

  // One cached buffer per distance. Even a busy sky needs only one source
  // per burst, including the launch, low boom and individual fading sparks.
  firework(far) {
    const launch = far ? 0.31 : 0.15
    const level = far ? 0.29 : 1
    // The highest noise band is around 2 kHz. A 24 kHz buffer keeps
    // first-use synthesis short even on high sample rate devices.
    const sr = 24000
    const buffer = this.ctx.createBuffer(1, (launch + 1.9) * sr, sr)
    const data = buffer.getChannelData(0)
    const step = (2 * Math.PI) / sr
    const treble = 1 - Math.exp(-step * (far ? 750 : 2050))
    const bass = 1 - Math.exp(-step * (far ? 135 : 280))
    const decay = Math.exp(-1 / (sr * 0.012))
    const pitchFall = Math.exp(-11 / sr)
    const rumbleFall = Math.exp(-(far ? 3.7 : 5.5) / sr)
    const tailFall = Math.exp(-1.6 / sr)
    let air = 0,
      low = 0,
      phase = 0,
      spark = 0
    let bend = 77,
      roll = 1,
      tail = 1
    for (let i = 0; i < data.length; i++) {
      air += treble * (this.random() - air)
      low += bass * (air - low)
      const age = i / sr - launch
      if (age < 0) {
        const u = i / (sr * launch)
        phase += step * (315 + 510 * u * u)
        data[i] = level * Math.sin(Math.PI * u) * (0.034 * Math.sin(phase) + 0.19 * air)
        continue
      }
      phase += step * (54 + bend)
      bend *= pitchFall
      roll *= rumbleFall
      tail *= tailFall
      if (age > 0.065 && Math.random() < 22 / sr) spark = 0.18 + Math.random() * 0.2
      spark *= decay
      const fade = Math.min(1, age / 0.013, (1.9 - age) / 0.18)
      const boom = roll * (0.19 * Math.sin(phase) + 1.1 * low)
      data[i] = level * fade * (boom + (air - low) * spark * tail)
    }
    return buffer
  }

  voice(name, t) {
    const voice = this.ctx.createBufferSource()
    voice.buffer = this.voices[name]
    voice.playbackRate.value = 1 + this.random() * 0.035
    voice.connect(this.effects)
    voice.start(t)
  }

  tick() {
    const now = this.ctx.currentTime
    // Continue on the next note after a delayed timer instead of replaying a backlog.
    if (this.next < now) this.next = now + 0.02
    while (this.next < now + 0.35) {
      const i = this.beat % 6
      const bar = Math.floor(this.beat / 6)
      const [chord, ...melody] = score[bar]
      const notes = chords[chord]
      const t = this.next + (i % 3 === 2 ? 0.012 : 0)
      const globe = this.settings.scene === 'globe'
      if (this.settings.music && !this.settings.muted && !this.performing) {
        if (i === 0) {
          for (const n of notes.slice(1)) {
            this.tone(this.music, t, pitch(n) * 0.999, globe ? 0.023 : 0.04, 3.7, this.felt, 0.58)
          }
        }
        if (bar % 16 !== 15 && (i !== 5 || globe)) {
          const pluck = notes[[0, 2, 3, 1, 4, 3][i]]
          this.tone(
            this.music,
            t,
            pitch(pluck),
            [0.13, 0.034, 0.032, 0.056, 0.028, 0.02][i],
            2,
            this.felt,
            0.025,
          )
        }
        if (melody[i]) {
          this.chime(this.music, t, melody[i], i % 3 === 0 ? 0.082 : 0.059, globe ? 2.8 : 2.15)
          if (globe && !i) this.chime(this.music, t + 0.052, melody[i] + 12, 0.024, 1.7)
        }
      }
      this.beat = (this.beat + 1) % (score.length * 6)
      this.next += eighth
    }
  }

  organ(beat) {
    if (!this.ctx || this.settings.muted || !this.settings.effects || document.hidden) return
    const note = carol[beat % carol.length]
    const t = this.ctx.currentTime
    this.tone(this.effects, t, pitch(note), 0.11, 0.65, this.felt, 0.04)
    this.tone(this.effects, t, pitch(note + 12), 0.027, 0.48, this.felt, 0.03)
    if (beat % 3 === 0) this.tone(this.effects, t, pitch(note - 24), 0.1, 1.2, this.felt, 0.05)
  }

  play(name) {
    if (!this.ctx || this.settings.muted || !this.settings.effects || document.hidden) return
    const t = this.ctx.currentTime
    if (t - this.lastEffect.get(name) < (cooldown[name] ?? 0.055)) return
    this.lastEffect.set(name, t)
    const fx = this.effects
    const noise = (offset, hz, vol, length, attack) => {
      const src = this.ctx.createBufferSource()
      src.buffer = this.noise
      const filter = this.ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = hz
      src.connect(filter).connect(this.envelope(fx, t + offset, attack, length, vol))
      src.start(t + offset, Math.random(), length)
    }
    // A pair of lighter coin sounds distinguishes a trade from a gift.
    if (name === 'gift' && this.settings.scene === 'bakery') {
      noise(0, 920, 0.11, 0.13, 0.009)
      this.chime(fx, t, 81, 0.087, 0.52)
      this.chime(fx, t + 0.079, 86, 0.091, 0.84)
      return
    }
    motifs[name]?.forEach((n, i) => this.chime(fx, t + 0.093 * i, n, 0.094, 1.55))
    switch (name) {
      case 'pet':
      case 'meow':
        this.cat(name, t)
        break
      case 'tap':
        this.tone(fx, t, 585, 0.084, 0.23, this.felt, 0.008, 490)
        break
      case 'open':
        this.tone(fx, t, pitch(69), 0.088, 0.54, this.felt, 0.014)
        this.chime(fx, t + 0.082, 76, 0.063, 0.79)
        break
      case 'whistle':
        // Two steam puffs, each with a slight rise as the pipes fill.
        for (const offset of [0, 0.21]) {
          const len = offset ? 0.88 : 0.46
          noise(offset, 1050, 0.16, len, 0.058)
          this.tone(fx, t + offset, 380, 0.116, len, this.felt, 0.061, 415)
          this.tone(fx, t + offset, 571, 0.069, len, undefined, 0.054, 621)
        }
        break
      case 'bump':
        noise(0, 330, 0.44, 0.4, 0.016)
        this.tone(fx, t, 178, 0.18, 0.41, this.felt, 0.011, 72)
        this.tone(fx, t + 0.12, 132, 0.13, 0.53, this.felt, 0.018, 84)
        break
      case 'board':
        this.tone(fx, t, 214, 0.11, 0.17, this.felt, 0.009, 147)
        this.chime(fx, t + 0.03, 74, 0.092, 0.61)
        this.chime(fx, t + 0.131, 81, 0.078, 0.8)
        break
      case 'unbox':
        // The lid lifts at 20% of the 2.1 s animation. Let the paper
        // rustle first, then bloom into an arpeggio with the light.
        noise(0, 910, 0.23, 0.4, 0.062)
        noise(0.2, 1510, 0.15, 0.29, 0.049)
        this.tone(fx, t + 0.39, 165, 0.15, 0.36, this.felt, 0.022, 428)
        ;[69, 74, 78, 81, 86].forEach((n, i) => this.chime(fx, t + 0.46 + i * 0.095, n, 0.11, 1.57))
        break
      case 'pickup':
        this.chime(fx, t, 81, 0.069, 0.48)
        this.chime(fx, t + 0.046, 86, 0.052, 0.38)
        break
      case 'ice':
        noise(0, 1960, 0.11, 0.18, 0.009)
        this.tone(fx, t, 1340, 0.048, 0.41, this.bell, 0.009, 976)
        this.tone(fx, t + 0.061, 912, 0.061, 0.52, this.bell, 0.011, 696)
        break
      case 'jump':
        noise(0, 540, 0.21, 0.38, 0.046)
        noise(0.046, 1260, 0.097, 0.33, 0.063)
        break
      case 'firework':
      case 'distant':
        this.voices[name] ??= this.firework(name === 'distant')
        this.voice(name, t)
        break
      case 'page':
        noise(0, 1900, 0.23, 0.23, 0.07)
        noise(0.084, 920, 0.18, 0.17, 0.036)
        break
      case 'wind':
        for (let i = 0; i < 6; i++) {
          noise(i * 0.069, 2030, 0.135, 0.08, 0.004)
          this.tone(fx, t + i * 0.069, 760 + 46 * i, 0.054, 0.082, this.bell)
        }
        break
      case 'candle':
        noise(0, 2300, 0.28, 0.43, 0.033)
        break
      case 'throw':
        noise(0, 710, 0.28, 0.4, 0.08)
        this.tone(fx, t, 780, 0.076, 0.42, undefined, 0.02, 205)
        break
      case 'roll':
        for (let i = 0; i < 5; i++) noise(0.125 * i, 570 + 150 * i, 0.095, 0.27, 0.056)
        break
      case 'pack':
        noise(0, 680, 0.24, 0.24, 0.012)
        this.tone(fx, t, 172, 0.14, 0.164, this.felt, 0.011, 84)
        this.chime(fx, t + 0.084, 86, 0.081, 0.65)
        break
      case 'lamp':
        noise(0, 2800, 0.11, 0.079, 0.003)
        this.chime(fx, t + 0.04, 91, 0.084, 0.61)
        break
      case 'snowman':
        this.tone(fx, t, 344, 0.11, 0.23, this.felt, 0.023, 571)
        this.tone(fx, t + 0.159, 515, 0.14, 0.39, this.felt, 0.033, 891)
        break
    }
  }

  dispose() {
    clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.visibility)
    this.lastEffect.clear()
    if (this.ctx) this.ctx.close().catch(() => {})
    this.ctx = null
  }
}
