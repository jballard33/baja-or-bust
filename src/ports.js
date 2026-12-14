import * as T from 'three'
import { createProps } from './props.js'
import { random } from './route.js'
import { paint } from './textures.js'

const sea = -2.5
const cream = 0xfff3da, ink = 0x263c45, wood = 0x875739, teal = 0x088491, red = 0xd74930
const tau = Math.PI * 2
const v = (x, y, z) => new T.Vector3(x, y, z)
const yAxis = v(0, 1, 0)
const cube = new T.BoxGeometry()
const pole = new T.CylinderGeometry(0.5, 0.5, 1, 8)
const pebble = new T.IcosahedronGeometry(1, 0)
const tire = new T.TorusGeometry(0.39, 0.11, 5, 16)
let plants

// Bake each location into one solid mesh and a small hand-painted sign atlas.
function buildPort(id) {
  const root = new T.Group()
  const points = [], colors = [], signs = []
  const rng = random(704 + id)
  const pick = list => list[Math.floor(rng() * list.length)]
  const tone = (c, k) => new T.Color(c).multiplyScalar(k)
  let frame = new T.Matrix4()
  const vertex = new T.Vector3(), transform = new T.Matrix4(), axis = new T.Quaternion()
  function local(x, y, z, yaw, size, draw) {
    const restore = frame
    frame = new T.Matrix4().makeRotationY(yaw).scale(v(size, size, size)).setPosition(x, y, z).premultiply(frame)
    draw()
    frame = restore
  }
  function stamp(geometry, color, pos, scale, rotation) {
    transform.compose(pos, rotation, scale).premultiply(frame)
    const idx = geometry.index, { position, color: baked } = geometry.attributes
    const tint = new T.Color(color)
    for (let i = 0, n = idx ? idx.count : position.count; i < n; i++) {
      const k = idx ? idx.getX(i) : i
      vertex.fromBufferAttribute(position, k).applyMatrix4(transform)
      points.push(vertex.x, vertex.y, vertex.z)
      if (baked) tint.fromBufferAttribute(baked, k)
      colors.push(tint.r, tint.g, tint.b)
    }
  }
  function shape(geo, c, x, y, z, w, h, d, pitch = 0, yaw = 0, roll = 0) {
    stamp(geo, c, v(x, y, z), v(w, h, d), axis.setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')))
  }
  const box = (...args) => shape(cube, ...args)
  function plant(type, x, z, size, yaw = rng() * tau, y = 0) {
    plants ??= createProps()
    shape(plants[type].children[0].geometry, cream, x, y, z, size, size, size, 0, yaw)
  }
  function beam(c, a, b, width, geo = pole) {
    const diff = b.clone().sub(a), length = diff.length()
    stamp(geo, c, a.clone().lerp(b, 0.5), v(width, length, width), axis.setFromUnitVectors(yAxis, diff.normalize()))
  }
  function tri(c, a, b, d) {
    const tint = new T.Color(c)
    for (const p of [a, b, d]) {
      vertex.copy(p).applyMatrix4(frame)
      points.push(vertex.x, vertex.y, vertex.z)
      colors.push(tint.r, tint.g, tint.b)
    }
  }
  function quad(c, a, b, d, e) {
    tri(c, a, b, d)
    tri(c, a, d, e)
  }
  function sign(text, bg, fg, x, y, z, w, h) {
    signs.push({ text, bg, fg, matrix: new T.Matrix4().makeScale(w, h, 1).setPosition(x, y, z).premultiply(frame) })
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
    const xyz = [], uv = []
    const map = paint(768, signs.length * 128, ctx => {
      signs.forEach(({ text, bg, fg, matrix }, i) => {
        const t = i * 128
        ctx.fillStyle = bg
        ctx.fillRect(0, t, 768, 128)
        ctx.strokeStyle = ctx.fillStyle = fg
        ctx.lineWidth = 4
        ctx.strokeRect(9, t + 8, 750, 112)
        ctx.font = '900 86px Arial'
        ctx.textAlign = 'center'
        ctx.fillText(text, 384, t + 95, 713)
        for (const [x, y] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]) {
          xyz.push(...v(x - 0.5, y - 0.5, 0).applyMatrix4(matrix))
          uv.push(x, 1 - (i + 1 - y) / signs.length)
        }
      })
    })
    const boards = new T.BufferGeometry()
    boards.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    boards.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    boards.computeVertexNormals()
    root.add(new T.Mesh(boards, new T.MeshLambertMaterial({ map, side: T.DoubleSide })))
    return root
  }
  return { rng, pick, tone, local, shape, box, plant, beam, tri, quad, sign, finish }
}

function boat(p, x, z, yaw, color, kind, size = 1, y = sea) {
  const { local, box, beam, quad, tri, shape } = p
  local(x, y, z, yaw, size, () => {
    // Shallow-V panga, with a high flared bow and a working outboard.
    const stations = [[-3.1,0.82,0.59],[-1.7,1.01,0.53],[0.8,1,0.57],[2.3,0.66,0.78],[3.42,0.025,1.05]]
    for (const side of [-1, 1]) {
      let prev
      for (const [u, radius, h] of stations) {
        const r = radius * side
        const row = [v(u * 0.86,-0.45,0),v(u * 0.92,0.05,r * 0.82),v(u * 0.98,h - 0.19,r * 0.96),v(u,h,r),v(u,h,r * 0.83),v(u * 0.96,0.24,r * 0.7),v(u * 0.96,0.24,0)]
        if (prev) [color, cream, color, cream, 0xb7d1c5, 0x719d9f].forEach((c, i) => quad(c, prev[i], prev[i+1], row[i+1], row[i]))
        prev = row
      }
    }
    box(cream,-3.01,0.27,0,0.17,0.62,1.6)
    for (const u of [-1.85,-0.4,1.16]) box(cream,u,0.49,0,0.38,0.09,1.78)
    if (kind === 'sail') {
      box(cream,-0.18,0.56,0,5.03,0.16,1.58)
      box(cream,0.01,0.82,0,2.35,0.46,1.3)
      box(ink,0.1,0.88,0,1.88,0.18,1.34)
      beam(cream,v(0,0.9,0),v(0,8.8,0),0.085)
      beam(ink,v(-2.9,1.4,0),v(0,1.4,0),0.063)
      for (const s of [-1,1]) {
        const a = v(0.08*s,s===1?7.98:8.55,0)
        const b = v(0.15*s,s===1?1.24:1.48,0), c = v(2.81*s,s===1?1.02:1.51,0)
        const d = b.clone().lerp(a,0.13), e = c.clone().lerp(a,0.13)
        const belly = v(0.84*s,3.72,0.42)
        tri(cream,a,d,belly)
        tri(0xf7e2c2,a,e,belly)
        tri(0xfff9ea,d,e,belly)
        quad(s===1?cream:color,b,c,e,d)
        beam(ink,v(0,8.57,0),v(s*3,0.65,0),0.021)
      }
    } else {
      box(ink,-3.23,0.52,0,0.52,0.72,0.41,0,0,-0.17)
      box(0x374857,-3.21,0.86,0,0.62,0.44,0.48)
      box(red,-3.21,0.81,0,0.63,0.07,0.5)
      if (kind === 'tour') {
        for (const u of [-2.46,1.23]) for (const s of [-1,1]) beam(cream,v(u,0.47,s*0.79),v(u+0.17,2.23,s*0.86),0.049)
        box(color,-0.42,2.2,0,4.42,0.13,1.93)
        box(cream,-0.42,2.29,0,4.45,0.065,1.94)
        shape(tire,0xff652f,-1.97,1.62,0.9,0.67,0.67,0.66)
      } else {
        box(color,0.31,0.5,0.18,0.66,0.5,0.58)
        box(cream,0.31,0.78,0.18,0.69,0.09,0.6)
        for (let k=0;k<3;k++) shape(pebble,0xff762e,-1.23,0.5,0.52-k*0.4,0.23,0.21,0.23)
      }
    }
  })
}

function pennants(p, start, end, n) {
  const { beam, tri, pick } = p
  const line = t => start.clone().lerp(end,t).addScaledVector(yAxis,-Math.sin(t*Math.PI)*0.92)
  for (let i = 0; i < n; i++) {
    const a = line(i/n), b = line((i+1)/n)
    beam(ink, a, b, 0.025)
    const tip = a.clone().lerp(b,0.48).add(v(0.13,-0.57,0.12))
    tri(pick([red,0xf9b425,teal,0xd92b6d,cream]),a,b.clone().lerp(a,0.16),tip)
  }
}

function flag(p, x, y, z, height) {
  p.beam(0xb6c7c6,v(x,y,z),v(x,y+height,z),0.095)
  const tip = i => v(x-0.34*i,y+height-0.25+0.09*Math.sin(i*1.4),z+0.25*Math.sin(i*1.27)+0.13*i)
  for (let i=0;i<9;i++) {
    const a=tip(i), b=tip(i+1)
    p.quad([0x017048,cream,0xe33a36][Math.floor(i/3)],a,b,b.clone().addScaledVector(yAxis,-1.66),a.clone().addScaledVector(yAxis,-1.66))
  }
  const center=tip(4.5)
  p.shape(pebble,0x846337,center.x,center.y-0.83,center.z,0.25,0.3,0.14)
}

// Bahía Tortugas (Stop 1): working Baja fishing village, harbor pier, fuel canopy, pangas & lighthouse.
export function createTortugas(elev = 16) {
  const p = buildPort(1)
  const { box, beam, shape, local, plant, sign, finish } = p
  const waterY = -elev + 0.35

  // Raised gravel & concrete harbor apron along the bluff overlooking the bay.
  box(0xbf9f7a, -4, 0.08, -6, 20, 0.24, 24)
  box(0xa89b89, -11.5, -0.35, -6, 6.5, 1.1, 22)

  // Stucco fishing coop & mariscos taco stand facing incoming traffic and parked van.
  local(-5.5, 0.2, -11.5, 0.12, 1, () => {
    box(cream, 0, 2.0, 0, 10.6, 4.0, 6.4)
    box(teal, 0, 0.65, 0, 10.72, 1.3, 6.52)
    box(0x8e4b32, 0, 4.18, 0, 11.2, 0.36, 7.0)
    // Corrugated shade porch.
    for (const x of [-4.6, -1.5, 1.5, 4.6]) beam(wood, v(x, 0, 4.8), v(x, 3.1, 4.8), 0.18)
    box(0xb56442, 0, 3.35, 3.9, 10.6, 0.14, 2.7, 0.16)
    // Doors, serving window & wooden counter.
    box(ink, -2.5, 1.35, 3.24, 1.5, 2.7, 0.12)
    box(0x204d54, 2.0, 1.95, 3.24, 3.6, 1.5, 0.12)
    box(wood, 2.0, 1.12, 3.65, 4.1, 0.16, 0.9)
    for (let k = 0; k < 4; k++) {
      beam(ink, v(0.5 + k * 0.95, 0, 4.2), v(0.5 + k * 0.95, 0.78, 4.2), 0.1)
      box(red, 0.5 + k * 0.95, 0.82, 4.2, 0.42, 0.1, 0.42)
    }
    // Stacked lobster traps & fish coolers outside.
    for (let k = 0; k < 3; k++) box(0x9a6d43, -6.2, 0.45 + k * 0.82, 1.4, 1.25, 0.75, 0.95)
    box(0x1f7ca3, -6.1, 0.45, 3.2, 1.35, 0.82, 0.85)
    box(cream, -6.1, 0.9, 3.2, 1.4, 0.12, 0.9)
    sign('MARISCOS · BAHÍA TORTUGAS', '#0b5c66', '#fff5d1', 0, 4.85, 3.35, 8.6, 1.15)
    sign('TACOS DE PESCADO', '#d74930', '#fff6dc', 2.0, 3.65, 5.2, 4.4, 0.68)
  })

  // Coastal Pemex-style fuel pump canopy on the south edge of the apron.
  local(1.5, 0.2, -1.2, -0.18, 1, () => {
    box(0xc9bca6, 0, 0.12, 0, 6.2, 0.24, 4.6)
    for (const sx of [-2.4, 2.4]) for (const sz of [-1.6, 1.6]) beam(0xdad4c4, v(sx, 0.2, sz), v(sx, 4.2, sz), 0.24)
    box(0x157a49, 0, 4.45, 0, 6.8, 0.62, 5.0)
    box(red, 0, 4.18, 0, 6.9, 0.16, 5.08)
    for (const px of [-0.95, 0.95]) {
      box(cream, px, 1.12, 0, 0.78, 1.9, 0.58)
      box(0x157a49, px, 1.52, 0.31, 0.58, 0.45, 0.06)
      box(ink, px, 1.72, 0.32, 0.44, 0.22, 0.05)
    }
    sign('GASOLINA · DIESEL', '#157a49', '#fff8df', 0, 4.5, 2.58, 5.6, 0.76)
  })

  // Harbor headland red-and-white lighthouse overlooking the bay.
  local(-14.5, -0.2, -19.5, 0, 1, () => {
    box(0xa68e74, 0, 0.6, 0, 4.6, 1.4, 4.6)
    const rings = [cream, red, cream, red, cream]
    rings.forEach((col, i) => {
      const w = 2.5 - i * 0.22
      shape(pole, col, 0, 1.85 + i * 1.95, 0, w, 1.98, w)
    })
    shape(pole, ink, 0, 11.4, 0, 2.1, 0.28, 2.1)
    shape(pole, 0xffe9a0, 0, 12.25, 0, 1.45, 1.4, 1.45)
    shape(pole, red, 0, 13.35, 0, 1.7, 0.85, 1.7)
  })

  // Wooden harbor pier & pilings stretching down toward the water with moored pangas.
  for (let i = 0; i < 6; i++) {
    const px = -14 - i * 5.2
    const deckY = Math.max(waterY + 2.4, -0.6 - i * 2.5)
    box(wood, px, deckY, -6.5, 5.4, 0.28, 3.6)
    for (const sz of [-1.45, 1.45]) {
      beam(0x5d3d28, v(px - 2.2, waterY - 2, -6.5 + sz), v(px - 2.2, deckY + 0.9, -6.5 + sz), 0.26)
      beam(0x5d3d28, v(px + 2.2, waterY - 2, -6.5 + sz), v(px + 2.2, deckY + 0.9, -6.5 + sz), 0.26)
    }
  }

  // Working pangas in the bay & one pulled up on the harbor shore.
  boat(p, -44, -14, 0.42, teal, 'fish', 1.25, waterY)
  boat(p, -51, -2, -0.35, red, 'fish', 1.2, waterY)
  boat(p, -47, 11, 0.95, 0x2679ba, 'fish', 1.15, waterY)
  boat(p, -11.8, 3.2, -0.5, 0x0f8a96, 'fish', 0.92, 0.42)

  // Festive pennants, Mexican flag & coastal palms.
  pennants(p, v(-10.5, 4.1, -6.5), v(-0.5, 4.3, -1.2), 12)
  flag(p, -12.5, 0.1, -1.5, 11.5)
  plant('palm', -11.5, -14.5, 1.22)
  plant('palm', 4.5, -12.8, 1.05)
  plant('yucca', -12.8, 7.5, 0.9)

  return finish()
}

// Cabo San Lucas (Stop 4): iconic El Arco sea arch, Land's End granite stacks, marina, sailboats & finish banner.
export function createCabo(elev = 16) {
  const p = buildPort(4)
  const { box, beam, shape, local, plant, sign, finish } = p
  const waterY = -elev + 0.35

  // El Arco de Cabo San Lucas & Land's End granite sea stacks rising out of the water off the beach.
  local(-64, waterY, -18, 0.28, 1, () => {
    const granite = 0xd9a977, warmStone = 0xc58e5e, darkStone = 0x8e5d3e
    // Tall western spire (Land's End Finisterra crag).
    shape(pebble, warmStone, -14, 9.5, -6, 9.5, 16, 8.5, 0.08, 0.4)
    shape(pebble, granite, -11, 21, -5, 5.2, 10.5, 5.4, -0.1, 0.8)
    shape(pebble, darkStone, -18, 3.5, -1, 7.5, 6.2, 6.8, 0.1, 1.1)
    // Left and right arch piers framing the open ocean tunnel.
    shape(pebble, granite, -6.2, 7.5, 1.5, 4.6, 12.5, 5.6, 0.05, 0.2)
    shape(pebble, warmStone, 9.4, 6.2, 2.2, 4.8, 10.8, 5.4, -0.06, 0.5)
    // Dramatic natural stone arch bridge spanning the gap over the turquoise sea.
    box(granite, 1.6, 13.8, 1.8, 15.8, 3.8, 4.4, 0, 0.05, -0.06)
    shape(pebble, granite, -2.5, 14.5, 1.7, 5.6, 3.2, 3.8, 0.05, 0.2)
    shape(pebble, warmStone, 5.6, 13.6, 2.0, 5.2, 3.0, 3.8, -0.04, 0.4)
    shape(pebble, granite, 1.8, 16.0, 1.8, 6.2, 2.6, 3.4, 0.03, 0.1)
    // Outer sea stack (Neptune's Finger / Pelican Rock).
    shape(pebble, darkStone, 19.5, 4.5, 6.5, 4.2, 8.4, 4.2, 0.08, 0.9)
    shape(pebble, granite, 21.5, 10.5, 7.2, 2.2, 6.5, 2.4, -0.05, 0.4)
  })

  // Sailboats and glass-bottom tour pangas anchored in Cabo Bay.
  boat(p, -44, -2, 0.65, 0x0b7b8a, 'sail', 1.55, waterY)
  boat(p, -52, 16, -0.45, red, 'sail', 1.4, waterY)
  boat(p, -39, -22, 0.2, 0xf28d22, 'tour', 1.22, waterY)
  boat(p, -48, -32, -0.85, teal, 'tour', 1.15, waterY)

  // Malecon waterfront plaza, whitewashed Cabo resort terraces & arched coastal loggia.
  box(0xead6b0, -5.5, 0.12, -10, 22, 0.3, 28)
  box(0xd6a674, -5.5, 0.28, -10, 18.5, 0.1, 24)
  local(-7.5, 0.3, -15.5, 0.08, 1, () => {
    // Two-tier whitewashed Cabo pavilion with terracotta roof & ocean-view arches.
    box(cream, 0, 2.6, -2.2, 14.5, 5.2, 6.8)
    box(0xc95534, 0, 5.45, -2.2, 15.2, 0.55, 7.4)
    box(cream, -2.2, 7.1, -3.0, 8.6, 3.2, 5.2)
    box(0xc95534, -2.2, 8.95, -3.0, 9.2, 0.48, 5.8)
    // Front colonnade pillars & sunset terrace awning.
    for (let i = -3; i <= 3; i++) beam(cream, v(i * 2.1, 0, 2.5), v(i * 2.1, 3.4, 2.5), 0.32)
    box(cream, 0, 3.6, 2.5, 13.8, 0.45, 0.7)
    box(teal, 0, 3.9, 1.3, 13.6, 0.14, 2.6)
    // Resort windows & terrace railings.
    for (let i = -2; i <= 2; i++) box(0x1f5c66, i * 2.5, 2.1, 1.25, 1.45, 2.4, 0.12)
    for (let i = -1; i <= 1; i++) box(0x1f5c66, -2.2 + i * 2.4, 7.1, -0.35, 1.4, 1.75, 0.12)
    sign('CABO SAN LUCAS · LAND’S END', '#11434c', '#ffdd78', 0, 4.55, 2.9, 10.2, 1.15)
  })

  // Grand finish-line archway & monumental Mexican flag on the point.
  local(-2.0, 0.25, -2.0, 0.08, 1, () => {
    for (const s of [-5.2, 5.2]) {
      box(cream, s, 2.9, 0, 0.75, 5.8, 0.75)
      box(0xd96030, s, 5.95, 0, 0.95, 0.4, 0.95)
    }
    box(0x133842, 0, 5.5, 0, 11.4, 1.25, 0.65)
    sign('META · CABO SAN LUCAS', '#133842', '#ffbf39', 0, 5.5, 0.38, 10.6, 1.0)
  })
  flag(p, -14.5, 0.2, -3.5, 14.5)
  pennants(p, v(-14.2, 5.2, -13), v(-14.2, 5.2, 2.5), 14)

  // Tropical palms framing the malecon.
  for (const [px, pz, sc] of [[-14.5, -15, 1.35], [-14.5, -7, 1.18], [-14.2, 4, 1.28], [2.5, -14, 1.2]]) {
    plant('palm', px, pz, sc)
  }

  return finish()
}

// Distinct, realistic Baja surf camps for Punta Baja (id 0) and San Juanico / Scorpion Bay (id 2).
export function createSurfCamp(id) {
  const p = buildPort(id === 0 ? 10 : 20)
  const { box, beam, shape, local, plant, sign, finish } = p

  if (id === 0) {
    // Punta Baja: weathered driftwood surf shack, ocean lookout deck, quiver rack, fire ring & wind sock.
    local(-4.5, 0.15, -8.5, 0.18, 1, () => {
      // Driftwood surf shack with corrugated roof.
      box(0x9b7451, 0, 1.65, 0, 6.8, 3.3, 4.6)
      box(0x7c5a3e, 0, 3.45, 0.3, 7.6, 0.18, 5.8, 0.14)
      box(0x28474c, -1.6, 1.25, 2.34, 1.25, 2.5, 0.1)
      box(0x1f5c63, 1.4, 1.85, 2.34, 2.4, 1.25, 0.1)
      // Elevated wooden wave-check lookout deck overlooking the point break.
      for (const x of [-4.6, -1.4]) for (const z of [-2.2, 2.2]) beam(wood, v(x - 3.6, 0, z), v(x - 3.6, 2.3, z), 0.18)
      box(0xb5865a, -6.6, 2.35, 0, 4.2, 0.18, 4.8)
      box(wood, -8.6, 3.25, 0, 0.12, 0.12, 4.8)
      box(wood, -6.6, 3.25, -2.35, 4.2, 0.12, 0.12)
      box(wood, -6.6, 3.25, 2.35, 4.2, 0.12, 0.12)
      // Quiver rack with 5 colorful Baja surfboards.
      box(wood, 4.9, 0.85, 1.1, 2.6, 0.14, 0.7)
      const boardColors = [0xff6b2e, 0x0db8a6, 0xffc636, cream, 0x2679ba]
      boardColors.forEach((col, i) => {
        shape(pebble, col, 3.9 + i * 0.48, 1.35, 1.15, 0.24, 1.25, 0.07, -0.22, 0.1, -0.08)
      })
      // Wind sock mast on the point.
      beam(0xb8c0be, v(-8.4, 0, 3.2), v(-8.4, 6.2, 3.2), 0.1)
      box(0xff6b2b, -9.2, 5.9, 3.2, 1.5, 0.36, 0.36, 0, 0.15, -0.1)
      box(cream, -9.1, 5.9, 3.2, 0.45, 0.38, 0.38, 0, 0.15, -0.1)
      // Stone campfire ring & driftwood log benches.
      for (let k = 0; k < 10; k++) {
        const a = (k * tau) / 10
        shape(pebble, 0x7b6a5d, 1.5 + Math.cos(a) * 1.15, 0.18, 5.8 + Math.sin(a) * 1.15, 0.32, 0.22, 0.32)
      }
      box(0x8c5b36, -0.8, 0.26, 5.8, 0.45, 0.42, 2.4, 0, 0.2)
      sign('PUNTA BAJA · POINT BREAK', '#173c44', '#ffcf58', 0, 4.1, 2.65, 6.4, 0.88)
    })
    plant('palm', -12.5, -5.5, 1.18)
    plant('palm', 2.8, -11.5, 0.96)
    plant('yucca', -11.2, 1.8, 0.9)
    return finish()
  }

  // San Juanico / Scorpion Bay (Stop 2): palm oasis, adobe surf cantina, thatched palapas & 4x4 trailhead sign.
  local(-5.2, 0.15, -10.5, 0.14, 1, () => {
    // Warm ochre adobe surf cantina.
    box(0xe2a866, 0, 1.9, 0, 8.8, 3.8, 5.6)
    box(0xa4492b, 0, 3.92, 0, 9.2, 0.34, 6.0)
    box(0x224c52, -2.1, 1.25, 2.84, 1.4, 2.5, 0.12)
    box(0x1b5c66, 1.7, 1.85, 2.84, 3.1, 1.4, 0.12)
    for (let k = 0; k < 10; k++) {
      box(-3.6 + k * 0.8, 3.15, 3.65, 0.78, 0.1, 2.1, k % 2 ? 0x0f8a96 : cream, 0.26)
    }
    // Thatched shade palapa beside the cantina.
    local(-7.8, 0, 2.2, 0.2, 1, () => {
      for (const sx of [-1.8, 1.8]) for (const sz of [-1.8, 1.8]) beam(wood, v(sx, 0, sz), v(sx, 2.8, sz), 0.18)
      for (let i = 0; i < 3; i++) shape(pole, i % 2 ? 0xe5b459 : 0xc78f42, 0, 3.05 + i * 0.45, 0, 5.4 - i * 1.4, 0.55, 5.4 - i * 1.4)
      box(wood, 0, 0.85, 0, 2.6, 0.14, 1.2)
    })
    // Longboard rack (Scorpion Bay is famous for longboarding!).
    for (let i = 0; i < 4; i++) {
      shape(pebble, [0xf6b832, 0x0db8a6, 0xd74930, cream][i], 5.3 + i * 0.52, 1.55, 1.4, 0.26, 1.55, 0.08, -0.2, -0.15)
    }
    // Trailhead wooden signpost pointing toward Sierra Arroyo Seco 4x4 Canyon.
    beam(wood, v(6.8, 0, 4.4), v(6.8, 2.9, 4.4), 0.16)
    sign('4×4 ARROYO SECO TRAIL →', '#4e311d', '#ffcf58', 6.8, 2.5, 4.55, 4.2, 0.7)
    sign('SCORPION BAY · SAN JUANICO', '#0d6870', '#fff4cf', 0, 4.65, 2.95, 7.6, 0.95)
    pennants(p, v(-6.2, 3.7, 2.6), v(4.2, 3.8, 3.8), 10)
  })
  // Scorpion Bay palm oasis grove.
  for (const [px, pz, sc] of [[-13.5, -13, 1.3], [-12.2, -4, 1.15], [3.5, -13.5, 1.24], [5.2, -5.5, 1.05]]) {
    plant('palm', px, pz, sc)
  }
  return finish()
}

