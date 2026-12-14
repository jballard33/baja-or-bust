import * as T from 'three'
import { createCampsite } from './campsite.js'
import { createWorld } from './world.js'
import { createRig } from './rigs.js'
import { createCattle } from './wildlife.js'
import { createTraffic } from './traffic.js'
import { road, angle, elevation, ground, cos, sin, clamp, abs } from './route.js'
import { activeRig, finishes } from './career.js'
import { surface, isNight } from './trip.js'
import { softDisc, paint } from './textures.js'

export function createView(canvas, onTap) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(54, innerWidth / innerHeight, 0.14, 2000)
  function resize() {
    cam.aspect = innerWidth / innerHeight
    renderer.setPixelRatio(Math.min(1.8, devicePixelRatio, Math.sqrt(3200000 / innerWidth / innerHeight)))
    renderer.setSize(innerWidth, innerHeight)
  }
  resize()
  window.addEventListener('resize', resize)
  const world = createWorld(scene)
  const reflections = paint(512, 256, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 256)
    for (const [pos, color] of [
      [0, '#338aca'],
      [0.4, '#bde9ff'],
      [0.5, '#ffe3ab'],
      [0.58, '#d99758'],
      [0.78, '#675045'],
      [1, '#332e2b'],
    ])
      sky.addColorStop(pos, color)
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 512; i++) {
      const h = 16 + sin(i * 0.053) * 10 + sin(i * 0.16) * 4 + cos(i * 0.41) * 2
      c.fillStyle = '#663d2e'
      c.fillRect(i, 136 - h, 1, h + 5)
    }
    c.fillStyle = '#fff'
    c.fillRect(180, 50, 34, 52)
    c.fillRect(20, 86, 65, 12)
  })
  reflections.mapping = T.EquirectangularReflectionMapping
  scene.environment = reflections
  scene.environmentIntensity = 0.38
  let van = createRig('sprinter'),
    activeRigId = 'sprinter',
    gearSig = ''
  const garage = new Map([[activeRigId, van]])
  const campScene = createCampsite(scene),
    cattle = createCattle(scene)
  scene.add(van.group)
  // Rig LED headlights + roof LED lightbar for night driving on Mex-1!
  const beamGroup = new T.Group()
  const leftBeam = new T.SpotLight(0xfff1cc, 0, 75, Math.PI * 0.24, 0.55, 1.05)
  leftBeam.position.set(-0.76, 1.15, -2.95)
  leftBeam.target.position.set(-1.3, 0.2, -32)
  const rightBeam = new T.SpotLight(0xfff1cc, 0, 75, Math.PI * 0.24, 0.55, 1.05)
  rightBeam.position.set(0.76, 1.15, -2.95)
  rightBeam.target.position.set(1.3, 0.2, -32)
  const roofBar = new T.SpotLight(0xeef8ff, 0, 105, Math.PI * 0.29, 0.6, 0.9)
  roofBar.position.set(0, 2.74, -1.65)
  roofBar.target.position.set(0, 0.4, -52)
  const coneGeo = new T.ConeGeometry(4.2, 26, 16, 1, true)
  coneGeo.translate(0, -13, 0)
  coneGeo.rotateX(Math.PI / 2)
  const coneMat = new T.MeshBasicMaterial({
    color: 0xfff0c4,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const leftCone = new T.Mesh(coneGeo, coneMat)
  leftCone.position.set(-0.76, 1.08, -3.05)
  const rightCone = new T.Mesh(coneGeo, coneMat)
  rightCone.position.set(0.76, 1.08, -3.05)
  beamGroup.add(leftBeam, leftBeam.target, rightBeam, rightBeam.target, roofBar, roofBar.target, leftCone, rightCone)
  // Clone ghost BEFORE attaching night headlight cones & spotlights so the ghost stays a crisp rig!
  const ghost = van.group.clone()
  van.group.add(beamGroup)
  const phantom = new T.MeshStandardMaterial({
    color: 0x48f6ff,
    emissive: 0x10b8d4,
    emissiveIntensity: 0.78,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  })
  ghost.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false
      o.receiveShadow = false
      o.material = phantom
    }
  })
  // Luminous cyan ground halo under the ghost rig so its exact lane position pops on sunlit asphalt!
  const ghostHaloMat = new T.MeshBasicMaterial({
    color: 0x62fcff,
    transparent: true,
    opacity: 0.45,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  })
  const ghostHalo = new T.Mesh(new T.RingGeometry(1.45, 2.05, 28).rotateX(-Math.PI / 2), ghostHaloMat)
  ghostHalo.position.set(0, 0.12, 0)
  ghostHalo.scale.set(0.85, 1, 1.55)
  ghost.add(ghostHalo)

  // Floating 3D callsign badge above the ghost van (e.g. "GHOST · ALEX")
  const tagCanvas = document.createElement('canvas')
  tagCanvas.width = 512
  tagCanvas.height = 112
  const tagTex = new T.CanvasTexture(tagCanvas)
  const tagMat = new T.SpriteMaterial({ map: tagTex, transparent: true, opacity: 0.96, depthWrite: false })
  const ghostTag = new T.Sprite(tagMat)
  ghostTag.position.set(0, 3.65, 0)
  ghostTag.scale.set(4.1, 0.9, 1)
  ghost.add(ghostTag)

  function setGhostLabel(name = 'GHOST') {
    const label = String(name || 'GHOST').toUpperCase().slice(0, 16)
    const c = tagCanvas.getContext('2d')
    c.clearRect(0, 0, 512, 112)
    c.fillStyle = 'rgba(7, 24, 34, 0.86)'
    c.strokeStyle = '#62fcff'
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(14, 14, 484, 84, 42)
    c.fill()
    c.stroke()
    // Glowing cyan dot badge
    c.fillStyle = '#5efcff'
    c.beginPath()
    c.arc(62, 56, 13, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#e8ffff'
    c.font = '800 36px system-ui, -apple-system, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('GHOST · ' + label, 276, 58)
    tagTex.needsUpdate = true
  }
  setGhostLabel('BAJA PRO')

  // Glowing holographic racing-line ribbon showing your friend's exact line through every gate!
  const trailMat = new T.MeshBasicMaterial({
    color: 0x4ef6ff,
    transparent: true,
    opacity: 0.34,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })
  const trailEdgeMat = new T.LineBasicMaterial({
    color: 0xa6ffff,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  })
  const ghostTrailGroup = new T.Group()
  ghostTrailGroup.visible = false
  scene.add(ghostTrailGroup)
  let ghostTrailMesh = null
  let ghostTrailLine = null

  function setGhostPath(points = []) {
    if (ghostTrailMesh) {
      ghostTrailGroup.remove(ghostTrailMesh)
      ghostTrailMesh.geometry.dispose()
      ghostTrailMesh = null
    }
    if (ghostTrailLine) {
      ghostTrailGroup.remove(ghostTrailLine)
      ghostTrailLine.geometry.dispose()
      ghostTrailLine = null
    }
    if (!points || points.length < 2) {
      ghostTrailGroup.visible = false
      return
    }
    // Densify path smoothly along road height so the ribbon hugs every crest and dip.
    const pos = []
    const linePts = []
    const halfW = 0.42
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i],
        b = points[i + 1]
      const segs = Math.max(1, Math.ceil(Math.abs(b.s - a.s) / 3))
      for (let j = 0; j < segs; j++) {
        const k = j / segs
        const s = a.s + (b.s - a.s) * k
        const x = a.x + (b.x - a.x) * k
        const wx = road(s) + x
        const wy = ground(s, x) + 0.16
        const wz = -s
        linePts.push(new T.Vector3(wx, wy + 0.03, wz))
        pos.push(wx - halfW, wy, wz, wx + halfW, wy, wz)
      }
    }
    const lastPt = points.at(-1)
    const lx = road(lastPt.s) + lastPt.x
    const ly = ground(lastPt.s, lastPt.x) + 0.16
    linePts.push(new T.Vector3(lx, ly + 0.03, -lastPt.s))
    pos.push(lx - halfW, ly, -lastPt.s, lx + halfW, ly, -lastPt.s)

    const idx = []
    const verts = pos.length / 6
    for (let i = 0; i < verts - 1; i++) {
      const a = i * 2,
        b = a + 1,
        c = a + 2,
        d = a + 3
      idx.push(a, c, b, b, c, d)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    ghostTrailMesh = new T.Mesh(geo, trailMat)
    ghostTrailGroup.add(ghostTrailMesh)
    ghostTrailLine = new T.Line(new T.BufferGeometry().setFromPoints(linePts), trailEdgeMat)
    ghostTrailGroup.add(ghostTrailLine)
    ghostTrailGroup.visible = true
  }

  ghost.visible = false
  scene.add(ghost)
  function positionGhost(q, p) {
    if (!q || p.finished) {
      ghost.visible = false
      if (!p.date || p.finished) ghostTrailGroup.visible = false
      return
    }
    ghostTrailGroup.visible = !!ghostTrailMesh
    ghost.visible = q.s >= p.s - 20 && q.s < p.s + 135
    if (!ghost.visible) return
    const separation = Math.hypot(p.x - q.x, p.s - q.s)
    const fade = clamp((separation - 1.1) / 3.8)
    phantom.opacity = 0.16 + fade * 0.36
    ghostHaloMat.opacity = 0.22 + fade * 0.35
    tagMat.opacity = 0.35 + fade * 0.62
    ghost.position.set(road(q.s) + q.x, ground(q.s, q.x) + 0.06, -q.s)
    ghost.rotation.set(
      Math.atan((elevation(q.s + 1) - elevation(q.s - 1)) / 2),
      -angle(q.s) - q.yaw,
      0,
      'YXZ',
    )
  }
  const disc = softDisc()
  const traffic = createTraffic(scene, disc)
  const blob = new T.Mesh(
    new T.PlaneGeometry(4.2, 8.3).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x170f14,
      map: disc,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  scene.add(blob)
  const particles = Array.from({ length: 36 }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map: disc, color: 0xffd4a1, transparent: true, depthWrite: false }),
    )
    scene.add(sprite)
    sprite.visible = false
    return { sprite, t: 1 }
  })
  const gates = new T.Group()
  scene.add(gates)
  const flagPole = new T.CylinderGeometry(0.043, 0.043, 3.4, 6)
  const cloth = new T.BoxGeometry(0.49, 2.15, 0.05)
  const gold = new T.MeshBasicMaterial({ color: 0xffc41a }),
    ink = new T.MeshBasicMaterial({ color: 0x142f35 })
  const stripe = new T.BoxGeometry(0.42, 0.15, 0.06),
    glow = new T.BoxGeometry(3.9, 0.054, 0.43)
  const lagoon = new T.MeshBasicMaterial({color:0x49f4ca})
  const bay = new T.MeshBasicMaterial({color:0x37f3d4,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide})
  const pad = new T.PlaneGeometry(3.88,2.08)
  function markGates(list) {
    gates.clear()
    for (const { s, lane, kind, id } of list) {
      const color = kind === 'photo' || kind === 'coast' ? lagoon : gold
      const pair = new T.Group()
      pair.position.set(road(s) + lane, elevation(s) + 0.06, -s)
      pair.userData.stamp = id
      if (kind === 'photo') {
        // Follow the road grade and curve across the entire parking bay.
        for(let i=-8;i<=8;i+=2){
          const tile = new T.Mesh(pad, bay)
          tile.position.set(road(s+i)-road(s),elevation(s+i)-elevation(s)+.03,-i)
          tile.rotation.set(-Math.PI/2+Math.atan((elevation(s+i+1)-elevation(s+i-1))/2), -angle(s+i), 0, 'YXZ')
          pair.add(tile)
        }
      }
      for (const k of [-1, 1]) {
        const pole = new T.Mesh(flagPole, ink),
          banner = new T.Mesh(cloth, color)
        pole.position.set(k * 1.94, 1.7, 0)
        banner.position.set(k * 2.2, 2.27, 0)
        pair.add(pole, banner)
        for (const j of [-1, 1]) {
          const bar = new T.Mesh(stripe, ink)
          bar.position.set(k * 2.2, 2.05 + j * 0.15, 0)
          bar.rotation.z = k * j * 0.61
          pair.add(bar)
        }
      }
      const line = new T.Mesh(glow, color)
      pair.add(line)
      gates.add(pair)
    }
  }
  // Frame the landmark on the open side of the activity panel.
  const arrivalYaw = [.76,.91,.74,.55,1.08]
  let time = 0,
    view = 0,
    orbit = 0.4,
    bearing = angle(0),
    started = false,
    shake = 0,
    manual = 0,
    dragging = false
  let paintIndex = 0
  let dragX = 0,
    zoom = 0
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom = clamp(zoom + e.deltaY * 0.007, -5, 4)
    },
    { passive: false },
  )
  let contact, previewing = false, previewOrbit = 2.33
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || contact) return
    canvas.setPointerCapture(e.pointerId)
    contact = { id: e.pointerId, x: e.clientX, y: e.clientY, start: e.timeStamp }
    dragX = e.clientX
  }
  canvas.onpointerup = (e) => {
    if (contact?.id !== e.pointerId) return
    if (!dragging && e.timeStamp - contact.start < 450) onTap?.()
  }
  canvas.onlostpointercapture = (e) => {
    if (contact?.id !== e.pointerId) return
    contact = null
    if (dragging && !previewing) manual = 2.5
    dragging = false
  }
  canvas.onpointermove = (e) => {
    if (contact?.id !== e.pointerId) return
    if (Math.hypot(e.clientX-contact.x, e.clientY-contact.y) > 8) dragging = true
    if (dragging) {
      if (previewing) previewOrbit -= (e.clientX - dragX) * 0.011
      else orbit += (e.clientX - dragX) * 0.005
      dragX = e.clientX
    }
  }
  function render(p, dt, mode, input, pitchState, sheet) {
    const { s, heading, speed } = p
    const wantRig = activeRig(p).id
    const jeep = wantRig === 'wrangler'
    if (sheet && !previewing) previewOrbit = 2.33
    previewing = !!sheet
    if (wantRig !== activeRigId) {
      van.group.remove(beamGroup)
      scene.remove(van.group)
      if (!garage.has(wantRig)) garage.set(wantRig, createRig(wantRig))
      van = garage.get(wantRig)
      van.group.add(beamGroup)
      scene.add(van.group)
      activeRigId = wantRig
      paintIndex = -1
      gearSig = null
      blob.scale.z = jeep ? 0.77 : 1
      for (const [side, beam, cone] of [[-1, leftBeam, leftCone], [1, rightBeam, rightCone]]) {
        beam.position.set(side * (jeep ? 0.57 : 0.76), jeep ? 1.11 : 1.15, jeep ? -2.24 : -2.95)
        cone.position.set(beam.position.x, 1.08, beam.position.z - 0.1)
      }
      roofBar.position.set(0, jeep ? 2.13 : 2.74, jeep ? -0.73 : -1.65)
    }
    const career = p.date || p.lastLight ? null : p.career
    const color = career?.paint || 0
    if (color !== paintIndex) {
      van.repaint(finishes[color].colors)
      paintIndex = color
    }
    const gear = career?.gear ?? []
    const gSig = gear.join(',')
    if (gSig !== gearSig) {
      van.applyUpgrades?.(gear)
      gearSig = gSig
    }
    const parked = p.atStop || p.finished
    const trackX = parked ? -8.62 : p.x
    const x = road(s) + trackX,
      y = ground(s, trackX) + 0.05,
      z = -s
    const v = abs(speed),
      a = angle(s)
    const bump = surface(p) !== 'asphalt'
    time += dt
    const ease = (n) => 1 - Math.exp(-dt * n)
    if (v > 0.1) started = true
    const camp = parked
    const pitch = Math.atan(((elevation(s + 1) - elevation(s - 1)) / 2) * cos(heading))
    van.group.position.set(x, y + (bump ? 0.033 * sin(time * 35) * clamp(v / 16) : 0), z)
    van.group.rotation.set(
      pitch - p.accel * 0.003,
      -heading,
      p.roll + (bump ? 0.011 * sin(time * 25) * clamp(v / 15) : 0),
      'YXZ',
    )
    if(pitchState){
      van.group.rotation.z+=pitchState.roll*.012
      van.group.rotation.x-=pitchState.pitch*.009
    }
    if (van.occupant) van.occupant.visible = !parked && !previewing
    campScene(van.group, !previewing && parked && (p.stop % 2 === 0 || !!pitchState), time,pitchState)
    blob.position.set(x, y + 0.018, z)
    blob.rotation.set(pitch, -heading, 0, 'YXZ')
    for (const light of van.brakeLights)
      light.material.emissiveIntensity = input.back || input.brake ? 2 : 0.27
    for (const wheel of van.wheels) wheel.rotation.x -= (speed * dt) / (van.wheelRadius ?? 0.445)
    for (const pivot of van.frontWheels) pivot.rotation.y = -p.steer * 0.39
    let count = 0
    for (const q of particles) {
      if (q.t >= 1) {
        if ((bump || input.brake) && v > 3 && count < 2) {
          q.t = 0
          count++
          const side = Math.random() > 0.5 ? 1 : -1
          q.sprite.position.set(
            x - 1.82 * sin(heading) + side * cos(heading),
            y + 0.18,
            z + 1.82 * cos(heading) + side * sin(heading),
          )
        } else {
          q.sprite.visible = false
          continue
        }
      }
      q.t += dt * 1.38
      q.sprite.visible = true
      q.sprite.position.y += dt
      q.sprite.material.opacity = (1 - q.t) * 0.53
      q.sprite.scale.setScalar(0.53 + q.t * 3.9)
    }
    gates.children.forEach((pair, i) => {
      const ahead = -pair.position.z - s
      pair.visible = !previewing && ahead < 190 && ahead >= -11 && !p.atStop && !p.finished &&
        (p.date || p.lastLight ? i >= p.gate : !p.practice && !p.stamps.includes(pair.userData.stamp))
    })
    if (dt === 0 || Math.abs(a - bearing) > 1.35) bearing = a
    bearing += (a + (heading - a) * 0.64 - bearing) * ease(5.7)
    if (!dragging) {
      manual -= dt
      if (manual <= 0)
        orbit += ((pitchState ? (pitchState.phase==='level'?.78:pitchState.phase==='fire'?.96:1.17) : camp ? a + arrivalYaw[p.stop] : !started ? 0.4 : view === 3 ? -0.57 : 0) - orbit) * ease(2.6)
    }
    const portrait = cam.aspect < 0.9,
      hood = view === 2 && !camp && !previewing
    const wide = view === 1 && !camp
    const offset = hood ? 0 : orbit * (portrait && !camp ? 0.64 : 1)
    const b = bearing - offset
    const dist = hood
      ? -2.45
      : (wide ? 15.4 : jeep && !camp ? 10.36 : 12.72) + (portrait ? 1.2 : 0) + v * 0.026 + (pitchState ? (pitchState.phase==='fire'?-1.6:1.66) : camp ? 3.6 : zoom)
    const ht = hood ? 2.4 : wide ? 6.35 : (camp && !pitchState ? 6.3 : jeep && !camp ? 3.63 : 4.6) + (camp ? 0 : zoom * 0.34) + clamp(v / 37) * 0.26
    shake *= Math.exp(-dt * 6)
    const cx = x - sin(b) * dist,
      cz = z + cos(b) * dist
    const floor = ground(-cz, cx - road(-cz)) + 0.82
    cam.position.set(cx, Math.max(floor, y + ht - pitch * dist * 0.72) + shake * sin(time * 74) * 0.14, cz)
    const downward = hood ? 0.076 : wide ? 0.184 : 0.143 + clamp(v / 14) * 0.028
    cam.rotation.set(
      -downward + pitch * 0.72 - (camp && !pitchState ? .064 : 0),
      -b + (pitchState ? (portrait ? 0 : -.11) : camp && cam.aspect > 1.1 ? -.33 : 0),
      p.roll * 0.15 + sin(time * 64) * shake * 0.019,
      'YXZ',
    )
    if(pitchState){
      cam.rotation.x-=portrait?.142:.093
      if(pitchState.phase==='fire'){
        cam.rotation.y+=.14
        cam.rotation.x-=.216
      }
    }
    cam.fov = (portrait ? 65 : camp && !pitchState ? 61 : 54) + clamp(v / 39) * 6
    if (previewing) {
      // Centre the selected rig in the uncovered part of the canvas. On
      // portrait screens the sheet sits below the car, otherwise beside it.
      const w = canvas.clientWidth, h = canvas.clientHeight
      const stacked = sheet.width > w * 0.65
      const width = stacked ? w : sheet.left, height = stacked ? sheet.top : h
      const scale = Math.min(width * 0.79 / (jeep ? 5.56 : 7.13), height * 0.65 / (jeep ? 3.42 : 4.51))
      const yaw = heading + previewOrbit, radius = jeep ? 7.8 : 9.3
      const focus = y + (jeep ? 1.04 : 1.38)
      cam.position.set(x - sin(yaw)*radius, focus + radius*0.228, z + cos(yaw)*radius)
      cam.lookAt(x, focus, z)
      cam.fov = 2 * Math.atan(h / (2 * radius * scale)) * 180 / Math.PI
      cam.setViewOffset(w, h, (w-width)/2, (h-height)/2, w, h)
    } else if (cam.view?.enabled) cam.clearViewOffset()
    cam.updateProjectionMatrix()
    van.group.visible = !hood
    blob.visible = !hood
    const nightActive = isNight(p)
    const nightLevel = pitchState?.night ?? (nightActive ? 0.92 : clamp((p.clock - 1140) / 55) * 0.72)
    const duskLevel = pitchState?.dusk ?? (nightActive ? 1 : clamp((p.clock - 1020) / 128))
    const beamsOn = nightLevel > 0.25 && !parked
    const highOn = beamsOn && p.highBeams !== false
    leftBeam.intensity = beamsOn ? 58 : 0
    rightBeam.intensity = beamsOn ? 58 : 0
    roofBar.intensity = highOn ? 88 : 0
    coneMat.opacity = beamsOn ? (highOn ? 0.085 : 0.045) : 0
    leftCone.scale.setScalar(highOn ? 1.25 : 0.85)
    rightCone.scale.setScalar(highOn ? 1.25 : 0.85)

    cattle(p, time, nightActive)
    traffic.update(p, mode === 'drive' ? dt : 0, nightActive, previewing)
    world(cam, s, time, duskLevel, x, nightLevel)
    renderer.render(scene, cam)
  }
  return {
    renderer,render,
    positionGhost,
    setGhostLabel,
    setGhostPath,
    markGates,
    greet: traffic.greet,
    cycle() {
      zoom = 0
      view = (view + 1) % 4
      started = true
      manual = 0
      return ['Chase', 'Wide', 'Hood', 'Trackside'][view]
    },
    bump() {
      shake = 1
    },
    reset(p) {
      traffic.reset()
      zoom = 0
      view = 0
      bearing = angle(p.s)
      started = p.s > (p.routeStart ?? 0)
      orbit = p.atStop || p.finished ? bearing + arrivalYaw[p.stop] : started ? 0 : 0.4
      manual = 0
    },
  }
}
