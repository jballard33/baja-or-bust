// All loops, foley, and Baja radio stations are synthesized locally via Web Audio.
const unit = (x) => Math.min(1, Math.max(0, x))
const random = (min, max) => min + Math.random() * (max - min)
const tau = Math.PI * 2

export const STATIONS = [
  { id: 'off', label: 'Radio OFF', freq: 'OFF' },
  { id: 'surf', label: 'FM 91.5 · Surf Reverb', freq: '91.5 FM' },
  { id: 'sunset', label: 'FM 98.3 · Desert Sunset', freq: '98.3 FM' },
  { id: 'cumbia', label: 'AM 1040 · Mex-1 Cumbia', freq: '1040 AM' },
]

// A four-cylinder diesel fires twice a revolution. Bake a series of slightly
// different pressure pulses at 1500 rpm, then resample it with engine speed.
function makeMotor(ctx) {
  const period = Math.round(ctx.sampleRate / 50)
  const buffer = ctx.createBuffer(1, 64 * period, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let hit = 0; hit < 64; hit++) {
    const strength = [1, 0.79, 0.91, 0.73][hit % 4] * random(0.85, 1.15)
    const start = hit * period + Math.floor(random(0, period * 0.055))
    let air = 0
    for (let i = 0; i < period * 3; i++) {
      const t = i / period
      const attack = 1 - Math.exp(-35 * t)
      const decay = Math.exp(-2.2 * t)
      const firing = Math.sin(tau * (1.1 * t + 0.23 * attack))
      const knock = Math.sin(tau * 2.7 * t) + 0.5 * Math.sin(tau * 5.4 * t)
      air = air * 0.87 + random(-0.27, 0.27)
      data[(start + i) % data.length] += strength * attack * decay * (firing + 0.68 * knock * decay + air)
    }
  }
  return buffer
}

export class RoadAudio {
  constructor() {
    this.enabled = false
    this.station = 1 // Start tuned to FM 91.5 Surf Reverb once sound unlocks
    this.beatStep = 0
    this.nextBeat = 0
    this.visibility = () => {
      if (!this.ctx) return
      if (document.hidden || !this.enabled) this.ctx.suspend().catch(() => {})
      else this.ctx.resume().catch(() => {})
    }
  }

  setEnabled(enabled) {
    if (!enabled && !this.ctx) return
    if (!this.ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      this.ctx = new Audio()
      this.init()
      document.addEventListener('visibilitychange', this.visibility)
    }
    this.enabled = enabled
    this.visibility()
  }

  cycleStation() {
    this.station = (this.station + 1) % STATIONS.length
    this.beatStep = 0
    if (this.ctx) {
      this.nextBeat = this.ctx.currentTime + 0.08
      if (this.enabled) {
        // Brief analog radio tuning static burst!
        this.burst(0.11, 2400, 0.14)
        this.burst(0.08, 950, 0.09, 0.04)
      }
    }
    return STATIONS[this.station]
  }

  currentStation() {
    return STATIONS[this.station]
  }

  dispose() {
    if (!this.ctx) return
    document.removeEventListener('visibilitychange', this.visibility)
    this.enabled = false
    this.ctx.close().catch(() => {})
    this.ctx = null
  }

  init() {
    const ctx = this.ctx
    this.out = ctx.createGain()
    this.out.gain.value = 0.78
    const highpass = ctx.createBiquadFilter()
    highpass.type = 'highpass'
    highpass.frequency.value = 27
    highpass.Q.value = -3
    this.out.connect(highpass).connect(ctx.destination)

    // Warm spring-reverb bus for the Baja radio & coastal ambience.
    this.radioBus = ctx.createGain()
    this.radioBus.gain.value = 0.24
    const delay = ctx.createDelay(0.4)
    delay.delayTime.value = 0.145
    const fb = ctx.createGain()
    fb.gain.value = 0.34
    const verbFilter = ctx.createBiquadFilter()
    verbFilter.type = 'bandpass'
    verbFilter.frequency.value = 1650
    verbFilter.Q.value = 0.65
    this.radioBus.connect(this.out)
    this.radioBus.connect(delay).connect(verbFilter).connect(fb).connect(delay)
    verbFilter.connect(this.out)

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1)

    this.motor = this.loop('lowpass', 530, 0, makeMotor(ctx))
    this.intake = this.loop('bandpass', 190, 0.09)
    this.tires = this.loop('bandpass', 470, -0.09)
    this.wind = this.loop('lowpass', 290, 0.25)
    this.swell = this.loop('lowpass', 540, -0.5)
    this.foam = this.loop('bandpass', 1750, -0.24)
    this.barrel = this.loop('bandpass', 240, 0)
    this.fire = this.loop('bandpass', 990, 0.38)
    this.sizzle = this.loop('bandpass', 4200, 0.12)
    this.nextBird = random(5, 13)
    this.nextFire = this.nextStone = this.nextSizzle = this.nextMix = 0
    this.nextBeat = ctx.currentTime + 0.15
  }

  loop(type, frequency, pan, buffer = this.noise) {
    const ctx = this.ctx
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = type === 'bandpass' ? 0.9 : -2
    const gain = ctx.createGain()
    gain.gain.value = 0
    const position = ctx.createStereoPanner()
    position.pan.value = pan
    source.connect(filter).connect(gain).connect(position).connect(this.out)
    source.start(0, random(0, buffer.duration))
    return { level: gain.gain, pitch: source.playbackRate, cutoff: filter.frequency }
  }

  // Synthesized Baja radio step sequencer (zero external MP3 bloat, crisp retro vibe).
  stepRadio(t) {
    if (this.station === 0 || !this.radioBus) return
    const id = STATIONS[this.station].id
    const stepDur = id === 'surf' ? 0.175 : id === 'cumbia' ? 0.215 : 0.34
    if (t < this.nextBeat) return
    this.nextBeat = t + stepDur
    const s = this.beatStep++ % 16

    const pluck = (hz, dur, vol, type = 'triangle', cutoff = 2200) => {
      if (!hz) return
      const osc = this.ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(hz, t)
      const filt = this.ctx.createBiquadFilter()
      filt.type = 'lowpass'
      filt.frequency.setValueAtTime(cutoff, t)
      filt.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.25), t + dur)
      const amp = this.ctx.createGain()
      amp.gain.setValueAtTime(0.0001, t)
      amp.gain.linearRampToValueAtTime(vol, t + 0.009)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      osc.connect(filt).connect(amp).connect(this.radioBus)
      osc.start(t)
      osc.stop(t + dur + 0.02)
    }

    if (id === 'surf') {
      // FM 91.5 Surf Reverb: E Phrygian surf guitar riff + walking bass + crisp backbeat.
      const riff = [330, 0, 349, 415, 440, 0, 494, 415, 330, 349, 415, 440, 494, 440, 415, 349]
      const bass = [82.4, 0, 82.4, 0, 98, 0, 110, 0, 82.4, 0, 82.4, 0, 123.5, 0, 110, 98]
      pluck(riff[s], 0.24, 0.22, 'sawtooth', 2600)
      pluck(bass[s], 0.22, 0.26, 'triangle', 420)
      if (s % 4 === 0) this.note(105, 42, 0.11, 0.055) // Kick
      if (s % 4 === 2) this.burst(0.08, 1950, 0.045) // Snare
      if (s % 2 === 1) this.burst(0.03, 6200, 0.018) // Hi-hat
    } else if (id === 'sunset') {
      // FM 98.3 Desert Sunset: warm chill Baja Rhodes chords & lazy groove.
      const chords = [
        [261.6, 329.6, 392, 493.9], // Cmaj7
        [220, 261.6, 329.6, 392], // Am7
        [174.6, 220, 261.6, 329.6], // Fmaj7
        [196, 246.9, 293.7, 349.2], // G7
      ]
      if (s % 4 === 0) {
        const ch = chords[Math.floor(s / 4) % 4]
        ch.forEach((hz) => pluck(hz, 0.95, 0.11, 'sine', 1400))
      }
      if (s % 4 === 2) pluck(chords[Math.floor(s / 4) % 4][3] * 1.5, 0.36, 0.08, 'triangle', 1600)
      if (s % 8 === 0 || s % 8 === 5) this.note(90, 40, 0.12, 0.045)
      if (s % 4 === 2) this.burst(0.04, 4800, 0.014)
    } else if (id === 'cumbia') {
      // AM 1040 Mex-1 Cumbia: bouncy bass + güiro + festive coastal horn riff!
      const bass = [110, 0, 165, 131, 110, 0, 165, 131, 146.8, 0, 220, 174.6, 130.8, 0, 196, 165]
      const lead = [440, 0, 523.3, 659.3, 587.3, 0, 523.3, 440, 587.3, 0, 659.3, 587.3, 523.3, 493.9, 440, 0]
      pluck(bass[s], 0.2, 0.28, 'triangle', 520)
      pluck(lead[s], 0.21, 0.18, 'square', 1750)
      // Classic güiro rhythmic scrape!
      if (s % 2 === 0) this.burst(0.06, 5200, 0.025)
      if (s % 4 === 3) this.burst(0.035, 6800, 0.02)
      if (s % 4 === 0) this.note(115, 48, 0.09, 0.05)
    }
  }

  update({ speed = 0, rpm = 800, throttle = 0, surface = 'asphalt', coast = 0, mode = 'drive', tube = 0 }) {
    if (!this.enabled || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    this.stepRadio(t)
    if (t < this.nextMix) return
    this.nextMix = t + 1 / 40
    const set = (param, value, smoothing = 0.085) => param.setTargetAtTime(value, t, smoothing)

    const driving = mode === 'drive'
    const cooking = mode === 'cook'
    const surfing = mode === 'surf'
    const motion = driving ? unit(Math.abs(speed) / 36) : 0
    const load = unit(throttle)
    const rev = unit((rpm - 800) / 3700)
    const idle = 1 + (1 - rev) * (0.011 * Math.sin(t * 11) + 0.006 * Math.sin(t * 17))
    set(this.motor.pitch, (Math.max(740, rpm) / 1500) * idle, 0.055)
    set(this.motor.cutoff, 360 + load * 830 + rev * 330)
    set(this.motor.level, driving ? 0.13 + 0.14 * load + 0.045 * rev : 0, 0.12)
    set(this.intake.cutoff, 180 + rev * 410)
    set(this.intake.level, driving ? 0.04 + 0.23 * load + 0.07 * rev : 0)

    const dirt = surface === 'dirt'
    const sand = surface === 'sand'
    const roll = Math.sqrt(motion)
    const texture = 1 + 0.09 * Math.sin(t * 13.5) + 0.06 * Math.sin(t * 24)
    set(this.tires.cutoff, (dirt ? 310 : sand ? 760 : 485) + motion * 570)
    set(this.tires.level, roll * (dirt ? 0.35 * texture : sand ? 0.18 : 0.21))
    if (motion > 0.035 && dirt && t > this.nextStone) {
      this.burst(0.065, random(420, 1350), roll * random(0.06, 0.17))
      this.nextStone = t + random(0.035, 0.17) / roll
    }
    set(this.wind.cutoff, 280 + 280 * motion)
    set(this.wind.level, 0.048 + 0.27 * motion + 0.014 * Math.sin(t * 0.71), 0.25)

    // Richer ocean surf swell, foam wash & hollow barrel roar while surfing!
    const shore = surfing ? 1.85 : unit(coast) * (driving ? 0.78 : 1.08)
    const phase = t * 0.94 + Math.sin(t * 0.38) * 0.64
    const wave = 0.5 + 0.5 * Math.sin(phase)
    const spray = 0.5 + 0.5 * Math.sin(phase - 0.8)
    set(this.swell.level, shore * (0.1 + 0.26 * wave), 0.28)
    set(this.foam.level, shore * (0.028 + 0.11 * spray * spray), 0.18)
    set(this.foam.cutoff, 980 + spray * 1240)
    set(this.barrel.level, surfing ? unit(tube) * 0.34 : 0, 0.12)
    set(this.barrel.cutoff, 190 + unit(tube) * 260)

    if (t > this.nextBird && shore > 0.32 && motion < 0.46) {
      const pitch = random(830, 1190)
      this.note(pitch, pitch * 0.59, 0.44, 0.014, 0, 0.09)
      this.note(pitch * 0.89, pitch * 0.64, 0.32, 0.01, 0.48, 0.07)
      this.nextBird = t + random(12, 30)
    }

    // Campfire crackle & continuous cast-iron skillet sizzle!
    set(this.fire.level, mode === 'camp' ? 0.095 * texture : 0)
    if (mode === 'camp' && t > this.nextFire) {
      this.burst(random(0.02, 0.1), random(640, 3900), random(0.04, 0.18))
      this.nextFire = t + random(0.035, 0.61)
    }
    set(this.sizzle.level, cooking ? 0.125 * texture : 0, 0.15)
    if (cooking && t > this.nextSizzle) {
      this.burst(random(0.018, 0.065), random(3200, 6800), random(0.035, 0.11))
      this.nextSizzle = t + random(0.05, 0.24)
    }
  }

  envelope(source, input, duration, level, delay, attack) {
    const start = this.ctx.currentTime + delay
    const amp = this.ctx.createGain()
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(level, start + attack)
    amp.gain.exponentialRampToValueAtTime(0.00001, start + duration)
    input.connect(amp).connect(this.out)
    source.start(start)
    source.stop(start + duration)
  }

  note(from, to, duration, level, delay = 0, attack = 0.008, type = 'sine') {
    const osc = this.ctx.createOscillator()
    osc.type = type
    const start = this.ctx.currentTime + delay
    osc.frequency.setValueAtTime(from, start)
    osc.frequency.exponentialRampToValueAtTime(to, start + duration * 0.75)
    this.envelope(osc, osc, duration, level, delay, attack)
  }

  burst(duration, frequency, level, delay = 0, attack = 0.003) {
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.7
    source.connect(filter)
    this.envelope(source, filter, duration, level, delay, attack)
  }

  moo(delay = 0, vol = 0.2) {
    const start = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(148, start)
    osc.frequency.exponentialRampToValueAtTime(122, start + 0.34)
    osc.frequency.exponentialRampToValueAtTime(92, start + 0.78)
    const formant = this.ctx.createBiquadFilter()
    formant.type = 'bandpass'
    formant.frequency.setValueAtTime(420, start)
    formant.frequency.exponentialRampToValueAtTime(260, start + 0.7)
    formant.Q.value = 3.2
    osc.connect(formant)
    this.envelope(osc, formant, 0.82, vol, delay, 0.07)
  }

  honk(reply) {
    if (!this.enabled || document.hidden || !this.ctx) return
    // Paired horns, then a short answer from a different register.
    const toot = (pitch, delay, duration, volume) => {
      for (const ratio of [1, 1.234]) {
        const hz = pitch * ratio
        this.note(hz * 1.02, hz * .99, duration, volume, delay, .026, 'sawtooth')
        this.note(hz, hz * .99, duration, volume, delay, .035)
      }
    }
    toot(386, 0, .39, .086)
    if (reply === 'cow') this.moo(.23, .28)
    else if (reply) {
      const pitch = { sedan: 497, colectivo: 332, pickup: 291, vocho: 569 }[reply]
      toot(pitch, .2, .25, .061)
      toot(pitch * .943, .42, .35, .066)
    }
  }

  cue(name) {
    if (!this.enabled || document.hidden || !this.ctx) return
    switch (name) {
      case 'click':
        this.note(740, 460, 0.07, 0.072)
        break
      case 'pickup':
        this.note(660, 660, 0.26, 0.088)
        this.note(988, 988, 0.37, 0.076, 0.08)
        break
      case 'error':
        this.note(330, 300, 0.16, 0.088)
        this.note(220, 183, 0.32, 0.082, 0.11)
        break
      case 'success':
        ;[392, 494, 587, 784].forEach((hz, i) => this.note(hz, hz, 0.62, 0.094, i * 0.09))
        break
      case 'splash':
        this.burst(0.85, 410, 0.56, 0, 0.035)
        this.burst(1.18, 1950, 0.26, 0.07, 0.085)
        break
      case 'flip':
        this.burst(0.28, 4600, 0.22, 0, 0.015)
        this.note(520, 760, 0.14, 0.055)
        break
      case 'air':
        this.burst(0.45, 1100, 0.24, 0, 0.04)
        this.note(380, 680, 0.26, 0.065)
        break
      case 'spit':
        this.burst(0.75, 1600, 0.38, 0, 0.02)
        ;[523, 659, 784, 1046].forEach((hz, i) => this.note(hz, hz, 0.45, 0.08, i * 0.06))
        break
      case 'cow':
        // Dramatic Mex-1 cow impact + startled moo!
        this.note(115, 42, 0.32, 0.3)
        this.burst(0.26, 310, 0.65)
        this.moo(0.08, 0.26)
        break
      case 'cow-dodge':
        // Quick dual-tone overland horn + startled roadside moo!
        this.note(440, 438, 0.22, 0.12, 0, 0.01, 'sawtooth')
        this.note(554, 550, 0.22, 0.11, 0, 0.01, 'sawtooth')
        this.moo(0.16, 0.16)
        break
      case 'bump':
        this.note(117, 43, 0.29, 0.28)
        this.burst(0.22, 320, 0.61)
        this.burst(0.16, 880, 0.17, 0.088)
        break
    }
  }
}
