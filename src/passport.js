import { reward } from './career.js'

// Each challenge is anchored on the compressed route, independently of the
// nine gated daily sprint. A first miss can be retried by backing up.
export const stamps = [
  [-1060, 'Harbor Drive', 2, 'line'],
  [-860, 'San Ysidro', 2, 'slow', 30],
  [-708, 'Tijuana', -2, 'line'],
  [-430, 'Rosarito', 2, 'photo'],
  [-246, 'Costa de Baja', -2, 'pace', 80],
  [-28, 'Ensenada', 2, 'slow', 45],
  [113, 'Santo Tomás', -2, 'line'],
  [456, 'San Quintín', 2, 'photo'],
  [607, 'El Rosario', -2, 'line'],
  [861, 'Cataviña', 2, 'slow', 45],
  [1217, 'Guerrero Negro', -2, 'pace', 85],
  [1490, 'Desierto del Vizcaíno', 2, 'line'],
  [1893, 'Vizcaíno', -2, 'pace', 90],
  [2020, 'San Ignacio', 2, 'slow', 50],
  [2264, 'Mulegé', -2, 'photo'],
  [2505, 'La Purísima', 2, 'line'],
  [2768, 'Sierra road', -2, 'slow', 40],
  [3060, 'Valle de Santo Domingo', 2, 'pace', 90],
  [3392, 'La Paz', -2, 'line'],
  [3770, 'Cerritos', 2, 'photo'],
  [4020, 'Pacific bends', -2, 'line'],
  [4300, 'MEX 19', 2, 'pace', 95],
  [4505, 'Cabo approach', -2, 'slow', 55],
].map(([s, name, lane, kind, speed], id) => ({ id, s, name, lane, kind, speed }))

export function nextStamp(p) {
  if (!p.stamps || p.date || p.practice || p.finished) return
  return stamps.find((st) => st.s + 11 >= p.s && !p.stamps.includes(st.id))
}

export function instruction(st) {
  const side = st.lane > 0 ? 'Right' : 'Left'
  if (st.kind === 'photo') return side + ' · Stop in the photo box'
  if (st.kind === 'slow') return side + ' · ' + st.speed + ' km/h or slower'
  if (st.kind === 'pace') return side + ' · ' + st.speed + ' km/h or faster'
  return side + ' · Split the gold flags'
}

export function driveStamp(p, previousS) {
  if (!p.stamps || p.date || p.practice || p.atStop || p.finished) return
  if (previousS === p.s && p.speed !== 0) return
  const st = nextStamp(p)
  if (!st || Math.abs(p.s - st.s) > 11) return
  const photo = st.kind === 'photo'
  const crossed = previousS < st.s && p.s >= st.s
  if (photo ? Math.abs(p.s - st.s) > 9 : !crossed) return
  const speed = Math.round(Math.abs(p.speed) * 3.6)
  const wrongLane = Math.abs(p.x - st.lane) > 1.94
  if (photo && p.s <= st.s + 8 && (speed || wrongLane)) return
  const miss =
    photo && (speed || wrongLane)
      ? 'Missed the photo box'
      : wrongLane
        ? 'Wrong lane'
        : st.kind === 'slow' && speed > st.speed
          ? 'Too fast'
          : st.kind === 'pace' && speed < st.speed
            ? 'Too slow'
            : ''
  if (miss) {
    if (p.lastMiss === st.id && p.chain === 0) return
    p.chain = 0
    p.lastMiss = st.id
    return { miss, st }
  }
  p.stamps.push(st.id)
  p.lastMiss = null
  p.chain++
  p.longestChain = Math.max(p.longestChain, p.chain)
  const points = 75 * Math.min(4, p.chain)
  p.score += points
  const note = reward(p, 'stamp')
  return { st, points, note }
}
