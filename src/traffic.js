import * as T from 'three'
import { angle, clamp, dirt, elevation, ground, road, urban } from './route.js'
import { fleet, routeSign, vehicleGeometry } from './traffic-models.js'
import { herd } from './wildlife.js'

// Keep northbound cars in travel order. A single instance of each vehicle is
// sufficient, even on the busiest stretch. Never swap models in front of a driver.
const city = ['ruby', 'work', 'silver', 'dock']
const coast = ['dock', 'bug', 'silver', 'work', 'ruby']
const breaks = ['bug', 'ruby', 'dock', 'silver', 'work']
const highway = ['work', 'ruby', 'dock', 'silver']
const centro = ['taxi', 'silver', 'ruby', 'work', 'dock']
function vehiclesAt(s) {
  if (s > -855 && s < -615) return centro
  if ((s > -588 && s < -120) || Math.abs(s - 650) < 155 || Math.abs(s - 2590) < 160 || (s > 3500 && s < 3880))
    return breaks
  if (urban(s)) return city
  if (dirt(s) || Math.abs(s - 1580) < 130) return coast
  return highway
}

export function trafficFlow() {
  const cars = []
  let lastS,
    serial = 0
  function reset() {
    cars.length = serial = 0
    lastS = undefined
  }
  function update(p, dt) {
    if (p.date || p.practice || p.lastLight || p.finished) {
      reset()
      return cars
    }
    if (Math.abs(p.s - lastS) > 30) reset()
    lastS = p.s
    let previous = -Infinity
    for (const car of cars) {
      const before = car.s
      const speed = urban(before) ? 10.5 : dirt(before) ? 8.6 : 18.4
      const following = clamp((before - previous - 15) / 24)
      const target = speed * following * car.pace
      car.velocity += clamp(target - car.velocity, -7 * dt, 3 * dt)
      car.s = Math.max(previous + 10, before - car.velocity * dt * Math.cos(angle(before)))
      previous = car.s
      car.travel += (before - car.s) / Math.cos(angle(before))
      const gap = car.s - p.s
      // A driver going for a left-side stamp needs the oncoming lane.
      // Read their line before committing, then ease back after passing.
      const projected = p.atStop ? 2 : p.x + (p.slip || 0) * (p.speed || 0) * 0.34
      if (gap < 34 && car.inside === undefined) car.inside = projected < -0.98
      const space = clamp((40 - gap) / 31) * clamp((gap + 38) / 30)
      const clearance = 2.86 / Math.cos(angle(car.s))
      const pass = car.inside ? clamp(p.x + clearance, -2.32, 4.17) : clamp(p.x - clearance, -4.47, -2.32)
      const lane = -2.32 + (pass + 2.32) * space * space * (3 - 2 * space)
      const dx = clamp(lane - car.x, -dt * 7, dt * 7)
      car.x += dx
      // Follow the change of lane with the nose, smoothing short steering inputs.
      if (dt) car.yaw += (clamp(Math.atan2(dx, car.velocity * dt), -0.23, 0.23) - car.yaw) * (1 - Math.exp(-dt * 6))
      if (car.reply != null) car.reply += dt
    }
    while (cars.length && cars[0].s < p.s - 32) cars.shift()
    while (cars.length < 4) {
      const rear = cars.at(-1)?.s
      const gap = (rear != null && urban(rear) ? 62 : 104) + ((serial * 19) % 31)
      const s = rear == null ? p.s + 24 : rear + gap
      const near = p.s + (s - p.s) * 0.55
      const options = vehiclesAt(near)
      const choices = options.filter((id) => cars.every((c) => c.id !== id))
      const id = choices[0]
      const pace = 1 + (((serial * 7) % 5) - 2) * 0.06
      cars.push({ id, s, pace, x: -2.32, yaw: 0, velocity: urban(s) ? 10 : 15, travel: 0 })
      serial++
    }
    return cars
  }
  function greet(s) {
    if (!cars.length) return
    const car = cars.find((car) => car.s - s >= -4 && car.s - s <= 72)
    // Daytime cattle can answer from the shoulder. This is cosmetic and
    // never moves a cow or changes the night driving rules.
    const cow = herd.find((c) => c.s >= s - 5 && c.s <= s + 32)
    if (cow && (!car || cow.s < car.s)) return 'cow'
    if (!car || car.reply != null) return
    car.reply = 0
    return fleet[car.id][0]
  }
  return { update, reset, greet }
}

const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
export function createTraffic(scene, disc) {
  const flow = trafficFlow()
  const enamel = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.19,
    roughness: 0.42,
    side: T.DoubleSide,
  })
  const glazing = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.36,
    roughness: 0.12,
    side: T.DoubleSide,
  })
  const rubber = new T.MeshLambertMaterial({ vertexColors: true })
  const shade = new T.MeshBasicMaterial({
    color: 0x170f15,
    map: disc,
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
  })
  const beam = new T.MeshBasicMaterial({
    color: 0xffd778,
    map: disc,
    transparent: true,
    blending: T.AdditiveBlending,
    opacity: 0.51,
    depthWrite: false,
  })
  const glint = new T.SpriteMaterial({
    map: disc,
    color: 0xffe8a4,
    opacity: 0.53,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const pool = {}
  function carModel(id) {
    const v = vehicleGeometry(id)
    const group = new T.Group()
    const body = new T.Mesh(v.body, enamel)
    body.castShadow = body.receiveShadow = true
    const lamps = new T.Mesh(v.lamps, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    const shadow = new T.Mesh(plane, shade)
    shadow.scale.set(3.45, 1, v.nose * 2.78)
    shadow.position.y = 0.035
    const headlights = new T.Mesh(plane, beam)
    headlights.scale.set(4, 1, 9)
    headlights.position.set(0, 0.046, v.nose + 3.5)
    group.add(body, new T.Mesh(v.glass, glazing), lamps, shadow, headlights)
    const wheels = [],
      flares = []
    for (const side of [-1, 1]) {
      for (const z of v.axles) {
        const wheel = new T.Mesh(v.wheel, rubber)
        wheel.position.set(side * (v.width - 0.076), v.radius, z)
        wheels.push(wheel)
        group.add(wheel)
      }
      const glow = new T.Sprite(glint)
      glow.position.set(0.61 * side, v.light, v.nose + 0.126)
      group.add(glow)
      flares.push(glow)
    }
    if (id === 'taxi') {
      const sign = new T.Mesh(new T.PlaneGeometry(1.01, 0.214), new T.MeshBasicMaterial({ map: routeSign() }))
      sign.position.set(0, 1.811, 1.61)
      sign.rotation.x = -0.576
      group.add(sign)
    }
    scene.add(group)
    return (car, distance, night) => {
      group.visible = !!car && distance < 229
      if (!group.visible) return
      const { x, s, reply, travel } = car
      const bearing = angle(s)
      const pitch = Math.atan((elevation(s + 1) - elevation(s - 1)) * 0.5 * Math.cos(bearing))
      group.position.set(road(s) + x, ground(s, x) + 0.043, -s)
      group.rotation.set(pitch, -bearing + car.yaw, 0, 'YXZ')
      body.castShadow = distance < 48
      shadow.visible = distance < 72
      for (const wheel of wheels) {
        wheel.rotation.x = travel / v.radius
      }
      const flash = (reply >= 0.16 && reply < 0.32) || (reply >= 0.41 && reply < 0.62)
      lamps.material.color.setHex(night || flash ? 0xfff7d2 : 0xbecbd6)
      headlights.visible = (night || flash) && distance < 78
      for (const glow of flares) {
        glow.visible = (night || flash) && distance < 125
        glow.scale.setScalar(flash ? 2.24 : 1.06)
      }
    }
  }
  return {
    greet: flow.greet,
    reset: flow.reset,
    update(p, dt, night, hidden = false) {
      const active = hidden ? [] : flow.update(p, dt)
      for (const id of Object.keys(fleet)) {
        const car = active.find((car) => car.id === id)
        if (car && car.s - p.s < 229) pool[id] ??= carModel(id)
        pool[id]?.(car, car?.s - p.s, night)
      }
    },
  }
}
