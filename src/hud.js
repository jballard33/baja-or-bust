import { approach, origin } from './geography.js'
import { nextStamp, instruction, stamps } from './passport.js'
import { road, beach, stops, clamp, cos, sin } from './route.js'
import {jobStatus, rankTitle} from './career.js'
import { duration, isNight } from './trip.js'

const paths = {
  jeep:'M3 17v-7h18v7zM5 10l1-6h12l1 6M4 17v3h3v-3m10 0v3h3v-3M6 13.5h.4m11.2 0h.4M10 13v1m2-1v1m2-1v1',
  skillet:'M2 10h14q0 8-7 8T2 10zm14 0 6-4M6 7Q8 5 6 3m5 4q2-2 0-4',
  book:'M4 4q0-2 3-2h13v17H7q-3 0-3 3V4m0 17q0 1 3 1h13M9 7h7M9 11h4',
  pause: 'M8 5v14M16 5v14',
  sound: 'M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 4q8 8 0 16',
  muted: 'M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6',
  camera: 'M3 6h4l2-3h6l2 3h4v14H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
  flag: 'M4 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  pin: 'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13zM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  tent: 'M3 20 15 3M21 20 9 3M2 20h20M9 20l3-6 3 6',
  fuel: 'M3 21V4h11v17M2 21h13M3 11h11M14 15h2q1 0 1 2t2 2 2-2V8l-4-4m1 2v3l3 2',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  close: 'M5 5l14 14M5 19 19 5',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  trophy: 'M7 3h10v6q0 6-5 6T7 9zM7 5H3q0 7 5 7m9-7h4q0 7-5 7M12 15v5M7 21h10',
  wave: 'M2 17q3-10 12-12 6-1 8 4-6-2-7 4-1 5 6 4M2 20q3 2 5 0t5 0 5 0 5 0',
  timer: 'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 0v3m7 2 1-1m-8 8 3-4',
  trail: 'M2 19 8.5 7l4.5 6.5 3.5-4.5L22 19ZM6 19l3-4 2.5 2.5L15 13l3 6',
  paint: 'M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4.5A4.5 4.5 0 0 0 12 3Z',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z',
  radio: 'M4 10h16v10H4zM6 10l11-6M8 15h.01M12 14h5M12 17h5',
}
export const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
export const el = (id) => document.getElementById(id)
const tool = (id, label, k) =>
  `<button id="${id}" aria-label="${label}" title="${label}" class="tool">${icon(k)}</button>`
export const logo =
  '<div class="logo"><span>BAJA</span> <b>OR BUST</b><svg viewBox="0 0 265 17"><path d="M1 12Q96 -2 265 4L220 7l12 1-114 2-79 6 14-4Z" fill="#fc652f"/></svg></div>'
export function surfControls() {
  return `<div class="field-controls">
    <button data-drive="left" title="Stall / 360">${icon('left')} Stall</button>
    <button data-drive="right" title="Pump / 360">${icon('right')} Pump</button>
    <button data-drive="down">${icon('down')} Drop</button><button data-drive="up">${icon('up')} Climb</button>
    <button class="wide-key" data-drive="brake"><span id="ride-action">Paddle</span><kbd>Space</kbd></button></div>`
}
export function setupHud() {
  document.body.insertAdjacentHTML(
    'beforeend',
    `
  <div id="hud">
    <div class="brand">${logo}
      <button id="waypoint"><span class="destination">${icon('pin')}</span><span><strong id="goal"></strong><small id="distance"></small></span></button>
    <div id="cargo" hidden></div></div>
    <div class="toptools">
      <button id="radio" title="Baja Radio station (G)" aria-label="Switch Baja Radio station">${icon('radio')}<span id="station">91.5 FM</span></button>
      <button id="clock">${icon('sun')}<span id="day"></span><i></i><span id="hour"></span></button>
      ${tool('camera', 'Change camera (C)', 'camera')}${tool('sound', 'Toggle sound', 'sound')}${tool('pause', 'Pause (Esc)', 'pause')}
    </div>
    <button id="map" title="Route map (M)" aria-label="Open route map"><canvas width="432" height="432" id="radar"></canvas><b>M</b></button>
    <button id="dash" title="Trip supplies" aria-label="Trip supplies"><canvas width="480" height="480" id="dial"></canvas></button>
    <button id="jeep" hidden>${icon('jeep')}<span>Try the Jeep</span></button>
    <button id="snapshot" hidden>${icon('camera')} Save postcard</button>
    <button aria-label="Open road passport" id="road-task" hidden><span id="task-mark"></span><span><strong id="task-place"></strong><small id="task-brief"></small></span><b id="task-range"></b></button>
    <div id="lesson" hidden>
      <div class="lesson-meta"><span>Quick start &nbsp; 1 / 3</span><button id="skip-guide">Skip tutorial</button></div>
      <strong>Drive through the gold flags</strong>
      <p>Hold <b>↑</b> to go &nbsp; · &nbsp; <b>← →</b> steer &nbsp; · &nbsp; <b>↓</b> brakes</p>
      <i id="lesson-meter"></i>
    </div>
    <div id="greeting" role="status" hidden></div>
    <div id="ghost-hud" hidden>
      <div class="ghost-head"><span class="ghost-dot"></span><strong id="ghost-vs">GHOST RIDE</strong><b id="ghost-gap">READY</b></div>
      <div class="ghost-track"><i id="ghost-bar-ghost"></i><b id="ghost-bar-you"></b></div>
    </div>
    <div id="hints"><span><kbd>↑</kbd><kbd>↓</kbd> Drive</span><span><kbd>←</kbd><kbd>→</kbd> Steer</span><span><kbd>Space</kbd> Brake</span><span id="honk-key"><kbd>B</kbd> Honk</span><span><kbd>C</kbd> Camera</span><span><kbd>M</kbd> Map</span></div>
    <div id="outings"><button id="light">${icon('sun')}Last Light</button><button id="trail">${icon('trail')}4×4 Trail</button><button id="beach">${icon('wave')}Beach day</button><button id="daily">${icon('timer')}Daily run</button><button id="compete">${icon('trophy')}Ranks</button></div>
    <button id="journal" title="Trip journal, rigs & gear (J)" aria-label="Trip journal, rigs and gear">${icon('book')}<span id="rank"></span></button>
    <div id="touch"><div>${Object.entries({left:'Steer left',right:'Steer right',down:'Brake and reverse',up:'Accelerate'}).map(([k,label]) => `<button type="button" aria-label="${label}" data-drive="${k}">${icon(k)}</button>`).join('')}</div></div>
  </div>
  <div id="panel" hidden></div><div id="toast" role="status"></div>`,
  )
}

function minimap(p, ghostPos = null) {
  const c = el('radar').getContext('2d')
  c.setTransform(2, 0, 0, 2, 216, 216)
  c.clearRect(-108, -108, 216, 216)
  function circle(r, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.fill()
  }
  circle(106, '#0b2530dc')
  circle(102, '#f3e4ba')
  circle(100, '#254743')
  c.save()
  c.beginPath()
  c.arc(0, 0, 97, 0, Math.PI * 2)
  c.clip()
  const center = road(p.s) + p.x
  const x = (s, k) => (road(s) - center - k) * 0.85
  c.fillStyle = '#e3bd81'
  c.fillRect(-100,-100,200,200)
  for (const side of [-1,1]) {
    for (const [i,color] of ['#f8da99','#69cbc5','#3cabb0','#228693'].entries()) {
      c.beginPath()
      for(let dy=118;dy>=-124;dy-=3) {
        const s=p.s-dy*1.25
        c.lineTo(x(s,-side*(beach(s,side)-10+i*7)),dy+15)
      }
      c.lineTo(side*146,-110)
      c.lineTo(side*146,140)
      c.fillStyle=color
      c.fill()
    }
  }
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const route = (col, size, from) => {
    c.beginPath()
    for (let j = from; j >= -115; j -= 2) {
      const s = p.s - j * 1.25
      c.lineTo(x(s, 0), j + 15)
    }
    c.strokeStyle = col
    c.lineWidth = size
    c.stroke()
  }
  route('#574138', 10, 110)
  route('#fff2d1', 7, 110)
  route('#f9712c', 4, 0)
  const next = nextStamp(p)
  if (next && next.s < p.s+123) {
    c.save()
    c.translate(x(next.s,-next.lane),15-(next.s-p.s)*.8)
    circle(8,'#102b31')
    circle(5,next.kind==='photo'?'#49f4ca':'#ffbf39')
    c.restore()
  }
  for (const stop of stops) {
    if (Math.abs(stop.s - p.s) > 126) continue
    c.save()
    c.translate(x(stop.s, 0), 15 - (stop.s - p.s) * 0.8)
    circle(9, '#493328')
    circle(6, '#ffbd32')
    c.restore()
  }
  if (ghostPos && Math.abs(ghostPos.s - p.s) < 130) {
    c.save()
    c.translate(x(ghostPos.s, -ghostPos.x), 15 - (ghostPos.s - p.s) * 0.8)
    circle(9.5, 'rgba(78, 246, 255, 0.35)')
    circle(6.2, '#07222c')
    circle(4.4, '#62fcff')
    c.restore()
  }
  c.translate(0, 15)
  c.rotate(p.heading)
  c.beginPath()
  c.moveTo(0, -16)
  c.lineTo(11, 12)
  c.lineTo(0, 8)
  c.lineTo(-11, 12)
  c.closePath()
  c.lineWidth = 5
  c.strokeStyle = '#102f39'
  c.stroke()
  c.fillStyle = '#fff'
  c.fill()
  c.restore()
  c.save()
  c.translate(0, -91)
  circle(11.5, '#152e35')
  c.fillStyle = '#fff8dc'
  c.font = '800 14px Barlow'
  c.textAlign = 'center'
  c.fillText('S', 0, 5)
  c.restore()
}
function dial(p) {
  const c = el('dial').getContext('2d')
  c.setTransform(2, 0, 0, 2, 240, 240)
  c.clearRect(-120, -120, 240, 240)
  const arc = (r, a, b, color, size) => {
    c.beginPath()
    c.strokeStyle = color
    c.lineWidth = size
    c.arc(0, 0, r, a, b)
    c.stroke()
  }
  const text = (str, x, y, size, col = '#fffae8', italic = false) => {
    c.fillStyle = col
    c.textAlign = 'center'
    c.font = (italic ? 'italic ' : '') + '800 ' + size + 'px "Barlow Condensed"'
    c.fillText(str, x, y)
  }
  const start = Math.PI * 0.756,
    length = 1.488 * Math.PI,
    speed = Math.round(Math.abs(p.speed) * 3.6)
  c.beginPath()
  c.arc(0, 0, 107, 0, Math.PI * 2)
  const gradient = c.createLinearGradient(0, -96, 0, 108)
  gradient.addColorStop(0, '#122831c9')
  gradient.addColorStop(1, '#0c1e25f5')
  c.fillStyle = gradient
  c.fill()
  arc(106, 0, Math.PI * 2, '#fff3cf94', 1.6)
  arc(99, start, start + length, '#f5eedc70', 4)
  arc(99, start, start + length * clamp(speed / 150, 0.01, 1), '#ffb736', 6)
  for (let i = 0; i <= 30; i++) {
    const a = start + (i * length) / 30
    arc(i % 3 ? 90 : 87, a - 0.008, a + 0.008, i >= 25 ? '#ff703c' : '#fff9e8', i % 3 ? 6 : 12)
    if (i % 6 === 0) text(String(i * 5), cos(a) * 70, sin(a) * 70 + 5, 14)
  }
  const needle = start + length * clamp(speed / 150)
  c.save()
  c.rotate(needle)
  c.fillStyle = '#ff6433'
  c.beginPath()
  c.moveTo(77, 0)
  c.lineTo(109, -4)
  c.lineTo(109, 4)
  c.fill()
  c.restore()
  text(String(speed), -3, 23, 79, '#fffdf1', true)
  text('KM/H', -14, 46, 15, '#f5ebd5')
  c.beginPath()
  c.roundRect(11, 31, 21, 19, 4)
  c.fillStyle = '#ffbc39'
  c.fill()
  text(
    p.speed < 0 ? 'R' : p.speed > 0 ? Math.min(6, Math.floor(speed / 23) + 1) : 'P',
    21.5,
    46,
    16,
    '#152932',
  )
  c.save()
  c.translate(-47, 58)
  c.scale(0.81, 0.81)
  c.lineWidth = 2.2
  c.lineJoin = 'round'
  c.strokeStyle = p.fuel < 20 ? '#ff6743' : '#fff7df'
  c.stroke(new Path2D(paths.fuel))
  c.restore()
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i < p.fuel / 10 ? (p.fuel < 20 ? '#ff6743' : '#ffbf45') : '#506066'
    c.fillRect(-21 + i * 6.9, 64, 5, 8)
  }
}
export function hud(p, ghostInfo = null) {
  const waypoint = approach.find(a => a.s > p.s) || stops[p.stop]
  const here = approach.findLast(a => a.s <= p.s)
  const city = here && p.s < 0 && p.s - here.s < 62
  el('goal').textContent = p.date ? 'Punta Baja Sprint' : city ? here.name : waypoint.name
  const d = Math.max(0, waypoint.s - p.s)
  el('distance').textContent = p.date
    ? `${duration(p.elapsed + p.penalty)}  •  ${p.hits}/9 gates`
    : city ? `${waypoint.name} · ${Math.ceil(d)} m` : `${d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.ceil(d) + ' m'}  •  ${waypoint.kind}`
  el('cargo').hidden=!p.job&&!isNight(p)
  if(p.job)el('cargo').textContent=p.job.cargo+' · '+jobStatus(p)
  else if(isNight(p))el('cargo').textContent='🌙 Night drive · Watch for cattle · '+(p.highBeams!==false?'Lightbar ON (H)':'Low beams (H)')
  el('day').textContent = 'Day ' + p.day
  const clockIcon = el('clock').querySelector('svg path')
  if (clockIcon) clockIcon.setAttribute('d', paths[isNight(p) ? 'moon' : 'sun'])
  const h = Math.floor(p.clock / 60) % 24
  el('hour').textContent =
    (h % 12 || 12) + ':' + String(Math.floor(p.clock % 60)).padStart(2, '0') + (h >= 12 ? ' PM' : ' AM')
  const learning = !el('lesson').hidden
  const underway = p.s > (p.routeStart ?? 0) + 12
  el('hints').classList.toggle('gone',underway || learning)
  el('honk-key').hidden = !!p.date
  el('outings').hidden=!!p.date || underway || learning
  if (learning) el('lesson-meter').style.width = 100 * clamp((p.s-origin)/(stamps[0].s-origin)) + '%'
  const lastStamp = stamps[p.stamps?.at(-1)]
  el('snapshot').hidden = !(lastStamp?.kind==='photo' && Math.abs(p.s-lastStamp.s) < 11 && Math.abs(p.speed)<1)
  const task = nextStamp(p)
  el('road-task').hidden = learning || !underway || !task
  if (task && !el('road-task').hidden) {
    const dist = Math.ceil(task.s - p.s)
    const photo = task.kind==='photo'
    const missed = p.lastMiss === task.id && dist <= 0
    const target = photo ? 0 : task.speed / 3.6
    const braking = (photo || task.kind==='slow') && p.speed > target+1 &&
      dist >= 0 && dist < (p.speed*p.speed-target*target)/27 + p.speed*.32
    el('task-mark').textContent = missed ? '↶' : task.lane>0 ? '↗' : '↖'
    el('task-place').textContent = task.name + '  ·  ' + p.stamps.length + '/' + stamps.length + (p.chain>1 ? '  ×'+Math.min(4,p.chain) : '')
    el('task-brief').textContent = missed ? 'Reverse to retry' : instruction(task)
    el('road-task').classList.toggle('braking',braking)
    el('task-range').textContent = photo && Math.abs(dist)<=9 ? 'STOP' : braking ? '↓ BRAKE' : Math.abs(dist)+' m'
    el('road-task').classList.toggle('photo-task',photo)
  }
  el('journal').hidden=!!p.date || learning
  const jeep = el('jeep')
  jeep.hidden = !!p.date || !!p.practice || Math.abs(p.speed) > 0.2
  if (!jeep.hidden) {
    const label = p.career?.rig === 'wrangler' ? 'Jeep 4×4' : 'Try the Jeep'
    if (jeep.lastElementChild.textContent !== label) jeep.lastElementChild.textContent = label
  }
  if(!p.date)el('rank').textContent=rankTitle(p)+' · Lv '+(1+Math.floor(p.career.xp/400))
  const ghostHud = el('ghost-hud')
  if (ghostHud) {
    const showGhost = !!p.date && !!ghostInfo?.active && !p.finished
    ghostHud.hidden = !showGhost
    if (showGhost) {
      el('ghost-vs').textContent = 'GHOST · ' + (ghostInfo.label || 'BAJA PRO').toUpperCase()
      const gapEl = el('ghost-gap')
      const gs = ghostInfo.pos ? ghostInfo.pos.s : ghostInfo.finished ? 650 : 0
      const delta = Math.round(p.s - gs)
      if (!ghostInfo.started) {
        gapEl.textContent = 'READY'
        gapEl.className = 'even'
      } else if (delta >= 3) {
        gapEl.textContent = `+${delta} m AHEAD`
        gapEl.className = 'ahead'
      } else if (delta <= -3) {
        gapEl.textContent = `${delta} m BEHIND`
        gapEl.className = 'behind'
      } else {
        gapEl.textContent = 'NECK & NECK'
        gapEl.className = 'even'
      }
      el('ghost-bar-you').style.left = clamp(p.s / 650) * 100 + '%'
      el('ghost-bar-ghost').style.left = clamp(gs / 650) * 100 + '%'
    }
  }
  minimap(p, ghostInfo?.pos || null)
  dial(p)
}
