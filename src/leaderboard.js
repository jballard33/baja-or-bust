import { random } from './route.js'

const PRO_DRIVERS = [
  { name: 'Mateo · Ensenada', rig: 'Sprinter 4×4' },
  { name: 'Camila · Scorpion Bay', rig: 'Tacoma Overland' },
  { name: 'Diego · Todos Santos', rig: '’76 Bronco' },
  { name: 'Maya · Punta Baja', rig: 'Sprinter 4×4' },
  { name: 'Rico · La Paz', rig: '’76 Bronco' },
]

const VALID_MODES = new Set(['sprint', 'crawl', 'light'])
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const isPublicUrl = (url) =>
  /^https?:$/.test(url.protocol) && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)

export function sanitizeName(raw) {
  if (typeof raw !== 'string') return 'You'
  const cleaned = raw
    .replace(/<[^>]*>/g, '')
    .replace(/[<>"'&?#=/\\%;\x00-\x1f\x7f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18)
    .trim()
  return cleaned || 'You'
}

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

export function dailyLightBenchmarks(date) {
  const rng = random(Number(date.replaceAll('-', '')) * 71 + 31)
  const scores = [3620, 3210, 2840, 2420, 1960].map(
    (base) => base + Math.round(((rng() - 0.5) * 240) / 10) * 10,
  )
  return PRO_DRIVERS.map((d, i) => ({
    name: d.name,
    rig: i % 2 === 0 ? 'Slalom · Rosarito' : 'Coast · Rosarito',
    score: scores[i],
    kind: 'local',
  }))
}

// Merge daily benchmarks, player's personal best, and any imported friend challenge times.
export function buildSprintBoard(date, playerTicks = 0, playerName = 'You', friends = []) {
  const entries = [...dailySprintBenchmarks(date)]
  for (const f of friends || []) {
    if (f && f.ticks > 0) {
      entries.push({
        name: f.name ? sanitizeName(f.name) : 'Friend',
        rig: f.rig || 'Challenge',
        ticks: f.ticks,
        kind: f.kind === 'global' ? 'global' : 'friend',
      })
    }
  }
  if (playerTicks > 0) {
    entries.push({
      name: sanitizeName(playerName),
      rig: 'Your rig',
      ticks: playerTicks,
      kind: 'you',
    })
  }
  entries.sort((a, b) => a.ticks - b.ticks)
  return entries.map((e, i) => ({ ...e, rank: i + 1 }))
}

export function buildCrawlBoard(
  date,
  playerScore = 0,
  playerName = 'You',
  rigName = 'Your rig',
  friends = [],
) {
  const entries = [...dailyCrawlBenchmarks(date)]
  for (const f of friends || []) {
    if (f && f.score > 0) {
      entries.push({
        name: f.name ? sanitizeName(f.name) : 'Friend',
        rig: f.rig || '4×4 Challenge',
        score: f.score,
        kind: f.kind === 'global' ? 'global' : 'friend',
      })
    }
  }
  if (playerScore > 0) {
    entries.push({
      name: sanitizeName(playerName),
      rig: rigName || 'Your rig',
      score: playerScore,
      kind: 'you',
    })
  }
  entries.sort((a, b) => b.score - a.score)
  return entries.map((e, i) => ({ ...e, rank: i + 1 }))
}

export function buildLightBoard(date, playerScore = 0, playerName = 'You', friends = []) {
  const entries = [...dailyLightBenchmarks(date)]
  for (const f of friends || []) {
    if (f && f.score > 0) {
      entries.push({
        name: f.name ? sanitizeName(f.name) : 'Friend',
        rig: f.rig || 'Rosarito',
        score: f.score,
        kind: f.kind === 'global' ? 'global' : 'friend',
      })
    }
  }
  if (playerScore > 0) {
    entries.push({
      name: sanitizeName(playerName),
      rig: 'Your run',
      score: playerScore,
      kind: 'you',
    })
  }
  entries.sort((a, b) => b.score - a.score)
  return entries.map((e, i) => ({ ...e, rank: i + 1 }))
}

export function crawlChallengeText(
  { date, score = 0, hits = 0, name = 'You', rig = '' } = {},
  page = typeof location !== 'undefined' ? location : null,
) {
  const day = typeof date === 'string' && DATE_RE.test(date) ? date : new Date().toISOString().slice(0, 10)
  const cleanScore = Number.isFinite(Number(score)) ? Math.max(0, Math.round(Number(score))) : 0
  const cleanHits = Number.isFinite(Number(hits)) ? Math.max(0, Math.round(Number(hits))) : 0
  const cleanName = sanitizeName(name)
  const params = new URLSearchParams()
  params.set('crawl', day)
  params.set('score', String(cleanScore))
  params.set('gates', String(cleanHits))
  params.set('name', cleanName)

  const rigTag = rig ? ` in my ${rig}` : ''
  const headline = cleanScore
    ? `Can you beat my ${cleanScore} pts (${cleanHits} gates) on Misión Santa María 4×4${rigTag} in Baja or Bust?`
    : `Run Misión Santa María 4×4 with me in Baja or Bust!`

  if (page && page.href) {
    try {
      const url = new URL(page.href)
      url.search = '?' + params.toString()
      url.hash = ''
      if (isPublicUrl(url)) return `${headline} ${url.href}`
    } catch {
      // Fall back to pasteable query code below.
    }
  }
  return `${headline} Paste in Compete → Enter friend’s challenge: ?${params.toString()}`
}

export function parseCrawlChallenge(input) {
  if (typeof input !== 'string') return null
  const text = input.trim()
  if (!text || text.length > 1024) return null

  let params = null
  const urlMatch = text.match(/https?:\/\/[^\s]+/i)
  if (urlMatch) {
    try {
      const parsed = new URL(urlMatch[0])
      if (parsed.searchParams.has('crawl')) params = parsed.searchParams
    } catch {
      // Fall through to query parsing.
    }
  }
  if (!params) {
    const qMatch = text.match(/\?[^\s]*crawl=[^\s]*/i)
    if (qMatch) {
      params = new URLSearchParams(qMatch[0])
    } else {
      const bareMatch = text.match(/(?:^|[\s&])(crawl=[^\s]*)/i)
      if (bareMatch) params = new URLSearchParams(bareMatch[1])
    }
  }
  if (!params) return null

  const date = params.get('crawl')
  if (!date || !DATE_RE.test(date)) return null
  const [, mm, dd] = date.split('-').map(Number)
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null

  const rawScore = Number(params.get('score'))
  const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(99999, Math.floor(rawScore))) : 0
  const rawGates = params.get('gates') ?? params.get('hits')
  const hits =
    rawGates != null && rawGates !== '' && Number.isFinite(Number(rawGates))
      ? Math.max(0, Math.min(99, Math.floor(Number(rawGates))))
      : 0
  const rawName = params.get('name')
  const name = rawName ? sanitizeName(rawName) : 'Friend'

  return { date, score, hits, name }
}

const friendsKey = (mode, date) => `baja.friends.${mode}.${date}`

export function getFriends(store, mode, date) {
  if (!store || typeof store.read !== 'function' || !VALID_MODES.has(mode) || !date) return []
  const raw = store.read(friendsKey(mode, date), [])
  return Array.isArray(raw) ? raw.filter((e) => e && typeof e === 'object') : []
}

export function recordFriend(store, mode, date, entry) {
  if (!store || typeof store.read !== 'function' || typeof store.write !== 'function') return []
  if (!VALID_MODES.has(mode) || !date || !entry || typeof entry !== 'object') {
    return getFriends(store, mode, date)
  }

  const list = getFriends(store, mode, date).map((e) => ({ ...e }))
  const name = entry.name ? sanitizeName(entry.name) : 'Friend'
  const keyName = name.toLowerCase()
  const idx = list.findIndex((e) => typeof e.name === 'string' && e.name.toLowerCase() === keyName)

  if (mode === 'sprint') {
    const ticks = Math.round(Number(entry.ticks))
    if (!Number.isFinite(ticks) || ticks <= 0) return list
    const next = {
      name,
      rig: entry.rig || 'Challenge',
      ticks,
      ...(entry.ghost ? { ghost: entry.ghost } : {}),
      kind: 'friend',
    }
    if (idx >= 0) {
      if (ticks < list[idx].ticks) list[idx] = next
    } else {
      list.push(next)
    }
    list.sort((a, b) => a.ticks - b.ticks)
  } else {
    const score = Math.round(Number(entry.score))
    if (!Number.isFinite(score) || score <= 0) return list
    const next = {
      name,
      rig: entry.rig || (mode === 'crawl' ? '4×4 Challenge' : 'Rosarito'),
      score,
      ...(entry.hits != null ? { hits: Math.max(0, Math.round(Number(entry.hits) || 0)) } : {}),
      ...(entry.code ? { code: entry.code } : {}),
      kind: 'friend',
    }
    if (idx >= 0) {
      if (score > list[idx].score) list[idx] = next
    } else {
      list.push(next)
    }
    list.sort((a, b) => b.score - a.score)
  }

  const trimmed = list.slice(0, 25)
  store.write(friendsKey(mode, date), trimmed)
  return trimmed
}

function canUseGlobalApi(fetchImpl) {
  if (typeof fetchImpl !== 'function') return false
  if (typeof location !== 'undefined' && location.protocol === 'file:') return false
  return true
}

export async function fetchGlobalBoard(
  mode,
  date,
  { fetchImpl = typeof fetch === 'function' ? fetch : null, timeoutMs = 1500, endpoint = '/api/leaderboard' } = {},
) {
  if (!VALID_MODES.has(mode) || !DATE_RE.test(String(date || ''))) return null
  if (!canUseGlobalApi(fetchImpl)) return null

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null
  try {
    const url = `${endpoint}?mode=${encodeURIComponent(mode)}&date=${encodeURIComponent(date)}`
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    })
    if (!res || !res.ok) return null
    const contentType = res.headers?.get?.('content-type') || ''
    if (contentType && !contentType.includes('json')) return null
    const data = await res.json()
    const rawEntries = Array.isArray(data) ? data : Array.isArray(data?.entries) ? data.entries : null
    if (!rawEntries) return null
    return rawEntries
      .filter((e) => e && typeof e === 'object')
      .map((e) => ({
        name: sanitizeName(e.name || 'Driver'),
        rig: typeof e.rig === 'string' && e.rig ? e.rig.slice(0, 24) : 'Global',
        ...(mode === 'sprint' ? { ticks: Math.round(Number(e.ticks) || 0) } : { score: Math.round(Number(e.score) || 0) }),
        kind: 'global',
      }))
      .filter((e) => (mode === 'sprint' ? e.ticks > 0 : e.score > 0))
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export async function submitGlobalScore(
  mode,
  date,
  payload,
  { fetchImpl = typeof fetch === 'function' ? fetch : null, timeoutMs = 1500, endpoint = '/api/leaderboard' } = {},
) {
  if (!VALID_MODES.has(mode) || !DATE_RE.test(String(date || '')) || !payload || typeof payload !== 'object') {
    return null
  }
  if (!canUseGlobalApi(fetchImpl)) return null

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null
  try {
    const body = {
      ...payload,
      mode,
      date,
      name: sanitizeName(payload.name),
    }
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller?.signal,
    })
    if (!res || !res.ok) return null
    const contentType = res.headers?.get?.('content-type') || ''
    if (contentType && !contentType.includes('json')) return { ok: true }
    return (await res.json()) ?? { ok: true }
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}
