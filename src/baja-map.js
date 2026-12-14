import atlas from './atlas.json' with { type: 'json' }
import { stops, clamp } from './route.js'
import { bajaCoords, legAt, origin, realKm, kilometerEnd } from './geography.js'
export { bajaCoords, realKm }

export const startCoord = bajaCoords(origin)
export const stopCoords = stops.map((st) => bajaCoords(st.s))
export const formatCoords = ([lon, lat]) => `${lat.toFixed(2)}°N, ${Math.abs(lon).toFixed(2)}°W`

// Land mask from Natural Earth, elevation from Mapzen Terrarium. Shade the
// relief once in memory. Only the route and labels change as the trip advances.
let terrainMap
function relief() {
  if (terrainMap) return terrainMap
  const { w, h } = atlas
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext('2d')
  const img = context.createImageData(w, h)
  const grid = Uint8Array.from(atob(atlas.relief), (c) => c.charCodeAt(0))
  const rgb = img.data
  for (let i = 0; i < grid.length; i++) {
    const height = grid[i]
    const shade = clamp(
      ((grid[i + 1] || 0) - (grid[i - 1] || 0) + (grid[i + w] || 0) - (grid[i - w] || 0)) / 130,
      -0.38,
      0.32,
    )
    const high = clamp(height / 196)
    const shore = grid[i + 1] || grid[i - 1] || grid[i + w] || grid[i - w]
    const t = i / grid.length
    const color = height
      ? [232 - 98 * high, 203 - 102 * high, 144 - 64 * high].map((v) => v * (1 + shade))
      : shore
        ? [85, 163, 158]
        : [15, 65 + 33 * t, 83 + 26 * t]
    rgb.set([...color, 255], i * 4)
  }
  context.putImageData(img, 0, 0)
  terrainMap = canvas
  return canvas
}

export function drawBajaMap(canvas, p) {
  const c = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height
  const [west, east, south, north] = atlas.bounds
  // Preserve local distances at the centre latitude of this small extent.
  const scale = h / (north - south),
    k = scale * Math.cos((28 * Math.PI) / 180)
  const x0 = (w - k * (east - west)) / 2
  const project = ([lon, lat]) => [x0 + (lon - west) * k, (north - lat) * scale]
  c.save()
  c.fillStyle = '#0f4354'
  c.fillRect(0, 0, w, h)
  c.drawImage(relief(), x0, 0, w - 2 * x0, h)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  function line(points, color, width, dash = []) {
    c.strokeStyle = color
    c.lineWidth = width
    c.setLineDash(dash)
    c.beginPath()
    for (const point of points) c.lineTo(...project(point))
    c.stroke()
    c.setLineDash([])
  }
  function label(text, x, y, size = 18, color = '#fff7d9', align = 'left') {
    c.font = '800 ' + size + 'px "Barlow Condensed", sans-serif'
    c.textAlign = align
    c.fillStyle = color
    c.strokeStyle = '#0a2a35db'
    c.lineWidth = 5
    c.strokeText(text, x, y)
    c.fillText(text, x, y)
  }
  function pin(pt, size, color) {
    c.beginPath()
    c.arc(...project(pt), size, 0, 2 * Math.PI)
    c.fillStyle = color
    c.strokeStyle = '#092d38'
    c.lineWidth = 3
    c.fill()
    c.stroke()
  }
  line(
    [
      [-117.13, 32.535],
      [-114.73, 32.72],
      [-114.81, 32.49],
      [-111.08, 31.33],
    ],
    '#fff8dcaa',
    2,
    [6, 6],
  )
  line(
    [
      [-114.05, 28],
      [-112.76, 28],
    ],
    '#f9f4e2aa',
    2,
    [4, 4],
  )
  const full = atlas.legs.flatMap((l) => l.points)
  const { index, t, points } = legAt(p.s)
  const done = atlas.legs.slice(0, index).flatMap((l) => l.points)
  done.push(...points.slice(0, Math.ceil(t * points.length)), bajaCoords(p.s))
  line(full, '#102d39', 7)
  line(full, '#fff4cd', 3.5)
  line(done, '#f95c23', 4.5)
  const marks = [
    [origin, 'SAN DIEGO', 22, -9],
    [-740, 'Tijuana', 34, 10],
    [-430, 'Rosarito', 51, 26],
    [0, 'Ensenada', 56, 29],
    [650, 'PUNTA BAJA', -14, 6],
    [1580, 'BAHÍA TORTUGAS', -14, 6],
    [2590, 'SAN JUANICO', -14, 5],
    [3560, 'TODOS SANTOS', -14, 4],
    [4610, 'CABO SAN LUCAS', -14, 14],
  ]
  for (const [s, name, dx, dy] of marks) {
    const pt = bajaCoords(s),
      [x, y] = project(pt)
    const major = s > 0 || s === origin
    const color = s <= p.s ? '#70f5c8' : stops[p.stop].s === s ? '#ffbf39' : '#fff4cd'
    if (dx > 20) {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + dx - 4, y + dy - 6)
      c.strokeStyle = '#183843'
      c.lineWidth = 1.6
      c.stroke()
    }
    pin(pt, major ? 6.5 : 3.3, color)
    label(name, x + dx, y + dy, major ? 20 : 17, color, dx < 0 ? 'right' : 'left')
  }
  const catavina = bajaCoords(861)
  const santaMaria = [-114.54, 29.74]
  line([catavina, santaMaria], '#ffd560', 2.8, [4, 4])
  pin(catavina, 3.2, '#eef5df')
  pin(santaMaria, 4.5, '#ffd560')
  const [mx, my] = project(santaMaria)
  label('▲ Misión Santa María 4×4', mx + 10, my - 5, 16, '#ffd560')
  for (const [name, pt] of [
    ['Cataviña', catavina],
    ['La Paz', [-110.315, 24.14]],
    ['Mulegé', [-111.98, 26.89]],
    ['Guerrero Negro', [-114.05, 27.96]],
  ]) {
    const [x, y] = project(pt)
    if (name !== 'Cataviña') pin(pt, 3, '#eef5df')
    label(name, x + (name === 'Cataviña' ? -12 : 10), y + (name === 'Cataviña' ? 14 : -6), 16, '#fff7d9', name === 'Cataviña' ? 'right' : 'left')
  }
  label('P A C I F I C', 62, 469, 19, '#9ad4d6')
  c.save()
  c.translate(486, 310)
  c.rotate(0.98)
  label('SEA OF CORTEZ', 0, 0, 18, '#a2dedc', 'center')
  c.restore()
  const here = bajaCoords(p.s)
  pin(here, 13, '#ffffff')
  pin(here, 8, '#ff5929')
  label('↑ N', w - 20, 38, 20, '#fff6d9', 'right')
  label(
    realKm(p.s).toLocaleString('en-US') + ' / ' + kilometerEnd.toLocaleString('en-US') + ' KM',
    28,
    h - 58,
    28,
    '#ffce65',
  )
  label('I-5    /    MEX 1D    /    MEX 1    /    MEX 19', 28, h - 28, 18)
  c.restore()
}
