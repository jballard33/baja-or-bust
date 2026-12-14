// Synthesized studio-grade Web Audio engine for Baja or Bust:
// Physical Karplus-Strong plucked electric/acoustic guitars & bass, Fender spring reverb,
// Big Muff fuzz + sweeping phaser, twin mariachi trumpets, metallic cymbals & organic foley.
const unit = (x) => Math.min(1, Math.max(0, x))
const random = (min, max) => min + Math.random() * (max - min)
const tau = Math.PI * 2
const midi = (n) => 440 * 2 ** ((n - 69) / 12)

export const STATIONS = [
  { id: 'off', label: 'Radio OFF', freq: 'OFF' },
  { id: 'surf', label: 'FM 91.5 · Baja Surf Rock', freq: '91.5 FM' },
  { id: 'sunset', label: 'FM 98.3 · Desert Psych Rock', freq: '98.3 FM' },
  { id: 'cumbia', label: 'AM 1040 · Mariachi Rock', freq: '1040 AM' },
]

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

// Warm 1/f pink noise for natural ocean swell, desert wind, and analog room air.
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

// Stereo Fender 6G15 surf spring reverb tank impulse response with authentic coil drip!
function makeSpringIR(ctx) {
  const sr = ctx.sampleRate
  const len = Math.floor(sr * 2.1)
  const ir = ctx.createBuffer(2, len, sr)
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const t = i / sr
      const env = Math.exp(-t * 2.7) * (1 - Math.exp(-t * 60))
      // Pronounced surf spring-tank "drip" chirp in the first 190 ms.
      const drip =
        t < 0.19
          ? 0.58 * Math.sin(t * (2600 + ch * 240) * Math.exp(-t * 8.5)) * Math.exp(-t * 11.5)
          : 0
      const raw = (Math.random() * 2 - 1) * env + drip
      lp = lp * 0.64 + raw * 0.36
      data[i] = lp * 0.9
    }
  }
  return ir
}

// Asymmetric tube/fuzz overdrive waveshaper curve.
function makeClipCurve(drive = 2.2, asym = 0.1) {
  const n = 512
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1
    curve[i] = Math.tanh((x + asym * x * x) * drive) / Math.tanh(drive)
  }
  return curve
}

// Physical Karplus-Strong plucked string sample generator!
// Models real plectrum strike, pickup comb-filter notches, and damped string waveguide decay.
function makePluckedString(ctx, baseMidi, seconds = 1.65, { bright = 0.94, pickPos = 0.14, decay = 0.9968, bodyBoost = 0 } = {}) {
  const sr = ctx.sampleRate
  const freq = midi(baseMidi)
  const period = Math.max(12, Math.round(sr / freq))
  const len = Math.floor(sr * seconds)
  const buf = ctx.createBuffer(1, len, sr)
  const out = buf.getChannelData(0)

  // Step 1: Exciter burst (shaped plectrum pluck + pick-position comb notch for real guitar twang).
  const exc = new Float32Array(period)
  let prev = 0
  for (let i = 0; i < period; i++) {
    const n = Math.random() * 2 - 1
    prev = prev * (1 - bright * 0.55) + n * (bright * 0.55)
    exc[i] = prev
  }
  const comb = Math.max(1, Math.round(period * pickPos))
  for (let i = 0; i < period; i++) {
    out[i] = exc[i] - 0.72 * exc[(i - comb + period) % period]
  }

  // Step 2: Karplus-Strong waveguide string loop with realistic brightness damping.
  const b1 = 0.5 + (1 - bright) * 0.35
  const b2 = 1 - b1
  let maxAbs = 0.001
  for (let i = period; i < len; i++) {
    const sample = (b1 * out[i - period] + b2 * out[i - period + 1]) * decay
    out[i] = sample
    const a = Math.abs(sample)
    if (a > maxAbs) maxAbs = a
  }

  // Optional warm wooden body resonance for acoustic/vihuela/bass strings.
  if (bodyBoost > 0) {
    let lp = 0
    for (let i = 0; i < len; i++) {
      lp = lp * 0.92 + out[i] * 0.08
      out[i] = out[i] + lp * bodyBoost
      const a = Math.abs(out[i])
      if (a > maxAbs) maxAbs = a
    }
  }

  // Normalize peak to 0.92 so every zone sits consistently in the mix.
  const norm = 0.92 / maxAbs
  for (let i = 0; i < len; i++) out[i] *= norm
  return { midi: baseMidi, buffer: buf }
}

// Metallic inharmonic cymbal buffer (Zildjian/vintage brass partials + shimmering air).
function makeCymbalBuffer(ctx, seconds = 1.1, bright = true) {
  const sr = ctx.sampleRate
  const len = Math.floor(sr * seconds)
  const buf = ctx.createBuffer(1, len, sr)
  const out = buf.getChannelData(0)
  const freqs = bright ? [318, 439, 587, 792, 1086, 1463, 2140] : [265, 372, 511, 684, 945, 1310]
  const phases = freqs.map(() => Math.random() * tau)
  let hpPrev = 0, hpOut = 0
  for (let i = 0; i < len; i++) {
    const t = i / sr
    let metal = 0
    for (let f = 0; f < freqs.length; f++) {
      const s = Math.sin(tau * freqs[f] * t + phases[f])
      metal += s > 0 ? 0.14 : -0.14
    }
    const raw = metal * 0.55 + (Math.random() * 2 - 1) * 0.45
    // Crisp 1-pole highpass to remove mud and keep glassy brass shimmer.
    hpOut = 0.88 * (hpOut + raw - hpPrev)
    hpPrev = raw
    out[i] = hpOut * Math.exp(-t * (bright ? 3.2 : 5.8))
  }
  return buf
}

// ---------------------------------------------------------------------------
// 128-step (8-bar A/B) Rock & Baja Radio Arrangements!
//   FM 91.5 · Baja Surf Rock   — 150 BPM E Phrygian Dominant (Dick Dale / Ventures / Pulp Fiction)
//   FM 98.3 · Desert Psych Rock — 114 BPM D Minor / Dorian Fuzz (Kyuss / QOTSA / Allah-Las)
//   AM 1040 · Mariachi Rock     — 130 BPM G Major / Em Fiesta Rock (Los Lobos / Santana / Mariachi El Bronx)
// ---------------------------------------------------------------------------

// Helper to build rapid-fire Dick Dale double-picked tremolo lines concisely.
function tremolo(startStep, notes, stepLen = 1, vel = 0.78) {
  const out = {}
  let s = startStep
  for (const [m, count] of notes) {
    for (let i = 0; i < count; i++) {
      out[s] = [m, stepLen, 0, vel * (i % 2 === 0 ? 1 : 0.84)]
      s += stepLen
    }
  }
  return out
}

const TRACKS = {
  // =========================================================================
  // FM 91.5 · BAJA SURF ROCK — 150 BPM E Phrygian Dominant (Misirlou / Wipe Out!)
  // Driving surf drums, wet spring-reverb tremolo Jaguar guitar, chromatic bass walks & tom fills!
  // =========================================================================
  surf: {
    bpm: 150,
    swing: 0.02,
    bus: 'surf',
    // Classic driving surf-rock 8th-note bass (E -> F -> G# -> F -> E -> Am -> B7 -> E)
    bass: {
      0: [40, 2, 0.95], 2: [40, 2, 0.8], 4: [44, 2, 0.88], 6: [47, 2, 0.86],
      8: [40, 2, 0.92], 10: [40, 2, 0.8], 12: [44, 2, 0.86], 14: [47, 2, 0.88],
      16: [41, 2, 0.95], 18: [41, 2, 0.82], 20: [45, 2, 0.88], 22: [48, 2, 0.86],
      24: [41, 2, 0.92], 26: [41, 2, 0.82], 28: [44, 2, 0.88], 30: [41, 2, 0.86],
      32: [40, 2, 0.95], 34: [40, 2, 0.82], 36: [44, 2, 0.88], 38: [47, 2, 0.86],
      40: [45, 2, 0.94], 42: [45, 2, 0.82], 44: [48, 2, 0.88], 46: [45, 2, 0.86],
      48: [47, 2, 0.95], 50: [47, 2, 0.84], 52: [45, 2, 0.88], 54: [43, 2, 0.88],
      56: [41, 2, 0.92], 58: [41, 2, 0.84], 60: [40, 2, 0.96], 62: [39, 2, 0.86],
    },
    // Section A: Dick Dale rapid-fire double-picked Phrygian Dominant tremolo riff!
    guitarA: {
      ...tremolo(0, [[64, 4], [65, 2], [68, 4], [69, 2], [71, 4]], 1, 0.84),
      ...tremolo(16, [[72, 4], [71, 2], [69, 2], [68, 4], [65, 4]], 1, 0.84),
      ...tremolo(32, [[64, 4], [68, 2], [71, 2], [72, 4], [76, 4]], 1, 0.88),
      ...tremolo(48, [[75, 2], [72, 2], [71, 2], [69, 2], [68, 2], [65, 2], [64, 4]], 1, 0.86),
    },
    // Section B: High-neck screaming surf melody + dramatic glissando dives!
    guitarB: {
      0: [76, 3, 72, 0.9], 3: [76, 1, 0, 0.78], 4: [77, 2, 0, 0.86], 6: [80, 2, 0, 0.92],
      8: [76, 3, 0, 0.86], 11: [76, 1, 0, 0.76], 12: [77, 2, 0, 0.84], 14: [76, 2, 0, 0.86],
      16: [77, 3, 76, 0.9], 19: [77, 1, 0, 0.78], 20: [80, 2, 0, 0.92], 22: [81, 2, 0, 0.94],
      24: [80, 4, 0, 0.88], 28: [77, 2, 0, 0.84], 30: [76, 2, 0, 0.84],
      ...tremolo(32, [[80, 4], [77, 2], [76, 2], [72, 4], [71, 4]], 1, 0.88),
      ...tremolo(48, [[71, 2], [72, 2], [71, 2], [68, 2], [65, 2], [64, 6]], 1, 0.86),
    },
    // Twangy rhythm power chords on offbeats
    chords: {
      4: [[52, 56, 59], 2, 0.3], 12: [[52, 56, 59], 2, 0.28],
      20: [[53, 57, 60], 2, 0.3], 28: [[53, 57, 60], 2, 0.28],
      36: [[52, 56, 59], 2, 0.3], 44: [[57, 60, 64], 2, 0.3],
      52: [[59, 63, 66], 2, 0.32], 60: [[52, 56, 59], 3, 0.34],
    },
    kick: [0, 6, 8, 16, 22, 24, 32, 38, 40, 48, 54],
    snare: [4, 12, 20, 28, 36, 44, 52, 56],
    // Classic Wipe-Out surf tom roll at the end of every 4th bar!
    toms: { 58: 210, 59: 190, 60: 165, 61: 145, 62: 122, 63: 108 },
    ride: [0, 2, 4, 6, 8, 10, 12, 14],
    crash: [0, 32],
  },

  // =========================================================================
  // FM 98.3 · DESERT PSYCH ROCK — 114 BPM D Minor / Dorian Fuzz (Kyuss / QOTSA / Allah-Las)
  // Thick Big Muff fuzz riffs through a swirling phaser, heavy desert toms & dub echo!
  // =========================================================================
  sunset: {
    bpm: 114,
    swing: 0.06,
    bus: 'fuzz',
    // Heavy hypnotic stoner/desert bass riff locked to the kick
    bass: {
      0: [38, 3, 0.98], 4: [38, 2, 0.86], 6: [41, 2, 0.92], 8: [43, 3, 0.94], 12: [41, 2, 0.88], 14: [38, 2, 0.84],
      16: [38, 3, 0.96], 20: [38, 2, 0.86], 22: [45, 2, 0.92], 24: [44, 2, 0.94], 26: [43, 2, 0.9], 28: [41, 4, 0.88],
      32: [36, 3, 0.96], 36: [36, 2, 0.86], 38: [38, 2, 0.9], 40: [43, 3, 0.94], 44: [41, 2, 0.88], 46: [38, 2, 0.86],
      48: [41, 3, 0.95], 52: [43, 2, 0.9], 54: [45, 2, 0.92], 56: [38, 4, 0.98], 60: [36, 2, 0.88], 62: [38, 2, 0.92],
    },
    // Section A: Heavy fuzzed-out D-minor pentatonic + blue-note desert riff!
    guitarA: {
      0: [50, 3, 0, 0.92], 4: [50, 2, 0, 0.82], 6: [53, 2, 50, 0.9], 8: [55, 3, 0, 0.94], 12: [53, 2, 0, 0.86], 14: [50, 2, 0, 0.82],
      16: [50, 3, 0, 0.92], 20: [57, 2, 55, 0.9], 22: [56, 2, 57, 0.94], 24: [55, 2, 0, 0.88], 26: [53, 3, 0, 0.86], 30: [50, 2, 0, 0.84],
      32: [60, 4, 57, 0.92], 38: [62, 3, 60, 0.94], 42: [60, 2, 0, 0.84], 44: [57, 4, 0, 0.88],
      48: [65, 3, 62, 0.94], 52: [64, 2, 65, 0.9], 54: [62, 2, 0, 0.88], 56: [60, 2, 0, 0.86], 58: [57, 2, 0, 0.86], 60: [62, 4, 60, 0.95],
    },
    // Section B: Soaring psychedelic fuzz-wah guitar solo echoing across the canyon!
    guitarB: {
      0: [74, 5, 72, 0.92], 6: [72, 2, 0, 0.84], 8: [69, 4, 72, 0.88], 12: [68, 2, 69, 0.9], 14: [67, 2, 0, 0.84],
      16: [69, 6, 67, 0.92], 24: [72, 4, 69, 0.9], 28: [74, 4, 72, 0.94],
      32: [77, 4, 74, 0.94], 36: [76, 2, 77, 0.88], 38: [74, 2, 0, 0.86], 40: [72, 4, 74, 0.9], 44: [69, 4, 0, 0.86],
      48: [74, 3, 72, 0.92], 51: [72, 1, 0, 0.8], 52: [69, 2, 0, 0.86], 54: [67, 2, 0, 0.84], 56: [65, 3, 67, 0.9], 60: [62, 4, 0, 0.92],
    },
    // Huge fuzzy drone power chords (D5 -> F5 -> C5 -> Bb5 -> A5)
    chords: {
      0: [[50, 57, 62], 12, 0.34],
      16: [[50, 57, 62], 12, 0.32],
      32: [[48, 55, 60], 12, 0.34],
      48: [[53, 57, 60], 6, 0.32],
      56: [[50, 57, 62], 8, 0.36],
    },
    // Heavy tribal Bonham / Kyuss desert tom-driven beat!
    kick: [0, 3, 8, 10, 16, 19, 24, 26, 32, 35, 40, 42, 48, 51, 56, 58],
    snare: [4, 12, 20, 28, 36, 44, 52, 60],
    toms: { 6: 135, 14: 112, 22: 145, 30: 110, 38: 138, 46: 112, 54: 155, 62: 122, 63: 102 },
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    crash: [0, 16, 32, 48],
  },

  // =========================================================================
  // AM 1040 · MARIACHI ROCK — 130 BPM G Major / E Minor (Los Lobos / Santana / Mariachi El Bronx!)
  // Twin harmonized mariachi trumpets (parallel 3rds!), vihuela rasgueado strums, rock lead & cowbell!
  // =========================================================================
  cumbia: {
    bpm: 130,
    swing: 0.03,
    bus: 'surf',
    // Driving rock-mariachi guitarrón / bass walking G -> C -> D7 -> G
    bass: {
      0: [43, 3, 0.96], 4: [47, 2, 0.86], 6: [50, 2, 0.88], 8: [43, 3, 0.94], 12: [50, 2, 0.86], 14: [47, 2, 0.86],
      16: [48, 3, 0.96], 20: [52, 2, 0.86], 22: [55, 2, 0.88], 24: [48, 3, 0.94], 28: [50, 2, 0.88], 30: [48, 2, 0.86],
      32: [50, 3, 0.96], 36: [54, 2, 0.88], 38: [57, 2, 0.9], 40: [50, 3, 0.94], 44: [48, 2, 0.88], 46: [47, 2, 0.86],
      48: [43, 3, 0.96], 52: [47, 2, 0.88], 54: [50, 2, 0.9], 56: [43, 2, 0.94], 58: [47, 2, 0.9], 60: [50, 2, 0.92], 62: [45, 2, 0.88],
    },
    // Section A: Fiery Twin Harmonized Mariachi Trumpets (lead + parallel 3rd harmony!)
    brassA: {
      0: [[71, 67], 3, 0.86], 3: [[74, 71], 1, 0.78], 4: [[79, 74], 4, 0.94], 10: [[78, 74], 2, 0.86], 12: [[76, 71], 2, 0.86], 14: [[74, 71], 2, 0.84],
      16: [[76, 72], 3, 0.9], 19: [[79, 76], 1, 0.82], 20: [[81, 76], 4, 0.95], 26: [[79, 76], 2, 0.88], 28: [[76, 72], 4, 0.88],
      32: [[78, 74], 3, 0.9], 35: [[78, 74], 1, 0.82], 36: [[81, 78], 3, 0.94], 40: [[79, 74], 2, 0.88], 42: [[78, 74], 2, 0.88], 44: [[76, 72], 2, 0.86], 46: [[74, 69], 2, 0.86],
      48: [[79, 74], 5, 0.96], 56: [[74, 71], 2, 0.84], 58: [[76, 72], 2, 0.86], 60: [[79, 74], 4, 0.94],
    },
    // Section B: Blistering Santana / Los Lobos rock guitar solo + brass stabs!
    guitarB: {
      0: [79, 2, 76, 0.9], 2: [78, 2, 0, 0.84], 4: [76, 2, 0, 0.86], 6: [74, 2, 0, 0.84],
      8: [71, 3, 69, 0.88], 12: [74, 2, 0, 0.86], 14: [76, 2, 0, 0.88],
      16: [79, 3, 76, 0.92], 19: [81, 1, 0, 0.82], 20: [83, 4, 81, 0.95], 26: [81, 2, 0, 0.86], 28: [79, 4, 0, 0.9],
      32: [78, 2, 76, 0.88], 34: [79, 2, 0, 0.88], 36: [81, 3, 78, 0.92], 40: [83, 2, 81, 0.92], 42: [81, 2, 0, 0.86], 44: [78, 4, 0, 0.88],
      48: [79, 2, 0, 0.9], 50: [76, 2, 0, 0.86], 52: [74, 2, 0, 0.86], 54: [71, 2, 0, 0.84], 56: [74, 2, 0, 0.88], 58: [76, 2, 0, 0.9], 60: [79, 4, 76, 0.96],
    },
    brassB: {
      12: [[79, 74], 3, 0.78],
      28: [[76, 72], 3, 0.78],
      44: [[78, 74], 3, 0.8],
      56: [[79, 74], 2, 0.84], 60: [[83, 79], 4, 0.92],
    },
    // Acoustic vihuela rasgueado offbeat strums (classic Mexican fiesta guitar pulse!)
    strum: {
      2: [[55, 59, 62, 67], 2, 0.42], 6: [[55, 59, 62, 67], 2, 0.36], 10: [[55, 59, 62, 67], 2, 0.42], 14: [[55, 59, 62, 67], 2, 0.38],
      18: [[55, 60, 64, 67], 2, 0.42], 22: [[55, 60, 64, 67], 2, 0.36], 26: [[55, 60, 64, 67], 2, 0.42], 30: [[55, 60, 64, 67], 2, 0.38],
      34: [[54, 57, 62, 66], 2, 0.42], 38: [[54, 57, 62, 66], 2, 0.36], 42: [[54, 57, 62, 66], 2, 0.42], 46: [[54, 57, 62, 66], 2, 0.38],
      50: [[55, 59, 62, 67], 2, 0.42], 54: [[55, 59, 62, 67], 2, 0.38], 58: [[55, 59, 62, 67], 2, 0.44], 62: [[54, 57, 62, 66], 2, 0.42],
    },
    kick: [0, 6, 8, 16, 22, 24, 32, 38, 40, 48, 54, 56],
    snare: [4, 12, 20, 28, 36, 44, 52, 60],
    cowbell: [0, 4, 8, 12, 14],
    ride: [0, 2, 4, 6, 8, 10, 12, 14],
    toms: { 61: 195, 62: 155, 63: 125 },
    crash: [0, 32],
  },
}

export class RoadAudio {
  constructor() {
    this.enabled = false
    this.station = 1 // Start tuned to FM 91.5 · Baja Surf Rock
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
      this.nextBeat = this.ctx.currentTime + 0.1
      if (this.enabled) {
        // Tactile analog FM dial static sweep
        this.burst(0.085, 2200, 0.08, 0, 0.008, true)
        this.burst(0.065, 1150, 0.055, 0.04, 0.006, true)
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
    this.out.gain.value = 0.84

    // Master punchy analog bus compressor + sub-rumble highpass.
    const highpass = ctx.createBiquadFilter()
    highpass.type = 'highpass'
    highpass.frequency.value = 28
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -13
    comp.knee.value = 16
    comp.ratio.value = 3.2
    comp.attack.value = 0.01
    comp.release.value = 0.16
    this.out.connect(highpass).connect(comp).connect(ctx.destination)

    // Music master bus (radio stations mix here so Radio OFF cleanly silences everything).
    this.musicBus = ctx.createGain()
    this.musicBus.gain.value = 0.36
    this.musicBus.connect(this.out)

    // Shared Fender 6G15 Spring Reverb impulse response.
    const springIR = makeSpringIR(ctx)

    // --- 1. SURF ROCK AMP BUS: Bright bridge-pickup tube twang + dripping wet 6G15 spring tank! ---
    this.surfBus = ctx.createGain()
    this.surfBus.gain.value = 0.95
    const surfTwang = ctx.createBiquadFilter()
    surfTwang.type = 'peaking'
    surfTwang.frequency.value = 2600
    surfTwang.Q.value = 1.0
    surfTwang.gain.value = 5.0
    const surfTube = ctx.createWaveShaper()
    surfTube.curve = makeClipCurve(2.2, 0.08)
    surfTube.oversample = '2x'
    const surfCab = ctx.createBiquadFilter()
    surfCab.type = 'lowpass'
    surfCab.frequency.value = 4600
    surfCab.Q.value = 0.75
    const surfSpring = ctx.createConvolver()
    surfSpring.buffer = springIR
    const surfDry = ctx.createGain()
    surfDry.gain.value = 0.56
    const surfWet = ctx.createGain()
    surfWet.gain.value = 0.68
    this.surfBus.connect(surfTwang).connect(surfTube).connect(surfCab)
    surfCab.connect(surfDry).connect(this.musicBus)
    surfCab.connect(surfSpring).connect(surfWet).connect(this.musicBus)

    // --- 2. DESERT PSYCH FUZZ BUS: Heavy Big Muff fuzz + swirling analog phaser/wah + dub tape echo! ---
    this.fuzzBus = ctx.createGain()
    this.fuzzBus.gain.value = 0.56
    const fuzzPre = ctx.createBiquadFilter()
    fuzzPre.type = 'peaking'
    fuzzPre.frequency.value = 720
    fuzzPre.gain.value = 4.5
    const fuzzDrive = ctx.createWaveShaper()
    fuzzDrive.curve = makeClipCurve(6.8, 0.16)
    fuzzDrive.oversample = '2x'
    const phaser = ctx.createBiquadFilter()
    phaser.type = 'peaking'
    phaser.frequency.value = 950
    phaser.Q.value = 3.2
    phaser.gain.value = 8.5
    // Slow hypnotic desert wah/phaser LFO
    const phaseLfo = ctx.createOscillator()
    const phaseDepth = ctx.createGain()
    phaseLfo.frequency.value = 0.34
    phaseDepth.gain.value = 620
    phaseLfo.connect(phaseDepth).connect(phaser.frequency)
    phaseLfo.start()
    const fuzzCab = ctx.createBiquadFilter()
    fuzzCab.type = 'lowpass'
    fuzzCab.frequency.value = 2850
    fuzzCab.Q.value = 0.8
    const fuzzDry = ctx.createGain()
    fuzzDry.gain.value = 0.44
    const fuzzSpring = ctx.createConvolver()
    fuzzSpring.buffer = springIR
    const fuzzWet = ctx.createGain()
    fuzzWet.gain.value = 0.34
    const tapeDelay = ctx.createDelay(0.6)
    tapeDelay.delayTime.value = 0.263 // Dotted-8th slapback echo!
    const tapeFb = ctx.createGain()
    tapeFb.gain.value = 0.32
    const tapeFilt = ctx.createBiquadFilter()
    tapeFilt.type = 'lowpass'
    tapeFilt.frequency.value = 1650
    const tapeSend = ctx.createGain()
    tapeSend.gain.value = 0.32

    this.fuzzBus.connect(fuzzPre).connect(fuzzDrive).connect(phaser).connect(fuzzCab)
    fuzzCab.connect(fuzzDry).connect(this.musicBus)
    fuzzCab.connect(fuzzSpring).connect(fuzzWet).connect(this.musicBus)
    fuzzCab.connect(tapeSend).connect(tapeDelay).connect(tapeFilt)
    tapeFilt.connect(tapeFb).connect(tapeDelay)
    tapeFilt.connect(this.musicBus)

    // --- 3. MARIACHI BRASS BUS: Bright room reverb + brass presence ---
    this.brassBus = ctx.createGain()
    this.brassBus.gain.value = 0.72
    const brassRoom = ctx.createConvolver()
    brassRoom.buffer = springIR
    const brassDry = ctx.createGain()
    brassDry.gain.value = 0.72
    const brassWet = ctx.createGain()
    brassWet.gain.value = 0.34
    this.brassBus.connect(brassDry).connect(this.musicBus)
    this.brassBus.connect(brassRoom).connect(brassWet).connect(this.musicBus)

    // --- 4. INDEPENDENT CUE GUITAR BUS -> this.out (works even when Radio is OFF!) ---
    this.cueGuitar = ctx.createGain()
    this.cueGuitar.gain.value = 0.58
    const cueCab = ctx.createBiquadFilter()
    cueCab.type = 'lowpass'
    cueCab.frequency.value = 3800
    const cueSpring = ctx.createConvolver()
    cueSpring.buffer = springIR
    const cueDry = ctx.createGain()
    cueDry.gain.value = 0.58
    const cueWet = ctx.createGain()
    cueWet.gain.value = 0.54
    this.cueGuitar.connect(cueCab)
    cueCab.connect(cueDry).connect(this.out)
    cueCab.connect(cueSpring).connect(cueWet).connect(this.out)

    // --- PRE-SYNTHESIZED PHYSICAL KARPLUS-STRONG INSTRUMENT ZONES (runs once in <20ms!) ---
    this.elecZones = [48, 57, 66, 75].map((m) =>
      makePluckedString(ctx, m, 1.45, { bright: 0.96, pickPos: 0.13, decay: 0.9966 })
    )
    this.vihuelaZones = [52, 60, 67].map((m) =>
      makePluckedString(ctx, m, 0.9, { bright: 0.78, pickPos: 0.25, decay: 0.992, bodyBoost: 0.45 })
    )
    this.bassZones = [36, 43, 50].map((m) =>
      makePluckedString(ctx, m, 1.35, { bright: 0.52, pickPos: 0.22, decay: 0.9955, bodyBoost: 0.85 })
    )
    this.crashBuf = makeCymbalBuffer(ctx, 1.25, true)
    this.rideBuf = makeCymbalBuffer(ctx, 0.34, false)

    // White & pink noise buffers for drums, ocean, wind, tires, campfire & skillet.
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
    this.nextBird = random(7, 16)
    this.nextFire = this.nextStone = this.nextSizzle = this.nextMix = 0
    this.nextBeat = ctx.currentTime + 0.12
  }

  loop(type, frequency, pan, buffer = this.noise) {
    const ctx = this.ctx
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = type === 'bandpass' ? 0.85 : 0.7
    const gain = ctx.createGain()
    gain.gain.value = 0
    const position = ctx.createStereoPanner()
    position.pan.value = pan
    source.connect(filter).connect(gain).connect(position).connect(this.out)
    source.start(0, random(0, buffer.duration))
    return { level: gain.gain, pitch: source.playbackRate, cutoff: filter.frequency }
  }

  // Pick closest multisampled Karplus-Strong zone so pitch shift stays natural!
  pickZone(zones, targetMidi) {
    let best = zones[0]
    let dist = Math.abs(targetMidi - best.midi)
    for (let i = 1; i < zones.length; i++) {
      const d = Math.abs(targetMidi - zones[i].midi)
      if (d < dist) {
        best = zones[i]
        dist = d
      }
    }
    return best
  }

  // --- PHYSICAL ROCK INSTRUMENTS ---

  // Real Karplus-Strong plucked electric guitar (twangy Surf Jaguar or heavy Fuzz Desert Psych).
  playGuitar(targetMidi, t, dur, vol = 0.32, slideFromMidi = 0, bus = this.surfBus) {
    const ctx = this.ctx
    const zone = this.pickZone(this.elecZones, targetMidi)
    const src = ctx.createBufferSource()
    src.buffer = zone.buffer
    const targetRate = 2 ** ((targetMidi - zone.midi) / 12)
    if (slideFromMidi) {
      const startRate = 2 ** ((slideFromMidi - zone.midi) / 12)
      src.playbackRate.setValueAtTime(startRate, t)
      src.playbackRate.exponentialRampToValueAtTime(targetRate, t + 0.065)
    } else {
      src.playbackRate.setValueAtTime(targetRate, t)
    }
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(vol, t + 0.004)
    amp.gain.setValueAtTime(vol * 0.88, t + Math.max(0.02, dur * 0.7))
    amp.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.04, dur) + 0.12)
    src.connect(amp).connect(bus)
    src.start(t)
    src.stop(t + Math.max(0.04, dur) + 0.14)
  }

  // Plucked physical Precision Bass / Guitarrón.
  playBass(targetMidi, t, dur, vol = 0.54, bus = this.musicBus, fuzz = false) {
    const ctx = this.ctx
    const zone = this.pickZone(this.bassZones, targetMidi)
    const src = ctx.createBufferSource()
    src.buffer = zone.buffer
    src.playbackRate.setValueAtTime(2 ** ((targetMidi - zone.midi) / 12), t)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = fuzz ? 1150 : 680
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(vol, t + 0.006)
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.65), t + Math.max(0.03, dur * 0.78))
    amp.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, dur) + 0.06)
    src.connect(lp).connect(amp).connect(bus)
    src.start(t)
    src.stop(t + Math.max(0.05, dur) + 0.08)
  }

  // Electric power-chord / surf rhythm chord hit.
  playChord(notes, t, dur, vol = 0.26, bus = this.surfBus) {
    notes.forEach((n, idx) => {
      this.playGuitar(n, t + idx * 0.011, dur, vol * 0.52, 0, bus)
    })
  }

  // Crisp Mexican vihuela / acoustic rasgueado strum!
  playStrum(notes, t, dur, vol = 0.34) {
    const ctx = this.ctx
    notes.forEach((n, idx) => {
      const zone = this.pickZone(this.vihuelaZones, n)
      const src = ctx.createBufferSource()
      src.buffer = zone.buffer
      src.playbackRate.setValueAtTime(2 ** ((n - zone.midi) / 12), t + idx * 0.009)
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 340
      const amp = ctx.createGain()
      const nt = t + idx * 0.009
      amp.gain.setValueAtTime(0.0001, nt)
      amp.gain.linearRampToValueAtTime(vol * 0.45, nt + 0.003)
      amp.gain.exponentialRampToValueAtTime(0.0001, nt + Math.max(0.08, dur) + 0.06)
      src.connect(hp).connect(amp).connect(this.musicBus)
      src.start(nt)
      src.stop(nt + Math.max(0.08, dur) + 0.08)
    })
  }

  // Expressive Twin Mariachi Trumpet (lip-scoop attack, opening horn bell, dual brass formants & vibrato!).
  playTrumpet(targetMidi, t, dur, vol = 0.24, pan = 0) {
    const ctx = this.ctx
    const hz = midi(targetMidi)
    const o1 = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    o1.type = 'sawtooth'
    o2.type = 'sawtooth'
    // Authentic brass lip-scoop into pitch on attack!
    o1.frequency.setValueAtTime(hz * 0.976, t)
    o1.frequency.exponentialRampToValueAtTime(hz, t + 0.032)
    o2.frequency.setValueAtTime(hz * 0.98, t)
    o2.frequency.exponentialRampToValueAtTime(hz * 1.004, t + 0.032)

    // Lively mariachi vibrato on held brass notes.
    if (dur > 0.2) {
      const vib = ctx.createOscillator()
      const vg = ctx.createGain()
      vib.frequency.value = 6.2
      vg.gain.setValueAtTime(0, t)
      vg.gain.linearRampToValueAtTime(hz * 0.011, t + 0.16)
      vib.connect(vg)
      vg.connect(o1.frequency)
      vg.connect(o2.frequency)
      vib.start(t)
      vib.stop(t + dur + 0.08)
    }

    // Dynamic horn-bell brightness flare (filter opens during the breath blast!).
    const bell = ctx.createBiquadFilter()
    bell.type = 'lowpass'
    bell.frequency.setValueAtTime(820, t)
    bell.frequency.exponentialRampToValueAtTime(3800, t + 0.048)
    bell.frequency.exponentialRampToValueAtTime(2150, t + Math.max(0.08, dur))
    bell.Q.value = 2.0

    // Brass formant resonance peak around 1.25 kHz.
    const formant = ctx.createBiquadFilter()
    formant.type = 'peaking'
    formant.frequency.value = 1280
    formant.Q.value = 2.2
    formant.gain.value = 6.5

    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(vol, t + 0.022)
    amp.gain.setValueAtTime(vol * 0.88, t + Math.max(0.04, dur * 0.82))
    amp.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.06, dur) + 0.05)

    const p = ctx.createStereoPanner()
    p.pan.value = pan
    o1.connect(bell)
    o2.connect(bell)
    bell.connect(formant).connect(amp).connect(p).connect(this.brassBus)
    o1.start(t)
    o2.start(t)
    o1.stop(t + Math.max(0.06, dur) + 0.07)
    o2.stop(t + Math.max(0.06, dur) + 0.07)
  }

  // --- PUNCHY ROCK DRUM KIT ---

  playKick(t, vol = 0.56) {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(158, t)
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.068)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.21)
    osc.connect(amp).connect(this.musicBus)
    osc.start(t)
    osc.stop(t + 0.23)
    // Punchy wood/felt beater snap
    this.drumNoise(t, 0.018, 1750, 1.1, vol * 0.24)
  }

  playSnare(t, vol = 0.3) {
    const ctx = this.ctx
    const shell = ctx.createOscillator()
    shell.type = 'triangle'
    shell.frequency.setValueAtTime(225, t)
    shell.frequency.exponentialRampToValueAtTime(142, t + 0.05)
    const sa = ctx.createGain()
    sa.gain.setValueAtTime(vol * 0.72, t)
    sa.gain.exponentialRampToValueAtTime(0.0001, t + 0.088)
    shell.connect(sa).connect(this.musicBus)
    shell.start(t)
    shell.stop(t + 0.095)
    // Snappy steel snare wires
    this.drumNoise(t, 0.145, 2900, 0.72, vol * 1.05)
  }

  playTom(hz, t, vol = 0.34) {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(hz * 1.38, t)
    osc.frequency.exponentialRampToValueAtTime(hz, t + 0.06)
    osc.frequency.exponentialRampToValueAtTime(hz * 0.82, t + 0.2)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    osc.connect(amp).connect(this.musicBus)
    osc.start(t)
    osc.stop(t + 0.24)
    this.drumNoise(t, 0.02, hz * 5, 1.4, vol * 0.18)
  }

  playCymbal(t, crash = false, vol = 0.18) {
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = crash ? this.crashBuf : this.rideBuf
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + (crash ? 1.15 : 0.26))
    const p = ctx.createStereoPanner()
    p.pan.value = crash ? -0.22 : 0.24
    src.connect(amp).connect(p).connect(this.musicBus)
    src.start(t)
    src.stop(t + (crash ? 1.2 : 0.28))
  }

  playCowbell(t, vol = 0.14) {
    const ctx = this.ctx
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 920
    bp.Q.value = 2.4
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(vol, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    bp.connect(amp).connect(this.musicBus)
    for (const hz of [545, 815]) {
      const o = ctx.createOscillator()
      o.type = 'square'
      o.frequency.setValueAtTime(hz, t)
      o.connect(bp)
      o.start(t)
      o.stop(t + 0.1)
    }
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

  // Tight 128-step (8-bar A/B) rock band sequencer!
  stepRadio(now) {
    if (this.station === 0 || !this.musicBus) return
    const track = TRACKS[STATIONS[this.station].id]
    if (!track) return
    const sixteenth = 60 / track.bpm / 4
    const gBus = track.bus === 'fuzz' ? this.fuzzBus : this.surfBus
    const isFuzz = track.bus === 'fuzz'

    while (this.nextBeat < now + 0.1) {
      const s128 = this.beatStep % 128
      const s64 = s128 % 64
      const s16 = s64 % 16
      const sectionB = s128 >= 64
      const swingOffset = s64 % 2 === 1 ? sixteenth * track.swing : 0
      const t = this.nextBeat + swingOffset

      // Physical plucked bass (fuzzy overdrive on Desert Psych!)
      const b = track.bass?.[s64]
      if (b) {
        this.playBass(b[0], t, b[1] * sixteenth * 0.94, b[2] * 0.58 * random(0.95, 1.04), this.musicBus, isFuzz)
      }

      // Physical Karplus-Strong lead electric guitar (A/B sections!)
      const gMap = sectionB ? track.guitarB : track.guitarA
      const g = gMap?.[s64]
      if (g) {
        this.playGuitar(g[0], t + random(0, 0.004), g[1] * sixteenth * 1.15, g[3] * 0.42 * random(0.94, 1.05), g[2], gBus)
      }

      // Twin harmonized mariachi trumpets (Section A lead + Section B stabs!)
      const brMap = sectionB ? track.brassB : track.brassA
      const br = brMap?.[s64]
      if (br) {
        const [leadM, harmM] = br[0]
        const dur = br[1] * sixteenth * 0.96
        const v = br[2] * 0.24 * random(0.95, 1.05)
        this.playTrumpet(leadM, t, dur, v, -0.18)
        if (harmM) this.playTrumpet(harmM, t + 0.006, dur, v * 0.82, 0.22)
      }

      // Rhythm power chords or acoustic vihuela rasgueado strums
      const ch = track.chords?.[s64]
      if (ch) this.playChord(ch[0], t, ch[1] * sixteenth, ch[2] * random(0.93, 1.05), gBus)

      const st = track.strum?.[s64]
      if (st) this.playStrum(st[0], t, st[1] * sixteenth, st[2] * random(0.92, 1.06))

      // Rock drum kit
      if (track.kick?.includes(s64)) this.playKick(t, 0.56 * random(0.95, 1.04))
      if (track.snare?.includes(s64)) this.playSnare(t + random(0, 0.003), 0.3 * random(0.94, 1.05))
      const tomHz = track.toms?.[s64]
      if (tomHz) this.playTom(tomHz, t, 0.34 * random(0.93, 1.06))
      if (track.crash?.includes(s64)) this.playCymbal(t, true, 0.16)
      if (track.ride?.includes(s16)) this.playCymbal(t, false, (s16 % 4 === 0 ? 0.12 : 0.075) * random(0.92, 1.06))
      if (track.hat?.includes(s16)) {
        this.drumNoise(t, 0.04, 7200, 1.4, (s16 % 4 === 0 ? 0.085 : 0.048) * random(0.9, 1.08))
      }
      if (track.cowbell?.includes(s16)) this.playCowbell(t, (s16 % 4 === 0 ? 0.13 : 0.09) * random(0.92, 1.06))

      this.beatStep++
      this.nextBeat += sixteenth
    }
  }

  update({ speed = 0, rpm = 800, throttle = 0, surface = 'asphalt', coast = 0, mode = 'drive', tube = 0 }) {
    if (!this.enabled || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    if (this.nextBeat < t - 0.25) this.nextBeat = t + 0.05
    this.stepRadio(t)
    if (t < this.nextMix) return
    this.nextMix = t + 1 / 40
    const set = (param, value, smoothing = 0.085) => param.setTargetAtTime(value, t, smoothing)

    const musicLevel = mode === 'drive' ? 0.4 : mode === 'surf' ? 0.38 : mode === 'cook' ? 0.3 : 0.26
    set(this.musicBus.gain, this.station === 0 ? 0 : musicLevel, 0.22)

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
    const filter = ctxFilter(this.ctx, 'bandpass', frequency, 0.75)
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
    const lp = ctxFilter(this.ctx, 'lowpass', 520, 0.7)
    lp.frequency.setValueAtTime(520, start)
    lp.frequency.exponentialRampToValueAtTime(290, start + 0.8)
    const formant = ctxFilter(this.ctx, 'bandpass', 340, 2.6)
    formant.frequency.setValueAtTime(340, start)
    formant.frequency.exponentialRampToValueAtTime(235, start + 0.75)
    osc.connect(lp).connect(formant)
    this.envelope(osc, formant, 0.9, vol, delay, 0.09)
  }

  // Warm filtered brassy road horn.
  hornBlast(pitch, delay, duration, volume) {
    const start = this.ctx.currentTime + delay
    for (const ratio of [1, 1.258]) {
      const hz = pitch * ratio
      const osc = this.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(hz * 1.01, start)
      osc.frequency.exponentialRampToValueAtTime(hz * 0.992, start + duration)
      const filt = ctxFilter(this.ctx, 'lowpass', hz * 3.1, 1.6)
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

  // Organic, plucked-guitar & foley cues (works even when Radio is OFF!).
  cue(name) {
    if (!this.enabled || document.hidden || !this.ctx) return
    const t = this.ctx.currentTime
    switch (name) {
      case 'click':
        this.note(235, 130, 0.036, 0.048, 0, 0.003, 'triangle')
        this.burst(0.018, 2100, 0.032, 0, 0.002, true)
        break
      case 'pickup':
        this.playGuitar(76, t, 0.4, 0.26, 74, this.cueGuitar)
        this.playGuitar(83, t + 0.075, 0.5, 0.22, 0, this.cueGuitar)
        break
      case 'error':
        this.playBass(43, t, 0.14, 0.28, this.out)
        this.playBass(38, t + 0.085, 0.22, 0.25, this.out)
        break
      case 'success':
        ;[64, 68, 71, 76].forEach((n, i) => {
          this.playGuitar(n, t + i * 0.042, 0.9, 0.26, 0, this.cueGuitar)
        })
        break
      case 'splash':
        this.burst(0.95, 360, 0.52, 0, 0.04, true)
        this.burst(1.25, 1750, 0.22, 0.07, 0.09, true)
        break
      case 'flip':
        this.burst(0.32, 4800, 0.2, 0, 0.015)
        this.burst(0.18, 1900, 0.09, 0.03, 0.01, true)
        break
      case 'air':
        this.burst(0.42, 1250, 0.18, 0, 0.04, true)
        this.playGuitar(79, t, 0.36, 0.24, 74, this.cueGuitar)
        break
      case 'spit':
        this.burst(0.82, 1450, 0.34, 0, 0.025, true)
        ;[67, 71, 74, 79].forEach((n, i) => {
          this.playGuitar(n, t + i * 0.038, 0.85, 0.26, 0, this.cueGuitar)
        })
        break
      case 'cow':
        this.note(108, 40, 0.34, 0.28)
        this.burst(0.28, 280, 0.55, 0, 0.005, true)
        this.moo(0.08, 0.28)
        break
      case 'cow-dodge':
        this.hornBlast(370, 0, 0.24, 0.085)
        this.moo(0.18, 0.17)
        break
      case 'bump':
        this.note(112, 42, 0.28, 0.26)
        this.burst(0.22, 310, 0.52, 0, 0.004, true)
        this.burst(0.16, 820, 0.14, 0.08, 0.004, true)
        break
    }
  }
}

function ctxFilter(ctx, type, frequency, q) {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  f.Q.value = q
  return f
}
