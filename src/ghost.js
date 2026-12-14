// Sample at a fixed time interval. Each point uses 11 bits of distance and 5 of lateral position.
const step = 0.25
const limit = 480
export function record(samples, p) {
  while (samples.length < limit && samples.length * step <= p.elapsed) {
    samples.push({ s: p.s, x: p.x })
  }
}
export function encode(samples) {
  let raw = ''
  for (const { s, x } of samples) {
    const word = (Math.round(s * 3) << 5) | Math.round((x + 6) * 2.5)
    raw += String.fromCharCode(word >> 8, word & 255)
  }
  return btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}
export function decode(value) {
  if (!value || value.length > 1280 || !/^[\w-]+$/.test(value)) return []
  try {
    const raw = atob(value.replaceAll('-', '+').replaceAll('_', '/'))
    const points = []
    if (raw.length % 2) return []
    for (let i = 0; i < raw.length; i += 2) {
      const w = (raw.charCodeAt(i) << 8) + raw.charCodeAt(i + 1)
      const s = (w >> 5) / 3,
        x = (w & 31) / 2.5 - 6
      if (s > 651 || Math.abs(x) > 6 || Math.abs(s - (points.at(-1)?.s || 0)) > 16) return []
      points.push({ s, x })
    }
    return points
  } catch {
    return []
  }
}
export function ghostAt(points, time) {
  if (!points || !points.length) return null
  const i = Math.floor(time / step),
    a = points[i],
    b = points[i + 1]
  if (!a || !b) return null
  const k = time / step - i
  return {
    s: a.s + (b.s - a.s) * k,
    x: a.x + (b.x - a.x) * k,
    yaw: Math.atan2(b.x - a.x, Math.max(2, b.s - a.s)),
  }
}

// Generate a deterministic, competitive Baja Pro pace ghost weaving cleanly through all 9 gates.
export function proGhost(gates = [], finishTime = 24.5) {
  const waypoints = [{ s: 0, x: 2 }, ...gates.map((g) => ({ s: g.s, x: g.lane })), { s: 650, x: 0 }]
  const points = []
  const totalSteps = Math.min(limit - 1, Math.ceil(finishTime / step))
  // Smooth acceleration curve: builds up speed over the first ~3.2s, then cruises fast to 650m.
  const rawS = (t) => {
    const accel = 3.2
    const u = Math.min(t, accel)
    return 0.5 * (u * u) / accel + Math.max(0, t - accel)
  }
  const scale = 650 / Math.max(1, rawS(finishTime))
  for (let i = 0; i <= totalSteps; i++) {
    const t = i * step
    const s = Math.min(650, rawS(t) * scale)
    let x = 0
    for (let j = 0; j < waypoints.length - 1; j++) {
      const a = waypoints[j],
        b = waypoints[j + 1]
      if (s >= a.s && s <= b.s) {
        const k = (s - a.s) / Math.max(1, b.s - a.s)
        const ease = 0.5 - 0.5 * Math.cos(Math.PI * k)
        x = a.x + (b.x - a.x) * ease
        break
      }
    }
    points.push({ s, x })
  }
  return points
}

// Live head-to-head distance split between player and ghost (+ meters = ahead, - meters = behind).
export function ghostDelta(p, q) {
  if (!p || !q) return null
  const meters = Math.round(p.s - q.s)
  const state = meters >= 3 ? 'ahead' : meters <= -3 ? 'behind' : 'even'
  return { meters, state }
}
