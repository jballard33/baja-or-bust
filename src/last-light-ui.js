import './last-light.css'
import { icon, el, surfControls } from './hud.js'
import { surfSession } from './surf.js'
import { downloadPng, lightInvite, sendLight } from './share.js'
import { paintResult, snapshot } from './last-light-card.js'
import {
  beach, forkFlags, lines, sets, newRun, nextFlag, driveRun, total,
  roadPoints, difference, lightCode, decodeLight, readLightInvite,
} from './last-light.js'

const signed = n => n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '±0'
function newSeed(previous) {
  if (!previous) return 1 + Math.floor(Math.random() * sets)
  const choice = 1 + Math.floor(Math.random() * (sets - 1))
  return choice >= previous ? choice + 1 : choice
}
const back = '<button class="close" data-action="exitlight" aria-label="Back to road trip">' + icon('close') + '</button>'
const pad = (dir, label) => `<button data-drive="${dir}" aria-label="${label}">${icon(dir)}</button>`

export function lastLightSession({ panel, view, button, cue, clear, read, write, exit, friend, activity }) {
  const canvas = view.renderer.domElement
  // A shared link skips the normal HUD, which usually loads the postcard font.
  document.fonts.load('98px "Permanent Marker"')
  let run, target, best, bestKey, wave, stage, paused, roadShot, waveShot, airShot
  let flash, flashTime, invite, tube = 0, previewTime = 0
  function show(mode, html) {
    clear()
    stage = mode
    panel.dataset.stage = mode
    panel.classList.toggle('field', mode === 'road' || mode === 'wave')
    panel.innerHTML = html
  }
  function reset(seed) {
    wave?.dispose()
    wave = roadShot = waveShot = airShot = null
    paused = false
    tube = flashTime = 0
    run = newRun(seed)
    bestKey = 'baja.light.1.' + seed
    best = decodeLight(read(bestKey, ''))
    if (best?.seed !== seed) best = null
    target = friend || best
    view.markGates(forkFlags)
    view.reset(run.rig)
  }

  function briefing(other) {
    friend = other
    reset(friend?.seed ?? newSeed(run?.seed))
    const { height, wind, period } = run.course.wave
    show('brief', `<section class="sheet" role="dialog" aria-label="Last Light at Rosarito">${back}
      <div class="tag">${icon('sun')} San Diego to Rosarito</div>
      <div>
        <h1>Last Light</h1>
        <div class="light-weather">Set ${run.seed} &nbsp; / &nbsp; ${height.toFixed(1)} m swell · ${period}s · ${wind} kt</div>
        ${target ? `<div class="light-rival">${friend ? 'Friend’s score' : 'Your best'} to beat
          <strong>${total(target)} pts</strong>${lines[target.line].name} · ${roadPoints(target)} road + ${target.surf} surf</div>` : ''}
        <p>You have <b>60 seconds</b> until sunset. Steer through the first flags to choose your line.</p>
      </div>
      <div>
        <div class="light-fork"><div>↖ Slalom<small>${lines.slalom.gates} gates · ${lines.slalom.value} each<br>Switch every gate</small></div><div>Coast ↗<small>${lines.coast.gates} gates · ${lines.coast.value} each<br>+${lines.coast.extra}s on the wave</small></div></div>
        <p>Hit the center for <b>+100</b>. Reach the beach fast for more surf time. Drop ↓ and climb ↑ to chain turns.</p>
        ${button('startlight','Drive to the surf','Enter',true,false,'flag')}
        ${button('entercode','Enter code','or paste link')}
        <div id="light-code" hidden><input type="text" maxlength="512" autocomplete="off" autocapitalize="none" spellcheck="false"
          aria-label="Challenge code or link" placeholder="Paste code or link">${button('openlight','Open challenge')}</div>
        <small class="light-note" role="status">Your trip and gear stay saved.</small>
      </div>
    </section>`)
  }

  function playScreen(mode) {
    const road = mode === 'road'
    show(mode, `<div class="light-hud">
      <div class="light-score"><b id="light-total"></b><small id="light-chase"></small></div>
      <div class="light-time">${icon('sun')}<b id="light-left"></b></div>
      <button class="tool" data-action="lightpause" aria-label="Pause Last Light">${icon('pause')}</button>
    </div>
    ${road ? `<div class="light-guide"><strong id="light-aim"></strong><span id="light-range"></span>
      <div id="light-track"><i></i><b></b></div></div>
      <div id="light-call" role="status"></div>
      <div class="field-controls light-pedals">${pad('left','Steer left')}${pad('right','Steer right')}${pad('down','Brake')}${pad('up','Accelerate')}</div>`
      : `<div id="light-surf-hint" class="field-hint"></div>
        <div class="field-bottom" data-carve>${surfControls()}</div>`}`)
  }

  function start() {
    reset(run.seed)
    playScreen('road')
  }

  function scoreHud(seconds) {
    const points = total(run)
    el('light-total').textContent = points + ' pts'
    const gap = target && total(target) - points
    const chase = el('light-chase')
    if (target) {
      const rival = friend ? 'friend' : 'best'
      if (stage === 'wave' && run.ride / 10 - seconds < 2.2) {
        chase.textContent = 'Road ' + signed(roadPoints(run) - roadPoints(target)) + ' vs ' + rival
      } else chase.textContent = gap < 0 ? 'Ahead by ' + (-gap) : (gap + 1) + ' to beat ' + rival
    } else {
      chase.textContent = stage === 'wave' ? 'Rosarito · Surf' :
        run.line ? lines[run.line].name + ' · ' + run.hits + '/' + lines[run.line].gates : 'Last Light'
    }
    el('light-left').textContent = Math.ceil(seconds) + 's'
    el('light-left').classList.toggle('urgent', seconds <= 10)
  }

  function roadHud() {
    scoreHud(run.seconds)
    const gate = nextFlag(run)
    const aim = el('light-aim')
    aim.textContent = !run.line ? '↖ Slalom  /  Coast ↗' : !gate ? 'Rosarito · ↓ Drop' :
      (gate.lane < 0 ? '↖ Left' : 'Right ↗') + ' · ' + (run.rig.gate + 1) + '/' + lines[run.line].gates
    el('light-range').textContent = Math.ceil((gate?.s ?? beach) - run.rig.s) + ' m'
    const track = el('light-track')
    track.hidden = !gate
    if (gate) {
      track.classList.toggle('split', !run.line)
      track.classList.toggle('coast', run.line === 'coast')
      track.style.setProperty('--gate', (50 + gate.lane / 12 * 100) + '%')
      track.style.setProperty('--rig', (50 + run.rig.x / 12 * 100) + '%')
    }
    el('light-call').textContent = flashTime > 0 ? flash :
      !run.started ? 'Hold ↑ for gas · Tap ← → to steer' :
      !run.line ? 'Left for points · Right for +4s' :
      !gate ? 'Get ready · ↓ Drop then ↑ carve' : Math.round(run.rig.speed * 3.6) + ' km/h · Center +100'
  }

  function gateFeedback(event) {
    if (event.bump) view.bump()
    const first = run.rig.gate === 1 && !event.bump
    if (first) view.markGates(run.course[run.line])
    cue(event.bump ? 'bump' : event.miss ? 'error' : event.center ? 'success' : 'pickup')
    const result = event.bump ? 'Shoulder · Speed lost' : event.miss ||
      (event.center ? 'Dead center! ' : '') + '+' + event.points
    flash = (first ? (run.line === 'coast' ? 'Coast +4s · ' : 'Slalom · ') : '') + result
    flashTime = 1.3
  }

  function catchWave() {
    activity.mark('light_wave')
    playScreen('wave')
    cue('splash')
    wave = surfSession({
      renderer: view.renderer, conditions: run.course.wave, rideSeconds: run.ride / 10, cue,
      done: finish,
    })
  }

  function step(dt, input) {
    if (paused) return
    if (stage === 'brief') {
      previewTime += dt
      if (previewTime >= 0.065) {
        view.render(run.rig, previewTime, 'menu', input)
        previewTime = 0
      }
    } else if (stage === 'road') {
      flashTime -= dt
      const moving = run.started
      const event = driveRun(run, input, dt, gateFeedback)
      if (!moving && run.started) activity.play('light_start')
      if (event === 'wave') {
        catchWave()
        return surfStep(0, input)
      }
      view.render(run.rig, dt, 'drive', input)
      if (!roadShot && run.rig.s >= -1090) roadShot = snapshot(canvas, 0.58)
      if (event === 'dark') {
        show('dark', `<section class="sheet">${back}<div class="tag">Last Light</div><h1>Sunset on the road</h1>
          <p>${Math.ceil(beach - run.rig.s)} m short. Stay on asphalt and hold ↑ to reach the wave.</p>
          ${button('startlight','Retry','R',true)}${button('exitlight','Back to trip')}</section>`)
        return
      }
      roadHud()
    } else if (stage === 'wave') surfStep(dt, input)
  }

  function surfStep(dt, input) {
    const status = wave.step(dt, input)
    if (stage !== 'wave') return
    run.surf = status.score
    tube = status.tube
    scoreHud(status.remaining)
    const action = el('ride-action')
    action.textContent = status.action
    action.closest('.field-controls').dataset.turn = status.turn
    const hint = el('light-surf-hint')
    hint.textContent = status.hint
    hint.classList.toggle('reverse', status.reverse)
    hint.style.setProperty('--travel', status.turnProgress)
    const ridden = run.ride / 10 - status.remaining
    if (!waveShot && ridden >= 0.65) waveShot = snapshot(canvas, 0.5)
    if (status.airborne && !airShot) airShot = ridden
    if (status.airborne && ridden - airShot >= 0.45) {
      waveShot = snapshot(canvas, 0.44, waveShot)
      airShot = Infinity
    }
  }

  function finish(tricks) {
    activity.mark('light_finish')
    run.surf = tricks.score
    waveShot ??= snapshot(canvas, 0.5)
    wave.dispose()
    wave = null
    cue('success')
    const points = total(run)
    const record = !best || points > total(best)
    if (record) write(bestKey, lightCode(run))
    const vs = target && difference(run, target)
    const title = !vs ? 'Made sunset!' : !vs.margin ? 'Dead heat!' :
      vs.margin > 0 ? (friend ? 'Won by ' : 'New best +') + vs.margin :
        friend ? 'Lost by ' + -vs.margin : -vs.margin + ' off best'
    const route = lines[run.line]
    const split = (name, value, delta) => `<div><small>${name}</small><strong>${value}</strong>
      ${vs ? `<b class="${delta < 0 ? 'behind' : ''}">${signed(delta)}</b>` : ''}</div>`
    const tip = finishNote(run, vs, tricks)
    invite = lightInvite(run)
    show('score', `<section class="sheet light-result" role="dialog" aria-label="Last Light results">${back}
      <div class="light-print"><canvas id="light-print" aria-label="Last Light at Rosarito result postcard"></canvas></div>
      <div class="light-summary"><div class="tag">${icon('sun')} Last Light · Set ${run.seed}</div>
      <h1>${title}</h1>
      <div class="light-final">${points} pts <small>${target ? 'vs ' + (friend ? 'friend ' : 'best ') + total(target) : 'Personal best'}</small></div>
      <div class="light-splits">${split('Road · ' + route.name,roadPoints(run),vs?.road)}${split('Surf · ' + (run.ride / 10).toFixed(1) + 's',run.surf,vs?.wave)}</div>
      <p>${run.hits}/${route.gates} gates · ${run.centers} centered · ${tricks.turns} ${tricks.turns === 1 ? 'turn' : 'turns'}<br>${tip}</p>
      ${button('startlight','Retry same set','R',true,false,'flag')}
      <div class="light-links">${navigator.share ? button('sendlight','Share') : ''}${button('copylight',invite.url ? 'Copy challenge link' : 'Copy challenge code')}</div>
      <small class="light-note" role="status" hidden></small>
      <input readonly aria-label="Copy challenge manually" hidden>
      ${button('printlight','Save postcard','PNG',false,false,'camera')}
      <div class="light-links">${button('newlight','New swell')}${button('exitlight','Back to trip')}</div>
      </div></section>`)
    paintResult(el('light-print'), run, roadShot, waveShot, tricks)
  }

  function pause() {
    if (paused || !['road', 'wave'].includes(stage)) return
    paused = true
    clear()
    panel.classList.remove('field')
    panel.dataset.stage = 'paused'
    panel.innerHTML = `<section class="sheet"><div class="tag">Last Light · Set ${run.seed}</div>
      <h1>Paused</h1>${button('continuelight','Resume','Esc',true)}
      ${button('startlight','Retry same set','R')}${button('exitlight','Back to trip')}</section>`
  }

  async function action(name) {
    if (name === 'startlight') start()
    if (name === 'exitlight') exit()
    if (name === 'newlight') briefing(null)
    if (name === 'lightpause') pause()
    if (name === 'continuelight') {
      paused = false
      playScreen(stage)
    }
    if (name === 'entercode') {
      el('light-code').hidden = false
      el('light-code').querySelector('input').focus()
    }
    if (name === 'openlight') {
      const other = readLightInvite(el('light-code').querySelector('input').value)
      if (other) briefing(other)
      else panel.querySelector('.light-note').textContent = 'Invalid code. Paste the entire Last Light code or link.'
    }
    if (name === 'printlight') {
      downloadPng(el('light-print'), 'last-light-' + run.seed)
      activity.mark('postcard')
    }
    if (name === 'sendlight' || name === 'copylight') {
      const note = panel.querySelector('.light-note')
      const result = await sendLight(invite, name === 'sendlight')
      if (result === 'copied' || result === 'shared') activity.shared('light')
      if (!note.isConnected || result === 'cancelled' || result === 'shared') return
      note.hidden = false
      note.textContent = result === 'manual' ? 'Select and copy your challenge below.' :
        invite.url ? 'Link copied. Send it to a friend.' : 'Code copied. Paste it in Last Light → Enter code.'
      const field = panel.querySelector('input')
      field.hidden = result !== 'manual'
      if (!field.hidden) {
        field.value = invite.url || lightCode(run)
        field.focus()
        field.select()
      }
    }
  }

  function keydown(e) {
    if (e.target.closest?.('input')) {
      if (e.code === 'Escape') e.target.blur()
      else if (stage === 'brief' && e.code === 'Enter') action('openlight')
      return
    }
    if (e.code === 'KeyR') start()
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (paused) action('continuelight')
      else if (stage === 'road' || stage === 'wave') pause()
      else exit()
    }
    if (e.code === 'Enter' && !e.target.closest?.('button')) {
      if (paused) action('continuelight')
      else if (['score', 'dark', 'brief'].includes(stage)) start()
    }
  }

  briefing(friend)
  return {
    action, keydown, step, pause,
    get mode() { return paused ? 'menu' : stage === 'road' ? 'drive' : stage === 'wave' ? 'surf' : 'menu' },
    get rig() { return run.rig },
    get tube() { return tube },
    dispose() {
      wave?.dispose()
      delete panel.dataset.stage
    },
  }
}

function finishNote(run, vs, tricks) {
  if (vs) {
    if (!vs.margin) return 'One extra point takes the rematch.'
    if (vs.margin > 0 && vs.road < 0) return 'You made up ' + -vs.road + ' on the wave and took the lead.'
    if (vs.margin < 0 && vs.road > 0) return 'You led by ' + vs.road + ' before the surf. Tap Snap as you turn.'
    if (vs.margin > 0 && vs.wave < 0) return 'Your ' + vs.road + '-point road lead held through the surf.'
    if (vs.margin < 0 && vs.wave > 0) return 'You clawed back ' + vs.wave + ' on the wave. Aim for gate centers.'
    if (Math.abs(vs.wave) > Math.abs(vs.road)) return vs.wave > 0 ?
      'Surf made the difference. Try a 360 with ← or → in the air.' :
      'Most points lost on the wave. Tap Snap as you turn.'
  }
  if (!tricks.turns) return 'Follow the lit arrows to chain turns on the wave.'
  const route = lines[run.line]
  if (run.hits < route.gates) return 'One more ' + route.name + ' gate is worth ' + route.value + ' pts.'
  if (run.centers < run.hits) return 'Each gate hit dead center adds 100 pts.'
  return 'Climb with ↑ + Snap, then tap ← or → to spin.'
}
