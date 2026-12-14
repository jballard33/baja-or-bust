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
