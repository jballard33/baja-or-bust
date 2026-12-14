import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sanitizeName,
  dailySprintBenchmarks,
  dailyCrawlBenchmarks,
  dailyLightBenchmarks,
  buildSprintBoard,
  buildCrawlBoard,
  buildLightBoard,
  crawlChallengeText,
  parseCrawlChallenge,
  recordFriend,
  getFriends,
  fetchGlobalBoard,
  submitGlobalScore,
} from '../src/leaderboard.js'
import { renderCompeteSheet } from '../src/compete.js'
import { duration } from '../src/trip.js'

function createMemoryStore() {
  const data = new Map()
  return {
    read(key, fallback) {
      return data.has(key) ? JSON.parse(data.get(key)) : fallback
    },
    write(key, value) {
      data.set(key, JSON.stringify(value))
      return true
    },
  }
}

test('sanitizeName trims, strips unsafe HTML/URL chars, caps at 18 chars, and defaults to You', () => {
  assert.equal(sanitizeName('  Jacob  '), 'Jacob')
  assert.equal(sanitizeName('<b>Baja</b>&foo=1?bar#x'), 'Bajafoo1barx')
  assert.equal(sanitizeName('<script>alert(1)</script>'), 'alert(1)')
  assert.equal(sanitizeName('   '), 'You')
  assert.equal(sanitizeName('<>?&=/\\'), 'You')
  assert.equal(sanitizeName(null), 'You')
  assert.equal(sanitizeName(undefined), 'You')
  const longName = sanitizeName('El Capitan Overlander Del Sur')
  assert.ok(longName.length <= 18)
  assert.equal(longName, 'El Capitan Overlan')
})

test('daily benchmarks and boards rank sprint, crawl (with friends), and light cleanly', () => {
  const date = '2026-12-14'

  // Seeded determinism
  assert.deepEqual(dailySprintBenchmarks(date), dailySprintBenchmarks(date))
  assert.deepEqual(dailyCrawlBenchmarks(date), dailyCrawlBenchmarks(date))
  assert.deepEqual(dailyLightBenchmarks(date), dailyLightBenchmarks(date))

  // Sprint: lowest ticks wins
  const sprintBoard = buildSprintBoard(date, 2290, 'Jacob', [
    { name: 'Alex', ticks: 2450, rig: 'Ghost' },
  ])
  assert.equal(sprintBoard[0].kind, 'you')
  assert.equal(sprintBoard[0].rank, 1)
  assert.equal(sprintBoard[0].name, 'Jacob')
  assert.ok(sprintBoard.some((r) => r.kind === 'friend' && r.name === 'Alex' && r.ticks === 2450))
  for (let i = 1; i < sprintBoard.length; i++) {
    assert.ok(sprintBoard[i - 1].ticks <= sprintBoard[i].ticks)
    assert.equal(sprintBoard[i].rank, i + 1)
  }

  // Crawl: backwards-compatible 4-arg call AND 5-arg call with friends, highest score wins
  const crawlLegacy = buildCrawlBoard(date, 980, 'Jacob', '’76 Bronco')
  assert.equal(crawlLegacy[0].kind, 'you')
  assert.equal(crawlLegacy[0].rank, 1)

  const crawlWithFriends = buildCrawlBoard(date, 890, 'Jacob', 'Tacoma Overland', [
    { name: 'Sofia', score: 995, rig: '’76 Bronco' },
    { name: 'Leo', score: 710 },
  ])
  assert.equal(crawlWithFriends[0].kind, 'friend')
  assert.equal(crawlWithFriends[0].name, 'Sofia')
  assert.equal(crawlWithFriends[0].rank, 1)
  assert.ok(crawlWithFriends.some((r) => r.kind === 'you' && r.score === 890))
  assert.ok(crawlWithFriends.some((r) => r.kind === 'friend' && r.name === 'Leo'))
  for (let i = 1; i < crawlWithFriends.length; i++) {
    assert.ok(crawlWithFriends[i - 1].score >= crawlWithFriends[i].score)
  }

  // Last Light: highest score wins
  const lightBoard = buildLightBoard(date, 4120, 'Jacob', [
    { name: 'Nico', score: 3450, rig: 'Slalom' },
  ])
  assert.equal(lightBoard[0].kind, 'you')
  assert.equal(lightBoard[0].score, 4120)
  assert.equal(lightBoard[0].rank, 1)
  assert.ok(lightBoard.some((r) => r.kind === 'friend' && r.name === 'Nico' && r.score === 3450))
  for (let i = 1; i < lightBoard.length; i++) {
    assert.ok(lightBoard[i - 1].score >= lightBoard[i].score)
  }
})

test('crawlChallengeText and parseCrawlChallenge round-trip for public URLs, localhost, and raw queries', () => {
  const payload = {
    date: '2026-12-14',
    score: 945,
    hits: 10,
    name: 'Baja Jake',
    rig: '’76 Bronco',
  }

  // Local / non-browser fallback (pasteable code)
  const localText = crawlChallengeText(payload, { href: 'http://localhost:5173/' })
  assert.match(localText, /\?crawl=2026-12-14&score=945&gates=10&name=Baja\+Jake/)
  assert.match(localText, /945 pts/)
  assert.deepEqual(parseCrawlChallenge(localText), {
    date: '2026-12-14',
    score: 945,
    hits: 10,
    name: 'Baja Jake',
  })

  // Public HTTPS URL
  const publicText = crawlChallengeText(payload, { href: 'https://baja.example.com/play?old=1#top' })
  assert.match(publicText, /https:\/\/baja\.example\.com\/play\?crawl=2026-12-14/)
  assert.deepEqual(parseCrawlChallenge(publicText), {
    date: '2026-12-14',
    score: 945,
    hits: 10,
    name: 'Baja Jake',
  })

  // Direct query strings with or without leading '?'
  assert.deepEqual(parseCrawlChallenge('?crawl=2026-12-14&score=810&gates=8&name=Ana'), {
    date: '2026-12-14',
    score: 810,
    hits: 8,
    name: 'Ana',
  })
  assert.deepEqual(parseCrawlChallenge('crawl=2026-12-14&score=770&gates=7'), {
    date: '2026-12-14',
    score: 770,
    hits: 7,
    name: 'Friend',
  })

  // Invalid inputs return null
  assert.equal(parseCrawlChallenge(''), null)
  assert.equal(parseCrawlChallenge('sprint=2026-12-14&beat=2500'), null)
  assert.equal(parseCrawlChallenge('?crawl=not-a-date&score=900'), null)
  assert.equal(parseCrawlChallenge(null), null)
})

test('recordFriend and getFriends deduplicate by name and keep best daily run per mode', () => {
  const store = createMemoryStore()
  const date = '2026-12-14'

  // Sprint: lower ticks is better
  recordFriend(store, 'sprint', date, { name: 'Alex', ticks: 2640, rig: 'Ghost' })
  recordFriend(store, 'sprint', date, { name: 'alex', ticks: 2490, rig: 'Ghost' })
  recordFriend(store, 'sprint', date, { name: 'Alex', ticks: 2810, rig: 'Ghost' })
  recordFriend(store, 'sprint', date, { name: 'Maya', ticks: 2380 })
  const sprintFriends = getFriends(store, 'sprint', date)
  assert.equal(sprintFriends.length, 2)
  assert.equal(sprintFriends[0].name, 'Maya')
  assert.equal(sprintFriends[0].ticks, 2380)
  assert.equal(sprintFriends[1].name, 'alex')
  assert.equal(sprintFriends[1].ticks, 2490)

  // Crawl: higher score is better
  recordFriend(store, 'crawl', date, { name: 'Diego', score: 820, hits: 8 })
  recordFriend(store, 'crawl', date, { name: 'DIEGO', score: 935, hits: 10 })
  recordFriend(store, 'crawl', date, { name: 'Diego', score: 760, hits: 7 })
  const crawlFriends = getFriends(store, 'crawl', date)
  assert.equal(crawlFriends.length, 1)
  assert.equal(crawlFriends[0].score, 935)
  assert.equal(crawlFriends[0].hits, 10)

  // Last Light: higher score is better, isolated by date
  recordFriend(store, 'light', date, { name: 'Camila', score: 2950 })
  recordFriend(store, 'light', date, { name: 'Camila', score: 3420 })
  recordFriend(store, 'light', date, { name: 'Camila', score: 3100 })
  assert.equal(getFriends(store, 'light', date).length, 1)
  assert.equal(getFriends(store, 'light', date)[0].score, 3420)
  assert.deepEqual(getFriends(store, 'light', '2026-12-15'), [])
})

test('fetchGlobalBoard and submitGlobalScore degrade silently to null on 404/error and parse valid JSON', async () => {
  const date = '2026-12-14'

  // 404 static host
  const notFoundFetch = async () => ({ ok: false, status: 404 })
  assert.equal(await fetchGlobalBoard('sprint', date, { fetchImpl: notFoundFetch }), null)
  assert.equal(
    await submitGlobalScore('sprint', date, { ticks: 2400, name: 'Jacob' }, { fetchImpl: notFoundFetch }),
    null,
  )

  // Network error
  const failingFetch = async () => {
    throw new Error('offline')
  }
  assert.equal(await fetchGlobalBoard('crawl', date, { fetchImpl: failingFetch }), null)
  assert.equal(
    await submitGlobalScore('crawl', date, { score: 910, name: 'Jacob' }, { fetchImpl: failingFetch }),
    null,
  )

  // SPA HTML fallback (200 OK text/html)
  const htmlFetch = async () => ({
    ok: true,
    headers: new Headers({ 'content-type': 'text/html' }),
    json: async () => {
      throw new Error('not json')
    },
  })
  assert.equal(await fetchGlobalBoard('light', date, { fetchImpl: htmlFetch }), null)

  // Valid JSON API response
  const okFetch = async (url, init) => {
    if (init.method === 'GET') {
      assert.match(url, /\/api\/leaderboard\?mode=crawl&date=2026-12-14/)
      return {
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ entries: [{ name: '<b>Pro</b>', rig: 'Bronco', score: 970 }] }),
      }
    }
    return {
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ ok: true, rank: 1 }),
    }
  }
  const globalRows = await fetchGlobalBoard('crawl', date, { fetchImpl: okFetch })
  assert.equal(globalRows.length, 1)
  assert.equal(globalRows[0].name, 'Pro')
  assert.equal(globalRows[0].kind, 'global')
  assert.equal(globalRows[0].score, 970)

  const submitted = await submitGlobalScore('crawl', date, { score: 970, name: 'Jacob' }, { fetchImpl: okFetch })
  assert.deepEqual(submitted, { ok: true, rank: 1 })
})

test('renderCompeteSheet outputs callsign input, tabs, ranked rows, rank summary, and tab CTAs', () => {
  const date = '2026-12-14'
  const boards = {
    sprint: buildSprintBoard(date, 2410, 'Jacob', [{ name: 'Alex', ticks: 2520 }]),
    crawl: buildCrawlBoard(date, 955, 'Jacob', '’76 Bronco', [{ name: 'Sofia', score: 910 }]),
    light: buildLightBoard(date, 0, 'Jacob', [{ name: 'Nico', score: 3300 }]),
  }
  const icon = (k) => `<svg data-icon="${k}"></svg>`
  const button = (id, label, hint = '', primary = false, disabled = false, symbol = '') =>
    `<button data-action="${id}" class="action ${primary ? 'primary' : ''}" ${disabled ? 'disabled' : ''}>${symbol ? icon(symbol) : ''}<span>${label}</span>${hint ? '<small>' + hint + '</small>' : ''}</button>`

  // Sprint tab
  const sprintHtml = renderCompeteSheet({
    tab: 'sprint',
    date,
    callsign: 'Jacob',
    boards,
    button,
    icon,
    duration,
  })
  assert.match(sprintHtml, /id="callsign-input"/)
  assert.match(sprintHtml, /value="Jacob"/)
  assert.match(sprintHtml, /data-action="savecallsign"/)
  assert.match(sprintHtml, /data-compete="sprint"[^>]*class="chosen"/)
  assert.match(sprintHtml, /data-compete="crawl"/)
  assert.match(sprintHtml, /data-compete="light"/)
  assert.match(sprintHtml, /class="board-row you"/)
  assert.match(sprintHtml, /class="board-row friend"/)
  assert.match(sprintHtml, /Your rank <b>#\d+<\/b> of \d+/)
  assert.match(sprintHtml, /Play Daily Sprint/)
  assert.match(sprintHtml, /Copy Challenge Link/)
  assert.match(sprintHtml, /Enter Friend’s Challenge/)

  // Crawl tab
  const crawlHtml = renderCompeteSheet({
    tab: 'crawl',
    date,
    callsign: 'Jacob',
    boards,
    button,
    icon,
    duration,
  })
  assert.match(crawlHtml, /data-compete="crawl"[^>]*class="chosen"/)
  assert.match(crawlHtml, /Run Misión Santa María 4×4/)
  assert.match(crawlHtml, /data-action="sharecrawl"/)
  assert.match(crawlHtml, /data-action="invitecrawl"/)
  assert.match(crawlHtml, /955 pts/)

  // Last Light tab (no player score yet)
  const lightHtml = renderCompeteSheet({
    tab: 'light',
    date,
    callsign: '<script>x</script>',
    boards,
    button,
    icon,
    duration,
  })
  assert.match(lightHtml, /data-compete="light"[^>]*class="chosen"/)
  assert.match(lightHtml, /Play Last Light/)
  assert.match(lightHtml, /No Last Light score posted today/)
  assert.doesNotMatch(lightHtml, /<script>/)
})
