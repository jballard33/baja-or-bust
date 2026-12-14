import { buildCorridor } from './corridor.js'
import { origin } from './geography.js'
import * as T from 'three'
import { createProps } from './props.js'
import { createTodos } from './todos.js'
import { createTortugas, createCabo, createSurfCamp } from './ports.js'
import { trackTexture, paint, softDisc } from './textures.js'
import { atmosphere } from './sky.js'
import {
  abs,
  sin,
  cos,
  road,
  angle,
  elevation,
  dirt,
  stops,
  ground,
  random,
  shoulder, urban, shore,
  edge,
  beach,
  clamp,
} from './route.js'

function strip() {
  const pts = [],
    uv = [],
    color = []
  return {
    quad(a, b, c, d, tint, brightness = 1, coords = null) {
      const tintColor = new T.Color(tint).multiplyScalar(brightness)
      for (const k of [0, 1, 2, 2, 3, 0]) {
        const v = [a, b, c, d][k]
        pts.push(...v)
        uv.push(...(coords ? coords[k] : [v[0] / 12, v[2] / 12]))
        color.push(tintColor.r, tintColor.g, tintColor.b)
      }
    },
    mesh(material) {
      const geom = new T.BufferGeometry()
      geom.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
      geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geom.setAttribute('color', new T.Float32BufferAttribute(color, 3))
      geom.computeVertexNormals()
      const m = new T.Mesh(geom, material)
      m.receiveShadow = true
      return m
    },
  }
}

function sign(name) {
  const tex = paint(768, 256, (c, w, h) => {
    c.fillStyle = '#09644f'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#faf6df'
    c.lineWidth = 7
    c.beginPath()
    c.roundRect(8, 8, w - 16, h - 16, 16)
    c.stroke()
    c.fillStyle = c.strokeStyle
    c.textAlign = 'center'
    c.font = 'bold 82px Arial'
    c.fillText(name, 430, 159, 473)
    c.font = 'bold 104px Arial'
    c.fillText('↑', 692, 163)
    c.beginPath()
    c.moveTo(42, 54)
    c.lineTo(99, 42)
    c.lineTo(156, 54)
    c.lineTo(150, 161)
    c.lineTo(99, 202)
    c.lineTo(48, 161)
    c.fill()
    c.fillStyle = '#14544a'
    c.font = 'bold 24px Arial'
    c.fillText('MEXICO', 99, 86)
    c.font = 'bold 87px Arial'
    c.fillText('1', 99, 163)
  })
  return new T.Mesh(new T.BoxGeometry(3.66, 1.22, 0.09), new T.MeshLambertMaterial({ map: tex }))
}

function buildCamp(stop, id) {
  const s = stop.s
  const y = ground(s, -12) - 0.14
  if (id === 3) {
    const town = createTodos()
    town.position.set(road(s) - 24.5, ground(s, -14) - 0.06, -s - 18)
    town.rotation.y = 0.22
    return town
  }
  if (id === 1) {
    const port = createTortugas(y)
    port.position.set(road(s + 8) - 11.5, y, -s - 6)
    port.rotation.y = 0.16
    return port
  }
  if (id === 4) {
    const cabo = createCabo(y)
    cabo.position.set(road(s + 6) - 10.5, y, -s - 6)
    cabo.rotation.y = 0.08
    return cabo
  }
  const camp = createSurfCamp(id)
  camp.position.set(road(s + 6) - 11.2, y, -s - 6)
  camp.rotation.y = 0.2
  return camp
}

export function createWorld(scene) {
  const sky = atmosphere(scene)
  const sun = new T.DirectionalLight(0xffe1b0, 2.18)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 0.5, far: 162 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.018
  sun.shadow.bias = -0.0002
  const hemi = new T.HemisphereLight(0xfff9ef, 0xfec393, 1.67)
  scene.add(sun, sun.target, hemi)
  scene.fog = new T.FogExp2(0xffdbb0, 0.0042)
  const props = createProps(),
    disc = softDisc()
  const sand = trackTexture(true),
    paved = trackTexture()
  const soil = new T.MeshLambertMaterial({ map: sand, vertexColors: true, side: T.DoubleSide })
  const concrete = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const asphalt = new T.MeshLambertMaterial({ map: paved, side: T.DoubleSide })
  const foam = new T.MeshBasicMaterial({
    color: 0xe5fff6,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  })
  const wire = new T.LineBasicMaterial({ color: 0x5a493e, transparent: true, opacity: 0.74 })
  const shadow = new T.MeshBasicMaterial({
    color: 0x371b18,
    map: disc,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  })
  const all = []
  const span = 160
  for (let idx = Math.floor((origin - 40) / span); idx <= 31; idx++) {
    const start = idx * span,
      end = start + span,
      rng = random(idx * 1171 + 692)
    const group = new T.Group(),
      inst = {},
      dabs = strip(),
      land = strip(),
      roadway = strip(),
      pavement = strip(),
      waves = strip(),
      dirtway = strip()
    const temp = new T.Object3D()
    function put(type, s, d, size = 1, rot = rng() * 6.28, h = 0, squash = 1) {
      const x = road(s) + d,
        y = ground(s, d) + h
      temp.position.set(x, y, -s)
      temp.rotation.set(0, rot, 0)
      temp.scale.set(size, size * squash, size)
      temp.updateMatrix()
      ;(inst[type] ??= []).push(temp.matrix.clone())
      const r =
        ({ rock: 1.23, cactus: 0.81, palm: 1.45, prickly: 0.95, scrub: 0.91, yucca: 0.78, grass: 0.41 }[
          type
        ] || 0.38) * size
      if (abs(d) < 13 && size > 0.38) {
        const at = (a, b) => [road(s + b) + d + a, ground(s + b, d + a) + 0.053, -s - b]
        dabs.quad(at(-r, -r), at(r, -r), at(r, r), at(-r, r), 0xffffff, 1, [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ])
      }
    }
    const sides = (s) => {
      const w = shoulder(s), e = edge(s)
      const bank = side => {
        const b = beach(s, side)
        // Keep a fixed number of vertices across coast/inland transitions.
        return [4.8,w,e, ...[.07,.15,.28,.44,.63,.82,1].map(t => e + t*(b-e-5)), b, b+24, b+84]
          .map(d => d * side)
      }
      return [...bank(-1).reverse(),0,...bank(1)]
    }
    const loc = (s, d, y = 0) => [road(s) + d, ground(s, d) + y, -s]
    for (let s = start; s < end; s += 2) {
      const next = s + 2,
        l = sides(s),
        r = sides(next)
      for (let j = 0; j < l.length - 1; j++) {
        const side = j < 13 ? -1 : 1
        const index = side < 0 ? 12 - j : j - 13
        const tint = urban(s) && index < 3 ? 0xcac3ba :
          index < 2 ? 0xffe7c0 : shore(s,side) > .58 ? 0xffe9bb :
          s < 450 ? 0xded6a0 : s > 3200 ? 0xe8c994 : 0xf5b488
        const walk = urban(s) && index < 4
        const mesh = walk ? pavement : land
        mesh.quad(
          loc(s, l[j]),
          loc(s, l[j + 1]),
          loc(next, r[j + 1]),
          loc(next, r[j]),
          walk ? (index === 1 ? 0x898a7e : 0xcec5b0) : tint,
          walk ? .88 + .07 * rng() : index < 2 ? 1 : 0.91 + 0.16 * rng(),
        )
      }
      const path = dirt(s) ? dirtway : roadway
      const pt = (t, k) => loc(t, k * (4.78 + 0.022 * sin(t * 3.28)), 0.037)
      path.quad(pt(s, -1), pt(s, 1), pt(next, 1), pt(next, -1), 0xfff9e6, 1, [
        [0, s / 10],
        [1, s / 10],
        [1, next / 10],
        [0, next / 10],
      ])
      for (const side of [-1,1]) {
        if (shore(s,side) < .32) continue
        for (let j = 0; j < 3; j++) {
        const at = (q, r) => [road(q) + side*(beach(q,side) + j * 6 + r + sin(q * .37 + j) * 1.05), .06, -q]
        const width = 1.48 + 0.95 * sin(s * 0.5 + j)
        if (j === 0 || rng() > 0.23)
          waves.quad(at(s, 0), at(s, width), at(next, width * 0.82), at(next, 0.1), 0xffffff)
        }
      }
    }
    group.add(land.mesh(soil), roadway.mesh(asphalt), dirtway.mesh(soil))
    if(start<42) group.add(pavement.mesh(concrete))
    const wave = waves.mesh(foam)
    group.add(wave)
    group.userData.wave = wave
    buildCorridor(group,start,end,rng,put)
    const wires = []
    for (let s = start; s < end; s++) {
      if (urban(s)) continue
      const inland = shore(s,1) > shore(s,-1) ? -1 : 1
      const safe = stops.some((p) => s > p.s - 34 && s < p.s + 64)
      if (!safe && s % 16 === 0) {
        put('marker', s, -5.44, 1, -angle(s))
        if (s % 32 === 0) put('marker', s, 5.44, 1, -angle(s))
      }
      if (s % 40 === 0 && s >= 0) {
        const x = (t) => road(t) + 8.7
        put('pole', s, 8.7, 1, 0)
        for (const k of [-1, 0, 1]) {
          const p = (t) => new T.Vector3(x(t) + 1.45 * k, ground(t, 8.7) + (k ? 7.85 : 8.28), -t)
          const a = p(s),
            b = p(s + 40)
          const point = (t) =>
            a
              .clone()
              .lerp(b, t)
              .add(new T.Vector3(0, -1.13 * sin(t * Math.PI), 0))
          for (let n = 0; n < 12; n++) wires.push(point(n / 12), point((n + 1) / 12))
        }
      }
      if (s % 6 === 0 && abs(s) > 6 && !safe && angle(s + 16) - angle(s - 6) < -0.4 && !dirt(s))
        put('chevron', s, 5.82, 1, -angle(s) - 0.2)
      if (s>350 && !safe && rng() < 0.15) put('cactus', s + rng(), inland*(7 + rng() * 9), 0.6 + rng() * 0.9)
      if (!safe && rng() < 0.037 && abs(s) > 30) put('palm', s, -6.7 - rng() * 2, 0.6 + rng() * 0.6)
      if (s>250 && !safe && rng() < 0.048 && abs(s) > 27) put('cactus', s, -6.35 - rng() * 2, 0.6 + rng() * 0.6)
      if (!safe && shore(s,-inland)>.68 && rng() < 0.05) put('palm', s, -inland*(beach(s,-inland) - 8), 0.55 + rng() * 0.7)
      for (let j = 0; j < 6; j++) {
        const d = inland*(rng() < 0.32 ? -5.28 - rng() * 5 : 5.25 + Math.pow(rng(), 1.6) * 25)
        if (safe && d < 0) continue
        const type = ['grass', 'grass', 'scrub', 'rock', 'prickly', 'yucca', 'rock', 'scrub'][
          (rng() * 8) | 0
        ]
        const scale = (0.3 + rng() * 0.9) * (abs(d) < 6 ? 0.49 : 1)
        put(type, s + rng(), d, scale, 6 * rng(), type === 'rock' ? -0.19 * scale : -0.06)
      }
      for (let j = 0; j < 3; j++) {
        const d = (rng() > 0.5 ? 1 : -1) * (4.83 + rng() * 1.9)
        put('rock', s + rng(), d, 0.055 + rng() * 0.22, 6 * rng(), -0.02, 0.46)
      }
      if (!safe && rng() < 0.57) {
        const size = 1 + rng() * 5,
          d = 11 + rng() * 23
        put('rock', s, d * inland, size, rng() * 6, -size * 0.31, 0.6 + rng())
      }
      if (!safe && rng() < 0.24) {
        const size = 2 + rng() * 6
        put('rock', s, -edge(s) - rng() * 11, size, rng() * 6, -size * 0.47, 1.33)
      }
      if (!safe && s % 163 === 0 && shore(s,-inland)>.65) {
        for (let j = 0; j < 5; j++)
          put(
            'rock',
            s - 4 + rng() * 16,
            -inland*(beach(s,-inland) + 14 + rng() * 29),
            4 + rng() * 10,
            rng() * 6,
            2,
            1.2 + rng(),
          )
      }
    }
    for (const [id, p] of stops.entries()) {
      if (p.s >= start && p.s < end) {
        group.add(buildCamp(p, id))
        if(id !== 3) put('palm', p.s - 9, -18, 1.15)
        put('palm', p.s + 24, -8, 0.93)
      }
      for (const s of [id ? stops[id - 1].s + 70 : 23, p.s - 88]) {
        if (s < start || s >= end) continue
        const signGroup = new T.Group()
        const board = sign(p.name)
        board.position.y = 2.39
        board.castShadow = true
        signGroup.add(board)
        for (const k of [-1, 1]) {
          const post = new T.Mesh(
            new T.BoxGeometry(0.12, 2.9, 0.12),
            new T.MeshLambertMaterial({ color: 0x797362 }),
          )
          post.position.set(k * 1.37, 1.39, -0.09)
          post.castShadow = true
          signGroup.add(post)
        }
        signGroup.position.set(...loc(s, 7.33))
        signGroup.rotation.y = -angle(s) - 0.21
        group.add(signGroup)
      }
    }
    if (wires.length) group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(wires), wire))
    group.add(dabs.mesh(shadow))
    for (const [type, items] of Object.entries(inst)) {
      const template = props[type].children[0]
      const m = new T.InstancedMesh(template.geometry, template.material, items.length)
      m.receiveShadow = true
      m.castShadow = type !== 'grass'
      items.forEach((mat, i) => m.setMatrixAt(i, mat))
      m.userData.detail = ['grass', 'prickly', 'scrub', 'yucca'].includes(type)
      if (['palm', 'cactus', 'pole', 'rock'].includes(type)) {
        m.userData.occluders = items.flatMap((matrix, i) => {
          const e = matrix.elements
          if (type === 'rock' && e[5] < 1.8) return []
          const r = type === 'rock' ? e[5] * 0.64 : type === 'palm' ? 1.26 : 0.68
          return [{ matrix, i, x: e[12], z: e[14], r, hidden: false }]
        })
      }
      group.add(m)
    }
    group.visible = false
    scene.add(group)
    all.push([start, group])
  }
  const moonlight=new T.Color(0x86baff),nightFog=new T.Color(0x37416a)
  const hidden = new T.Matrix4().makeScale(0, 0, 0)
  return (cam, s, t, dusk, carX, night=0) => {
    const vx = carX - cam.position.x,
      vz = -s - cam.position.z
    const distanceSquared = vx * vx + vz * vz || 1
    for (const [start, g] of all) {
      g.visible = start < s + 475 && start + span > s - 58
      if (g.visible)
        for (const item of g.children)
          if (item.isInstancedMesh) {
            item.visible = !item.userData.detail || start < s + 148
            item.castShadow = start < s + 65 && start + span > s - 42
            if (item.userData.occluders && start < s + 32 && start + span > s - 32) {
              for (const o of item.userData.occluders) {
                const dx = o.x - cam.position.x,
                  dz = o.z - cam.position.z
                const u = clamp((dx * vx + dz * vz) / distanceSquared)
                const obstructs = (dx - u * vx) ** 2 + (dz - u * vz) ** 2 < (o.r + 1.25) ** 2
                if (obstructs !== o.hidden) {
                  item.setMatrixAt(o.i, obstructs ? hidden : o.matrix)
                  item.instanceMatrix.needsUpdate = true
                  o.hidden = obstructs
                }
              }
            }
          }
      if (g.visible) g.userData.wave.position.x = sin(t * 1.07) * 1.5
    }
    const p = s + 9
    sun.target.position.set(road(p), elevation(p), -p)
    sun.position.copy(sun.target.position).add(new T.Vector3(-52, 51 - 20 * dusk, -27))
    sun.intensity = 2.34 - 0.22 * dusk
    sun.color.setRGB(1, 0.77 - 0.41 * dusk, 0.52 - 0.36 * dusk)
    hemi.color.setRGB(0.98 - 0.43 * dusk, 0.99 - 0.56 * dusk, 1 - 0.34 * dusk)
    scene.fog.color.setRGB(1, 0.72 - 0.35 * dusk, 0.49 - 0.23 * dusk)
    scene.environmentIntensity=.38-.33*night
    sun.intensity*=1-.79*night
    sun.color.lerp(moonlight,night)
    hemi.intensity=1.67-night*1.16
    hemi.color.lerp(moonlight,night)
    hemi.groundColor.setRGB(.98-.92*night,.54-.47*night,.29-.175*night)
    scene.fog.color.lerp(nightFog,night)
    scene.fog.density = .0053 + .0018 * night
    sky(cam, t, dusk, s,night)
  }
}
