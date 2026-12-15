import './style.css'
import './field.css'
import './guide.css'
import { createActivity } from './activity.js'
import { createControls, bindTouchControls } from './controls.js'
import { origin, approach, kilometerEnd } from './geography.js'
import { driveStamp, stamps, instruction, nextStamp } from './passport.js'
import {kitchenSession} from './kitchen.js'
import {campingSession} from './camping.js'
import {crawlSession} from './crawl.js'
import { wrangler } from './rig-catalog.js'
import {drawBajaMap,realKm,formatCoords,bajaCoords} from './baja-map.js'
import {expedition,forecast,goals,gear,equipped,knowsShrimp,purchase,level,rankTitle,recordStreak,reward,finishes,choosePaint,rigCatalog,activeRig,ownsRig,selectOrUnlockRig,jobOffer,acceptJob,settleJob} from './career.js'
import { setupHud, hud, el, icon, surfControls } from './hud.js'
import { createView } from './view.js'
import { newTrip, drive, dailyGates, dayCode, duration, advance, surface, park, isNight } from './trip.js'
import { stops, clamp, coast } from './route.js'
import { RoadAudio } from './audio.js'
import { surfSession } from './surf.js'
import { record, encode, decode, ghostAt, proGhost } from './ghost.js'
import { postcard, challengeText, tripShareText } from './share.js'
import {
  buildSprintBoard,
  buildCrawlBoard,
  buildLightBoard,
  sanitizeName,
  crawlChallengeText,
  parseCrawlChallenge,
  getFriends,
  recordFriend,
  fetchGlobalBoard,
  submitGlobalScore,
} from './leaderboard.js'
import { renderCompeteSheet } from './compete.js'
import { lightFromQuery } from './last-light.js'
import { lastLightSession } from './last-light-ui.js'

const audio = new RoadAudio()
const canvas = el('view')
let view
try {
  view = createView(canvas, honk)
} catch (err) {
  document.body.innerHTML =
    '<main class="unavailable"><h1>Baja or Bust</h1><p>The game needs WebGL 2. Open this file in a current browser with graphics acceleration enabled.</p></main>'
  throw err
}
setupHud()
const saveKey = 'baja.trip.1'
const memory = new Map()
function read(key, fallback) {
  if (memory.has(key)) return JSON.parse(memory.get(key))
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
function write(key, data) {
  const serialized = JSON.stringify(data)
  memory.set(key, serialized)
  try {
    localStorage.setItem(key, serialized)
    return true
  } catch {
    return false
  }
}
const activity = createActivity(window, read('baja.statsOff', false))
const guideKey = 'baja.guide.1'
let guideVisible = false, friendGhost = false
let lesson = '', savedTrip = null
function load() {
  const saved = read(saveKey, {})
  const trip = { ...expedition(), ...saved }
  // Fresh pre-update saves were parked at Ensenada. Keep all trips in progress.
  if (saved.routeStart == null) {
    if (saved.s === 0 && !saved.elapsed && !saved.stop && !saved.atStop) trip.s = origin
    park(trip)
  }
  return trip
}
let p = load(),
  previewTrip = null,
  state = '',
  gates = [],
  mini = null,
  challenge = '',
  target = 0,
  started = false
let muted = read('baja.muted', false),
  toastTimer,
  lastSave = 0,
  surfTube = 0
const controls = createControls()
const { input, clear: clearKeys } = controls
const panel = el('panel')
let samples = [],
  opponent = [],
  friendReplay = '',
  friendName = '',
  ghostLabel = 'Baja Pro',
  ghostPos = null,
  sprintOrigin = null
const params = new URLSearchParams(location.search)
const store = { read, write }
const driverName = () => sanitizeName(read('baja.callsign', 'You'))
let crawlChallenge = null, lastCrawlResult = null, activeCompeteTab = 'sprint'
if (/^\d{4}-\d\d-\d\d$/.test(params.get('sprint'))) {
  challenge = params.get('sprint')
  friendReplay = params.get('ghost') || ''
  friendName = params.get('name') ? sanitizeName(params.get('name')) : ''
  target = clamp(Math.floor(Number(params.get('beat')) || 0), 0, 999999)
  if (target > 0) {
    recordFriend(store, 'sprint', challenge, {
      name: friendName || 'Friend',
      rig: friendReplay ? 'Ghost Ride' : 'Ghost',
      ticks: target,
      ...(friendReplay ? { ghost: friendReplay } : {}),
    })
  }
}
if (/^\d{4}-\d\d-\d\d$/.test(params.get('crawl'))) {
  crawlChallenge = parseCrawlChallenge(location.search)
  if (crawlChallenge && crawlChallenge.score > 0) {
    recordFriend(store, 'crawl', crawlChallenge.date, {
      name: crawlChallenge.name,
      rig: `${crawlChallenge.hits}/10 gates`,
      score: crawlChallenge.score,
    })
  }
}
function save() {
  if (state === 'light' || p.date || p.practice || savedTrip || sprintOrigin) return
  const copy = { ...p }
  park(copy)
  write(saveKey, copy)
}
function toast(message) {
  el('toast').textContent = message
  el('toast').classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el('toast').classList.remove('on'), 2300)
}
let greetingTimer, lastHonk = -Infinity
let hinted = read('baja.hornHint.1', false)
function greeting(message, duration, badge) {
  const label = el('greeting')
  label.hidden = false
  label.textContent = message
  if (badge) {
    const detail = document.createElement('span')
    detail.textContent = badge
    label.append(detail)
  }
  clearTimeout(greetingTimer)
  greetingTimer = setTimeout(() => { label.hidden = true }, duration)
}
function dismissHornHint() {
  hinted = true
  write('baja.hornHint.1', true)
}
function honk() {
  if (state !== 'drive' || p.date || p.practice || p.atStop || p.finished) return
  const now = performance.now()
  if (now - lastHonk < 740) return
  lastHonk = now
  activity.mark('horn')
  const reply = view.greet(p.s)
  audio.honk(reply)
  if (!hinted) dismissHornHint()
  if (!reply) return greeting('¡Hola!', 580)
  const words = { sedan:'¡Buenas!', pickup:'¡Buen viaje!', colectivo:'¡Qué onda!', cow:'¡Muuu!', vocho:'¡Órale!' }
  const earned = reward(p, 'honk', { reply })
  const badge = !earned ? '' : p.friends.length === 3 ? '+1 gear credit' : 'Road friends ' + p.friends.length + '/3'
  if (earned) save()
  greeting(words[reply], earned ? 1900 : 920, badge)
}
function switchState(next) {
  previewTrip = null
  mini?.dispose?.()
  mini=null
  state=next
  panel.classList.remove('field','guided')
  panel.dataset.mode=next
  clearKeys()
  el('toast').classList.remove('on')
  el('greeting').hidden = true
  clearTimeout(greetingTimer)
  el('hud').hidden = next !== 'drive'
  panel.hidden = next === 'drive'
  panel.innerHTML = ''
  if (next === 'drive') hud(p)
}
function button(id, label, hint = '', primary = false, disabled = false, symbol = '') {
  return `<button data-action="${id}" class="action ${primary ? 'primary' : ''}" ${disabled ? 'disabled' : ''}>${symbol ? icon(symbol) : ''}<span>${label}</span>${hint ? '<small>' + hint + '</small>' : ''}</button>`
}
function sheet(next, title, tag, content, closable = true) {
  switchState(next)
  panel.innerHTML = `<section class="sheet" role="dialog" aria-label="${title}">${closable ? '<button class="close" data-action="close" aria-label="Close">' + icon('close') + '</button>' : ''}<div class="tag">${tag}</div><h1>${title}</h1>${content}</section>`
}
function supplies() {
  return (
    '<div class="resources">' +
    [
      ['Fuel', Math.ceil(p.fuel) + '%'],
      ['Energy', Math.ceil(p.energy) + '%'],
      ['Meals', p.meals],
      ['Cash', '$' + p.cash],
    ]
      .map(([label, n]) => `<span>${label}<strong>${n}</strong></span>`)
      .join('') +
    '</div>'
  )
}
const resume = () => switchState('drive')
function startGuide(replay = false) {
  if (replay) {
    save()
    savedTrip = p
    p = expedition(savedTrip)
  }
  lesson = 'road'
  el('lesson').hidden = false
  view.reset(p)
  resume()
}
function endGuide() {
  if (guideVisible && lesson !== 'share') activity.mark('guide_skip')
  guideVisible = false
  write(guideKey,true)
  lesson = ''
  el('lesson').hidden = true
  if (savedTrip) {
    p = savedTrip
    savedTrip = null
    view.reset(p)
  }
}
function skipGuide(){
  endGuide()
  home()
}
function stages(n) {
  return '<div class="guide-stages">'+[1,2,3].map(i=>'<i class="'+(i<=n?'on':'')+'"></i>').join('')+'</div>'
}
function trailLesson(score) {
  activity.mark('guide_road')
  park(p)
  save()
  lesson = 'trail'
  el('lesson').hidden = true
  sheet('briefing',score===null?'Try that gate again':'First rock crawl',icon('trail')+'Quick start · 2 / 3',
    stages(2)+'<div class="guide-badge">'+(score===null?'Trail gate missed':score?'Harbor Drive · +'+score+' pts':'Harbor Drive · Gate missed')+'</div>'+
    '<p>Try the first 17 m of Misión Santa María near Cataviña. Keep <b>4-LO</b> engaged, hold ↑ and ease right between the granite boulders and flags. Use <b>C</b> to spot a wheel or <b>R</b> to winch out.</p>'+
    button('learncrawl','Try the rock crawl','Enter',true,false,'trail')+
    button('learnshare','Skip to sharing')+button('skipguide','Back to the drive'),false)
}
function shareLesson(hit) {
  activity.mark('guide_share')
  if (hit) activity.mark('guide_hit')
  lesson = 'share'
  sheet('graduate','Race a friend',icon('flag')+'Quick start · 3 / 3',
    stages(3)+(hit?'<div class="guide-badge">First trail gate cleared!</div>':'')+
    '<p>Send a friend the same nine gates. Finish a <b>Daily run</b> first to include your time and a ghost they can race.</p>'+
    button('share','Copy daily challenge','',false,false,'timer')+
    '<p>Open the map with <b>M</b> or tap it. Camps let you surf, cook and sleep. Earn five stamps for two gear credits in your <b>journal (J)</b>.</p>'+
    button('skipguide',savedTrip?'Return to your trip':'Drive to the border','Enter',true,false,'right')+
    button('light','Last Light at Rosarito','Drive + surf',false,false,'sun')+
    button('learnrace','Start a daily run'),false)
}
function passport() {
  const next = nextStamp(p)
  sheet('passport','Road passport',icon('flag')+p.stamps.length+' / '+stamps.length+' stamps · '+p.score+' pts',
    '<p>Cross the gold flags in the marked lane. Watch the speed target. Stop inside a turquoise box for a photo stamp.</p>'+
    '<div class="passport-summary">Best streak <b>'+p.longestChain+'</b> · Chain stamps for up to <b>4× points</b>. Five stamps earn two gear credits.</div>'+
    (next?'<div class="job-card"><strong>'+next.name+' · '+Math.max(0,Math.ceil(next.s-p.s))+' m</strong><p>'+instruction(next)+'</p></div>':'')+
    (p.stamps.length?'<div class="earned-stamps">'+p.stamps.map(id=>'<span>'+stamps[id].name+'</span>').join('')+'</div>':'')+
    button('close','Back to the trip','',true)+button('sharecard','Copy trip recap','',false,false,'trophy')+
    button('journal','Goals & gear','J',false,false,'book'))
}
function home() {
  if (previewTrip && lesson === 'road') return resume()
  if(lesson) endGuide()
  if (p.incident) incident(p.incident)
  else if (p.finished) finish()
  else if (p.atStop) camp()
  else resume()
  if (p === sprintOrigin) sprintOrigin = null
}
function pause() {
  if(lesson) endGuide()
  save()
  sheet(
    'pause',
    'Parked up',
    icon('pause') + (p.date ? 'Punta Baja Sprint' : 'Baja or Bust · Day ' + p.day),
    button('close', 'Resume drive', 'Esc', true) +
      (!p.date ? button('light','Last Light at Rosarito','Drive + surf',false,false,'sun') : '') +
      (!p.date ? button('guide','Play quick tutorial','≈ 30 sec',false,false,'flag') : '') +
      button('map', 'Baja map & supplies', 'M', false, false, 'map') +
      (!p.date?button('journal','Trip journal, rigs & gear','J',false,false,'book')+button('trail','Misión Santa María 4×4','Cataviña crawl',false,false,'trail')+button('nightrun',isNight(p)?'Skip to sunrise':'Drive at night (Mex-1)',isNight(p)?'Safe':'Watch for cattle',false,false,'moon')+button('beach','Beach day','Free play',false,false,'wave'):'')+
      (p.date
        ? button('race', 'Restart sprint') + button('tour', 'Back to road trip')
        : button('daily', 'Daily run', 'Race a friend', false, false, 'timer') +
          button('compete', 'Leaderboards & friends', 'Sprint · 4×4 · Last Light', false, false, 'trophy')) +
      button('sharecard', 'Copy trip recap', 'Text', false, false, 'trophy') +
      button('photo', 'Save postcard', 'PNG', false, false, 'camera') +
      button('recover', 'Return to the road', p.date ? '+3 seconds' : '') +
      (!p.date ? button('assist', 'Steering assist', p.manual ? 'Light' : 'Standard') : '') +
      button('help', 'Driving controls') +
      (activity.available ? button('stats', 'Share anonymous gameplay counts', activity.enabled ? 'On' : 'Off') : '') +
      (!p.date ? button('reset', 'Start a new trip') : ''),
  )
}
function help() {
  sheet(
    'help',
    'Driving controls',
    'Behind the wheel',
    `<p>Hold ↑ to accelerate. Steer with ← and →. Hold ↓ to brake, then reverse. Space is the handbrake on the highway and toggles 4-LO / 4-HI on the Misión Santa María 4×4 trail. WASD also works.</p><p>Tap C to switch views (including Spotter wheel view on the 4×4 trail), or drag to orbit your rig and scroll to zoom. M opens the Baja peninsula map. Press J and choose Rig to change vehicles, or tap Try the Jeep while stopped. Esc pauses.</p><p>On touch screens, hold the arrow buttons. Tap the map or speedometer to see supplies. Tap the road or press B to honk. Get three kinds of replies to earn a gear credit.</p><p>Your rig parks automatically at each stop. Dirt and sand wear your tires faster. Low energy reduces acceleration. Choose light steering assist in the pause menu for more control through bends.</p>` +
      button('pause', 'Back to pause', '', true),
  )
}
function map() {
  if (p.date) {
    sheet(
      'map',
      'Punta Baja Sprint',
      icon('timer') + p.date,
      `<p>Cross the yellow gates on the way to Punta Baja. Miss a gate and add two seconds. A shoulder impact adds one second.</p><div class="result">${duration(p.elapsed + p.penalty)}</div><p>${p.hits}/9 gates cleared · +${p.penalty}s penalties</p>` +
        button('close', 'Continue sprint', '', true) +
        button('race', 'Restart sprint') +
        button('tour', 'Back to road trip'),
    )
    return
  }
  const itinerary = [...approach, ...stops]
  const upNext = itinerary.find(st => st.s > p.s)
  const items = itinerary
    .map(
      stop => {
        const done = stop.s <= p.s
        return `<li class="${done ? 'done' : upNext === stop ? 'current' : ''}">${stop.name}<small>${realKm(stop.s).toLocaleString('en-US')} km · ${done ? 'Visited' : stop.kind}</small></li>`
      },
    )
    .join('')
  sheet(
    'map',
    'San Diego to Cabo',
    icon('map') + `Baja or Bust · Day ${p.day} · ${realKm(p.s)} / ${kilometerEnd} km`,
    `<canvas id="baja-chart" class="baja-map" width="584" height="760"></canvas>
    <div class="map-credit">Route © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · OSRM · Natural Earth · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen terrain</a> · INEGI continental relief (2016), USGS, NOAA. The road is compressed for play; the Misión Santa María 4×4 crawl is inspired by the real Cataviña trail.</div>
    ${button('passport','Road passport',p.stamps.length+' / '+stamps.length,false,false,'flag')}
    <p>${formatCoords(bajaCoords(p.s))} · ${activeRig(p).name} · ${p.spare} spare · ${Math.floor(p.wear)}% wear · ${p.score} pts</p>
    <ul class="route">${items}</ul>${supplies()}` +
      button('close', p.atStop ? 'Back to camp' : 'Keep driving', 'M', true) +
      button('light','Last Light at Rosarito','Drive + surf',false,false,'sun') +
      button('trail', 'Misión Santa María 4×4', 'Cataviña rock crawl', false, false, 'trail') +
      button('compete', 'Leaderboards & friends', 'All 3 modes', false, false, 'trophy') +
      button('journal','Trip journal, gear & paint','J',false,false,'book') +
      button('photo', 'Save postcard', 'PNG', false, false, 'camera') +
      button('daily', 'Daily run', 'Race a friend', false, false, 'timer'),
  )
  drawBajaMap(el('baja-chart'), p)
}
function camp(message=''){
  save()
  const stop=stops[p.stop],shop=p.stop%2===1
  const camped=!p.practice&&p.solved.includes('sleep'+p.stop)
  const now=forecast(p),dawn=forecast(p,true)
  const offer=jobOffer(p)
  const jobBlock=p.job
    ? `<div class="job-card"><strong>Active cargo · ${p.job.cargo}</strong><p>Deliver to ${stops[p.job.destination].name} for $${p.job.pay}. ${p.job.limit?'Beat the clock once you roll out.':'Keep all four wheels off the shoulder.'}</p></div>`
    : offer
      ? `<div class="job-card"><strong>Local job · ${offer.name} (+$${offer.pay})</strong><p>${offer.story}</p>${button('takejob',offer.requiresDish&&p.dishAt!==p.stop?'Cook 65%+ meal here first':'Accept delivery · +$'+offer.pay,'',false,offer.requiresDish&&p.dishAt!==p.stop)}</div>`
      : ''
  const weather=shop?`<p>${stop.blurb}</p>`:`<div class="break-report">${icon('wave')}<div>${now.height} m at ${now.period}s · ${now.wind} kt wind<small>Tomorrow at dawn · ${dawn.height} m at ${dawn.period}s · ${dawn.wind} kt</small></div></div>`
  const hasTrail=p.practice||p.stop===0||p.stop===1
  const totalGoals=goals(p).length
  sheet('camp',stop.name,icon(shop?'pin':'tent')+(p.practice?'Beach day · Free play':stop.kind+' · Day '+p.day)+' · '+Math.floor(p.clock/60)+':'+String(Math.floor(p.clock%60)).padStart(2,'0'),
    weather+(p.practice?'<p>Try surf, camp cooking, overnight setup, or the 4×4 rock trail with unlimited supplies. Your road trip stays separate.</p>':supplies())+
    (message?'<p class="note">'+message+'</p>':'')+
    jobBlock+
    (shop?button('refuel','Fill the tank','$25',false,p.cash<25||p.fuel>99,'fuel')+
     button('buy','Groceries & spare tire','$20',false,p.cash<20)+button('tacos','Roadside tacos','$6 · risky',false,p.cash<6):
     button('surf','Catch a wave',p.practice?'Surf':p.energy<16?'Eat or rest first':'−16 energy',true,!p.practice&&p.energy<16,'wave'))+
    (hasTrail?button('crawl','Misión Santa María 4×4 trail',p.practice?'Free play':'Cataviña crawl · +$35',false,false,'trail'):'')+
    button('cook','Camp kitchen',p.practice?'Cook':p.meals?'1 meal':'Out of groceries',false,!p.practice&&p.meals<1,'skillet')+
    button('sleep',camped?'Camp packed up':'Camp overnight',p.practice?'Set up camp':'Rest',false,camped,'tent')+
    (p.practice?button('tour','Back to road trip','',false,false,'right'):
    '<div class="camp-links">'+button('journal','Journal',p.missions.length+'/'+totalGoals,false,false,'book')+button('map','Baja map','',false,false,'map')+'</div>'+
    button('leave','Drive south',stops[p.stop+1].name,shop,false,'right')),false)
}
function incident(type) {
  p.incident = type
  park(p)
  save()
  const events = {
    flat: [
      'Flat tire',
      'Your rig pulls to one side. Loose rock has punched a hole in a tire.',
      button('spare', 'Fit the spare', '15 min', true, !p.spare) +
        button('patch', 'Patch the tire', '45 min · −10 energy'),
    ],
    empty: [
      'Out of fuel',
      'A passing camper offers a jerry can. Trade cash or help unload their boards.',
      button('gas', 'Buy fuel', '$15', true, p.cash < 15) + button('trade', 'Help unload', '40 min'),
    ],
    theft: [
      'Gear stolen',
      'At a roadside lookout you return to an open cargo box. The cash pouch is gone. A local shopkeeper offers to help.',
      button('search', 'Track it down', '60 min · recover $' + (p.lost || 0), true) +
        button('move', 'Keep moving', 'Accept the loss'),
    ],
    sick: [
      'Food poisoning',
      'Those roadside tacos caught up with you. You’ve lost 25 energy. Take a break before heading south.',
      button('rest', 'Rest at camp', '2 hours · +15 energy', true) +
        button('wait', 'Take a short break', '30 min'),
    ],
    night: [
      'Last light on Mex-1',
      'The sun drops into the Pacific. Every Baja local warns against driving after dark — black free-range cattle wander onto the highway.',
      button('dawn', 'Pull off until sunrise', '+25 energy · Safe', true) +
        button('pushnight', 'Push through the night', 'LED lightbar ON · Cattle risk'),
    ],
    cow: [
      'Free-range cow on Mex-1!',
      'A pitch-black Baja steer stepped straight into your high beams! The cow trots off into the arroyo unscathed, leaving your steel brush guard bent and radiator steaming.',
      button('fixcow', 'Hammer bumper & patch hose', '45 min · −15 energy', true) +
        button('towcow', 'Ranchero roadside assist', '$25 · 20 min', false, p.cash < 25),
    ],
  }
  const [title, copy, actions] = events[type]
  sheet('incident', title, icon('bolt') + 'Road journal', `<p>${copy}</p>${supplies()}${actions}`, false)
}
function resolve(action) {
  const type = p.incident
  p.incident = ''
  if (type === 'night' && action === 'pushnight') {
    p.nightDrive = true
    p.highBeams = true
    p.clock = 1230 // 8:30 PM
    p.energy = Math.max(10, p.energy - 25) // Undo the sunrise rest that advance() granted
    p.day = Math.max(1, p.day - 1)
    save()
    resume()
    toast('LED lightbar ON · Watch for cattle on Mex-1! (H toggles beams)')
    return
  }
  if (type === 'cow') {
    if (action === 'towcow' && p.cash >= 25) {
      p.cash -= 25
      advance(p, 20)
    } else {
      p.energy = Math.max(0, p.energy - 15)
      advance(p, 45)
    }
    p.x = 0
  }
  if (type === 'theft' && action === 'search') {
    p.cash += p.lost
    advance(p, 60)
  }
  if (type === 'empty') {
    p.fuel = 36
    if (action === 'gas') p.cash -= 15
    else advance(p, 40)
  }
  if (type === 'flat') {
    if (action === 'spare') {
      p.spare--
      advance(p, 15)
    } else {
      advance(p, 45)
      p.energy = Math.max(0, p.energy - 10)
    }
  }
  if (type === 'sick') {
    if (action === 'rest') p.energy = Math.min(100, p.energy + 15)
    advance(p, action === 'rest' ? 120 : 30)
  }
  save()
  home()
}
// Opening a shared Jeep link previews the rig without writing to the player's garage.
function showJeep() {
  activity.mark('jeep_preview')
  sheet('paint', wrangler.name, icon('jeep') + 'Free rig · Drag to rotate',
    `<p>${wrangler.perk}</p>` +
    button('drivejeep', 'Drive the Jeep', p.atStop ? 'Back to camp' : 'Road trip', true, false, 'jeep') +
    button('trailjeep', 'Rock crawl', 'Cataviña · 10 gates', false, false, 'trail') +
    button('rig', 'See all rigs', 'Garage', false, false, 'book'))
  panel.querySelector('.sheet').classList.add('test-drive')
  previewTrip = { ...p, career: { ...p.career, rig: wrangler.id } }
}
function journal(tab='goals'){
  if(p.date||p.practice)return
  const c=p.career
  const lv=level(p)
  const tabs=['goals','gear','rig','paint','records'].map(k=>`<button data-action="${k}" class="${k===tab?'chosen':''}">${k}</button>`).join('')
  const content={
    goals:()=>button('passport','Road passport',p.stamps.length+' / '+stamps.length,false,false,'flag')+'<p>Complete each goal once per trip to earn permanent gear. Goals get tougher on later trips.</p>'+goals(p).map(g=>`<div class="mission ${g.done?'achieved':''}"><b>${g.done?'✓':'+'+g.credits}</b><div>${g.name}<small>${g.text}</small></div></div>`).join(''),
    gear:()=>'<p>Gear stays equipped on future road trips and mounts visibly on your rig. The daily sprint always uses the stock rig.</p>'+gear.map(g=>`<div class="mission"><div>${g.name}<small>${g.description}</small></div><button data-buy="${g.id}" ${equipped(p,g.id)||c.credits<g.cost?'disabled':''}>${equipped(p,g.id)?'Fitted':g.cost+' credits'}</button></div>`).join(''),
    rig:()=>'<p>Choose a rig. Drag it to look around.</p><div class="paint-list">'+rigCatalog.map(r=>{
      const owned=ownsRig(p,r.id), active=(c.rig||'sprinter')===r.id, canUnlock=lv>=r.level||c.credits>=r.cost
      const label=active?'Driving':owned?'Drive':lv>=r.level?'Unlock (Free)':r.cost+' cr / Lv '+r.level
      return `<div class="paint-row ${active?'active':''}"><div><strong>${r.name}</strong><small>${r.perk}</small></div><button data-rig="${r.id}" ${active||(!owned&&!canUnlock)?'disabled':''}>${label}</button></div>`
    }).join('')+'</div>',
    paint:()=>'<p>Level up to unlock more paint. Drag your rig to look around.</p><div class="paint-list">'+finishes.map((f,i)=>{
      const active=(c.paint||0)===i, locked=lv<f.level
      return `<div class="paint-row ${active?'active':''}"><div class="swatches">${f.colors.slice(0,3).map(col=>`<i style="background:${col}"></i>`).join('')}</div><div>${f.name}<small>${locked?'Unlocks at Level '+f.level:'Level '+f.level+' finish'}</small></div><button data-paint="${i}" ${active||locked?'disabled':''}>${active?'Applied':locked?'Locked':'Apply'}</button></div>`
    }).join('')+'</div>',
    records:()=>`<div class="record-grid">${[['Trips to Cabo',c.trips],['Best trip',c.bestTrip],['Best ride',c.bestRide],['Best 4×4 crawl',c.bestCrawl||0],['Best skillet',c.bestDish+'%'],['Cows dodged',c.cowsDodged||0],['Jobs delivered',c.jobs||0],['Daily streak',(c.streak||1)+'d']].map(([k,n])=>`<div><strong>${n}</strong>${k}</div>`).join('')}</div>
      <div class="stamps">${stops.map((s,i)=>`<span class="${c.places.includes(i)?'visited':''}">${s.name}</span>`).join('')}</div>
      ${(c.dishes&&c.dishes.length)?'<p class="note">Camp Cookbook: '+c.dishes.join(' · ')+'</p>':''}
      ${button('sharecard','Copy trip recap','Stats + emoji',false,false,'trophy')}`
  }
  sheet(tab==='paint'||tab==='rig'?'paint':'journal','Trip journal',icon('map')+`${rankTitle(p)} · Trip ${p.outing}`,
    `<div class="level-row">Level ${lv} <progress max="400" value="${c.xp%400}"></progress> ${c.xp} XP</div>
    <div class="level-row"><span>${p.missions.length} / ${goals(p).length} goals</span><b>${c.credits} gear credits</b></div><div class="journal-tabs">${tabs}</div>${content[tab]()}`+button('close',p.atStop?'Back to camp':p.finished?'Trip summary':'Keep driving','',true))
}
function beach(){
  save()
  p=expedition(p,true)
  view.reset(p)
  camp()
}
function crawl(standalone=false, training=false, practiceRig){
  if(standalone){
    save()
    p=expedition(p,true)
    if (practiceRig) p.career.rig = practiceRig
    p.stop=2
    p.s=stops[p.stop].s
    park(p)
    view.reset(p)
  }
  fullScreen('crawl',`<div class="field-title"><div class="tag">${icon('trail')} Misión Santa María · Cataviña 4×4</div><h1 id="crawl-gates">0/10 gates</h1><span id="crawl-stats">Cataviña Boulder Field · 0:00.00</span><div id="crawl-tip"></div></div>
    <div class="crawl-gauges">
      <div class="crawl-card low" id="crawl-gear-card"><span>Transfer case</span><strong id="crawl-gear">4-LO</strong><span id="crawl-speed">0 km/h</span></div>
      <div class="crawl-card" id="crawl-hull-card"><span>Skid plate</span><strong id="crawl-hull">100%</strong><div class="crawl-angles"><span id="crawl-pitch">P 0°</span><span id="crawl-roll">R 0°</span></div></div>
    </div>
    <div class="field-bottom">
    <div class="field-controls">
      <button data-drive="left" aria-label="Steer left">${icon('left')}</button>
      <button data-drive="right" aria-label="Steer right">${icon('right')}</button>
      <button data-drive="down" aria-label="Reverse">${icon('down')}</button>
      <button data-drive="up" aria-label="Drive">${icon('up')}</button>
      <button class="wide-key" data-action="crawllow"><span id="crawl-toggle">4-LO</span><kbd>Space</kbd></button>
    </div>
    <div class="crawl-tools">
      <button class="tool" data-action="crawlcam" style="width:auto">${icon('camera')}<span id="crawl-cam">Chase (C)</span></button>
      <button class="tool" data-action="crawlwinch" style="width:auto"><span>Winch +3s (R)</span></button>
    </div></div>`)
  if(training) {
    lesson='crawl'
    panel.classList.add('guided')
    panel.querySelector('.field-title .tag').textContent='Quick start · 2 / 3'
    const quit=panel.querySelector('.quit')
    quit.dataset.action='learnshare'
    quit.setAttribute('aria-label','Skip to sharing')
    quit.title='Skip to sharing'
  }
  mini=crawlSession({renderer:view.renderer,rigId:activeRig(p).id,gear:p.career?.gear||[],paintIndex:p.career?.paint||0,tires:equipped(p,'tires'),cue,done:r=>{
    if (training) return shareLesson(r.hits>0)
    activity.mark('crawl_finish')
    if (r.hits === r.totalGates) activity.mark('crawl_clean')
    const note=reward(p,'crawl',r)
    p.score+=r.score
    if(!p.practice){
      if(r.hits>=7)p.cash+=35
      advance(p,40)
    }
    const today=dayCode()
    const bestCrawl=Math.max(read('baja.crawl.'+today,0),r.score)
    write('baja.crawl.'+today,bestCrawl)
    lastCrawlResult={date:today,score:r.score,hits:r.hits,rig:activeRig(p).name}
    submitGlobalScore('crawl',today,{name:driverName(),rig:activeRig(p).name,score:r.score,hits:r.hits})
    const crawlFriends=getFriends(store,'crawl',today)
    const boardRows=buildCrawlBoard(today,bestCrawl,driverName(),activeRig(p).name,crawlFriends).slice(0,5)
      .map(row=>`<div class="board-row ${row.kind}"><b>#${row.rank}</b><span>${row.name} <small>${row.rig}</small></span><strong>${row.score} pts</strong></div>`).join('')
    const vsFriend=crawlChallenge?`<p class="note">${r.score>crawlChallenge.score?'You beat ':'Target: '}${crawlChallenge.name}’s ${crawlChallenge.score} pts (${crawlChallenge.hits}/10 gates)!</p>`:''
    const cleanPay=!p.practice&&r.hits>=7?' · +$35 trail bonus':''
    results(r.score+' pts',icon('trail')+'Misión Santa María 4×4',`${r.hits}/${r.totalGates} gates · ${duration(r.elapsed+r.penalty)} · ${r.integrity}% skid plate${cleanPay}${vsFriend}</p><div class="board"><div class="board-head"><span>Daily 4×4 Leaderboard</span><span>${today}</span></div>${boardRows}</div><p>`,note,'crawl',p.practice?'Free play':'Run again',button('sharecrawl','Challenge a friend','Copy 4×4 link',false,false,'flag')+button('compete','All leaderboards','Sprint · 4×4 · Last Light',false,false,'trophy'))
  }})
}
function fullScreen(mode,content){
  switchState(mode)
  panel.classList.add('field')
  panel.innerHTML=content+'<button class="tool quit" data-action="close" aria-label="Back to camp" title="Back to camp (Esc)">'+icon('close')+'</button>'
}
const cue=k=>audio.cue(k)
function results(title,tag,summary,note,retry,cost,extra=''){
  save()
  cue('success')
  sheet('results',title,tag,
    '<p>'+summary+'</p><p class="note">'+note+'</p>'+
    button('close','Back to camp','',true,false,'tent')+
    (retry?button(retry,'Try again',cost,false,!p.practice&&(retry==='surf'?p.energy<16:retry==='cook'?p.meals<1:false)):'')+
    extra+
    (p.practice?'':button('gear','Outfit the rig',p.career.credits+' credits')))
}
function surf(){
  if(!p.practice&&p.energy<16)return
  const conditions=forecast(p)
  surfTube=0
  fullScreen('surf',`<div class="field-title"><div class="tag">${icon('wave')} ${conditions.spot} · ${conditions.height} m</div><h1 id="ride-score">0 pts</h1><span id="ride-stats"></span><div class="surf-chain" id="ride-chain"></div></div>
    <div class="field-bottom"><div class="field-hint" id="ride-tip"></div>${surfControls()}</div>`)
  cue('splash')
  mini=surfSession({renderer:view.renderer,cue,conditions,onPaddle:()=>activity.play('surf_start'),done:r=>{
    activity.mark('surf_finish')
    surfTube=0
    const note=reward(p,'ride',r)
    p.score+=r.score
    if(!p.practice)p.energy-=16
    advance(p,45)
    const barrelTxt=r.barrelTime>0?` · ${r.barrelTime}s barreled`:''
    const airTxt=r.airs>0?` · ${r.airs} air${r.airs===1?'':'s'}`:''
    results(`${r.judge.toFixed(1)} / 10.0`,icon('wave')+'Surf Judge Score · '+r.score+' pts',`${r.distance} m ridden · ${r.turns} maneuvers${airTxt}${barrelTxt} · ${r.wipeouts} wipeout${r.wipeouts===1?'':'s'}`,note,'surf',p.practice?'Free play':'−16 energy')
  }})
}
function cook(recipe='fish'){
  if(!p.practice&&p.meals<1)return
  fullScreen('cook','<div id="kitchen"></div>')
  mini=kitchenSession({root:el('kitchen'),cue,recipe,upgraded:equipped(p,'pan'),allowShrimp:knowsShrimp(p),onCook:()=>activity.play('cook_start'),done:r=>{
    activity.mark('cook_finish')
    const note=reward(p,'cook',r)
    const bonus=Math.round(14+r.quality*.28)+(r.energyBonus||0)
    if(!p.practice)p.meals--
    p.energy=Math.min(100,p.energy+bonus)
    p.score+=r.score
    advance(p,30)
    results(r.quality+'% quality',icon('skillet')+(r.title||'Baja Camp Skillet'),`+${r.score} pts · +${bonus} energy · ${r.note||'Fresh off the cast iron'}`,note,'cook',p.practice?'Free play':'1 meal')
  }})
}
function pitch(){
  const wind=forecast(p).wind
  sheet('pitch','Pick a spot',icon('tent')+'Overnight · '+stops[p.stop].name,
    '<p>Level your rig and keep the kettle hot as the sun sets. Better camps restore more energy in the morning.</p>'+
    button('hollow','Sheltered hollow','Uneven · '+Math.round(wind*.42)+' kt',true)+
    button('bluff','Ocean bluff','Flatter · '+wind+' kt')+
    button('close','Back to camp'))
}
function sleep(sheltered){
  activity.play('camp_start')
  fullScreen('overnight','<section id="camp-game"></section>')
  mini=campingSession({root:el('camp-game'),wind:forecast(p).wind,day:p.day,stop:p.stop,sheltered,cue,done:r=>{
    activity.mark('camp_finish')
    const note=reward(p,'night',r)
    p.solved.push('sleep'+p.stop)
    p.day++;p.clock=r.early?390:660
    const restored=Math.round(23+r.comfort*.46+(r.early?0:24))
    p.energy=Math.min(100,p.energy+restored)
    p.score+=r.comfort*2
    results(r.comfort+'% comfort',icon('sun')+(r.early?'6:30 AM':'11:00 AM')+' · Day '+p.day,`You woke up with ${Math.ceil(p.energy)}% energy. ${forecast(p).wind} kt wind at the point. +${r.comfort*2} points.`,note)
  }})
}
function lastLight(friend = null) {
  if (lesson) endGuide()
  switchState('light')
  mini = lastLightSession({
    panel, view, button, cue, clear: clearKeys, read, write, friend, activity,
    exit() {
      view.markGates(stamps)
      view.reset(p)
      home()
      if (state === 'drive' && p.s === origin && !read(guideKey, false)) startGuide()
    },
  })
}
const best = () => read('baja.best.' + (p.date || challenge || dayCode()), 0)
function sprintBoardHtml(date, playerTicks) {
  const savedFriends = getFriends(store, 'sprint', date)
  const friends = target && !savedFriends.some((f) => f.ticks === target)
    ? [...savedFriends, { name: 'Friend challenge', rig: 'Ghost', ticks: target }]
    : savedFriends
  const rows = buildSprintBoard(date, playerTicks, driverName(), friends)
    .slice(0, 6)
    .map(
      (r) =>
        `<div class="board-row ${r.kind}"><b>#${r.rank}</b><span>${r.name} <small>${r.rig}</small></span><strong>${duration(r.ticks / 100)}</strong></div>`,
    )
    .join('')
  return `<div class="board"><div class="board-head"><span>Daily Sprint Leaderboard</span><span>${date}</span></div>${rows}</div>`
}
function bestLightToday(date) {
  let top = read('baja.light.day.' + date, 0)
  for (let s = 1; s <= 360; s++) {
    const raw = read('baja.light.1.' + s, '')
    if (!raw) continue
    // Keep fast check via memory/localStorage only if cached
    if (typeof raw === 'number' && raw > top) top = raw
  }
  return top
}
function buildAllBoards(date, globalExtra = {}) {
  const name = driverName()
  const sprintFriends = [...getFriends(store, 'sprint', date), ...(globalExtra.sprint || [])]
  const crawlFriends = [...getFriends(store, 'crawl', date), ...(globalExtra.crawl || [])]
  const lightFriends = [...getFriends(store, 'light', date), ...(globalExtra.light || [])]
  return {
    sprint: buildSprintBoard(date, read('baja.best.' + date, 0), name, sprintFriends),
    crawl: buildCrawlBoard(date, read('baja.crawl.' + date, 0), name, activeRig(p).name, crawlFriends),
    light: buildLightBoard(date, bestLightToday(date), name, lightFriends),
  }
}
function compete(tab = activeCompeteTab, globalExtra = {}) {
  activeCompeteTab = tab
  const date = dayCode()
  const boards = buildAllBoards(date, globalExtra)
  sheet(
    'compete',
    'Leaderboards',
    icon('trophy') + 'Compete & race friends · ' + date,
    renderCompeteSheet({
      tab,
      date,
      callsign: driverName(),
      boards,
      button,
      icon,
      duration,
    }),
  )
  // Non-blocking optional global sync if a /api/leaderboard Worker is bound.
  if (!globalExtra[tab]) {
    fetchGlobalBoard(tab, date).then((rows) => {
      if (rows && rows.length && state === 'compete' && activeCompeteTab === tab) {
        compete(tab, { ...globalExtra, [tab]: rows })
      }
    })
  }
}
function daily() {
  const date = challenge || dayCode()
  const rival = friendReplay ? friendName || 'Friend' : read('baja.ghost.' + date, '') ? 'Your Best' : 'Baja Pro'
  sheet(
    'daily',
    friendReplay ? `Ghost Ride vs. ${friendName || 'Friend'}` : 'Punta Baja Sprint',
    icon('timer') + 'Daily Ghost Ride · ' + date,
    `<p>Race 650 m through nine gold gates alongside a live holographic <b>Ghost Ride</b> (${rival}) showing their exact line. Misses add 2s; shoulder hits add 1s.</p>
    ${target ? `<p class="note">${friendName || 'Friend'}’s time to beat</p><div class="result">${duration(target / 100)}</div>` : ''}
    ${sprintBoardHtml(date, best())}
    <p>${best() ? 'Your best is ' + duration(best() / 100) + '. ' : ''}Share your link after finishing so friends can race your actual ghost drive.</p>` +
      button('race', friendReplay ? `Race ${friendName || 'Friend'}’s ghost` : 'Start Ghost Ride', rival, true, false, 'flag') +
      button('share', 'Copy ghost challenge') +
      button('invite', 'Enter friend’s challenge') +
      button('close', 'Back to the trip'),
  )
}
function race() {
  save()
  p = newTrip(p.date || challenge || dayCode())
  gates = dailyGates(p.date)
  view.markGates(gates)
  view.reset(p)
  samples = []
  const friendPts = decode(friendReplay)
  const ownPts = decode(read('baja.ghost.' + p.date, ''))
  friendGhost = friendPts.length > 0
  if (friendGhost) {
    opponent = friendPts
    ghostLabel = friendName || 'Friend'
  } else if (ownPts.length) {
    opponent = ownPts
    ghostLabel = 'Your Best'
  } else {
    opponent = proGhost(gates, 24.8)
    ghostLabel = 'Baja Pro'
  }
  ghostPos = ghostAt(opponent, 0)
  view.setGhostLabel(ghostLabel)
  view.setGhostPath(opponent)
  view.positionGhost(ghostPos, p)
  started = false
  resume()
  toast(`Ghost Ride vs. ${ghostLabel} · Accelerate to launch`)
}
function tour(reset = false) {
  ghostPos = null
  opponent = []
  view.setGhostPath([])
  view.positionGhost(null, p)
  p = reset ? expedition(p) : sprintOrigin || load()
  view.markGates(stamps)
  view.reset(p)
  save()
  home()
}
function finish() {
  save()
  if (p.date) {
    const t = Math.round((p.elapsed + p.penalty) * 100),
      record = best()
    if (!record || t < record) {
      write('baja.best.' + p.date, t)
      write('baja.ghost.' + p.date, encode(samples))
    }
    sheet(
      'finish',
      target && t < target ? 'Challenge won!' : 'Punta Baja',
      icon('trophy') + 'Daily run · ' + p.date,
      `<div class="result">${duration(t / 100)}</div><p>${p.hits}/9 gates · +${p.penalty}s penalties<br>Personal best ${duration((best() || t) / 100)}${target ? '<br>Friend’s time ' + duration(target / 100) : ''}</p>${sprintBoardHtml(p.date, best() || t)}` +
        button('share', 'Challenge a friend', 'Copy', true) +
        button('photo', 'Save race postcard', 'PNG') +
        button('race', 'Race again') +
        button('tour', 'Back to road trip'),
      false,
    )
  } else {
    sheet(
      'finish',
      'Cabo San Lucas',
      icon('trophy') + 'Land’s end · Day ' + p.day,
      `<p>${stops.at(-1).blurb}</p><div class="result">${p.score} PTS</div><p>${rankTitle(p)} · Five stops · ${p.stamps.length} stamps · ${p.surfTurns} surf turns · $${p.cash} left${p.cowsDodged?' · '+p.cowsDodged+' night cows dodged':''}</p><p class="note">${p.missions.length}/${goals(p).length} goals · ${p.career.credits} gear credits. Keep your rig and tackle tougher goals with a new surf forecast.</p>` +
        button('sharecard', 'Copy trip recap', 'Text', true, false, 'trophy') +
        button('photo', 'Save trip postcard', 'PNG', false, false, 'camera') +
        button('daily', 'Try the daily run') +
        button('journal','Trip journal & gear')+button('new', 'Next road trip','Keep gear & records'),
      false,
    )
  }
}

const actions = {
  close: home,
  stats() {
    activity.setEnabled(!activity.enabled)
    write('baja.statsOff', !activity.enabled)
    pause()
  },
  jeep: showJeep,
  drivejeep() {
    if (!selectOrUnlockRig(p, wrangler.id)) return
    activity.mark('jeep_take')
    save()
    cue('success')
    home()
  },
  trailjeep() {
    activity.mark('jeep_trail')
    if (lesson) endGuide()
    crawl(true, false, wrangler.id)
  },
  light: lastLight,
  passport,
  guide:()=>startGuide(true),
  skipguide:skipGuide,
  learncrawl:()=>crawl(false,true),
  learnshare:()=>shareLesson(false),
  learnrace:()=>{endGuide();race()},
  pause,
  map,
  help,
  surf,beach,trail:()=>crawl(true),crawl:()=>crawl(false),
  nightrun(){
    if(p.date)return
    if(isNight(p)){
      p.nightDrive=false
      p.clock=450
      toast('Dawn breaks over the Pacific')
    }else{
      p.nightDrive=true
      p.highBeams=true
      p.clock=1260
      p.atStop=false
      toast('Night drive on Mex-1 · LED lightbar ON · Watch for cattle!')
    }
    save()
    resume()
  },
  async sharecard(){
    const text=tripShareText(p)
    try{
      await navigator.clipboard.writeText(text)
      activity.mark('recap')
      toast('Trip recap copied!')
    }catch{
      window.prompt('Copy your Baja or Bust card for X',text)
    }
  },
  crawllow:()=>mini?.toggleLow?.(),
  crawlcam:()=>{const name=mini?.toggleCam?.();if(name&&el('crawl-cam'))el('crawl-cam').textContent=name+' (C)'},
  crawlwinch:()=>{ if (lesson !== 'crawl') activity.mark('crawl_winch'); mini?.recover?.() },
  takejob(){if(acceptJob(p)){activity.mark('job');cue('pickup');camp('Delivery accepted — '+p.job.cargo+' loaded for '+stops[p.job.destination].name+'.')}},
  journal,goals:()=>journal(),records:()=>journal('records'),gear:()=>journal('gear'),rig:()=>journal('rig'),paint:()=>journal('paint'),
  cook:()=>cook('fish'),fish:()=>cook('fish'),shrimp:()=>cook('shrimp'),
  sleep:pitch,hollow:()=>sleep(true),bluff:()=>sleep(false),
  race,
  daily,
  compete: () => compete(activeCompeteTab),
  savecallsign() {
    const inputEl = el('callsign-input')
    const cleaned = sanitizeName(inputEl?.value || '')
    write('baja.callsign', cleaned)
    toast('Callsign saved: ' + cleaned)
    compete(activeCompeteTab)
  },
  async sharecrawl() {
    const today = dayCode()
    const score = lastCrawlResult?.score || read('baja.crawl.' + today, 0)
    const hits = lastCrawlResult?.hits || (score ? 8 : 0)
    const text = crawlChallengeText({ date: today, score, hits, name: driverName(), rig: activeRig(p).name })
    try {
      await navigator.clipboard.writeText(text)
      activity.shared('crawl')
      toast('4×4 challenge link copied!')
    } catch {
      window.prompt('Copy your Misión Santa María 4×4 challenge', text)
    }
  },
  invitecrawl() {
    const raw = window.prompt('Paste a Misión Santa María 4×4 challenge link or code')
    if (!raw) return
    const parsed = parseCrawlChallenge(raw)
    if (!parsed) {
      toast('4×4 challenge code not recognized')
      return
    }
    crawlChallenge = parsed
    if (parsed.score > 0) {
      recordFriend(store, 'crawl', parsed.date, {
        name: parsed.name,
        rig: `${parsed.hits}/10 gates`,
        score: parsed.score,
      })
    }
    toast(`Challenge loaded · Beat ${parsed.name}’s ${parsed.score} pts!`)
    compete('crawl')
  },
  sharelight() {
    lastLight()
  },
  invitelight() {
    const raw = window.prompt('Paste a Last Light challenge link or code')
    if (!raw) return
    const q = raw.includes('?') ? new URLSearchParams(raw.slice(raw.indexOf('?'))) : new URLSearchParams('ll=' + raw.trim())
    const parsed = lightFromQuery(q)
    if (!parsed) {
      toast('Last Light code not recognized')
      return
    }
    lastLight(parsed)
  },
  tour: () => tour(),
  reset: () =>
    sheet(
      'reset',
      'New road trip?',
      'Baja or Bust',
      '<p>Start over from the first mile. Keep your journal, gear, paint and sprint records.</p>' +
        button('new', 'Start over', '', true) +
        button('close', 'Keep current trip'),
    ),
  new: () => tour(true),
  assist() {
    p.manual = !p.manual
    pause()
  },
  recover() {
    park(p)
    p.x = 2
    if (p.date) p.penalty += 3
    view.reset(p)
    resume()
  },
  photo() {
    view.render(p, 0, state, input)
    postcard(canvas, p)
    activity.mark('postcard')
    toast('Postcard ready')
  },
  invite() {
    const code = window.prompt('Paste a Baja or Bust challenge or link')
    if (!code) return
    const match = code.match(/sprint=(\d{4}-\d{2}-\d{2})(?:&beat=(\d{1,6}))?(?:&ghost=([\w-]{1,1280}))?(?:&name=([^&\s]+))?/)
    if (!match) {
      toast('Challenge code not recognized')
      return
    }
    challenge = match[1]
    target = Number(match[2]) || 0
    friendReplay = match[3] || ''
    friendName = match[4] ? sanitizeName(decodeURIComponent(match[4])) : 'Friend'
    if (target > 0) {
      recordFriend(store, 'sprint', challenge, {
        name: friendName,
        rig: friendReplay ? 'Ghost Ride' : 'Ghost',
        ticks: target,
        ...(friendReplay ? { ghost: friendReplay } : {}),
      })
    }
    daily()
  },
  async share() {
    const date = p.date || challenge || dayCode()
    const ghost = p.date && p.finished ? encode(samples) : read('baja.ghost.' + date, '')
    const text = challengeText(p.date ? p : { date }, best(), ghost, driverName())
    try {
      await navigator.clipboard.writeText(text)
      activity.shared('sprint')
      toast('Ghost challenge copied · Send to a friend')
      const label = panel.querySelector('[data-action="share"] span')
      if (label) label.textContent = 'Copied! Send to a friend'
    } catch {
      window.prompt('Copy your challenge', text)
    }
  },
  leave() {
    p.stop++
    p.atStop = false
    p.x = 2
    save()
    resume()
  },
  refuel() {
    p.cash -= 25
    p.fuel = 100
    camp('Tank full. Ready for the road.')
  },
  buy() {
    p.cash -= 20
    p.meals += 2
    p.spare++
    camp('Two meals and a spare loaded.')
  },
  tacos() {
    p.cash -= 6
    if (!p.solved.includes('sick') && (p.stop === 3 || p.clock % 3 < 1)) {
      p.solved.push('sick')
      p.energy = Math.max(0, p.energy - 25)
      incident('sick')
    } else {
      p.energy = Math.min(100, p.energy + 27)
      camp('Fresh tortillas and a squeeze of lime. +27 energy.')
    }
  },
  camera() {
    toast(view.cycle() + ' camera')
  },
  radio() {
    if (!muted && !audio.enabled) audio.setEnabled(true)
    const st = audio.cycleStation()
    if (st.id !== 'off') activity.mark('radio_' + st.id)
    radioLabel()
    toast('📻 ' + st.label)
  },
  sound() {
    muted = !muted
    audio.setEnabled(!muted)
    write('baja.muted', muted)
    soundIcon()
  },
}
function radioLabel() {
  const st = audio.currentStation()
  el('station').textContent = st.freq
  el('radio').classList.toggle('off', st.id === 'off')
}
function soundIcon() {
  el('sound').innerHTML = icon(muted ? 'muted' : 'sound')
}
function act(name) {
  audio.cue('click')
  if (state === 'light') return mini.action(name)
  if (state === 'incident') resolve(name)
  else {
    if(lesson==='road' && ['map','journal','rig','passport','pause','daily','trail','beach','compete'].includes(name)) endGuide()
    actions[name]?.()
  }
}
for (const [id, name] of Object.entries({
  light: 'light',
  jeep: 'jeep',
  snapshot:'photo','skip-guide':'skipguide','road-task':'passport',trail:'trail',beach:'beach',journal:'journal',map: 'map',
  waypoint: 'map',
  dash: 'map',
  clock: 'map',
  daily: 'daily',
  compete: 'compete',
  pause: 'pause',
  camera: 'camera',
  radio: 'radio',
  sound: 'sound',
}))
  el(id).onclick = () => act(name)
panel.addEventListener('click', (e) => {
  const item=e.target.closest('[data-buy]')
  if(item&&purchase(p,item.dataset.buy)){activity.mark('gear');save();cue('success');journal('gear');return}
  const rigBtn=e.target.closest('[data-rig]')
  if(rigBtn&&selectOrUnlockRig(p,rigBtn.dataset.rig)){save();cue('success');journal('rig');return}
  const swatch=e.target.closest('[data-paint]')
  if(swatch&&choosePaint(p,Number(swatch.dataset.paint))){save();cue('pickup');journal('paint');return}
  const compTab=e.target.closest('[data-compete]')
  if(compTab){cue('click');compete(compTab.dataset.compete);return}
  const ghostBtn=e.target.closest('[data-action="raceghost"]')
  if(ghostBtn){
    cue('click')
    challenge = challenge || dayCode()
    friendReplay = ghostBtn.dataset.ghost || ''
    friendName = sanitizeName(ghostBtn.dataset.name || 'Friend')
    target = Number(ghostBtn.dataset.ticks) || 0
    race()
    return
  }
  const action = e.target.closest('[data-action]')
  if (action) act(action.dataset.action)
})
const keys = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'brake',
}
const unlock = () => {
  if (!muted && !audio.enabled) audio.setEnabled(true)
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.target.closest?.('input, textarea')) {
    if (e.code === 'Enter' && e.target.id === 'callsign-input') actions.savecallsign()
    return
  }
  unlock()
  if (state === 'light') {
    if (!e.repeat) mini.keydown(e)
    if (e.target.closest?.('input') || !keys[e.code] || mini?.mode === 'menu') return
  }
  if (keys[e.code]) {
    e.preventDefault()
    if (!e.repeat && (state==='drive' || mini)) controls.press(e.code, keys[e.code])
  }
  if (e.repeat) return
  if (e.code === 'Enter' && !e.target.closest?.('button')) {
    if(state==='briefing') act('learncrawl')
    else if(state==='graduate') skipGuide()
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (previewTrip) home()
    else if (lesson) skipGuide()
    else if (state === 'drive') pause()
    else if (!['incident', 'camp', 'finish'].includes(state)) home()
  }
  if (e.code === 'KeyM') {
    if ((state === 'drive' || state === 'camp')&&!p.practice) act('map')
    else if (state === 'map') home()
  }
  if(e.code==='KeyJ'&&!p.date&&!p.practice){
    if(['drive','camp','finish'].includes(state))act('journal')
    else if(state==='journal'||state==='paint')home()
  }
  if (e.code === 'KeyC') {
    if (state === 'drive') actions.camera()
    else if (state === 'crawl') actions.crawlcam()
  }
  if (e.code === 'KeyH' && state === 'drive' && isNight(p)) {
    p.highBeams = p.highBeams === false
    cue('click')
    toast(p.highBeams ? 'Roof LED lightbar ON' : 'Low beams only')
  }
  if (e.code === 'KeyB') honk()
  if (e.code === 'KeyG' && state === 'drive') actions.radio()
  if (e.code === 'KeyL' && state === 'crawl') actions.crawllow()
  if (e.code === 'KeyR' && state === 'crawl') actions.crawlwinch()
})
window.addEventListener('keyup', (e) => {
  if (keys[e.code]) controls.release(e.code)
})
document.addEventListener('pointerdown', unlock)
bindTouchControls(controls)
window.addEventListener('blur', () => {
  clearKeys()
  if (state === 'light') mini.pause()
  if (state==='overnight'||state === 'drive' && (p.speed || (started && p.date))) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'light') mini.pause()
})
window.addEventListener('pagehide', save)
function event(code) {
  if (code === 'bump') {
    view.bump()
    audio.cue('bump')
    toast(p.date ? 'Shoulder · +1s' : 'Loose shoulder · Tire wear ' + Math.floor(p.wear) + '%')
  } else if (code === 'hit') {
    audio.cue('pickup')
    toast('Gate ' + p.gate + '  /  9')
  } else if (code === 'miss') {
    audio.cue('error')
    toast('Missed gate · +2s')
  } else if (code === 'cow-dodge') {
    audio.cue('cow-dodge')
    const note = reward(p, 'cow-dodge')
    toast('Close call! Dodged a Baja cow in the dark · +75 pts' + (note ? ' · ' + note : ''))
  } else if (code === 'cow') {
    view.bump()
    audio.cue('cow')
    incident('cow')
  } else if (code === 'stop') {
    activity.mark('stop_' + p.stop)
    audio.cue('success')
    const jobNote = settleJob(p)
    const note = reward(p,'arrival')
    camp([jobNote, note].filter(Boolean).join(' · '))
  } else if (code === 'finish') {
    activity.mark(p.date ? 'sprint_finish' : 'stop_' + p.stop)
    if (!p.date){p.score+=200;settleJob(p);reward(p,'arrival')}
    audio.cue('success')
    finish()
  } else {
    if (code === 'theft') {
      p.solved.push('theft')
      p.lost = Math.min(15, p.cash)
      p.cash -= p.lost
    }
    audio.cue('error')
    incident(code)
  }
}
let last = performance.now(),
  hudTime = 0,
  worldTime = 0
function loop(now) {
  const elapsed = Math.max(0, (now - last) / 1000)
  last = now
  const dt = Math.min(0.12, elapsed)
  if (state === 'drive') {
    if (!hinted && !lesson && !p.date && !p.practice && input.forward && !p.friends?.length) {
      dismissHornHint()
      const touch = matchMedia('(any-pointer: coarse)').matches
      greeting(touch ? 'Tap the road to honk' : 'Press B to honk at a driver', 3800)
    }
    if (lesson === 'road' && !guideVisible) {
      activity.mark('guide_open')
      guideVisible = true
    }
    if (!p.date && !p.practice && Math.abs(p.speed) > 1) {
      activity.driving(dt, p.career.rig || 'sprinter', isNight(p))
    }
    if (p.date && (started || input.forward)) {
      if (!started) {
        activity.play('sprint_start')
        if (friendGhost) activity.mark('ghost_friend')
      }
      started = true
      p.elapsed += elapsed
      record(samples, p)
      ghostPos = ghostAt(opponent, p.elapsed)
      view.positionGhost(ghostPos, p)
    }
    for (let remaining = dt; remaining > 0 && state === 'drive'; remaining -= 1 / 100) {
      const before = p.s
      const code = drive(p, input, Math.min(0.01, remaining), gates)
      if (code) event(code)
      if (state !== 'drive') break
      const result = driveStamp(p,before)
      if (result) {
        cue(result.miss?'error':'success')
        if (lesson==='road') trailLesson(result.points)
        else {
          if (!result.miss && result.st.kind==='photo') {
            park(p)
            clearKeys()
          }
          toast(result.miss ? result.miss + ' · Reverse to retry' :
            result.st.name + ' · +' + result.points + ' pts · ' + result.note)
          save()
        }
      }
    }
    if (now - lastSave > 1800 && p.speed) {
      save()
      lastSave = now
    }
    if (now - hudTime > 40) {
      hud(p, p.date ? { active: opponent.length > 0, label: ghostLabel, pos: ghostPos, started, finished: started && !ghostPos } : null)
      hudTime = now
    }
  } else if(mini&&!document.hidden){
    const status=mini.step(dt,input)
    if(state==='surf'&&status){
      el('ride-score').textContent=status.score+' pts'
      el('ride-tip').textContent=status.hint
      el('ride-action').textContent=status.action
      el('ride-stats').textContent=status.detail
      if(el('ride-chain'))el('ride-chain').textContent=status.chain||''
      surfTube=status.tube||0
    }else if(state==='crawl'&&status){
      activity.crawling(status.distance, status.gate, lesson === 'crawl', p.career.rig || 'sprinter')
      if (lesson==='crawl' && status.gate) {
        if(status.hits) shareLesson(true)
        else trailLesson(null)
      } else {
        el('crawl-gates').textContent=lesson==='crawl'?'First gate · '+Math.floor(status.distance)+'/17 m':status.gates+' gates'
        el('crawl-stats').textContent=lesson==='crawl'?'Misión Santa María · Cataviña':`${status.section||'Cataviña'} · ${duration(status.elapsed)}`
        el('crawl-gear').textContent=status.gear
        el('crawl-toggle').textContent=status.gear
        el('crawl-speed').textContent=status.speed+' km/h'+(status.sand?' · Sand':'')
        el('crawl-hull').textContent=status.integrity+'%'
        el('crawl-pitch').textContent='P '+(status.pitch>=0?'+':'')+status.pitch+'°'
        el('crawl-roll').textContent='R '+(status.roll>=0?'+':'')+status.roll+'°'
        el('crawl-tip').textContent=lesson==='crawl'?
          (status.gear==='4-LO'?'Hold ↑ · Aim just right · C spotter · R winch':'Tap 4-HI or Space to return to 4-LO'):status.hint
        el('crawl-gear-card').classList.toggle('low',status.gear==='4-LO')
        el('crawl-hull-card').classList.toggle('warn',status.integrity<55)
      }
    }
  }
  controls.endFrame()
  if(state!=='light'&&state!=='surf'&&state!=='cook'&&state!=='crawl'&&
    now - worldTime >=
    (state==='overnight'||state === 'drive' && (p.speed || input.forward || input.back) ? 0 : state === 'drive' ? 30 : 65)
  ) {
    view.render(previewTrip ?? p, Math.min(0.13, (now - worldTime) / 1000), state, input, mini?.scene,
      state === 'paint' ? panel.querySelector('.sheet').getBoundingClientRect() : null)
    worldTime = now
  }
  const vehicle = state === 'light' ? mini.rig : p
  const speed = Math.abs(vehicle.speed)
  audio.update({
    speed: state === 'crawl' ? (input.forward || input.back ? 6 : 0) : speed,
    rpm: state === 'crawl'
      ? 950 + (input.forward || input.back ? 1450 : 0)
      : 850 + Math.min(1, speed / 5) * 1200 + (speed % 6.4) * 198 + (input.forward ? 370 : 0),
    throttle: input.forward ? 1 : 0,
    surface: state === 'crawl' ? 'dirt' : surface(vehicle),
    coast: state==='crawl'?0:coast(vehicle.s),
    mode:
      state === 'light' ? mini.mode :
      state === 'crawl'
        ? 'drive'
        : state === 'cook'
          ? 'cook'
          : p.atStop && state !== 'surf'
            ? 'camp'
            : state === 'surf'
              ? 'surf'
              : state === 'drive'
                ? 'drive'
                : 'menu',
    tube: state === 'light' ? mini.tube : state === 'surf' ? surfTube : 0,
    dt,
  })
  requestAnimationFrame(loop)
}
recordStreak(p, dayCode())
radioLabel()
soundIcon()
const lightTarget = lightFromQuery(params)
activity.mark('ready')
if (lightTarget) {
  activity.mark('link_light')
  lastLight(lightTarget)
}
else {
  view.markGates(stamps)
  view.reset(p)
  if (challenge) {
    activity.mark('link_sprint')
    // A direct ghost link never needs to park or resave the loaded trip.
    sprintOrigin = p
    daily()
  } else if (crawlChallenge) {
    activity.mark('link_crawl')
    compete('crawl')
  } else {
    home()
    if (!read(guideKey, false) && p.s===origin && state==='drive') startGuide()
    if (params.get('rig') === wrangler.id && (state === 'drive' || state === 'camp')) {
      activity.mark('jeep_link')
      showJeep()
    }
    if (params.has('ll')) toast('Invalid Last Light challenge')
  }
}
document.fonts.ready.then(() => hud(p))
requestAnimationFrame(loop)
