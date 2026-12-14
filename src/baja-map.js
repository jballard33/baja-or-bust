import { stops, clamp } from './route.js'

// Natural Earth 10m Baja California peninsula, mainland coast, offshore islands,
// and OSRM Highway 1 / 19 leg polylines (lon, lat).
const LAND = [[[-108.854,25.558],[-108.896,25.56],[-108.916,25.467],[-108.952,25.504],[-109.035,25.465],[-109.116,25.536],[-109.058,25.585],[-108.98,25.545],[-108.838,25.805],[-108.901,25.701],[-109.062,25.59],[-109.131,25.583],[-109.25,25.686],[-109.156,25.557],[-109.228,25.629],[-109.41,25.646],[-109.301,25.659],[-109.287,25.711],[-109.378,25.762],[-109.41,25.693],[-109.433,26.022],[-109.262,26.304],[-109.273,26.168],[-109.217,26.344],[-109.164,26.331],[-109.177,26.263],[-109.109,26.216],[-109.088,26.29],[-109.116,26.289],[-109.157,26.364],[-109.184,26.379],[-109.25,26.334],[-109.256,26.498],[-109.483,26.682],[-109.429,26.672],[-109.483,26.743],[-109.553,26.717],[-109.494,26.669],[-109.785,26.719],[-109.856,26.801],[-109.946,26.997],[-109.883,26.941],[-109.917,27.06],[-109.966,27.109],[-110.062,27.082],[-110.288,27.148],[-110.522,27.29],[-110.426,27.302],[-110.5,27.393],[-110.551,27.377],[-110.627,27.641],[-110.548,27.743],[-110.6,27.752],[-110.61,27.825],[-110.513,27.873],[-110.849,27.907],[-110.808,27.928],[-110.839,27.989],[-110.886,27.839],[-110.999,27.964],[-111.105,27.935],[-111.333,28.16],[-111.452,28.326],[-111.438,28.387],[-111.708,28.46],[-111.761,28.584],[-111.949,28.757],[-111.894,28.781],[-111.867,28.75],[-111.868,28.803],[-111.925,28.802],[-112.167,28.967],[-112.166,29.12],[-112.227,29.188],[-112.239,29.315],[-112.314,29.331],[-112.333,29.297],[-112.411,29.345],[-112.378,29.486],[-112.58,29.718],[-112.669,29.898],[-112.746,29.91],[-112.764,30.212],[-112.861,30.269],[-112.871,30.429],[-113.08,30.67],[-113.129,30.812],[-113.097,30.946],[-113.131,31.065],[-113.083,30.989],[-113.056,31.031],[-113.049,31.157],[-113.092,31.202],[-113.197,31.225],[-113.233,31.288],[-113.276,31.278],[-113.241,31.241],[-113.622,31.326],[-113.66,31.498],[-113.885,31.615],[-113.94,31.6],[-113.978,31.663],[-113.951,31.568],[-114.029,31.492],[-114.209,31.512],[-114.585,31.761],[-114.687,31.766],[-115.035,31.966],[-114.835,31.802],[-114.781,31.656],[-114.853,31.527],[-114.884,31.121],[-114.813,31.05],[-114.822,30.989],[-114.71,30.918],[-114.698,30.637],[-114.631,30.495],[-114.666,30.2],[-114.533,29.968],[-114.428,29.907],[-114.381,29.774],[-114.208,29.745],[-113.636,29.282],[-113.655,29.207],[-113.536,29.051],[-113.564,29.014],[-113.525,28.892],[-113.435,28.96],[-113.367,28.907],[-113.354,28.8],[-113.22,28.825],[-113.103,28.505],[-112.846,28.441],[-112.872,28.284],[-112.786,28.196],[-112.812,28.121],[-112.799,28.017],[-112.76,27.998],[-112.773,27.864],[-112.598,27.654],[-112.355,27.547],[-112.196,27.25],[-112.213,27.21],[-111.95,27.093],[-112.017,26.979],[-111.871,26.828],[-111.9,26.715],[-111.784,26.572],[-111.736,26.54],[-111.677,26.582],[-111.815,26.715],[-111.851,26.88],[-111.795,26.884],[-111.56,26.696],[-111.565,26.558],[-111.442,26.518],[-111.469,26.42],[-111.394,26.33],[-111.322,26.098],[-111.36,25.964],[-111.307,25.779],[-111.225,25.724],[-111.124,25.53],[-111.019,25.515],[-110.904,25.143],[-110.684,24.883],[-110.657,24.807],[-110.739,24.555],[-110.61,24.254],[-110.512,24.196],[-110.325,24.176],[-110.432,24.174],[-110.417,24.109],[-110.361,24.111],[-110.301,24.217],[-110.332,24.329],[-110.233,24.343],[-110.173,24.253],[-110.007,24.159],[-109.988,24.046],[-109.828,24.063],[-109.837,23.938],[-109.698,23.798],[-109.696,23.666],[-109.468,23.555],[-109.414,23.392],[-109.454,23.202],[-109.851,22.9],[-109.978,22.882],[-110.098,23.018],[-110.167,23.321],[-110.307,23.541],[-110.648,23.734],[-111.04,24.104],[-111.444,24.324],[-111.36,24.29],[-111.596,24.442],[-111.679,24.586],[-111.699,24.536],[-111.803,24.546],[-111.762,24.515],[-111.813,24.506],[-111.849,24.654],[-112.008,24.875],[-111.967,24.744],[-112.025,24.756],[-112.036,24.84],[-112.043,24.753],[-112.088,24.773],[-112.124,24.874],[-112.097,25.0],[-112.145,24.874],[-112.166,24.954],[-112.078,25.259],[-112.083,25.444],[-112.031,25.474],[-112.084,25.481],[-112.081,25.721],[-112.104,25.504],[-112.109,25.784],[-112.179,25.955],[-112.309,26.07],[-112.403,26.24],[-112.498,26.235],[-112.56,26.301],[-112.689,26.323],[-113.061,26.599],[-113.143,26.758],[-113.119,26.794],[-113.216,26.744],[-113.238,26.787],[-113.125,26.886],[-113.146,26.97],[-113.193,26.945],[-113.271,26.752],[-113.471,26.805],[-113.543,26.719],[-113.637,26.726],[-113.816,26.949],[-113.91,26.992],[-114.005,26.977],[-114.182,27.14],[-114.294,27.125],[-114.435,27.176],[-114.488,27.238],[-114.506,27.406],[-114.734,27.521],[-114.782,27.603],[-114.876,27.644],[-114.862,27.69],[-114.9,27.664],[-115.023,27.74],[-115.084,27.851],[-114.499,27.774],[-114.316,27.875],[-114.282,27.736],[-114.103,27.602],[-114.048,27.653],[-114.075,27.69],[-113.953,27.656],[-113.919,27.719],[-114.059,27.801],[-114.052,27.72],[-114.141,27.731],[-114.175,27.816],[-114.131,27.889],[-114.153,27.945],[-114.276,27.901],[-114.134,28.084],[-114.151,28.005],[-114.106,27.928],[-114.121,28.023],[-114.068,27.996],[-114.04,28.028],[-114.1,28.055],[-114.113,28.12],[-114.057,28.206],[-114.125,28.256],[-114.043,28.458],[-114.068,28.518],[-114.16,28.566],[-114.175,28.658],[-114.272,28.659],[-114.419,28.878],[-114.592,28.965],[-114.631,29.094],[-114.705,29.096],[-114.744,29.188],[-114.972,29.378],[-115.187,29.429],[-115.286,29.53],[-115.499,29.611],[-115.698,29.756],[-115.7,29.898],[-115.811,29.968],[-115.783,30.093],[-115.837,30.346],[-115.975,30.401],[-115.934,30.45],[-115.989,30.497],[-115.962,30.442],[-116.015,30.434],[-116.005,30.359],[-116.049,30.48],[-116.058,30.802],[-116.176,30.86],[-116.25,30.957],[-116.335,30.956],[-116.309,31.149],[-116.342,31.22],[-116.676,31.553],[-116.648,31.659],[-116.75,31.752],[-116.644,31.734],[-116.612,31.843],[-116.865,32.013],[-116.923,32.219],[-117.025,32.277],[-117.118,32.455],[-117.15,32.646],[-117.226,32.697],[-117.168,32.699],[-117.115,32.6],[-117.119,32.671],[-117.175,32.727],[-117.224,32.719],[-117.245,32.675],[-117.275,32.85],[-108.8,32.85],[-108.8,25.539],[-108.854,25.558]],[[-112.367,28.772],[-112.583,28.875],[-112.486,28.972],[-112.465,29.182],[-112.264,29.247],[-112.273,29.138],[-112.196,29.021],[-112.276,28.805],[-112.253,28.769],[-112.367,28.772]],[[-113.115,28.984],[-113.496,29.285],[-113.589,29.41],[-113.571,29.54],[-113.511,29.549],[-113.395,29.459],[-113.35,29.384],[-113.37,29.31],[-113.169,29.276],[-113.174,29.129],[-113.102,29.053],[-113.115,28.984]],[[-115.173,28.235],[-115.182,28.028],[-115.358,28.083],[-115.24,28.234],[-115.262,28.299],[-115.215,28.378],[-115.173,28.235]],[[-112.057,24.554],[-112.176,24.654],[-112.136,24.698],[-112.176,24.763],[-112.246,24.789],[-112.259,24.749],[-112.305,24.792],[-112.138,25.265],[-112.177,24.872],[-112.214,24.848],[-112.116,24.689],[-112.136,24.633],[-112.057,24.554]],[[-111.701,24.331],[-111.708,24.3],[-112.007,24.514],[-111.837,24.513],[-111.695,24.381],[-111.701,24.331]],[[-110.669,25.053],[-110.575,25.016],[-110.525,24.88],[-110.579,24.864],[-110.642,24.914],[-110.713,25.029],[-110.707,25.105],[-110.669,25.053]],[[-111.079,25.973],[-111.12,25.992],[-111.205,25.804],[-111.23,25.824],[-111.176,26.043],[-111.056,26.072],[-111.079,25.973]],[[-109.831,24.144],[-109.9,24.199],[-109.933,24.374],[-109.809,24.182],[-109.831,24.144]]]
const APPROACH = [[-117.037,32.524],[-117.049,32.322],[-117.023,32.271],[-116.916,32.223],[-116.876,32.039],[-116.765,31.969],[-116.746,31.904],[-116.617,31.868]]
const LEGS = [[[-116.617,31.868],[-116.518,31.642],[-116.31,31.513],[-116.323,31.394],[-116.182,31.267],[-116.124,31.14],[-116.209,31.076],[-116.201,31.026],[-115.993,30.738],[-115.911,30.463],[-115.82,30.355],[-115.791,30.163],[-115.725,30.058],[-115.81,29.953]],[[-115.81,29.953],[-115.671,30.098],[-115.535,30.027],[-115.383,30.074],[-115.164,29.957],[-114.881,29.892],[-114.677,29.716],[-114.365,29.366],[-114.168,29.251],[-114.144,29.166],[-114.161,28.933],[-114.106,28.831],[-114.108,28.731],[-114.02,28.636],[-114.054,28.553],[-113.988,28.423],[-114.013,27.968],[-113.417,27.692],[-113.42,27.642],[-113.493,27.636],[-113.534,27.577],[-114.043,27.43],[-114.447,27.556],[-114.571,27.552],[-114.68,27.682],[-114.852,27.729],[-114.895,27.692]],[[-114.895,27.692],[-114.852,27.729],[-114.68,27.682],[-114.571,27.552],[-114.447,27.556],[-114.043,27.43],[-113.535,27.577],[-113.492,27.637],[-113.383,27.644],[-113.261,27.422],[-113.036,27.291],[-112.799,27.317],[-112.615,27.417],[-112.306,27.391],[-112.245,27.321],[-112.223,27.202],[-112.031,26.919],[-111.902,26.838],[-111.914,26.695],[-111.638,26.435],[-111.744,26.351],[-111.849,26.36],[-111.99,26.231],[-112.135,26.153],[-112.207,26.145],[-112.415,26.253]],[[-112.415,26.253],[-112.477,26.259],[-112.358,26.227],[-112.19,25.999],[-112.116,25.994],[-111.47,24.591],[-110.999,24.347],[-110.92,24.157],[-110.776,24.142],[-110.715,24.089],[-110.644,24.096],[-110.58,24.052],[-110.473,24.122],[-110.31,24.095],[-110.253,23.883],[-110.231,23.606],[-110.191,23.553],[-110.223,23.447]],[[-110.223,23.447],[-110.163,23.351],[-110.094,23.048],[-109.912,22.886]]]

export const stopCoords = [
  [-115.81, 29.953], // Punta Baja
  [-114.895, 27.692], // Bahía Tortugas
  [-112.415, 26.253], // San Juanico
  [-110.223, 23.447], // Todos Santos
  [-109.912, 22.886], // Cabo San Lucas
]
export const startCoord = [-116.617, 31.868] // Ensenada
export const crawlCoord = [-112.18, 26.38] // Sierra Arroyo Seco 4x4 trail

function segLengths(pts) {
  const out = [0]
  for (let i = 1; i < pts.length; i++) {
    const dx = (pts[i][0] - pts[i - 1][0]) * Math.cos(((pts[i][1] + pts[i - 1][1]) * Math.PI) / 360)
    const dy = pts[i][1] - pts[i - 1][1]
    out.push(out[i - 1] + Math.hypot(dx, dy))
  }
  return out
}

const legDist = LEGS.map(segLengths)

function sampleLine(pts, dists, u) {
  const t = clamp(u) * dists[dists.length - 1]
  for (let i = 1; i < pts.length; i++) {
    if (t <= dists[i] || i === pts.length - 1) {
      const span = dists[i] - dists[i - 1] || 1
      const k = clamp((t - dists[i - 1]) / span)
      return [
        pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k,
        pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k,
      ]
    }
  }
  return pts[pts.length - 1]
}

// Map compressed game distance s (0..4610 m) onto the real Baja Highway 1 / 19 coordinates.
export function bajaCoords(s) {
  const bounds = [0, ...stops.map((st) => st.s)]
  const clamped = clamp(s, 0, bounds[bounds.length - 1])
  for (let i = 0; i < LEGS.length; i++) {
    if (clamped <= bounds[i + 1] || i === LEGS.length - 1) {
      const u = (clamped - bounds[i]) / (bounds[i + 1] - bounds[i] || 1)
      return sampleLine(LEGS[i], legDist[i], u)
    }
  }
  return stopCoords[stopCoords.length - 1]
}

export function formatCoords([lon, lat]) {
  return `${lat.toFixed(2)}°N, ${Math.abs(lon).toFixed(2)}°W`
}

export function realKm(s) {
  return Math.round((clamp(s, 0, stops.at(-1).s) / stops.at(-1).s) * 1560)
}

// Render a crisp illustrated Baja California peninsula map onto a canvas.
export function drawBajaMap(canvas, p) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width,
    h = canvas.height
  ctx.save()
  ctx.clearRect(0, 0, w, h)

  // Mercator-like equirectangular projection tuned to Baja's mid-latitude (27.6°N).
  const minLon = -117.75,
    maxLon = -108.95
  const minLat = 22.35,
    maxLat = 32.65
  const cosLat = Math.cos((27.6 * Math.PI) / 180)
  const spanX = (maxLon - minLon) * cosLat
  const spanY = maxLat - minLat
  const pad = 20
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY)
  const ox = (w - spanX * scale) * 0.5
  const oy = (h - spanY * scale) * 0.5
  const proj = ([lon, lat]) => [ox + (lon - minLon) * cosLat * scale, oy + (maxLat - lat) * scale]

  // Ocean backdrop with deep Pacific to turquoise Cortez gradient.
  const sea = ctx.createLinearGradient(0, 0, w, h)
  sea.addColorStop(0, '#0f394c')
  sea.addColorStop(0.55, '#134e61')
  sea.addColorStop(1, '#1a6875')
  ctx.fillStyle = sea
  ctx.fillRect(0, 0, w, h)

  // Subtle latitude / longitude graticule.
  ctx.strokeStyle = 'rgba(255, 245, 214, 0.08)'
  ctx.lineWidth = 1
  for (let lon = -117; lon <= -109; lon += 2) {
    const [x] = proj([lon, minLat])
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let lat = 23; lat <= 32; lat += 2) {
    const [, y] = proj([minLon, lat])
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }

  // Shallow coastal shelf glow around land polygons.
  const tracePoly = (pts) => {
    ctx.beginPath()
    pts.forEach((pt, i) => {
      const [x, y] = proj(pt)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.closePath()
  }

  for (const [lw, col] of [
    [16, 'rgba(72, 184, 186, 0.16)'],
    [8, 'rgba(130, 216, 206, 0.22)'],
  ]) {
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.lineJoin = 'round'
    for (const poly of LAND) {
      tracePoly(poly)
      ctx.stroke()
    }
  }

  // Land fill: warm desert tan & sierra relief gradient.
  const desert = ctx.createLinearGradient(0, 0, w * 0.85, h)
  desert.addColorStop(0, '#d8b482')
  desert.addColorStop(0.45, '#e2be8a')
  desert.addColorStop(0.8, '#d49d6a')
  desert.addColorStop(1, '#c88c5d')

  for (const poly of LAND) {
    tracePoly(poly)
    ctx.fillStyle = desert
    ctx.fill()
    ctx.strokeStyle = '#925e3b'
    ctx.lineWidth = 1.6
    ctx.stroke()
  }

  // Stylized mountain spine (Sierra de San Pedro Mártir, Sierra de la Giganta, Sierra de la Laguna).
  ctx.save()
  ctx.beginPath()
  for (const poly of LAND) {
    poly.forEach((pt, i) => {
      const [x, y] = proj(pt)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.closePath()
  }
  ctx.clip()
  const ridges = [
    [[-115.6, 31.3], [-115.2, 30.4], [-114.6, 29.4]],
    [[-113.3, 28.0], [-112.4, 27.1], [-111.7, 26.2], [-111.4, 25.4]],
    [[-110.0, 23.7], [-109.95, 23.3]],
  ]
  ctx.strokeStyle = 'rgba(135, 76, 42, 0.28)'
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const ridge of ridges) {
    ctx.beginPath()
    ridge.forEach((pt, i) => {
      const [x, y] = proj(pt)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
  }
  ctx.restore()

  // Northern Tijuana -> Ensenada approach (muted reference road).
  const strokePath = (pts, color, width, dash = []) => {
    ctx.save()
    ctx.setLineDash(dash)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    pts.forEach((pt, i) => {
      const [x, y] = proj(pt)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
    ctx.restore()
  }
  strokePath(APPROACH, 'rgba(255, 245, 214, 0.35)', 2.4, [4, 5])

  // Full Baja Highway 1 / 19 route: dark casing + cream unvisited + bright coral completed.
  const bounds = [0, ...stops.map((st) => st.s)]
  for (let i = 0; i < LEGS.length; i++) {
    strokePath(LEGS[i], 'rgba(17, 46, 52, 0.82)', 6.2)
    strokePath(LEGS[i], 'rgba(255, 244, 214, 0.78)', 3.2)
    const legStart = bounds[i],
      legEnd = bounds[i + 1]
    if (p.s > legStart) {
      const u = clamp((p.s - legStart) / (legEnd - legStart))
      const pts = LEGS[i]
      const dists = legDist[i]
      const target = u * dists[dists.length - 1]
      const donePts = [pts[0]]
      for (let j = 1; j < pts.length; j++) {
        if (dists[j] < target) donePts.push(pts[j])
        else {
          donePts.push(sampleLine(pts, dists, u))
          break
        }
      }
      strokePath(donePts, '#ff7338', 3.6)
    }
  }

  // Spur line to Sierra Arroyo Seco 4x4 rock-crawl canyon off San Juanico.
  strokePath([stopCoords[2], crawlCoord], '#ffd04d', 2.4, [3, 4])

  // Ocean & reference place labels.
  ctx.font = '700 13px Barlow, sans-serif'
  ctx.fillStyle = 'rgba(218, 244, 243, 0.56)'
  ctx.textAlign = 'center'
  const [px, py] = proj([-116.25, 25.4])
  ctx.fillText('PACIFIC OCEAN', px, py)
  ctx.save()
  const [gx, gy] = proj([-111.55, 27.6])
  ctx.translate(gx, gy)
  ctx.rotate(0.75)
  ctx.fillText('SEA OF CORTEZ', 0, 0)
  ctx.restore()

  // Small reference towns (Tijuana, Ensenada, La Paz).
  const refs = [
    ['Tijuana', [-117.037, 32.524], 8, 4, 'left'],
    ['Ensenada', startCoord, 9, 4, 'left'],
    ['La Paz', [-110.313, 24.142], 9, -4, 'left'],
  ]
  for (const [name, coord, dx, dy, align] of refs) {
    const [x, y] = proj(coord)
    ctx.fillStyle = '#fff5d8'
    ctx.beginPath()
    ctx.arc(x, y, 3, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = '700 12px Barlow, sans-serif'
    ctx.textAlign = align
    ctx.fillStyle = 'rgba(255, 246, 223, 0.78)'
    ctx.fillText(name, x + dx, y + dy)
  }

  // Rock-crawl marker.
  {
    const [cx, cy] = proj(crawlCoord)
    ctx.fillStyle = '#142c33'
    ctx.strokeStyle = '#ffbf39'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(cx, cy - 6.5)
    ctx.lineTo(cx + 6.5, cy + 5.5)
    ctx.lineTo(cx - 6.5, cy + 5.5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.font = '800 11px Barlow, sans-serif'
    ctx.textAlign = 'left'
    ctx.lineWidth = 3.2
    ctx.strokeStyle = 'rgba(11, 35, 43, 0.9)'
    ctx.strokeText('4×4 Arroyo Seco', cx + 11, cy - 2)
    ctx.fillStyle = '#ffd978'
    ctx.fillText('4×4 Arroyo Seco', cx + 11, cy - 2)
  }

  // Five main stops with clear labels placed to avoid overlapping the route.
  const labelOffsets = [
    [-11, 4, 'right'], // Punta Baja
    [-11, 5, 'right'], // Bahía Tortugas
    [-11, 5, 'right'], // San Juanico
    [-11, 4, 'right'], // Todos Santos
    [-11, 13, 'right'], // Cabo San Lucas
  ]
  stops.forEach((st, i) => {
    const [x, y] = proj(stopCoords[i])
    const done = p.finished || i < p.stop || (i === p.stop && p.atStop)
    const current = !p.finished && i === p.stop
    ctx.beginPath()
    ctx.arc(x, y, current ? 7.5 : 5.5, 0, Math.PI * 2)
    ctx.fillStyle = '#0e2830'
    ctx.fill()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = done ? '#79e8c3' : current ? '#ffbf39' : '#fff4d2'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, current ? 3.2 : 2.2, 0, Math.PI * 2)
    ctx.fillStyle = done ? '#79e8c3' : current ? '#ffbf39' : '#fff4d2'
    ctx.fill()

    const [dx, dy, align] = labelOffsets[i]
    ctx.font = current ? '800 14px "Barlow Condensed", sans-serif' : '700 13px "Barlow Condensed", sans-serif'
    ctx.textAlign = align
    ctx.lineWidth = 3.5
    ctx.strokeStyle = 'rgba(11, 35, 43, 0.85)'
    ctx.strokeText(st.name.toUpperCase(), x + dx, y + dy)
    ctx.fillStyle = current ? '#ffcf5c' : done ? '#9cf2d6' : '#fff7e0'
    ctx.fillText(st.name.toUpperCase(), x + dx, y + dy)
  })

  // Live Sprinter position marker along the real peninsula highway.
  const vanCoord = bajaCoords(p.s)
  const [vx, vy] = proj(vanCoord)
  ctx.beginPath()
  ctx.arc(vx, vy, 12, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 191, 57, 0.28)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(vx, vy, 6, 0, Math.PI * 2)
  ctx.fillStyle = '#ff6d32'
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()

  // Compass rose + Mex-1 badge in bottom-left.
  ctx.fillStyle = 'rgba(11, 35, 43, 0.78)'
  ctx.strokeStyle = 'rgba(255, 243, 207, 0.35)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.roundRect(14, h - 54, 152, 40, 8)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#ffbf39'
  ctx.font = '800 12px Barlow, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText(`MEX-1 · ${realKm(p.s)} / 1,560 KM`, 24, h - 36)
  ctx.fillStyle = '#e7f2ef'
  ctx.font = '600 11px Barlow, sans-serif'
  ctx.fillText(formatCoords(vanCoord), 24, h - 21)

  // North arrow top-right.
  ctx.save()
  ctx.translate(w - 28, 30)
  ctx.beginPath()
  ctx.arc(0, 0, 15, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(11, 35, 43, 0.75)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 243, 207, 0.35)'
  ctx.stroke()
  ctx.fillStyle = '#ffbf39'
  ctx.beginPath()
  ctx.moveTo(0, -10)
  ctx.lineTo(4, 2)
  ctx.lineTo(0, -1)
  ctx.lineTo(-4, 2)
  ctx.closePath()
  ctx.fill()
  ctx.font = '800 9px Barlow, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff6df'
  ctx.fillText('N', 0, 11)
  ctx.restore()

  ctx.restore()
}
