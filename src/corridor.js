import * as T from 'three'
import { road, angle, elevation, ground, urban, beach, shore } from './route.js'
import { paint } from './textures.js'

const signs = [
  [-1101, 'San Ysidro', 'SOUTH  •  TIJUANA', '5'],
  [-920, 'MÉXICO', 'SAN YSIDRO  /  EL CHAPARRAL', '5'],
  [-859, 'Bienvenidos a México', 'TIJUANA  •  BAJA CALIFORNIA', 'MX'],
  [-703, 'Playas', 'ROSARITO  /  CUOTA', '1D'],
  [-526, 'Rosarito', 'ENSENADA  /  CUOTA', '1D'],
  [-233, 'La Misión', 'ENSENADA  /  CUOTA', '1D'],
  [-80, 'Ensenada', 'ZONA CENTRO', '1'],
]

function signBoard(name, direction, route) {
  const usa = route === '5',
    border = route === 'MX'
  const tex = paint(1024, 320, (c, w, h) => {
    c.fillStyle = border ? '#f5f1df' : '#075642'
    c.fillRect(0, 0, w, h)
    c.fillStyle = c.strokeStyle = border ? '#094a3a' : '#fffef1'
    c.lineWidth = 8
    c.beginPath()
    c.roundRect(10, 10, w - 20, h - 20, 18)
    c.stroke()
    c.textAlign = 'center'
    c.font = 'bold 100px Arial'
    c.fillText(name, 564, 157, 677)
    c.font = 'bold 43px Arial'
    c.fillText(direction, 564, 240, 690)
    if (border) {
      c.fillStyle = '#14654c'
      c.fillRect(44, 87, 50, 134)
      c.fillStyle = '#b12828'
      c.fillRect(144, 87, 50, 134)
      c.fillStyle = '#926736'
      c.fillRect(107, 139, 24, 29)
      return
    }
    c.font = 'bold 115px Arial'
    c.fillText('↑', 935, 194)
    c.beginPath()
    c.moveTo(48, 75)
    c.lineTo(128, 60)
    c.lineTo(208, 75)
    c.bezierCurveTo(227, 170, 190, 228, 128, 251)
    c.bezierCurveTo(66, 228, 30, 170, 48, 75)
    c.fillStyle = usa ? '#163b78' : '#fffef1'
    c.fill()
    c.lineWidth = 6
    c.stroke()
    if (usa) {
      c.fillStyle = '#af222e'
      c.fillRect(47, 76, 163, 45)
    }
    c.fillStyle = usa ? '#fffef1' : '#143430'
    c.font = 'bold 24px Arial'
    c.fillText(usa ? 'INTERSTATE' : 'MÉXICO', 128, 108, 137)
    c.font = 'bold 92px Arial'
    c.fillText(route, 128, 207, 124)
  })
  return new T.Mesh(new T.PlaneGeometry(8.7, 2.72), new T.MeshBasicMaterial({ map: tex, fog: true }))
}

// Reuse a single set of primitives per chunk for the façades, railings,
// bridge spans and masts. No texture requests while driving.
const unit = new T.BoxGeometry()
const surface = new T.MeshLambertMaterial()
export function buildCorridor(group, start, end, rng, put) {
  if (start > 40) return
  const boxes = []
  const q = new T.Object3D()
  function box(x, y, z, w, h, d, col, yaw = 0, tilt = 0) {
    q.position.set(x, y, z)
    q.scale.set(w, h, d)
    q.rotation.set(0, yaw, tilt, 'YXZ')
    q.updateMatrix()
    boxes.push([q.matrix.clone(), col])
  }
  function beam(a, b, r, col) {
    const v = b.clone().sub(a)
    q.position.lerpVectors(a, b, 0.5)
    q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize())
    q.scale.set(r, v.length(), r)
    q.updateMatrix()
    boxes.push([q.matrix.clone(), col])
  }
  const at = (s, d, h) => new T.Vector3(road(s) + d, ground(s, d) + h, -s)
  const concrete = 0xd8cdb8,
    steel = 0x586971
  function block(s, dist, width, height, depth, facade, glass, tower) {
    const x = road(s) + dist,
      y = ground(s, dist),
      z = -s
    const color = tower ? glass : facade
    box(x, y + height / 2 - 2, z, width, height + 4, depth, color)
    box(x, y + height, z, width + 0.55, 0.45, depth + 0.55, facade)
    box(x + width * 0.17, y + height + 0.62, z - 1, width * 0.38, 1.3, depth * 0.42, concrete)
    if (tower) {
      // Recessed lobby, street-level glass, shade canopy and mullions.
      const face = x + width * 0.5
      box(face, y + 1.71, z, 0.26, 3.72, depth, 0x244352)
      box(face + 0.95, y + 3.7, z, 2.28, 0.28, depth + 0.06, 0x90a8a8)
      for (let j = -depth * 0.45; j < depth * 0.5; j += 3.1) {
        box(face + 0.22, y + 1.8, z + j, 0.38, 4.3, 0.24, concrete)
        if (Math.abs(dist) < 30) box(face, y + height * 0.5, z + j, 0.14, height, 0.11, 0x9cbcc3)
      }
      for (let f = 1; f < height / 3.1; f++) {
        if (Math.abs(dist) < 30) {
          for (let j = -depth * 0.45; j < depth * 0.43; j += 3.1) {
            const shade = [0x608493, 0x507484, 0x3b5d71, 0x39596c, 0x7496a1][Math.floor(rng() * 5)]
            box(face + 0.01, y + f * 3.1 + 1.53, z + j + 1.55, 0.07, 2.81, 3, shade)
          }
        }
        box(x, y + f * 3.1, z, width + 0.42, 0.45, depth + 0.42, facade)
        if (f % 4 === 0) box(x, y + f * 3.1 - 0.4, z, width + 0.65, 0.6, depth + 0.65, facade)
      }
      for (const side of [-1, 1]) {
        box(x + side * width * 0.455, y + height * 0.5, z, 0.72, height, depth + 0.65, facade)
        box(x, y + height * 0.5, z + side * depth * 0.385, width + 0.63, height, 0.48, facade)
      }
      for (let a = -0.36; a < 0.42; a += 0.122)
        box(x + width * a, y + height * 0.5, z + depth * 0.5, 0.14, height, 0.15, steel)
    } else {
      for (let f = 1.9; f < height; f += 3.2) {
        for (const k of [-1, 1]) {
          box(x + k * width * 0.24, y + f, z + depth * 0.5, width * 0.24, 1.3, 0.15, glass)
          box(
            x - Math.sign(dist) * width * 0.5,
            y + f,
            z + k * depth * 0.25,
            0.12,
            1.32,
            depth * 0.25,
            glass,
          )
        }
        box(x, y + f + 1, z + depth * 0.5, width + 0.35, 0.21, 0.77, concrete)
      }
      if (Math.abs(dist) < 22) {
        box(x - Math.sign(dist) * width * 0.51, y + 1.2, z, 0.16, 2.5, 1.4, 0x59483c)
        box(
          x - Math.sign(dist) * (width * 0.5 + 0.63),
          y + 2.87,
          z,
          1.5,
          0.32,
          depth * 0.91,
          rng() > 0.5 ? 0xb85738 : 0x268475,
        )
      }
    }
  }
  function boat(s, d) {
    const x = road(s) + d,
      z = -s,
      h = 8 + rng() * 10
    const hull = rng() < 0.5 ? 0x24647a : 0xd8e2e5
    box(x, 0.47, z, 2.9, 1, 9, hull)
    box(x, 1, z, 3, 0.4, 9.4, 0xfff7df)
    box(x, 1.67, z, 2.43, 0.94, 4.6, 0xece7d9)
    box(x, 1.78, z, 2.47, 0.4, 3.91, 0x275261)
    box(x, h / 2 + 1, z, 0.12, h, 0.12, 0xfff7df)
    for (const k of [-1, 1])
      beam(new T.Vector3(x, h + 1, z), new T.Vector3(x, 1, z + k * 4.72), 0.04, steel)
  }
  for (let s = start; s < Math.min(end, 42); s += 2) {
    const city = urban(s),
      sd = s < -870
    if (city) {
      for (const side of [-1, 1]) {
        const d = side * 5.72
        beam(at(s, d, 0.19), at(s + 2, d, 0.19), 0.38, concrete)
        if (s % 16 === 0 && Math.abs(s + 860) > 16 && Math.abs(s + 1101) > 6) {
          put('palm', s, side * (7.9 + rng() * 1.7), 0.93 + rng() * 0.56)
          for (let i = 0; i < 6; i++) put('scrub', s + i - 3, side * 7.4, 0.56 + rng() * 0.5)
        }
        if (s % 4 === 0) {
          put('grass', s, side * 7.88, 0.7 + rng() * 0.3)
          put('scrub', s + 1, side * 8.6, 0.78 + rng() * 0.42)
        }
        if ((s + side * 12) % 48 === 0) {
          const a = at(s, side * 6.3, 0),
            b = at(s, side * 6.3, 7.4)
          beam(a, b, 0.13, steel)
          beam(b, at(s, side * 4.5, 7.86), 0.11, steel)
          box(b.x - side * 1.8, b.y + 0.46, b.z, 1, 0.18, 0.36, 0x434e52)
        }
      }
    }
    if (shore(s, 1) > 0.41 && s < -50) {
      beam(at(s, 6.54, 0.83), at(s + 2, 6.54, 0.83), 0.24, 0x9fa9a1)
      if (s % 4 === 0) beam(at(s, 6.54, -0.1), at(s, 6.54, 0.91), 0.14, steel)
    }
    if (!city) continue
    if (sd && s % 26 === 0 && s < -971) {
      block(s, -24, 16, 14 + rng() * 16, 17, 0xd7ddcc, 0x37647a, true)
      block(
        s,
        -51 - rng() * 24,
        22,
        37 + rng() * 37,
        24,
        0x9bacae,
        rng() > 0.4 ? 0x32607a : 0x558594,
        true,
      )
      boat(s, beach(s, 1) + 6 + rng() * 16)
    }
    if (Math.abs(s + 860) < 20 || s < -975 || s % 12) continue
    const tones = [0xf6ddac, 0xd7794a, 0xc4d8c7, 0xeeb59b, 0xf7ebd0, 0xe4ae48, 0x57a5a5, 0xdcafa2]
    for (const side of [-1, 1]) {
      if (shore(s, side) > 0.55) {
        if (s > -68) boat(s, beach(s, side) + 12)
        continue
      }
      const rows = s > -850 && s < -624 ? 7 : 2
      for (let row = 0; row < rows; row++) {
        const t = s + rng() * 4,
          d = side * (15 + row * 14 + rng() * 4)
        const tower = row === 1 && s > -485 && rng() < 0.54
        block(
          t,
          d,
          8 + rng() * 3,
          tower ? 21 + rng() * 25 : 4 + Math.floor(rng() * 3) * 3.2,
          8 + rng() * 3,
          tones[Math.floor(rng() * tones.length)],
          tower ? 0x477181 : 0x324e52,
          tower,
        )
      }
    }
  }
  // Long blue spans over the bay, seen from the waterfront.
  if (start <= -1012 && end > -1012) {
    for (let i = -2; i <= 11; i++) {
      const x = i * 22 + 10,
        z = 1012 - i * 0.75 * i,
        y = 19 + Math.sin(((i + 2) / 13) * Math.PI) * 14
      const dy = 14 * (Math.sin(((i + 3) / 13) * Math.PI) - Math.sin(((i + 2) / 13) * Math.PI))
      const len = Math.hypot(22, (i * 2 + 1) * 0.75)
      const yaw = Math.atan2((i * 2 + 1) * 0.75, 22)
      box(
        x + 11,
        y + dy / 2,
        z - (i * 2 + 1) * 0.375,
        len + 0.4,
        2.1,
        9,
        0x296384,
        yaw,
        Math.atan2(dy, len),
      )
      box(
        x + 11,
        y + dy / 2 + 1.32,
        z - (i * 2 + 1) * 0.375,
        len + 0.4,
        0.55,
        9.2,
        concrete,
        yaw,
        Math.atan2(dy, len),
      )
      if (Math.abs(x - road(-z)) > 10) {
        box(x, y / 2 - 1, z, 2.6, y + 2, 4.2, concrete)
        for (const side of [-1, 1])
          box(x + side * 1.8, y - 3.5, z, 1.46, 7, 3.8, concrete, 0, -side * 0.57)
      }
    }
  }
  if (start <= -860 && end > -860) {
    const x = road(-860),
      y = elevation(-860)
    box(x, y + 5.32, 860, 53, 0.68, 12, concrete)
    for (let i = -5; i <= 5; i++) {
      const dx = x + i * 4.8
      box(dx, y + 5.68, 865.9, 4.81, 0.55, 0.28, i < 0 ? 0x087658 : i === 0 ? 0xfff9dd : 0xb52f21)
      box(dx, y + 4.55, 866, 1.23, 0.88, 0.14, 0x102d32)
      box(dx, y + 4.55, 866.1, 0.68, 0.29, 0.07, 0x36fda0)
      if (Math.abs(i) < 2) continue
      box(dx, y + 1, 860, 2.65, 6.8, 4.6, 0xeae4d3)
      box(dx, y + 1.8, 860, 2.71, 1.4, 4.65, 0x244a53)
    }
  }
  // Tijuana's monumental arch and fan of suspension cables.
  if (start <= -743 && end > -743) {
    const x = road(-743) - 27,
      y = elevation(-743),
      z = 743
    let last
    for (let i = 0; i <= 40; i++) {
      const t = (Math.PI * i) / 40
      const a = new T.Vector3(x + 19 * Math.cos(t), y + 44 * Math.sin(t), z)
      if (last) beam(last, a, 1.48, 0xeff2eb)
      if (i % 2 === 0 && i >= 6 && i <= 34) beam(a, new T.Vector3(x, y + 16, z), 0.118, concrete)
      last = a
    }
    box(x, y + 15, z, 10, 5, 0.81, 0x273c45)
    box(x, y + 15, z + 0.5, 9, 4, 0.31, 0x278f96)
  }
  for (const [s, ...sign] of signs) {
    if (s < start || s >= end) continue
    const h = s === -859 ? 7.62 : 6.75
    const board = signBoard(...sign)
    board.position.copy(at(s, 0, h))
    board.rotation.y = -angle(s)
    group.add(board)
    const root = at(s, 0, h)
    const postX = 6.1
    const yaw = -angle(s)
    for (const k of [-1, 1]) {
      const x = root.x + Math.cos(yaw) * postX * k,
        z = root.z - Math.sin(yaw) * postX * k
      box(x, root.y - h * 0.5, z, 0.23, h + 1.6, 0.23, steel)
    }
    for (const offset of [-0.59, 0.59])
      box(root.x, root.y + offset, root.z - 0.18, 12.45, 0.18, 0.17, steel, yaw)
  }
  if (!boxes.length) return
  const mesh = new T.InstancedMesh(unit, surface, boxes.length)
  boxes.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, new T.Color(color))
  })
  mesh.receiveShadow = true
  group.add(mesh)
}
