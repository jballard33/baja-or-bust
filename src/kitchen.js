import './kitchen.css'
import { PROTEINS, SIDES, FINISHES, craftDish, scoreCookout } from './skillet-logic.js'
export { PROTEINS, SIDES, FINISHES, craftDish, scoreCookout }

const pi = Math.PI
const tau = 2 * pi
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const seed = (i) => {
  const v = Math.sin(i * 73.17 + 9.15) * 15731.541
  return v - Math.floor(v)
}

function makeIllustration(g) {
  const grad = (a, b, c, d, ...colors) => {
    const paint = g.createLinearGradient(a, b, c, d)
    colors.forEach((col, i) => paint.addColorStop(i / (colors.length - 1), col))
    return paint
  }
  const vertical = (y, h, ...colors) => grad(0, y, 0, y + h, ...colors)
  const oval = (x, y, w, h, color, angle = 0) => {
    g.beginPath()
    g.ellipse(x, y, Math.max(0.1, w), Math.max(0.1, h), angle, 0, tau)
    g.fillStyle = color
    g.fill()
  }
  const rect = (x, y, w, h, color, r = 0) => {
    g.fillStyle = color
    if (!r) g.fillRect(x, y, w, h)
    else {
      g.beginPath()
      g.roundRect(x, y, w, h, r)
      g.fill()
    }
  }
  const path = (d, color, weight = 0) => {
    const p = new Path2D(d)
    if (weight) {
      g.strokeStyle = color
      g.lineWidth = weight
      g.stroke(p)
    } else {
      g.fillStyle = color
      g.fill(p)
    }
  }
  const around = (x, y, angle, scale, draw) => {
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.scale(scale, scale)
    draw()
    g.restore()
  }
  const shadow = (x, y, w, h) => {
    g.save()
    g.translate(x, y)
    g.scale(w, h)
    const p = g.createRadialGradient(0, 0, 0.2, 0, 0, 1)
    p.addColorStop(0, '#2c0f0b99')
    p.addColorStop(1, '#290f0600')
    oval(0, 0, 1, 1, p)
    g.restore()
  }

  function lime(x, y, r, angle) {
    around(x, y, angle, r / 50, () => {
      shadow(4, 7, 58, 52)
      oval(0, 3, 51, 48, '#366727')
      oval(0, 0, 51, 47, '#8eb725')
      oval(0, -2, 47, 44, '#f4edac')
      g.scale(1, 0.93)
      for (let i = 0; i < 8; i++)
        around(0, -2, (i * pi) / 4, 1, () => {
          path('M4 0L39 -15Q45 -1 39 14Z', grad(2, 0, 41, 5, '#eef084', '#9fcb37', '#c7db49'))
        })
    })
  }

  function herb(x, y, scale = 1, angle = 0) {
    around(x, y, angle, scale, () => {
      path('M-4 23 Q9 -1 -6 -21', '#5c8b2b', 2.8)
      for (let i = 0; i < 5; i++)
        around(i % 2 ? -2 : 1, 11 - 6 * i, i === 4 ? 0 : i % 2 ? -1.13 : 1.03, 0.9, () => {
          path(
            'M0 3 Q-18 -9 -9 -12 Q-13 -21 -5 -18 Q1 -27 5 -17 Q16 -19 10 -9 Q16 -5 0 3',
            grad(-11, 0, 9, 2, '#306129', '#6da431', '#b0ce49'),
          )
        })
    })
  }

  function glass(x, y) {
    around(x, y, 0, 0.9, () => {
      shadow(16, 4, 86, 30)
      path(
        'M-32 0L-44 -117L44 -117L32 0Q-3 20 -32 0Z',
        grad(-40, 0, 40, 0, '#f7ffffbd', '#c2f6ee66', '#5dbeaf96', '#e8fcefbd'),
      )
      path('M-29 -4L-38 -94L38 -94L29 -4Q0 8 -29 -4', vertical(-94, 94, '#fff4ae', '#ffc74b', '#d4781d'))
      oval(0, -94, 38, 11, '#fbc84c')
      oval(0, -117, 44, 12, '#f6ffffb0')
      path('M-2 -76L10 -151L44 -165', '#df412b', 6)
      lime(-31, -115, 22, -0.23)
    })
  }

  function coast(W, H, center, scale) {
    const horizon = Math.max(H * 0.2, center - 245 * scale)
    const tableY = Math.max(horizon + 24, center - 165 * scale)
    const sunX = W * 0.78
    rect(0, 0, W, horizon + 6, vertical(0, horizon + 6, '#1f6485', '#55a1ad', '#d7d5ac', '#ffe8a8'))
    const glow = g.createRadialGradient(sunX, horizon * 0.72, 10, sunX, horizon * 0.72, W * 0.44)
    glow.addColorStop(0, '#fffac0')
    glow.addColorStop(0.28, '#ffd485a3')
    glow.addColorStop(1, '#ffaa6400')
    rect(0, 0, W, tableY, glow)
    oval(sunX, horizon * 0.72, horizon * 0.22, horizon * 0.22, '#fffdc9')
    rect(0, horizon, W, tableY - horizon + 5, vertical(horizon, tableY - horizon, '#16627d', '#23a6ab', '#48d0b6', '#b2e8c8'))
    for (let i = 0; i < 120; i++) {
      const y = seed(i + 52)
      const x = seed(i) * W
      oval(x, horizon + y * (tableY - horizon), seed(i + 144) * W * 0.03, 0.7 + y * 1.4, '#e3fffa47')
    }
    // Weathered Baja tailgate / picnic table planks + colorful woven serape.
    rect(0, tableY, W, H - tableY, '#66361e')
    for (let i = 0; i < 7; i++) {
      const y = tableY + ((H - tableY) * i) / 7
      const h = (H - tableY) / 7
      rect(0, y, W, h - 2, vertical(y, h, '#f5bd76', i % 2 ? '#ce8349' : '#d98f53', i % 2 ? '#b56c40' : '#ba7643'))
    }
    around(W * 0.02, tableY, 0.11, clamp(W / 1100, 0.65, 1.35), () => {
      rect(-210, 0, 380, H * 2, '#c63f2b')
      const stripe = ['#f8b34d', '#ffc95a', '#113d49', '#158b8a', '#f3e0ae', '#c64028', '#9b3129', '#f6a133']
      for (let i = 0; i < 26; i++) rect(-210 + i * 14.5, 0, 13, H * 2, stripe[i % 8])
    })
    g.save()
    g.translate(W / 2, center)
    g.scale(scale, scale)
    glass(472, -110)
    lime(-442, 132, 42, 0.4)
    herb(-402, 178, 1.35, 0.85)
    g.restore()
    rect(0, 0, W, Math.min(H * 0.25, 150), vertical(0, Math.min(H * 0.25, 150), '#04252cd6', '#072d3866', '#072d3800'))
    rect(0, H * 0.78, W, H * 0.22, vertical(H * 0.78, H * 0.22, '#2d0d0500', '#2d0d0575'))
  }

  function stove(x, y, t, heat, windGust, upgraded) {
    g.save()
    g.translate(x, y)
    shadow(10, 30, 315, 220)
    rect(-258, -168, 516, 368, '#142f34', 34)
    rect(-258, -170, 516, 354, vertical(-170, 354, '#83c6b2', '#208674', '#0c5a52', '#17393b'), 32)
    rect(-248, -160, 496, 304, vertical(-160, 304, '#d9e8c9', '#629b86', '#21524c'), 28)
    rect(-234, -146, 468, 276, '#244740', 22)

    // Propane flame ring around skillet edge (flickers with coastal wind!).
    const effHeat = clamp(heat + windGust * 0.28, 0.08, 1)
    for (let i = 0; i < 42; i++) {
      const a = (i * tau) / 42
      const sway = windGust * 12 * Math.sin(t * 14 + i)
      const fl = (5 + effHeat * 18) * (1 + 0.16 * Math.cos(t * 22 + i * 1.7))
      oval(Math.cos(a) * 188 + sway * 0.3, Math.sin(a) * 130 - 12, 8, fl, '#36d2ff', a - pi / 2)
      oval(Math.cos(a) * 188 + sway * 0.2, Math.sin(a) * 128 - 12, 5, fl * 0.65, '#e2fdff', a - pi / 2)
    }

    // Cast-iron skillet body + handle.
    around(174, -4, 0.28, 0.85, () => {
      rect(0, -24, 148, 52, '#172125', 22)
      rect(34, -20, 96, 40, vertical(-20, 40, '#ffb655', '#dc4b21', '#8e2410'), 18)
    })
    oval(0, -10, 206, 144, '#11191c')
    oval(0, -22, 206, 144, upgraded ? '#ffd269' : '#889597')
    oval(0, -20, 199, 138, vertical(-160, 280, '#131b1f', '#383d3b', '#222629'))
    oval(0, -16, 178, 120, vertical(-136, 240, '#202421', '#483f30'))

    // Sizzling hot oil shimmer inside skillet.
    for (let i = 0; i < 44; i++) {
      const a = i * 2.34
      const r = Math.sqrt(seed(i)) * 0.94
      const phase = (t * (1.4 + effHeat * 1.8) + seed(i + 12)) % 1
      oval(Math.cos(a) * 165 * r, -16 + Math.sin(a) * 106 * r, 1 + 2.6 * phase, 1 + 1.8 * phase, '#ffda8d75')
    }

    // Front brass heat-control dial (interactive knob!).
    oval(0, 166, 30, 24, '#092124')
    oval(0, 162, 24, 20, '#d89b3c')
    oval(0, 160, 19, 16, '#ffd275')
    around(0, 160, (heat - 0.5) * 2.5, 1, () => rect(-2.5, -16, 5, 14, '#142d33', 2))
    g.fillStyle = '#fff5d5cc'
    g.font = '800 13px Barlow, sans-serif'
    g.textAlign = 'center'
    g.fillText('LOW', -56, 167)
    g.fillText('HIGH', 56, 167)
    g.restore()
  }

  function platter(x, y, items, dish, sauceProgress) {
    g.save()
    g.translate(x, y)
    shadow(10, 16, 175, 155)
    oval(0, 6, 162, 144, '#163840')
    oval(0, 0, 162, 142, '#1d6c78')
    oval(0, -2, 146, 126, '#fcf2d2')
    // Two warm corn tortillas ready for tacos.
    for (const [tx, ty] of [
      [-46, -24],
      [42, 24],
    ]) {
      around(tx, ty, 0.14, 0.62, () => {
        oval(0, 4, 126, 108, '#c57f35')
        oval(0, 0, 124, 106, '#ffe08f')
        for (let i = 0; i < 24; i++) {
          const a = i * 2.4
          const r = Math.sqrt(seed(i)) * 0.85
          oval(Math.cos(a) * 102 * r, Math.sin(a) * 86 * r, 4, 2.5, '#a8642048', i)
        }
      })
    }
    // Draw already-plated pieces nested neatly on the tortillas.
    items.forEach((it, i) => {
      if (it.state !== 'plated') return
      const px = (i % 2 === 0 ? -42 : 42) + (i > 1 ? 8 : -8)
      const py = (i < 2 ? -26 : 24) + (i % 2 ? 6 : -6)
      around(px, py, (i - 1.5) * 0.25, 0.72, () => foodPiece(it.kind, (it.sideA + it.sideB) * 0.5))
    })
    // Glossy sauce drizzle ribbon when finishing!
    if (sauceProgress > 0.02) {
      g.save()
      g.strokeStyle = dish.finish.sauce
      g.lineWidth = 10
      g.lineCap = 'round'
      g.beginPath()
      const steps = Math.max(2, Math.round(sauceProgress * 22))
      for (let i = 0; i <= steps; i++) {
        const u = i / 22
        const sx = -88 + u * 176
        const sy = Math.sin(u * pi * 5) * 44
        if (i === 0) g.moveTo(sx, sy)
        else g.lineTo(sx, sy)
      }
      g.stroke()
      if (sauceProgress > 0.6) {
        herb(-54, -46, 0.85, 0.4)
        herb(54, 48, 0.85, -0.5)
      }
      g.restore()
    }
    g.restore()
  }

  function searTint(level) {
    if (level < 0.62) {
      const k = clamp(level / 0.62)
      return `rgb(${Math.round(248 - k * 22)}, ${Math.round(228 - k * 54)}, ${Math.round(196 - k * 88)})`
    }
    if (level <= 1.12) {
      const k = clamp((level - 0.62) / 0.5)
      return `rgb(${Math.round(226 - k * 42)}, ${Math.round(174 - k * 66)}, ${Math.round(108 - k * 56)})`
    }
    const k = clamp((level - 1.12) / 0.45)
    return `rgb(${Math.round(118 - k * 72)}, ${Math.round(64 - k * 38)}, ${Math.round(44 - k * 24)})`
  }

  function foodPiece(kind, sear) {
    const col = searTint(sear)
    const burnt = sear > 1.15
    if (kind === 'fish') {
      oval(0, 6, 52, 26, '#5c281270')
      oval(0, 0, 50, 24, col)
      oval(-4, -3, 40, 15, burnt ? '#3b1e14' : '#fff0c966')
      for (let i = -2; i <= 2; i++) rect(i * 14 - 2, -16, 4, 32, '#7b311260', 2)
    } else if (kind === 'shrimp') {
      const shCol = sear < 0.5 ? '#d9b5a6' : burnt ? '#4d1f14' : '#ff7b3e'
      path('M-22 20 Q-44 0 -18 -22 Q6 -36 28 -16 Q42 2 18 22', '#8f2f16', 24)
      path('M-22 18 Q-44 -2 -18 -24 Q6 -38 28 -18 Q42 0 18 20', shCol, 19)
      oval(-10, -14, 14, 7, '#ffe0bc77', -0.4)
    } else if (kind === 'asada') {
      const meatCol = sear < 0.5 ? '#c45b47' : burnt ? '#331712' : '#73301c'
      rect(-46, -20, 92, 40, '#3d1912', 14)
      rect(-44, -18, 88, 36, meatCol, 12)
      for (let i = -2; i <= 2; i++) rect(i * 15 - 3, -15, 5, 30, '#26100c88', 2)
    } else if (kind === 'slaw' || kind === 'jalapeno' || kind === 'garlic') {
      // Skillet veg / charred jalapeños & onions / golden garlic medallions.
      oval(0, 5, 42, 32, '#4a201055')
      const base = kind === 'jalapeno' ? (burnt ? '#2b2416' : '#4ba63a') : kind === 'garlic' ? col : '#f4a22c'
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6
        oval(Math.cos(a) * 18, Math.sin(a) * 12, 16, 12, base, a)
        oval(Math.cos(a) * 18, Math.sin(a) * 12, 9, 6, burnt ? '#291712' : '#fff5cf77', a)
      }
    }
  }

  return { coast, stove, platter, foodPiece, oval, rect, around, lime, herb }
}

export function kitchenSession({ root, cue, done, recipe = 'fish', upgraded = false, allowShrimp = true, onCook }) {
  let selProtein = recipe === 'shrimp' && allowShrimp ? 'shrimp' : 'fish'
  let selSide = 'slaw'
  let selFinish = 'crema'
  let phase = 'pick' // 'pick' -> 'cook' -> 'sauce' -> 'done'
  let dish = craftDish(selProtein, selSide, selFinish)

  root.innerHTML = `
  <canvas aria-label="Baja Camp Skillet. Tap sizzling pieces to flip or plate them."></canvas>
  <header class="k-head">
    <div><div class="k-eyebrow">Baja or Bust • Camp Skillet</div><h1 class="k-title" id="k-dish-title">${dish.title}</h1></div>
    <div class="k-progress"><span id="kp-0" class="k-current"><i>1</i>Pick</span><span id="kp-1"><i>2</i>Sizzle</span><span id="kp-2"><i>3</i>Serve</span></div>
  </header>
  <section class="k-picker" id="k-picker">
    <div class="k-pick-card">
      <div class="k-pick-sub">Build your own Baja skillet from your trail cooler</div>
      <div class="k-group"><label>1. Catch / Protein</label><div class="k-chips" data-group="protein">
        ${PROTEINS.map((p) => `<button type="button" data-p="${p.id}" class="${p.id === selProtein ? 'on' : ''}" ${p.id === 'shrimp' && !allowShrimp ? 'disabled' : ''}><strong>${p.name}</strong><small>${p.id === 'shrimp' && !allowShrimp ? 'Unlock at 65% quality' : p.tag}</small></button>`).join('')}
      </div></div>
      <div class="k-group"><label>2. Skillet Side</label><div class="k-chips" data-group="side">
        ${SIDES.map((s) => `<button type="button" data-s="${s.id}" class="${s.id === selSide ? 'on' : ''}"><strong>${s.name}</strong><small>${s.tag}</small></button>`).join('')}
      </div></div>
      <div class="k-group"><label>3. Coastal Finish</label><div class="k-chips" data-group="finish">
        ${FINISHES.map((f) => `<button type="button" data-f="${f.id}" class="${f.id === selFinish ? 'on' : ''}"><strong>${f.name}</strong><small>${f.tag}</small></button>`).join('')}
      </div></div>
      <div class="k-synergy" id="k-synergy"><strong>${dish.title}</strong><span>${dish.note} · +${dish.energyBonus} energy</span></div>
      <button type="button" class="k-start" id="k-fire">Fire up the skillet</button>
    </div>
  </section>
  <div class="k-dock" id="k-dock" hidden>
    <div class="k-row">
      <div><div class="k-task" id="k-task">Click sizzling pieces to flip when golden</div>
      <div class="k-help" id="k-help">Tap golden pieces again to toss onto the tortillas · Drag the brass knob against coastal gusts</div></div>
      <div class="k-wind-badge" id="k-wind">Calm breeze</div>
    </div>
  </div>
  <div class="k-live" id="k-live" role="status"></div>`

  const $ = (s) => root.querySelector(s)
  const canvas = $('canvas')
  const ctx = canvas.getContext('2d')
  const bg = document.createElement('canvas')
  const back = bg.getContext('2d')
  const bgArt = makeIllustration(back)
  const art = makeIllustration(ctx)
  const picker = $('#k-picker')
  const dock = $('#k-dock')
  const live = $('#k-live')
  const controller = new AbortController()
  const on = (el, ev, fn) => el.addEventListener(ev, fn, { signal: controller.signal })

  let w = 0,
    h = 0,
    cx = 0,
    cy = 0,
    scale = 1,
    dpr = 1,
    disposed = false
  let time = 0,
    heat = 0.56,
    windGust = 0,
    windTarget = 0,
    windTimer = 3.5,
    notice = 0,
    sauceProgress = 0,
    draggingKnob = false,
    swipingSauce = false
  const particles = []
  const popups = []
  const STOVE_X = -125,
    STOVE_Y = 20,
    PLATTER_X = 278,
    PLATTER_Y = 18

  // 4 sizzling pieces in the cast-iron skillet (3 proteins + 1 skillet side).
  let items = []
  const slots = [
    [-74, -56],
    [68, -50],
    [-68, 36],
    [66, 38],
  ]

  function spawnItems() {
    items = slots.map(([sx, sy], i) => ({
      id: i,
      kind: i === 3 ? dish.side.id : dish.protein.id,
      x: STOVE_X + sx,
      y: STOVE_Y + sy,
      homeX: STOVE_X + sx,
      homeY: STOVE_Y + sy,
      sideA: i * 0.08, // Slight natural stagger so flips feel rhythmic, not simultaneous!
      sideB: 0,
      face: 'A', // Active bottom side touching the hot skillet
      flipT: 0,
      plateT: 0,
      state: 'cooking', // 'cooking' | 'flying' | 'plated'
      rate: (i === 3 ? 0.16 : dish.protein.rate) * (0.94 + i * 0.04),
    }))
  }

  function say(msg, dur = 1.2) {
    live.textContent = msg
    notice = dur
  }

  function addBurst(x, y, col, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * tau
      const sp = 35 + Math.random() * 85
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 35, life: 0.65, max: 0.65, col, r: 3 + Math.random() * 4 })
    }
  }

  function addPopup(x, y, text, col = '#9befac') {
    popups.push({ x, y, text, col, life: 1.0 })
  }

  function updatePickUI() {
    dish = craftDish(selProtein, selSide, selFinish)
    $('#k-dish-title').textContent = dish.title
    $('#k-synergy').innerHTML = `<strong>${dish.title}</strong><span>${dish.note} · +${dish.energyBonus} energy</span>`
    picker.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === selProtein))
    picker.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('on', b.dataset.s === selSide))
    picker.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === selFinish))
  }

  function setStepBadge(idx) {
    for (let i = 0; i < 3; i++) {
      const el = $('#kp-' + i)
      el.className = i < idx ? 'k-checked' : i === idx ? 'k-current' : ''
      el.querySelector('i').textContent = i < idx ? '✓' : String(i + 1)
    }
  }

  function startCookout() {
    onCook?.()
    phase = 'cook'
    picker.hidden = true
    dock.hidden = false
    setStepBadge(1)
    spawnItems()
    cue('splash')
    say('Skillet hot! Tap pieces to flip when golden', 2.0)
    resize()
  }

  function actOnItem(it) {
    if (!it || it.state !== 'cooking') return
    const sweetMin = 0.62
    const sweetMax = 1.08 + dish.side.sweetBonus + (upgraded ? 0.08 : 0)
    const activeVal = it.face === 'A' ? it.sideA : it.sideB
    const bothReady = it.sideA >= sweetMin && it.sideB >= sweetMin
    if (bothReady) {
      it.state = 'flying'
      it.plateT = 0.001
      const perfect = it.sideA <= sweetMax && it.sideB <= sweetMax
      cue('pickup')
      addBurst(it.x, it.y, perfect ? '#9befac' : '#ffca45', 14)
      addPopup(it.x, it.y - 24, perfect ? 'Golden!' : 'Plated', perfect ? '#9befac' : '#ffca45')
      if (items.every((o) => o.state !== 'cooking')) {
        phase = 'sauce'
        setStepBadge(2)
        $('#k-task').textContent = `Swipe or tap the platter to drizzle ${dish.finish.name}!`
        $('#k-help').textContent = 'Drag across the tacos or click the platter to finish & serve'
        say('All seared! Drizzle the finish across the tacos', 2.2)
      }
      return
    }
    // Flip mid-air onto the other side!
    it.face = it.face === 'A' ? 'B' : 'A'
    it.flipT = 0.001
    const goodFlip = activeVal >= sweetMin && activeVal <= sweetMax
    cue(goodFlip ? 'flip' : 'click')
    addBurst(it.x, it.y, goodFlip ? '#ffdf78' : '#fff4d4', 10)
    if (goodFlip) addPopup(it.x, it.y - 24, 'Perfect flip!', '#9befac')
  }

  function finishDish() {
    if (phase === 'done') return
    phase = 'done'
    sauceProgress = 1
    cue('success')
    addBurst(PLATTER_X, PLATTER_Y, dish.finish.sauce, 22)
    addPopup(PLATTER_X, PLATTER_Y - 50, 'Served!', '#ffdf78')
    const res = scoreCookout(items, dish, upgraded)
    setTimeout(() => {
      if (disposed) return
      dispose()
      done({
        score: res.score,
        quality: res.quality,
        title: dish.title,
        energyBonus: dish.energyBonus,
        note: dish.note,
        recipe: dish.protein.id,
      })
    }, 620)
  }

  function resize() {
    if (disposed) return
    w = root.clientWidth
    h = root.clientHeight
    if (!w || !h) return
    const head = $('.k-head').getBoundingClientRect().bottom - root.getBoundingClientRect().top
    const foot = dock.hidden ? h - 24 : dock.getBoundingClientRect().top - root.getBoundingClientRect().top
    cx = w / 2
    cy = (head + foot) * 0.5 + 8
    scale = Math.max(0.25, Math.min(w / 920, (foot - head) / 480))
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = bg.width = Math.round(w * dpr)
    canvas.height = bg.height = Math.round(h * dpr)
    back.setTransform(dpr, 0, 0, dpr, 0, 0)
    bgArt.coast(w, h, cy, scale)
    live.style.top = head + 8 + 'px'
  }
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  observer.observe(dock)

  // Cooler chip clicks.
  on(picker, 'click', (e) => {
    const bp = e.target.closest('[data-p]')
    if (bp && !bp.disabled) {
      selProtein = bp.dataset.p
      cue('click')
      updatePickUI()
      return
    }
    const bs = e.target.closest('[data-s]')
    if (bs) {
      selSide = bs.dataset.s
      cue('click')
      updatePickUI()
      return
    }
    const bf = e.target.closest('[data-f]')
    if (bf) {
      selFinish = bf.dataset.f
      cue('click')
      updatePickUI()
      return
    }
    if (e.target.closest('#k-fire')) startCookout()
  })

  const toScene = (e) => {
    const r = canvas.getBoundingClientRect()
    return { x: (e.clientX - r.left - cx) / scale, y: (e.clientY - r.top - cy) / scale }
  }

  on(canvas, 'pointerdown', (e) => {
    const pt = toScene(e)
    if (phase === 'cook') {
      // Check brass stove flame knob first!
      if (Math.hypot(pt.x - STOVE_X, pt.y - (STOVE_Y + 160)) < 54) {
        draggingKnob = true
        canvas.setPointerCapture(e.pointerId)
        heat = clamp((pt.x - (STOVE_X - 72)) / 144)
        return
      }
      // Check skillet items directly!
      let hit = null,
        best = 78
      for (const it of items) {
        if (it.state !== 'cooking') continue
        const d = Math.hypot(pt.x - it.x, pt.y - it.y)
        if (d < best) {
          best = d
          hit = it
        }
      }
      if (hit) actOnItem(hit)
    } else if (phase === 'sauce') {
      if (Math.hypot(pt.x - PLATTER_X, pt.y - PLATTER_Y) < 185) {
        swipingSauce = true
        sauceProgress = Math.max(sauceProgress, 0.35)
        cue('splash')
        if (sauceProgress >= 0.92) finishDish()
      }
    }
  })

  on(canvas, 'pointermove', (e) => {
    const pt = toScene(e)
    if (draggingKnob && phase === 'cook') {
      heat = clamp((pt.x - (STOVE_X - 72)) / 144)
    } else if (swipingSauce && phase === 'sauce') {
      sauceProgress = clamp(sauceProgress + 0.085)
      if (sauceProgress >= 0.96) {
        swipingSauce = false
        finishDish()
      }
    }
  })

  on(canvas, 'pointerup', () => {
    draggingKnob = false
    if (swipingSauce && phase === 'sauce') {
      swipingSauce = false
      finishDish()
    }
  })

  on(canvas, 'wheel', (e) => {
    if (phase !== 'cook') return
    e.preventDefault()
    heat = clamp(heat - Math.sign(e.deltaY) * 0.08)
  })

  // Direct number-key shortcuts (1-4 flip/plate pieces directly, no spacebar QTE!).
  on(window, 'keydown', (e) => {
    if (disposed) return
    if (phase === 'pick' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault()
      startCookout()
      return
    }
    if (phase === 'cook') {
      const idx = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code]
      if (idx !== undefined) {
        e.preventDefault()
        actOnItem(items[idx])
      }
    } else if (phase === 'sauce' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault()
      finishDish()
    }
  })

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(bg, 0, 0)
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, cx * dpr, cy * dpr)
    ctx.lineCap = ctx.lineJoin = 'round'

    art.stove(STOVE_X, STOVE_Y, time, heat, windGust, upgraded)
    art.platter(PLATTER_X, PLATTER_Y, items, dish, sauceProgress)

    if (phase === 'cook' || phase === 'sauce' || phase === 'done') {
      const sweetMin = 0.62
      const sweetMax = 1.08 + dish.side.sweetBonus + (upgraded ? 0.08 : 0)

      // Coastal wind streaks sweeping across the skillet when gusting!
      if (Math.abs(windGust) > 0.18) {
        ctx.save()
        ctx.strokeStyle = 'rgba(225, 252, 255, 0.34)'
        ctx.lineWidth = 3
        for (let i = 0; i < 4; i++) {
          const wy = STOVE_Y - 90 + i * 56
          const wx = ((time * 260 * Math.sign(windGust) + i * 170) % 720) - 360
          ctx.beginPath()
          ctx.moveTo(wx, wy)
          ctx.quadraticCurveTo(wx + 55, wy - 10, wx + 115, wy)
          ctx.stroke()
        }
        ctx.restore()
      }

      // Render active skillet pieces with dual-side sear halo & juicy flip/plate arcs!
      for (const it of items) {
        if (it.state === 'plated') continue
        let drawX = it.x,
          drawY = it.y,
          drawScale = 1,
          drawRot = 0

        if (it.state === 'flying') {
          const u = it.plateT
          drawX = it.homeX + (PLATTER_X - it.homeX) * u
          drawY = it.homeY + (PLATTER_Y - it.homeY) * u - Math.sin(u * pi) * 125
          drawScale = 1 - u * 0.25 + Math.sin(u * pi) * 0.28
          drawRot = u * pi * 1.4
        } else if (it.flipT > 0) {
          const u = it.flipT
          drawY -= Math.sin(u * pi) * 68
          drawScale = 1 + Math.sin(u * pi) * 0.24
          drawRot = Math.sin(u * pi) * 0.55
        }

        const shownSear = it.face === 'A' ? it.sideB : it.sideA
        const bottomSear = it.face === 'A' ? it.sideA : it.sideB
        const bothReady = it.sideA >= sweetMin && it.sideB >= sweetMin
        const flipReady = !bothReady && bottomSear >= sweetMin

        // Dual-side sear ring right under each piece on the cast iron!
        if (it.state === 'cooking') {
          const drawHalf = (val, startA, endA) => {
            const col = val > sweetMax ? '#ff5733' : val >= sweetMin ? '#7ef0b5' : '#ffca45'
            ctx.beginPath()
            ctx.strokeStyle = 'rgba(10, 26, 30, 0.55)'
            ctx.lineWidth = 7
            ctx.arc(it.homeX, it.homeY, 54, startA, endA)
            ctx.stroke()
            ctx.beginPath()
            ctx.strokeStyle = col
            ctx.lineWidth = 5.5
            ctx.arc(it.homeX, it.homeY, 54, startA, startA + (endA - startA) * clamp(val / sweetMax))
            ctx.stroke()
          }
          drawHalf(it.sideA, -pi * 0.94, -pi * 0.06)
          drawHalf(it.sideB, pi * 0.06, pi * 0.94)
        }

        art.around(drawX, drawY, drawRot, drawScale, () => art.foodPiece(it.kind, shownSear))

        if (it.state === 'cooking') {
          const label = bothReady ? 'PLATE!' : flipReady ? 'FLIP!' : bottomSear > sweetMax ? 'BURN!' : String(it.id + 1)
          const badgeBg = bothReady ? '#7ef0b5' : flipReady ? '#ffca45' : bottomSear > sweetMax ? '#ff5733' : '#0b252dcc'
          const badgeFg = bothReady || flipReady ? '#0d2b30' : '#fff5d5'
          const pulse = bothReady || flipReady ? 1 + Math.sin(time * 10) * 0.08 : 1
          art.around(drawX, drawY - 46, 0, pulse, () => {
            art.rect(-34, -14, 68, 25, badgeBg, 12)
            ctx.fillStyle = badgeFg
            ctx.font = '800 14px Barlow, sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText(label, 0, 3)
          })
        }
      }

      // Prompt pulsing over the platter during the final drizzle flourish!
      if (phase === 'sauce') {
        const pulse = 1 + Math.sin(time * 7) * 0.06
        art.around(PLATTER_X, PLATTER_Y - 122, 0, pulse, () => {
          art.rect(-98, -20, 196, 38, '#ffca45', 19)
          ctx.fillStyle = '#112d33'
          ctx.font = '800 18px "Barlow Condensed", sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('SWIPE OR TAP TO DRIZZLE', 0, 5)
        })
      }
    }

    // Sizzle sparks, steam & floating callouts.
    for (const pt of particles) {
      const a = clamp(pt.life / pt.max)
      ctx.globalAlpha = a
      art.oval(pt.x, pt.y, pt.r, pt.r, pt.col)
    }
    ctx.globalAlpha = 1
    for (const pop of popups) {
      ctx.globalAlpha = clamp(pop.life)
      ctx.font = '800 22px "Barlow Condensed", sans-serif'
      ctx.textAlign = 'center'
      ctx.strokeStyle = '#0c2329'
      ctx.lineWidth = 4
      ctx.strokeText(pop.text, pop.x, pop.y)
      ctx.fillStyle = pop.col
      ctx.fillText(pop.text, pop.x, pop.y)
    }
    ctx.globalAlpha = 1
  }

  function step(dt, input = {}) {
    if (disposed) return
    time += dt
    notice -= dt
    if (notice <= 0 && live.textContent) live.textContent = ''

    // Always finish mid-air flip & plate landing arcs across phases.
    for (const it of items) {
      if (it.flipT > 0) {
        it.flipT += dt * 3.1
        if (it.flipT >= 1) it.flipT = 0
      }
      if (it.state === 'flying') {
        it.plateT += dt * 2.9
        if (it.plateT >= 1) {
          it.plateT = 1
          it.state = 'plated'
        }
      }
    }

    if (phase === 'cook') {
      // Optional arrow-key flame control for keyboard players.
      const dir = (input.right || input.forward ? 1 : 0) - (input.left || input.back ? 1 : 0)
      if (dir) heat = clamp(heat + dir * dt * 0.55)

      // Coastal wind gusts nudge flame temperature — counter with knob!
      windTimer -= dt
      if (windTimer <= 0) {
        windTarget = (Math.random() - 0.5) * (upgraded ? 0.55 : 0.95)
        windTimer = 3.2 + Math.random() * 2.8
      }
      windGust += (windTarget - windGust) * (1 - Math.exp(-dt * 2.2))

      const effHeat = clamp(heat + windGust * 0.25, 0.15, 1.15)
      const windBadge = $('#k-wind')
      if (Math.abs(windGust) < 0.16) {
        windBadge.textContent = 'Steady flame'
        windBadge.className = 'k-wind-badge steady'
      } else if (windGust < 0) {
        windBadge.textContent = 'Coastal gust · Turn flame up'
        windBadge.className = 'k-wind-badge gust'
      } else {
        windBadge.textContent = 'Flare-up · Dial flame down'
        windBadge.className = 'k-wind-badge hot'
      }

      const heatMul = 0.45 + effHeat * 0.95
      for (const it of items) {
        if (it.state !== 'cooking') continue
        const delta = dt * it.rate * heatMul
        if (it.face === 'A') it.sideA = Math.min(1.5, it.sideA + delta)
        else it.sideB = Math.min(1.5, it.sideB + delta)

        // Sizzling steam puffs on hot skillet!
        if (Math.random() < dt * (2 + effHeat * 5)) {
          const active = it.face === 'A' ? it.sideA : it.sideB
          particles.push({
            x: it.x + (Math.random() - 0.5) * 44,
            y: it.y + (Math.random() - 0.5) * 20,
            vx: windGust * 35 + (Math.random() - 0.5) * 14,
            vy: -32 - Math.random() * 28,
            life: 0.75,
            max: 0.75,
            col: active > 1.12 ? '#423632aa' : '#fff8e288',
            r: 4 + Math.random() * 5,
          })
        }
      }
    }

    // Update particles & popups.
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.life <= 0) particles.splice(i, 1)
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i]
      p.life -= dt
      p.y -= 28 * dt
      if (p.life <= 0) popups.splice(i, 1)
    }

    draw()
  }

  function dispose() {
    disposed = true
    observer.disconnect()
    controller.abort()
    bg.width = bg.height = 0
  }

  resize()
  draw()
  return { step, dispose }
}
