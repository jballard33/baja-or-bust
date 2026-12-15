import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { createActivity } from '../src/activity.js'
import { gameOrigin, batchLimit, milestones } from '../src/milestones.js'
import worker from '../worker/index.js'

function game({ origin = gameOrigin, navigator = {}, off = false } = {}) {
  const calls = [],
    events = {}
  let timer
  const browser = {
    navigator,
    location: { origin },
    addEventListener(name, f) {
      events[name] = f
    },
    document: {
      hidden: true,
      addEventListener(name, f) {
        events[name] = f
      },
    },
    fetch(url, init) {
      calls.push({ url, ...init })
      return Promise.resolve()
    },
    setTimeout(f) {
      timer = f
      return 1
    },
    clearTimeout() {
      timer = undefined
    },
  }
  return {
    activity: createActivity(browser, off),
    browser,
    calls,
    events,
    flush: () => timer?.(),
    keys: () => calls.flatMap((c) => JSON.parse(c.body)),
  }
}

test('one game load counts actions once across batches, repeat attempts and backgrounding', () => {
  const { activity, flush, keys, calls, events } = game()
  activity.mark('ready')
  activity.mark('player name')
  activity.mark(['ready'])
  activity.mark('constructor')
  activity.driving(49, 'wrangler', false)
  activity.driving(11, 'wrangler', false)
  assert.equal(calls.length, 0)
  flush()
  assert.deepEqual(keys(), ['ready', 'played', 'road', 'rig_wrangler', 'drive_60'])
  activity.driving(240, 'sprinter', true)
  activity.shared('crawl')
  events.visibilitychange()
  activity.shared('crawl')
  events.pagehide()
  assert.equal(calls.length, 2)
  assert.deepEqual(keys().slice(5), ['rig_sprinter', 'night', 'drive_300', 'share', 'share_crawl'])
  assert.equal(calls[0].url, '/api/gameplay')
  assert.equal(calls[0].credentials, 'omit')
  assert.equal(calls[0].referrerPolicy, 'no-referrer')
  assert.equal(calls[0].keepalive, true)
})

test('the practice gate, a stationary rig and the full trail count separately', () => {
  const { activity, keys, flush } = game()
  activity.crawling(0, 0, false, 'sprinter')
  activity.crawling(5, 1, true, 'sprinter')
  flush()
  assert.deepEqual(keys(), ['played', 'guide_crawl'])
  for (const gate of [0, 1, 1, 2, 5, 6, 0]) activity.crawling(3, gate, false, 'wrangler')
  flush()
  assert.deepEqual(keys().slice(2), ['rig_wrangler', 'crawl_start', 'crawl_first', 'crawl_half'])
})

test('off-site, privacy signals and the saved preference suppress counts', () => {
  for (const config of [
    { origin: 'null' },
    { origin: 'https://jballard33.github.io' },
    { origin: 'http://localhost:5173' },
    { navigator: { globalPrivacyControl: true } },
    { navigator: { doNotTrack: '1' } },
    { off: true },
  ]) {
    const { activity, calls, flush } = game(config)
    assert.equal(activity.enabled, false)
    activity.mark('ready')
    activity.driving(100, 'sprinter', true)
    activity.crawling(400, 6, false, 'bronco')
    flush()
    assert.equal(calls.length, 0)
  }
  const { activity, keys, events } = game()
  activity.mark('ready')
  activity.driving(59, 'wrangler', false)
  activity.setEnabled(false)
  events.pagehide()
  assert.deepEqual(keys(), [])
  activity.setEnabled(true)
  activity.driving(1, 'sprinter', false)
  events.pagehide()
  assert.deepEqual(keys(), ['ready', 'played', 'road', 'rig_sprinter'])
})

test('a long queue is bounded and a failed request never blocks the game', () => {
  const { activity, calls, flush, keys } = game()
  for (const key of Object.keys(milestones)) activity.mark(key)
  flush()
  assert.deepEqual(keys(), Object.keys(milestones))
  assert(calls.every((c) => JSON.parse(c.body).length <= batchLimit && c.body.length <= 1024))
  const other = game()
  other.browser.fetch = () => {
    throw new Error('blocked')
  }
  other.activity.mark('ready')
  other.flush()
})

const endpoint = gameOrigin + '/api/gameplay'
const token = 'f'.repeat(64)
const headers = { Authorization: 'Bearer ' + token }
function post(data, overrides = {}) {
  const body = JSON.stringify(data)
  return new Request(endpoint, {
    method: 'POST',
    body,
    headers: {
      Origin: gameOrigin,
      'Content-Type': 'application/json',
      'Content-Length': String(Buffer.byteLength(body)),
      ...overrides,
    },
  })
}

test('the public endpoint rejects malformed and arbitrary data before touching D1', async () => {
  for (const [request, status] of [
    [new Request(endpoint), 405],
    [post(['ready'], { Origin: 'https://example.org' }), 403],
    [post(['ready'], { 'Content-Type': 'text/plain' }), 415],
    [post(['x'.repeat(1024)]), 413],
    [post({ name: 'test' }), 400],
    [post([]), 400],
    [post(['ready', 'ready']), 400],
    [post(['ready', 'constructor']), 400],
    [post(['ready', { event: 'played' }]), 400],
    [post(Object.keys(milestones).slice(0, batchLimit + 1)), 400],
    [post(['ready']), 503],
    [new Request(endpoint + '/report?key=' + token), 401],
    [new Request(endpoint + '/report', { headers }), 401],
  ]) {
    const response = await worker.fetch(request, { REPORT_SHA256: '0'.repeat(64) })
    assert.equal(response.status, status)
    assert.equal(await response.text(), '')
  }
})

test('only daily counts are stored and a private report reads the most recent 30 Pacific days', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const env = {
    REPORT_SHA256: createHash('sha256').update(token).digest('hex'),
    GAMEPLAY: {
      prepare(sql) {
        return {
          sql,
          args: [],
          bind(...args) {
            return { sql, args }
          },
        }
      },
      batch(statements) {
        return statements.map(({ sql, args }) => ({ results: db.prepare(sql).all(...args) }))
      },
    },
  }
  const read = () => worker.fetch(new Request(endpoint + '/report', { headers }), env)
  const preflight = await worker.fetch(new Request(endpoint + '/report', { method: 'OPTIONS' }), env)
  assert.equal(preflight.status, 204)
  assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /Authorization/)
  const { today, rows } = await (await read()).json()
  assert.deepEqual(rows, [])
  assert.equal(today, new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }))
  db.prepare("INSERT INTO daily_gameplay VALUES(date(?, '-30 days'), 'ready', 7)").run(today)
  for (const batch of [
    ['ready', 'road'],
    ['ready', 'rig_tacoma'],
  ]) {
    assert.equal((await worker.fetch(post(batch), env)).status, 204)
  }
  const response = await read()
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual((await response.json()).rows, [
    { day: today, event: 'ready', loads: 2 },
    { day: today, event: 'rig_tacoma', loads: 1 },
    { day: today, event: 'road', loads: 1 },
  ])
  assert.deepEqual(
    db
      .prepare('PRAGMA table_info(daily_gameplay)')
      .all()
      .map((c) => c.name),
    ['day', 'event', 'loads'],
  )
})
