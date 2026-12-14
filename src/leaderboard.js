import { random } from './route.js'

const PRO_DRIVERS = [
  { name: 'Mateo · Ensenada', rig: 'Sprinter 4×4' },
  { name: 'Camila · Scorpion Bay', rig: 'Tacoma Overland' },
  { name: 'Diego · Todos Santos', rig: '’76 Bronco' },
  { name: 'Maya · Punta Baja', rig: 'Sprinter 4×4' },
  { name: 'Rico · La Paz', rig: '’76 Bronco' },
]

// Seeded daily benchmark board for a given UTC date (YYYY-MM-DD).
export function dailySprintBenchmarks(date) {
  const rng = random(Number(date.replaceAll('-', '')) * 31 + 7)
  const times = [2420, 2610, 2830, 3090, 3420].map((base) => base + Math.floor((rng() - 0.5) * 180))
  return PRO_DRIVERS.map((d, i) => ({
    name: d.name,
    rig: d.rig,
    ticks: times[i], // centiseconds (e.g. 2420 = 0:24.20)
    kind: 'local',
  }))
}

export function dailyCrawlBenchmarks(date) {
  const rng = random(Number(date.replaceAll('-', '')) * 53 + 19)
  const scores = [920, 845, 760, 680, 590].map((base) => base + Math.floor((rng() - 0.5) * 45))
  return PRO_DRIVERS.map((d, i) => ({
    name: d.name,
    rig: d.rig,
    score: scores[i],
    kind: 'local',
  }))
}

// Merge daily benchmarks, player's personal best, and any imported friend challenge times.
export function buildSprintBoard(date, playerTicks = 0, playerName = 'You', friends = []) {
  const entries = [...dailySprintBenchmarks(date)]
  for (const f of friends) {
    if (f && f.ticks > 0) entries.push({ name: f.name || 'Friend', rig: f.rig || 'Challenge', ticks: f.ticks, kind: 'friend' })
  }
  if (playerTicks > 0) {
    entries.push({ name: playerName || 'You', rig: 'Your rig', ticks: playerTicks, kind: 'you' })
  }
  entries.sort((a, b) => a.ticks - b.ticks)
  return entries.map((e, i) => ({ ...e, rank: i + 1 }))
}

export function buildCrawlBoard(date, playerScore = 0, playerName = 'You', rigName = 'Your rig') {
  const entries = [...dailyCrawlBenchmarks(date)]
  if (playerScore > 0) {
    entries.push({ name: playerName || 'You', rig: rigName, score: playerScore, kind: 'you' })
  }
  entries.sort((a, b) => b.score - a.score)
  return entries.map((e, i) => ({ ...e, rank: i + 1 }))
}
