import { batchLimit, gameOrigin, milestones } from '../src/milestones.js'
import reader from './reader.json' with { type: 'json' }

const schema = `CREATE TABLE IF NOT EXISTS daily_gameplay (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  loads INTEGER NOT NULL,
  PRIMARY KEY (day, event)
)`

// A fixed time zone keeps a day's totals stable across devices and DST changes.
const pacific = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'America/Los_Angeles',
})

function reply(status) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function collect(request, db) {
  if (request.method !== 'POST') return reply(405)
  if (request.headers.get('Origin') !== gameOrigin) return reply(403)
  if (request.headers.get('Content-Type') !== 'application/json') return reply(415)
  // The client always sends a short, fixed-size body. Do not accept streams of arbitrary length.
  const length = Number(request.headers.get('Content-Length'))
  if (!Number.isInteger(length) || length < 1 || length > 1024) return reply(413)
  const events = await request.json().catch(() => null)
  if (
    !Array.isArray(events) ||
    !events.length ||
    events.length > batchLimit ||
    new Set(events).size !== events.length ||
    !events.every((key) => typeof key === 'string' && Object.hasOwn(milestones, key))
  )
    return reply(400)
  const day = pacific.format(new Date())
  const values = events.map(() => '(?, ?, 1)').join(',')
  await db.batch([
    db.prepare(schema),
    db
      .prepare(
        `INSERT INTO daily_gameplay (day, event, loads) VALUES ${values}
      ON CONFLICT(day, event) DO UPDATE SET loads = loads + 1`,
      )
      .bind(...events.flatMap((event) => [day, event])),
  ])
  return reply(204)
}

// A read-only local report uses an explicit bearer credential, never a cookie or URL parameter.
async function report(request, env) {
  const headers = {
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization',
    'Access-Control-Allow-Methods': 'GET',
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'GET') return reply(405)
  const key = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('Authorization') || '')?.[1]
  if (!key || !(await authorized(key, env.REPORT_SHA256 || reader.sha256))) {
    return new Response(null, { status: 401, headers })
  }
  const today = pacific.format(new Date())
  const db = env.GAMEPLAY
  const [, rows] = await db.batch([
    db.prepare(schema),
    db
      .prepare(
        `SELECT day, event, loads FROM daily_gameplay
      WHERE day BETWEEN date(?, '-29 days') AND ? ORDER BY day, event`,
      )
      .bind(today, today),
  ])
  return Response.json({ today, rows: rows.results }, { headers })
}

async function authorized(key, expected) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  const hash = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
  return hash === expected
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    try {
      if (pathname === '/api/gameplay') return await collect(request, env.GAMEPLAY)
      if (pathname === '/api/gameplay/report') return await report(request, env)
      return reply(404)
    } catch {
      // A storage outage must not leak request data or disrupt the static game.
      return reply(503)
    }
  },
}
