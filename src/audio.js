// Synthesized studio-grade Web Audio engine: Khruangbin-inspired Baja vinyl radio
// (spring-reverb Stratocaster, flatwound Jazz bass, dusty swung drums) + organic foley.
const unit = (x) => Math.min(1, Math.max(0, x))
const random = (min, max) => min + Math.random() * (max - min)
const tau = Math.PI * 2

export const STATIONS = [
  { id: 'off', label: 'Radio OFF', freq: 'OFF' },
  { id: 'surf', label: 'FM 91.5 · Baja Sun', freq: '91.5 FM' },
  { id: 'sunset', label: 'FM 98.3 · Con Todo Baja', freq: '98.3 FM' },
  { id: 'cumbia', label: 'AM 1040 · Cumbia Rebajada', freq: '1040 AM' },
]

// MIDI note number to Hz helper for clean musical phrasing.
const midi = (n) => 440 * 2 ** ((n - 69) / 12)

// Four-cylinder overland diesel pulse loop (warm, low-end rumble).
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
      data[(start + i) % data.length] += strength * attack * decay * (firing + 0.62 * knock * decay + air)
    }
  }
  return buffer
}

// Warm 1/f pink noise for natural ocean swell, desert wind, and vinyl tape hiss.
function makePinkNoise(ctx, seconds = 4) {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const out = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
    b6 = w * 0.115926
  }
  return buf
}

// Stereo Fender-style vintage spring reverb tank impulse response (2.3s lush tail).
function makeSpringIR(ctx) {
  const sr = ctx.sampleRate
  const len = Math.floor(sr * 2.3)
  const ir = ctx.createBuffer(2, len, sr)
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const t = i / sr
      const env = Math.exp(-t * 2.45) * (1 - Math.exp(-t * 48))
      // Subtle metallic spring-coil drip reflections in the first 160 ms.
      const drip =
        t < 0.16 ? 0.35 * Math.sin(t * (2150 + ch * 170) * Math.exp(-t * 7)) * Math.exp(-t * 14) : 0
      const raw = (Math.random() * 2 - 1) * env + drip
      lp = lp * 0.72 + raw * 0.28
      data[i] = lp * 0.85
    }
  }
  return ir
}

// Soft asymmetric tube-amp saturation curve for warm guitar harmonics.
function makeTubeCurve(drive = 2.1) {
  const n = 512
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1
    curve[i] = Math.tanh((x + 0.08 * x * x) * drive) / Math.tanh(drive)
  }
  return curve
}

// ---------------------------------------------------------------------------
// 128-step (8-bar A/B) Khruangbin-inspired Baja vinyl arrangements.
// Each guitar entry is [midiNote, durationSteps, optionalSlideFromMidi, vel]
// Each bass entry is [midiNote, durationSteps, vel]
// Each chord entry is [midiNotes[], durationSteps, vel]
// ---------------------------------------------------------------------------
const TRACKS = {
  // FM 91.5 · Baja Sun — 94 BPM D Dorian (Texas Sun / August 10 pocket: Dm9 -> G13 -> Dm9 -> Am7)
  surf: {
    bpm: 94,
    swing: 0.088,
    // Deep, hypnotic Laura Lee flatwound Jazz bass (4-bar loop, locked into the pocket)
    bass: {
      0: [38, 3, 0.92], 6: [38, 2, 0.72], 10: [41, 2, 0.78], 12: [45, 3, 0.84],
      16: [43, 3, 0.9], 22: [43, 2, 0.74], 26: [47, 2, 0.78], 30: [45, 2, 0.72],
      32: [38, 3, 0.92], 38: [38, 2, 0.72], 42: [41, 2, 0.8], 44: [45, 3, 0.86],
      48: [45, 3, 0.88], 54: [43, 2, 0.78], 58: [41, 2, 0.8], 62: [36, 2, 0.72],
    },
    // Section A (bars 1-4): spacious, reverb-drenched Stratocaster call phrases with slides
    guitarA: {
      0: [62, 5, 60, 0.72], 8: [65, 3, 0, 0.66], 11: [67, 4, 65, 0.76],
      18: [69, 6, 67, 0.78], 26: [67, 2, 0, 0.58], 28: [64, 4, 65, 0.64],
      36: [62, 3, 0, 0.62], 40: [69, 4, 67, 0.76], 44: [72, 5, 70, 0.8],
      52: [69, 3, 0, 0.66], 56: [67, 4, 69, 0.7], 60: [64, 4, 0, 0.62],
    },
    // Section B (bars 5-8): higher octave Khruangbin answer with soulful breathing room
    guitarB: {
      2: [74, 6, 72, 0.76], 10: [72, 3, 0, 0.64], 14: [69, 4, 71, 0.72],
      20: [71, 5, 69, 0.76], 28: [69, 4, 0, 0.64],
      34: [74, 4, 72, 0.74], 40: [76, 5, 74, 0.8], 46: [74, 3, 0, 0.66],
      50: [72, 4, 74, 0.72], 56: [69, 6, 67, 0.74],
    },
    // Lush rolled guitar voicings locked to Dm9 -> G13 -> Dm9 -> Am7
    chords: {
      4: [[57, 60, 64, 65], 7, 0.22], // Dm9
      20: [[53, 57, 59, 64], 7, 0.21], // G13
      36: [[57, 60, 64, 65], 7, 0.22], // Dm9
      52: [[55, 60, 64, 67], 7, 0.21], // Am7
    },
    kick: [0, 10, 16, 26, 32, 42, 48, 58, 62],
    snare: [4, 12, 20, 28, 36, 44, 52, 60],
    ghostSnare: [7, 15, 23, 39, 55],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    conga: [6, 14],
  },

  // FM 98.3 · Con Todo Baja — 86 BPM E Minor / Phrygian Sunset (Maria También / White Gloves)
  sunset: {
    bpm: 86,
    swing: 0.095,
    bass: {
      0: [40, 4, 0.9], 8: [40, 2, 0.72], 12: [43, 3, 0.8],
      16: [45, 4, 0.88], 24: [43, 3, 0.78], 28: [40, 3, 0.76],
      32: [38, 4, 0.88], 40: [40, 2, 0.72], 44: [42, 3, 0.8],
      48: [47, 4, 0.88], 56: [45, 3, 0.76], 60: [42, 3, 0.74],
    },
    // Section A: sultry E harmonic-minor / Phrygian Strat phrasing with half-step slides
    guitarA: {
      2: [64, 5, 62, 0.7], 10: [67, 4, 0, 0.68], 14: [71, 6, 69, 0.76],
      22: [72, 4, 71, 0.74], 26: [71, 5, 0, 0.68],
      34: [69, 4, 67, 0.68], 40: [67, 3, 0, 0.64], 44: [64, 5, 65, 0.74],
      52: [63, 4, 64, 0.72], 56: [64, 7, 62, 0.76],
    },
    // Section B: hypnotic desert-twilight echo phrases up the neck
    guitarB: {
      0: [76, 5, 74, 0.74], 8: [74, 4, 76, 0.68], 12: [71, 5, 0, 0.72],
      20: [72, 5, 71, 0.76], 28: [69, 4, 0, 0.66],
      36: [71, 4, 69, 0.7], 42: [67, 5, 69, 0.68],
      48: [75, 5, 76, 0.76], 54: [71, 4, 0, 0.68], 58: [76, 6, 74, 0.78],
    },
    chords: {
      0: [[55, 59, 62, 66], 14, 0.28], // Em9
      16: [[55, 60, 64, 67], 14, 0.26], // Am7
      32: [[54, 57, 59, 62], 14, 0.26], // D6
      48: [[54, 57, 60, 63], 14, 0.25], // B7b9
    },
    kick: [0, 6, 16, 22, 32, 38, 48, 54],
    snare: [8, 24, 40, 56],
    rim: [4, 12, 20, 28, 36, 44, 52, 60],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    conga: [10, 14],
  },

  // AM 1040 · Cumbia Rebajada — 82 BPM A Minor (hypnotic slowed psych-cumbia dub)
  cumbia: {
    bpm: 82,
    swing: 0.05,
    // Iconic cumbia tumbao bass (root -> 5th -> 3rd) across Am -> G -> F -> E7
    bass: {
      0: [45, 3, 0.92], 6: [40, 2, 0.8], 8: [48, 3, 0.84], 14: [40, 2, 0.76],
      16: [43, 3, 0.9], 22: [38, 2, 0.78], 24: [47, 3, 0.82], 30: [38, 2, 0.74],
      32: [41, 3, 0.9], 38: [36, 2, 0.78], 40: [45, 3, 0.82], 46: [36, 2, 0.74],
      48: [40, 3, 0.9], 54: [44, 2, 0.82], 56: [47, 3, 0.84], 62: [44, 2, 0.76],
    },
    // Section A: dreamy reverb-drenched psych-cumbia Strat melody
    guitarA: {
      0: [69, 4, 67, 0.74], 6: [72, 3, 0, 0.72], 10: [76, 5, 74, 0.78],
      18: [74, 4, 0, 0.7], 24: [71, 5, 72, 0.72],
      32: [69, 4, 0, 0.7], 38: [72, 4, 69, 0.74], 44: [69, 4, 0, 0.68],
      48: [68, 5, 69, 0.76], 56: [71, 4, 68, 0.72], 60: [69, 4, 0, 0.7],
    },
    // Section B: spacious dub guitar answer with echoing space
    guitarB: {
      4: [76, 5, 74, 0.76], 12: [72, 4, 0, 0.7],
      20: [74, 5, 76, 0.74], 28: [71, 4, 0, 0.68],
      36: [72, 5, 71, 0.74], 44: [69, 4, 0, 0.68],
      50: [76, 4, 75, 0.76], 56: [74, 3, 0, 0.7], 60: [71, 5, 68, 0.74],
    },
    chords: {
      4: [[57, 60, 64], 3, 0.25], 12: [[57, 60, 64], 3, 0.23],
      20: [[55, 59, 62], 3, 0.24], 28: [[55, 59, 62], 3, 0.22],
      36: [[53, 57, 60], 3, 0.24], 44: [[53, 57, 60], 3, 0.22],
      52: [[52, 56, 59], 3, 0.25], 60: [[52, 56, 59], 3, 0.23],
    },
    kick: [0, 8, 16, 24, 32, 40, 48, 56],
    rim: [4, 12, 20, 28, 36, 44, 52, 60],
    guiro: [0, 3, 4, 7, 8, 11, 12, 15],
    conga: [6, 10, 14],
  },
}

export class RoadAudio {
  constructor() {
    this.enabled = false
    this.station = 1 // Start tuned to FM 91.5 · Baja Sun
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
      this.nextBeat = this.ctx.currentTime + 0.12
      if (this.enabled) {
        // Warm analog FM tuner static sweep (short & tactile)
        this.burst(0.09, 2100, 0.085, 0, 0.008, true)
        this.burst(0.07, 1100, 0.06, 0.04, 0.006, true)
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
    this.out.gain.value = 0.82

    // Master warm tape compressor + sub-rumble cleanup.
    const highpass = ctx.createBiquadFilter()
    highpass.type = 'highpass'
    highpass.frequency.value = 28
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.knee.value = 18
    comp.ratio.value = 3
    comp.attack.value = 0.014
    comp.release.value = 0.18
    this.out.connect(highpass).connect(comp).connect(ctx.destination)

    // Music master bus (sits warmly behind driving & ocean ambience).
    this.musicBus = ctx.createGain()
    this.musicBus.gain.value = 0.34
    this.musicBus.connect(this.out)

    // Guitar tube-amp preamp + single-coil voicing + speaker cabinet + Fender spring reverb + tape echo!
    this.guitarIn = ctx.createGain()
    this.guitarIn.gain.value = 0.9
    const stratBody = ctx.createBiquadFilter()
    stratBody.type = 'peaking'
    stratBody.frequency.value = 1120
    stratBody.Q.value = 1.1
    stratBody.gain.value = 3.2
    const tube = ctx.createWaveShaper()
    tube.curve = makeTubeCurve(2.0)
    tube.oversample = '2x'
    const cab = ctx.createBiquadFilter()
    cab.type = 'lowpass'
    cab.frequency.value = 3350
    cab.Q.value = 0.7

    // Spring reverb tank (wet + dry blend = liquid Mark Speer tone!).
    const springIR = makeSpringIR(ctx)
    const spring = ctx.createConvolver()
    spring.buffer = springIR
    const springWet = ctx.createGain()
    springWet.gain.value = 0.62
    const springDry = ctx.createGain()
    springDry.gain.value = 0.56

    // Analog dub tape slapback echo.
    const tapeDelay = ctx.createDelay(0.6)
    tapeDelay.delayTime.value = 0.31
    const tapeFb = ctx.createGain()
    tapeFb.gain.value = 0.28
    const tapeFilt = ctx.createBiquadFilter()
    tapeFilt.type = 'lowpass'
    tapeFilt.frequency.value = 1550
    const tapeSend = ctx.createGain()
    tapeSend.gain.value = 0.28

    this.guitarIn.connect(stratBody).connect(tube).connect(cab)
    cab.connect(springDry).connect(this.musicBus)
    cab.connect(spring).connect(springWet).connect(this.musicBus)
    cab.connect(tapeSend).connect(tapeDelay).connect(tapeFilt)
    tapeFilt.connect(tapeFb).connect(tapeDelay)
    tapeFilt.connect(this.musicBus)

    // Independent cue reverb bus -> this.out so gameplay Strat cues still ring warmly even when Radio is OFF!
    this.cueGuitar = ctx.createGain()
    this.cueGuitar.gain.value = 0.52
    const cueCab = ctx.createBiquadFilter()
    cueCab.type = 'lowpass'
    cueCab.frequency.value = 3400
    cueCab.Q.value = 0.7
    const cueSpring = ctx.createConvolver()
    cueSpring.buffer = springIR
    const cueDry = ctx.createGain()
    cueDry.gain.value = 0.58
    const cueWet = ctx.createGain()
    cueWet.gain.value = 0.56
    this.cueGuitar.connect(cueCab)
    cueCab.connect(cueDry).connect(this.out)
    cueCab.connect(cueSpring).connect(cueWet).connect(this.out)

    // Generate both white noise (crisp snares/sizzle) and natural pink noise (ocean/wind/tires/vinyl).
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1)
    this.pink = makePinkNoise(ctx, 4)

    this.motor = this.loop('lowpass', 500, 0, makeMotor(ctx))
    this.intake = this.loop('bandpass', 185, 0.08, this.pink)
    this.tires = this.loop('bandpass', 440, -0.08, this.pink)
    this.wind = this.loop('lowpass', 260, 0.22, this.pink)
    this.swell = this.loop('lowpass', 460, -0.46, this.pink)
    this.foam = this.loop('bandpass', 1550, -0.22, this.pink)
    this.barrel = this.loop('bandpass', 220, 0, this.pink)
    this.fire = this.loop('bandpass', 920, 0.35, this.pink)
    this.sizzle = this.loop('bandpass', 4400, 0.12, this.noise)
    this.vinyl = this.loop('bandpass', 2400, 0, this.pink)
    this.nextBird = random(7, 16)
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
    filter.Q.value = type === 'bandpass' ? 0.85 : -2
    const gain = ctx.createGain()
    gain.gain.value = 0
    const position = ctx.createStereoPanner()
    position.pan.value = pan
    source.connect(filter).connect(gain).connect(position).connect(this.out)
    source.start(0, random(0, buffer.duration))
    return { level: gain.gain, pitch: source.playbackRate, cutoff: filter.frequency }
  }

  // --- Khruangbin-grade Analog Instruments ---

  // Mark Speer-style Fender Stratocaster pluck with pitch slide, vibrato & spring reverb.
  playStrat(hz, t, dur, vol = 0.22, slideFromHz = 0, bus = this.guitarIn) {
    const ctx = this.ctx
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(vol, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(vol * 0.42, t + Math.min(0.18, dur * 0.4))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.14)

    const filt = ctx.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.setValueAtTime(4200, t)
    filt.frequency.exponentialRampToValueAtTime(980, t + Math.min(0.45, dur))
    filt.Q.value = 1.4
    filt.connect(gain).connect(bus)

    // Warm neck/middle single-coil harmonic blend.
    const o1 = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    o1.type = 'triangle'
    o2.type = 'sawtooth'
    const o2Gain = ctx.createGain()
    o2Gain.gain.value = 0.28

    const startHz = slideFromHz || hz
    o1.frequency.setValueAtTime(startHz, t)
    o2.frequency.setValueAtTime(startHz * 1.002, t)
    if (slideFromHz) {
      o1.frequency.exponentialRampToValueAtTime(hz, t + 0.085)
      o2.frequency.exponentialRampToValueAtTime(hz * 1.002, t + 0.085)
    }

    // Gentle hand vibrato on sustained notes!
    if (dur > 0.35) {
      const vib = ctx.createOscillator()
      const vibGain = ctx.createGain()
      vib.frequency.value = 5.1
      vibGain.gain.setValueAtTime(0, t)
      vibGain.gain.linearRampToValueAtTime(hz * 0.006, t + 0.24)
      vib.connect(vibGain)
      vibGain.connect(o1.frequency)
      vibGain.connect(o2.frequency)
      vib.start(t)
      vib.stop(t + dur + 0.16)
    }

    o1.connect(filt)
    o2.connect(o2Gain).connect(filt)
    o1.start(t)
    o2.start(t)
    o1.stop(t + dur + 0.16)
    o2.stop(t + dur + 0.16)

    // Subtle 8 ms plectrum pick transient.
    const pick = ctx.createBufferSource()
    pick.buffer = this.noise
    const pf = ctx.createBiquadFilter()
    pf.type = 'bandpass'
    pf.frequency.value = 2750
    pf.Q.value = 1.5
    const pg = ctx.createGain()
    pg.gain.setValueAtTime(vol * 0.22, t)
    pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.014)
    pick.connect(pf).connect(pg).connect(bus)
    pick.start(t, random(0, 2))
    pick.stop(t + 0.018)
  }

  // Laura Lee flatwound Fender Jazz bass (deep, round, woody pocket tone).
  playBass(hz, t, dur, vol = 0.42, bus = this.musicBus) {
    const ctx = this.ctx
    const sub = ctx.createOscillator()
    const body = ctx.createOscillator()
    sub.type = 'sine'
    body.type = 'triangle'
    sub.frequency.setValueAtTime(hz, t)
    body.frequency.setValueAtTime(hz, t)

    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(450, t)
    lp.frequency.exponentialRampToValueAtTime(155, t + Math.min(0.24, Math.max(0.05, dur)))

    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(vol, t + 0.012)
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.65), t + Math.max(0.04, dur * 0.72))
    amp.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.06, dur) + 0.06)

    const bodyGain = ctx.createGain()
    bodyGain.gain.value = 0.45
    sub.connect(lp)
    body.connect(bodyGain).connect(lp)
    lp.connect(amp).connect(bus)
    sub.start(t)
    body.start(t)
    sub.stop(t + Math.max(0.06, dur) + 0.08)
    body.stop(t + Math.max(0.06, dur) + 0.08)
  }

  // Warm lush Rhodes / brushed chord bed.
  playChord(notes, t, dur, vol = 0.14) {
    notes.forEach((n, idx) => {
      this.playStrat(midi(n), t + idx * 0.022, dur, vol * 0.55, 0, this.guitarIn)
    })
  }

  // Dry, tight vintage Ludwig pocket drums (DJ Johnson style).
  playKick(t, vol = 0.48) {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(128, t)
    osc.frequency.exponentialRampToValueAtTime(49, t + 0.075)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    osc.connect(amp).connect(this.musicBus)
    osc.start(t)
    osc.stop(t + 0.24)
    // Soft felt beater thump
    this.drumNoise(t, 0.02, 240, 0.8, vol * 0.22)
  }

  playSnare(t, vol = 0.22) {
    const ctx = this.ctx
    const shell = ctx.createOscillator()
    shell.type = 'triangle'
    shell.frequency.setValueAtTime(192, t)
    shell.frequency.exponentialRampToValueAtTime(132, t + 0.055)
    const sa = ctx.createGain()
    sa.gain.setValueAtTime(vol * 0.65, t)
    sa.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    shell.connect(sa).connect(this.musicBus)
    shell.start(t)
    shell.stop(t + 0.1)
    this.drumNoise(t, 0.13, 2350, 0.85, vol * 0.95)
  }

  playRim(t, vol = 0.13) {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(460, t)
    osc.frequency.exponentialRampToValueAtTime(290, t + 0.022)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.032)
    osc.connect(amp).connect(this.musicBus)
    osc.start(t)
    osc.stop(t + 0.036)
    this.drumNoise(t, 0.025, 1950, 2.2, vol * 0.55)
  }

  playConga(t, high = false, vol = 0.18) {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    const base = high ? 285 : 198
    osc.frequency.setValueAtTime(base * 1.18, t)
    osc.frequency.exponentialRampToValueAtTime(base, t + 0.045)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
    osc.connect(amp).connect(this.musicBus)
    osc.start(t)
    osc.stop(t + 0.18)
  }

  drumNoise(t, dur, freq, q, vol) {
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const filt = ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.value = freq
    filt.Q.value = q
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filt).connect(amp).connect(this.musicBus)
    src.start(t, random(0, 2.5))
    src.stop(t + dur + 0.01)
  }

  // Swung 128-step (8-bar A/B) vinyl groove sequencer with subtle human feel.
  stepRadio(now) {
    if (this.station === 0 || !this.musicBus) return
    const track = TRACKS[STATIONS[this.station].id]
    if (!track) return
    const sixteenth = 60 / track.bpm / 4
    // Schedule up to 100 ms ahead for rock-solid zero-jitter groove timing!
    while (this.nextBeat < now + 0.1) {
      const s128 = this.beatStep % 128
      const s64 = s128 % 64
      const s16 = s64 % 16
      const sectionB = s128 >= 64
      const swingOffset = s64 % 2 === 1 ? sixteenth * track.swing : 0
      const t = this.nextBeat + swingOffset

      const b = track.bass[s64]
      if (b) this.playBass(midi(b[0]), t, b[1] * sixteenth * 0.92, b[2] * 0.44 * random(0.95, 1.04))

      const leadMap = sectionB ? track.guitarB : track.guitarA
      const g = leadMap?.[s64]
      if (g) {
        const slideFrom = g[2] ? midi(g[2]) : 0
        const humanT = t + random(0, 0.007)
        this.playStrat(midi(g[0]), humanT, g[1] * sixteenth * 1.18, g[3] * 0.25 * random(0.93, 1.06), slideFrom)
      }

      const ch = track.chords?.[s64]
      if (ch) this.playChord(ch[0], t + random(0, 0.006), ch[1] * sixteenth, ch[2] * random(0.92, 1.06))

      if (track.kick?.includes(s64)) this.playKick(t, 0.44 * random(0.95, 1.04))
      if (track.snare?.includes(s64)) this.playSnare(t + random(0, 0.004), 0.2 * random(0.92, 1.06))
      if (track.ghostSnare?.includes(s64)) this.playSnare(t + random(0, 0.006), 0.072 * random(0.88, 1.08))
      if (track.rim?.includes(s64)) this.playRim(t + random(0, 0.004), 0.12 * random(0.92, 1.06))
      if (track.hat?.includes(s16)) {
        const accent = (s16 % 4 === 0 ? 0.066 : 0.036) * random(0.9, 1.08)
        this.drumNoise(t, 0.038, 6900, 1.4, accent)
      }
      if (track.guiro?.includes(s16)) {
        const long = s16 % 4 === 0
        this.drumNoise(t, long ? 0.085 : 0.04, 4600, 2.0, (long ? 0.064 : 0.038) * random(0.9, 1.08))
      }
      if (track.conga?.includes(s16)) this.playConga(t + random(0, 0.005), s16 >= 12, 0.16 * random(0.92, 1.06))

      this.beatStep++
      this.nextBeat += sixteenth
    }
  }

  update({ speed = 0, rpm = 800, throttle = 0, surface = 'asphalt', coast = 0, mode = 'drive', tube = 0 }) {
    if (!this.enabled || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    // Keep radio cleanly synced if tab resumed from pause.
    if (this.nextBeat < t - 0.25) this.nextBeat = t + 0.05
    this.stepRadio(t)
    if (t < this.nextMix) return
    this.nextMix = t + 1 / 40
    const set = (param, value, smoothing = 0.085) => param.setTargetAtTime(value, t, smoothing)

    // Gently duck music slightly when parked in menus, swell smoothly while cruising or surfing!
    const musicLevel = mode === 'drive' ? 0.36 : mode === 'surf' ? 0.34 : mode === 'cook' ? 0.28 : 0.24
    set(this.musicBus.gain, this.station === 0 ? 0 : musicLevel, 0.25)
    // Subtle warm vinyl / FM air bed when a station is playing.
    set(this.vinyl.level, this.station === 0 ? 0 : 0.008, 0.35)

    const driving = mode === 'drive'
    const cooking = mode === 'cook'
    const surfing = mode === 'surf'
    const motion = driving ? unit(Math.abs(speed) / 36) : 0
    const load = unit(throttle)
    const rev = unit((rpm - 800) / 3700)
    const idle = 1 + (1 - rev) * (0.011 * Math.sin(t * 11) + 0.006 * Math.sin(t * 17))
    set(this.motor.pitch, (Math.max(740, rpm) / 1500) * idle, 0.055)
    set(this.motor.cutoff, 340 + load * 780 + rev * 300)
    set(this.motor.level, driving ? 0.12 + 0.13 * load + 0.04 * rev : 0, 0.12)
    set(this.intake.cutoff, 175 + rev * 390)
    set(this.intake.level, driving ? 0.04 + 0.2 * load + 0.06 * rev : 0)

    const dirt = surface === 'dirt'
    const sand = surface === 'sand'
    const roll = Math.sqrt(motion)
    const texture = 1 + 0.09 * Math.sin(t * 13.5) + 0.06 * Math.sin(t * 24)
    set(this.tires.cutoff, (dirt ? 310 : sand ? 740 : 460) + motion * 540)
    set(this.tires.level, roll * (dirt ? 0.34 * texture : sand ? 0.19 : 0.19))
    if (motion > 0.035 && dirt && t > this.nextStone) {
      this.burst(0.055, random(460, 1280), roll * random(0.05, 0.14), 0, 0.003, true)
      this.nextStone = t + random(0.04, 0.19) / roll
    }
    set(this.wind.cutoff, 250 + 260 * motion)
    set(this.wind.level, 0.045 + 0.24 * motion + 0.014 * Math.sin(t * 0.71), 0.25)

    // Lush pink-noise ocean swell, receding foam & hollow barrel rush.
    const shore = surfing ? 1.85 : unit(coast) * (driving ? 0.78 : 1.08)
    const phase = t * 0.88 + Math.sin(t * 0.34) * 0.62
    const wave = 0.5 + 0.5 * Math.sin(phase)
    const spray = 0.5 + 0.5 * Math.sin(phase - 0.85)
    set(this.swell.level, shore * (0.11 + 0.28 * wave), 0.3)
    set(this.foam.level, shore * (0.03 + 0.12 * spray * spray), 0.2)
    set(this.foam.cutoff, 920 + spray * 1180)
    set(this.barrel.level, surfing ? unit(tube) * 0.38 : 0, 0.12)
    set(this.barrel.cutoff, 180 + unit(tube) * 260)

    if (t > this.nextBird && shore > 0.32 && motion < 0.46) {
      const pitch = random(860, 1140)
      this.note(pitch, pitch * 0.62, 0.42, 0.011, 0, 0.09)
      this.note(pitch * 0.89, pitch * 0.66, 0.3, 0.008, 0.48, 0.07)
      this.nextBird = t + random(15, 34)
    }

    // Campfire crackle & continuous cast-iron skillet sizzle!
    set(this.fire.level, mode === 'camp' ? 0.11 * texture : 0)
    if (mode === 'camp' && t > this.nextFire) {
      this.burst(random(0.018, 0.085), random(750, 3800), random(0.035, 0.15))
      this.nextFire = t + random(0.04, 0.58)
    }
    set(this.sizzle.level, cooking ? 0.115 * texture : 0, 0.15)
    if (cooking && t > this.nextSizzle) {
      this.burst(random(0.015, 0.055), random(3400, 7200), random(0.03, 0.095))
      this.nextSizzle = t + random(0.045, 0.22)
    }
  }

  envelope(source, input, duration, level, delay, attack) {
    const start = this.ctx.currentTime + delay
    const peak = Math.max(0.0001, level)
    const end = Math.max(start + attack + 0.006, start + duration)
    const amp = this.ctx.createGain()
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(peak, start + attack)
    amp.gain.exponentialRampToValueAtTime(0.00001, end)
    input.connect(amp).connect(this.out)
    source.start(start)
    source.stop(end + 0.005)
  }

  note(from, to, duration, level, delay = 0, attack = 0.008, type = 'sine') {
    const osc = this.ctx.createOscillator()
    osc.type = type
    const start = this.ctx.currentTime + delay
    osc.frequency.setValueAtTime(from, start)
    osc.frequency.exponentialRampToValueAtTime(to, start + duration * 0.75)
    this.envelope(osc, osc, duration, level, delay, attack)
  }

  burst(duration, frequency, level, delay = 0, attack = 0.003, pink = false) {
    const source = this.ctx.createBufferSource()
    source.buffer = pink ? this.pink : this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.75
    source.connect(filter)
    this.envelope(source, filter, duration, level, delay, attack)
  }

  // Warm, cabinet-filtered realistic Baja cow moo (dual formant low resonance).
  moo(delay = 0, vol = 0.22) {
    const start = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(126, start)
    osc.frequency.exponentialRampToValueAtTime(106, start + 0.38)
    osc.frequency.exponentialRampToValueAtTime(84, start + 0.85)
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(520, start)
    lp.frequency.exponentialRampToValueAtTime(290, start + 0.8)
    const formant = this.ctx.createBiquadFilter()
    formant.type = 'bandpass'
    formant.frequency.setValueAtTime(340, start)
    formant.frequency.exponentialRampToValueAtTime(235, start + 0.75)
    formant.Q.value = 2.6
    osc.connect(lp).connect(formant)
    this.envelope(osc, formant, 0.9, vol, delay, 0.09)
  }

  // Warm filtered brassy road horn (never raw buzzy sawtooth!).
  hornBlast(pitch, delay, duration, volume) {
    const start = this.ctx.currentTime + delay
    for (const ratio of [1, 1.258]) {
      const hz = pitch * ratio
      const osc = this.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(hz * 1.01, start)
      osc.frequency.exponentialRampToValueAtTime(hz * 0.992, start + duration)
      const filt = this.ctx.createBiquadFilter()
      filt.type = 'lowpass'
      filt.frequency.value = hz * 3.1
      filt.Q.value = 1.6
      osc.connect(filt)
      this.envelope(osc, filt, duration, volume, delay, 0.022)
    }
  }

  honk(reply) {
    if (!this.enabled || document.hidden || !this.ctx) return
    this.hornBlast(370, 0, 0.36, 0.078)
    if (reply === 'cow') this.moo(0.24, 0.26)
    else if (reply) {
      const pitch = { sedan: 472, colectivo: 318, pickup: 282, vocho: 535 }[reply] || 420
      this.hornBlast(pitch, 0.22, 0.22, 0.056)
      this.hornBlast(pitch * 0.945, 0.43, 0.32, 0.062)
    }
  }

  // Organic, musical, analog cues — ZERO kid-ish arcade bleeps!
  cue(name) {
    if (!this.enabled || document.hidden || !this.ctx) return
    const t = this.ctx.currentTime
    switch (name) {
      case 'click':
        // Tactile matte dashboard switch / wooden click
        this.note(235, 130, 0.036, 0.048, 0, 0.003, 'triangle')
        this.burst(0.018, 2100, 0.032, 0, 0.002, true)
        break
      case 'pickup':
        // Silky reverb-soaked Stratocaster harmonic double-pluck (D5 -> A5)
        this.playStrat(midi(74), t, 0.45, 0.16, midi(72), this.cueGuitar)
        this.playStrat(midi(81), t + 0.085, 0.55, 0.12, 0, this.cueGuitar)
        break
      case 'error':
        // Soft muted low-string palm thud (never a harsh buzzer, always audible even with Radio OFF)
        this.playBass(midi(43), t, 0.14, 0.2, this.out)
        this.playBass(midi(38), t + 0.09, 0.24, 0.18, this.out)
        break
      case 'success':
        // Lush rolled Stratocaster Dmaj9 chord blooming into the Fender spring reverb!
        ;[62, 66, 69, 73, 76].forEach((n, i) => {
          this.playStrat(midi(n), t + i * 0.048, 0.95, 0.15, 0, this.cueGuitar)
        })
        break
      case 'splash':
        // Deep organic pink-noise wave wash + bright coastal spray
        this.burst(0.95, 360, 0.52, 0, 0.04, true)
        this.burst(1.25, 1750, 0.22, 0.07, 0.09, true)
        break
      case 'flip':
        // Crisp cast-iron sizzle flare + subtle metal turn
        this.burst(0.32, 4800, 0.2, 0, 0.015)
        this.burst(0.18, 1900, 0.09, 0.03, 0.01, true)
        break
      case 'air':
        // Airy offshore wind lift + smooth Strat slide up
        this.burst(0.42, 1250, 0.18, 0, 0.04, true)
        this.playStrat(midi(76), t, 0.38, 0.14, midi(71), this.cueGuitar)
        break
      case 'spit':
        // Hollow barrel spit roar + warm shimmering major chord swell
        this.burst(0.82, 1450, 0.34, 0, 0.025, true)
        ;[69, 73, 76, 81].forEach((n, i) => {
          this.playStrat(midi(n), t + i * 0.04, 0.85, 0.15, 0, this.cueGuitar)
        })
        break
      case 'cow':
        // Heavy bumper thud + authentic Baja steer moo
        this.note(108, 40, 0.34, 0.28)
        this.burst(0.28, 280, 0.55, 0, 0.005, true)
        this.moo(0.08, 0.28)
        break
      case 'cow-dodge':
        // Warm dual-tone truck horn + startled roadside moo
        this.hornBlast(370, 0, 0.24, 0.085)
        this.moo(0.18, 0.17)
        break
      case 'bump':
        // Warm low suspension thud + gravel scrape
        this.note(112, 42, 0.28, 0.26)
        this.burst(0.22, 310, 0.52, 0, 0.004, true)
        this.burst(0.16, 820, 0.14, 0.08, 0.004, true)
        break
    }
  }
}
