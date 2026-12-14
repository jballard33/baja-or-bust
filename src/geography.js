import atlas from './atlas.json' with { type: 'json' }

// World metres on the compressed course. Ensenada remains zero so old saves,
// sprint gates and ghost replays stay on the same stretch of road.
export const origin = atlas.legs[0].s
export const kilometerEnd = Math.round(atlas.legs.at(-1).km)
export const approach = [
  [origin, 'San Diego', 'Harbor Drive'],
  [-860, 'San Ysidro', 'I-5 South'],
  [-740, 'Tijuana', 'El Chaparral'],
  [-620, 'Playas de Tijuana', 'Vía Internacional'],
  [-430, 'Rosarito', 'MEX 1D'],
  [-190, 'La Misión', 'MEX 1D'],
  [0, 'Ensenada', 'Bahía de Todos Santos'],
].map(([s, name, kind]) => ({ s, name, kind }))

export function legAt(s) {
  const i = atlas.legs.findIndex((leg) => leg.s > s)
  const index = i < 0 ? atlas.legs.length - 2 : Math.max(0, i - 1)
  const a = atlas.legs[index],
    b = atlas.legs[index + 1]
  const t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s)))
  return { index, t, points: a.points, km: a.km + t * (b.km - a.km) }
}

export function bajaCoords(s) {
  const { t, points } = legAt(s)
  const f = t * (points.length - 1)
  const i = Math.min(points.length - 2, Math.floor(f))
  return points[i].map((x, axis) => x + (points[i + 1][axis] - x) * (f - i))
}

export const realKm = (s) => Math.round(legAt(s).km)

// Cubic interpolation keeps wheel pitch and steering continuous between
// terrain samples. Each row covers four metres of the playable course.
export function terrain(s, channel) {
  const rows = atlas.profile
  const f = Math.min(rows.length - 1, Math.max(0, (s - origin) / 4))
  const i = Math.floor(f),
    t = f - i
  const a = rows[Math.max(i - 1, 0)][channel]
  const b = rows[i][channel]
  const c = rows[Math.min(i + 1, rows.length - 1)][channel]
  const d = rows[Math.min(i + 2, rows.length - 1)][channel]
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
