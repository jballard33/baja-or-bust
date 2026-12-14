import * as T from 'three'

const { sin, cos, PI } = Math
const vec = (x, y, z) => new T.Vector3(x, y, z)
const up = vec(0, 1, 0)

export function surfer(scene, upgraded) {
  const materials = new Map()
  const skin = 0xb96940,
    shadow = 0x81442d,
    hair = 0x311c19,
    jersey = 0xfc5034
  const suit = 0x102235,
    cuff = 0x23394b,
    cream = 0xfff1cf
  const deck = upgraded ? 0xffb224 : 0x13a999
  function child(parent) {
    const g = new T.Group()
    parent.add(g)
    return g
  }
  function mesh(parent, geometry, color) {
    if (!materials.has(color))
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.56, side: T.DoubleSide }))
    const m = new T.Mesh(geometry, materials.get(color))
    parent.add(m)
    return m
  }
  const sphere = new T.SphereGeometry(1, 16, 12)
  function shape(parent, c, x, y, z, w, h, d) {
    const m = mesh(parent, sphere, c)
    m.scale.set(w, h, d)
    m.position.set(x, y, z)
    return m
  }
  function box(parent, c, x, y, z, w, h, d) {
    const m = mesh(parent, new T.BoxGeometry(w, h, d), c)
    m.position.set(x, y, z)
    return m
  }
  function link(c, ra, rb) {
    const m = mesh(scene, new T.CylinderGeometry(rb, ra, 1, 12), c)
    return (a, b) => {
      m.position.lerpVectors(a, b, 0.5)
      m.scale.y = a.distanceTo(b)
      m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
    }
  }
  // A shaped, rockered deck with raised rails, chevrons and a traction pad.
  const board = child(scene)
  const length = upgraded ? 2.04 : 2.28
  const stations = [
    [-0.5, 0.108, 0.063],
    [-0.44, 0.186, 0.027],
    [-0.33, 0.241, 0.011],
    [-0.17, 0.278, 0],
    [0, 0.298, 0],
    [0.18, 0.28, 0.007],
    [0.32, 0.226, 0.022],
    [0.415, 0.161, 0.052],
    [0.48, 0.074, 0.104],
    [0.5, 0.003, 0.131],
  ]
  function strip(a, b, ya, yb, c) {
    const verts = [],
      index = []
    for (let i = 0; i < stations.length; i++) {
      const [x, r, h] = stations[i]
      verts.push(x * length, h + ya, a * r, x * length, h + yb, b * r)
      if (i) {
        const n = i * 2
        index.push(n - 2, n - 1, n, n, n - 1, n + 1)
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    mesh(board, geometry, c)
  }
  strip(-0.82, 0.82, 0.043, 0.043, cream)
  strip(-0.025, 0.025, 0.046, 0.046, 0xde9d52)
  for (const side of [-1, 1]) {
    strip(0.82 * side, side, 0.043, 0.021, deck)
    strip(side, 0.93 * side, 0.021, -0.031, deck)
    strip(0.93 * side, 0, -0.031, -0.044, cream)
    const fin = shape(board, deck, -0.81, -0.067, 0.104 * side, 0.095, 0.131, 0.009)
    fin.rotation.z = -0.4
  }
  box(board, cuff, -0.633, 0.061, 0, 0.51, 0.023, 0.338)
  for (let i = 0; i < 6; i++) box(board, suit, -0.82 + i * 0.076, 0.076, 0, 0.026, 0.009, 0.324)
  for (let i = 0; i < 3; i++) {
    const slash = box(
      board,
      [jersey, 0xffb322, deck][i],
      0.524 + 0.087 * i,
      0.066 + 0.006 * i,
      0,
      0.066,
      0.006,
      0.384 - i * 0.024,
    )
    slash.rotation.y = 0.32
  }
  // Local torso rings blend the hips, waist, chest and collar. Moving each
  // shoulder with the sternum keeps the arms attached through the pop-up.
  const torso = child(scene)
  const body = new T.LatheGeometry(
    [
      [0.14, -0.06],
      [0.167, 0.045],
      [0.142, 0.186],
      [0.171, 0.332],
      [0.216, 0.46],
      [0.185, 0.527],
      [0.08, 0.56],
    ].map(([x, y]) => new T.Vector2(x, y)),
    20,
  )
  mesh(torso, body, jersey).scale.z = 0.696
  shape(torso, suit, 0, -0.041, 0, 0.17, 0.124, 0.133)
  shape(torso, cuff, 0, 0.008, 0, 0.165, 0.038, 0.132)
  shape(torso, suit, 0, 0.552, 0, 0.108, 0.027, 0.086)
  shape(torso, skin, 0, 0.603, 0, 0.071, 0.112, 0.069)
  const crest = shape(torso, cream, -0.082, 0.403, 0.116, 0.043, 0.043, 0.01)
  crest.rotation.y = -0.28
  const head = child(scene)
  shape(head, skin, 0, 0.001, 0.007, 0.101, 0.126, 0.116)
  shape(head, skin, 0, -0.056, 0.044, 0.086, 0.081, 0.089)
  shape(head, hair, 0, 0.066, -0.024, 0.119, 0.108, 0.122)
  shape(head, hair, 0, -0.005, -0.067, 0.108, 0.096, 0.071)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    shape(
      head,
      i % 3 ? hair : 0x51271b,
      0.079 * sin(a),
      0.122 + 0.027 * sin(i * 3.36),
      0.083 * cos(a) - 0.007,
      0.061,
      0.057,
      0.069,
    )
  }
  shape(head, skin, 0, -0.019, 0.121, 0.021, 0.023, 0.028)
  for (const s of [-1, 1]) {
    shape(head, skin, s * 0.099, -0.022, -0.006, 0.021, 0.035, 0.024)
    shape(head, hair, s * 0.045, 0.022, 0.109, 0.024, 0.007, 0.008)
    shape(head, shadow, s * 0.041, -0.003, 0.114, 0.012, 0.007, 0.008)
  }
  shape(head, shadow, 0, -0.075, 0.125, 0.034, 0.005, 0.006)
  const limbs = [-1, 1].map((s) => {
    const foot = shape(board, skin, 0, 0, 0, 0.065, 0.044, 0.129)
    foot.rotation.y = s > 0 ? 0.75 : -0.26
    const knee = shape(scene, cuff, 0, 0, 0, 0.086, 0.082, 0.085)
    const elbow = shape(scene, skin, 0, 0, 0, 0.055, 0.055, 0.056)
    const shoulder = shape(scene, jersey, 0, 0, 0, 0.09, 0.089, 0.091)
    const hand = shape(scene, skin, 0, 0, 0, 0.045, 0.081, 0.025)
    const thigh = link(suit, 0.102, 0.079),
      shin = link(suit, 0.083, 0.052)
    const sleeve = link(jersey, 0.083, 0.076),
      hem = link(cream, 0.077, 0.076)
    const arm = link(skin, 0.07, 0.052),
      forearm = link(skin, 0.057, 0.035)
    return ({ time, stood, lean, load, thrust, spin }, hip, crouch) => {
      const rear = s < 0
      const t = time * (thrust * 3.78 + 1.8) + (rear ? PI : 0)
      const ankle = vec(
        -0.97 + (0.97 + (rear ? -0.48 : 0.293)) * stood,
        0.103 + 0.031 * (1 - stood),
        s * 0.077,
      )
      foot.position.copy(ankle)
      foot.position.y -= 0.013
      foot.rotation.y = -(1 - stood) * 1.55 + stood * (rear ? -0.22 : 0.78)
      board.localToWorld(ankle)
      const socket = torso.localToWorld(vec(s * 0.098, -0.017, 0))
      const bend = vec(
        hip.x + s * 0.254 + 0.101,
        hip.y * 0.52 + ankle.y * 0.48 - 0.024,
        hip.z + 0.173 + crouch * 0.142,
      )
      knee.position.lerpVectors(ankle, socket, 0.47)
      knee.position.y += 0.035
      knee.position.lerp(bend, stood)
      thigh(socket, knee.position)
      shin(knee.position, ankle)
      torso.localToWorld(shoulder.position.set(s * 0.202, 0.464, 0))
      const p = shoulder.position
      const paddling = board.localToWorld(
        vec(0.17 + 0.268 * cos(t), 0.155 + 0.132 * sin(t), -s * (0.401 + 0.033 * sin(t))),
      )
      const reach = vec(
        p.x + s * (0.293 + 0.078 * load),
        p.y - 0.164 + lean * s * 0.211 + 0.125 * spin,
        p.z + 0.107 - 0.174 * lean,
      )
      elbow.position.lerpVectors(paddling, reach, stood)
      const stroke = board.localToWorld(
        vec(0.186 + 0.565 * cos(t), 0.064 + 0.298 * sin(t), -s * (0.441 + 0.06 * sin(t))),
      )
      const fingers = vec(
        reach.x + s * 0.274,
        reach.y - 0.087 - 0.146 * load + s * lean * 0.105,
        reach.z + 0.16 * s - 0.087 * lean,
      )
      hand.position.lerpVectors(stroke, fingers, stood)
      const cut = p.clone().lerp(elbow.position, 0.54)
      const trim = p.clone().lerp(elbow.position, 0.605)
      sleeve(p, cut)
      hem(cut, trim)
      arm(trim, elbow.position)
      forearm(elbow.position, hand.position)
      hand.quaternion.setFromUnitVectors(up, hand.position.clone().sub(elbow.position).normalize())
    }
  })
  function animate(pose, contact) {
    const { time, lean, stood, falling, spin, heightGain, load, tube } = pose
    const bail = falling ? Math.sin(Math.min(1, falling / 1.44) * PI) : 0
    const spinAngle = spin * PI * 2
    board.position.set(0, contact.y + 0.077 + heightGain, contact.z)
    board.rotation.set(
      contact.slope + 0.096 * lean + 0.73 * bail,
      -pose.yaw + spinAngle,
      0.019 * lean + 0.29 * sin(spin * PI * 2),
      'XYZ',
    )
    board.updateMatrixWorld()
    const crouch = Math.min(
      1,
      0.17 +
        0.48 * Math.abs(lean) +
        0.45 * load +
        0.68 * tube +
        0.38 * Math.sin(spin * PI) +
        0.066 * sin(time * 4),
    )
    const hip = board.localToWorld(vec(-0.263 + 0.166 * stood, 0.172, 0))
    hip.y += stood * (0.635 - 0.28 * crouch)
    hip.x -= 0.48 * bail
    hip.z += 0.68 * bail - stood * lean * 0.147
    hip.y -= 0.65 * bail
    torso.position.copy(hip)
    torso.rotation.set(
      0.243 + 0.261 * crouch - lean * 0.32,
      0.34 + spinAngle,
      -0.211 - 0.22 * crouch - bail,
      'ZXY',
    )
    const prone = new T.Quaternion().setFromEuler(new T.Euler(0, PI * 0.5, -PI * 0.5 - bail, 'ZXY'))
    prone.premultiply(board.quaternion)
    torso.quaternion.slerp(prone, 1 - stood)
    torso.updateMatrixWorld()
    head.position.copy(torso.localToWorld(vec(0, 0.74, 0.045)))
    head.position.y += 0.116 * (1 - stood)
    head.rotation.set(0.177 * stood, 1.16 + 0.32 * lean + spinAngle, 0.052 + 0.19 * lean, 'YXZ')
    for (const limb of limbs) limb(pose, hip, crouch)
  }
  return { animate }
}
